-- =========================================================================
-- HUNTSCAPE: FRAGMENTS SYSTEM SCHEMA
-- =========================================================================

-- Create fragments table
CREATE TABLE IF NOT EXISTS public.fragments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  challenge_id UUID REFERENCES public.challenges(id) ON DELETE CASCADE NOT NULL UNIQUE,
  sequence INT NOT NULL CHECK (sequence BETWEEN 1 AND 6),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row-Level Security
ALTER TABLE public.fragments ENABLE ROW LEVEL SECURITY;

-- Admins have complete read/write access
CREATE POLICY "Admins manage fragments" 
  ON public.fragments FOR ALL TO authenticated 
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- Players can SELECT only rows for challenges their team has completed
CREATE POLICY "Players can select completed fragments"
  ON public.fragments FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.challenge_assignments ca
      WHERE ca.challenge_id = public.fragments.challenge_id
      AND ca.team_id = public.get_user_team_id(auth.uid())
      AND ca.status = 'COMPLETED'
    )
    OR public.is_admin(auth.uid())
  );
