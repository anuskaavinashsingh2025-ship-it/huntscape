'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Users, 
  MapPin, 
  Target, 
  ShieldCheck, 
  Lock, 
  CheckCircle2, 
  Search, 
  ArrowLeft, 
  Sparkles, 
  Loader, 
  AlertCircle,
  HelpCircle,
  Clock,
  ChevronRight,
  ShieldAlert,
  RefreshCw,
  Ban
} from 'lucide-react';
import { verifyTeamCheckpointAction } from '@/lib/actions/checkpoint';
import { rerollQuestionAction, failCheckpointAction } from '@/lib/actions/challenge';

interface TeamSummary {
  id: string;
  team_name: string;
  team_code: string;
  member_count: number;
  solved_count: number;
  verif_count: number;
  current_stage: number;
  current_checkpoint_id: string | null;
}

interface Checkpoint {
  id: string;
  label: string;
  challenge_id?: string | null;
  display_order: number;
}

interface Verification {
  id: string;
  team_id: string;
  checkpoint_id: string;
  verified_by: string;
  verified_at: string;
}

interface Assignment {
  team_id: string;
  challenge_id: string;
  checkpoint_id: string | null;
  status: string;
  assigned_at?: string;
}

interface Challenge {
  id: string;
  title: string;
  description: string;
}

interface Attempt {
  id: string;
  team_id: string;
  challenge_id: string;
}

interface VerifyControlClientProps {
  teams: TeamSummary[];
  checkpoints: Checkpoint[];
  verifications: Verification[];
  assignments: Assignment[];
  challenges: Challenge[];
  attempts: Attempt[];
}

export default function VerifyControlClient({
  teams,
  checkpoints,
  verifications,
  assignments,
  challenges,
  attempts,
}: VerifyControlClientProps) {
  const router = useRouter();
  
  // Navigation states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [selectedCheckpointId, setSelectedCheckpointId] = useState<string | null>(null);

  // Submit action states
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Find currently selected team details
  const selectedTeam = teams.find(t => t.id === selectedTeamId);

  // Filter teams based on search input (name or code)
  const filteredTeams = teams.filter(t => 
    t.team_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    t.team_code.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // 1. CONFIRM PHYSICAL VERIFICATION ACTION
  const handleApprove = async () => {
    if (!selectedTeamId || !selectedCheckpointId) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSubmitting(true);

    try {
      const res = await verifyTeamCheckpointAction(selectedTeamId, selectedCheckpointId);
      if (res.success) {
        setSuccessMsg(`Successfully verified checkpoint arrival. Dispatch link activated.`);
        
        // Refresh page to load database updates
        router.refresh();
        
        // Short timeout to sync local states
        setTimeout(() => {
          window.location.reload();
        }, 1000);
      } else {
        setErrorMsg(res.error || 'Verification failed.');
      }
    } catch (err: any) {
      setErrorMsg('Verification failure: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // Resolve checkpoint status for the selected team. The served question is now
  // random, so we match the live (non-SKIPPED) assignment by CHECKPOINT, not by
  // the checkpoint's old fixed challenge_id.
  const getCheckpointState = (cpId: string) => {
    if (!selectedTeamId) return { status: 'NOT_VERIFIED', label: 'Not Verified', style: 'border-gray-900 bg-slate-950 text-gray-500' };

    const asgn = assignments.find(a => a.team_id === selectedTeamId && a.checkpoint_id === cpId && a.status !== 'SKIPPED');
    if (asgn) {
      if (asgn.status === 'SOLVED' || asgn.status === 'COMPLETED')
        return { status: 'SOLVED', label: 'Puzzle Solved', style: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-400' };
      if (asgn.status === 'FAILED')
        return { status: 'FAILED', label: 'Failed · Fragment Given', style: 'border-red-500/30 bg-red-500/10 text-red-400' };
      return { status: 'CHALLENGE_UNLOCKED', label: 'Question Active', style: 'border-cyan-500/30 bg-cyan-500/10 text-cyan' };
    }

    const isVerified = verifications.some(v => v.team_id === selectedTeamId && v.checkpoint_id === cpId);
    if (isVerified) return { status: 'VERIFIED', label: 'Verified Arrival', style: 'border-emerald-500/20 bg-emerald-500/5 text-emerald-400' };

    if (selectedTeam?.current_checkpoint_id === cpId)
      return { status: 'TARGET', label: 'Current Target', style: 'border-purple-500/40 bg-purple-500/10 text-purple-300' };

    return { status: 'NOT_VERIFIED', label: 'Not Here Yet', style: 'border-gray-800 bg-slate-950 text-gray-600' };
  };

  // Find currently selected checkpoint details. Active challenge = the team's
  // live (non-SKIPPED) assignment at this checkpoint, not the fixed link.
  const selectedCheckpoint = checkpoints.find(c => c.id === selectedCheckpointId);
  const activeAsgn = (selectedTeamId && selectedCheckpointId)
    ? assignments.find(a => a.team_id === selectedTeamId && a.checkpoint_id === selectedCheckpointId && a.status !== 'SKIPPED')
    : null;
  const activeChallengeId = activeAsgn?.challenge_id ?? null;
  const linkedChallenge = activeChallengeId ? challenges.find(ch => ch.id === activeChallengeId) : null;
  const checkpointStatus = selectedCheckpoint ? getCheckpointState(selectedCheckpoint.id) : null;
  const attemptsUsed = activeChallengeId
    ? attempts.filter(att => att.team_id === selectedTeamId && att.challenge_id === activeChallengeId).length
    : 0;
  const rerollsUsed = (selectedTeamId && selectedCheckpointId)
    ? Math.max(0, assignments.filter(a => a.team_id === selectedTeamId && a.checkpoint_id === selectedCheckpointId).length - 1)
    : 0;
  const rerollsLeft = Math.max(0, 2 - rerollsUsed);
  const isTargetCp = !!selectedCheckpointId && selectedTeam?.current_checkpoint_id === selectedCheckpointId;

  const handleReroll = async () => {
    if (!selectedTeamId || !selectedCheckpointId) return;
    setErrorMsg(null); setSuccessMsg(null); setIsSubmitting(true);
    try {
      const res = await rerollQuestionAction(selectedTeamId, selectedCheckpointId);
      if (res.success) {
        setSuccessMsg('New question dispatched to this team.');
        router.refresh();
        setTimeout(() => window.location.reload(), 900);
      } else setErrorMsg(res.error || 'Reroll failed.');
    } catch (err: any) { setErrorMsg('Reroll failed: ' + err.message); }
    finally { setIsSubmitting(false); }
  };

  const handleFail = async () => {
    if (!selectedTeamId || !activeChallengeId) return;
    if (!confirm('Mark this checkpoint FAILED? The team still gets the fragment but takes a points penalty.')) return;
    setErrorMsg(null); setSuccessMsg(null); setIsSubmitting(true);
    try {
      const res = await failCheckpointAction(selectedTeamId, activeChallengeId);
      if (res.success) {
        setSuccessMsg('Marked failed — fragment released, penalty applied.');
        router.refresh();
        setTimeout(() => window.location.reload(), 900);
      } else setErrorMsg(res.error || 'Fail action failed.');
    } catch (err: any) { setErrorMsg('Fail failed: ' + err.message); }
    finally { setIsSubmitting(false); }
  };

  return (
    <div className="space-y-6">
      
      {/* STEP 1: TEAM DIRECTORY VIEW */}
      {!selectedTeamId && (
        <div className="glass-panel rounded-3xl p-6 border border-purple-500/15 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-purple-500/20 pb-4 gap-4">
            <div>
              <h2 className="text-sm font-bold text-white uppercase tracking-wider">Active Teams Registry</h2>
              <p className="text-gray-500 text-[11px]">Select a squad to view their stage timelines and manually confirm location check-ins.</p>
            </div>

            {/* Search Input */}
            <div className="relative max-w-xs w-full">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-gray-500" />
              <input
                type="text"
                placeholder="Search team name or code..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-xl border border-gray-800 bg-gray-900 pl-9 pr-4 py-2 text-xs text-white placeholder-gray-600 focus:border-purple-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredTeams.length === 0 ? (
              <div className="col-span-full text-center py-12 text-gray-500 font-mono text-xs">
                No matching squads found.
              </div>
            ) : (
              filteredTeams.map((team) => (
                <div
                  key={team.id}
                  onClick={() => {
                    setSelectedTeamId(team.id);
                    setSelectedCheckpointId(null);
                  }}
                  className="glass-panel rounded-2xl p-5 border border-gray-800 hover:border-purple-500/40 bg-gray-950/20 transition-all cursor-pointer group flex flex-col justify-between h-40"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold text-purple-400 font-mono tracking-widest uppercase">
                        CODE: {team.team_code}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-gray-900 text-[8px] font-bold text-gray-400 border border-gray-800">
                        {team.member_count} Members
                      </span>
                    </div>
                    <h3 className="text-sm font-black text-white group-hover:text-purple-300 transition-colors uppercase truncate">
                      {team.team_name}
                    </h3>
                  </div>

                  <div className="border-t border-gray-900 pt-3 flex items-center justify-between text-[10px] text-gray-500 font-mono">
                    <div className="space-y-0.5">
                      <span className="block">Stage: {team.current_stage} / 6</span>
                      <span className="block">{team.solved_count} Solved | {team.verif_count} Checked</span>
                    </div>
                    <span className="text-purple-400 group-hover:translate-x-1 transition-all flex items-center gap-0.5">
                      Manage <ChevronRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* STEP 2 & STEP 3: SELECTED TEAM CHECKPOINTS GRID */}
      {selectedTeamId && selectedTeam && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          
          {/* Timeline Grid (2 cols) */}
          <div className="xl:col-span-2 space-y-6">
            <div className="glass-panel rounded-3xl p-6 border border-purple-500/15 space-y-6">
              
              {/* Back breadcrumb */}
              <div className="flex items-center justify-between border-b border-purple-500/20 pb-4">
                <button
                  onClick={() => {
                    setSelectedTeamId(null);
                    setSelectedCheckpointId(null);
                  }}
                  className="flex items-center gap-1.5 text-xs text-gray-400 hover:text-white uppercase font-bold"
                >
                  <ArrowLeft className="h-4 w-4" /> Back to registry
                </button>

                <div className="text-right">
                  <span className="text-[10px] text-purple-400 font-mono font-bold block uppercase">
                    MANAGING SQUAD
                  </span>
                  <h3 className="text-sm font-black text-white uppercase leading-none mt-1">
                    {selectedTeam.team_name} [{selectedTeam.team_code}]
                  </h3>
                </div>
              </div>

              {/* 6 Checkpoints list */}
              <div className="space-y-3">
                {checkpoints.map((cp, idx) => {
                  const state = getCheckpointState(cp.id);
                  const isSelected = selectedCheckpointId === cp.id;

                  return (
                    <div
                      key={cp.id}
                      onClick={() => {
                        setSelectedCheckpointId(cp.id);
                        setErrorMsg(null);
                        setSuccessMsg(null);
                      }}
                      className={`flex flex-col sm:flex-row sm:items-center justify-between rounded-2xl border p-4 gap-4 transition-all cursor-pointer ${
                        isSelected 
                          ? 'border-purple-500 bg-purple-950/10 shadow-[0_0_15px_rgba(147,51,234,0.1)]' 
                          : 'border-gray-800 hover:border-purple-500/20 bg-gray-950/30'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="h-7 w-7 rounded bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-[10px] text-purple-300 font-mono font-bold">
                          {cp.display_order}
                        </div>

                        <div>
                          <span className="text-xs font-bold text-white uppercase block">
                            {cp.label}
                          </span>
                          <span className="text-[9px] text-gray-500 block font-mono">
                            Stage Assignment: {cp.challenge_id ? 'Challenge Linked' : 'Passive coordinates'}
                          </span>
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-3">
                        <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase border ${state.style}`}>
                          {state.label}
                        </span>
                        <ChevronRight className="h-4 w-4 text-gray-600" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: MANUALLY VERIFY MODAL/PANEL (1 col) */}
          <div className="space-y-6">
            
            {/* If a checkpoint is selected, render details */}
            {selectedCheckpointId && selectedCheckpoint && checkpointStatus && (
              <div className="glass-panel rounded-3xl p-6 border border-purple-500/30 space-y-5 shadow-xl shadow-purple-950/10">
                <div className="border-b border-purple-500/20 pb-3 space-y-1">
                  <span className="text-[9px] text-purple-400 font-mono font-bold uppercase tracking-wider block">
                    STAGE #0{selectedCheckpoint.display_order} PARAMETERS
                  </span>
                  <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                    <MapPin className="h-4.5 w-4.5 text-purple-400" /> {selectedCheckpoint.label}
                  </h3>
                </div>

                {errorMsg && (
                  <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-400 flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {successMsg && (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-400 flex items-start gap-2">
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-emerald-400" />
                    <span>{successMsg}</span>
                  </div>
                )}

                {/* Telemetry info */}
                <div className="space-y-3 text-xs leading-normal">
                  
                  {/* Status */}
                  <div className="flex justify-between items-center rounded-xl bg-slate-950 p-3 border border-gray-900">
                    <span className="text-gray-500">Timeline Status</span>
                    <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase border ${checkpointStatus.style}`}>
                      {checkpointStatus.label}
                    </span>
                  </div>

                  {/* Challenge Assignment details */}
                  {linkedChallenge ? (
                    <div className="rounded-xl border border-gray-900 bg-slate-950 p-4 space-y-2.5">
                      <span className="text-[9px] text-purple-400 font-bold uppercase block tracking-widest font-mono">
                        Associated Challenge Puzzle
                      </span>
                      <div>
                        <span className="font-bold text-white block text-xs uppercase">{linkedChallenge.title}</span>
                        <p className="text-[10px] text-gray-500 mt-1 italic leading-normal">
                          "{linkedChallenge.description}"
                        </p>
                      </div>
                      
                      <div className="border-t border-gray-900 pt-2 flex justify-between text-[10px] font-mono text-gray-600">
                        <span>Attempts Logged</span>
                        <span className={`font-bold ${attemptsUsed >= 2 ? 'text-red-400' : 'text-gray-400'}`}>
                          {attemptsUsed} / 2 Used
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-gray-900 bg-slate-950 p-4 text-[10px] text-gray-550 italic">
                      No riddle parameters mapped to this checkpoint stage.
                    </div>
                  )}

                  {/* Metadata */}
                  <div className="rounded-xl border border-gray-900 bg-slate-950 p-4 space-y-1.5 text-[9px] text-gray-500 font-mono">
                    <span className="block">Team Identifier: {selectedTeam.id}</span>
                    <span className="block">Checkpoint Ref: {selectedCheckpoint.id}</span>
                  </div>
                </div>

                {/* Approve arrival & serve a random question — only at the team's current target */}
                {selectedTeam.member_count < 2 ? (
                  <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-300 font-medium text-center leading-relaxed">
                    This squad is in the <strong>FORMING (1 member)</strong> state. A minimum of 2 members is required before physical checkpoint arrivals can be approved.
                  </div>
                ) : (checkpointStatus.status === 'TARGET' || checkpointStatus.status === 'VERIFIED') ? (
                  <button
                    onClick={handleApprove}
                    disabled={isSubmitting}
                    className="w-full rounded-xl bg-purple-600 hover:bg-purple-500 py-3.5 text-xs font-black uppercase tracking-wider text-white shadow-lg shadow-purple-950/20 disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    {isSubmitting ? (
                      <><Loader className="h-4 w-4 animate-spin" /> Authorizing...</>
                    ) : (
                      <><ShieldCheck className="h-4.5 w-4.5" /> Approve Arrival & Serve Question</>
                    )}
                  </button>
                ) : null}

                {/* Team is routed to a different desk */}
                {checkpointStatus.status === 'NOT_VERIFIED' && (
                  <div className="rounded-xl border border-amber-500/20 bg-amber-500/5 p-3.5 text-[10px] text-amber-400 font-medium text-center">
                    This team isn&apos;t routed here right now — they can only be served at their current target checkpoint.
                  </div>
                )}

                {/* Active question: reroll or mark failed */}
                {checkpointStatus.status === 'CHALLENGE_UNLOCKED' && (
                  <div className="space-y-2">
                    <button
                      onClick={handleReroll}
                      disabled={isSubmitting || rerollsLeft === 0}
                      className="w-full rounded-xl border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 py-3 text-xs font-black uppercase tracking-wider text-cyan disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className="h-4 w-4" /> Dispatch New Question ({rerollsLeft} left)
                    </button>
                    <button
                      onClick={handleFail}
                      disabled={isSubmitting}
                      className="w-full rounded-xl border border-red-500/40 bg-red-500/10 hover:bg-red-500/20 py-3 text-xs font-black uppercase tracking-wider text-red-400 disabled:opacity-40 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Ban className="h-4 w-4" /> Mark Failed (reveal fragment, −pts)
                    </button>
                  </div>
                )}

                {(checkpointStatus.status === 'SOLVED' || checkpointStatus.status === 'FAILED') && (
                  <div className={`rounded-xl border p-3.5 text-[10px] font-medium text-center ${checkpointStatus.status === 'SOLVED' ? 'border-emerald-500/10 bg-emerald-500/5 text-emerald-400' : 'border-red-500/10 bg-red-500/5 text-red-400'}`}>
                    {checkpointStatus.status === 'SOLVED' ? 'Solved — fragment secured.' : 'Failed — fragment released with penalty.'}
                  </div>
                )}

              </div>
            )}

            {/* If no checkpoint is selected */}
            {(!selectedCheckpointId) && (
              <div className="glass-panel rounded-3xl p-8 border border-purple-500/10 text-center text-gray-650 space-y-2">
                <Target className="h-8 w-8 mx-auto text-gray-800" />
                <p className="text-xs uppercase font-bold tracking-wider">Select Checkpoint Stage</p>
                <p className="text-[10px]">Select a coordinate milestone on the left grid to view verification telemetry.</p>
              </div>
            )}

          </div>

        </div>
      )}

    </div>
  );
}
