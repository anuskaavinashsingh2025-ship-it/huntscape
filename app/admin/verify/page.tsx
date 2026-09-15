import { createClient } from '@/lib/supabase/server';
import VerifyControlClient from './VerifyControlClient';

// Helper: check if admin
async function checkAdmin(supabase: any) {
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return false;

  const [{ data: profile }, { data: adminRecord }] = await Promise.all([
    supabase
      .from('profiles')
      .select('role')
      .eq('id', authData.user.id)
      .maybeSingle(),
    supabase
      .from('admin_users')
      .select('active')
      .eq('user_id', authData.user.id)
      .maybeSingle(),
  ]);

  return profile?.role === 'ADMIN' || (adminRecord && adminRecord.active === true);
}

export default async function AdminVerifyPage() {
  const supabase = await createClient();
  const isAdmin = await checkAdmin(supabase);
  if (!isAdmin) {
    return (
      <div className="p-8 text-center border border-red-500/20 bg-red-500/10 rounded-2xl text-red-400">
        Access Denied. Admin privileges required.
      </div>
    );
  }

  // Concurrently fetch checkpoints, challenges, verifications, assignments, attempts, teams, and team members
  const [
    { data: dbCheckpoints },
    { data: dbChallenges },
    { data: dbVerifs },
    { data: dbAssignments },
    { data: dbAttempts },
    { data: dbTeams },
    { data: dbMembers },
  ] = await Promise.all([
    supabase.from('map_checkpoints').select('*').order('display_order', { ascending: true }),
    supabase.from('challenges').select('*'),
    supabase.from('team_checkpoint_verifications').select('*'),
    supabase.from('challenge_assignments').select('*'),
    supabase.from('challenge_attempts').select('*'),
    supabase.from('teams').select('id, team_name, team_code, status, current_checkpoint_id'),
    supabase.from('team_members').select('team_id'),
  ]);

  const checkpoints = dbCheckpoints || [];
  const challenges = dbChallenges || [];
  const verifications = dbVerifs || [];
  const assignments = dbAssignments || [];
  const attempts = dbAttempts || [];
  const teamList = dbTeams || [];

  // Group member counts by team_id in plain dictionary
  const memberCounts: Record<string, number> = {};
  for (const m of dbMembers || []) {
    memberCounts[m.team_id] = (memberCounts[m.team_id] || 0) + 1;
  }

  const teams = teamList.map((t: any) => {
    const memberCount = memberCounts[t.id] || 0;
    const teamVerifsCount = verifications.filter(v => v.team_id === t.id).length;
    const teamSolvedCount = assignments.filter(a => a.team_id === t.id && (a.status === 'SOLVED' || a.status === 'COMPLETED')).length;

    return {
      id: t.id,
      team_name: t.team_name,
      team_code: t.team_code,
      member_count: memberCount,
      solved_count: teamSolvedCount,
      verif_count: teamVerifsCount,
      current_stage: Math.min(6, teamSolvedCount + 1),
      current_checkpoint_id: t.current_checkpoint_id ?? null
    };
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white uppercase tracking-wider">Physical Verification Gate</h1>
        <p className="text-sm text-gray-400">Search teams, view checkpoint stage timelines, and physically approve arrivals to dispatch ciphers.</p>
      </div>

      <VerifyControlClient 
        teams={teams}
        checkpoints={checkpoints}
        verifications={verifications}
        assignments={assignments}
        challenges={challenges}
        attempts={attempts}
      />
    </div>
  );
}
