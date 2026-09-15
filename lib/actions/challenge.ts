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

// 1. GET CHALLENGE DETAILS (random-dispenser model)
export async function getChallengeDetailsAction() {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return { success: false, error: 'Unauthorized' };

  const teamId = await getTeamId(supabase, authData.user);
  if (!teamId) return { success: true, hasTeam: false, challenges: [] };

  // Seed this team's random route on first load (idempotent; no-op once set).
  await supabase.rpc('seed_team_route', { p_team_id: teamId });

  // Concurrently fetch team row, assignments, checkpoints, fragments, and attempts
  const [
    { data: teamRow },
    assignmentsRes,
    { data: checkpoints },
    { data: frags },
    { data: attemptsData }
  ] = await Promise.all([
    supabase.from('teams').select('current_checkpoint_id').eq('id', teamId).maybeSingle(),
    supabase
      .from('challenge_assignments')
      .select(`id, status, assigned_at, checkpoint_id, challenge_id,
               challenges ( id, title, description, image_url, points )`)
      .eq('team_id', teamId),
    supabase.from('active_checkpoints').select('id, label, display_order'),
    supabase.from('fragments').select('sequence, content'),
    supabase.from('challenge_attempts').select('id, points_awarded, challenge_id').eq('team_id', teamId),
  ]);

  if (assignmentsRes.error) return { success: false, error: assignmentsRes.error.message };
  const assignments = assignmentsRes.data;

  const currentCheckpointId = teamRow?.current_checkpoint_id ?? null;
  const seqByCp: Record<string, number> = {};
  const labelByCp: Record<string, string> = {};
  for (const c of checkpoints || []) {
    seqByCp[c.id] = c.display_order;
    labelByCp[c.id] = c.label;
  }

  const fragBySeq: Record<number, string> = {};
  for (const f of frags || []) {
    fragBySeq[f.sequence] = f.content;
  }

  // Index attempts by challenge_id in plain dictionary
  const attemptsByChallenge: Record<string, any[]> = {};
  for (const att of attemptsData || []) {
    if (!attemptsByChallenge[att.challenge_id]) {
      attemptsByChallenge[att.challenge_id] = [];
    }
    attemptsByChallenge[att.challenge_id].push(att);
  }

  // Continuous per-checkpoint clock start = earliest assigned_at (survives rerolls).
  const clockByCp: Record<string, string> = {};
  for (const a of assignments || []) {
    const cur = clockByCp[a.checkpoint_id];
    if (!cur || a.assigned_at < cur) clockByCp[a.checkpoint_id] = a.assigned_at;
  }

  const list: any[] = [];
  for (const a of (assignments || [])) {
    if (a.status === 'SKIPPED') continue; // rerolled-away history
    const seq = seqByCp[a.checkpoint_id] ?? null;
    const attempts = attemptsByChallenge[a.challenge_id] || [];
    const pointsAwarded = attempts.reduce((m: number, x: any) => Math.max(m, x.points_awarded || 0), 0);
    const done = a.status === 'SOLVED' || a.status === 'FAILED';
    list.push({
      id: a.id,
      status: a.status,
      assigned_at: a.assigned_at,
      checkpoint_id: a.checkpoint_id,
      checkpoint_label: labelByCp[a.checkpoint_id] ?? null,
      sequence: seq,
      clockStart: clockByCp[a.checkpoint_id] ?? a.assigned_at,
      challenges: a.challenges,
      attemptsUsed: attempts.length,
      pointsAwarded,
      fragment: done && seq != null && fragBySeq[seq]
        ? { sequence: seq, content: fragBySeq[seq] } : null,
      isCurrentTarget: a.checkpoint_id === currentCheckpointId,
    });
  }

  return {
    success: true,
    hasTeam: true,
    currentSequence: currentCheckpointId ? (seqByCp[currentCheckpointId] ?? null) : null,
    challenges: list,
  };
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

  // Concurrently fetch event details, verifications, assignments, penalties, checkpoints, fragments, and attempts
  const [
    { data: activeEvent },
    { data: verifs },
    { data: assignments },
    { data: penaltiesData },
    { data: checkpoints },
    { data: dbFragments },
    { data: attemptsData },
  ] = await Promise.all([
    supabase
      .from('events')
      .select('name, end_time')
      .limit(1)
      .maybeSingle(),
    supabase
      .from('team_checkpoint_verifications')
      .select('checkpoint_id, verified_at')
      .eq('team_id', teamId),
    supabase
      .from('challenge_assignments')
      .select('challenge_id, status, assigned_at, updated_at')
      .eq('team_id', teamId),
    supabase
      .from('penalties')
      .select('points_deducted')
      .eq('team_id', teamId),
    supabase
      .from('map_checkpoints')
      .select('id, label, challenge_id, display_order')
      .order('display_order', { ascending: true }),
    supabase
      .from('fragments')
      .select('sequence, content, challenge_id')
      .order('sequence', { ascending: true }),
    supabase
      .from('challenge_attempts')
      .select('points_awarded')
      .eq('team_id', teamId),
  ]);

  const totalEarnedPoints = (attemptsData || []).reduce((sum: number, a: any) => sum + (a.points_awarded || 0), 0);

  const verifMap: Record<string, string> = {};
  for (const v of verifs || []) {
    verifMap[v.checkpoint_id] = v.verified_at;
  }

  const assignmentMap: Record<string, any> = {};
  for (const a of assignments || []) {
    assignmentMap[a.challenge_id] = a;
  }

  const completedChallengeIds = (assignments || [])
    .filter(a => a.status === 'SOLVED')
    .map(a => a.challenge_id);
  const penaltyPoints = (penaltiesData || []).reduce((acc, p) => acc + p.points_deducted, 0);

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
    const isCpVerified = !!verifMap[activeCp.id];
    const cpVerifiedAt = verifMap[activeCp.id];

    const asgnRow = activeCp.challenge_id ? assignmentMap[activeCp.challenge_id] : null;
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

  const fragments = Array.from({ length: 6 }).map((_, index) => {
    const sequenceNum = index + 1;
    const frag = (dbFragments || []).find(f => f.sequence === sequenceNum);
    const teamSolvedThisChallenge = frag ? assignmentMap[frag.challenge_id]?.status === 'SOLVED' : false;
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
      checkpointsVerified: Object.keys(verifMap).length,
      challengesCompleted,
      fragmentsRevealed: fragments.filter(f => f.revealed).length,
      penaltyPoints,
      totalPoints: Math.max(0, totalEarnedPoints - penaltyPoints),
      hintsUsed: 0,
      currentStage: Math.min(6, challengesCompleted + 1)
    },
    timeline,
    fragments
  };
}

// 4. ADMIN: reroll the current question at a team's checkpoint (max_rerolls enforced).
//    is_admin + routing gate are enforced inside the RPC.
export async function rerollQuestionAction(teamId: string, checkpointId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('reroll_question', {
    p_team_id: teamId,
    p_checkpoint_id: checkpointId,
  });
  if (error) return { success: false, error: error.message };
  return { success: true, challenge: data };
}

// 5. ADMIN: mark the current question failed — reveals the fragment anyway and
//    applies the negative-points penalty. is_admin enforced inside the RPC.
export async function failCheckpointAction(teamId: string, challengeId: string) {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc('fail_checkpoint', {
    p_team_id: teamId,
    p_challenge_id: challengeId,
  });
  if (error) return { success: false, error: error.message };
  return { success: true, ...(data || {}) };
}