-- Migration: Add UNIQUE constraint to team_fragments table
-- This is needed for the ON CONFLICT clause in submit_challenge_answer function

-- Add the unique constraint if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint 
    WHERE conname = 'unique_team_fragment'
  ) THEN
    ALTER TABLE public.team_fragments 
    ADD CONSTRAINT unique_team_fragment UNIQUE(team_id, fragment_key);
  END IF;
END $$;
