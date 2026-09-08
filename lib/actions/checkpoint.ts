'use server';

import { createClient } from '@/lib/supabase/server';
import { cookies } from 'next/headers';
import { logAdminAction } from './audit';
import { randomUUID } from 'crypto';

// Default mock checkpoints for offline demo mode
const DEFAULT_MOCK_CHECKPOINTS = [
  {
    id: 'mc-sjt',
    label: 'SJT (Silver Jubilee Tower)',
    latitude: 12.9710,
    longitude: 79.1637,
    distortion_description: 'Anomalous magnetic reading on SJT Ground Floor near the elevator shafts.',
    challenge_id: 'c-cipher',
    display_order: 1,
    active: true
  },
  {
    id: 'mc-tt',
    label: 'TT (Technology Tower)',
    latitude: 12.9695,
    longitude: 79.1572,
    distortion_description: 'Optical interference and localized heat anomalies near the central circular atrium.',
    challenge_id: 'c-packets',
    display_order: 2,
    active: true
  },
  {
    id: 'mc-netaji',
    label: 'Netaji Auditorium',
    latitude: 12.9692,
    longitude: 79.1559,
    distortion_description: 'Vocal frequencies shifted +30Hz inside the main entrance lobby.',
    challenge_id: 'c-stego',
    display_order: 3,
    active: true
  },
  {
    id: 'mc-mb',
    label: 'MB (Main Building)',
    latitude: 12.9698,
    longitude: 79.1558,
    distortion_description: 'Slight time dilation (approx. 4 seconds) reported at the old clocktower entrance.',
    challenge_id: 'c-reversing',
    display_order: 4,
    active: true
  },
  {
    id: 'mc-chith',
    label: 'Chith Vihar Garden',
    latitude: 12.9702,
    longitude: 79.1594,
    distortion_description: 'Shadows appearing to bend toward the central fountain in non-aligned directions.',
    challenge_id: 'c-sql',
    display_order: 5,
    active: true
  },
  {
    id: 'mc-gdnaidu',
    label: 'GD Naidu Hall',
    latitude: 12.9705,
    longitude: 79.1578,
    distortion_description: 'Continuous white noise overlay on radio frequencies near the seminar rooms.',
    challenge_id: 'c-extraction',
    display_order: 6,
    active: true
  }
];

// Helper to check if a user is admin
async function checkAdmin(supabase: any, demoCookieValue?: string) {
  if (demoCookieValue) {
    try {
      const user = JSON.parse(demoCookieValue);
      return user.role === 'ADMIN';
    } catch {
      return false;
    }
  }

  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return false;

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

  return profile?.role === 'ADMIN' || (adminRecord && adminRecord.active === true);
}

// 1. GET ADMIN CHECKPOINTS
export async function getAdminCheckpointsAction() {
  const cookieStore = await cookies();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  // --- MOCK MODE ---
  if (!supabaseUrl) {
    const demoCookie = cookieStore.get('huntscape_demo_user');
    const isAdmin = await checkAdmin(null, demoCookie?.value);
    if (!isAdmin) return { success: false, error: 'Access denied: Admin command center only.' };

    const checkpointsCookie = cookieStore.get('huntscape_demo_checkpoints');
    if (!checkpointsCookie) {
      return { success: true, checkpoints: DEFAULT_MOCK_CHECKPOINTS };
    }
    try {
      return { success: true, checkpoints: JSON.parse(checkpointsCookie.value) };
    } catch {
      return { success: true, checkpoints: DEFAULT_MOCK_CHECKPOINTS };
    }
  }

  // --- LIVE SUPABASE ---
  const supabase = await createClient();
  const isAdmin = await checkAdmin(supabase);
  if (!isAdmin) return { success: false, error: 'Access denied: Admin command center only.' };

  const { data, error } = await supabase
    .from('map_checkpoints')
    .select('*')
    .order('display_order', { ascending: true });

  if (error) return { success: false, error: error.message };
  return { success: true, checkpoints: data };
}

// 2. GET CHALLENGES
export async function getChallengesAction() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  // --- MOCK MODE ---
  if (!supabaseUrl) {
    return {
      success: true,
      challenges: [
        { id: 'c-cipher', title: 'Cryptographic Anomalies', points: 100 },
        { id: 'c-packets', title: 'Network Sniffer SJT', points: 120 },
        { id: 'c-stego', title: 'Steganography Hunt Lobby', points: 100 },
        { id: 'c-reversing', title: 'Logic Gate Extraction', points: 150 },
        { id: 'c-sql', title: 'SQL Injection Lab Chith', points: 110 },
        { id: 'c-extraction', title: 'Physical Key Decoder', points: 200 }
      ]
    };
  }

  // --- LIVE ---
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('challenges')
    .select('id, title, points')
    .order('title', { ascending: true });

  if (error) return { success: false, error: error.message };
  return { success: true, challenges: data };
}

// 3. GET TEAMS
export async function getTeamsAction() {
  const cookieStore = await cookies();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  // --- MOCK MODE ---
  if (!supabaseUrl) {
    const demoTeamsCookie = cookieStore.get('huntscape_demo_teams');
    if (!demoTeamsCookie) return { success: true, teams: [] };
    try {
      const teams = JSON.parse(demoTeamsCookie.value);
      return {
        success: true,
        teams: teams.map((t: any) => ({
          id: t.id,
          team_name: t.team_name,
          team_code: t.team_code,
          status: t.status
        }))
      };
    } catch {
      return { success: true, teams: [] };
    }
  }

  // --- LIVE ---
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('teams')
    .select('id, team_name, team_code, status')
    .order('team_name', { ascending: true });

  if (error) return { success: false, error: error.message };
  return { success: true, teams: data };
}

// 4. SAVE / CREATE / UPDATE CHECKPOINT
export async function saveCheckpointAction(payload: {
  id?: string;
  label: string;
  latitude: number;
  longitude: number;
  distortion_description?: string;
  challenge_id?: string | null;
  display_order: number;
  active: boolean;
}) {
  const cookieStore = await cookies();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (!payload.label || isNaN(payload.latitude) || isNaN(payload.longitude)) {
    return { success: false, error: 'Invalid parameters: Label, latitude, and longitude are required.' };
  }

  // --- MOCK MODE ---
  if (!supabaseUrl) {
    const demoCookie = cookieStore.get('huntscape_demo_user');
    const isAdmin = await checkAdmin(null, demoCookie?.value);
    if (!isAdmin) return { success: false, error: 'Access denied: Admin command center only.' };

    const checkpointsCookie = cookieStore.get('huntscape_demo_checkpoints');
    let checkpoints = DEFAULT_MOCK_CHECKPOINTS;
    if (checkpointsCookie) {
      try {
        checkpoints = JSON.parse(checkpointsCookie.value);
      } catch {
        // ignore
      }
    }

    if (payload.id) {
      // Update
      const index = checkpoints.findIndex(c => c.id === payload.id);
      if (index > -1) {
        checkpoints[index] = {
          ...checkpoints[index],
          label: payload.label,
          latitude: Number(payload.latitude),
          longitude: Number(payload.longitude),
          distortion_description: payload.distortion_description || '',
          challenge_id: (payload.challenge_id || null) as any,
          display_order: Number(payload.display_order),
          active: payload.active
        };
      } else {
        return { success: false, error: 'Checkpoint not found.' };
      }
    } else {
      // Create
      checkpoints.push({
        id: 'mc-' + Math.random().toString(36).substring(7),
        label: payload.label,
        latitude: Number(payload.latitude),
        longitude: Number(payload.longitude),
        distortion_description: payload.distortion_description || '',
        challenge_id: (payload.challenge_id || null) as any,
        display_order: Number(payload.display_order),
        active: payload.active
      });
    }

    cookieStore.set('huntscape_demo_checkpoints', JSON.stringify(checkpoints), { path: '/' });
    return { success: true };
  }

  // --- LIVE ---
  const supabase = await createClient();
  const isAdmin = await checkAdmin(supabase);
  if (!isAdmin) return { success: false, error: 'Access denied: Admin command center only.' };

  // Fetch active event id
  const { data: activeEvent } = await supabase
    .from('events')
    .select('id')
    .limit(1)
    .single();

  if (!activeEvent) return { success: false, error: 'No active event setup found in database.' };

  const checkpointData = {
    event_id: activeEvent.id,
    label: payload.label,
    latitude: Number(payload.latitude),
    longitude: Number(payload.longitude),
    distortion_description: payload.distortion_description || null,
    challenge_id: payload.challenge_id || null,
    display_order: Number(payload.display_order),
    active: payload.active
  };

  if (payload.id) {
    // Update existing
    const { error } = await supabase
      .from('map_checkpoints')
      .update(checkpointData)
      .eq('id', payload.id);

    if (error) return { success: false, error: error.message };

    await logAdminAction({
      action: 'UPDATE_CHECKPOINT',
      targetType: 'map_checkpoints',
      targetId: payload.id,
      metadata: checkpointData
    });
  } else {
    // Insert new
    const { data, error } = await supabase
      .from('map_checkpoints')
      .insert(checkpointData)
      .select('id')
      .single();

    if (error) return { success: false, error: error.message };

    await logAdminAction({
      action: 'CREATE_CHECKPOINT',
      targetType: 'map_checkpoints',
      targetId: data.id,
      metadata: checkpointData
    });
  }

  return { success: true };
}

// 5. VERIFY TEAM CHECKPOINT (Admin logs verification & dispatches challenge assignment)
export async function verifyTeamCheckpointAction(teamId: string, checkpointId: string) {
  const cookieStore = await cookies();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (!teamId || !checkpointId) {
    return { success: false, error: 'Team ID and Checkpoint ID are required parameters.' };
  }

  // --- MOCK MODE ---
  if (!supabaseUrl) {
    const demoCookie = cookieStore.get('huntscape_demo_user');
    const isAdmin = await checkAdmin(null, demoCookie?.value);
    if (!isAdmin) return { success: false, error: 'Access denied: Admin command center only.' };

    const verificationsCookie = cookieStore.get('huntscape_demo_verifications');
    let verifications = [];
    if (verificationsCookie) {
      try {
        verifications = JSON.parse(verificationsCookie.value);
      } catch {
        // ignore
      }
    }

    // Check if already verified
    const exists = verifications.some((v: any) => v.team_id === teamId && v.checkpoint_id === checkpointId);
    if (!exists) {
      verifications.push({
        id: 'v-' + Math.random().toString(36).substring(7),
        team_id: teamId,
        checkpoint_id: checkpointId,
        verified_by: demoCookie ? JSON.parse(demoCookie.value).id : 'admin-id',
        verified_at: new Date().toISOString()
      });
      cookieStore.set('huntscape_demo_verifications', JSON.stringify(verifications), { path: '/' });

      // Find the checkpoint to get its challenge_id
      const checkpoint = DEFAULT_MOCK_CHECKPOINTS.find((cp: any) => cp.id === checkpointId);
      if (checkpoint && checkpoint.challenge_id) {
        // Create challenge assignment in mock mode
        const assignmentsCookie = cookieStore.get('huntscape_demo_assignments');
        let assignments = [];
        if (assignmentsCookie) {
          try {
            assignments = JSON.parse(assignmentsCookie.value);
          } catch {
            // ignore
          }
        }

        // Check if assignment already exists
        const assignmentExists = assignments.some((a: any) => 
          a.team_id === teamId && a.challenge_id === checkpoint.challenge_id
        );

        if (!assignmentExists) {
          assignments.push({
            id: 'asgn-' + Math.random().toString(36).substring(7),
            team_id: teamId,
            challenge_id: checkpoint.challenge_id,
            status: 'UNLOCKED',
            assigned_at: new Date().toISOString()
          });
          cookieStore.set('huntscape_demo_assignments', JSON.stringify(assignments), { path: '/' });
        }
      }
    }

    return { success: true };
  }

  // --- LIVE ---
  const supabase = await createClient();
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) return { success: false, error: 'Unauthorized.' };

  const isAdmin = await checkAdmin(supabase);
  if (!isAdmin) return { success: false, error: 'Access denied: Admin command center only.' };

  // 1. Insert checkpoint verification
  const { error: verificationError } = await supabase
    .from('team_checkpoint_verifications')
    .insert({
      team_id: teamId,
      checkpoint_id: checkpointId,
      verified_by: authUser.user.id
    });

  // Unique constraint handles duplicates, so handle both normal insertion and existing
  if (verificationError && verificationError.code !== '23505') {
    return { success: false, error: 'Verification failed: ' + verificationError.message };
  }

  // 2. Fetch checkpoint to check if it has a linked challenge_id
  const { data: checkpoint } = await supabase
    .from('map_checkpoints')
    .select('challenge_id')
    .eq('id', checkpointId)
    .single();

  if (checkpoint && checkpoint.challenge_id) {
    // 3. Unlock challenge (upsert status as UNLOCKED in challenge_assignments)
    const { error: assignError } = await supabase
      .from('challenge_assignments')
      .upsert({
        team_id: teamId,
        challenge_id: checkpoint.challenge_id,
        status: 'UNLOCKED'
      }, { onConflict: 'team_id,challenge_id' });

    if (assignError) {
      return { success: false, error: 'Challenge unlock failed: ' + assignError.message };
    }
  }

  // Log action
  await logAdminAction({
    action: 'VERIFY_CHECKPOINT',
    targetType: 'team_checkpoint_verifications',
    metadata: { teamId, checkpointId }
  });

  return { success: true };
}

// 6. GET PLAYER CHECKPOINTS (Uses safe active_checkpoints view, strips challenge_id)
export async function getPlayerCheckpointsAction() {
  const cookieStore = await cookies();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  // --- MOCK MODE ---
  if (!supabaseUrl) {
    const demoCookie = cookieStore.get('huntscape_demo_user');
    if (!demoCookie) return { success: false, error: 'Unauthorized.' };
    const user = JSON.parse(demoCookie.value);

    // Get mock checkpoints
    const checkpointsCookie = cookieStore.get('huntscape_demo_checkpoints');
    let checkpoints = DEFAULT_MOCK_CHECKPOINTS;
    if (checkpointsCookie) {
      try {
        checkpoints = JSON.parse(checkpointsCookie.value);
      } catch {
        // ignore
      }
    }

    // Get mock verifications for player's team
    const verificationsCookie = cookieStore.get('huntscape_demo_verifications');
    let verifications = [];
    if (verificationsCookie) {
      try {
        verifications = JSON.parse(verificationsCookie.value);
      } catch {
        // ignore
      }
    }

    // Find user's team ID
    const demoTeamsCookie = cookieStore.get('huntscape_demo_teams');
    let teamId = null;
    if (demoTeamsCookie) {
      try {
        const teams = JSON.parse(demoTeamsCookie.value);
        const userTeam = teams.find((t: any) => 
          t.leader_id === user.id || t.members.some((m: any) => m.id === user.id)
        );
        if (userTeam) teamId = userTeam.id;
      } catch {
        // ignore
      }
    }

    // Return active checkpoints mapped with verified boolean
    const activeCheckpoints = checkpoints
      .filter(c => c.active)
      .map(c => {
        const isVerified = verifications.some((v: any) => v.team_id === teamId && v.checkpoint_id === c.id);
        return {
          id: c.id,
          label: c.label,
          latitude: c.latitude,
          longitude: c.longitude,
          distortion_description: c.distortion_description,
          display_order: c.display_order,
          verified: isVerified
        };
      })
      .sort((a, b) => a.display_order - b.display_order);

    return { success: true, checkpoints: activeCheckpoints };
  }

  // --- LIVE ---
  const supabase = await createClient();
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) return { success: false, error: 'Unauthorized.' };

  // Get player team ID
  const { data: membership } = await supabase
    .from('team_members')
    .select('team_id')
    .eq('user_id', authUser.user.id)
    .maybeSingle();

  const teamId = membership?.team_id || null;

  // 1. Fetch checkpoints from player-safe active_checkpoints view
  const { data: checkpoints, error: checkpointsError } = await supabase
    .from('active_checkpoints')
    .select('*')
    .order('display_order', { ascending: true });

  if (checkpointsError) return { success: false, error: checkpointsError.message };

  // 2. Fetch verifications for player's team
  let verifications: any[] = [];
  if (teamId) {
    const { data: verifData } = await supabase
      .from('team_checkpoint_verifications')
      .select('checkpoint_id')
      .eq('team_id', teamId);
    
    verifications = verifData || [];
  }

  // 3. Map checkpoints with verified status
  const mappedCheckpoints = checkpoints.map((c: any) => {
    const isVerified = verifications.some((v: any) => v.checkpoint_id === c.id);
    return {
      id: c.id,
      label: c.label,
      latitude: c.latitude,
      longitude: c.longitude,
      distortion_description: c.distortion_description,
      display_order: c.display_order,
      verified: isVerified
    };
  });

  return { success: true, checkpoints: mappedCheckpoints };
}

// ADMIN ACTION: Get team checkpoint and challenge status
export async function getTeamCheckpointStatusAction(teamId: string) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (!teamId) {
    return { success: false, error: 'Team ID is required' };
  }

  // --- MOCK MODE ---
  if (!supabaseUrl) {
    const cookieStore = await cookies();
    const demoCookie = cookieStore.get('huntscape_demo_user');
    const isAdmin = await checkAdmin(null, demoCookie?.value);
    if (!isAdmin) return { success: false, error: 'Forbidden: Admin access required' };

    // Get mock checkpoints
    const checkpointsCookie = cookieStore.get('huntscape_demo_checkpoints');
    let checkpoints = DEFAULT_MOCK_CHECKPOINTS;
    if (checkpointsCookie) {
      try {
        checkpoints = JSON.parse(checkpointsCookie.value);
      } catch {}
    }

    // Get mock verifications
    const verificationsCookie = cookieStore.get('huntscape_demo_verifications');
    let verifications = [];
    if (verificationsCookie) {
      try {
        verifications = JSON.parse(verificationsCookie.value);
      } catch {}
    }

    // Get mock assignments (created when admin verifies checkpoints)
    const assignmentsCookie = cookieStore.get('huntscape_demo_assignments');
    let assignments = [];
    if (assignmentsCookie) {
      try {
        assignments = JSON.parse(assignmentsCookie.value);
      } catch {}
    }

    // Get mock attempts
    const attemptsCookie = cookieStore.get('huntscape_demo_challenge_attempts');
    let attemptsList = [];
    if (attemptsCookie) {
      try {
        attemptsList = JSON.parse(attemptsCookie.value);
      } catch {}
    }

    // Map checkpoints with status
    const checkpointStatus = checkpoints
      .filter(c => c.active)
      .map((cp: any) => {
        const verification = verifications.find((v: any) => v.team_id === teamId && v.checkpoint_id === cp.id);
        const isVerified = !!verification;

        let challengeStatus = null;
        if (isVerified && cp.challenge_id) {
          const assignment = assignments.find((a: any) => a.team_id === teamId && a.challenge_id === cp.challenge_id);
          const challengeAttempts = attemptsList.filter((a: any) => a.team_id === teamId && a.challenge_id === cp.challenge_id);
          const attemptsUsed = challengeAttempts.length;
          const pointsEarned = challengeAttempts.filter((a: any) => a.is_correct).length * 100;

          challengeStatus = {
            id: cp.challenge_id,
            status: assignment?.status || 'LOCKED',
            attempts_used: attemptsUsed,
            points_earned: pointsEarned
          };
        }

        return {
          checkpoint: {
            id: cp.id,
            label: cp.label,
            display_order: cp.display_order,
            challenge_id: cp.challenge_id
          },
          verification: isVerified ? {
            verified_at: verification.verified_at
          } : null,
          challenge: challengeStatus
        };
      })
      .sort((a: any, b: any) => a.checkpoint.display_order - b.checkpoint.display_order);

    return { success: true, checkpointStatus };
  }

  // --- LIVE SUPABASE ---
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return { success: false, error: 'Unauthorized' };

  const isAdmin = await checkAdmin(supabase);
  if (!isAdmin) return { success: false, error: 'Forbidden: Admin access required' };

  // Fetch all active checkpoints with linked challenges
  const { data: checkpoints, error: checkpointsError } = await supabase
    .from('map_checkpoints')
    .select('id, label, display_order, challenge_id, challenges(id, title, points)')
    .eq('active', true)
    .order('display_order', { ascending: true });

  if (checkpointsError) return { success: false, error: checkpointsError.message };

  // Fetch team's verifications
  const { data: verifications } = await supabase
    .from('team_checkpoint_verifications')
    .select('checkpoint_id, verified_at')
    .eq('team_id', teamId);

  // Fetch team's challenge assignments
  const { data: assignments } = await supabase
    .from('challenge_assignments')
    .select('challenge_id, status')
    .eq('team_id', teamId);

  // Fetch team's challenge attempts
  const { data: attempts } = await supabase
    .from('challenge_attempts')
    .select('challenge_id, is_correct, points_awarded')
    .eq('team_id', teamId);

  // Map checkpoint status
  const checkpointStatus = checkpoints.map((cp: any) => {
    const verification = verifications?.find((v: any) => v.checkpoint_id === cp.id);
    const isVerified = !!verification;

    let challengeStatus = null;
    if (cp.challenge_id && isVerified) {
      const assignment = assignments?.find((a: any) => a.challenge_id === cp.challenge_id);
      const challengeAttempts = attempts?.filter((a: any) => a.challenge_id === cp.challenge_id) || [];
      const pointsEarned = challengeAttempts.reduce((sum: number, a: any) => sum + (a.points_awarded || 0), 0);

      challengeStatus = {
        id: cp.challenge_id,
        title: cp.challenges?.title,
        points: cp.challenges?.points,
        status: assignment?.status || 'LOCKED',
        attempts_used: challengeAttempts.length,
        points_earned: pointsEarned
      };
    }

    return {
      checkpoint: {
        id: cp.id,
        label: cp.label,
        display_order: cp.display_order,
        challenge_id: cp.challenge_id
      },
      verification: verification ? {
        verified_at: verification.verified_at
      } : null,
      challenge: challengeStatus
    };
  });

  return { success: true, checkpointStatus };
}
