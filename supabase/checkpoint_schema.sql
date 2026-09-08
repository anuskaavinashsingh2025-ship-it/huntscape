-- =========================================================================
-- HUNTSCAPE: MAP & CHECKPOINT FLOW SCHEMA
-- =========================================================================

-- 1. Create map_checkpoints table
CREATE TABLE IF NOT EXISTS public.map_checkpoints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES public.events(id) ON DELETE CASCADE NOT NULL,
  label TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  distortion_description TEXT,
  challenge_id UUID REFERENCES public.challenges(id) ON DELETE SET NULL,
  display_order INT NOT NULL DEFAULT 0,
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Create team_checkpoint_verifications table
CREATE TABLE IF NOT EXISTS public.team_checkpoint_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID REFERENCES public.teams(id) ON DELETE CASCADE NOT NULL,
  checkpoint_id UUID REFERENCES public.map_checkpoints(id) ON DELETE CASCADE NOT NULL,
  verified_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT unique_team_checkpoint UNIQUE (team_id, checkpoint_id)
);

-- 3. Enable Row-Level Security
ALTER TABLE public.map_checkpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_checkpoint_verifications ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies for map_checkpoints
-- Admins have complete read/write access
CREATE POLICY "Admins manage checkpoints" 
  ON public.map_checkpoints FOR ALL TO authenticated 
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- No direct SELECT policy for players on map_checkpoints table to protect challenge_id.
-- Instead, players query the active_checkpoints view below.

-- 5. RLS Policies for team_checkpoint_verifications
-- Admins can manage all verifications
CREATE POLICY "Admins manage verifications" 
  ON public.team_checkpoint_verifications FOR ALL TO authenticated 
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- Players can only select their own team's verifications
CREATE POLICY "Players can select own team verifications" 
  ON public.team_checkpoint_verifications FOR SELECT TO authenticated 
  USING (team_id = public.get_user_team_id(auth.uid()));

-- 6. Player-Safe active_checkpoints View (Excludes challenge_id)
CREATE OR REPLACE VIEW public.active_checkpoints AS
SELECT 
  id,
  event_id,
  label,
  latitude,
  longitude,
  distortion_description,
  display_order,
  active,
  created_at
FROM public.map_checkpoints
WHERE active = true;

-- Grant select permission on the view to authenticated users
GRANT SELECT ON public.active_checkpoints TO authenticated;
