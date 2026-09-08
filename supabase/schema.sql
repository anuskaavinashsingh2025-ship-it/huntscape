-- HUNTSCAPE Database Architecture (Phase 1)
-- Complete Schema, Helper Functions, Triggers, and RLS Security Policies

-- 1. EXTENSIONS & SETUP
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Drop existing triggers/functions if re-running
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
DROP FUNCTION IF EXISTS public.handle_new_user();
DROP FUNCTION IF EXISTS public.is_admin(UUID);

-- 2. PROFILES TABLE
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  registration_number TEXT UNIQUE,
  role TEXT NOT NULL DEFAULT 'PLAYER' CHECK (role IN ('PLAYER', 'ADMIN')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. ADMIN ALLOWLIST TABLE
CREATE TABLE IF NOT EXISTS public.admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. EVENTS TABLE
CREATE TABLE IF NOT EXISTS public.events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'DRAFT' CHECK (status IN ('DRAFT', 'REGISTRATION_OPEN', 'REGISTRATION_CLOSED', 'LIVE', 'PAUSED', 'COMPLETED')),
  start_time TIMESTAMPTZ,
  end_time TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. EVENT CONFIG TABLE
CREATE TABLE IF NOT EXISTS public.event_config (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID UNIQUE REFERENCES public.events(id) ON DELETE CASCADE,
  max_teams INT NOT NULL DEFAULT 40,
  min_team_size INT NOT NULL DEFAULT 2,
  max_team_size INT NOT NULL DEFAULT 4,
  num_stages INT NOT NULL DEFAULT 1,
  num_challenges INT NOT NULL DEFAULT 240,
  hint_penalty INT NOT NULL DEFAULT 10,
  wrong_answer_penalty INT NOT NULL DEFAULT 5,
  leaderboard_visibility BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. TEAMS TABLE
CREATE TABLE IF NOT EXISTS public.teams (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES public.events(id) ON DELETE CASCADE,
  team_code TEXT UNIQUE NOT NULL,
  team_name TEXT NOT NULL,
  leader_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'REGISTERED' CHECK (status IN ('REGISTERED', 'ACTIVE', 'DISQUALIFIED', 'FINISHED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. TEAM MEMBERS TABLE
CREATE TABLE IF NOT EXISTS public.team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  user_id UUID UNIQUE NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_in_team TEXT NOT NULL DEFAULT 'MEMBER' CHECK (role_in_team IN ('LEADER', 'MEMBER')),
  joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. CHECKPOINTS TABLE
CREATE TABLE IF NOT EXISTS public.checkpoints (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES public.events(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  location_hint TEXT,
  qr_code_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. CHALLENGES TABLE
CREATE TABLE IF NOT EXISTS public.challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID REFERENCES public.events(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  points INT NOT NULL DEFAULT 100,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- PRIVATE CHALLENGE SOLUTIONS (ADMIN-ONLY)
CREATE TABLE IF NOT EXISTS public.challenge_solutions (
  challenge_id UUID PRIMARY KEY REFERENCES public.challenges(id) ON DELETE CASCADE,
  correct_answer TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- 10. CHALLENGE ASSIGNMENTS TABLE
CREATE TABLE IF NOT EXISTS public.challenge_assignments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  challenge_id UUID NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  checkpoint_id UUID REFERENCES public.checkpoints(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'LOCKED' CHECK (status IN ('LOCKED', 'UNLOCKED', 'IN_PROGRESS', 'SOLVED', 'FAILED')),
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT unique_team_challenge UNIQUE(team_id, challenge_id)
);

-- 11. CHALLENGE ATTEMPTS TABLE
CREATE TABLE IF NOT EXISTS public.challenge_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  challenge_id UUID NOT NULL REFERENCES public.challenges(id) ON DELETE CASCADE,
  submitted_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  answer TEXT,
  is_correct BOOLEAN NOT NULL DEFAULT FALSE,
  points_awarded INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 12. TEAM FRAGMENTS TABLE
CREATE TABLE IF NOT EXISTS public.team_fragments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  fragment_key TEXT NOT NULL,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT unique_team_fragment UNIQUE(team_id, fragment_key)
);

-- 13. PENALTIES TABLE
CREATE TABLE IF NOT EXISTS public.penalties (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_id UUID NOT NULL REFERENCES public.teams(id) ON DELETE CASCADE,
  reason TEXT NOT NULL,
  points_deducted INT NOT NULL DEFAULT 0,
  issued_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. NOTIFICATIONS TABLE
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  team_id UUID REFERENCES public.teams(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  message TEXT NOT NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. AUDIT LOGS TABLE
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  metadata JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- INDEXES FOR PERFORMANCE
CREATE INDEX IF NOT EXISTS idx_team_members_team ON public.team_members(team_id);
CREATE INDEX IF NOT EXISTS idx_team_members_user ON public.team_members(user_id);
CREATE INDEX IF NOT EXISTS idx_assignments_team ON public.challenge_assignments(team_id);
CREATE INDEX IF NOT EXISTS idx_attempts_team ON public.challenge_attempts(team_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON public.audit_logs(created_at DESC);

-- SECURITY DEFINER HELPER FUNCTION FOR ADMIN AUTHORIZATION
CREATE OR REPLACE FUNCTION public.is_admin(lookup_user_id UUID)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF lookup_user_id IS NULL THEN
    RETURN FALSE;
  END IF;

  RETURN EXISTS (
    SELECT 1 FROM public.admin_users WHERE user_id = lookup_user_id AND active = true
  ) OR EXISTS (
    SELECT 1 FROM public.profiles WHERE id = lookup_user_id AND role = 'ADMIN'
  );
END;
$$;

-- HELPER FUNCTION FOR GETTING TEAM ID SAFELY (TO PREVENT RLS RECURSION)
CREATE OR REPLACE FUNCTION public.get_user_team_id(lookup_user_id UUID)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF lookup_user_id IS NULL THEN
    RETURN NULL;
  END IF;
  RETURN (
    SELECT team_id FROM public.team_members WHERE user_id = lookup_user_id LIMIT 1
  );
END;
$$;

-- AUTOMATIC PROFILE CREATION TRIGGER ON AUTH USER CREATION (WITH ALLOWLIST ENFORCEMENT)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  is_allowlisted BOOLEAN;
  final_role TEXT;
BEGIN
  -- Check if the email exists and is active in admin_users allowlist
  SELECT EXISTS (
    SELECT 1 FROM public.admin_users WHERE email = NEW.email AND active = TRUE
  ) INTO is_allowlisted;

  -- Only allow ADMIN role if the email is on the allowlist
  IF is_allowlisted THEN
    final_role := 'ADMIN';
  ELSE
    final_role := 'PLAYER';
  END IF;

  INSERT INTO public.profiles (id, name, registration_number, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'name', 'Hunter'),
    NEW.raw_user_meta_data->>'registration_number',
    final_role
  )
  ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    registration_number = EXCLUDED.registration_number,
    role = CASE WHEN is_allowlisted THEN 'ADMIN' ELSE 'PLAYER' END,
    updated_at = NOW();

  -- If allowlisted, update the admin_users entry with their user_id
  IF is_allowlisted THEN
    UPDATE public.admin_users
    SET user_id = NEW.id
    WHERE email = NEW.email;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- PRESERVE PROFILE ROLE FROM UNAUTHORIZED MODIFICATION
CREATE OR REPLACE FUNCTION public.preserve_role_on_update()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role THEN
    IF auth.uid() IS NOT NULL AND NOT public.is_admin(auth.uid()) THEN
      NEW.role := OLD.role;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_preserve_role_on_update ON public.profiles;
CREATE TRIGGER tr_preserve_role_on_update
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.preserve_role_on_update();

-- SYNC ADMIN USERS TO PROFILES ROLE
CREATE OR REPLACE FUNCTION public.sync_admin_user_role()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.user_id IS NOT NULL THEN
    IF NEW.active THEN
      UPDATE public.profiles SET role = 'ADMIN' WHERE id = NEW.user_id;
    ELSE
      UPDATE public.profiles SET role = 'PLAYER' WHERE id = NEW.user_id;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_sync_admin_user_role ON public.admin_users;
CREATE TRIGGER tr_sync_admin_user_role
  AFTER INSERT OR UPDATE OF active, user_id ON public.admin_users
  FOR EACH ROW EXECUTE FUNCTION public.sync_admin_user_role();

-- TEAM MEMBERSHIP LIMITS & CONCURRENCY PROTECTION
CREATE OR REPLACE FUNCTION public.check_team_membership_limits()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  member_count INT;
  max_size INT;
BEGIN
  -- Lock the team row to serialize concurrent joins and prevent race conditions
  PERFORM 1 FROM public.teams WHERE id = NEW.team_id FOR UPDATE;

  -- Get max team size from config (fallback to 4)
  SELECT COALESCE(max_team_size, 4) INTO max_size
  FROM public.event_config ec
  JOIN public.teams t ON t.event_id = ec.event_id
  WHERE t.id = NEW.team_id;

  IF max_size IS NULL THEN
    max_size := 4;
  END IF;

  -- Enforce team size limit
  SELECT COUNT(*) INTO member_count
  FROM public.team_members
  WHERE team_id = NEW.team_id;

  IF member_count >= max_size THEN
    RAISE EXCEPTION 'Team is full. Maximum team size is %.', max_size;
  END IF;

  -- Ensure one leader per team constraint
  IF (TG_OP = 'INSERT' OR (TG_OP = 'UPDATE' AND NEW.role_in_team IS DISTINCT FROM OLD.role_in_team)) THEN
    IF NEW.role_in_team = 'LEADER' THEN
      IF EXISTS (
        SELECT 1 FROM public.team_members
        WHERE team_id = NEW.team_id AND role_in_team = 'LEADER' AND id IS DISTINCT FROM NEW.id
      ) THEN
        RAISE EXCEPTION 'Team already has a leader.';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tr_check_team_membership_limits ON public.team_members;
CREATE TRIGGER tr_check_team_membership_limits
  BEFORE INSERT OR UPDATE OF team_id, role_in_team ON public.team_members
  FOR EACH ROW EXECUTE FUNCTION public.check_team_membership_limits();

-- ROW LEVEL SECURITY (RLS) POLICIES
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.checkpoints ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_solutions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.challenge_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_fragments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.penalties ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- Profiles Policies
CREATE POLICY "Profiles readable by self, teammates, or admin" 
  ON public.profiles FOR SELECT TO authenticated 
  USING (
    id = auth.uid()
    OR (
      public.get_user_team_id(id) IS NOT NULL 
      AND public.get_user_team_id(id) = public.get_user_team_id(auth.uid())
    )
    OR public.is_admin(auth.uid())
  );

CREATE POLICY "Users can update own profile except role" 
  ON public.profiles FOR UPDATE TO authenticated 
  USING (auth.uid() = id);

CREATE POLICY "Admins full access to profiles" 
  ON public.profiles FOR ALL TO authenticated USING (public.is_admin(auth.uid()));

-- Admin Users Allowlist Policies
CREATE POLICY "Only admins access admin_users" 
  ON public.admin_users FOR ALL TO authenticated USING (public.is_admin(auth.uid()));

-- Events Policies
CREATE POLICY "Events readable by authenticated users" 
  ON public.events FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins manage events" 
  ON public.events FOR ALL TO authenticated USING (public.is_admin(auth.uid()));

-- Event Config Policies
CREATE POLICY "Event config readable by authenticated users" 
  ON public.event_config FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins manage event config" 
  ON public.event_config FOR ALL TO authenticated USING (public.is_admin(auth.uid()));

-- Teams & Team Members Policies
CREATE POLICY "Teams readable by team members or admin" 
  ON public.teams FOR SELECT TO authenticated 
  USING (
    id = public.get_user_team_id(auth.uid())
    OR public.is_admin(auth.uid())
  );

CREATE POLICY "Team leader or members can update team details" 
  ON public.teams FOR UPDATE TO authenticated 
  USING (leader_id = auth.uid() OR public.is_admin(auth.uid()));

CREATE POLICY "Admins manage teams" 
  ON public.teams FOR ALL TO authenticated USING (public.is_admin(auth.uid()));

CREATE POLICY "Team members readable by self, teammates, or admin" 
  ON public.team_members FOR SELECT TO authenticated 
  USING (
    team_id = public.get_user_team_id(auth.uid())
    OR public.is_admin(auth.uid())
  );

CREATE POLICY "Admins manage team members" 
  ON public.team_members FOR ALL TO authenticated USING (public.is_admin(auth.uid()));

-- Challenges & Checkpoints Policies
CREATE POLICY "Challenges readable by assigned team members or admin" 
  ON public.challenges FOR SELECT TO authenticated 
  USING (
    EXISTS (
      SELECT 1 FROM public.challenge_assignments ca
      WHERE ca.challenge_id = public.challenges.id
      AND ca.team_id = public.get_user_team_id(auth.uid())
    )
    OR public.is_admin(auth.uid())
  );

CREATE POLICY "Only admins access challenge_solutions"
  ON public.challenge_solutions FOR ALL TO authenticated
  USING (public.is_admin(auth.uid()));

CREATE POLICY "Checkpoints readable by authenticated users" 
  ON public.checkpoints FOR SELECT TO authenticated USING (true);

CREATE POLICY "Admins manage challenges" 
  ON public.challenges FOR ALL TO authenticated USING (public.is_admin(auth.uid()));

CREATE POLICY "Admins manage checkpoints" 
  ON public.checkpoints FOR ALL TO authenticated USING (public.is_admin(auth.uid()));

-- Assignments & Attempts Policies
CREATE POLICY "Assignments readable by team members or admin" 
  ON public.challenge_assignments FOR SELECT TO authenticated 
  USING (
    team_id = public.get_user_team_id(auth.uid())
    OR public.is_admin(auth.uid())
  );

CREATE POLICY "Admins manage assignments" 
  ON public.challenge_assignments FOR ALL TO authenticated USING (public.is_admin(auth.uid()));

CREATE POLICY "Attempts readable by team members or admin" 
  ON public.challenge_attempts FOR SELECT TO authenticated 
  USING (
    team_id = public.get_user_team_id(auth.uid())
    OR public.is_admin(auth.uid())
  );

CREATE POLICY "Team members can insert attempts" 
  ON public.challenge_attempts FOR INSERT TO authenticated 
  WITH CHECK (
    team_id = public.get_user_team_id(auth.uid())
  );

-- Team Fragments & Penalties
CREATE POLICY "Fragments readable by team members or admin" 
  ON public.team_fragments FOR SELECT TO authenticated 
  USING (
    team_id = public.get_user_team_id(auth.uid())
    OR public.is_admin(auth.uid())
  );

CREATE POLICY "Penalties readable by team members or admin" 
  ON public.penalties FOR SELECT TO authenticated 
  USING (
    team_id = public.get_user_team_id(auth.uid())
    OR public.is_admin(auth.uid())
  );

CREATE POLICY "Admins manage penalties" 
  ON public.penalties FOR ALL TO authenticated USING (public.is_admin(auth.uid()));

-- Notifications Policies
CREATE POLICY "Users read own notifications" 
  ON public.notifications FOR SELECT TO authenticated 
  USING (user_id = auth.uid() OR public.is_admin(auth.uid()));

CREATE POLICY "Users update own notifications" 
  ON public.notifications FOR UPDATE TO authenticated 
  USING (user_id = auth.uid());

-- Audit Logs Policies
CREATE POLICY "Audit logs readable by admins" 
  ON public.audit_logs FOR SELECT TO authenticated USING (public.is_admin(auth.uid()));

CREATE POLICY "Admins insert audit logs" 
  ON public.audit_logs FOR INSERT TO authenticated WITH CHECK (public.is_admin(auth.uid()));
