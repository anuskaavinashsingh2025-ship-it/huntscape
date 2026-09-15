'use server';

import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { revalidatePath } from 'next/cache';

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
    const errorMsg = joinError.message.includes('Team is full')
      ? 'Team is full. Maximum team size is 4.'
      : joinError.message;
    return { success: false, error: errorMsg };
  }

  // 4. Update team status if size >= 2
  const { data: members } = await supabase
    .from('team_members')
    .select('id')
    .eq('team_id', team.id);

  const currentSize = members?.length || 1;
  if (currentSize >= 2 && team.status === 'REGISTERED') {
    await supabase.from('teams').update({ status: 'ACTIVE' }).eq('id', team.id);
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

  const teamStatus = members.length >= 2 ? 'READY' : 'FORMING';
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
      max_size: 4
    }
  };
}

// ADMIN ACTION: Get all teams with members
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

  // Fetch teams with members and profiles
  const { data: teams, error } = await supabase
    .from('teams')
    .select(`
      id,
      team_name,
      team_code,
      status,
      created_at,
      team_members (
        id,
        role_in_team,
        profiles (
          id,
          name,
          registration_number
        )
      )
    `)
    .order('created_at', { ascending: false });

  if (error) return { success: false, error: error.message };

  return { success: true, teams };
}
