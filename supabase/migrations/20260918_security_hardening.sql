-- =========================================================================
-- HUNTSCAPE: Security hardening — closes issues confirmed OPEN in the live DB
-- during the final pre-production audit. Run in the Supabase SQL editor.
-- Every change was checked against the app: legitimate writes go through
-- SECURITY DEFINER RPCs (which bypass RLS as the function owner) or the
-- service-role admin client (which bypasses RLS), so removing these
-- player-facing policies/grants does not break any real flow.
-- =========================================================================

-- -------------------------------------------------------------------------
-- VULN-02 — Score forgery. A team member could INSERT arbitrary
-- challenge_attempts rows (any points_awarded) directly via PostgREST; the
-- leaderboard sums points_awarded. All legitimate attempts are written inside
-- submit_challenge_answer (SECURITY DEFINER), so players never need direct
-- INSERT. Remove the player INSERT policy.
-- -------------------------------------------------------------------------
DROP POLICY IF EXISTS "Team members can insert attempts" ON public.challenge_attempts;

-- -------------------------------------------------------------------------
-- VULN-06 — Team-state tampering. A team leader/member could UPDATE any
-- teams column (current_checkpoint_id, status, event_id, …) — enough to
-- re-route, replay solved checkpoints, or lift a DISQUALIFIED status.
-- current_checkpoint_id is set only by advance/seed_team_route (SECURITY
-- DEFINER); status/name only by the admin service-role client. Remove the
-- broad player UPDATE policy (admins keep the "Admins manage teams" ALL policy).
-- -------------------------------------------------------------------------
DROP POLICY IF EXISTS "Team leader or members can update team details" ON public.teams;

-- -------------------------------------------------------------------------
-- VULN-03 — Internal routing/claim functions were EXECUTE-able by anon and
-- authenticated (the original REVOKE named the wrong signature, so it never
-- applied). They are only ever called from other SECURITY DEFINER functions
-- (as owner) or the service-role admin client, so revoke public callers.
-- -------------------------------------------------------------------------
REVOKE EXECUTE ON FUNCTION public.advance_team_route(UUID) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public._claim_random_challenge(UUID, TEXT) FROM anon, authenticated;

-- Enumeration oracles: is_admin / get_user_team_id are used only inside RLS
-- (as SECURITY DEFINER), never called directly by the app. get_team_by_code is
-- called by authenticated players (join flow) but never anonymously.
REVOKE EXECUTE ON FUNCTION public.is_admin(UUID) FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.get_user_team_id(UUID) FROM anon, authenticated;
-- get_team_by_code is a drift function (not in repo); guard the revoke so an
-- unexpected signature can't abort the rest of this migration. It stays
-- executable by authenticated players (the team-join flow needs it).
DO $$
BEGIN
  EXECUTE 'REVOKE EXECUTE ON FUNCTION public.get_team_by_code(TEXT) FROM anon';
EXCEPTION WHEN undefined_function THEN
  RAISE NOTICE 'get_team_by_code(TEXT) not found; skipping revoke (verify its signature manually).';
END $$;

-- -------------------------------------------------------------------------
-- VULN-07 — seed_team_route authorization failed OPEN when the caller had no
-- team (NULL comparison). Re-assert with COALESCE(... ) IS NOT TRUE so a
-- caller who is neither an admin nor a member of p_team_id is rejected.
-- Behaviour for legitimate callers (own team / admin) is unchanged.
-- -------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.seed_team_route(p_team_id UUID)
RETURNS UUID
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_cur UUID;
BEGIN
  IF COALESCE(
       public.is_admin(auth.uid()) OR public.get_user_team_id(auth.uid()) = p_team_id,
       FALSE
     ) IS NOT TRUE THEN
    RAISE EXCEPTION 'Not authorized for this team';
  END IF;

  SELECT current_checkpoint_id INTO v_cur FROM public.teams WHERE id = p_team_id;
  IF v_cur IS NOT NULL THEN
    RETURN v_cur;
  END IF;
  RETURN public.advance_team_route(p_team_id);
END;
$$;
GRANT EXECUTE ON FUNCTION public.seed_team_route(UUID) TO authenticated;

-- -------------------------------------------------------------------------
-- VULN-14 — A player could freely PATCH their own registration_number
-- (identity spoofing on rosters/leaderboards). Freeze it the same way role is
-- frozen: a non-admin authenticated UPDATE can't change it. Signup and profile
-- provisioning run as the service role (auth.uid() IS NULL) and are unaffected,
-- so the number set at registration is still written normally.
-- -------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.preserve_role_on_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_admin(auth.uid()) THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      NEW.role := OLD.role;
    END IF;
    IF NEW.registration_number IS DISTINCT FROM OLD.registration_number THEN
      NEW.registration_number := OLD.registration_number;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
-- (trigger tr_preserve_role_on_update already points at this function)

-- -------------------------------------------------------------------------
-- NEW-1 — map_checkpoints leaked challenge_id / question_type to players
-- (a drift SELECT policy; the design intends players read the challenge_id-free
-- active_checkpoints view). Drop every player-facing SELECT policy; the admin
-- "manage" ALL policy (cmd = ALL) is left intact, and the active_checkpoints
-- view keeps working (it runs as its owner). The app no longer reads
-- map_checkpoints directly on player paths (see checkpoint/challenge actions).
-- -------------------------------------------------------------------------
DO $$
DECLARE p record;
BEGIN
  FOR p IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'map_checkpoints' AND cmd = 'SELECT'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.map_checkpoints', p.policyname);
  END LOOP;
END $$;
