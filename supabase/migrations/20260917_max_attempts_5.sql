-- Atomic, concurrency-safe answer submission + authoritative 5-attempt cap.
--
-- Fixes the same-team multiplayer races (verified reproducible):
--   * correct + correct  → BOTH were scored (double points, double advance)
--   * N concurrent wrong  → attempts blew past the cap with NO fail transition,
--                           leaving the checkpoint stuck ACTIVE (can't answer,
--                           can't progress)
--   * stale / late submit after a teammate solved or failed the checkpoint
--
-- Root cause: the assignment row was read and mutated without a lock, and the
-- attempt cap lived only in the application layer (check-then-act). The fix locks
-- the team's assignment row with FOR UPDATE at the top, so every concurrent
-- submission for the same (team, challenge) serializes; each one then re-reads
-- the fresh status and the committed attempt count and makes ONE deterministic
-- transition. Correct/failed become idempotent single-winner outcomes.
--
-- Supersedes the submit_challenge_answer body from
-- 20260914_autofail_on_reroll_exhaust.sql. Scoring, aliases, reroll-exhaustion
-- auto-fail, fragments, penalties and route advancement are otherwise unchanged.
--
-- Run in the Supabase SQL editor (DB-password auth fails from scripts).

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
  v_max_attempts CONSTANT INT := 5;   -- authoritative attempt cap
BEGIN
  IF v_user IS NULL THEN RAISE EXCEPTION 'Unauthorized'; END IF;

  SELECT team_id INTO v_team FROM public.team_members WHERE user_id = v_user LIMIT 1;
  IF v_team IS NULL THEN RAISE EXCEPTION 'User is not on a team'; END IF;

  -- LOCK the team's assignment row for this challenge. Concurrent submissions
  -- from teammates block here until the in-flight one commits, then observe its
  -- result (fresh v_status) — this is what serializes the shared team state.
  SELECT id, status, checkpoint_id INTO v_assignment_id, v_status, v_checkpoint
  FROM public.challenge_assignments
  WHERE team_id = v_team AND challenge_id = p_challenge_id
  ORDER BY assigned_at DESC
  LIMIT 1
  FOR UPDATE;

  IF v_assignment_id IS NULL THEN RAISE EXCEPTION 'Challenge not assigned to this team'; END IF;

  -- Stale / duplicate submit: a teammate already solved or failed this checkpoint.
  IF v_status NOT IN ('UNLOCKED', 'IN_PROGRESS') THEN
    RAISE EXCEPTION 'Challenge is not active (status: %)', v_status;
  END IF;

  -- Committed attempt count for this challenge (accurate now that we hold the lock).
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

  -- ---------- WRONG ----------
  IF NOT v_is_correct THEN
    v_attempts := v_attempts + 1;  -- this wrong answer included

    -- Questions served at this checkpoint so far (initial + rerolls).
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

    -- Auto-fail when the attempt cap is reached OR rerolls are exhausted.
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

    -- Attempts and rerolls remain → stay active, no penalty.
    UPDATE public.challenge_assignments SET status = 'IN_PROGRESS'
    WHERE id = v_assignment_id AND status = 'UNLOCKED';
    RETURN jsonb_build_object('success', true, 'is_correct', false, 'attempts_used', v_attempts);
  END IF;

  -- ---------- CORRECT ----------
  -- Single-winner: the FOR UPDATE lock guarantees only the first correct submit
  -- reaches here; later teammates block, then see status <> active and are
  -- rejected above — so points/advance happen exactly once.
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
