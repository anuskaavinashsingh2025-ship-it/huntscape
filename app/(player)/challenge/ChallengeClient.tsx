'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  Target,
  Lock,
  Compass,
  AlertCircle,
  Send,
  Users,
  Loader,
  XCircle,
  HelpCircle,
  CheckCircle2,
  ChevronRight,
  ArrowLeft,
  Clock,
  ShieldAlert
} from 'lucide-react';
import { submitChallengeAnswerAction, getChallengeDetailsAction } from '@/lib/actions/challenge';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';

interface Challenge {
  id: string;
  title: string;
  description: string;
  image_url: string | null;
  points: number;
}

interface Fragment {
  sequence: number;
  content: string;
}

interface ChallengeAssignment {
  id: string;
  status: string;
  assigned_at: string;
  clockStart: string;
  challenges: Challenge;
  attemptsUsed: number;
  pointsAwarded: number;
  sequence: number | null;
  checkpoint_label: string | null;
  isCurrentTarget: boolean;
  fragment: Fragment | null;
}

interface ChallengeClientProps {
  hasTeam: boolean;
  initialChallenges: ChallengeAssignment[];
  penaltyPoints?: number;
}

const TOTAL_STAGES = 6;
// Max answer attempts per challenge before the checkpoint auto-fails.
// Keep in sync with submitChallengeAnswerAction (MAX_ATTEMPTS) and the DB RPC.
const TOTAL_ATTEMPTS = 5;

type StageKind = 'solved' | 'active' | 'failed' | 'locked';

interface Stage {
  stageNum: number;
  kind: StageKind;
  assignment?: ChallengeAssignment;
}

// Masks internal cipher category titles (e.g., "ASCII #02", "Polybius #05") into neutral "Cipher Transmission" titles
function getDisplayTitle(rawTitle?: string | null, stageNum?: number | null): string {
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

export default function ChallengeClient({ hasTeam, initialChallenges, penaltyPoints = 0 }: ChallengeClientProps) {
  const router = useRouter();

  const [challenges, setChallenges] = useState<ChallengeAssignment[]>(initialChallenges);
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // 'list' = stage overview, 'detail' = the opened ACTIVE stage's question view
  const [view, setView] = useState<'list' | 'detail'>('list');
  const [openedAssignmentId, setOpenedAssignmentId] = useState<string | null>(null);

  // Ticking clock for the live checkpoint timer / score countdown.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  // Decay/floor mirror event_config defaults (1 point every 6 seconds, floor 40)
  // for a LIVE ESTIMATE only — the server RPC is authoritative on the awarded
  // score. Keep in sync with event_config.time_decay_seconds_per_point and
  // event_config.min_question_points.
  const DECAY_SECONDS_PER_POINT = 6, MIN_POINTS = 40;

  // Realtime subscriptions for live updates
  useEffect(() => {
    const supabase = createClient();
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

    if (!supabaseUrl || !hasTeam) return;

    const assignmentsSubscription = supabase
      .channel('player-assignments')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'challenge_assignments' },
        async () => {
          const res = await getChallengeDetailsAction();
          if (res.success) setChallenges(res.challenges || []);
        }
      )
      .subscribe();

    const attemptsSubscription = supabase
      .channel('player-attempts')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'challenge_attempts' },
        async () => {
          const res = await getChallengeDetailsAction();
          if (res.success) setChallenges(res.challenges || []);
        }
      )
      .subscribe();

    return () => {
      assignmentsSubscription.unsubscribe();
      attemptsSubscription.unsubscribe();
    };
  }, [hasTeam]);

  // 1. NO TEAM STATE
  if (!hasTeam) {
    return (
      <div className="glass-panel rounded-2xl p-12 text-center max-w-lg mx-auto my-12 border border-gray-800 space-y-6">
        <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan">
          <Users className="h-8 w-8" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-black text-white uppercase tracking-wider">No Squad Integrated</h2>
          <p className="text-xs text-gray-400 leading-relaxed max-w-sm mx-auto">
            You must belong to a squad to access challenge parameters. Enlist or create your crew first.
          </p>
        </div>
        <div className="pt-2">
          <Link
            href="/team"
            className="btn-cyber-outline inline-flex px-6 py-3 rounded-xl text-xs font-bold uppercase tracking-widest"
          >
            Manage Team
          </Link>
        </div>
      </div>
    );
  }

  // Build the fixed 6-slot stage list from whatever assignments exist so far
  // after — look up by real stage number, so it always matches the admin's checkpoint numbering
const stages: Stage[] = Array.from({ length: TOTAL_STAGES }).map((_, i) => {
  const stageNum = i + 1;
  const asgn = challenges.find(c => c.sequence === stageNum);
  if (!asgn) return { stageNum, kind: 'locked' };

  let kind: StageKind = 'active';
  if (asgn.status === 'SOLVED') kind = 'solved';
  else if (asgn.status === 'FAILED') kind = 'failed';

  return { stageNum, kind, assignment: asgn };
});

  const solvedCount = stages.filter(s => s.kind === 'solved').length;
  const totalEarnedPoints = stages
    .filter(s => s.kind === 'solved')
    .reduce((sum, s) => sum + (s.assignment?.pointsAwarded || 0), 0);
  const netPoints = Math.max(0, totalEarnedPoints - penaltyPoints);

  const openedStage = stages.find(
    s => s.kind === 'active' && s.assignment?.id === openedAssignmentId
  );

  const handleOpenStage = (stage: Stage) => {
    if (stage.kind !== 'active' || !stage.assignment) return;
    setOpenedAssignmentId(stage.assignment.id);
    setView('detail');
    setError(null);
    setSuccessMessage(null);
    setAnswer('');
  };

  const handleBack = () => {
    setView('list');
    setOpenedAssignmentId(null);
    setError(null);
    setSuccessMessage(null);
    setAnswer('');
  };

  const handleSubmit = async (e: React.FormEvent, challengeId: string) => {
    e.preventDefault();
    if (!answer || answer.trim().length === 0) {
      setError('Please enter a decrypted code.');
      return;
    }

    setError(null);
    setSuccessMessage(null);
    setIsPending(true);

    try {
      const res = await submitChallengeAnswerAction(challengeId, answer);
      if (res.success) {
        setSuccessMessage(('message' in res && res.message) ? res.message : 'Challenge solved successfully!');
        setAnswer('');
        router.refresh();
        setTimeout(() => {
          window.location.reload();
        }, 1200);
      } else {
        setError(res.error || 'Incorrect answer — try again.');
        if ((res as any).autoFailed) {
          router.refresh();
          setTimeout(() => {
            window.location.reload();
          }, 2200);
        } else {
          setChallenges(prev =>
            prev.map(asgn =>
              asgn.challenges.id === challengeId
                ? { ...asgn, attemptsUsed: (asgn.attemptsUsed || 0) + 1 }
                : asgn
            )
          );
        }
      }
    } catch (err: any) {
      setError('Verification error: ' + err.message);
    } finally {
      setIsPending(false);
    }
  };

  // ---------- DETAIL VIEW (only reachable via an ACTIVE stage) ----------
  if (view === 'detail' && openedStage && openedStage.assignment) {
    const asgn = openedStage.assignment;
    const ch = asgn.challenges;
    const elapsedMs = Math.max(0, now - new Date(asgn.clockStart).getTime());
    const mm = Math.floor(elapsedMs / 60000);
    const ss = Math.floor((elapsedMs % 60000) / 1000);
    const liveScore = Math.max(MIN_POINTS, ch.points - Math.floor(elapsedMs / 1000 / DECAY_SECONDS_PER_POINT));

    return (
      <div className="max-w-2xl mx-auto my-6 space-y-4">
        <button
          onClick={handleBack}
          className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-gray-400 hover:text-cyan transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Stages
        </button>

        <div className="glass-panel rounded-3xl p-6 md:p-8 border border-cyan-500/10 shadow-[0_0_30px_rgba(0,240,255,0.05)] space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-gray-800 pb-4 gap-3">
            <div className="space-y-1">
              <span className="text-[9px] text-cyan font-mono tracking-widest block uppercase">
                DECRYPTER TERMINAL STAGE #0{openedStage.stageNum}
              </span>
              <h2 className="text-lg font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Target className="h-5 w-5 text-cyan" /> {getDisplayTitle(ch.title, openedStage.stageNum)}
              </h2>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap">
              <span className={`px-2.5 py-0.5 rounded-full border text-[10px] font-black uppercase flex items-center gap-1 font-mono ${
                Math.max(0, TOTAL_ATTEMPTS - (asgn.attemptsUsed || 0)) >= 3
                  ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan'
                  : Math.max(0, TOTAL_ATTEMPTS - (asgn.attemptsUsed || 0)) >= 1
                    ? 'bg-amber-500/15 border-amber-500/40 text-amber-400 animate-pulse'
                    : 'bg-red-500/15 border-red-500/40 text-red-400'
              }`}>
                <ShieldAlert className="h-3.5 w-3.5" />
                {Math.max(0, TOTAL_ATTEMPTS - (asgn.attemptsUsed || 0))} {Math.max(0, TOTAL_ATTEMPTS - (asgn.attemptsUsed || 0)) === 1 ? 'ATTEMPT' : 'ATTEMPTS'} LEFT
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-gray-950 border border-gray-800 text-[10px] font-bold uppercase text-gray-300 flex items-center gap-1 font-mono tabular-nums">
                <Clock className="h-3.5 w-3.5" /> {String(mm).padStart(2, '0')}:{String(ss).padStart(2, '0')}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-[10px] font-black uppercase text-cyan flex items-center gap-1">
                ~{liveScore} PTS
              </span>
            </div>
          </div>

          {ch.image_url && (
            <img
              src={ch.image_url}
              alt="Puzzle"
              className="w-full max-h-80 object-contain rounded-2xl border border-gray-800 bg-white p-2"
            />
          )}

          <div className="space-y-2">
            <span className="block text-[10px] font-bold uppercase tracking-widest text-cyan flex items-center gap-1.5 font-mono">
              <HelpCircle className="h-4.5 w-4.5" /> Anomalous Parameter
            </span>
            <div className="text-xs text-gray-200 leading-relaxed font-mono bg-slate-950 p-5 border border-gray-800 rounded-2xl min-h-[80px] whitespace-pre-wrap break-words">
              {ch.image_url ? 'Decode the picture above.' : ch.description}
            </div>
          </div>

          <div className="space-y-4">
            {error && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-400 flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            {successMessage && (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-400 flex items-start gap-2.5">
                <Compass className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400 animate-spin" />
                <span>{successMessage}</span>
              </div>
            )}

            {/* Warning when 1 attempt remaining */}
            {(asgn.attemptsUsed || 0) === TOTAL_ATTEMPTS - 1 && !successMessage && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-300 flex items-center gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
                <span>
                  <strong>Caution:</strong> {asgn.attemptsUsed} of {TOTAL_ATTEMPTS} attempts used! Only 1 attempt remaining. Another wrong submission will fail this terminal (-50 PTS penalty).
                </span>
              </div>
            )}

            {/* Locked notice when attempts exhausted */}
            {(asgn.attemptsUsed || 0) >= TOTAL_ATTEMPTS && !successMessage && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-400 flex items-center gap-2">
                <XCircle className="h-4 w-4 shrink-0 text-red-400" />
                <span>
                  <strong>Terminal Locked:</strong> Maximum {TOTAL_ATTEMPTS} attempts exhausted. This checkpoint has failed.
                </span>
              </div>
            )}

            {!successMessage && (asgn.attemptsUsed || 0) < TOTAL_ATTEMPTS && (
              <form onSubmit={(e) => handleSubmit(e, ch.id)} className="space-y-1.5">
                <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-400">
                  Enter Decrypted Variable
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    required
                    autoFocus
                    disabled={isPending}
                    value={answer}
                    onChange={(e) => {
                      setAnswer(e.target.value);
                      setError(null);
                    }}
                    placeholder="Decrypt the riddle above and input flag"
                    className="flex-1 rounded-xl border border-gray-800 bg-gray-900 px-4 py-3 text-xs text-white placeholder-gray-650 focus:border-cyan focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isPending}
                    className="btn-cyber-primary px-6 py-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {isPending ? (
                      <>
                        <Loader className="h-3.5 w-3.5 animate-spin" /> Decrypting...
                      </>
                    ) : (
                      <>
                        <Send className="h-3.5 w-3.5" /> Decrypt Signal
                      </>
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }

  // ---------- LIST VIEW (default) ----------
  return (
    <div className="max-w-2xl mx-auto my-6 space-y-4">
      {/* Summary strip */}
      <div className="glass-panel rounded-2xl border border-gray-800 px-5 py-3.5 flex items-center justify-between">
        <span className="text-[10px] font-bold uppercase tracking-widest text-gray-400">
          Stage Progress
        </span>
        <div className="flex items-center gap-3">
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[10px] font-black uppercase text-emerald-400">
            {solvedCount}/{TOTAL_STAGES} Solved
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-cyan-500/10 border border-cyan-500/20 text-[10px] font-black uppercase text-cyan font-mono">
            {netPoints} PTS
          </span>
        </div>
      </div>

      {/* Stage list */}
      <div className="space-y-2.5">
        {stages.map((stage) => {
          if (stage.kind === 'solved' && stage.assignment) {
            const ch = stage.assignment.challenges;
            return (
              <div
                key={stage.stageNum}
                className="glass-panel rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.03] px-5 py-4 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-8 w-8 shrink-0 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[9px] font-mono text-gray-500 uppercase tracking-widest block">
                      Stage #0{stage.stageNum}
                    </span>
                    <h3 className="text-xs font-bold text-white uppercase tracking-wide truncate">
                      {getDisplayTitle(ch.title, stage.stageNum)}
                    </h3>
                  </div>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[9px] font-black uppercase text-emerald-400">
                  Solved · {stage.assignment.pointsAwarded} PTS
                </span>
              </div>
            );
          }

          if (stage.kind === 'active' && stage.assignment) {
            const ch = stage.assignment.challenges;
            return (
              <button
                key={stage.stageNum}
                onClick={() => handleOpenStage(stage)}
                className="w-full text-left glass-panel rounded-2xl border border-cyan-500/30 bg-cyan-500/[0.04] hover:bg-cyan-500/[0.08] px-5 py-4 flex items-center justify-between gap-4 transition-all shadow-[0_0_15px_rgba(0,240,255,0.05)] cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-8 w-8 shrink-0 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan">
                    <Target className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[9px] font-mono text-cyan uppercase tracking-widest block">
                      Stage #0{stage.stageNum} · {stage.assignment.attemptsUsed || 0}/{TOTAL_ATTEMPTS} Attempts
                    </span>
                    <h3 className="text-xs font-bold text-white uppercase tracking-wide truncate">
                      {getDisplayTitle(ch.title, stage.stageNum)}
                    </h3>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="px-2.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-500/30 text-[9px] font-black uppercase text-cyan animate-pulse">
                    Active
                  </span>
                  <ChevronRight className="h-4 w-4 text-cyan" />
                </div>
              </button>
            );
          }

          if (stage.kind === 'failed' && stage.assignment) {
            return (
              <div
                key={stage.stageNum}
                className="glass-panel rounded-2xl border border-red-500/20 bg-red-500/[0.03] px-5 py-4 flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-8 w-8 shrink-0 rounded-lg bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400">
                    <XCircle className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-[9px] font-mono text-gray-500 uppercase tracking-widest block">
                      Stage #0{stage.stageNum} · {stage.assignment.attemptsUsed || 0}/{TOTAL_ATTEMPTS} Attempts Used
                    </span>
                    <h3 className="text-xs font-bold text-white uppercase tracking-wide truncate">
                      Terminal Failed
                    </h3>
                  </div>
                </div>
                <span className="shrink-0 px-2.5 py-1 rounded-full bg-red-500/15 border border-red-500/30 text-[9px] font-black uppercase text-red-400">
                  -50 PTS Penalty
                </span>
              </div>
            );
          }

          // locked (not yet assigned)
          return (
            <div
              key={stage.stageNum}
              className="rounded-2xl border border-gray-800 bg-gray-900/30 px-5 py-4 flex items-center justify-between gap-4 opacity-60"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="h-8 w-8 shrink-0 rounded-lg bg-gray-800/50 border border-gray-700 flex items-center justify-center text-gray-500">
                  <Lock className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[9px] font-mono text-gray-600 uppercase tracking-widest block">
                    Stage #0{stage.stageNum}
                  </span>
                  <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wide">
                    Verify checkpoint to unlock
                  </h3>
                </div>
              </div>
              <span className="shrink-0 px-2.5 py-1 rounded-full bg-gray-800 border border-gray-700 text-[9px] font-black uppercase text-gray-500">
                Locked
              </span>
            </div>
          );
        })}
      </div>

      {/* Only show the map CTA when there's nothing to act on right now */}
      {!stages.some(s => s.kind === 'active') && (
        <div className="pt-1 text-center">
          <Link
            href="/map"
            className="btn-cyber-outline inline-flex px-6 py-3 rounded-xl text-xs font-bold uppercase tracking-widest items-center gap-2"
          >
            <Compass className="h-4 w-4" /> Open Tactical Map
          </Link>
        </div>
      )}
    </div>
  );
}