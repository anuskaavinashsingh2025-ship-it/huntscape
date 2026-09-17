-- =========================================================================
-- HUNTSCAPE: Add accepted-answer aliases for 5 specific challenges.
-- =========================================================================
--
-- Data-only change. Uses the existing '|'-separated alias mechanism in
-- public.challenge_solutions.correct_answer, matched server-side by the
-- normalize_answer / submit_challenge_answer pair (20260921_normalize_answers).
-- No schema, RLS, RPC or grant is touched. Solutions are still admin-only.
--
-- Idempotent for the exact target values: re-running yields no net change.
--
-- Challenges updated (looked up by title before writing the migration):
--   GEO #23    99363513-d623-4008-a242-93fcc306136e   PRP -> PRP + Pearl Research Park
--   GEO #32    8dc38724-75df-4068-bd4c-4dd6e0deb23f   TT  -> TT  + Technology Tower
--   GEO #06    d6444255-322f-4d20-9db8-72a2f19832a6   DC  -> DC CAFE + DC + DARLINGS CAFE
--   Morse #36  27401a81-883c-4d1e-a809-088f1de01be9   ABCD -> ABCD + Any body can Dance
--   Morse #37  a4368dea-95f8-4c16-b81c-e789aadf9982   Ms. Dhoni -> Ms dhoni the untold story
--                                                                | MS Dhoni: The Untold Story
--                                                                | MS DHONI THE UNTOLD STORY
--   Morse #19  88e5886d-de07-409c-a647-505bbd7c467c   Scam 1992 -> Scam 1992
--                                                                | Scam 1992: The Harshad Mehta Story
--   Morse #20  245dc63c-009f-4f3d-b5b5-36270119f780   Family man -> Family man | the family man

UPDATE public.challenge_solutions cs
   SET correct_answer = v.new_answer
  FROM (VALUES
    ('99363513-d623-4008-a242-93fcc306136e'::uuid, 'PRP|Pearl Research Park'),
    ('8dc38724-75df-4068-bd4c-4dd6e0deb23f'::uuid, 'TT|Technology Tower'),
    ('d6444255-322f-4d20-9db8-72a2f19832a6'::uuid, 'DC CAFE|DC|DARLINGS CAFE'),
    ('27401a81-883c-4d1e-a809-088f1de01be9'::uuid, 'ABCD|Any body can Dance'),
    ('a4368dea-95f8-4c16-b81c-e789aadf9982'::uuid,
      'Ms dhoni the untold story|MS Dhoni: The Untold Story|MS DHONI THE UNTOLD STORY'),
    ('88e5886d-de07-409c-a647-505bbd7c467c'::uuid,
      'Scam 1992|Scam 1992: The Harshad Mehta Story|Scam 1992 The Harshad Mehta Story'),
    ('245dc63c-009f-4f3d-b5b5-36270119f780'::uuid, 'Family man|the family man')
  ) AS v(challenge_id, new_answer)
 WHERE cs.challenge_id = v.challenge_id;

-- ------------------------------------------------------------------
-- Morse #15: user asked to drop the "NON" prefix from BOTH the puzzle text and
-- the accepted answer. Question text changes are usually out of scope, but this
-- one was explicitly requested. Old morse = "NON CORPORATE CRIMINALS", new
-- morse = "CORPORATE CRIMINAL". This changes public.challenges.description --
-- no other column and no other row is touched.
-- ------------------------------------------------------------------
UPDATE public.challenges
   SET description = '-.-. --- .-. .--. --- .-. .- - . / -.-. .-. .. -- .. -. .- .-..'
 WHERE id = 'a3635a48-e8fe-441f-9c14-06a8d6adb4aa';

UPDATE public.challenge_solutions
   SET correct_answer = 'Corporate Criminal'
 WHERE challenge_id = 'a3635a48-e8fe-441f-9c14-06a8d6adb4aa';
