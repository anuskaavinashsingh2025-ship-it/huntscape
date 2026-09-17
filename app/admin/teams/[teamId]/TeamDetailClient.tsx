'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { 
  MapPin, 
  Shield, 
  Target, 
  Lock, 
  Unlock, 
  Check, 
  XCircle, 
  Clock, 
  ChevronRight,
  Loader,
  AlertCircle,
  Trophy,
  Key,
  Trash2,
  RefreshCw,
  Crown,
  Users,
  AlertTriangle,
  Sparkles
} from 'lucide-react';
import { verifyTeamCheckpointAction, getTeamCheckpointStatusAction } from '@/lib/actions/checkpoint';
import { adminUpdateTeamStatusAction, adminDisbandTeamAction } from '@/lib/actions/team';
import { MAX_TEAM_SIZE } from '@/lib/team';
import { createClient } from '@/lib/supabase/client';

interface Challenge {
  id: string;
  title?: string;
  points?: number;
  status: string;
  attempts_used: number;
  points_earned: number;
}

interface CheckpointStatus {
  checkpoint: {
    id: string;
    label: string;
    display_order: number;
    challenge_id: string | null;
  };
  verification: {
    verified_at: string;
  } | null;
  challenge: Challenge | null;
}

interface TeamMember {
  id: string;
  user_id: string;
  name: string;
  registration_number: string;
  role_in_team: string;
  joined_at?: string;
}

interface TeamData {
  id: string;
  team_name: string;
  team_code: string;
  status: string;
  leader_id?: string;
  created_at: string;
  current_checkpoint_id?: string | null;
  current_checkpoint?: {
    id: string;
    label: string;
    display_order: number;
  } | null;
  points?: number;
  earned_points?: number;
  docked_points?: number;
  solved_count?: number;
  fragments_count?: number;
  verifications_count?: number;
}

interface TeamDetailClientProps {
  teamId: string;
  initialTeam: TeamData;
  initialMembers: TeamMember[];
  initialCheckpointStatus: CheckpointStatus[];
  penalties?: any[];
}

export default function TeamDetailClient({ 
  teamId, 
  initialTeam, 
  initialMembers, 
  initialCheckpointStatus,
  penalties = []
}: TeamDetailClientProps) {
  const router = useRouter();
  const [team, setTeam] = useState<TeamData>(initialTeam);
  const [members, setMembers] = useState<TeamMember[]>(initialMembers);
  const [checkpointStatus, setCheckpointStatus] = useState<CheckpointStatus[]>(initialCheckpointStatus);
  const [selectedCheckpoint, setSelectedCheckpoint] = useState<string | null>(null);
  
  const [isApproving, setIsApproving] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isDisbanding, setIsDisbanding] = useState(false);
  const [showDisbandModal, setShowDisbandModal] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Realtime subscriptions for live updates
  useEffect(() => {
    const supabase = createClient();
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!supabaseUrl) return;

    const channel = supabase
      .channel(`admin-team-${teamId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'team_checkpoint_verifications', filter: `team_id=eq.${teamId}` },
        async () => {
          const res = await getTeamCheckpointStatusAction(teamId);
          if (res.success) setCheckpointStatus(res.checkpointStatus || []);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'challenge_assignments', filter: `team_id=eq.${teamId}` },
        async () => {
          const res = await getTeamCheckpointStatusAction(teamId);
          if (res.success) setCheckpointStatus(res.checkpointStatus || []);
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'challenge_attempts', filter: `team_id=eq.${teamId}` },
        async () => {
          const res = await getTeamCheckpointStatusAction(teamId);
          if (res.success) setCheckpointStatus(res.checkpointStatus || []);
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [teamId]);

  // Handle Approving Checkpoint Arrival
  const handleApprove = async (checkpointId: string) => {
    setError(null);
    setSuccess(null);
    setIsApproving(true);

    try {
      const res = await verifyTeamCheckpointAction(teamId, checkpointId);
      if (res.success) {
        setSuccess('Arrival verified! Challenge unlocked and dispatched to team.');
        
        // Refresh checkpoint statuses
        const statusRes = await getTeamCheckpointStatusAction(teamId);
        if (statusRes.success) {
          setCheckpointStatus(statusRes.checkpointStatus || []);
        }
        
        router.refresh();
        setTimeout(() => setSuccess(null), 3000);
      } else {
        setError(res.error || 'Failed to verify checkpoint');
      }
    } catch (err: any) {
      setError('Verification error: ' + err.message);
    } finally {
      setIsApproving(false);
    }
  };

  // Toggle Team Status (ACTIVE vs REGISTERED)
  const handleToggleStatus = async () => {
    setIsUpdatingStatus(true);
    setError(null);
    const newStatus = team.status === 'ACTIVE' ? 'REGISTERED' : 'ACTIVE';
    try {
      const res = await adminUpdateTeamStatusAction(teamId, newStatus);
      if (res.success) {
        setTeam(prev => ({ ...prev, status: newStatus }));
        setSuccess(`Team status updated to ${newStatus}`);
        setTimeout(() => setSuccess(null), 2500);
      } else {
        setError(res.error || 'Failed to update team status');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  // Disband Squad
  const handleDisbandTeam = async () => {
    setIsDisbanding(true);
    setError(null);
    try {
      const res = await adminDisbandTeamAction(teamId);
      if (res.success) {
        router.push('/admin/teams');
      } else {
        setError(res.error || 'Failed to disband team');
        setIsDisbanding(false);
        setShowDisbandModal(false);
      }
    } catch (err: any) {
      setError(err.message);
      setIsDisbanding(false);
      setShowDisbandModal(false);
    }
  };

  const getStatusBadge = (isVerified: boolean) => {
    if (isVerified) {
      return (
        <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded">
          <Check className="h-3 w-3" /> Verified
        </span>
      );
    }
    return (
      <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-gray-500 bg-gray-900 border border-gray-800 px-2 py-0.5 rounded">
        <Lock className="h-3 w-3" /> Locked
      </span>
    );
  };

  const getChallengeStatusBadge = (status: string) => {
    switch (status) {
      case 'SOLVED':
        return (
          <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded">
            <Check className="h-3 w-3" /> Solved
          </span>
        );
      case 'FAILED':
        return (
          <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-red-400 bg-red-500/10 border border-red-500/20 px-2 py-0.5 rounded">
            <XCircle className="h-3 w-3" /> Failed
          </span>
        );
      case 'UNLOCKED':
      case 'IN_PROGRESS':
        return (
          <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-purple-400 bg-purple-500/10 border border-purple-500/20 px-2 py-0.5 rounded">
            <Unlock className="h-3 w-3" /> In Progress
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1 text-[10px] font-bold uppercase text-gray-500 bg-gray-900 border border-gray-800 px-2 py-0.5 rounded">
            <Lock className="h-3 w-3" /> Locked
          </span>
        );
    }
  };

  const selectedData = selectedCheckpoint 
    ? checkpointStatus.find(c => c.checkpoint.id === selectedCheckpoint)
    : null;

  return (
    <div className="space-y-6">
      {/* Alert Banners */}
      {success && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-400 flex items-center gap-2.5 animate-in fade-in">
          <Check className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-400 flex items-center gap-2.5 animate-in fade-in">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Squad Command Overview Card */}
      <div className="glass-card-admin rounded-2xl p-6 border border-purple-500/30 space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-gray-800/80">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-2xl sm:text-3xl font-black text-white uppercase tracking-wider">
                {team.team_name}
              </h1>
              <span className="text-xs font-mono font-bold text-purple-400 bg-purple-950/60 px-3 py-1 rounded-lg border border-purple-500/30">
                {team.team_code}
              </span>
              <span className={`text-[10px] font-black uppercase px-2.5 py-1 rounded-lg border flex items-center gap-1.5 ${
                team.status === 'ACTIVE'
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : 'bg-cyan-500/10 text-cyan border-cyan-500/30'
              }`}>
                <span className={`h-1.5 w-1.5 rounded-full ${team.status === 'ACTIVE' ? 'bg-emerald-400 animate-pulse' : 'bg-cyan'}`} />
                {team.status === 'ACTIVE' ? 'READY / ACTIVE' : 'FORMING'}
              </span>
            </div>

            <p className="text-xs text-gray-400 font-mono">
              Squad ID: <span className="text-gray-300">{team.id}</span> &bull; Formed:{' '}
              {new Date(team.created_at).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric'
              })}
            </p>
          </div>

          {/* Quick Admin Action Buttons */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              onClick={handleToggleStatus}
              disabled={isUpdatingStatus}
              className="px-3.5 py-2 rounded-xl text-xs font-bold border border-gray-700 bg-gray-900 text-gray-300 hover:text-white hover:border-purple-500/40 transition-all disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
            >
              {isUpdatingStatus ? (
                <Loader className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5 text-purple-400" />
              )}
              Toggle {team.status === 'ACTIVE' ? 'Forming' : 'Active'}
            </button>

            <button
              onClick={() => setShowDisbandModal(true)}
              className="px-3.5 py-2 rounded-xl text-xs font-bold border border-red-500/30 bg-red-500/10 text-red-400 hover:bg-red-500/20 transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Disband Squad
            </button>
          </div>
        </div>

        {/* Telemetry Metrics Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 font-mono">
          <div className="p-3.5 rounded-xl bg-gray-950/70 border border-gray-800/80">
            <span className="text-[10px] text-gray-500 block uppercase">Net Score</span>
            <span className="text-xl font-black text-emerald-400">{team.points ?? 0}</span>
            <span className="text-[10px] text-gray-500 block mt-0.5">PTS</span>
          </div>

          <div className="p-3.5 rounded-xl bg-gray-950/70 border border-gray-800/80">
            <span className="text-[10px] text-gray-500 block uppercase">Points Earned</span>
            <span className="text-xl font-black text-white">+{team.earned_points ?? 0}</span>
            <span className="text-[10px] text-gray-500 block mt-0.5">FROM SOLVES</span>
          </div>

          <div className="p-3.5 rounded-xl bg-gray-950/70 border border-gray-800/80">
            <span className="text-[10px] text-gray-500 block uppercase">Penalties</span>
            <span className="text-xl font-black text-red-400">-{team.docked_points ?? 0}</span>
            <span className="text-[10px] text-gray-500 block mt-0.5">DEDUCTIONS</span>
          </div>

          <div className="p-3.5 rounded-xl bg-gray-950/70 border border-gray-800/80">
            <span className="text-[10px] text-gray-500 block uppercase">Solved Tasks</span>
            <span className="text-xl font-black text-purple-400">{team.solved_count ?? 0}</span>
            <span className="text-[10px] text-gray-500 block mt-0.5">COMPLETED</span>
          </div>

          <div className="p-3.5 rounded-xl bg-gray-950/70 border border-gray-800/80">
            <span className="text-[10px] text-gray-500 block uppercase">Keys / Frags</span>
            <span className="text-xl font-black text-cyan">{team.fragments_count ?? 0} / 6</span>
            <span className="text-[10px] text-gray-500 block mt-0.5">KEY FRAGMENTS</span>
          </div>

          <div className="p-3.5 rounded-xl bg-gray-950/70 border border-gray-800/80">
            <span className="text-[10px] text-gray-500 block uppercase">Arrivals</span>
            <span className="text-xl font-black text-amber-400">{team.verifications_count ?? 0} / 6</span>
            <span className="text-[10px] text-gray-500 block mt-0.5">VERIFIED</span>
          </div>
        </div>

        {/* Target Checkpoint Routing Status */}
        <div className="p-4 rounded-xl bg-gray-950/80 border border-gray-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-xl bg-purple-500/10 border border-purple-500/20 flex items-center justify-center text-purple-400 shrink-0">
              <MapPin className="h-4 w-4" />
            </div>
            <div>
              <span className="text-[10px] text-gray-500 uppercase font-mono block">Current Active Target Checkpoint</span>
              <span className="text-sm font-bold text-white">
                {team.current_checkpoint 
                  ? `Checkpoint #${team.current_checkpoint.display_order} • ${team.current_checkpoint.label}`
                  : 'Route not seeded yet (Awaiting first checkpoint start)'}
              </span>
            </div>
          </div>
        </div>

        {/* Squad Roster List */}
        <div className="space-y-3">
          <div className="flex items-center justify-between text-xs text-gray-400">
            <span className="font-bold uppercase tracking-wider flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-purple-400" />
              Verified Operatives ({members.length} / {MAX_TEAM_SIZE})
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {members.map((member) => {
              const isLeader = member.role_in_team === 'LEADER' || team.leader_id === member.user_id;

              return (
                <div
                  key={member.id}
                  className={`p-3.5 rounded-xl border flex flex-col justify-between ${
                    isLeader
                      ? 'bg-cyan-950/20 border-cyan-500/30'
                      : 'bg-gray-950/60 border-gray-800'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex items-center gap-1.5">
                        {isLeader && <Crown className="h-3.5 w-3.5 text-cyan shrink-0" />}
                        <span className="text-xs font-bold text-white truncate">{member.name}</span>
                      </div>
                      <span className="text-[10px] font-mono text-gray-400 block truncate">
                        {member.registration_number}
                      </span>
                    </div>

                    <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded font-bold ${
                      isLeader ? 'bg-cyan-500/20 text-cyan' : 'bg-gray-800 text-gray-400'
                    }`}>
                      {member.role_in_team}
                    </span>
                  </div>

                  {member.joined_at && (
                    <div className="mt-3 pt-2 border-t border-gray-800/60 text-[9px] text-gray-500 font-mono">
                      Joined: {new Date(member.joined_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Checkpoint Progress Overview Grid */}
      <div className="glass-card-admin rounded-2xl p-6 border border-purple-500/20 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">Checkpoint & Question Progression</h2>
            <p className="text-[10px] text-gray-500 font-mono">Click any checkpoint to verify arrival or inspect associated problem status</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {checkpointStatus.map((item) => {
            const isVerified = !!item.verification;
            const challenge = item.challenge;
            const isSelected = selectedCheckpoint === item.checkpoint.id;

            return (
              <div
                key={item.checkpoint.id}
                onClick={() => setSelectedCheckpoint(item.checkpoint.id)}
                className={`rounded-xl border p-4 cursor-pointer transition-all ${
                  isSelected
                    ? 'border-purple-500/70 bg-purple-500/10 shadow-lg shadow-purple-500/10 scale-[1.01]'
                    : isVerified
                    ? 'border-emerald-500/30 bg-gray-950/60 hover:border-emerald-500/50'
                    : 'border-gray-800 bg-gray-950/40 hover:border-purple-500/30'
                }`}
              >
                <div className="space-y-3">
                  {/* Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="h-5 w-5 rounded bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-[10px] text-purple-300 font-mono font-bold shrink-0">
                          {item.checkpoint.display_order}
                        </span>
                        <h3 className="text-xs font-bold text-white uppercase truncate">
                          {item.checkpoint.label}
                        </h3>
                      </div>
                      {getStatusBadge(isVerified)}
                    </div>
                    <ChevronRight className={`h-4 w-4 shrink-0 transition-colors ${isSelected ? 'text-purple-400' : 'text-gray-600'}`} />
                  </div>

                  {/* Challenge Status */}
                  {challenge ? (
                    <div className="pt-2 border-t border-gray-800/80 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[10px] text-gray-400 truncate max-w-[120px]">
                          {challenge.title || 'Assigned Question'}
                        </span>
                        {getChallengeStatusBadge(challenge.status)}
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-mono text-gray-400">
                        <span>Attempts: {challenge.attempts_used}/2</span>
                        <span className={challenge.points_earned > 0 ? 'text-emerald-400 font-bold' : ''}>
                          +{challenge.points_earned} PTS
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-2 border-t border-gray-800/80 text-[10px] font-mono text-gray-500 flex items-center justify-between">
                      <span>Dispenser Question:</span>
                      <span>{isVerified ? 'Ready' : 'Pending Arrival'}</span>
                    </div>
                  )}

                  {/* Verification Timestamp */}
                  {item.verification && (
                    <div className="pt-2 border-t border-gray-800/60 flex items-center gap-1.5 text-[9px] text-gray-500 font-mono">
                      <Clock className="h-3 w-3 shrink-0" />
                      <span>
                        {new Date(item.verification.verified_at).toLocaleString([], {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit'
                        })}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Selected Checkpoint Control Panel */}
      {selectedData && (
        <div className="glass-card-admin rounded-2xl p-6 border border-purple-500/40 space-y-4 animate-in fade-in">
          <div className="flex items-center justify-between border-b border-purple-500/20 pb-3">
            <div className="space-y-1">
              <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                <MapPin className="h-4 w-4 text-purple-400" />
                Checkpoint #{selectedData.checkpoint.display_order}: {selectedData.checkpoint.label}
              </h3>
              <p className="text-[10px] text-gray-400 font-mono">
                Physical station verification & question dispatch controls
              </p>
            </div>
            <button
              onClick={() => setSelectedCheckpoint(null)}
              className="text-gray-400 hover:text-white text-xs font-bold uppercase cursor-pointer"
            >
              Close
            </button>
          </div>

          {/* Verification Actions */}
          <div className="space-y-3">
            <div className="text-[10px] font-bold uppercase text-gray-500 font-mono">Station Physical Status</div>
            {selectedData.verification ? (
              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-emerald-400">
                    <Check className="h-4 w-4" />
                    <span className="text-xs font-bold uppercase">Arrival Verified</span>
                  </div>
                  <div className="text-[10px] text-gray-400 flex items-center gap-1.5 font-mono">
                    <Clock className="h-3 w-3" />
                    <span>
                      Recorded:{' '}
                      {new Date(selectedData.verification.verified_at).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit'
                      })}
                    </span>
                  </div>
                </div>

                <span className="text-[11px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-3 py-1.5 rounded-lg shrink-0">
                  On-Site Completed
                </span>
              </div>
            ) : (
              <div className="rounded-xl border border-gray-800 bg-gray-950/70 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-gray-400">
                    <Lock className="h-4 w-4 text-gray-500" />
                    <span className="text-xs font-bold uppercase">Awaiting Physical Arrival</span>
                  </div>
                  <span className="text-[10px] font-mono text-gray-500">Unverified</span>
                </div>

                <p className="text-xs text-gray-400 leading-relaxed">
                  When the squad reaches this checkpoint location on campus, approve their arrival to unlock and dispense their timed challenge question.
                </p>

                <button
                  onClick={() => handleApprove(selectedData.checkpoint.id)}
                  disabled={isApproving}
                  className="w-full rounded-xl bg-purple-600 hover:bg-purple-500 py-3 text-xs font-bold text-white transition-all shadow-md shadow-purple-600/30 disabled:opacity-50 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {isApproving ? (
                    <>
                      <Loader className="h-4 w-4 animate-spin" /> Verifying Arrival & Dispensing Challenge...
                    </>
                  ) : (
                    <>
                      <Shield className="h-4 w-4" /> Approve Arrival & Unlock Challenge Question
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Question Status */}
          {selectedData.challenge && (
            <div className="space-y-3 pt-3 border-t border-gray-800">
              <div className="text-[10px] font-bold uppercase text-gray-500 font-mono">Assigned Challenge</div>
              <div className="rounded-xl border border-gray-800 bg-gray-950/70 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-white font-bold">{selectedData.challenge.title || 'Timed Challenge'}</span>
                  {getChallengeStatusBadge(selectedData.challenge.status)}
                </div>

                <div className="grid grid-cols-2 gap-4 text-xs font-mono">
                  <div className="p-2.5 rounded-lg bg-gray-900 border border-gray-800">
                    <span className="text-[9px] text-gray-500 block uppercase">Attempts Used</span>
                    <span className="text-sm font-bold text-white">{selectedData.challenge.attempts_used} / 2</span>
                  </div>
                  <div className="p-2.5 rounded-lg bg-gray-900 border border-gray-800">
                    <span className="text-[9px] text-gray-500 block uppercase">Points Earned</span>
                    <span className="text-sm font-bold text-emerald-400">+{selectedData.challenge.points_earned} PTS</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Disband Squad Modal Confirmation */}
      {showDisbandModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-red-500/30 bg-gray-950 p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-red-400">
              <div className="h-10 w-10 rounded-xl bg-red-500/10 border border-red-500/20 flex items-center justify-center shrink-0">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-sm font-black uppercase text-white">Disband Squad & Purge Records</h3>
                <p className="text-xs text-gray-400">Confirm irreversible administrative purge</p>
              </div>
            </div>

            <p className="text-xs text-gray-300 leading-relaxed">
              Are you sure you want to permanently disband <span className="font-bold text-white font-mono">{team.team_name}</span>? 
              This will remove all member assignments, attempts, penalties, and database records. Operatives will be released to form or join new squads.
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                onClick={() => setShowDisbandModal(false)}
                disabled={isDisbanding}
                className="px-4 py-2 rounded-xl text-xs font-bold text-gray-400 hover:text-white bg-gray-900 border border-gray-800 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleDisbandTeam}
                disabled={isDisbanding}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-red-600 hover:bg-red-500 shadow-lg shadow-red-600/30 disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
              >
                {isDisbanding ? <Loader className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                Confirm Disband
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
