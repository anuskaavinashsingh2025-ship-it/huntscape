'use server';

import { createClient } from '@/lib/supabase/server';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { randomUUID } from 'crypto';

// Mock generator for team code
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

  const cookieStore = await cookies();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  // --- MOCK MODE HANDLING ---
  if (!supabaseUrl) {
    const demoCookie = cookieStore.get('huntscape_demo_user');
    if (!demoCookie) {
      return { success: false, error: 'Unauthorized' };
    }
    const user = JSON.parse(demoCookie.value);

    // Check if user is already in a team
    const demoTeamsCookie = cookieStore.get('huntscape_demo_teams');
    let teams = [];
    if (demoTeamsCookie) {
      try {
        teams = JSON.parse(demoTeamsCookie.value);
      } catch {
        // ignore
      }
    }

    const userAlreadyInTeam = teams.some((t: any) =>
      t.leader_id === user.id || t.members.some((m: any) => m.id === user.id)
    );

    if (userAlreadyInTeam) {
      return { success: false, error: 'You are already in a team.' };
    }

    const teamCode = generateTeamCode();
    const newTeam = {
      id: Math.random().toString(36).substring(7),
      team_name: teamName,
      team_code: teamCode,
      leader_id: user.id,
      leader_name: user.name,
      status: 'FORMING',
      members: [
        { id: user.id, name: user.name, registration_number: user.registration_number, role_in_team: 'LEADER' }
      ]
    };

    teams.push(newTeam);
    cookieStore.set('huntscape_demo_teams', JSON.stringify(teams), { path: '/' });

    // Also update demo user's cookie to hold team code/status
    user.team_id = newTeam.id;
    user.team_code = newTeam.team_code;
    cookieStore.set('huntscape_demo_user', JSON.stringify(user), { path: '/' });

    return { success: true, team: newTeam };
  }

  // --- SUPABASE LIVE MODE ---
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
    .eq('status', 'REGISTRATION_OPEN')
    .limit(1)
    .maybeSingle();

  if (eventError || !activeEvent) {
    return {
      success: false,
      error: 'The HUNTSCAPE event is not currently available for registration.'
    };
  }

  const eventId = activeEvent.id;

  // 3. Generate a client-side UUID for the team and insert
  const teamId = randomUUID();
  let teamCode = generateTeamCode();
  let insertSuccess = false;
  let attempts = 0;

  while (!insertSuccess && attempts < 5) {
    attempts++;
    const { error: insertError } = await supabase
      .from('teams')
      .insert({
        id: teamId,
        event_id: eventId,
        team_code: teamCode,
        team_name: teamName,
        leader_id: userId
      });

    if (insertError) {
      if (insertError.code === '23505') { // unique violation
        teamCode = generateTeamCode();
        continue;
      }
      return { success: false, error: 'Failed to create team: ' + insertError.message };
    }

    insertSuccess = true;
  }

  // 4. Add leader to team_members
  const { error: memberError } = await supabase
    .from('team_members')
    .insert({
      team_id: teamId,
      user_id: userId,
      role_in_team: 'LEADER'
    });

  if (memberError) {
    // Rollback team creation if member insertion fails
    await supabase.from('teams').delete().eq('id', teamId);
    return { success: false, error: 'Failed to assign team leader: ' + memberError.message };
  }

  return {
    success: true,
    team: {
      id: teamId,
      team_name: teamName,
      team_code: teamCode,
      leader_id: userId
    }
  };
}

export async function joinTeamAction(teamCode: string) {
  if (!teamCode || teamCode.trim().length === 0) {
    return { success: false, error: 'Team code is required.' };
  }

  const formattedCode = teamCode.trim().toUpperCase();
  const cookieStore = await cookies();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  // --- MOCK MODE HANDLING ---
  if (!supabaseUrl) {
    const demoCookie = cookieStore.get('huntscape_demo_user');
    if (!demoCookie) {
      return { success: false, error: 'Unauthorized' };
    }
    const user = JSON.parse(demoCookie.value);

    // Fetch mock teams
    const demoTeamsCookie = cookieStore.get('huntscape_demo_teams');
    let teams = [];
    if (demoTeamsCookie) {
      try {
        teams = JSON.parse(demoTeamsCookie.value);
      } catch {
        // ignore
      }
    }

    // Check if user is already in a team
    const userAlreadyInTeam = teams.some((t: any) =>
      t.leader_id === user.id || t.members.some((m: any) => m.id === user.id)
    );

    if (userAlreadyInTeam) {
      return { success: false, error: 'You are already in a team.' };
    }

    // Find team by code
    const targetTeam = teams.find((t: any) => t.team_code.toUpperCase() === formattedCode);
    if (!targetTeam) {
      return { success: false, error: 'Invalid team code. Team not found.' };
    }

    if (targetTeam.members.length >= 4) {
      return { success: false, error: 'Team is full. Maximum team size is 4.' };
    }

    // Add member
    targetTeam.members.push({
      id: user.id,
      name: user.name,
      registration_number: user.registration_number,
      role_in_team: 'MEMBER'
    });

    if (targetTeam.members.length >= 2) {
      targetTeam.status = 'READY';
    }

    cookieStore.set('huntscape_demo_teams', JSON.stringify(teams), { path: '/' });

    // Update user's demo session
    user.team_id = targetTeam.id;
    user.team_code = targetTeam.team_code;
    cookieStore.set('huntscape_demo_user', JSON.stringify(user), { path: '/' });

    return { success: true, team: targetTeam };
  }

  // --- SUPABASE LIVE MODE ---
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

  // 3. Try to join. Triggers on database enforce capacity and leader counts.
  const { error: joinError } = await supabase
    .from('team_members')
    .insert({
      team_id: team.id,
      user_id: userId,
      role_in_team: 'MEMBER'
    });

  if (joinError) {
    // If the database trigger rejects the insert (e.g. team full)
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

  return { success: true, team };
}

export async function getTeamDetailsAction() {
  const cookieStore = await cookies();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  // --- MOCK MODE ---
  if (!supabaseUrl) {
    const demoCookie = cookieStore.get('huntscape_demo_user');
    if (!demoCookie) {
      return { success: false, hasTeam: false };
    }
    const user = JSON.parse(demoCookie.value);

    const demoTeamsCookie = cookieStore.get('huntscape_demo_teams');
    if (!demoTeamsCookie) {
      return { success: true, hasTeam: false };
    }

    try {
      const teams = JSON.parse(demoTeamsCookie.value);
      const userTeam = teams.find((t: any) =>
        t.leader_id === user.id || t.members.some((m: any) => m.id === user.id)
      );

      if (!userTeam) {
        return { success: true, hasTeam: false };
      }

      return {
        success: true,
        hasTeam: true,
        team: {
          id: userTeam.id,
          team_name: userTeam.team_name,
          team_code: userTeam.team_code,
          status: userTeam.members.length >= 2 ? 'READY' : 'FORMING',
          leader_id: userTeam.leader_id,
        },
        members: userTeam.members
      };
    } catch {
      return { success: true, hasTeam: false };
    }
  }

  // --- SUPABASE LIVE ---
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

  // Get team details
  const { data: team } = await supabase
    .from('teams')
    .select('*')
    .eq('id', membership.team_id)
    .single();

  // Get team members with their profiles
  const { data: membersRaw } = await supabase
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
    .eq('team_id', membership.team_id);

  const members = (membersRaw || []).map((m: any) => ({
    id: m.user_id,
    name: m.profiles?.name || 'Unknown',
    registration_number: m.profiles?.registration_number || 'UNASSIGNED',
    role_in_team: m.role_in_team,
    joined_at: m.joined_at
  }));

  const teamStatus = members.length >= 2 ? 'READY' : 'FORMING';

  return {
    success: true,
    hasTeam: true,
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
  const cookieStore = await cookies();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  // --- MOCK MODE ---
  if (!supabaseUrl) {
    const demoCookie = cookieStore.get('huntscape_demo_user');
    if (!demoCookie) return { success: false };
    const user = JSON.parse(demoCookie.value);

    const demoTeamsCookie = cookieStore.get('huntscape_demo_teams');
    if (demoTeamsCookie) {
      try {
        let teams = JSON.parse(demoTeamsCookie.value);
        const teamIndex = teams.findIndex((t: any) =>
          t.leader_id === user.id || t.members.some((m: any) => m.id === user.id)
        );

        if (teamIndex > -1) {
          const team = teams[teamIndex];
          if (team.leader_id === user.id) {
            // Delete team if leader leaves
            teams.splice(teamIndex, 1);
          } else {
            // Remove member
            team.members = team.members.filter((m: any) => m.id !== user.id);
            if (team.members.length < 2) {
              team.status = 'FORMING';
            }
          }
          cookieStore.set('huntscape_demo_teams', JSON.stringify(teams), { path: '/' });
        }
      } catch {
        // ignore
      }
    }

    delete user.team_id;
    delete user.team_code;
    cookieStore.set('huntscape_demo_user', JSON.stringify(user), { path: '/' });
    return { success: true };
  }

  // --- SUPABASE LIVE ---
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return { success: false };

  const userId = authData.user.id;

  const { data: member } = await supabase
    .from('team_members')
    .select('*')
    .eq('user_id', userId)
    .single();

  if (member) {
    if (member.role_in_team === 'LEADER') {
      // Delete team if leader leaves
      await supabase.from('teams').delete().eq('id', member.team_id);
    } else {
      // Delete member entry
      await supabase.from('team_members').delete().eq('user_id', userId);
    }
  }

  return { success: true };
}

export async function getTeamByCodeAction(teamCode: string) {
  if (!teamCode || teamCode.trim().length === 0) {
    return { success: false, error: 'Team code is required.' };
  }

  const formattedCode = teamCode.trim().toUpperCase();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  // --- MOCK MODE ---
  if (!supabaseUrl) {
    const cookieStore = await cookies();
    const demoTeamsCookie = cookieStore.get('huntscape_demo_teams');
    if (!demoTeamsCookie) {
      return { success: false, error: 'Team not found.' };
    }
    try {
      const teams = JSON.parse(demoTeamsCookie.value);
      const team = teams.find((t: any) => t.team_code.toUpperCase() === formattedCode);
      if (!team) {
        return { success: false, error: 'Invalid team code. Team not found.' };
      }
      return {
        success: true,
        team: {
          team_name: team.team_name,
          team_code: team.team_code,
          member_count: team.members.length,
          max_size: 4
        }
      };
    } catch {
      return { success: false, error: 'Failed to look up team.' };
    }
  }

  // --- SUPABASE LIVE ---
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
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  // --- MOCK MODE ---
  if (!supabaseUrl) {
    const cookieStore = await cookies();
    const demoTeamsCookie = cookieStore.get('huntscape_demo_teams');
    if (!demoTeamsCookie) {
      return { success: true, teams: [] };
    }
    try {
      const teams = JSON.parse(demoTeamsCookie.value);
      return { success: true, teams };
    } catch {
      return { success: false, error: 'Failed to parse demo teams' };
    }
  }

  // --- LIVE SUPABASE ---
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return { success: false, error: 'Unauthorized' };

  // Verify admin
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', authData.user.id)
    .single();

  const { data: adminRecord } = await supabase
    .from('admin_users')
    .select('active')
    .eq('user_id', authData.user.id)
    .single();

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
