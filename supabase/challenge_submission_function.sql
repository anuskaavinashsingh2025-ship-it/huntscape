-- SECURITY DEFINER function for secure challenge answer submission
-- This function runs with elevated privileges to bypass RLS, but performs
-- all security checks internally to ensure only valid state transitions occur.

CREATE OR REPLACE FUNCTION public.submit_challenge_answer(
  p_challenge_id UUID,
  p_submitted_answer TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID;
  v_team_id UUID;
  v_assignment_id UUID;
  v_current_status TEXT;
  v_challenge_points INT;
  v_correct_answer TEXT;
  v_is_correct BOOLEAN;
  v_attempt_count INT;
  v_new_status TEXT;
  v_result JSONB;
BEGIN
  -- 1. Get authenticated user
  v_user_id := auth.uid();
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: No authenticated user';
 END IF;

  -- 2. Get user's team
  SELECT team_id INTO v_team_id
  FROM public.team_members
  WHERE user_id = v_user_id
  LIMIT 1;

  IF v_team_id IS NULL THEN
    RAISE EXCEPTION 'User is not a member of any team';
  END IF;

  -- 3. Verify assignment exists and belongs to this team
  SELECT id, status INTO v_assignment_id, v_current_status
  FROM public.challenge_assignments
  WHERE team_id = v_team_id AND challenge_id = p_challenge_id
  LIMIT 1;

  IF v_assignment_id IS NULL THEN
    RAISE EXCEPTION 'Challenge not assigned to this team';
  END IF;

  -- 4. Verify assignment is in a valid state for submission
  IF v_current_status NOT IN ('UNLOCKED', 'IN_PROGRESS') THEN
    RAISE EXCEPTION 'Challenge is not currently active for submission (status: %)', v_current_status;
  END IF;

  -- 5. Count existing attempts for this team/challenge
  SELECT COUNT(*) INTO v_attempt_count
  FROM public.challenge_attempts
  WHERE team_id = v_team_id AND challenge_id = p_challenge_id;

  IF v_attempt_count >= 2 THEN
    RAISE EXCEPTION 'Maximum attempts (2) already used';
  END IF;

  -- 6. Get challenge points and correct answer
  SELECT c.points, s.correct_answer INTO v_challenge_points, v_correct_answer
  FROM public.challenges c
  INNER JOIN public.challenge_solutions s ON s.challenge_id = c.id
  WHERE c.id = p_challenge_id;

  IF v_challenge_points IS NULL THEN
    RAISE EXCEPTION 'Challenge not found';
  END IF;

  -- 7. Validate answer (case-insensitive, trimmed)
  v_is_correct := (TRIM(LOWER(p_submitted_answer)) = TRIM(LOWER(v_correct_answer)));

  -- 8. Insert the attempt
  INSERT INTO public.challenge_attempts (
    team_id,
    challenge_id,
    submitted_by,
    answer,
    is_correct,
    points_awarded
  ) VALUES (
    v_team_id,
    p_challenge_id,
    v_user_id,
    p_submitted_answer,
    v_is_correct,
    CASE WHEN v_is_correct THEN v_challenge_points ELSE 0 END
  );

  -- 9. Determine new status based on correctness and attempt count
  IF v_is_correct THEN
    v_new_status := 'SOLVED';
  ELSE
    v_attempt_count := v_attempt_count + 1; -- Increment for the attempt we just inserted
    IF v_attempt_count >= 2 THEN
      v_new_status := 'FAILED';
    ELSE
      v_new_status := 'IN_PROGRESS';
    END IF;
  END IF;

  -- 10. Update assignment status
  UPDATE public.challenge_assignments
  SET status = v_new_status
  WHERE id = v_assignment_id AND status = v_current_status;

  -- 11. If solved, reveal the fragment for this team
  IF v_is_correct THEN
    INSERT INTO public.team_fragments (team_id, fragment_key, unlocked_at)
    VALUES (v_team_id, p_challenge_id::TEXT, NOW())
    ON CONFLICT (team_id, fragment_key) DO NOTHING;
  END IF;

  -- 12. Return result
  v_result := jsonb_build_object(
    'success', true,
    'is_correct', v_is_correct,
    'new_status', v_new_status,
    'attempts_used', v_attempt_count + 1,
    'points_awarded', CASE WHEN v_is_correct THEN v_challenge_points ELSE 0 END
  );

  RETURN v_result;
END;
$$;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION public.submit_challenge_answer(UUID, TEXT) TO authenticated;
