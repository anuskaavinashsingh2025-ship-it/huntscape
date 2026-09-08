'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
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
  AlertCircle
} from 'lucide-react';
import { verifyTeamCheckpointAction, getTeamCheckpointStatusAction } from '@/lib/actions/checkpoint';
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

interface TeamDetailClientProps {
  teamId: string;
  initialCheckpointStatus: CheckpointStatus[];
}

export default function TeamDetailClient({ teamId, initialCheckpointStatus }: TeamDetailClientProps) {
  const router = useRouter();
  const [checkpointStatus, setCheckpointStatus] = useState<CheckpointStatus[]>(initialCheckpointStatus);
  const [selectedCheckpoint, setSelectedCheckpoint] = useState<string | null>(null);
  const [isApproving, setIsApproving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // Realtime subscriptions for live updates
  useEffect(() => {
    const supabase = createClient();
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

    // Skip realtime in demo mode
    if (!supabaseUrl) return;

    // Subscribe to team_checkpoint_verifications changes
    const verificationsSubscription = supabase
      .channel('team-verifications')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'team_checkpoint_verifications',
          filter: `team_id=eq.${teamId}`
        },
        async () => {
          // Refresh checkpoint status when verification changes
          const res = await getTeamCheckpointStatusAction(teamId);
          if (res.success) {
            setCheckpointStatus(res.checkpointStatus || []);
          }
        }
      )
      .subscribe();

    // Subscribe to challenge_assignments changes
    const assignmentsSubscription = supabase
      .channel('team-assignments')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'challenge_assignments',
          filter: `team_id=eq.${teamId}`
        },
        async () => {
          // Refresh checkpoint status when assignment changes
          const res = await getTeamCheckpointStatusAction(teamId);
          if (res.success) {
            setCheckpointStatus(res.checkpointStatus || []);
          }
        }
      )
      .subscribe();

    // Subscribe to challenge_attempts changes
    const attemptsSubscription = supabase
      .channel('team-attempts')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'challenge_attempts',
          filter: `team_id=eq.${teamId}`
        },
        async () => {
          // Refresh checkpoint status when attempt changes
          const res = await getTeamCheckpointStatusAction(teamId);
          if (res.success) {
            setCheckpointStatus(res.checkpointStatus || []);
          }
        }
      )
      .subscribe();

    return () => {
      verificationsSubscription.unsubscribe();
      assignmentsSubscription.unsubscribe();
      attemptsSubscription.unsubscribe();
    };
  }, [teamId]);

  const handleApprove = async (checkpointId: string) => {
    setError(null);
    setSuccess(null);
    setIsApproving(true);

    try {
      const res = await verifyTeamCheckpointAction(teamId, checkpointId);
      if (res.success) {
        setSuccess('Checkpoint verified and challenge unlocked!');
        setSelectedCheckpoint(null);
        
        // Refresh the data
        router.refresh();
        
        // After a short delay, clear success message
        setTimeout(() => setSuccess(null), 2000);
      } else {
        setError(res.error || 'Failed to verify checkpoint');
      }
    } catch (err: any) {
      setError('Verification error: ' + err.message);
    } finally {
      setIsApproving(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'VERIFIED':
        return (
          <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-1 rounded">
            <Check className="h-3 w-3" /> Verified
          </span>
        );
      case 'LOCKED':
        return (
          <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-gray-500 bg-gray-900 border border-gray-800 px-2 py-1 rounded">
            <Lock className="h-3 w-3" /> Locked
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-gray-500 bg-gray-900 border border-gray-800 px-2 py-1 rounded">
            <Lock className="h-3 w-3" /> Locked
          </span>
        );
    }
  };

  const getChallengeStatusBadge = (status: string) => {
    switch (status) {
      case 'SOLVED':
        return (
          <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-1 rounded">
            <Check className="h-3 w-3" /> Solved
          </span>
        );
      case 'FAILED':
        return (
          <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-red-400 bg-red-500/10 border border-red-500/20 px-2 py-1 rounded">
            <XCircle className="h-3 w-3" /> Failed
          </span>
        );
      case 'UNLOCKED':
      case 'IN_PROGRESS':
        return (
          <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-purple-400 bg-purple-500/10 border border-purple-500/20 px-2 py-1 rounded">
            <Unlock className="h-3 w-3" /> Unlocked
          </span>
        );
      default:
        return (
          <span className="flex items-center gap-1.5 text-[10px] font-bold uppercase text-gray-500 bg-gray-900 border border-gray-800 px-2 py-1 rounded">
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
      {/* Success/Error Messages */}
      {success && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-400 flex items-center gap-2.5">
          <Check className="h-4 w-4 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-400 flex items-center gap-2.5">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Checkpoint Grid */}
      <div className="glass-card-admin rounded-2xl p-6 border border-purple-500/20 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">Checkpoint Progress</h2>
            <p className="text-[10px] text-gray-500">Physical location verification and challenge status</p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {checkpointStatus.map((item) => {
            const isVerified = !!item.verification;
            const challenge = item.challenge;

            return (
              <div
                key={item.checkpoint.id}
                onClick={() => setSelectedCheckpoint(item.checkpoint.id)}
                className={`rounded-xl border p-4 cursor-pointer transition-all ${
                  selectedCheckpoint === item.checkpoint.id
                    ? 'border-purple-500/50 bg-purple-500/5'
                    : 'border-gray-800 bg-gray-950/40 hover:border-purple-500/30'
                }`}
              >
                <div className="space-y-3">
                  {/* Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="h-5 w-5 rounded bg-purple-500/15 border border-purple-500/30 flex items-center justify-center text-[10px] text-purple-300 font-mono font-bold">
                          {item.checkpoint.display_order}
                        </span>
                        <h3 className="text-xs font-bold text-white uppercase">{item.checkpoint.label}</h3>
                      </div>
                      {getStatusBadge(isVerified ? 'VERIFIED' : 'LOCKED')}
                    </div>
                    <ChevronRight className="h-4 w-4 text-gray-600 shrink-0" />
                  </div>

                  {/* Challenge Status */}
                  {challenge && (
                    <div className="pt-2 border-t border-gray-800 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-gray-500">Challenge</span>
                        {getChallengeStatusBadge(challenge.status)}
                      </div>
                      <div className="flex items-center justify-between text-[9px] text-gray-400">
                        <span>Attempts: {challenge.attempts_used}/2</span>
                        <span>Points: +{challenge.points_earned}</span>
                      </div>
                    </div>
                  )}

                  {/* Verification Timestamp */}
                  {item.verification && (
                    <div className="pt-2 border-t border-gray-800 flex items-center gap-1.5 text-[9px] text-gray-500">
                      <Clock className="h-3 w-3" />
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

      {/* Checkpoint Detail Panel */}
      {selectedData && (
        <div className="glass-card-admin rounded-2xl p-6 border border-purple-500/30 space-y-4">
          <div className="flex items-center justify-between border-b border-purple-500/20 pb-3">
            <div className="space-y-1">
              <h3 className="text-sm font-bold text-white uppercase tracking-wider flex items-center gap-2">
                <MapPin className="h-4 w-4 text-purple-400" />
                {selectedData.checkpoint.label}
              </h3>
              <p className="text-[10px] text-gray-500">
                Checkpoint #{selectedData.checkpoint.display_order} • {selectedData.checkpoint.challenge_id ? 'Has Linked Challenge' : 'Passive Checkpoint'}
              </p>
            </div>
            <button
              onClick={() => setSelectedCheckpoint(null)}
              className="text-gray-500 hover:text-gray-300 text-xs uppercase"
            >
              Close
            </button>
          </div>

          {/* Verification Status */}
          <div className="space-y-3">
            <div className="text-[10px] font-bold uppercase text-gray-500">Arrival Status</div>
            {selectedData.verification ? (
              <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 p-4">
                <div className="flex items-center gap-2 text-emerald-400 mb-2">
                  <Check className="h-4 w-4" />
                  <span className="text-xs font-bold uppercase">Verified</span>
                </div>
                <div className="text-[10px] text-gray-400 flex items-center gap-1.5">
                  <Clock className="h-3 w-3" />
                  <span>
                    {new Date(selectedData.verification.verified_at).toLocaleString([], {
                      month: 'short',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </span>
                </div>
              </div>
            ) : (
              <div className="rounded-xl border border-gray-800 bg-gray-950/60 p-4">
                <div className="flex items-center gap-2 text-gray-500 mb-3">
                  <Lock className="h-4 w-4" />
                  <span className="text-xs font-bold uppercase">Not Verified</span>
                </div>
                {selectedData.checkpoint.challenge_id && (
                  <button
                    onClick={() => handleApprove(selectedData.checkpoint.id)}
                    disabled={isApproving}
                    className="w-full rounded-xl bg-purple-600 py-3 text-xs font-bold text-white hover:bg-purple-500 disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer transition-all"
                  >
                    {isApproving ? (
                      <>
                        <Loader className="h-4 w-4 animate-spin" /> Verifying...
                      </>
                    ) : (
                      <>
                        <Shield className="h-4 w-4" /> Approve Arrival & Unlock Challenge
                      </>
                    )}
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Challenge Status */}
          {selectedData.challenge && (
            <div className="space-y-3 pt-3 border-t border-gray-800">
              <div className="text-[10px] font-bold uppercase text-gray-500">Challenge Status</div>
              <div className="rounded-xl border border-gray-800 bg-gray-950/60 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-white font-medium">{selectedData.challenge.title || 'Challenge'}</span>
                  {getChallengeStatusBadge(selectedData.challenge.status)}
                </div>
                <div className="grid grid-cols-2 gap-4 text-[10px]">
                  <div className="space-y-1">
                    <span className="text-gray-500 block">Attempts Used</span>
                    <span className="text-white font-mono">{selectedData.challenge.attempts_used}/2</span>
                  </div>
                  <div className="space-y-1">
                    <span className="text-gray-500 block">Points Earned</span>
                    <span className="text-emerald-400 font-mono">+{selectedData.challenge.points_earned}</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
