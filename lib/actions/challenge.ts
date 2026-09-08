'use server';

import { createClient } from '@/lib/supabase/server';

// Helper: Resolve team ID for the current user
async function getTeamId(supabase: any, user: any) {
  const { data: membership } = await supabase
    .from('team_members')
    .select('team_id')
    .eq('user_id', user.id)
    .maybeSingle();

  return membership?.team_id || null;
}

// 1. GET CHALLENGE DETAILS
export async function getChallengeDetailsAction() {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return { success: false, error: 'Unauthorized' };

  const teamId = await getTeamId(supabase, authData.user);
  console.log('[challenge] user:', authData.user.id, 'email:', authData.user.email, 'resolved teamId:', teamId);
  if (!teamId) return { success: true, hasTeam: false, challenges: [] };

  const { data: assignments, error } = await supabase
    .from('challenge_assignments')
    .select(`
      id,
      status,
      assigned_at,
      challenge_id,
      challenges (
        id,
        title,
        description,
        points
      )
    `)
    .eq('team_id', teamId);
console.log('[challenge] assignments error:', error, 'count:', assignments?.length);
  if (error) return { success: false, error: error.message };

  // Source of truth for stage numbering: active_checkpoints.display_order,
  // not fragments — a fragment row may legitimately not exist yet for an
  // unsolved challenge, but its stage number always should.
  const { data: checkpoints, error: cpError } = await supabase
    .from('map_checkpoints')
    .select('challenge_id, display_order');

  console.log('[challenge] checkpoints error:', cpError, 'count:', checkpoints?.length);
if (cpError) return { success: false, error: cpError.message };

  const sequenceByChallengeId = new Map(
    (checkpoints || [])
      .filter(cp => cp.challenge_id)
      .map(cp => [cp.challenge_id, cp.display_order])
  );

  const list: any[] = [];
  for (const asgn of (assignments || [])) {
    const { data: attempts } = await supabase
      .from('challenge_attempts')
      .select('id')
      .eq('team_id', teamId)
      .eq('challenge_id', asgn.challenge_id);

    const attemptsUsed = attempts ? attempts.length : 0;

    let fragment = null;
    if (asgn.status === 'SOLVED') {
      const { data: fragRow } = await supabase
        .from('fragments')
        .select('sequence, content')
        .eq('challenge_id', asgn.challenge_id)
        .maybeSingle();
      fragment = fragRow ? { sequence: fragRow.sequence, content: fragRow.content } : null;
    }

    list.push({
      id: asgn.id,
      status: asgn.status,
      assigned_at: asgn.assigned_at,
      challenges: asgn.challenges,
      attemptsUsed,
      sequence: sequenceByChallengeId.get(asgn.challenge_id) ?? null,
      fragment
    });
  }

  return { success: true, hasTeam: true, challenges: list };
}

// 2. SUBMIT CHALLENGE ANSWER
export async function submitChallengeAnswerAction(challengeId: string, answer: string) {
  if (!challengeId || !answer || answer.trim().length === 0) {
    return { success: false, error: 'Answer submission is blank.' };
  }

  const cleanAnswer = answer.trim().toLowerCase();
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return { success: false, error: 'Unauthorized' };

  // Use the SECURITY DEFINER RPC for secure, atomic challenge submission
  const { data: result, error: rpcError } = await supabase.rpc('submit_challenge_answer', {
    p_challenge_id: challengeId,
    p_submitted_answer: cleanAnswer
  });

  if (rpcError) {
    return { success: false, error: rpcError.message };
  }

  if (!result || !result.success) {
    return { success: false, error: 'Challenge submission failed.' };
  }

  const isCorrect = result.is_correct;
  const newStatus = result.new_status;

  if (isCorrect) {
    return { success: true, message: 'Challenge successfully solved! Data fragment decrypted.' };
  } else if (newStatus === 'FAILED') {
    return { success: false, error: 'Challenge unavailable. Awaiting next assignment.' };
  } else {
    return { success: false, error: 'Incorrect answer. 1 attempt remaining.' };
  }
}

// 3. GET PROGRESS DETAILS (Pulls timelines, overall statistics, and fragment sequence states)
export async function getProgressDetailsAction() {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return { success: false, error: 'Unauthorized.' };

  const teamId = await getTeamId(supabase, authData.user);
  if (!teamId) return { success: true, hasTeam: false };

  // Fetch Event details
  const { data: activeEvent } = await supabase
    .from('events')
    .select('name, end_time')
    .limit(1)
    .maybeSingle();

  // 1. Fetch checkpoints verified
  const { data: verifs } = await supabase
    .from('team_checkpoint_verifications')
    .select('checkpoint_id, verified_at')
    .eq('team_id', teamId);

  const verifMap = new Map((verifs || []).map(v => [v.checkpoint_id, v.verified_at]));

  // 2. Fetch challenge assignments
  const { data: assignments } = await supabase
    .from('challenge_assignments')
    .select('challenge_id, status, assigned_at, updated_at')
    .eq('team_id', teamId);

  const assignmentMap = new Map((assignments || []).map(a => [a.challenge_id, a]));
  const completedChallengeIds = (assignments || [])
    .filter(a => a.status === 'SOLVED')
    .map(a => a.challenge_id);

  // 3. Fetch penalties
  const { data: penaltiesData } = await supabase
    .from('penalties')
    .select('points_deducted')
    .eq('team_id', teamId);

  const penaltyPoints = (penaltiesData || []).reduce((acc, p) => acc + p.points_deducted, 0);

  // 4. Fetch all active checkpoints, in stage order
  const { data: checkpoints } = await supabase
    .from('map_checkpoints')
    .select('id, label, challenge_id, display_order')
    .order('display_order', { ascending: true });

  // Resolve the team's ACTIVE checkpoint by their actual assignment status,
  // not by walking checkpoint display order — a team can be verified out of
  // order (e.g. checkpoints 1,2,5 solved/active while 3,4 are still locked),
  // and picking "first checkpoint not in completedChallengeIds" mis-targets
  // checkpoint 3 in that case instead of the real active one (checkpoint 5).
  const activeAssignment = (assignments || []).find(a => a.status !== 'SOLVED');
  const activeCp = activeAssignment
    ? (checkpoints || []).find(cp => cp.challenge_id === activeAssignment.challenge_id) || null
    : (checkpoints && checkpoints.length > 0 ? checkpoints[checkpoints.length - 1] : null);

  let timeline: any[] = [];
  if (activeCp) {
    const isCpVerified = verifMap.has(activeCp.id);
    const cpVerifiedAt = verifMap.get(activeCp.id);

    const asgnRow = activeCp.challenge_id ? assignmentMap.get(activeCp.challenge_id) : null;
    const isCpUnlocked = !!asgnRow;
    const isCpCompleted = asgnRow?.status === 'SOLVED';

    timeline = [
      {
        name: '01',
        label: 'CHECKPOINT DISCOVERED',
        description: 'Anomaly located on campus map.',
        status: 'COMPLETED',
        timestamp: activeEvent ? activeEvent.end_time : new Date().toISOString(),
        iconName: 'map-pin'
      },
      {
        name: '02',
        label: 'PHYSICAL VERIFICATION',
        description: 'Verified by event volunteer.',
        status: isCpVerified ? 'COMPLETED' : 'PENDING',
        timestamp: cpVerifiedAt || null,
        iconName: 'shield'
      },
      {
        name: '03',
        label: 'CHALLENGE UNLOCKED',
        description: 'Challenge is now available.',
        status: isCpUnlocked ? 'COMPLETED' : (isCpVerified ? 'PENDING' : 'LOCKED'),
        timestamp: asgnRow?.assigned_at || null,
        iconName: 'unlock'
      },
      {
        name: '04',
        label: 'CHALLENGE SOLVED',
        description: 'Correct answer submitted.',
        status: isCpCompleted ? 'COMPLETED' : (isCpUnlocked ? 'PENDING' : 'LOCKED'),
        timestamp: isCpCompleted ? asgnRow?.updated_at : null,
        iconName: 'brain'
      },
      {
        name: '05',
        label: 'FRAGMENT REVEALED',
        description: 'A piece of the final link is now revealed.',
        status: isCpCompleted ? 'COMPLETED' : 'LOCKED',
        timestamp: isCpCompleted ? asgnRow?.updated_at : null,
        iconName: 'gem'
      },
      {
        name: '06',
        label: 'NEXT CHECKPOINT',
        description: 'Locate the next anomaly.',
        status: isCpCompleted ? 'COMPLETED' : 'PENDING',
        timestamp: null,
        iconName: 'lock'
      }
    ];
  }

  // 5. Fetch Fragments (master content per challenge) and gate "revealed" on THIS
  //    team's assignment status — a fragment definition existing globally does
  //    NOT mean this team has earned it.
  const { data: dbFragments } = await supabase
    .from('fragments')
    .select('sequence, content, challenge_id')
    .order('sequence', { ascending: true });

  const fragments = Array.from({ length: 6 }).map((_, index) => {
    const sequenceNum = index + 1;
    const frag = (dbFragments || []).find(f => f.sequence === sequenceNum);
    const teamSolvedThisChallenge = frag ? assignmentMap.get(frag.challenge_id)?.status === 'SOLVED' : false;
    const revealed = !!frag && teamSolvedThisChallenge;

    const defaultFallbacks = ['https://', 'www.', 'redacted/', '????', '????', '????'];
    return {
      sequence: sequenceNum,
      content: revealed ? frag!.content : defaultFallbacks[index],
      revealed
    };
  });

  const challengesCompleted = completedChallengeIds.length;

  return {
    success: true,
    hasTeam: true,
    eventName: activeEvent?.name || 'HUNTSCAPE 2026',
    endTimeISO: activeEvent?.end_time || null,
    stats: {
      checkpointsVerified: verifMap.size,
      challengesCompleted,
      fragmentsRevealed: fragments.filter(f => f.revealed).length,
      penaltyPoints,
      hintsUsed: 0,
      currentStage: Math.min(6, challengesCompleted + 1)
    },
    timeline,
    fragments
  };
}