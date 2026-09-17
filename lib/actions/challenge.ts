'use server';

import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

// Helper: Resolve team ID for the current user
async function getTeamId(supabase: any, user: any) {
  const { data: membership } = await supabase
    .from('team_members')
    .select('team_id')
    .eq('user_id', user.id)
    .maybeSingle();


  return membership?.team_id || null;
}

// Sanitizes internal admin titles (e.g., "ASCII #02", "Polybius #05", "Base64 #12", "Morse #04")
// into mysterious player-facing cipher titles so operatives must deduce the cipher technique themselves.
function sanitizePlayerChallengeTitle(rawTitle?: string | null, stageNum?: number | null): string {
  if (!rawTitle) return stageNum ? `Cipher Transmission #0${stageNum}` : 'Cipher Transmission';

  // 1. Any internal categorized titles like "GEO #10", "ASCII #02", "Base64 #12", "Polybius #05", "Morse #04", "Pictogram #03"
  const numberedMatch = rawTitle.match(/#\s*(\d+)/);
  if (numberedMatch) {
    const num = numberedMatch[1];
    return `Cipher Transmission #${num.padStart(2, '0')}`;
  }

  // 2. Any explicit category keywords without numbers
  const cipherPatterns = /\b(geo|geoguessr|ascii|base64|polybius|morse|pictogram|caesar|rot13|vigenere|substitution|hash|stego|crypto)\b/i;
  if (cipherPatterns.test(rawTitle)) {
    return stageNum ? `Cipher Transmission #0${stageNum}` : 'Cipher Transmission';
  }

  return rawTitle;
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

  // Concurrently fetch team row, assignments, checkpoints, fragments, attempts, and penalties
  const [
    { data: teamRow },
    assignmentsRes,
    { data: checkpoints },
    { data: frags },
    { data: attemptsData },
    { data: penaltiesData }
  ] = await Promise.all([
    supabase.from('teams').select('current_checkpoint_id').eq('id', teamId).maybeSingle(),
    supabase
      .from('challenge_assignments')
      .select(`id, status, assigned_at, checkpoint_id, challenge_id,
               challenges ( id, title, description, image_url, points )`)
      .eq('team_id', teamId),
    // Player-safe source: the active_checkpoints view exposes label/order but
    // strips challenge_id/question_type (map_checkpoints is admin-only).
    supabase.from('active_checkpoints').select('id, label, display_order'),
    supabase.from('fragments').select('sequence, content'),
    supabase.from('challenge_attempts').select('id, points_awarded, challenge_id').eq('team_id', teamId),
    supabase.from('penalties').select('points_deducted').eq('team_id', teamId),
  ]);

  if (assignmentsRes.error) return { success: false, error: assignmentsRes.error.message };
  const assignments = assignmentsRes.data;

  const penaltyPoints = (penaltiesData || []).reduce((acc: number, p: any) => acc + (p.points_deducted || 0), 0);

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
      challenges: (() => {
        const chObj: any = Array.isArray(a.challenges) ? a.challenges[0] : a.challenges;
        return chObj ? {
          ...chObj,
          title: sanitizePlayerChallengeTitle(chObj.title, seq),
        } : null;
      })(),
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
    penaltyPoints,
  };
}

// Authoritative per-challenge attempt limit. Keep in sync with the DB RPC
// (supabase/migrations/20260917_max_attempts_5.sql) and the ChallengeClient UI.
const MAX_ATTEMPTS = 5;

// Atomically drive the checkpoint to FAILED exactly once, even when several
// teammates submit the final wrong answer at the same moment. The conditional
// UPDATE (status must still be active) is a single-winner compare-and-swap: only
// the request that flips the row gets it back; concurrent callers get [] and do
// nothing, so the penalty / fragment / route-advance happen exactly once. This
// guards the "two players both fail → checkpoint stuck ACTIVE" race at the
// trusted server layer (belt-and-suspenders alongside the FOR UPDATE in the RPC).
// Returns the penalty applied, or null if this caller was not the winner.
async function autoFailCheckpoint(
  adminClient: ReturnType<typeof createAdminClient>,
  teamId: string,
  challengeId: string
): Promise<number | null> {
  const { data: won } = await adminClient
    .from('challenge_assignments')
    .update({ status: 'FAILED' })
    .eq('team_id', teamId)
    .eq('challenge_id', challengeId)
    .in('status', ['UNLOCKED', 'IN_PROGRESS'])
    .select('id, checkpoint_id');

  // Not the winner (another teammate's request already failed it) → no-op.
  if (!won || won.length === 0) return null;

  const checkpointId = won[0].checkpoint_id as string | null;

  let penaltyPts = 50;
  const [{ data: teamRow }, { data: cp }] = await Promise.all([
    adminClient.from('teams').select('event_id').eq('id', teamId).maybeSingle(),
    checkpointId
      ? adminClient.from('map_checkpoints').select('display_order').eq('id', checkpointId).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);

  if (teamRow?.event_id) {
    const { data: ec } = await adminClient
      .from('event_config')
      .select('fail_penalty')
      .eq('event_id', teamRow.event_id)
      .maybeSingle();
    if (ec?.fail_penalty != null) penaltyPts = ec.fail_penalty;
  }

  // Grant the fragment so the team can still progress (idempotent).
  if (cp?.display_order != null) {
    await adminClient
      .from('team_fragments')
      .upsert(
        { team_id: teamId, fragment_key: String(cp.display_order) },
        { onConflict: 'team_id, fragment_key' }
      );
  }

  await adminClient.from('penalties').insert({
    team_id: teamId,
    reason: `Challenge failed (${MAX_ATTEMPTS} attempts exhausted)`,
    points_deducted: penaltyPts,
  });

  await adminClient.rpc('advance_team_route', { p_team_id: teamId });

  return penaltyPts;
}

// 2. SUBMIT CHALLENGE ANSWER (Enforces max 5 attempts per challenge, auto-fails on 5th wrong attempt)
export async function submitChallengeAnswerAction(challengeId: string, answer: string) {
  if (!challengeId || !answer || answer.trim().length === 0) {
    return { success: false, error: 'Answer submission is blank.' };
  }

  const cleanAnswer = answer.trim().toLowerCase();
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return { success: false, error: 'Unauthorized' };

  const teamId = await getTeamId(supabase, authData.user);
  if (!teamId) return { success: false, error: 'User is not on a team.' };

  const adminClient = createAdminClient();

  const revalidateAll = () => {
    revalidatePath('/dashboard');
    revalidatePath('/progress');
    revalidatePath('/challenge');
    revalidatePath('/map');
    revalidatePath('/leaderboard');
    revalidatePath('/admin/teams');
    revalidatePath('/admin/verify');
    revalidatePath('/admin/leaderboard');
    revalidatePath('/', 'layout');
  };

  const staleResponse = () => {
    // The team already moved past this question (a teammate solved/failed it, or
    // attempts are spent). Tell the client to refresh to the current team state.
    revalidateAll();
    return {
      success: false,
      error: 'This challenge is no longer active — your team has already solved it, failed it, or used all attempts. Refreshing…',
      autoFailed: true,
      attemptsUsed: MAX_ATTEMPTS,
      maxAttempts: MAX_ATTEMPTS,
      attemptsRemaining: 0,
    };
  };

  // Execute the submission. The RPC is the single scoring authority: it records
  // the attempt, decides correctness, and (once the atomic migration is applied)
  // serializes concurrent submissions with FOR UPDATE and rejects stale ones.
  const { data: result, error: rpcError } = await supabase.rpc('submit_challenge_answer', {
    p_challenge_id: challengeId,
    p_submitted_answer: cleanAnswer,
  });

  if (rpcError) {
    const m = rpcError.message || '';
    // RPC guards: already solved/failed, not active, or attempt cap reached.
    if (/not active|already used|maximum attempts|not assigned/i.test(m)) {
      return staleResponse();
    }
    return { success: false, error: m || 'Challenge submission failed.' };
  }

  if (!result || !result.success) {
    return { success: false, error: 'Challenge submission failed.' };
  }

  // Authoritative committed attempt count AFTER this submission. Using the real
  // post-insert count (not a pre-read) is what makes the cap correct when
  // teammates submit concurrently.
  const { count: committed } = await adminClient
    .from('challenge_attempts')
    .select('*', { count: 'exact', head: true })
    .eq('team_id', teamId)
    .eq('challenge_id', challengeId);
  const attemptsUsed = committed || 0;

  // Case A: correct — the RPC already recorded points, revealed the fragment and
  // advanced the route (atomically & once under the migration).
  if (result.is_correct) {
    revalidateAll();
    return {
      success: true,
      message: 'Challenge successfully solved! Data fragment decrypted.',
      attemptsUsed,
      maxAttempts: MAX_ATTEMPTS,
    };
  }

  // Case B: the RPC already auto-failed this checkpoint (attempt cap or reroll
  // exhaustion enforced inside the transaction) — relay without re-applying.
  if (result.auto_failed) {
    revalidateAll();
    return {
      success: false,
      error: `${MAX_ATTEMPTS} attempts exhausted. Challenge failed (-${result.penalty ?? 50} pts penalty). Signal key granted & rerouted to next waypoint.`,
      autoFailed: true,
      attemptsUsed: MAX_ATTEMPTS,
      maxAttempts: MAX_ATTEMPTS,
      attemptsRemaining: 0,
    };
  }

  // Case C: wrong and the cap has now been reached (either the RPC lacks the
  // atomic cap yet, or two teammates each landed a final wrong answer). Drive the
  // terminal transition exactly once via the atomic single-winner helper.
  if (attemptsUsed >= MAX_ATTEMPTS) {
    const penaltyPts = await autoFailCheckpoint(adminClient, teamId, challengeId);
    revalidateAll();
    return {
      success: false,
      error: `${MAX_ATTEMPTS} attempts exhausted. Challenge failed (-${penaltyPts ?? 50} pts penalty). Signal key granted & rerouted to next waypoint.`,
      autoFailed: true,
      attemptsUsed: MAX_ATTEMPTS,
      maxAttempts: MAX_ATTEMPTS,
      attemptsRemaining: 0,
    };
  }

  // Case D: wrong with attempts still remaining.
  const attemptsRemaining = MAX_ATTEMPTS - attemptsUsed;
  return {
    success: false,
    error: `Incorrect answer. ${attemptsRemaining} attempt${attemptsRemaining === 1 ? '' : 's'} remaining!`,
    attemptsUsed,
    maxAttempts: MAX_ATTEMPTS,
    attemptsRemaining,
  };
}

// 3. GET PROGRESS DETAILS (Pulls timelines, overall statistics, and fragment sequence states)
export async function getProgressDetailsAction() {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getUser();
  if (!authData.user) return { success: false, error: 'Unauthorized.' };

  const teamId = await getTeamId(supabase, authData.user);
  if (!teamId) return { success: true, hasTeam: false };

  // Seed initial route if needed
  await supabase.rpc('seed_team_route', { p_team_id: teamId });

  // Concurrently fetch event details, team row, verifications, assignments, penalties, checkpoints, fragments, attempts, and team_fragments
  const [
    { data: activeEvent },
    { data: teamRow },
    { data: verifs },
    { data: assignments },
    { data: penaltiesData },
    { data: checkpoints },
    { data: dbFragments },
    { data: attemptsData },
    { data: teamFragmentsData },
  ] = await Promise.all([
    supabase
      .from('events')
      .select('name, end_time')
      .limit(1)
      .maybeSingle(),
    supabase
      .from('teams')
      .select('current_checkpoint_id')
      .eq('id', teamId)
      .maybeSingle(),
    supabase
      .from('team_checkpoint_verifications')
      .select('checkpoint_id, verified_at')
      .eq('team_id', teamId),
    supabase
      .from('challenge_assignments')
      .select('checkpoint_id, challenge_id, status, assigned_at')
      .eq('team_id', teamId),
    supabase
      .from('penalties')
      .select('points_deducted')
      .eq('team_id', teamId),
    supabase
      .from('active_checkpoints')
      .select('id, label, display_order')
      .order('display_order', { ascending: true }),
    supabase
      .from('fragments')
      .select('sequence, content, challenge_id')
      .order('sequence', { ascending: true }),
    supabase
      .from('challenge_attempts')
      .select('points_awarded')
      .eq('team_id', teamId),
    supabase
      .from('team_fragments')
      .select('fragment_key')
      .eq('team_id', teamId),
  ]);

  const currentCheckpointId = teamRow?.current_checkpoint_id || null;
  const currentTargetCheckpoint = (checkpoints || []).find((c: any) => c.id === currentCheckpointId) || null;

  const totalEarnedPoints = (attemptsData || []).reduce((sum: number, a: any) => sum + (a.points_awarded || 0), 0);

  const verifMap: Record<string, string> = {};
  for (const v of verifs || []) {
    verifMap[v.checkpoint_id] = v.verified_at;
  }

  const completedChallengeIds = (assignments || [])
    .filter(a => a.status === 'SOLVED')
    .map(a => a.challenge_id);
  const penaltyPoints = (penaltiesData || []).reduce((acc, p) => acc + p.points_deducted, 0);

  // Active stage resolution:
  // If there's an ongoing challenge (UNLOCKED / IN_PROGRESS), that checkpoint is active.
  // Otherwise, the active stage is the team's current target checkpoint!
  const ongoingAssignment = (assignments || []).find(a => a.status !== 'SOLVED' && a.status !== 'FAILED');
  const activeCp = ongoingAssignment
    ? (checkpoints || []).find(cp => cp.id === ongoingAssignment.checkpoint_id) || null
    : (currentTargetCheckpoint || (checkpoints && checkpoints.length > 0 ? checkpoints[checkpoints.length - 1] : null));

  let timeline: any[] = [];
  if (activeCp) {
    const isCpVerified = !!verifMap[activeCp.id];
    const cpVerifiedAt = verifMap[activeCp.id];

    const asgnRow = (assignments || []).find(a => a.checkpoint_id === activeCp.id && a.status !== 'SKIPPED');
    const isCpUnlocked = !!asgnRow;
    const isCpSolved = asgnRow?.status === 'SOLVED';
    const isCpFailed = asgnRow?.status === 'FAILED';
    const isCpFinished = isCpSolved || isCpFailed;

    timeline = [
      {
        name: '01',
        label: 'CHECKPOINT DISCOVERED',
        description: `Located on campus map: ${activeCp.label}`,
        status: 'COMPLETED',
        timestamp: cpVerifiedAt || asgnRow?.assigned_at || new Date().toISOString(),
        iconName: 'map-pin'
      },
      {
        name: '02',
        label: 'PHYSICAL VERIFICATION',
        description: isCpVerified ? `Verified by event volunteer at ${activeCp.label}.` : `Stationed at ${activeCp.label}. Report to field marshal.`,
        status: isCpVerified ? 'COMPLETED' : 'PENDING',
        timestamp: cpVerifiedAt || null,
        iconName: 'shield'
      },
      {
        name: '03',
        label: 'CHALLENGE UNLOCKED',
        description: isCpUnlocked ? 'Mystery cipher active on terminal.' : (isCpVerified ? 'Awaiting challenge dispatch.' : 'Locked until arrival verified.'),
        status: isCpUnlocked ? 'COMPLETED' : (isCpVerified ? 'PENDING' : 'LOCKED'),
        timestamp: asgnRow?.assigned_at || null,
        iconName: 'unlock'
      },
      {
        name: '04',
        label: isCpFailed ? 'CHALLENGE ATTEMPTS EXHAUSTED' : 'CHALLENGE SOLVED',
        description: isCpSolved ? 'Correct cipher submitted.' : isCpFailed ? `${MAX_ATTEMPTS} attempts exhausted (penalty applied).` : (isCpUnlocked ? 'Decrypt puzzle and submit flag.' : 'Locked until arrival verified.'),
        status: isCpFinished ? 'COMPLETED' : (isCpUnlocked ? 'PENDING' : 'LOCKED'),
        timestamp: isCpFinished ? (asgnRow?.assigned_at || null) : null,
        iconName: 'brain'
      },
      {
        name: '05',
        label: 'FRAGMENT REVEALED',
        description: isCpFinished ? 'Signal key unlocked.' : 'Reveals signal key on solve.',
        status: isCpFinished ? 'COMPLETED' : 'LOCKED',
        timestamp: isCpFinished ? (asgnRow?.assigned_at || null) : null,
        iconName: 'gem'
      },
      {
        name: '06',
        label: 'NEXT CHECKPOINT',
        description: isCpFinished ? 'Rerouted to next anomaly.' : 'Disperses to next waypoint.',
        status: isCpFinished ? 'COMPLETED' : 'LOCKED',
        timestamp: null,
        iconName: 'lock'
      }
    ];
  }

  // Check revealed fragments against team_fragments (keyed by fragment sequence)
  const teamFragmentKeys = new Set((teamFragmentsData || []).map((tf: any) => String(tf.fragment_key)));

  const fragments = Array.from({ length: 6 }).map((_, index) => {
    const sequenceNum = index + 1;
    const frag = (dbFragments || []).find(f => f.sequence === sequenceNum);
    const revealed = teamFragmentKeys.has(String(sequenceNum));

    return {
      sequence: sequenceNum,
      content: revealed ? (frag?.content || '') : '',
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
      fragmentsRevealed: teamFragmentKeys.size,
      penaltyPoints,
      totalPoints: totalEarnedPoints - penaltyPoints,
      points: totalEarnedPoints - penaltyPoints,
      hintsUsed: 0,
      currentStage: Math.min(6, Math.max(challengesCompleted, teamFragmentKeys.size) + 1)
    },
    hasActiveChallenge: !!ongoingAssignment,
    activeChallenge: ongoingAssignment ? {
      id: ongoingAssignment.challenge_id,
      checkpoint_id: ongoingAssignment.checkpoint_id,
      status: ongoingAssignment.status
    } : null,
    timeline,
    fragments,
    currentTargetCheckpoint: currentTargetCheckpoint ? {
      id: currentTargetCheckpoint.id,
      label: currentTargetCheckpoint.label,
      display_order: currentTargetCheckpoint.display_order
    } : null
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