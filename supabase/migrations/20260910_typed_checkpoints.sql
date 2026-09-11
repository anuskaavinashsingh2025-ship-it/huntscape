-- =========================================================================
-- HUNTSCAPE: Type-scoped dispensing — each place serves one cipher type.
-- Schema + data only. Re-run supabase/random_dispenser_functions.sql after.
-- Run in the Supabase SQL editor (DB-password auth fails from scripts).
-- =========================================================================

-- 1. Questions carry a cipher category, derived from the "Prefix #NN" title
--    convention the seed scripts use. Legacy demo Qs (no " #") stay NULL =
--    untyped, so they're never dispensed at a typed place.
ALTER TABLE public.challenges ADD COLUMN IF NOT EXISTS category TEXT;

UPDATE public.challenges
   SET category = split_part(title, ' #', 1)
 WHERE title LIKE '% #%';

CREATE INDEX IF NOT EXISTS idx_challenges_category
  ON public.challenges (category) WHERE repetition = FALSE;

-- 2. Each place is assigned one question type. NULL = untyped → full pool
--    (back-compat, and the still-unwired 6th place).
ALTER TABLE public.map_checkpoints ADD COLUMN IF NOT EXISTS question_type TEXT;

-- Seed 5 of the 6 places by display_order; 6th left NULL to wire later.
UPDATE public.map_checkpoints mc
   SET question_type = m.t
  FROM (VALUES (1,'Polybius'),(2,'Base64'),(3,'ASCII'),(4,'Morse'),(5,'Pictogram'))
       AS m(ord, t)
 WHERE mc.display_order = m.ord;
