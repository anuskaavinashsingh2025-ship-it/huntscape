'use server';

import { createClient } from '@/lib/supabase/server';
import { logAdminAction } from './audit';

// Helper to check if a user is admin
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
  question_type?: string | null;
  display_order: number;
  active: boolean;
}) {
  if (!payload.label || isNaN(payload.latitude) || isNaN(payload.longitude)) {
    return { success: false, error: 'Invalid parameters: Label, latitude, and longitude are required.' };
  }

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
    question_type: payload.question_type || null,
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
  if (!teamId || !checkpointId) {
    return { success: false, error: 'Team ID and Checkpoint ID are required parameters.' };
  }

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

  // 2. Serve a RANDOM question at this checkpoint
  const { error: assignError } = await supabase.rpc('assign_random_question', {
    p_team_id: teamId,
    p_checkpoint_id: checkpointId,
  });

  if (assignError) {
    return { success: false, error: assignError.message };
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
      .select('challenge_id, status')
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
