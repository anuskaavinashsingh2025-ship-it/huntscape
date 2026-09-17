'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { getOrCreateUserProfile } from '@/lib/supabase/profile';
import { logAdminAction } from './audit';
import { revalidatePath } from 'next/cache';
import { MAX_TEAM_SIZE } from '@/lib/team';

function generateTeamCode(): string {
  const chars = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  let randomPart = '';
  for (let i = 0; i < 4; i++) {
    randomPart += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `HSC-${randomPart}`;
}

export async function createTeamAction(teamName: string) {
  if (!teamName || teamName.trim().length < 2) {
    return { success: false, error: 'Team name must be at least 2 characters.' };
  }

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) {
    return { success: false, error: 'Unauthorized' };
  }

  const userId = authData.user.id;
  await getOrCreateUserProfile(authData.user);

  // 1. Check if user already belongs to a team
  const { data: memberCheck } = await supabase
    .from('team_members')
    .select('team_id')
    .eq('user_id', userId)
    .maybeSingle();

  if (memberCheck) {
    return { success: false, error: 'You are already in a team.' };
  }

  // 2. Fetch existing active event from events table
  const { data: activeEvent, error: eventError } = await supabase
    .from('events')
    .select('id')
    .eq('status', 'LIVE')
    .limit(1)
    .maybeSingle();

  let eventId = activeEvent?.id;

  if (!eventId) {
    const { data: fallbackEvent } = await supabase
      .from('events')
      .select('id')
      .limit(1)
      .maybeSingle();
    eventId = fallbackEvent?.id;
  }

  if (!eventId) {
    const newEventId = crypto.randomUUID();
    const { error: createEventError } = await supabase
      .from('events')
      .insert({
        id: newEventId,
        name: 'HUNTSCAPE CAMPUS 2026',
        status: 'LIVE'
      });
    if (createEventError) {
      return { success: false, error: 'Failed to initialize campus event.' };
    }
    eventId = newEventId;
  }

  // 3. Generate a distinct random team code
  let teamCode = generateTeamCode();
  let codeExists = true;
  let attempts = 0;

  while (codeExists && attempts < 5) {
    const { data: existingCode } = await supabase
      .from('teams')
      .select('id')
      .eq('team_code', teamCode)
      .maybeSingle();

    if (!existingCode) {
      codeExists = false;
    } else {
      teamCode = generateTeamCode();
      attempts++;
    }
  }

  const newTeamId = crypto.randomUUID();

  // 4. Create the team
  const { error: teamInsertError } = await supabase
    .from('teams')
    .insert({
      id: newTeamId,
      event_id: eventId,
      team_name: teamName.trim(),
      team_code: teamCode,
      leader_id: userId,
      status: 'REGISTERED'
    });

  if (teamInsertError) {
    return { success: false, error: teamInsertError.message };
  }

  // 5. Add user as LEADER in team_members
  const { error: memberInsertError } = await supabase
    .from('team_members')
    .insert({
      team_id: newTeamId,
      user_id: userId,
      role_in_team: 'LEADER'
    });

  if (memberInsertError) {
    await supabase.from('teams').delete().eq('id', newTeamId);
    return { success: false, error: memberInsertError.message };
  }

    revalidatePath('/dashboard');
    revalidatePath('/team');
    revalidatePath('/profile');
    revalidatePath('/', 'layout');

    return {
      success: true,
      team: {
        id: newTeamId,
        team_name: teamName.trim(),
        team_code: teamCode,
        leader_id: userId,
        status: 'REGISTERED'
      }
    };
  }

export async function joinTeamAction(teamCode: string) {
  if (!teamCode || teamCode.trim().length === 0) {
    return { success: false, error: 'Team code is required.' };
  }

  const formattedCode = teamCode.trim().toUpperCase();
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) {
    return { success: false, error: 'Unauthorized' };
  }

  const userId = authData.user.id;
  await getOrCreateUserProfile(authData.user);

  // 1. Check if user already in a team
  const { data: memberCheck } = await supabase
    .from('team_members')
    .select('team_id')
    .eq('user_id', userId)
    .maybeSingle();

  if (memberCheck) {
    return { success: false, error: 'You are already in a team.' };
  }

  // 2. Fetch the team by code
  const { data: team, error: teamLookupError } = await supabase
    .rpc('get_team_by_code', { code: formattedCode })
    .maybeSingle() as {
      data: {
        id: string;
        team_name: string;
        team_code: string;
        status: string;
        member_count: number;
      } | null;
      error: any;
    };

  if (teamLookupError || !team) {
    return { success: false, error: 'Invalid team code. Team not found.' };
  }

  // 3. Try to join
  const { error: joinError } = await supabase
    .from('team_members')
    .insert({
      team_id: team.id,
      user_id: userId,
      role_in_team: 'MEMBER'
    });

  if (joinError) {
    // Relay the trigger's authoritative message verbatim; it already carries
    // the resolved max size ("Team is full. Maximum team size is N.").
    return { success: false, error: joinError.message };
  }

  // 4. Update team status if size >= 2
  const { data: members } = await supabase
    .from('team_members')
    .select('id')
    .eq('team_id', team.id);

  const currentSize = members?.length || 1;
  if (currentSize >= 2 && team.status === 'REGISTERED') {
    const adminClient = createAdminClient();
    await adminClient.from('teams').update({ status: 'ACTIVE' }).eq('id', team.id);
  }

  revalidatePath('/dashboard');
  revalidatePath('/team');
  revalidatePath('/profile');
  revalidatePath('/', 'layout');

  return { success: true, team };
}

export async function getTeamDetailsAction() {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) {
    return { success: false, hasTeam: false, error: 'Unauthorized' };
  }

  const userId = authData.user.id;

  // Get user's membership
  const { data: membership } = await supabase
    .from('team_members')
    .select('team_id')
    .eq('user_id', userId)
    .maybeSingle();

  if (!membership) {
    return { success: true, hasTeam: false };
  }

  // Get team details and team members concurrently
  const [{ data: team }, { data: membersRaw }] = await Promise.all([
    supabase
      .from('teams')
      .select('*')
      .eq('id', membership.team_id)
      .maybeSingle(),
    supabase
      .from('team_members')
      .select(`
        id,
        user_id,
        role_in_team,
        joined_at,
        profiles (
          name,
          registration_number
        )
      `)
      .eq('team_id', membership.team_id)
  ]);

  if (!team) {
    return { success: true, hasTeam: false };
  }

  const members = (membersRaw || []).map((m: any) => ({
    id: m.user_id,
    name: m.profiles?.name || 'Unknown',
    registration_number: m.profiles?.registration_number || 'UNASSIGNED',
    role_in_team: m.role_in_team,
    joined_at: m.joined_at
  }));

  const teamStatus = (team.status === 'DISQUALIFIED' || team.status === 'FINISHED')
    ? team.status
    : (team.status === 'ACTIVE' || members.length >= 2 ? 'READY' : 'FORMING');
  const isLeader = team.leader_id === userId || members.some((m: any) => m.id === userId && m.role_in_team === 'LEADER');

  return {
    success: true,
    hasTeam: true,
    currentUserId: userId,
    isLeader,
    team: {
      id: team.id,
      team_name: team.team_name,
      team_code: team.team_code,
      status: teamStatus,
      leader_id: team.leader_id
    },
    members
  };
}

export async function leaveTeamAction() {
  const supabase = await createClient();
  const { data: authData, error: authError } = await supabase.auth.getUser();
  if (authError || !authData.user) {
    return { success: false, error: 'User is not authenticated.' };
  }

  const userId = authData.user.id;
  const adminClient = createAdminClient();

  // Look up user's squad membership
  const { data: member, error: memberErr } = await adminClient
    .from('team_members')
    .select('*')
    .eq('user_id', userId)
    .maybeSingle();

  if (memberErr) {
    return { success: false, error: memberErr.message };
  }

  if (!member) {
    return { success: false, error: 'You are not currently registered in any squad.' };
  }

  const teamId = member.team_id;
  const isLeader = member.role_in_team === 'LEADER';

  if (isLeader) {
    // Team leader leaving disbands the squad across all tables in the database
    // Explicitly delete child relations first to ensure clean cascade across all foreign keys
    await adminClient.from('team_checkpoint_verifications').delete().eq('team_id', teamId);
    await adminClient.from('challenge_assignments').delete().eq('team_id', teamId);
    await adminClient.from('challenge_attempts').delete().eq('team_id', teamId);
    await adminClient.from('team_fragments').delete().eq('team_id', teamId);
    await adminClient.from('penalties').delete().eq('team_id', teamId);
    await adminClient.from('notifications').delete().eq('team_id', teamId);
    await adminClient.from('team_members').delete().eq('team_id', teamId);

    const { error: teamDeleteError } = await adminClient
      .from('teams')
      .delete()
      .eq('id', teamId);

    if (teamDeleteError) {
      return { success: false, error: `Failed to disband squad from database: ${teamDeleteError.message}` };
    }

    // Traceability: a leader disbanding via the player UI cascade-deletes the
    // whole team. Record who did it and when so team disappearances are always
    // attributable (previously this path left no audit trail). Best-effort:
    // never fail the operation on a logging error.
    await adminClient.from('audit_logs').insert({
      admin_user_id: userId,
      action: 'DISBAND_TEAM',
      target_type: 'teams',
      target_id: teamId,
      metadata: { via: 'leader_leave' },
    });
  } else {
    // Regular squad member leaves
    const { error: leaveError } = await adminClient
      .from('team_members')
      .delete()
      .eq('user_id', userId)
      .eq('team_id', teamId);

    if (leaveError) {
      return { success: false, error: `Failed to leave squad: ${leaveError.message}` };
    }

    // Downgrade status if remaining members is below 2
    const { data: remainingMembers } = await adminClient
      .from('team_members')
      .select('id')
      .eq('team_id', teamId);

    if ((remainingMembers?.length || 0) < 2) {
      await adminClient.from('teams').update({ status: 'REGISTERED' }).eq('id', teamId);
    }

    // Traceability for a non-leader leaving (team is NOT deleted here).
    await adminClient.from('audit_logs').insert({
      admin_user_id: userId,
      action: 'LEAVE_TEAM',
      target_type: 'team_members',
      target_id: teamId,
      metadata: { via: 'member_leave' },
    });
  }

  // Invalidate Next.js cache so all pages update immediately
  revalidatePath('/dashboard');
  revalidatePath('/team');
  revalidatePath('/profile');
  revalidatePath('/map');
  revalidatePath('/challenge');
  revalidatePath('/progress');
  revalidatePath('/', 'layout');

  return { success: true, isDisbanded: isLeader };
}

export async function getTeamByCodeAction(teamCode: string) {
  if (!teamCode || teamCode.trim().length === 0) {
    return { success: false, error: 'Team code is required.' };
  }

  const formattedCode = teamCode.trim().toUpperCase();
  const supabase = await createClient();
  const { data: team, error: lookupError } = await supabase
    .rpc('get_team_by_code', { code: formattedCode })
    .maybeSingle() as {
      data: {
        id: string;
        team_name: string;
        team_code: string;
        status: string;
        member_count: number;
      } | null;
      error: any;
    };

  if (lookupError || !team) {
    return { success: false, error: 'Invalid team code. Team not found.' };
  }

  return {
    success: true,
    team: {
      team_name: team.team_name,
      team_code: team.team_code,
      member_count: Number(team.member_count),
      max_size: MAX_TEAM_SIZE
    }
  };
}

// ADMIN ACTION: Get all teams with members
// ADMIN ACTION: Get all teams with members and calculated points
export async function getAllTeamsWithMembersAction() {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return { success: false, error: 'Unauthorized' };

  // Verify admin concurrently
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

  const isAdmin = profile?.role === 'ADMIN' || (adminRecord && adminRecord.active === true);
  if (!isAdmin) return { success: false, error: 'Forbidden: Admin access required' };

  // Concurrently fetch teams, members, attempts, penalties, fragments, and verifications
  const [
    { data: teams, error },
    { data: attempts },
    { data: penalties },
    { data: fragments },
    { data: verifications }
  ] = await Promise.all([
    supabase
      .from('teams')
      .select(`
        id,
        team_name,
        team_code,
        status,
        leader_id,
        current_checkpoint_id,
        created_at,
        team_members (
          id,
          user_id,
          role_in_team,
          joined_at,
          profiles (
            id,
            name,
            registration_number
          )
        )
      `)
      .order('created_at', { ascending: false }),
    supabase.from('challenge_attempts').select('team_id, points_awarded'),
    supabase.from('penalties').select('team_id, points_deducted'),
    supabase.from('team_fragments').select('team_id'),
    supabase.from('team_checkpoint_verifications').select('team_id')
  ]);

  if (error) return { success: false, error: error.message };

  // Aggregate points, penalties, fragments, verifications
  const earnedByTeam: Record<string, number> = {};
  for (const a of attempts || []) {
    earnedByTeam[a.team_id] = (earnedByTeam[a.team_id] || 0) + (a.points_awarded || 0);
  }

  const dockedByTeam: Record<string, number> = {};
  for (const p of penalties || []) {
    dockedByTeam[p.team_id] = (dockedByTeam[p.team_id] || 0) + (p.points_deducted || 0);
  }

  const fragmentsByTeam: Record<string, number> = {};
  for (const f of fragments || []) {
    fragmentsByTeam[f.team_id] = (fragmentsByTeam[f.team_id] || 0) + 1;
  }

  const verificationsByTeam: Record<string, number> = {};
  for (const v of verifications || []) {
    verificationsByTeam[v.team_id] = (verificationsByTeam[v.team_id] || 0) + 1;
  }

  const enrichedTeams = (teams || []).map((t: any) => {
    const earned = earnedByTeam[t.id] || 0;
    const docked = dockedByTeam[t.id] || 0;
    return {
      ...t,
      points: earned - docked,
      earned_points: earned,
      docked_points: docked,
      fragments_count: fragmentsByTeam[t.id] || 0,
      verifications_count: verificationsByTeam[t.id] || 0
    };
  });

  return { success: true, teams: enrichedTeams };
}

// ADMIN ACTION: Get detailed info for a single team
export async function adminGetTeamDetailAction(teamId: string) {
  if (!teamId) return { success: false, error: 'Team ID is required' };

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return { success: false, error: 'Unauthorized' };

  // Verify admin
  const [{ data: profile }, { data: adminRecord }] = await Promise.all([
    supabase.from('profiles').select('role').eq('id', authData.user.id).maybeSingle(),
    supabase.from('admin_users').select('active').eq('user_id', authData.user.id).maybeSingle(),
  ]);

  const isAdmin = profile?.role === 'ADMIN' || (adminRecord && adminRecord.active === true);
  if (!isAdmin) return { success: false, error: 'Forbidden: Admin access required' };

  // Concurrently fetch team, members, attempts, penalties, fragments, verifications
  const [
    { data: team, error: teamError },
    { data: membersRaw },
    { data: attempts },
    { data: penalties },
    { data: fragments },
    { data: verifications }
  ] = await Promise.all([
    supabase
      .from('teams')
      .select(`
        id,
        team_name,
        team_code,
        status,
        leader_id,
        current_checkpoint_id,
        created_at,
        events (
          id,
          name,
          status
        )
      `)
      .eq('id', teamId)
      .maybeSingle(),
    supabase
      .from('team_members')
      .select(`
        id,
        user_id,
        role_in_team,
        joined_at,
        profiles (
          id,
          name,
          registration_number,
          role
        )
      `)
      .eq('team_id', teamId),
    supabase.from('challenge_attempts').select('points_awarded, is_correct, created_at').eq('team_id', teamId),
    supabase.from('penalties').select('points_deducted, reason, created_at').eq('team_id', teamId),
    supabase.from('team_fragments').select('fragment_key, unlocked_at').eq('team_id', teamId),
    supabase.from('team_checkpoint_verifications').select('checkpoint_id, verified_at').eq('team_id', teamId)
  ]);

  if (teamError || !team) return { success: false, error: 'Team not found' };

  // Fetch current checkpoint label if routed
  let targetCheckpoint: { id: string; label: string; display_order: number } | null = null;
  if (team.current_checkpoint_id) {
    const { data: cp } = await supabase
      .from('map_checkpoints')
      .select('id, label, display_order')
      .eq('id', team.current_checkpoint_id)
      .maybeSingle();
    targetCheckpoint = cp;
  }

  const earned = (attempts || []).reduce((sum: number, a: any) => sum + (a.points_awarded || 0), 0);
  const docked = (penalties || []).reduce((sum: number, p: any) => sum + (p.points_deducted || 0), 0);
  const solvedCount = (attempts || []).filter((a: any) => a.is_correct).length;

  const members = (membersRaw || []).map((m: any) => ({
    id: m.id,
    user_id: m.user_id,
    name: m.profiles?.name || 'Operative',
    registration_number: m.profiles?.registration_number || 'UNASSIGNED',
    role_in_team: m.role_in_team,
    joined_at: m.joined_at
  }));

  return {
    success: true,
    team: {
      ...team,
      current_checkpoint: targetCheckpoint,
      points: earned - docked,
      earned_points: earned,
      docked_points: docked,
      solved_count: solvedCount,
      fragments_count: (fragments || []).length,
      verifications_count: (verifications || []).length
    },
    members,
    penalties: penalties || []
  };
}

// ADMIN ACTION: Update team status
export async function adminUpdateTeamStatusAction(teamId: string, status: 'ACTIVE' | 'REGISTERED') {
  if (!teamId || !status) return { success: false, error: 'Missing parameters' };

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return { success: false, error: 'Unauthorized' };

  const { data: adminRecord } = await supabase.from('admin_users').select('active').eq('user_id', authData.user.id).maybeSingle();
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', authData.user.id).maybeSingle();
  if (profile?.role !== 'ADMIN' && (!adminRecord || !adminRecord.active)) {
    return { success: false, error: 'Forbidden: Admin access required' };
  }

  const adminClient = createAdminClient();
  const { error } = await adminClient
    .from('teams')
    .update({ status, updated_at: new Date().toISOString() })
    .eq('id', teamId);

  if (error) return { success: false, error: error.message };

  await logAdminAction({
    action: 'UPDATE_TEAM_STATUS',
    targetType: 'teams',
    targetId: teamId,
    metadata: { newStatus: status }
  });

  revalidatePath('/admin/teams');
  revalidatePath(`/admin/teams/${teamId}`);
  revalidatePath('/dashboard');
  revalidatePath('/team');

  return { success: true };
}

// ADMIN ACTION: Disband team from admin console
export async function adminDisbandTeamAction(teamId: string) {
  if (!teamId) return { success: false, error: 'Team ID is required' };

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return { success: false, error: 'Unauthorized' };

  const { data: adminRecord } = await supabase.from('admin_users').select('active').eq('user_id', authData.user.id).maybeSingle();
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', authData.user.id).maybeSingle();
  if (profile?.role !== 'ADMIN' && (!adminRecord || !adminRecord.active)) {
    return { success: false, error: 'Forbidden: Admin access required' };
  }

  const adminClient = createAdminClient();

  // Cascade delete all child records
  await adminClient.from('team_checkpoint_verifications').delete().eq('team_id', teamId);
  await adminClient.from('challenge_assignments').delete().eq('team_id', teamId);
  await adminClient.from('challenge_attempts').delete().eq('team_id', teamId);
  await adminClient.from('team_fragments').delete().eq('team_id', teamId);
  await adminClient.from('penalties').delete().eq('team_id', teamId);
  await adminClient.from('notifications').delete().eq('team_id', teamId);
  await adminClient.from('team_members').delete().eq('team_id', teamId);

  const { error } = await adminClient.from('teams').delete().eq('id', teamId);
  if (error) return { success: false, error: error.message };

  await logAdminAction({
    action: 'DISBAND_TEAM',
    targetType: 'teams',
    targetId: teamId
  });

  revalidatePath('/admin');
  revalidatePath('/admin/teams');
  revalidatePath('/dashboard');
  revalidatePath('/team');

  return { success: true };
}
