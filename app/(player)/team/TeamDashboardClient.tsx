'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Users, 
  UserPlus, 
  Copy, 
  Check, 
  LogOut, 
  Plus, 
  Crown, 
  User, 
  Sparkles, 
  AlertTriangle,
  MessageSquare,
  Send,
  Mail
} from 'lucide-react';
import { leaveTeamAction } from '@/lib/actions/team';
import { MAX_TEAM_SIZE } from '@/lib/team';
import Link from 'next/link';

interface TeamDashboardClientProps {
  initialData: {
    success: boolean;
    hasTeam: boolean;
    currentUserId?: string;
    isLeader?: boolean;
    team?: any;
    members?: any[];
  };
}

export default function TeamDashboardClient({ initialData }: TeamDashboardClientProps) {
  const router = useRouter();
  const [hasTeam, setHasTeam] = useState(initialData.hasTeam);
  const [team, setTeam] = useState(initialData.team);
  const [members, setMembers] = useState(initialData.members || []);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [showConfirmLeave, setShowConfirmLeave] = useState(false);
  const [origin, setOrigin] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setOrigin(window.location.origin);
    }
  }, []);

  const getInviteLink = () => {
    if (!team) return '';
    const base = origin || (typeof window !== 'undefined' ? window.location.origin : '');
    return `${base}/register-team/join?code=${team.team_code}`;
  };

  const copyCode = () => {
    if (!team) return;
    navigator.clipboard.writeText(team.team_code);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const copyLink = () => {
    navigator.clipboard.writeText(getInviteLink());
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleLeaveTeam = async () => {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const res = await leaveTeamAction();
      if (res.success) {
        setHasTeam(false);
        setTeam(null);
        setMembers([]);
        setShowConfirmLeave(false);
        router.refresh();
      } else {
        setErrorMessage(res.error || 'Failed to update squad in database. Please try again.');
      }
    } catch (err: any) {
      console.error(err);
      setErrorMessage(err.message || 'An unexpected error occurred while communicating with the database.');
    } finally {
      setIsLoading(false);
    }
  };

  const shareWhatsApp = () => {
    if (!team) return;
    const text = `Join my squad "${team.team_name}" for HUNTSCAPE! Enter team code: ${team.team_code} or click here: ${getInviteLink()}`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
  };

  const shareTelegram = () => {
    if (!team) return;
    const text = `Join my squad "${team.team_name}" for HUNTSCAPE! Code: ${team.team_code}`;
    window.open(`https://t.me/share/url?url=${encodeURIComponent(getInviteLink())}&text=${encodeURIComponent(text)}`, '_blank');
  };

  const shareEmail = () => {
    if (!team) return;
    const subject = `Enlist in my HUNTSCAPE Squad: ${team.team_name}`;
    const body = `Join my squad for the HUNTSCAPE Campus Treasure Hunt!\n\nTeam Name: ${team.team_name}\nTeam Code: ${team.team_code}\n\nClick the link to join directly: ${getInviteLink()}`;
    window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, '_blank');
  };

  // Render empty slots for team formation (authoritative cap = MAX_TEAM_SIZE).
  const maxSlots = MAX_TEAM_SIZE;
  const emptySlotsCount = Math.max(0, maxSlots - members.length);
  const emptySlots = Array.from({ length: emptySlotsCount });

  // NO TEAM STATE
  if (!hasTeam) {
    return (
      <div className="glass-panel rounded-2xl p-12 text-center max-w-lg mx-auto my-12 border border-gray-800 space-y-6">
        <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan">
          <Users className="h-8 w-8" />
        </div>
        
        <div className="space-y-2">
          <h2 className="text-xl font-black text-white uppercase tracking-wider">No Squad Integrated</h2>
          <p className="text-xs text-gray-400 leading-relaxed max-w-sm mx-auto">
            You are currently not registered in any team. Create a new team or join an existing crew to start the investigation.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-4 justify-center pt-4">
          <Link
            href="/register-team/create"
            className="btn-cyber-primary px-6 py-3.5 rounded-xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2"
          >
            Create Team
          </Link>
          <Link
            href="/register-team/join"
            className="btn-cyber-solid-magenta px-6 py-3.5 rounded-xl text-xs font-black uppercase tracking-widest flex items-center justify-center gap-2"
          >
            Join Team
          </Link>
        </div>
      </div>
    );
  }

  const isLeader = Boolean(
    initialData.isLeader ||
    (team?.leader_id && initialData.currentUserId && team.leader_id === initialData.currentUserId) ||
    members.some(m => m.id === initialData.currentUserId && m.role_in_team === 'LEADER')
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
      
      {/* LEFT COLUMN: TEAMMATES ROSTER */}
      <div className="lg:col-span-2 space-y-6">
        <div className="glass-panel rounded-2xl p-6 border border-cyan-500/20 shadow-xl shadow-cyan-950/10 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-gray-800/80 pb-4 gap-4">
            <div>
              <span className="text-[10px] text-cyan font-bold uppercase tracking-widest block">Squad Integration</span>
              <h2 className="text-lg font-black text-white uppercase tracking-wide mt-0.5">
                {team?.team_name}
              </h2>
            </div>
            
            {/* Status Badge */}
            <div>
              {team?.status === 'READY' ? (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-green-500/10 border border-green-500/30 px-3 py-1 text-xs font-black uppercase tracking-wider text-green-400">
                  <Sparkles className="h-3.5 w-3.5" /> READY ({members.length} / {MAX_TEAM_SIZE})
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 px-3 py-1 text-xs font-black uppercase tracking-wider text-amber-400">
                  <AlertTriangle className="h-3.5 w-3.5" /> FORMING ({members.length} / {MAX_TEAM_SIZE})
                </span>
              )}
            </div>
          </div>

          {/* Members Roster */}
          <div className="space-y-3">
            <span className="block text-[10px] font-bold uppercase tracking-widest text-gray-500 mb-1">
              Active Crew Members
            </span>

            {members.map((member, index) => (
              <div 
                key={member.id} 
                className="flex items-center justify-between rounded-xl border border-gray-800 bg-gray-950/60 p-4 text-xs hover:border-gray-700 transition-all"
              >
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg bg-gray-900 border border-gray-800 flex items-center justify-center font-mono font-bold text-gray-400">
                    0{index + 1}
                  </div>
                  <div>
                    <span className="font-bold text-white block">{member.name}</span>
                    <span className="text-[10px] text-gray-500 block mt-0.5">ID: {member.registration_number}</span>
                  </div>
                </div>

                {/* Role badge */}
                <div>
                  {member.role_in_team === 'LEADER' ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-cyan-dim text-cyan border border-cyan-glow text-[10px] font-bold">
                      <Crown className="h-3 w-3" /> LEADER
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gray-850 text-gray-400 border border-gray-800 text-[10px] font-medium">
                      <User className="h-3 w-3" /> MEMBER
                    </span>
                  )}
                </div>
              </div>
            ))}

            {/* Empty Slots */}
            {emptySlots.map((_, index) => (
              <div 
                key={`empty-${index}`} 
                className="flex items-center justify-between rounded-xl border border-dashed border-gray-800 bg-transparent p-4 text-xs opacity-50"
              >
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 rounded-lg border border-dashed border-gray-800 flex items-center justify-center text-gray-600 font-mono font-bold">
                    0{members.length + index + 1}
                  </div>
                  <span className="font-semibold text-gray-500">Empty Slot</span>
                </div>
                <span className="text-[10px] text-gray-600 font-medium">Waiting for enlistment...</span>
              </div>
            ))}
          </div>

          {/* Alert check if forming */}
          {team?.status === 'FORMING' && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-300 leading-relaxed flex items-start gap-2.5">
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400 mt-0.5" />
              <div>
                Your squad is currently in the <strong>FORMING ({members.length} / {MAX_TEAM_SIZE})</strong> state.
                A minimum of 2 members is required before physical checkpoint arrivals can be verified by event organizers. 
                Share your Team Code below to enlist teammates.
              </div>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT COLUMN: CODE SHARING & ACTIONS */}
      <div className="space-y-6">
        
        {/* Code Sharing Panel */}
        <div className="glass-panel rounded-2xl p-6 border border-cyan-500/20 shadow-xl shadow-cyan-950/10 space-y-6">
          <div className="space-y-1 border-b border-gray-800/80 pb-3">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">Squad Access Code</h3>
            <p className="text-gray-400 text-[11px]">Enlist your crew using these parameters.</p>
          </div>

          {/* Team Code */}
          <div className="rounded-xl border border-cyan-500/20 bg-slate-950 p-4 text-center space-y-1">
            <span className="text-[9px] text-gray-500 font-bold uppercase tracking-widest">Team Code</span>
            <div className="text-2xl font-black text-cyan tracking-widest font-mono glow-text-cyan">{team?.team_code}</div>
            <button
              onClick={copyCode}
              className="mt-2 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-cyan hover:text-white transition-all cursor-pointer"
            >
              {copiedCode ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copiedCode ? 'Copied' : 'Copy Code'}
            </button>
          </div>

          {/* Invite link input */}
          <div className="space-y-2">
            <label className="block text-[10px] font-bold uppercase tracking-widest text-gray-500">
              Invite Link
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                readOnly
                value={getInviteLink()}
                className="flex-1 rounded-lg border border-gray-800 bg-gray-950 px-3 py-2 text-[10px] font-mono text-gray-400 focus:outline-none"
              />
              <button
                onClick={copyLink}
                className="rounded-lg bg-gray-900 border border-gray-800 hover:border-cyan/30 hover:bg-cyan/10 p-2 text-cyan transition-all cursor-pointer"
                title="Copy Link"
              >
                {copiedLink ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {/* Quick share buttons */}
          <div className="grid grid-cols-3 gap-2 pt-2 border-t border-gray-900">
            <button
              onClick={shareWhatsApp}
              className="flex flex-col items-center gap-1 p-2 rounded-lg bg-green-500/5 hover:bg-green-500/10 border border-green-500/20 text-green-400 text-[9px] font-bold uppercase tracking-wider transition-all cursor-pointer"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              WhatsApp
            </button>

            <button
              onClick={shareTelegram}
              className="flex flex-col items-center gap-1 p-2 rounded-lg bg-blue-500/5 hover:bg-blue-500/10 border border-blue-500/20 text-blue-400 text-[9px] font-bold uppercase tracking-wider transition-all cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
              Telegram
            </button>

            <button
              onClick={shareEmail}
              className="flex flex-col items-center gap-1 p-2 rounded-lg bg-gray-500/5 hover:bg-gray-500/10 border border-gray-500/20 text-gray-300 text-[9px] font-bold uppercase tracking-wider transition-all cursor-pointer"
            >
              <Mail className="h-3.5 w-3.5" />
              Email
            </button>
          </div>
        </div>

        {/* Danger Zone */}
        <div className="glass-panel rounded-2xl p-6 border border-red-500/15 space-y-4">
          <div className="space-y-1">
            <h3 className="text-sm font-bold text-red-400 uppercase tracking-wider">Danger Zone</h3>
            <p className="text-gray-400 text-[11px]">Operations to terminate squad membership.</p>
          </div>

          {errorMessage && (
            <div className="rounded-xl border border-red-500/40 bg-red-500/15 p-3.5 text-xs text-red-300 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
              <span>{errorMessage}</span>
            </div>
          )}

          {showConfirmLeave ? (
            <div className="space-y-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs">
              <p className="font-semibold text-white leading-relaxed">
                {isLeader 
                  ? 'As Team Leader, confirming will completely DISBAND the squad across all database tables, removing all challenge allocations, checkpoints, and crew members. Are you absolutely sure?'
                  : 'Are you sure you want to leave the team?'
                }
              </p>
              <div className="flex gap-2">
                <button
                  onClick={handleLeaveTeam}
                  disabled={isLoading}
                  className="rounded-lg bg-red-600 hover:bg-red-500 px-4 py-2 font-bold text-white transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-1.5"
                >
                  {isLoading ? 'Disbanding from Database...' : 'Yes, Confirm'}
                </button>
                <button
                  onClick={() => { setShowConfirmLeave(false); setErrorMessage(null); }}
                  disabled={isLoading}
                  className="rounded-lg border border-gray-800 bg-gray-900 px-3 py-1.5 font-bold text-gray-300 transition-all cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              onClick={() => { setShowConfirmLeave(true); setErrorMessage(null); }}
              className="w-full flex items-center justify-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 hover:bg-red-600 hover:text-white py-3 text-xs font-bold uppercase tracking-wider text-red-400 transition-all cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              {isLeader ? 'Disband / Leave Team' : 'Leave Team'}
            </button>
          )}
        </div>

      </div>

    </div>
  );
}
