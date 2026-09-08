-- =========================================================================
-- HUNTSCAPE: CHALLENGE STATUS CONSTRAINT UPDATES
-- =========================================================================

-- Drop the old status check constraint if it exists
ALTER TABLE public.challenge_assignments DROP CONSTRAINT IF EXISTS challenge_assignments_status_check;

-- Add updated constraint to support LOCKED, UNLOCKED, IN_PROGRESS, SOLVED, FAILED
ALTER TABLE public.challenge_assignments ADD CONSTRAINT challenge_assignments_status_check 
  CHECK (status IN ('LOCKED', 'UNLOCKED', 'IN_PROGRESS', 'SOLVED', 'FAILED', 'COMPLETED', 'SKIPPED'));
