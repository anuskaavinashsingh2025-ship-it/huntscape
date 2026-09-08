export type UserRole = 'PLAYER' | 'ADMIN';

export type EventStatus = 
  | 'DRAFT' 
  | 'REGISTRATION_OPEN' 
  | 'REGISTRATION_CLOSED' 
  | 'LIVE' 
  | 'PAUSED' 
  | 'COMPLETED';

export type TeamStatus = 
  | 'REGISTERED' 
  | 'ACTIVE' 
  | 'DISQUALIFIED' 
  | 'FINISHED';

export type TeamMemberRole = 'LEADER' | 'MEMBER';

export type AssignmentStatus = 'ASSIGNED' | 'IN_PROGRESS' | 'COMPLETED' | 'SKIPPED';

export interface Profile {
  id: string;
  name: string;
  registration_number?: string | null;
  role: UserRole;
  created_at: string;
  updated_at: string;
}

export interface AdminUser {
  id: string;
  user_id: string;
  email: string;
  active: boolean;
  created_at: string;
}

export interface Event {
  id: string;
  name: string;
  status: EventStatus;
  start_time?: string | null;
  end_time?: string | null;
  created_at: string;
  updated_at: string;
}

export interface EventConfig {
  id: string;
  event_id: string;
  max_teams: number;
  min_team_size: number;
  max_team_size: number;
  num_stages: number;
  num_challenges: number;
  hint_penalty: number;
  wrong_answer_penalty: number;
  leaderboard_visibility: boolean;
  created_at: string;
  updated_at: string;
}

export interface Team {
  id: string;
  event_id?: string | null;
  team_code: string;
  team_name: string;
  leader_id?: string | null;
  status: TeamStatus;
  created_at: string;
  updated_at: string;
}

export interface TeamMember {
  id: string;
  team_id: string;
  user_id: string;
  role_in_team: TeamMemberRole;
  joined_at: string;
  profile?: Profile;
}

export interface Checkpoint {
  id: string;
  event_id?: string | null;
  name: string;
  location_hint?: string | null;
  qr_code_hash?: string | null;
  created_at: string;
}

export interface Challenge {
  id: string;
  event_id?: string | null;
  title: string;
  description?: string | null;
  points: number;
  created_at: string;
}

export interface ChallengeAssignment {
  id: string;
  team_id: string;
  challenge_id: string;
  checkpoint_id?: string | null;
  status: AssignmentStatus;
  assigned_at: string;
}

export interface ChallengeAttempt {
  id: string;
  team_id: string;
  challenge_id: string;
  submitted_by?: string | null;
  answer?: string | null;
  is_correct: boolean;
  points_awarded: number;
  created_at: string;
}

export interface TeamFragment {
  id: string;
  team_id: string;
  fragment_key: string;
  unlocked_at: string;
}

export interface Penalty {
  id: string;
  team_id: string;
  reason: string;
  points_deducted: number;
  issued_by?: string | null;
  created_at: string;
}

export interface Notification {
  id: string;
  user_id?: string | null;
  team_id?: string | null;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export interface AuditLog {
  id: string;
  admin_user_id?: string | null;
  action: string;
  target_type: string;
  target_id?: string | null;
  metadata?: Record<string, unknown> | null;
  created_at: string;
  admin_profile?: Profile;
}
