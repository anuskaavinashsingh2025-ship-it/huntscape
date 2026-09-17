-- Accept both "SJT" and "Silver Jubilee Tower" for the GEO #28 challenge.
-- The submit_challenge_answer RPC already treats correct_answer as a
-- '|'-delimited alias list (case-insensitive, trimmed) — see
-- 20260914_answer_aliases.sql — so this is a data-only change with no schema or
-- function change and no weakening of validation for any other challenge.
-- Answers remain server-side only (challenge_solutions is admin-only under RLS).

UPDATE public.challenge_solutions
   SET correct_answer = 'SJT|Silver Jubilee Tower'
 WHERE challenge_id = 'fd74094f-c0a1-40c6-9b13-2b5e1e4d1292'
   AND correct_answer = 'SJT';
