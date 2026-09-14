-- Allow a challenge to accept several correct spellings.
-- correct_answer becomes a '|'-delimited list; a 1-element list (every existing
-- row) behaves exactly as before. Each alias is trimmed + lowercased.
-- Needed for GeoGuessr places like SMV where "SMV" and "SMV Portico" are both right.
--
-- This is the dispenser version of submit_challenge_answer (time-decay scoring,
-- route advance, sequence-keyed fragments, unlimited attempts) with ONLY the
-- answer comparison changed. Keep in sync with random_dispenser_functions.sql.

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

GRANT EXECUTE ON FUNCTION public.submit_challenge_answer(UUID, TEXT) TO authenticated;
