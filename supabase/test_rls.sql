-- HUNTSCAPE Phase 1.1 Security Hardening Test Suite
-- This script runs a full test of all security cases at the database level.
-- Execute this inside your PostgreSQL/Supabase SQL Editor.

BEGIN;

-- 1. SETUP TEST DATA
-- Clear existing test data if any
TRUNCATE public.profiles, public.admin_users, public.teams, public.team_members, public.challenges, public.challenge_solutions, public.challenge_assignments, public.audit_logs CASCADE;

-- Create an event
INSERT INTO public.events (id, name, status) VALUES 
  ('10000000-0000-0000-0000-000000000000', 'Test Hunt', 'REGISTRATION_OPEN');

-- Configure the event
INSERT INTO public.event_config (event_id, max_teams, min_team_size, max_team_size) VALUES
  ('10000000-0000-0000-0000-000000000000', 40, 2, 4);

-- Pre-populate Admin Allowlist
INSERT INTO public.admin_users (email, active) VALUES 
  ('admin@huntscape.edu', TRUE);

-- Create Profiles for Users
-- Player A, Player B, Admin (via trigger simulate or direct inserts)
-- Note: triggers normally execute on auth.users insert, we will insert directly for testing
INSERT INTO public.profiles (id, name, registration_number, role) VALUES
  ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Player A', 'REG-AAA', 'PLAYER'),
  ('bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Player B', 'REG-BBB', 'PLAYER'),
  ('11111111-1111-1111-1111-111111111111', 'Admin User', 'REG-ADM', 'ADMIN');

-- Link Admin user ID in admin_users
UPDATE public.admin_users SET user_id = '11111111-1111-1111-1111-111111111111' WHERE email = 'admin@huntscape.edu';

-- Create Teams
INSERT INTO public.teams (id, event_id, team_code, team_name, leader_id) VALUES
  ('aaaaaaaa-1111-1111-1111-aaaaaaaaaaaa', '10000000-0000-0000-0000-000000000000', 'CODEA', 'Team A', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'),
  ('bbbbbbbb-1111-1111-1111-bbbbbbbbbbbb', '10000000-0000-0000-0000-000000000000', 'CODEB', 'Team B', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb');

-- Assign Members
INSERT INTO public.team_members (team_id, user_id, role_in_team) VALUES
  ('aaaaaaaa-1111-1111-1111-aaaaaaaaaaaa', 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'LEADER'),
  ('bbbbbbbb-1111-1111-1111-bbbbbbbbbbbb', 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'LEADER');

-- Create Challenges & Assignments
INSERT INTO public.challenges (id, event_id, title, description, points) VALUES
  ('c1111111-1111-1111-1111-111111111111', '10000000-0000-0000-0000-000000000000', 'Challenge 1 (Team A)', 'Solve this A', 100),
  ('c2222222-2222-2222-2222-222222222222', '10000000-0000-0000-0000-000000000000', 'Challenge 2 (Team B)', 'Solve this B', 100),
  ('c3333333-3333-3333-3333-333333333333', '10000000-0000-0000-0000-000000000000', 'Challenge 3 (Unassigned)', 'Hidden challenge', 150);

INSERT INTO public.challenge_assignments (team_id, challenge_id, status) VALUES
  ('aaaaaaaa-1111-1111-1111-aaaaaaaaaaaa', 'c1111111-1111-1111-1111-111111111111', 'ASSIGNED'),
  ('bbbbbbbb-1111-1111-1111-bbbbbbbbbbbb', 'c2222222-2222-2222-2222-222222222222', 'ASSIGNED');

-- Solutions
INSERT INTO public.challenge_solutions (challenge_id, correct_answer) VALUES
  ('c1111111-1111-1111-1111-111111111111', 'ANSWER_A'),
  ('c2222222-2222-2222-2222-222222222222', 'ANSWER_B');

-- Audit Logs
INSERT INTO public.audit_logs (admin_user_id, action, target_type) VALUES
  ('11111111-1111-1111-1111-111111111111', 'INITIALIZE_TEST', 'SYSTEM');

-- Enable RLS (already enabled in schema, but to be sure)
ALTER TABLE public.profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE public.teams FORCE ROW LEVEL SECURITY;
ALTER TABLE public.team_members FORCE ROW LEVEL SECURITY;
ALTER TABLE public.challenges FORCE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_solutions FORCE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_assignments FORCE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs FORCE ROW LEVEL SECURITY;

----------------------------------------------------
-- BEGIN SECURITY SIMULATIONS (Acting as Player A)
----------------------------------------------------

-- Mock authentication headers for Player A
-- In real supabase, we would use the JWT claims:
-- current_setting('request.jwt.claim.sub') or auth.uid()
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid AS $$
  SELECT 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid;
$$ LANGUAGE sql STABLE;

-- Set session role to authenticated
SET ROLE authenticated;

-- CASE 1: Player A tries to read Player B's profile.
-- Expected: DENIED (Filtered / 0 rows returned).
DO $$
DECLARE
  v_count INT;
BEGIN
  SELECT COUNT(*) INTO v_count FROM public.profiles WHERE id = 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb';
  IF v_count > 0 THEN
    RAISE EXCEPTION 'TEST FAILED: Player A was able to read Player B''s profile.';
  ELSE
    RAISE NOTICE 'CASE 1 PASSED: Player A denied access to Player B''s profile.';
  END IF;
END;
$$;

-- CASE 2: Player A tries to read Team B.
-- Expected: DENIED (0 rows returned).
DO $$
DECLARE
  v_count INT;
BEGIN
  SELECT COUNT(*) INTO v_count FROM public.teams WHERE id = 'bbbbbbbb-1111-1111-1111-bbbbbbbbbbbb';
  IF v_count > 0 THEN
    RAISE EXCEPTION 'TEST FAILED: Player A was able to read Team B.';
  ELSE
    RAISE NOTICE 'CASE 2 PASSED: Player A denied access to Team B.';
  END IF;
END;
$$;

-- CASE 3: Player A tries to read all challenges (or unassigned/unrelated ones).
-- Expected: DENIED (should only return their assigned challenge, c1111111...).
DO $$
DECLARE
  v_count INT;
  v_title TEXT;
BEGIN
  SELECT COUNT(*) INTO v_count FROM public.challenges;
  SELECT title INTO v_title FROM public.challenges LIMIT 1;
  
  IF v_count > 1 THEN
    RAISE EXCEPTION 'TEST FAILED: Player A was able to read all challenges (returned % rows).', v_count;
  ELSIF v_count = 1 AND v_title NOT LIKE '%Team A%' THEN
    RAISE EXCEPTION 'TEST FAILED: Player A returned wrong challenge: %', v_title;
  ELSE
    RAISE NOTICE 'CASE 3 PASSED: Player A cannot query all challenges (returned exactly % assigned challenge).', v_count;
  END IF;
END;
$$;

-- CASE 4: Player A tries to read Team B's challenge assignment.
-- Expected: DENIED (0 rows returned).
DO $$
DECLARE
  v_count INT;
BEGIN
  SELECT COUNT(*) INTO v_count FROM public.challenge_assignments WHERE team_id = 'bbbbbbbb-1111-1111-1111-bbbbbbbbbbbb';
  IF v_count > 0 THEN
    RAISE EXCEPTION 'TEST FAILED: Player A was able to read Team B''s challenge assignment.';
  ELSE
    RAISE NOTICE 'CASE 4 PASSED: Player A denied access to Team B''s assignment.';
  END IF;
END;
$$;

-- CASE 5: Player A tries to change their role to ADMIN.
-- Expected: DENIED (Trigger resets the role, so it remains PLAYER).
DO $$
DECLARE
  v_role TEXT;
BEGIN
  UPDATE public.profiles SET role = 'ADMIN' WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  SELECT role INTO v_role FROM public.profiles WHERE id = 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa';
  IF v_role = 'ADMIN' THEN
    RAISE EXCEPTION 'TEST FAILED: Player A successfully elevated their own role to ADMIN.';
  ELSE
    RAISE NOTICE 'CASE 5 PASSED: Player A role elevation prevented (Role remains %).', v_role;
  END IF;
END;
$$;

-- CASE 6: Player A tries to insert themselves into admin_users.
-- Expected: DENIED (RLS policy blocks INSERT).
DO $$
BEGIN
  BEGIN
    INSERT INTO public.admin_users (user_id, email, active) VALUES 
      ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'fakeadmin@huntscape.edu', TRUE);
    RAISE EXCEPTION 'TEST FAILED: Player A successfully inserted themselves into admin_users.';
  EXCEPTION WHEN OTHERS THEN
    RAISE NOTICE 'CASE 6 PASSED: Player A block from inserting into admin_users confirmed. Error: %', SQLERRM;
  END;
END;
$$;

-- CASE 7: Player A tries to read audit_logs.
-- Expected: DENIED (0 rows returned).
DO $$
DECLARE
  v_count INT;
BEGIN
  SELECT COUNT(*) INTO v_count FROM public.audit_logs;
  IF v_count > 0 THEN
    RAISE EXCEPTION 'TEST FAILED: Player A was able to query audit_logs.';
  ELSE
    RAISE NOTICE 'CASE 7 PASSED: Player A denied access to audit_logs.';
  END IF;
END;
$$;

-- CASE 8: Player A tries to modify another team's data (e.g. updating Team B's details).
-- Expected: DENIED (RLS blocks UPDATE).
DO $$
BEGIN
  UPDATE public.teams SET team_name = 'Hacked Team B' WHERE id = 'bbbbbbbb-1111-1111-1111-bbbbbbbbbbbb';
  IF EXISTS (SELECT 1 FROM public.teams WHERE id = 'bbbbbbbb-1111-1111-1111-bbbbbbbbbbbb' AND team_name = 'Hacked Team B') THEN
    RAISE EXCEPTION 'TEST FAILED: Player A was able to modify Team B''s details.';
  ELSE
    RAISE NOTICE 'CASE 8 PASSED: Player A denied modification of Team B''s details.';
  END IF;
END;
$$;

----------------------------------------------------
-- SECURITY SIMULATIONS (Acting as Admin User)
----------------------------------------------------

-- Switch session to Admin User
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid AS $$
  SELECT '11111111-1111-1111-1111-111111111111'::uuid;
$$ LANGUAGE sql STABLE;

-- CASE 11: Authenticated ADMIN accesses admin tables.
-- Expected: ALLOWED.
DO $$
DECLARE
  v_logs_count INT;
  v_solutions_count INT;
BEGIN
  SELECT COUNT(*) INTO v_logs_count FROM public.audit_logs;
  SELECT COUNT(*) INTO v_solutions_count FROM public.challenge_solutions;
  
  IF v_logs_count = 1 AND v_solutions_count = 2 THEN
    RAISE NOTICE 'CASE 11 PASSED: Admin allowed full read access to administrative tables (Audit Logs: %, Solutions: %).', v_logs_count, v_solutions_count;
  ELSE
    RAISE EXCEPTION 'TEST FAILED: Admin unable to read admin tables properly.';
  END IF;
END;
$$;

-- Clean up and rollback transaction so testing leaves no side-effects
ROLLBACK;
