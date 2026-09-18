-- =========================================================================
-- HUNTSCAPE: Revert maximum team size 5 -> 4.
-- =========================================================================
--
-- Supersedes 20260920_team_size_5.sql. Same authoritative source
-- (public.event_config.max_team_size) and same trigger
-- (public.check_team_membership_limits) enforcing the cap with FOR UPDATE
-- row-locking under concurrent joins. Only the ceiling value changes; the
-- security migrations (20260918_security_hardening) and every other RPC /
-- policy / grant are untouched.
--
-- 20260920_team_size_5.sql is NOT edited (it was already applied to
-- production); this new migration reverses its data + function-body effects.
--
-- Run in the Supabase SQL editor.

-- 1. Move the schema default back.
ALTER TABLE public.event_config ALTER COLUMN max_team_size SET DEFAULT 4;

-- 2. Move existing rows that still hold the 5-default back to 4. Rows
--    manually tuned to something other than 5 keep their custom value.
UPDATE public.event_config SET max_team_size = 4 WHERE max_team_size = 5;

-- 3. Restore the trigger fallback to 4 so event_config rows that resolve to
--    NULL default to 4 rather than 5. Body is otherwise byte-identical to
--    20260920_team_size_5.sql (which was itself byte-identical to schema.sql
--    modulo the ceiling value) -- FOR UPDATE lock, leader uniqueness and
--    error message all preserved.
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

  -- Get max team size from config (fallback to 4).
  SELECT COALESCE(max_team_size, 4) INTO max_size
  FROM public.event_config ec
  JOIN public.teams t ON t.event_id = ec.event_id
  WHERE t.id = NEW.team_id;

  IF max_size IS NULL THEN
    max_size := 4;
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
