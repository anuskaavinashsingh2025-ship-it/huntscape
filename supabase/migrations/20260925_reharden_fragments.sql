-- =========================================================================
-- HUNTSCAPE: Re-assert per-team SELECT gate on public.fragments.
-- =========================================================================
--
-- Discovered during the 6-fragment final-link work: a direct PostgREST call
-- to /rest/v1/fragments returned all 6 rows regardless of the caller's team
-- unlock ledger. The server action (getProgressDetailsAction) does a
-- separate application-level gate against public.team_fragments, so the UI
-- was still correct, but the raw REST endpoint leaked the fragment text --
-- and with the real Google Drive link now written into those rows, that
-- would let a determined player reconstruct the final URL without solving.
--
-- Fix: drop every SELECT policy on public.fragments (idempotent) and
-- re-emit the strict per-sequence policy from 20260909_random_question_dispenser.sql
-- that ties visibility to public.team_fragments. Also ensures RLS is on.
--
-- 20260909_random_question_dispenser.sql is left UNTOUCHED (that migration
-- already ran; this one just re-asserts the intended end state).

DO $$
DECLARE p record;
BEGIN
  FOR p IN
    SELECT policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'fragments' AND cmd = 'SELECT'
  LOOP
    EXECUTE format('DROP POLICY %I ON public.fragments', p.policyname);
  END LOOP;
END $$;

ALTER TABLE public.fragments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Players can select unlocked fragments"
  ON public.fragments FOR SELECT TO authenticated
  USING (
    public.is_admin(auth.uid())
    OR EXISTS (
      SELECT 1 FROM public.team_fragments tf
      WHERE tf.team_id = public.get_user_team_id(auth.uid())
        AND tf.fragment_key = public.fragments.sequence::text
    )
  );
