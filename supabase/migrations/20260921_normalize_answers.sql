-- =========================================================================
-- HUNTSCAPE: Server-side answer normalization for submit_challenge_answer.
-- =========================================================================
--
-- WHAT: fix "cat's out" vs "cats out" being scored WRONG. Both sides of the
-- comparison inside submit_challenge_answer are now passed through a shared
-- deterministic normalizer. Comparison is still done server-side and answers
-- still never leave the DB.
--
-- RULES (applied in order, to BOTH the submitted answer and each stored
-- '|'-alias):
--   1. lower() -- Unicode-aware case fold
--   2. delete every apostrophe variant: ASCII ', U+2018, U+2019, U+02BC
--   3. collapse whitespace runs to a single ASCII space
--   4. trim leading/trailing whitespace
--
-- Explicitly NOT normalized: hyphens, periods, commas, other punctuation,
-- letters. That keeps distinct answers distinct -- "cat" vs "catch",
-- "Mr. India" vs "mr india" (still fine as neither is contested), "in" vs
-- "on", etc. -- while accepting the formatting-only differences the players
-- were actually failing on.
--
-- SAFETY AUDIT (run against the 238 live solutions before writing this):
--   * 2 answers contain apostrophes (Cat's out, I'm into you) -- the target
--     of this fix.
--   * 0 collisions: no pair of distinct solutions normalizes to the same
--     canonical form. So apostrophe stripping is safe on this dataset.
--
-- Does NOT change: FOR UPDATE lock, 5-attempt cap, reroll auto-fail, penalty
-- / fragment / advance semantics, alias splitting via '|', time-decay scoring.
-- The only line replaced is the comparison. All other RPC hardening
-- (20260917_max_attempts_5, 20260918_security_hardening, 20260919_event_timer_bonus)
-- is preserved verbatim.

-- ------------------------------------------------------------------
-- Shared normalizer. IMMUTABLE + PARALLEL SAFE so the planner can inline.
-- Revoked from anon/authenticated: callable only from SECURITY DEFINER
-- functions (they run as the definer, which owns this function).
-- ------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.normalize_answer(p_input TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $$
  SELECT btrim(
    regexp_replace(
      translate(
        lower(COALESCE(p_input, '')),
        U&'\2019\2018\02BC' || '''',
        ''
      ),
      '\s+', ' ', 'g'
    )
  );
$$;

REVOKE EXECUTE ON FUNCTION public.normalize_answer(TEXT) FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.normalize_answer(TEXT) FROM anon, authenticated;

-- ------------------------------------------------------------------
-- Re-emit submit_challenge_answer. Body is IDENTICAL to the version installed
-- by 20260917_max_attempts_5.sql (FOR UPDATE lock, 5-attempt cap, auto-fail,
-- fragment/penalty/advance) EXCEPT the answer-comparison line, which now uses
-- normalize_answer on both sides. Keep in sync with 20260917 on any future
-- changes.
-- ------------------------------------------------------------------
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
  v_attempts INT;
  v_max_attempts CONSTANT INT := 5;
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT team_id INTO v_team FROM public.team_members WHERE user_id = v_user LIMIT 1;
  IF v_team IS NULL THEN RAISE EXCEPTION 'User is not on a team'; END IF;

  -- Serialize concurrent submissions on the team's assignment row.
  SELECT id, status, checkpoint_id INTO v_assignment_id, v_status, v_checkpoint
  FROM public.challenge_assignments
  WHERE team_id = v_team AND challenge_id = p_challenge_id
  ORDER BY assigned_at DESC
  LIMIT 1
  FOR UPDATE;

  IF v_assignment_id IS NULL THEN RAISE EXCEPTION 'Challenge not assigned to this team'; END IF;
  IF v_status NOT IN ('UNLOCKED', 'IN_PROGRESS') THEN
    RAISE EXCEPTION 'Challenge is not active (status: %)', v_status;
  END IF;

  SELECT COUNT(*) INTO v_attempts
  FROM public.challenge_attempts
  WHERE team_id = v_team AND challenge_id = p_challenge_id;
  IF v_attempts >= v_max_attempts THEN
    RAISE EXCEPTION 'Maximum attempts (%) already used', v_max_attempts;
  END IF;

  SELECT c.points, s.correct_answer INTO v_max_points, v_correct
  FROM public.challenges c
  JOIN public.challenge_solutions s ON s.challenge_id = c.id
  WHERE c.id = p_challenge_id;
  IF v_correct IS NULL THEN RAISE EXCEPTION 'Challenge has no solution'; END IF;

  -- Normalized, case/whitespace/apostrophe-insensitive comparison. Still splits
  -- on '|' so multi-alias solutions (e.g. "SJT|Silver Jubilee Tower") work.
  v_is_correct := public.normalize_answer(p_submitted_answer) IN (
    SELECT public.normalize_answer(alias)
    FROM unnest(string_to_array(v_correct, '|')) AS alias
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

  -- ---------- WRONG ----------
  IF NOT v_is_correct THEN
    v_attempts := v_attempts + 1;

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

    IF v_attempts >= v_max_attempts OR (v_count - 1) >= v_max_rerolls THEN
      UPDATE public.challenge_assignments SET status = 'FAILED' WHERE id = v_assignment_id;

      SELECT display_order INTO v_seq FROM public.map_checkpoints WHERE id = v_checkpoint;
      IF v_seq IS NOT NULL THEN
        INSERT INTO public.team_fragments (team_id, fragment_key)
        VALUES (v_team, v_seq::TEXT)
        ON CONFLICT (team_id, fragment_key) DO NOTHING;
      END IF;

      INSERT INTO public.penalties (team_id, reason, points_deducted, issued_by)
      VALUES (v_team, 'Checkpoint failed - attempts exhausted', v_penalty, NULL);

      PERFORM public.advance_team_route(v_team);

      RETURN jsonb_build_object(
        'success', true, 'is_correct', false, 'auto_failed', true,
        'penalty', v_penalty, 'attempts_used', v_attempts, 'fragment_sequence', v_seq
      );
    END IF;

    UPDATE public.challenge_assignments SET status = 'IN_PROGRESS'
    WHERE id = v_assignment_id AND status = 'UNLOCKED';
    RETURN jsonb_build_object('success', true, 'is_correct', false, 'attempts_used', v_attempts);
  END IF;

  -- ---------- CORRECT ----------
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
    'points_awarded', v_points, 'attempts_used', v_attempts + 1, 'fragment_sequence', v_seq
  );
END;
$$;

GRANT EXECUTE ON FUNCTION public.submit_challenge_answer(UUID, TEXT) TO authenticated;
