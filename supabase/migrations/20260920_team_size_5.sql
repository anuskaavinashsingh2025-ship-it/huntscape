-- =========================================================================
-- HUNTSCAPE: Maximum team size 4 -> 5.
-- =========================================================================
--
-- Authoritative source: public.event_config.max_team_size, enforced by the
-- trigger public.check_team_membership_limits (BEFORE INSERT/UPDATE on
-- team_members) which locks the teams row with FOR UPDATE, so concurrent
-- joins serialize and the size ceiling holds under load. Only the ceiling
-- value changes here -- the concurrency mechanism is unchanged and the
-- previously verified security migrations (20260918_security_hardening,
-- 20260917_max_attempts_5, 20260919_event_timer_bonus) are untouched.
--
-- Run in the Supabase SQL editor.

-- 1. Move the schema default forward for new event configurations.
ALTER TABLE public.event_config ALTER COLUMN max_team_size SET DEFAULT 5;

-- 2. Move existing rows that still hold the previous default. This intentionally
--    does NOT touch rows already customised to something other than 4, so a
--    manually-tuned event keeps its value.
UPDATE public.event_config SET max_team_size = 5 WHERE max_team_size = 4;

-- 3. Keep the trigger fallback consistent with the new default so event_config
--    rows that pre-date the column still resolve to 5 (not 4) when the
--    subquery returns NULL.
CREATE OR REPLACE FUNCTION public.check_team_membership_limits()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  member_count INT;
  max_size INT;
BEGIN
  -- Lock the team row to serialize concurrent joins and prevent race conditions
  PERFORM 1 FROM public.teams WHERE id = NEW.team_id FOR UPDATE;

  -- Get max team size from config (fallback to 5).
  SELECT COALESCE(max_team_size, 5) INTO max_size
  FROM public.event_config ec
  JOIN public.teams t ON t.event_id = ec.event_id
  WHERE t.id = NEW.team_id;

  IF max_size IS NULL THEN
    max_size := 5;
  END IF;

  -- Enforce team size limit
  SELECT COUNT(*) INTO member_count
  FROM public.team_members
  WHERE team_id = NEW.team_id;

  IF member_count >= max_size THEN
    RAISE EXCEPTION 'Team is full. Maximum team size is %.', max_size;
  END IF;

  -- Ensure one leader per team constraint
  IF (TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND NEW.role_in_team IS DISTINCT FROM OLD.role_in_team)) THEN
    IF NEW.role_in_team = 'LEADER' THEN
      IF EXISTS (
        SELECT 1 FROM public.team_members
        WHERE team_id = NEW.team_id AND role_in_team = 'LEADER' AND id IS DISTINCT FROM NEW.id
      ) THEN
        RAISE EXCEPTION 'Team already has a leader.';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;
