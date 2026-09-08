import { getTeamDetailsAction } from '@/lib/actions/team';
import { getProgressDetailsAction } from '@/lib/actions/challenge';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { 
  Compass, 
  Users, 
  Target, 
  Key, 
  Award, 
  AlertCircle, 
  Sparkles,
  Map,
  ShieldCheck,
  ChevronRight,
  User
} from 'lucide-react';

export default async function PlayerDashboard() {
  const cookieStore = await cookies();
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  // 1. Fetch team details
  const teamRes = await getTeamDetailsAction();
  const hasTeam = teamRes.success ? (teamRes.hasTeam ?? false) : false;
  const team = teamRes.success ? teamRes.team : null;
  const members = teamRes.success ? (teamRes.members || []) : [];

  // 2. Fetch progress stats
  const progressRes = await getProgressDetailsAction();
  const stats = progressRes.success ? progressRes.stats : null;

  // Determine current game loop objective text
  let currentObjective = "Form a crew to unlock coordinate scanner HUD.";
  let objectiveSub = "Navigate to the Team tab to register or join a squad.";

  if (hasTeam && stats) {
    const verifiedCount = stats.checkpointsVerified;
    const completedCount = stats.challengesCompleted;

    if (completedCount === 6) {
      currentObjective = "DECRYPT COMPLETED: Assemble Signal Keys and Escape!";
      objectiveSub = "Expose all 6 recovered sequence strings on the Progress dashboard to escape the final vault.";
    } else if (verifiedCount > completedCount) {
      currentObjective = "UNLOCKED MISSION: Decrypt Dispatched Challenge Terminals";
      objectiveSub = "A mystery puzzle is active on your dashboard. Open the challenge decrypter tab to submit the flag.";
    } else {
      currentObjective = `INVESTIGATE: Locate Anomaly Milestone #0${verifiedCount + 1}`;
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

          <div className="flex items-center gap-3 bg-gray-950/90 border border-cyan-500/30 rounded-xl px-4 py-3 shrink-0">
            <div className="h-3 w-3 rounded-full bg-cyan animate-pulse" />
            <div>
              <div className="text-[9px] uppercase font-bold text-gray-450">Operation Mode</div>
              <div className="text-xs font-bold text-cyan">
                {hasTeam ? `STAGE ${stats?.currentStage || 1} ACTIVE` : 'REGISTRATION OPEN'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Game Loop Navigation CTAs (Visible to all team players) */}
      {hasTeam && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          
          <Link
            href="/map"
            className="group glass-panel rounded-2xl p-5 border border-cyan-500/15 hover:border-cyan-500/40 hover:shadow-[0_0_20px_rgba(0,240,255,0.1)] transition-all flex justify-between items-center"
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
            className="group glass-panel rounded-2xl p-5 border border-purple-500/15 hover:border-purple-500/40 hover:shadow-[0_0_20px_rgba(122,0,255,0.1)] transition-all flex justify-between items-center"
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
            className="group glass-panel rounded-2xl p-5 border border-emerald-500/15 hover:border-emerald-500/40 hover:shadow-[0_0_20px_rgba(16,185,129,0.1)] transition-all flex justify-between items-center"
          >
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
                <Award className="h-3.5 w-3.5" /> 03 signal board
              </span>
              <span className="text-xs font-bold text-white block">View Progress timeline</span>
            </div>
            <ChevronRight className="h-5 w-5 text-emerald-400 group-hover:translate-x-1 transition-all" />
          </Link>

        </div>
      )}

      {/* Active Objective Banner */}
      <div className="rounded-2xl border border-gray-800 bg-gray-950 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <AlertCircle className="h-5 w-5 text-cyan shrink-0 mt-0.5" />
          <div>
            <h3 className="text-xs font-bold text-gray-500 uppercase tracking-widest">Active Operations Directive</h3>
            <p className="mt-1 text-sm font-bold text-white uppercase tracking-wide leading-relaxed">
              {currentObjective}
            </p>
            <p className="text-xs text-gray-400 mt-0.5">
              {objectiveSub}
            </p>
          </div>
        </div>
      </div>

      {/* Stats and Team Roster Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        
        {/* Metric panels */}
        <div className="space-y-4">
          <div className="text-xs font-bold text-gray-500 uppercase tracking-widest border-b border-gray-900 pb-1.5">
            Operational Statistics
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="glass-panel rounded-xl p-5 border border-gray-850">
              <div className="flex items-center justify-between text-gray-500 mb-2">
                <span className="text-[9px] font-bold uppercase tracking-wider">Teammates</span>
                <Users className="h-4 w-4 text-cyan" />
              </div>
              <div className="text-2xl font-black text-white">{members.length || 0} / 4</div>
              <p className="text-[9px] text-gray-650 mt-1">Squad member slot quota</p>
            </div>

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

            <div className="glass-panel rounded-xl p-5 border border-gray-850">
              <div className="flex items-center justify-between text-gray-500 mb-2">
                <span className="text-[9px] font-bold uppercase tracking-wider">Decrypted Key</span>
                <Key className="h-4 w-4 text-purple-400" />
              </div>
              <div className="text-2xl font-black text-white">
                {stats ? `${stats.fragmentsRevealed} / 6` : '0 / 6'}
              </div>
              <p className="text-[9px] text-gray-650 mt-1">Decrypted final sequence blocks</p>
            </div>

            <div className="glass-panel rounded-xl p-5 border border-gray-850">
              <div className="flex items-center justify-between text-gray-500 mb-2">
                <span className="text-[9px] font-bold uppercase tracking-wider">Points</span>
                <Award className="h-4 w-4 text-amber" />
              </div>
              <div className="text-2xl font-black text-white">
                {stats ? `${stats.challengesCompleted * 100} PTS` : '0 PTS'}
              </div>
              <p className="text-[9px] text-gray-650 mt-1">Accumulated points pool</p>
            </div>
          </div>
        </div>

        {/* Team Roster quick panel */}
        <div className="space-y-4">
          <div className="text-xs font-bold text-gray-500 uppercase tracking-widest border-b border-gray-900 pb-1.5">
            Active Crew Roster
          </div>

          <div className="glass-panel rounded-2xl p-5 border border-gray-800 space-y-3.5">
            {!hasTeam ? (
              <div className="text-center py-8 text-gray-500 space-y-1">
                <Users className="h-6 w-6 mx-auto text-gray-700 mb-2" />
                <p className="text-xs">No active roster integrated.</p>
              </div>
            ) : (
              members.map((member: any) => (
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
              ))
            )}
          </div>
        </div>

      </div>

    </div>
  );
}
