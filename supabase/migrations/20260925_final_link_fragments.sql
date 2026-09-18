-- =========================================================================
-- HUNTSCAPE: 6-fragment final-link reveal.
-- =========================================================================
--
-- Data-only. Reuses the existing per-sequence fragments architecture
-- (public.fragments row-per-sequence + public.team_fragments per-team unlock
-- ledger). Application-level gate lives in getProgressDetailsAction; RLS is
-- re-hardened in 20260925_reharden_fragments.sql for defense-in-depth.
--
-- Final destination:
--   https://drive.google.com/file/d/1gGVhiQ-jDzQ_KOP0moWQ-5L6UWTZrd7Z/view
--
-- Six sequential fragments. The 33-char Google Drive file ID is deliberately
-- spread across fragments 3-6 so that no PARTIAL reveal (up to 5/6) yields a
-- usable URL -- drive accepts .../file/d/<ID> without /view, so the ID must
-- never be complete until all six are unlocked.
--
--   1: "https://drive."       (14)
--   2: "google.com/file/"     (16)
--   3: "d/1gGVhiQ-"           (10)   <- ID starts here
--   4: "jDzQ_KOP0m"           (10)
--   5: "oWQ-5L6UWT"           (10)
--   6: "Zrd7Z/view"           (10)   <- ID ends here + suffix
--
-- 14+16+10*4 = 70 = URL length. Concatenated equals the URL byte-for-byte.
-- Idempotent: WHERE sequence = N updates the single row per sequence.

UPDATE public.fragments SET content = 'https://drive.'   WHERE sequence = 1;
UPDATE public.fragments SET content = 'google.com/file/' WHERE sequence = 2;
UPDATE public.fragments SET content = 'd/1gGVhiQ-'       WHERE sequence = 3;
UPDATE public.fragments SET content = 'jDzQ_KOP0m'       WHERE sequence = 4;
UPDATE public.fragments SET content = 'oWQ-5L6UWT'       WHERE sequence = 5;
UPDATE public.fragments SET content = 'Zrd7Z/view'       WHERE sequence = 6;
