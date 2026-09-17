'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Users, 
  ArrowRight, 
  CheckCircle2, 
  Search, 
  User, 
  ShieldAlert,
  Compass,
  ArrowLeft,
  Sparkles,
  X
} from 'lucide-react';
import { getTeamByCodeAction, joinTeamAction } from '@/lib/actions/team';

interface JoinTeamFormClientProps {
  user: {
    name?: string;
    registration_number?: string | null;
  };
  prefilledCode?: string;
  initialTeamDetails?: any;
  initialError?: string | null;
  currentTeam?: {
    id: string;
    team_name: string;
    team_code: string;
    role_in_team: string;
  } | null;
}

export default function JoinTeamFormClient({ 
  user, 
  prefilledCode = '',
  initialTeamDetails = null,
  initialError = null,
  currentTeam = null
}: JoinTeamFormClientProps) {
  const router = useRouter();
  const [teamCode, setTeamCode] = useState(prefilledCode.toUpperCase());
  const [step, setStep] = useState(initialTeamDetails ? 2 : 1);
  const [error, setError] = useState<string | null>(initialError);
  const [isLoading, setIsLoading] = useState(false);
  
  // State for fetched team details
  const [teamDetails, setTeamDetails] = useState<any>(initialTeamDetails);
  const [joinedSuccess, setJoinedSuccess] = useState(false);

  const handleClose = () => {
    if (typeof window !== 'undefined' && window.history.length > 1 && document.referrer.includes(window.location.host)) {
      router.back();
    } else {
      router.push('/register-team');
    }
  };

  async function verifyCode(codeToVerify: string) {
    if (!codeToVerify || codeToVerify.trim().length === 0) {
      setError('Please enter a team code.');
      return;
    }

    setError(null);
    setIsLoading(true);

    try {
      const res = await getTeamByCodeAction(codeToVerify);
      if (res.success && res.team) {
        setTeamDetails(res.team);
        setStep(2);
      } else {
        setError(res.error || 'Invalid team code. Team not found.');
        setStep(1);
      }
    } catch (err: any) {
      setError('An error occurred during verification: ' + err.message);
    } finally {
      setIsLoading(false);
    }
  }

  const handleVerifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    verifyCode(teamCode);
  };

  const handleJoinSubmit = async () => {
    if (!teamDetails) return;

    setError(null);
    setIsLoading(true);

    try {
      const res = await joinTeamAction(teamDetails.team_code);
      if (res.success) {
        setJoinedSuccess(true);
      } else {
        setError(res.error || 'Failed to join team.');
      }
    } catch (err: any) {
      setError('An error occurred while joining: ' + err.message);
    } finally {
      setIsLoading(false);
    }
  };

  // 1. If user just joined successfully during this session, celebrate!
  if (joinedSuccess) {
    return (
      <div className="space-y-6">
        <div className="glass-panel rounded-3xl p-8 border border-magenta/20 space-y-6 shadow-xl relative overflow-hidden text-center">
          <button
            type="button"
            onClick={() => router.push('/team')}
            aria-label="Close"
            title="Close"
            className="absolute top-6 right-6 p-2 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800/70 border border-transparent hover:border-gray-700 transition-all cursor-pointer z-10"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="absolute top-0 right-0 -mt-8 -mr-8 w-24 h-24 bg-magenta/5 rounded-full blur-xl pointer-events-none" />
          
          <div className="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-magenta-dim border border-magenta-glow text-magenta mb-2">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          
          <div className="space-y-1">
            <h2 className="text-xl font-black text-white uppercase tracking-wider">
              YOU&apos;RE IN
            </h2>
            <p className="text-sm font-extrabold text-cyan uppercase tracking-wider">
              {teamDetails?.team_name || currentTeam?.team_name}
            </p>
            <p className="text-xs text-gray-400">
              Welcome to the hunt. Your profile is linked to the squad.
            </p>
          </div>

          <div className="rounded-2xl border border-gray-800 bg-gray-950/60 p-4 text-xs font-semibold text-gray-300">
            Current squad size: <span className="text-white font-bold">{teamDetails ? teamDetails.member_count + 1 : 2} / {teamDetails?.max_size ?? 5} Members</span>
          </div>

          {/* Team Ready Alert Banner */}
          {((teamDetails && (teamDetails.member_count + 1) >= 2) || currentTeam) && (
            <div className="rounded-xl border border-cyan/30 bg-cyan/10 p-4 text-xs text-cyan text-left flex items-start gap-2.5">
              <Sparkles className="h-5 w-5 shrink-0 text-cyan mt-0.5" />
              <div>
                <strong className="font-bold block text-white">TEAM READY</strong>
                The minimum team size (2 members) has been reached. Your squad is qualified to participate.
              </div>
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              onClick={() => router.push('/team')}
              className="btn-cyber-solid-magenta flex-1 text-center rounded-xl py-3.5 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer"
            >
              Go to Squad Hub
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              onClick={() => router.push('/dashboard')}
              className="btn-cyber-outline rounded-xl py-3.5 px-4 text-xs font-bold uppercase tracking-wider text-gray-400 hover:text-white cursor-pointer"
            >
              Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 2. If user loaded the page ALREADY belonging to a squad (and did NOT just join)
  if (currentTeam && !joinedSuccess) {
    const isOwnTeam = (teamDetails && currentTeam.id === teamDetails.id) || 
      (prefilledCode && currentTeam.team_code.toUpperCase() === prefilledCode.toUpperCase());

    return (
      <div className="space-y-6">
        <div className="glass-panel rounded-3xl p-8 border border-cyan-500/20 space-y-6 shadow-xl relative overflow-hidden text-center">
          <button
            type="button"
            onClick={() => router.push('/team')}
            aria-label="Close"
            title="Close"
            className="absolute top-6 right-6 p-2 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800/70 border border-transparent hover:border-gray-700 transition-all cursor-pointer z-10"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="absolute top-0 right-0 -mt-8 -mr-8 w-24 h-24 bg-cyan-500/10 rounded-full blur-xl pointer-events-none" />

          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-cyan-500/15 border border-cyan-500/30 text-cyan mb-2">
            {isOwnTeam ? <CheckCircle2 className="h-7 w-7" /> : <ShieldAlert className="h-7 w-7 text-amber" />}
          </div>

          <div className="space-y-2">
            <span className={`inline-block px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${
              isOwnTeam 
                ? 'bg-cyan-500/15 text-cyan border border-cyan-500/30' 
                : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
            }`}>
              {isOwnTeam ? 'ACTIVE SQUAD OPERATIVE' : 'SQUAD ENROLLMENT CONFLICT'}
            </span>
            <h2 className="text-xl font-black text-white uppercase tracking-wider">
              {isOwnTeam ? 'You Are Already In This Squad' : 'Already Enrolled In Another Squad'}
            </h2>
            <p className="text-xs text-gray-400 leading-relaxed max-w-sm mx-auto">
              {isOwnTeam 
                ? `You are currently registered as ${currentTeam.role_in_team === 'LEADER' ? 'Squad Leader' : 'Crew Member'} of "${currentTeam.team_name}". You do not need to re-join your own squad.`
                : `You are currently enrolled in squad "${currentTeam.team_name}" (${currentTeam.team_code}). To join a different squad, you must first leave or disband your current team in Team Management.`
              }
            </p>
          </div>

          <div className="rounded-2xl border border-gray-800 bg-gray-950/80 p-4 text-xs space-y-2 text-left">
            <div className="flex justify-between items-center text-gray-400">
              <span>Your Current Squad:</span>
              <span className="font-bold text-white uppercase">{currentTeam.team_name}</span>
            </div>
            <div className="flex justify-between items-center text-gray-400">
              <span>Squad Code:</span>
              <span className="font-mono text-cyan font-bold tracking-widest">{currentTeam.team_code}</span>
            </div>
            <div className="flex justify-between items-center text-gray-400">
              <span>Role:</span>
              <span className="font-bold text-gray-300 uppercase">{currentTeam.role_in_team}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <button
              type="button"
              onClick={() => router.push('/team')}
              className="btn-cyber-primary flex-1 rounded-xl py-3.5 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer"
            >
              Go to Squad Management
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => router.push('/dashboard')}
              className="btn-cyber-outline rounded-xl py-3.5 px-4 text-xs font-bold uppercase tracking-wider text-gray-400 hover:text-white cursor-pointer"
            >
              Dashboard
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {step === 1 ? (
        /* STEP 1: ENTER CODE */
        <form onSubmit={handleVerifySubmit} className="glass-panel rounded-3xl p-8 border border-magenta/15 space-y-6 shadow-xl relative overflow-hidden">
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close join team prompt"
            title="Close"
            className="absolute top-6 right-6 p-2 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800/70 border border-transparent hover:border-gray-700 transition-all cursor-pointer z-10"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="absolute top-0 right-0 -mt-8 -mr-8 w-24 h-24 bg-magenta/5 rounded-full blur-xl pointer-events-none" />
          
          <div className="space-y-1 pr-10">
            <h2 className="text-xl font-black text-white uppercase tracking-wider">
              Join A Team
            </h2>
            <p className="text-gray-400 text-xs">
              Enter the Team Code shared by your team leader.
            </p>
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-400">
              {error}
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className="block text-[10px] font-bold uppercase tracking-widest text-magenta mb-1.5">
                Team Code
              </label>
              <input
                type="text"
                required
                value={teamCode}
                onChange={(e) => setTeamCode(e.target.value.toUpperCase())}
                placeholder="HSC-XXXX"
                className="w-full rounded-xl border border-gray-800 bg-gray-900/90 px-4 py-3 text-sm font-mono text-white placeholder-gray-600 focus:border-magenta focus:outline-none focus:ring-1 focus:ring-magenta transition-all tracking-widest uppercase"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleClose}
              className="btn-cyber-outline w-1/3 rounded-xl py-3.5 text-xs font-bold uppercase tracking-wider text-gray-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="btn-cyber-solid-magenta flex-1 rounded-xl py-3.5 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isLoading ? (
                <span className="animate-pulse">Searching code pool...</span>
              ) : (
                <>
                  Verify code
                  <Search className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </form>
      ) : (
        /* STEP 2: VERIFY SQUAD DETAILS & JOIN */
        <div className="glass-panel rounded-3xl p-8 border border-magenta/15 space-y-6 shadow-xl relative overflow-hidden">
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close join team prompt"
            title="Close"
            className="absolute top-6 right-6 p-2 rounded-xl text-gray-400 hover:text-white hover:bg-gray-800/70 border border-transparent hover:border-gray-700 transition-all cursor-pointer z-10"
          >
            <X className="h-5 w-5" />
          </button>
          <div className="absolute top-0 right-0 -mt-8 -mr-8 w-24 h-24 bg-magenta/5 rounded-full blur-xl pointer-events-none" />

          {/* Header */}
          <div className="flex items-center gap-3 pr-10">
            <button
              type="button"
              onClick={() => { setStep(1); setError(null); }}
              className="p-2 hover:bg-gray-900 rounded-xl text-gray-400 hover:text-white transition-all cursor-pointer"
              title="Back to code entry"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h2 className="text-xl font-black text-white uppercase tracking-wider">
                Confirm Joining
              </h2>
              <p className="text-gray-400 text-xs">
                Confirm your account credentials for this squad.
              </p>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-400">
              {error}
            </div>
          )}

          {/* User Profile (Read-Only) */}
          <div className="space-y-4">
            <div className="space-y-2.5">
              <span className="block text-[10px] font-bold uppercase tracking-widest text-gray-500">
                Your Details (Read-only)
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-xl border border-gray-800/80 bg-gray-950/60 p-3">
                  <span className="text-[10px] text-gray-500 block">Full Name</span>
                  <span className="font-bold text-gray-300 block truncate mt-0.5">{user.name || 'Anonymous User'}</span>
                </div>
                <div className="rounded-xl border border-gray-800/80 bg-gray-950/60 p-3">
                  <span className="text-[10px] text-gray-500 block">Student ID</span>
                  <span className="font-bold text-gray-300 block truncate mt-0.5">{user.registration_number || 'UNASSIGNED'}</span>
                </div>
              </div>
            </div>

            {/* Target Team Details */}
            <div className="border-t border-gray-800/80 pt-4 space-y-3">
              <span className="block text-[10px] font-bold uppercase tracking-widest text-magenta">
                Join Squad Details
              </span>
              
              <div className="rounded-2xl border border-magenta/20 bg-slate-950/80 p-5 space-y-2">
                <div className="text-lg font-black text-white uppercase tracking-wide">
                  {teamDetails?.team_name}
                </div>
                <div className="flex justify-between items-center text-xs text-gray-400 border-t border-gray-900 pt-2">
                  <span>Current Capacity:</span>
                  <span className="font-bold text-white">
                    {teamDetails?.member_count} / {teamDetails?.max_size} Members
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs text-gray-400">
                  <span>Team Code:</span>
                  <span className="font-mono text-magenta font-semibold tracking-wider">
                    {teamDetails?.team_code}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={handleClose}
              className="btn-cyber-outline w-1/3 rounded-xl py-3.5 text-xs font-bold uppercase tracking-wider text-gray-400 hover:text-white cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleJoinSubmit}
              disabled={isLoading || (teamDetails && teamDetails.member_count >= (teamDetails.max_size ?? 5))}
              className="btn-cyber-solid-magenta flex-1 rounded-xl py-3.5 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
            >
              {isLoading ? (
                <span className="animate-pulse">Enrolling user...</span>
              ) : teamDetails && teamDetails.member_count >= (teamDetails.max_size ?? 5) ? (
                'Team is Full'
              ) : (
                <>
                  Join Team
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
