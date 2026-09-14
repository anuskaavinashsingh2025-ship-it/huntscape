-- =========================================================================
-- HUNTSCAPE: Random Timed Question Dispenser — functions
-- Run AFTER migrations/20260909_random_question_dispenser.sql.
-- Supersedes the old submit_challenge_answer in challenge_submission_function.sql.
-- =========================================================================

-- -------------------------------------------------------------------------
-- Internal: atomically claim a random question for a team.
-- Prefers a globally-unused question this team hasn't had; recycles when the
-- pool is exhausted. FOR UPDATE SKIP LOCKED makes concurrent desks safe.
-- Internal only — not granted to callers.
-- -------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public._claim_random_challenge(p_team_id UUID, p_category TEXT DEFAULT NULL)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_challenge_id UUID;
BEGIN
  -- Unused AND not already given to this team. p_category NULL = full pool.
  SELECT id INTO v_challenge_id
  FROM public.challenges
  WHERE repetition = FALSE
    AND (p_category IS NULL OR category = p_category)
    AND NOT EXISTS (
      SELECT 1 FROM public.challenge_assignments ca
      WHERE ca.team_id = p_team_id AND ca.challenge_id = challenges.id
    )
  ORDER BY random()
  FOR UPDATE SKIP LOCKED
  LIMIT 1;

  -- Recycle: everything served (or leftovers already given to this team).
  -- Pick any question this team hasn't had and flip it back to unused.
  IF v_challenge_id IS NULL THEN
    SELECT id INTO v_challenge_id
    FROM public.challenges
    WHERE (p_category IS NULL OR category = p_category)
      AND NOT EXISTS (
      SELECT 1 FROM public.challenge_assignments ca
      WHERE ca.team_id = p_team_id AND ca.challenge_id = challenges.id
    )
    ORDER BY random()
    FOR UPDATE SKIP LOCKED
    LIMIT 1;
  END IF;

  IF v_challenge_id IS NULL THEN
    RAISE EXCEPTION 'No questions available (pool smaller than a team''s question count).';
  END IF;

  UPDATE public.challenges SET repetition = TRUE WHERE id = v_challenge_id;
  RETURN v_challenge_id;
END;
$$;

-- -------------------------------------------------------------------------
-- Internal: advance a team to a random place it hasn't reached yet.
-- Sets teams.current_checkpoint_id to that place, or NULL when all are done.
-- Called only by submit/fail (after the current place is resolved) and by
-- seed_team_route. Not granted to callers.
-- -------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.advance_team_route(p_team_id UUID)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_event_id UUID;
  v_next UUID;
BEGIN
  SELECT event_id INTO v_event_id FROM public.teams WHERE id = p_team_id;

  SELECT mc.id INTO v_next
  FROM public.map_checkpoints mc
  WHERE mc.event_id = v_event_id
    AND mc.active = TRUE
    AND NOT EXISTS (
      SELECT 1 FROM public.challenge_assignments ca
      WHERE ca.team_id = p_team_id AND ca.checkpoint_id = mc.id
    )
  ORDER BY random()
  LIMIT 1;

  UPDATE public.teams SET current_checkpoint_id = v_next WHERE id = p_team_id;
  RETURN v_next;
END;
$$;

-- -------------------------------------------------------------------------
-- Player-safe idempotent seed: pick a starting place only if the team has no
-- target yet. No-op (keeps the current target stable) once one is set, so a
-- page refresh can't re-randomize or skip an active question.
-- -------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.seed_team_route(p_team_id UUID)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_cur UUID;
  v_is_member BOOLEAN;
BEGIN
  -- Only a member of this team (or an admin) may seed it.
  v_is_member := public.is_admin(auth.uid())
                 OR public.get_user_team_id(auth.uid()) = p_team_id;
  IF NOT v_is_member THEN
    RAISE EXCEPTION 'Not authorized for this team';
  END IF;

  SELECT current_checkpoint_id INTO v_cur FROM public.teams WHERE id = p_team_id;
  IF v_cur IS NOT NULL THEN
    RETURN v_cur;
  END IF;
  RETURN public.advance_team_route(p_team_id);
END;
$$;

-- -------------------------------------------------------------------------
-- Admin: serve a random question at the team's CURRENT target place.
-- Routing-gated + idempotent (double-tapping verify won't burn a 2nd question).
-- Returns the question WITHOUT the answer.
-- -------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.assign_random_question(p_team_id UUID, p_checkpoint_id UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_target UUID;
  v_existing UUID;
  v_challenge_id UUID;
  v_type TEXT;
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Access denied: admin only';
  END IF;

  SELECT current_checkpoint_id INTO v_target FROM public.teams WHERE id = p_team_id;
  IF v_target IS NULL OR v_target <> p_checkpoint_id THEN
    RAISE EXCEPTION 'This team is not currently routed to this checkpoint.';
  END IF;

  -- Already an active question here? Return it, don't burn a new one.
  SELECT challenge_id INTO v_existing
  FROM public.challenge_assignments
  WHERE team_id = p_team_id AND checkpoint_id = p_checkpoint_id
    AND status IN ('UNLOCKED', 'IN_PROGRESS')
  LIMIT 1;

  IF v_existing IS NOT NULL THEN
    v_challenge_id := v_existing;
  ELSE
    -- Scope the pick to this place's question type (NULL = full pool).
    SELECT question_type INTO v_type FROM public.map_checkpoints WHERE id = p_checkpoint_id;
    v_challenge_id := public._claim_random_challenge(p_team_id, v_type);
    INSERT INTO public.challenge_assignments (team_id, challenge_id, checkpoint_id, status, assigned_at)
    VALUES (p_team_id, v_challenge_id, p_checkpoint_id, 'UNLOCKED', now());
  END IF;

  RETURN (
    SELECT jsonb_build_object(
      'success', true,
      'challenge_id', c.id,
      'title', c.title,
      'description', c.description,
      'image_url', c.image_url,
      'points', c.points
    )
    FROM public.challenges c WHERE c.id = v_challenge_id
  );
END;
$$;

-- -------------------------------------------------------------------------
-- Admin: reroll to a fresh question at the current place (max_rerolls cap).
-- The checkpoint clock (MIN assigned_at) is preserved — rerolling costs time.
-- -------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.reroll_question(p_team_id UUID, p_checkpoint_id UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_target UUID;
  v_max INT;
  v_count INT;
  v_challenge_id UUID;
  v_type TEXT;
BEGIN
  IF NOT public.is_admin(auth.uid()) THEN
    RAISE EXCEPTION 'Access denied: admin only';
  END IF;

  SELECT current_checkpoint_id INTO v_target FROM public.teams WHERE id = p_team_id;
  IF v_target IS NULL OR v_target <> p_checkpoint_id THEN
    RAISE EXCEPTION 'This team is not currently routed to this checkpoint.';
  END IF;

  SELECT COALESCE(ec.max_rerolls, 2) INTO v_max
  FROM public.event_config ec
  JOIN public.teams t ON t.event_id = ec.event_id
  WHERE t.id = p_team_id;
  v_max := COALESCE(v_max, 2);

  SELECT COUNT(*) INTO v_count
  FROM public.challenge_assignments
  WHERE team_id = p_team_id AND checkpoint_id = p_checkpoint_id;

  IF (v_count - 1) >= v_max THEN
    RAISE EXCEPTION 'No rerolls left (max %).', v_max;
  END IF;

  UPDATE public.challenge_assignments SET status = 'SKIPPED'
  WHERE team_id = p_team_id AND checkpoint_id = p_checkpoint_id
    AND status IN ('UNLOCKED', 'IN_PROGRESS');

  -- Reroll stays within the same place's question type (NULL = full pool).
  SELECT question_type INTO v_type FROM public.map_checkpoints WHERE id = p_checkpoint_id;
  v_challenge_id := public._claim_random_challenge(p_team_id, v_type);
  INSERT INTO public.challenge_assignments (team_id, challenge_id, checkpoint_id, status, assigned_at)
  VALUES (p_team_id, v_challenge_id, p_checkpoint_id, 'UNLOCKED', now());

  RETURN (
    SELECT jsonb_build_object(
      'success', true,
      'challenge_id', c.id, 'title', c.title, 'description', c.description,
      'image_url', c.image_url, 'points', c.points
    )
    FROM public.challenges c WHERE c.id = v_challenge_id
  );
END;
$$;

-- -------------------------------------------------------------------------
-- Player: submit an answer. Unlimited attempts, no auto-fail.
-- Correct → time-decayed points, SOLVED, reveal the checkpoint's fragment,
-- advance the route. Wrong → logged, stays active.
-- -------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.submit_challenge_answer(p_challenge_id UUID, p_submitted_answer TEXT)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_user UUID := auth.uid();
  v_team UUID;
  v_assignment_id UUID;
  v_status TEXT;
  v_checkpoint UUID;
  v_correct TEXT;
  v_is_correct BOOLEAN;
  v_max_points INT;
  v_decay INT;
  v_min_pts INT;
  v_clock_start TIMESTAMPTZ;
  v_elapsed_min NUMERIC;
  v_points INT := 0;
  v_seq INT;
  v_count INT;
  v_max_rerolls INT;
  v_penalty INT;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT team_id INTO v_team FROM public.team_members WHERE user_id = v_user LIMIT 1;
  IF v_team IS NULL THEN RAISE EXCEPTION 'User is not on a team'; END IF;

  SELECT id, status, checkpoint_id INTO v_assignment_id, v_status, v_checkpoint
  FROM public.challenge_assignments
  WHERE team_id = v_team AND challenge_id = p_challenge_id
  ORDER BY assigned_at DESC
  LIMIT 1;

  IF v_assignment_id IS NULL THEN RAISE EXCEPTION 'Challenge not assigned to this team'; END IF;
  IF v_status NOT IN ('UNLOCKED', 'IN_PROGRESS') THEN
    RAISE EXCEPTION 'Challenge is not active (status: %)', v_status;
  END IF;

  SELECT c.points, s.correct_answer INTO v_max_points, v_correct
  FROM public.challenges c
  JOIN public.challenge_solutions s ON s.challenge_id = c.id
  WHERE c.id = p_challenge_id;
  IF v_correct IS NULL THEN RAISE EXCEPTION 'Challenge has no solution'; END IF;

  -- Accept any of the '|'-delimited spellings (case-insensitive, trimmed).
  v_is_correct := TRIM(LOWER(p_submitted_answer)) IN (
    SELECT TRIM(alias) FROM unnest(string_to_array(LOWER(v_correct), '|')) AS alias
  );

  IF v_is_correct THEN
    SELECT COALESCE(ec.time_decay_per_min, 5), COALESCE(ec.min_question_points, 20)
    INTO v_decay, v_min_pts
    FROM public.event_config ec
    JOIN public.teams t ON t.event_id = ec.event_id
    WHERE t.id = v_team;
    v_decay := COALESCE(v_decay, 5);
    v_min_pts := COALESCE(v_min_pts, 20);

    SELECT MIN(assigned_at) INTO v_clock_start
    FROM public.challenge_assignments
    WHERE team_id = v_team AND checkpoint_id = v_checkpoint;

    v_elapsed_min := EXTRACT(EPOCH FROM (now() - v_clock_start)) / 60.0;
    v_points := GREATEST(v_min_pts, v_max_points - (v_decay * FLOOR(v_elapsed_min))::INT);
  END IF;

  INSERT INTO public.challenge_attempts
    (team_id, challenge_id, submitted_by, answer, is_correct, points_awarded)
  VALUES (v_team, p_challenge_id, v_user, p_submitted_answer, v_is_correct, v_points);

  IF NOT v_is_correct THEN
    -- Questions served at this checkpoint so far (initial + rerolls). Same
    -- gauge reroll_question uses to decide "no rerolls left".
    SELECT COUNT(*) INTO v_count
    FROM public.challenge_assignments
    WHERE team_id = v_team AND checkpoint_id = v_checkpoint;

    SELECT COALESCE(ec.max_rerolls, 2), COALESCE(ec.fail_penalty, 50)
    INTO v_max_rerolls, v_penalty
    FROM public.event_config ec
    JOIN public.teams t ON t.event_id = ec.event_id
    WHERE t.id = v_team;
    v_max_rerolls := COALESCE(v_max_rerolls, 2);
    v_penalty := COALESCE(v_penalty, 50);

    -- Rerolls exhausted → auto-fail (penalty + fragment + advance).
    IF (v_count - 1) >= v_max_rerolls THEN
      UPDATE public.challenge_assignments SET status = 'FAILED' WHERE id = v_assignment_id;

      SELECT display_order INTO v_seq FROM public.map_checkpoints WHERE id = v_checkpoint;
      IF v_seq IS NOT NULL THEN
        INSERT INTO public.team_fragments (team_id, fragment_key)
        VALUES (v_team, v_seq::TEXT)
        ON CONFLICT (team_id, fragment_key) DO NOTHING;
      END IF;

      INSERT INTO public.penalties (team_id, reason, points_deducted, issued_by)
      VALUES (v_team, 'Checkpoint failed - rerolls exhausted', v_penalty, NULL);

      PERFORM public.advance_team_route(v_team);

      RETURN jsonb_build_object(
        'success', true, 'is_correct', false, 'auto_failed', true,
        'penalty', v_penalty, 'fragment_sequence', v_seq
      );
    END IF;

    -- Rerolls remain → stay active, no penalty.
    UPDATE public.challenge_assignments SET status = 'IN_PROGRESS'
    WHERE id = v_assignment_id AND status = 'UNLOCKED';
    RETURN jsonb_build_object('success', true, 'is_correct', false);
  END IF;

  UPDATE public.challenge_assignments SET status = 'SOLVED' WHERE id = v_assignment_id;

  SELECT display_order INTO v_seq FROM public.map_checkpoints WHERE id = v_checkpoint;
  IF v_seq IS NOT NULL THEN
    INSERT INTO public.team_fragments (team_id, fragment_key)
    VALUES (v_team, v_seq::TEXT)
    ON CONFLICT (team_id, fragment_key) DO NOTHING;
  END IF;

  PERFORM public.advance_team_route(v_team);

  RETURN jsonb_build_object(
    'success', true, 'is_correct', true,
    'points_awarded', v_points, 'fragment_sequence', v_seq
  );
END;
$$;

-- -------------------------------------------------------------------------
-- Admin: mark the current question failed. Fragment revealed anyway
-- (progression guaranteed) + a negative-points penalty; then advance.
-- -------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.fail_checkpoint(p_team_id UUID, p_challenge_id UUID)
RETURNS JSONB
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_admin UUID := auth.uid();
  v_checkpoint UUID;
  v_seq INT;
  v_penalty INT;
BEGIN
  IF NOT public.is_admin(v_admin) THEN
    RAISE EXCEPTION 'Access denied: admin only';
  END IF;

  SELECT checkpoint_id INTO v_checkpoint
  FROM public.challenge_assignments
  WHERE team_id = p_team_id AND challenge_id = p_challenge_id
    AND status IN ('UNLOCKED', 'IN_PROGRESS')
  ORDER BY assigned_at DESC
  LIMIT 1;

  IF v_checkpoint IS NULL THEN
    RAISE EXCEPTION 'No active question to fail for this team/challenge';
  END IF;

  UPDATE public.challenge_assignments SET status = 'FAILED'
  WHERE team_id = p_team_id AND challenge_id = p_challenge_id AND checkpoint_id = v_checkpoint;

  SELECT display_order INTO v_seq FROM public.map_checkpoints WHERE id = v_checkpoint;
  IF v_seq IS NOT NULL THEN
    INSERT INTO public.team_fragments (team_id, fragment_key)
    VALUES (p_team_id, v_seq::TEXT)
    ON CONFLICT (team_id, fragment_key) DO NOTHING;
  END IF;

  SELECT COALESCE(ec.fail_penalty, 50) INTO v_penalty
  FROM public.event_config ec
  JOIN public.teams t ON t.event_id = ec.event_id
  WHERE t.id = p_team_id;
  v_penalty := COALESCE(v_penalty, 50);

  INSERT INTO public.penalties (team_id, reason, points_deducted, issued_by)
  VALUES (p_team_id, 'Checkpoint failed - fragment granted', v_penalty, v_admin);

  PERFORM public.advance_team_route(p_team_id);

  INSERT INTO public.audit_logs (admin_user_id, action, target_type, target_id, metadata)
  VALUES (v_admin, 'FAIL_CHECKPOINT', 'challenge_assignments', p_challenge_id::TEXT,
    jsonb_build_object('team_id', p_team_id, 'checkpoint_id', v_checkpoint, 'penalty', v_penalty));

  RETURN jsonb_build_object('success', true, 'fragment_sequence', v_seq, 'penalty', v_penalty);
END;
$$;

-- -------------------------------------------------------------------------
-- Grants: players call submit + seed; admins call assign/reroll/fail (each
-- self-checks is_admin). Internal helpers stay ungranted.
-- -------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public._claim_random_challenge(UUID) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.advance_team_route(UUID) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.seed_team_route(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.submit_challenge_answer(UUID, TEXT) TO authenticated;
GRANT EXECUTE ON FUNCTION public.assign_random_question(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reroll_question(UUID, UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fail_checkpoint(UUID, UUID) TO authenticated;
