import { getTeamDetailsAction } from '@/lib/actions/team';
import { getProgressDetailsAction } from '@/lib/actions/challenge';
import Link from 'next/link';
import { 
  Users, 
  Target, 
  Key, 
  Award, 
  AlertCircle, 
  Sparkles,
  Map,
  ChevronRight,
  User,
  PlusCircle,
  LogIn
} from 'lucide-react';

export default async function PlayerDashboard() {
  // 1 & 2. Fetch team details and progress stats concurrently
  const [teamRes, progressRes] = await Promise.all([
    getTeamDetailsAction(),
    getProgressDetailsAction(),
  ]);

  const hasTeam = teamRes.success ? (teamRes.hasTeam ?? false) : false;
  const team = teamRes.success ? teamRes.team : null;
  const members = teamRes.success ? (teamRes.members || []) : [];
  const stats = progressRes.success ? progressRes.stats : null;

  const currentTargetCheckpoint = progressRes.success ? (progressRes.currentTargetCheckpoint || null) : null;

  // Determine current game loop objective text
  let currentObjective = "Form a crew to unlock coordinate scanner HUD.";
  let objectiveSub = "Navigate to the Team tab or register a squad below to begin the hunt.";

  if (hasTeam) {
    if (stats) {
      const verifiedCount = stats.checkpointsVerified;
      const completedCount = stats.challengesCompleted;

      if (completedCount === 6) {
        currentObjective = "DECRYPT COMPLETED: Assemble Signal Keys and Escape!";
        objectiveSub = "Expose all 6 recovered sequence strings on the Progress dashboard to escape the final vault.";
      } else if (verifiedCount > completedCount) {
        currentObjective = "UNLOCKED MISSION: Decrypt Dispatched Challenge Terminals";
        objectiveSub = "A mystery puzzle is active on your dashboard. Open the challenge decrypter tab to submit the flag.";
      } else if (currentTargetCheckpoint) {
        currentObjective = `NEXT DESTINATION: Reach ${currentTargetCheckpoint.label}`;
        objectiveSub = `Your assigned location is ${currentTargetCheckpoint.label}. Travel to this waypoint on campus to verify arrival with the station volunteer.`;
      } else {
        currentObjective = `INVESTIGATE: Locate Anomaly Milestone #0${Math.min(6, verifiedCount + 1)}`;
        objectiveSub = "Open the campus map grid, physically travel to the coordinates, and locate the volunteer to verify.";
      }
    } else if (currentTargetCheckpoint) {
      currentObjective = `NEXT DESTINATION: Reach ${currentTargetCheckpoint.label}`;
      objectiveSub = `Your assigned location is ${currentTargetCheckpoint.label}. Travel to this waypoint on campus to verify arrival with the station volunteer.`;
    } else {
      currentObjective = "INVESTIGATE: Locate Anomaly Milestone #01";
      objectiveSub = "Open the campus map grid, physically travel to the coordinates, and locate the volunteer to verify.";
    }
  }

  return (
    <div className="space-y-6">
      
      {/* HUD Welcome Header */}
      <div className="relative overflow-hidden rounded-2xl border border-cyan-500/20 bg-gradient-to-r from-slate-950/80 via-slate-900 to-gray-950 p-6 md:p-8 backdrop-blur-xl shadow-xl">
        <div className="absolute top-0 right-0 -mt-6 -mr-6 w-48 h-48 bg-cyan-500/10 rounded-full blur-2xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/15 px-3.5 py-1.5 text-[10px] font-black uppercase tracking-widest text-cyan">
              <Sparkles className="h-3.5 w-3.5" />
              Authenticated Operations HUD
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-white uppercase tracking-wider">
              Investigation Dashboard
            </h1>
            <p className="text-xs text-gray-400 font-mono">
              {hasTeam ? `SQUAD ACCESS LEVEL: ACTIVE [${team?.team_name}]` : 'SQUAD STATUS: UNINTEGRATED'}
            </p>
          </div>

          {/* Header Action Badges */}
          {hasTeam && team && (
            <div className="flex items-center gap-3">
              <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-4 py-2 text-right">
                <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider block">Invite Code</span>
                <span className="text-sm font-mono font-black text-cyan tracking-widest">{team.team_code}</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {!hasTeam ? (
        /* Unteamed View: Clean Onboarding Hub with Create / Join Squad, NO 0/4 stats or empty crew roster */
        <div className="space-y-6">
          {/* Directive banner for unteamed player */}
          <div className="rounded-2xl border border-cyan-500/20 bg-cyan-950/20 p-6 backdrop-blur-md">
            <div className="flex items-start gap-3.5">
              <AlertCircle className="h-5 w-5 text-cyan shrink-0 mt-0.5" />
              <div className="space-y-1">
                <h3 className="text-xs font-bold text-cyan uppercase tracking-widest">Squad Integration Required</h3>
                <p className="text-sm font-semibold text-white leading-relaxed">
                  You are not currently enrolled in any squad. Create a new squad as leader or enter an invite code to join an existing team.
                </p>
                <p className="text-xs text-gray-400">
                  Squad membership is required to unlock campus map coordinates, verify checkpoints, and decrypt challenge terminals.
                </p>
              </div>
            </div>
          </div>

          {/* Prominent Create / Join Squad Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Link
              href="/register-team/create"
              className="group glass-panel rounded-2xl p-7 border border-cyan-500/25 hover:border-cyan-500/60 hover:shadow-[0_0_30px_rgba(0,240,255,0.18)] transition-all flex flex-col justify-between space-y-5 outline-none focus:outline-none focus:ring-0 select-none relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 -mt-8 -mr-8 w-32 h-32 bg-cyan-500/10 rounded-full blur-xl pointer-events-none group-hover:bg-cyan-500/20 transition-all" />
              
              <div className="space-y-3 relative z-10">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan group-hover:scale-110 transition-transform">
                  <PlusCircle className="h-6 w-6" />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-cyan block mb-1">Squad Formation</span>
                  <h2 className="text-xl font-black text-white uppercase tracking-wider">Create New Squad</h2>
                </div>
                <p className="text-xs text-gray-400 leading-relaxed">
                  Register as squad leader. You will receive a unique 4-character invite code to recruit up to 4 operatives for the campus hunt.
                </p>
              </div>

              <div className="pt-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan group-hover:translate-x-1 transition-all relative z-10">
                <span>Launch Squad Formation</span>
                <ChevronRight className="h-4 w-4" />
              </div>
            </Link>

            <Link
              href="/register-team/join"
              className="group glass-panel rounded-2xl p-7 border border-purple-500/25 hover:border-purple-500/60 hover:shadow-[0_0_30px_rgba(122,0,255,0.18)] transition-all flex flex-col justify-between space-y-5 outline-none focus:outline-none focus:ring-0 select-none relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 -mt-8 -mr-8 w-32 h-32 bg-purple-500/10 rounded-full blur-xl pointer-events-none group-hover:bg-purple-500/20 transition-all" />

              <div className="space-y-3 relative z-10">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-purple-500/15 border border-purple-500/30 text-purple-400 group-hover:scale-110 transition-transform">
                  <LogIn className="h-6 w-6" />
                </div>
                <div>
                  <span className="text-[10px] font-black uppercase tracking-widest text-purple-400 block mb-1">Existing Squad</span>
                  <h2 className="text-xl font-black text-white uppercase tracking-wider">Join with Code</h2>
                </div>
                <p className="text-xs text-gray-400 leading-relaxed">
                  Have an invite code from your team leader? Enter the 4-character code to link up with your crew immediately.
                </p>
              </div>

              <div className="pt-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-purple-400 group-hover:translate-x-1 transition-all relative z-10">
                <span>Connect with Invite Code</span>
                <ChevronRight className="h-4 w-4" />
              </div>
            </Link>
          </div>

          {/* Quick 3-Step Protocol Info */}
          <div className="glass-panel rounded-2xl p-6 border border-gray-800">
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-4">Investigation Workflow Protocol</h4>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="rounded-xl bg-slate-950/60 border border-gray-850 p-4 space-y-1">
                <span className="text-[10px] font-mono text-cyan font-bold block">STEP 01</span>
                <h5 className="text-xs font-bold text-white uppercase">Form Squad</h5>
                <p className="text-[11px] text-gray-400">Assemble 2 to 4 registered campus operatives under a single squad banner.</p>
              </div>
              <div className="rounded-xl bg-slate-950/60 border border-gray-850 p-4 space-y-1">
                <span className="text-[10px] font-mono text-cyan font-bold block">STEP 02</span>
                <h5 className="text-xs font-bold text-white uppercase">Scan Coordinates</h5>
                <p className="text-[11px] text-gray-400">Navigate to physical checkpoints on campus map and verify with field marshals.</p>
              </div>
              <div className="rounded-xl bg-slate-950/60 border border-gray-850 p-4 space-y-1">
                <span className="text-[10px] font-mono text-cyan font-bold block">STEP 03</span>
                <h5 className="text-xs font-bold text-white uppercase">Decrypt & Escape</h5>
                <p className="text-[11px] text-gray-400">Submit puzzle answers, collect all 6 signal keys, and claim the leaderboard.</p>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Teamed View: Full Operations Dashboard */
        <>
          {/* Game Loop Navigation CTAs */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Link
              href="/map"
              className="group glass-panel rounded-2xl p-5 border border-cyan-500/15 hover:border-cyan-500/40 hover:shadow-[0_0_20px_rgba(0,240,255,0.1)] transition-all flex justify-between items-center outline-none focus:outline-none focus:ring-0 select-none"
            >
              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-widest text-cyan flex items-center gap-1.5">
                  <Map className="h-3.5 w-3.5" /> 01 Grid Scanner
                </span>
                <span className="text-xs font-bold text-white block">Go to Campus Map</span>
              </div>
              <ChevronRight className="h-5 w-5 text-cyan group-hover:translate-x-1 transition-all" />
            </Link>

            <Link
              href="/challenge"
              className="group glass-panel rounded-2xl p-5 border border-purple-500/15 hover:border-purple-500/40 hover:shadow-[0_0_20px_rgba(122,0,255,0.1)] transition-all flex justify-between items-center outline-none focus:outline-none focus:ring-0 select-none"
            >
              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-widest text-purple-400 flex items-center gap-1.5">
                  <Target className="h-3.5 w-3.5" /> 02 Decryptor
                </span>
                <span className="text-xs font-bold text-white block">Open Challenges</span>
              </div>
              <ChevronRight className="h-5 w-5 text-purple-400 group-hover:translate-x-1 transition-all" />
            </Link>

            <Link
              href="/progress"
              className="group glass-panel rounded-2xl p-5 border border-emerald-500/15 hover:border-emerald-500/40 hover:shadow-[0_0_20px_rgba(16,185,129,0.1)] transition-all flex justify-between items-center outline-none focus:outline-none focus:ring-0 select-none"
            >
              <div className="space-y-1">
                <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
                  <Award className="h-3.5 w-3.5" /> 03 Signal Board
                </span>
                <span className="text-xs font-bold text-white block">View Progress Timeline</span>
              </div>
              <ChevronRight className="h-5 w-5 text-emerald-400 group-hover:translate-x-1 transition-all" />
            </Link>
          </div>

          {/* Active Objective Banner */}
          <div className={`rounded-2xl border p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-all ${
            currentTargetCheckpoint && (stats?.checkpointsVerified || 0) === (stats?.challengesCompleted || 0) && (stats?.challengesCompleted || 0) < 6
              ? 'border-amber-500/40 bg-gradient-to-r from-amber-500/15 via-slate-950/80 to-slate-950 shadow-xl shadow-amber-950/20'
              : 'border-cyan-500/20 bg-gray-950/70 shadow-xl shadow-cyan-950/10'
          }`}>
            <div className="flex items-start gap-3.5">
              <div className={`h-10 w-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                currentTargetCheckpoint && (stats?.checkpointsVerified || 0) === (stats?.challengesCompleted || 0) && (stats?.challengesCompleted || 0) < 6
                  ? 'bg-amber-500/20 border border-amber-500/40 text-amber-400 animate-pulse'
                  : 'bg-cyan-500/15 border border-cyan-500/30 text-cyan'
              }`}>
                <Target className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest">Active Operations Directive</h3>
                  {currentTargetCheckpoint && (stats?.checkpointsVerified || 0) === (stats?.challengesCompleted || 0) && (stats?.challengesCompleted || 0) < 6 && (
                    <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40">
                      NEXT TARGET: {currentTargetCheckpoint.label}
                    </span>
                  )}
                </div>
                <p className="text-base font-black text-white uppercase tracking-wide leading-relaxed">
                  {currentObjective}
                </p>
                <p className="text-xs text-gray-400">
                  {objectiveSub}
                </p>
              </div>
            </div>

            <Link
              href={
                (stats?.checkpointsVerified || 0) > (stats?.challengesCompleted || 0)
                  ? '/challenge'
                  : '/map'
              }
              className={`shrink-0 px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all self-start sm:self-auto ${
                (stats?.checkpointsVerified || 0) > (stats?.challengesCompleted || 0)
                  ? 'btn-cyber-primary'
                  : 'bg-amber-500 text-slate-950 hover:bg-amber-400 font-black shadow-lg shadow-amber-500/20'
              }`}
            >
              <span>{ (stats?.checkpointsVerified || 0) > (stats?.challengesCompleted || 0) ? 'Open Challenge' : 'View Target on Map' }</span>
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>

          {/* Stats and Team Roster Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Metric panels */}
            <div className="space-y-4">
              <div className="text-xs font-bold text-gray-500 uppercase tracking-widest border-b border-gray-900 pb-1.5 flex justify-between items-center">
                <span>Operational Statistics</span>
                <span className="text-[10px] text-cyan font-mono">STATUS: {team?.status || 'ACTIVE'}</span>
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <Link
                  href="/team"
                  className="glass-panel rounded-xl p-5 border border-gray-850 hover:border-cyan-500/40 transition-all block group"
                >
                  <div className="flex items-center justify-between text-gray-500 mb-2">
                    <span className="text-[9px] font-bold uppercase tracking-wider group-hover:text-cyan transition-colors">Teammates</span>
                    <Users className="h-4 w-4 text-cyan" />
                  </div>
                  <div className="text-2xl font-black text-white">{members.length || 0} / 4</div>
                  <p className="text-[9px] text-gray-650 mt-1">Squad member slot quota</p>
                </Link>

                <div className="glass-panel rounded-xl p-5 border border-gray-850">
                  <div className="flex items-center justify-between text-gray-500 mb-2">
                    <span className="text-[9px] font-bold uppercase tracking-wider">Penalties</span>
                    <AlertCircle className="h-4 w-4 text-red-500" />
                  </div>
                  <div className="text-2xl font-black text-white">
                    {stats ? `${stats.penaltyPoints} PTS` : '0 PTS'}
                  </div>
                  <p className="text-[9px] text-gray-650 mt-1">Deducted from team pool</p>
                </div>

                <Link
                  href="/progress"
                  className="glass-panel rounded-xl p-5 border border-gray-850 hover:border-purple-500/40 transition-all block group"
                >
                  <div className="flex items-center justify-between text-gray-500 mb-2">
                    <span className="text-[9px] font-bold uppercase tracking-wider group-hover:text-purple-400 transition-colors">Decrypted Key</span>
                    <Key className="h-4 w-4 text-purple-400" />
                  </div>
                  <div className="text-2xl font-black text-white">
                    {stats ? `${stats.fragmentsRevealed} / 6` : '0 / 6'}
                  </div>
                  <p className="text-[9px] text-gray-650 mt-1">Decrypted final sequence blocks</p>
                </Link>

                <div className="glass-panel rounded-xl p-5 border border-gray-850">
                  <div className="flex items-center justify-between text-gray-500 mb-2">
                    <span className="text-[9px] font-bold uppercase tracking-wider">Net Points</span>
                    <Award className="h-4 w-4 text-amber" />
                  </div>
                  <div className="text-2xl font-black text-white">
                    {stats ? `${stats.totalPoints ?? (stats.challengesCompleted * 100)} PTS` : '0 PTS'}
                  </div>
                  <p className="text-[9px] text-gray-650 mt-1">Live leaderboard standing pool</p>
                </div>
              </div>
            </div>

            {/* Team Roster quick panel */}
            <div className="space-y-4">
              <div className="text-xs font-bold text-gray-500 uppercase tracking-widest border-b border-gray-900 pb-1.5 flex items-center justify-between">
                <span>Active Crew Roster</span>
                <Link href="/team" className="text-[10px] text-cyan hover:underline font-bold">
                  Manage Squad &rarr;
                </Link>
              </div>

              <div className="glass-panel rounded-2xl p-5 border border-gray-850 space-y-3.5">
                {members.map((member: any) => (
                  <div 
                    key={member.id}
                    className="flex items-center justify-between rounded-xl bg-slate-950/60 border border-gray-900 p-3.5 text-xs"
                  >
                    <div className="flex items-center gap-2.5">
                      <User className="h-4 w-4 text-gray-500" />
                      <div>
                        <span className="font-bold text-white block">{member.name}</span>
                        <span className="text-[9px] text-gray-500 block">ID: {member.registration_number}</span>
                      </div>
                    </div>
                    <span className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase ${
                      member.role_in_team === 'LEADER' 
                        ? 'bg-cyan-500/10 text-cyan border border-cyan-500/20' 
                        : 'bg-gray-900 text-gray-400 border border-gray-800'
                    }`}>
                      {member.role_in_team}
                    </span>
                  </div>
                ))}
              </div>
            </div>

          </div>
        </>
      )}

    </div>
  );
}

