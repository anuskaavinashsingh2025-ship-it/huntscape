'use server';

import { createClient } from '@/lib/supabase/server';
import { logAdminAction } from './audit';
import { revalidatePath } from 'next/cache';

// Helper to check if a user is admin and get their id
async function getVerifiedAdmin(supabase: any): Promise<{ isAdmin: boolean; userId: string | null }> {
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return { isAdmin: false, userId: null };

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
  return { isAdmin: !!isAdmin, userId: authData.user.id };
}

async function checkAdmin(supabase: any): Promise<boolean> {
  const res = await getVerifiedAdmin(supabase);
  return res.isAdmin;
}

// 1. GET ADMIN CHECKPOINTS
export async function getAdminCheckpointsAction() {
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
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('teams')
    .select('id, team_name, team_code, status, current_checkpoint_id')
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
  question_type?: string | null;
  display_order: number;
  active: boolean;
}) {
  if (!payload.label || isNaN(payload.latitude) || isNaN(payload.longitude)) {
    return { success: false, error: 'Invalid parameters: Label, latitude, and longitude are required.' };
  }

  const supabase = await createClient();

  // Run admin verification and event query concurrently
  const [adminCheck, activeEventRes] = await Promise.all([
    getVerifiedAdmin(supabase),
    !payload.id
      ? supabase.from('events').select('id').limit(1).maybeSingle()
      : Promise.resolve({ data: null })
  ]);

  if (!adminCheck.isAdmin || !adminCheck.userId) {
    return { success: false, error: 'Access denied: Admin command center only.' };
  }

  const checkpointData: any = {
    label: payload.label,
    latitude: Number(payload.latitude),
    longitude: Number(payload.longitude),
    distortion_description: payload.distortion_description || null,
    challenge_id: payload.challenge_id || null,
    question_type: payload.question_type || null,
    display_order: Number(payload.display_order),
    active: payload.active
  };

  if (payload.id) {
    // Update existing checkpoint directly without redundant event lookup
    const { error } = await supabase
      .from('map_checkpoints')
      .update(checkpointData)
      .eq('id', payload.id);

    if (error) return { success: false, error: error.message };

    // Asynchronous audit log with pre-verified userId
    logAdminAction({
      action: 'UPDATE_CHECKPOINT',
      targetType: 'map_checkpoints',
      targetId: payload.id,
      metadata: checkpointData,
      adminUserId: adminCheck.userId
    });
  } else {
    const eventId = activeEventRes.data?.id;
    if (!eventId) return { success: false, error: 'No active event setup found in database.' };
    checkpointData.event_id = eventId;

    // Insert new
    const { data, error } = await supabase
      .from('map_checkpoints')
      .insert(checkpointData)
      .select('id')
      .single();

    if (error) return { success: false, error: error.message };

    // Asynchronous audit log with pre-verified userId
    logAdminAction({
      action: 'CREATE_CHECKPOINT',
      targetType: 'map_checkpoints',
      targetId: data.id,
      metadata: checkpointData,
      adminUserId: adminCheck.userId
    });
  }

  revalidatePath('/admin/checkpoints');
  revalidatePath('/map');

  return { success: true };
}

// 5. VERIFY TEAM CHECKPOINT (Admin logs verification & dispatches challenge assignment)
export async function verifyTeamCheckpointAction(teamId: string, checkpointId: string) {
  if (!teamId || !checkpointId) {
    return { success: false, error: 'Team ID and Checkpoint ID are required parameters.' };
  }

  const supabase = await createClient();
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) return { success: false, error: 'Unauthorized.' };

  const isAdmin = await checkAdmin(supabase);
  if (!isAdmin) return { success: false, error: 'Access denied: Admin command center only.' };

  // 1. Fetch team details & assigned checkpoint
  const { data: team, error: teamError } = await supabase
    .from('teams')
    .select('id, team_name, current_checkpoint_id')
    .eq('id', teamId)
    .maybeSingle();

  if (teamError || !team) {
    return { success: false, error: 'Team not found.' };
  }

  // If team has no assigned target yet, seed it
  if (!team.current_checkpoint_id) {
    await supabase.rpc('seed_team_route', { p_team_id: teamId });
    const { data: refreshedTeam } = await supabase
      .from('teams')
      .select('current_checkpoint_id')
      .eq('id', teamId)
      .maybeSingle();
    team.current_checkpoint_id = refreshedTeam?.current_checkpoint_id;
  }

  // 2. STRICT ROUTE VALIDATION: Team must physically verify at their assigned waypoint
  if (team.current_checkpoint_id && team.current_checkpoint_id !== checkpointId) {
    const [{ data: assignedCp }, { data: attemptedCp }] = await Promise.all([
      supabase.from('map_checkpoints').select('label').eq('id', team.current_checkpoint_id).maybeSingle(),
      supabase.from('map_checkpoints').select('label').eq('id', checkpointId).maybeSingle()
    ]);

    return {
      success: false,
      error: `Verification rejected: Squad "${team.team_name}" is assigned to "${assignedCp?.label || 'another waypoint'}", not "${attemptedCp?.label || 'this marker'}". Squads must report to their assigned coordinates.`
    };
  }

  // 3. Insert checkpoint verification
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

  // 4. Serve a RANDOM question at this checkpoint
  const { error: assignError } = await supabase.rpc('assign_random_question', {
    p_team_id: teamId,
    p_checkpoint_id: checkpointId,
  });

  if (assignError) {
    console.warn('assign_random_question notice:', assignError.message);
  }

  // Log action
  await logAdminAction({
    action: 'VERIFY_CHECKPOINT',
    targetType: 'team_checkpoint_verifications',
    metadata: { teamId, checkpointId }
  });

  revalidatePath('/admin/checkpoints');
  revalidatePath('/admin/teams');
  revalidatePath(`/admin/teams/${teamId}`);
  revalidatePath('/admin/verify');
  revalidatePath('/dashboard');
  revalidatePath('/team');
  revalidatePath('/progress');
  revalidatePath('/challenge');
  revalidatePath('/map');

  return { success: true };
}

// 6. GET PLAYER CHECKPOINTS (Uses safe active_checkpoints view, strips challenge_id)
export async function getPlayerCheckpointsAction() {
  const supabase = await createClient();
  const { data: authUser } = await supabase.auth.getUser();
  if (!authUser.user) return { success: false, error: 'Unauthorized.' };

  // Concurrently fetch membership and active checkpoints
  const [{ data: membership }, checkpointsRes] = await Promise.all([
    supabase
      .from('team_members')
      .select('team_id')
      .eq('user_id', authUser.user.id)
      .maybeSingle(),
    supabase
      .from('active_checkpoints')
      .select('*')
      .order('display_order', { ascending: true }),
  ]);

  if (checkpointsRes.error) return { success: false, error: checkpointsRes.error.message };
  const checkpoints = checkpointsRes.data;
  const teamId = membership?.team_id || null;

  // 2. Fetch verifications and current assigned target for player's team
  let verifications: any[] = [];
  let currentCheckpointId: string | null = null;

  let failedCheckpointIds = new Set<string>();

  if (teamId) {
    // Seed initial random route if team has no target yet (idempotent, safe)
    await supabase.rpc('seed_team_route', { p_team_id: teamId });

    const [{ data: teamRow }, { data: verifData }, { data: assignmentData }] = await Promise.all([
      supabase.from('teams').select('current_checkpoint_id').eq('id', teamId).maybeSingle(),
      supabase.from('team_checkpoint_verifications').select('checkpoint_id').eq('team_id', teamId),
      // Authoritative failed state: a checkpoint is FAILED for this team when its
      // assignment status is FAILED. Derived from the DB so it survives refresh.
      supabase
        .from('challenge_assignments')
        .select('checkpoint_id, status')
        .eq('team_id', teamId)
        .eq('status', 'FAILED'),
    ]);

    currentCheckpointId = teamRow?.current_checkpoint_id || null;
    verifications = verifData || [];
    failedCheckpointIds = new Set(
      (assignmentData || [])
        .map((a: any) => a.checkpoint_id)
        .filter((id: string | null): id is string => !!id)
    );
  }

  // 3. Map checkpoints with verified, failed, and currentTarget status
  const mappedCheckpoints = checkpoints.map((c: any) => {
    const isVerified = verifications.some((v: any) => v.checkpoint_id === c.id);
    const isFailed = failedCheckpointIds.has(c.id);
    const isCurrentTarget = c.id === currentCheckpointId;
    return {
      id: c.id,
      label: c.label,
      latitude: c.latitude,
      longitude: c.longitude,
      distortion_description: c.distortion_description,
      display_order: c.display_order,
      verified: isVerified,
      failed: isFailed,
      isCurrentTarget
    };
  });

  const currentTarget = mappedCheckpoints.find((c: any) => c.isCurrentTarget) || null;

  return { success: true, checkpoints: mappedCheckpoints, currentTarget };
}

// ADMIN ACTION: Get team checkpoint and challenge status
export async function getTeamCheckpointStatusAction(teamId: string) {
  if (!teamId) {
    return { success: false, error: 'Team ID is required' };
  }

  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return { success: false, error: 'Unauthorized' };

  const isAdmin = await checkAdmin(supabase);
  if (!isAdmin) return { success: false, error: 'Forbidden: Admin access required' };

  // Fetch active checkpoints, verifications, assignments, and attempts concurrently
  const [
    checkpointsRes,
    { data: verifications },
    { data: assignments },
    { data: attempts }
  ] = await Promise.all([
    supabase
      .from('map_checkpoints')
      .select('id, label, display_order, challenge_id, challenges(id, title, points)')
      .eq('active', true)
      .order('display_order', { ascending: true }),
    supabase
      .from('team_checkpoint_verifications')
      .select('checkpoint_id, verified_at')
      .eq('team_id', teamId),
    supabase
      .from('challenge_assignments')
      .select('id, checkpoint_id, challenge_id, status, challenges(id, title, points)')
      .eq('team_id', teamId),
    supabase
      .from('challenge_attempts')
      .select('challenge_id, is_correct, points_awarded')
      .eq('team_id', teamId),
  ]);

  if (checkpointsRes.error) return { success: false, error: checkpointsRes.error.message };
  const checkpoints = checkpointsRes.data;

  // Map checkpoint status
  const checkpointStatus = checkpoints.map((cp: any) => {
    const verification = verifications?.find((v: any) => v.checkpoint_id === cp.id);
    const isVerified = !!verification;

    // Look for assignment by checkpoint_id or challenge_id
    const assignment = assignments?.find(
      (a: any) => a.checkpoint_id === cp.id || (cp.challenge_id && a.challenge_id === cp.challenge_id)
    );

    const assignmentChallenge: any = Array.isArray(assignment?.challenges)
      ? assignment.challenges[0]
      : assignment?.challenges;
    const cpChallenge: any = Array.isArray(cp.challenges)
      ? cp.challenges[0]
      : cp.challenges;

    const challengeId = assignment?.challenge_id || cp.challenge_id;
    const challengeTitle = assignmentChallenge?.title || cpChallenge?.title;
    const challengePoints = assignmentChallenge?.points || cpChallenge?.points;

    let challengeStatus = null;
    if (challengeId) {
      const challengeAttempts = attempts?.filter((a: any) => a.challenge_id === challengeId) || [];
      const pointsEarned = challengeAttempts.reduce((sum: number, a: any) => sum + (a.points_awarded || 0), 0);

      challengeStatus = {
        id: challengeId,
        title: challengeTitle,
        points: challengePoints,
        status: assignment?.status || (isVerified ? 'UNLOCKED' : 'LOCKED'),
        attempts_used: challengeAttempts.length,
        points_earned: pointsEarned
      };
    }

    return {
      checkpoint: {
        id: cp.id,
        label: cp.label,
        display_order: cp.display_order,
        challenge_id: challengeId
      },
      verification: verification ? {
        verified_at: verification.verified_at
      } : null,
      challenge: challengeStatus
    };
  });

  return { success: true, checkpointStatus };
}
