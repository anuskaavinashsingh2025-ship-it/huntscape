-- =========================================================================
-- HUNTSCAPE: Time-decay scoring = 1 point per 6 seconds, min points = 40.
-- =========================================================================
--
-- Old rule (20260921_normalize_answers.sql): 5 points per minute, min 20.
-- New rule: 1 point per 6 seconds (i.e. 10 points per minute -- 2x faster),
-- min 40. Rebuckets from minutes to 6-second slices.
--
-- The RPC body is BYTE-IDENTICAL to the version installed by
-- 20260921_normalize_answers.sql except for the correct-branch scoring
-- computation, which now reads a new configurable column
-- (event_config.time_decay_seconds_per_point) and buckets by seconds. All
-- other properties -- FOR UPDATE lock, 5-attempt cap, alias split via '|',
-- normalize_answer, reroll auto-fail, fragment / penalty / advance -- are
-- preserved.
--
-- Run in the Supabase SQL editor.

-- 1. Config: add the new bucket-size column (seconds per 1 point of decay);
--    bump the min-points default and running-row value.
ALTER TABLE public.event_config
  ADD COLUMN IF NOT EXISTS time_decay_seconds_per_point INT NOT NULL DEFAULT 6;

ALTER TABLE public.event_config ALTER COLUMN min_question_points SET DEFAULT 40;

UPDATE public.event_config
   SET min_question_points          = 40,
       time_decay_seconds_per_point = 6,
       updated_at                   = now()
 WHERE min_question_points = 20                       -- only rows still on old default
    OR time_decay_seconds_per_point IS DISTINCT FROM 6;

-- 2. Re-emit submit_challenge_answer with the new scoring block. Every other
--    branch (WRONG / auto-fail / correct fragment+advance) is untouched.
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
  v_decay_sec INT;
  v_min_pts INT;
  v_clock_start TIMESTAMPTZ;
  v_elapsed_sec NUMERIC;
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

  v_is_correct := public.normalize_answer(p_submitted_answer) IN (
    SELECT public.normalize_answer(alias)
    FROM unnest(string_to_array(v_correct, '|')) AS alias
  );

  IF v_is_correct THEN
    -- Bucketed decay: FLOOR(elapsed_sec / v_decay_sec) points off,
    -- floored at v_min_pts. Same clock_start as before (MIN(assigned_at)
    -- per checkpoint, survives rerolls).
    SELECT COALESCE(ec.time_decay_seconds_per_point, 6), COALESCE(ec.min_question_points, 40)
    INTO v_decay_sec, v_min_pts
    FROM public.event_config ec
    JOIN public.teams t ON t.event_id = ec.event_id
    WHERE t.id = v_team;
    v_decay_sec := COALESCE(v_decay_sec, 6);
    v_min_pts   := COALESCE(v_min_pts, 40);
    IF v_decay_sec <= 0 THEN v_decay_sec := 6; END IF;

    SELECT MIN(assigned_at) INTO v_clock_start
    FROM public.challenge_assignments
    WHERE team_id = v_team AND checkpoint_id = v_checkpoint;

    v_elapsed_sec := EXTRACT(EPOCH FROM (now() - v_clock_start));
    v_points := GREATEST(v_min_pts, v_max_points - FLOOR(v_elapsed_sec / v_decay_sec)::INT);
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
