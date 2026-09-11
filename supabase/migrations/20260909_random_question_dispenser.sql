-- =========================================================================
-- HUNTSCAPE: Random Timed Question Dispenser (bolted onto checkpoints)
-- Migration — schema changes only. Functions live in
-- challenge_submission_function.sql (re-run after this).
-- =========================================================================

-- -------------------------------------------------------------------------
-- 1. Questions carry an image + a global "served" claim flag
-- -------------------------------------------------------------------------
ALTER TABLE public.challenges ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE public.challenges ADD COLUMN IF NOT EXISTS repetition BOOLEAN NOT NULL DEFAULT FALSE;

-- Partial index makes "grab an unused question" a fast, lock-friendly scan.
CREATE INDEX IF NOT EXISTS idx_challenges_unused
  ON public.challenges (id) WHERE repetition = FALSE;

-- -------------------------------------------------------------------------
-- 2. Repoint challenge_assignments.checkpoint_id at map_checkpoints
--    (it originally referenced the legacy `checkpoints` table, which the app
--    doesn't use — inserting a map_checkpoints id would violate the old FK).
-- -------------------------------------------------------------------------
ALTER TABLE public.challenge_assignments
  DROP CONSTRAINT IF EXISTS challenge_assignments_checkpoint_id_fkey;
ALTER TABLE public.challenge_assignments
  ADD CONSTRAINT challenge_assignments_checkpoint_id_fkey
  FOREIGN KEY (checkpoint_id) REFERENCES public.map_checkpoints(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_assignments_team_checkpoint
  ON public.challenge_assignments (team_id, checkpoint_id);

-- -------------------------------------------------------------------------
-- 3. Fragments keyed by checkpoint order (sequence), not by challenge
-- -------------------------------------------------------------------------
ALTER TABLE public.fragments ALTER COLUMN challenge_id DROP NOT NULL;

-- One fragment per sequence so `sequence = checkpoint.display_order` is a
-- deterministic lookup. (Fresh event: no rows to conflict.)
ALTER TABLE public.fragments DROP CONSTRAINT IF EXISTS fragments_sequence_key;
ALTER TABLE public.fragments ADD CONSTRAINT fragments_sequence_key UNIQUE (sequence);

-- Re-tie the player read policy to the per-team unlock ledger (team_fragments),
-- keyed by sequence, instead of the old challenge-solved check.
DROP POLICY IF EXISTS "Players can select completed fragments" ON public.fragments;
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

-- -------------------------------------------------------------------------
-- 4. Tunable scoring knobs on event_config
-- -------------------------------------------------------------------------
ALTER TABLE public.event_config ADD COLUMN IF NOT EXISTS time_decay_per_min  INT NOT NULL DEFAULT 5;
ALTER TABLE public.event_config ADD COLUMN IF NOT EXISTS min_question_points INT NOT NULL DEFAULT 20;
ALTER TABLE public.event_config ADD COLUMN IF NOT EXISTS fail_penalty        INT NOT NULL DEFAULT 50;
ALTER TABLE public.event_config ADD COLUMN IF NOT EXISTS max_rerolls         INT NOT NULL DEFAULT 2;
-- Per-question MAX points remain in challenges.points (decays down to min_question_points).

-- -------------------------------------------------------------------------
-- 5. Per-team routing pointer: the place a team is heading to / served at.
--    NULL before the event starts and after all 6 places are done.
-- -------------------------------------------------------------------------
ALTER TABLE public.teams
  ADD COLUMN IF NOT EXISTS current_checkpoint_id UUID
  REFERENCES public.map_checkpoints(id) ON DELETE SET NULL;
