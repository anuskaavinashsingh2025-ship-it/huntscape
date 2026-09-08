'use client';

import { useState, useEffect, useMemo } from 'react';
import {
  Target,
  MapPin,
  Shield,
  Unlock,
  Brain,
  Gem,
  Lock,
  Check,
  Link as LinkIcon,
  Info,
  HelpCircle,
  Clock,
  Star,
  Compass,
  Users,
  ChevronRight
} from 'lucide-react';
import Link from 'next/link';

interface TimelineStep {
  name: string;
  label: string;
  description: string;
  status: 'COMPLETED' | 'PENDING' | 'LOCKED';
  timestamp: string | null;
  iconName: string;
}

interface Fragment {
  sequence: number;
  content: string;
  revealed: boolean;
}

interface Stats {
  checkpointsVerified: number;
  challengesCompleted: number;
  fragmentsRevealed: number;
  penaltyPoints: number;
  hintsUsed: number;
  currentStage: number;
  points?: number; // optional explicit override for displayed points
}

interface ProgressClientProps {
  hasTeam: boolean;
  stats: Stats | null;
  timeline: TimelineStep[];
  fragments: Fragment[];
  eventName: string;
  endTimeISO: string | null;
}

// ─────────────────────────────────────────────────────────────
// DEMO DATA MODE
// While the real backend feed for timeline/fragments/stats is
// still empty, flip this flag off to switch back to live props.
// Nothing else in the component needs to change when you do.
// ─────────────────────────────────────────────────────────────
const DEMO_MODE = true;

const todayAt = (hour: number, minute: number) => {
  const d = new Date();
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

const DEMO_TIMELINE: TimelineStep[] = [
  { name: '01', label: 'Checkpoint Discovered', description: 'Anomaly located on campus map.', status: 'COMPLETED', timestamp: todayAt(10, 24), iconName: 'map-pin' },
  { name: '02', label: 'Physical Verification', description: 'Verified by event volunteer.', status: 'COMPLETED', timestamp: todayAt(10, 31), iconName: 'shield' },
  { name: '03', label: 'Challenge Unlocked', description: 'Challenge is now available.', status: 'COMPLETED', timestamp: todayAt(10, 33), iconName: 'unlock' },
  { name: '04', label: 'Challenge Solved', description: 'Correct answer submitted.', status: 'COMPLETED', timestamp: todayAt(10, 47), iconName: 'brain' },
  { name: '05', label: 'Fragment Revealed', description: 'A piece of the final link is now revealed.', status: 'COMPLETED', timestamp: todayAt(10, 48), iconName: 'gem' },
  { name: '06', label: 'Next Checkpoint', description: 'Locate the next anomaly.', status: 'PENDING', timestamp: null, iconName: 'lock' },
];

const DEMO_FRAGMENTS: Fragment[] = [
  { sequence: 1, content: 'https://', revealed: true },
  { sequence: 2, content: 'www.', revealed: true },
  { sequence: 3, content: 'redacted/', revealed: true },
  { sequence: 4, content: '????', revealed: false },
  { sequence: 5, content: '????', revealed: false },
  { sequence: 6, content: '????', revealed: false },
];

const DEMO_STATS: Stats = {
  checkpointsVerified: 2,
  challengesCompleted: 2,
  fragmentsRevealed: 2,
  penaltyPoints: 0,
  hintsUsed: 1,
  currentStage: 3,
  points: 150,
};

const DEMO_COUNTDOWN_SECONDS = 7 * 3600 + 25 * 60 + 42; // 07:25:42

export default function ProgressClient({
  hasTeam,
  stats,
  timeline,
  fragments,
  eventName,
  endTimeISO
}: ProgressClientProps) {

  // Resolve demo vs live data once, up front — everything below
  // reads from these "display*" values instead of the raw props.
  const displayHasTeam = DEMO_MODE ? true : hasTeam;
  const displayStats = DEMO_MODE ? DEMO_STATS : stats;
  const displayTimeline = DEMO_MODE ? DEMO_TIMELINE : timeline;
  const displayFragments = DEMO_MODE ? DEMO_FRAGMENTS : fragments;

  // Stable demo end-time computed once on mount so the countdown
  // actually ticks down from ~07:25:42 instead of sitting at 0.
  const demoEndTimeISO = useMemo(
    () => new Date(Date.now() + DEMO_COUNTDOWN_SECONDS * 1000).toISOString(),
    []
  );
  const displayEndTimeISO = DEMO_MODE ? demoEndTimeISO : endTimeISO;

  // Real-time countdown clock state
  const [timeLeft, setTimeLeft] = useState('00:00:00');
  const [isMounted, setIsMounted] = useState(false);

  useEffect(() => {
    setIsMounted(true);

    if (!displayEndTimeISO) return;

    const tick = () => {
      const difference = +new Date(displayEndTimeISO) - +new Date();
      if (difference <= 0) {
        setTimeLeft('00:00:00');
        return;
      }
      const hours = Math.floor(difference / (1000 * 60 * 60));
      const minutes = Math.floor((difference / 1000 / 60) % 60);
      const seconds = Math.floor((difference / 1000) % 60);
      const pad = (num: number) => String(num).padStart(2, '0');
      setTimeLeft(`${pad(hours)}:${pad(minutes)}:${pad(seconds)}`);
    };

    tick();
    const timer = setInterval(tick, 1000);
    return () => clearInterval(timer);
  }, [displayEndTimeISO]);

  // Determine current active objective text
  let currentObjective = "Locate and investigate the next anomaly on the map.";
  let objectiveSub = "Study the map carefully and look for what doesn't belong.";

  if (displayHasTeam && displayStats) {
    const verifiedCount = displayStats.checkpointsVerified;
    const completedCount = displayStats.challengesCompleted;

    if (completedCount === 6) {
      currentObjective = "DECRYPT COMPLETED: Reconstruct the Final Link Decryption Vault.";
      objectiveSub = "Expose all 6 decrypted fragments to find the final escape destination coordinates.";
    } else if (verifiedCount > completedCount) {
      currentObjective = "UNLOCKED SIGNAL: Solve the current active challenge terminal.";
      objectiveSub = "Input the correct code on your terminal to decrypt the reward fragment.";
    } else {
      currentObjective = "Locate and investigate the next anomaly on the map.";
      objectiveSub = "Study the map carefully and look for what doesn't belong.";
    }
  }

  // 1. NO TEAM STATE
  if (!displayHasTeam || !displayStats) {
    return (
      <div className="glass-panel rounded-2xl p-12 text-center max-w-lg mx-auto my-12 border border-gray-800 space-y-6">
        <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-cyan-500/10 border border-cyan-500/20 text-cyan">
          <Users className="h-8 w-8" />
        </div>
        <div className="space-y-2">
          <h2 className="text-xl font-black text-white uppercase tracking-wider">No Squad Integrated</h2>
          <p className="text-xs text-gray-400 leading-relaxed max-w-sm mx-auto">
            You must belong to a squad to track quest progress. Enlist or create your crew first.
          </p>
        </div>
        <div className="pt-2">
          <Link
            href="/team"
            className="rounded-xl border border-cyan bg-cyan/10 hover:bg-cyan hover:text-slate-950 px-6 py-3 text-xs font-bold uppercase tracking-widest text-cyan transition-all"
          >
            Manage Team
          </Link>
        </div>
      </div>
    );
  }

  // Map icon names to Lucide icon components
  const renderTimelineIcon = (name: string, isCompleted: boolean) => {
    const iconClass = `h-4.5 w-4.5 ${isCompleted ? 'text-cyan' : 'text-gray-650'}`;
    switch (name) {
      case 'map-pin':
        return <MapPin className={iconClass} />;
      case 'shield':
        return <Shield className={iconClass} />;
      case 'unlock':
        return <Unlock className={iconClass} />;
      case 'brain':
        return <Brain className={iconClass} />;
      case 'gem':
        return <Gem className={iconClass} />;
      default:
        return <Lock className={iconClass} />;
    }
  };

  return (
    <div className="space-y-6">

      {/* 1. PAGE HEADER */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-gray-900 pb-5">

        {/* Left Side: Header */}
        <div className="flex items-start gap-4">
          <div className="h-10 w-10 shrink-0 rounded-xl border border-cyan-500/30 bg-cyan-500/5 flex items-center justify-center text-cyan shadow-[0_0_12px_rgba(0,240,255,0.2)]">
            <Target className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white uppercase tracking-widest leading-none">
              HUNT PROGRESS
            </h1>
            <p className="text-xs text-gray-500 mt-1.5 font-medium">
              Track your squad's journey and piece together the final truth.
            </p>
          </div>
        </div>

        {/* Right Side: Event badge and owl emblem */}
        <div className="flex items-center gap-4 self-end md:self-center">
          <div className="text-right">
            <span className="inline-flex rounded-md bg-gray-950 px-3 py-1 text-[9px] font-black uppercase text-gray-300 border border-gray-800 tracking-wider">
              {eventName}
            </span>
            <div className="flex items-center gap-1.5 justify-end mt-1 text-[9px] font-black uppercase tracking-wider text-magenta font-mono">
              <span className="h-1.5 w-1.5 rounded-full bg-magenta animate-ping" />
              <span>Live Event</span>
            </div>
          </div>

          {/* Stylized cosmetic circular emblem (Cyber Owl logo placeholder) */}
          <div className="h-12 w-12 rounded-full border border-cyan-500/25 bg-[#080c18] flex items-center justify-center relative overflow-hidden shadow-inner shrink-0">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-cyan-500/10 via-transparent to-transparent" />
            <svg viewBox="0 0 24 24" className="h-7 w-7 text-cyan/70" fill="none" stroke="currentColor" strokeWidth="1.5">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9.004 9.004 0 0 0 8.716-6.747M12 21a9.004 9.004 0 0 1-8.716-6.747M12 21c2.485 0 4.5-4.03 4.5-9S14.485 3 12 3m0 18c-2.485 0-4.5-4.03-4.5-9s2.015-9 4.5-9zM12 3a9.004 9.004 0 0 1 8.716 6.747M12 3a9.004 9.004 0 0 0-8.716 6.747m17.432 0c0-1.39-.749-2.607-1.873-3.275a9.022 9.022 0 0 1 0 6.55c1.124-.668 1.873-1.885 1.873-3.275Zm-17.432 0c0-1.39.749-2.607 1.873-3.275a9.022 9.022 0 0 0 0 6.55c-1.124-.668-1.873-1.885-1.873-3.275Z" />
            </svg>
          </div>
        </div>
      </div>

      {/* 2. TWO COLUMN GRID (60/40 Split) */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">

        {/* LEFT COLUMN: HUNT TIMELINE (3 cols) */}
        <div className="xl:col-span-3">
          <div className="glass-panel rounded-3xl p-6 border border-cyan-500/10 space-y-6 h-full relative">
            <div>
              <h2 className="text-xs font-bold text-white uppercase tracking-widest">
                Hunt Timeline
              </h2>
              <p className="text-[10px] text-gray-500 font-mono mt-0.5">
                Your journey through the hunt.
              </p>
            </div>

            {/* Vertical timeline stepper */}
            <div className="relative pl-12 space-y-5">

              {/* Connected Line showing stage transition color */}
              <div className="absolute left-[20px] top-6 bottom-6 w-[2px] bg-gradient-to-b from-cyan-500 via-cyan-400 to-magenta" />

              {displayTimeline.map((step, idx) => {
                const isCompleted = step.status === 'COMPLETED';
                const isPending = step.status === 'PENDING';

                return (
                  <div key={idx} className="relative flex items-center justify-between gap-4">

                    {/* Circle Step Number Indicator */}
                    <div className={`absolute -left-[54px] h-8 w-8 rounded-full border flex items-center justify-center text-[10px] font-mono font-black z-10 transition-all ${isCompleted
                        ? 'border-cyan bg-slate-950 text-cyan shadow-[0_0_8px_rgba(0,240,255,0.2)]'
                        : isPending
                          ? 'border-magenta bg-slate-950 text-magenta animate-pulse'
                          : 'border-gray-800 bg-gray-950 text-gray-650'
                      }`}>
                      {step.name}
                    </div>

                    {/* Step Content Card */}
                    <div className={`flex-1 flex items-center justify-between gap-4 rounded-2xl border bg-gray-950/40 p-4 transition-all ${isCompleted
                        ? 'border-cyan-500/15 hover:border-cyan-500/25'
                        : isPending
                          ? 'border-magenta-500/25'
                          : 'border-gray-900 opacity-60'
                      }`}>
                      <div className="flex items-center gap-3.5">

                        {/* Status Icon */}
                        <div className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 border ${isCompleted
                            ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan'
                            : isPending
                              ? 'bg-magenta-500/10 border-magenta-500/20 text-magenta'
                              : 'bg-gray-900 border-gray-800 text-gray-650'
                          }`}>
                          {renderTimelineIcon(step.iconName, isCompleted)}
                        </div>

                        {/* Labels */}
                        <div className="space-y-0.5">
                          <span className={`text-[10px] font-bold uppercase tracking-wider block ${isCompleted ? 'text-white' : isPending ? 'text-magenta' : 'text-gray-500'
                            }`}>
                            {step.label}
                          </span>
                          <span className="text-[9px] text-gray-500 block leading-tight">
                            {step.description}
                          </span>
                        </div>
                      </div>

                      {/* Timestamp/Badge */}
                      <div className="shrink-0 font-mono text-[9px] font-bold">
                        {isCompleted && step.timestamp ? (
                          <div className="flex items-center gap-2">
                            <span className="text-gray-400">
                              {isMounted ? new Date(step.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--'}
                            </span>
                            <div className="h-4.5 w-4.5 rounded-full bg-cyan-500/15 border border-cyan flex items-center justify-center text-cyan">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </div>
                          </div>
                        ) : isPending ? (
                          <span className="text-magenta tracking-wider uppercase animate-pulse">PENDING</span>
                        ) : (
                          <span className="text-gray-650 tracking-wider uppercase">LOCKED</span>
                        )}
                      </div>
                    </div>

                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: STACKED CARDS (2 cols) */}
        <div className="xl:col-span-2 space-y-6">

          {/* CARD 1: FINAL LINK REVEAL */}
          <div className="glass-panel rounded-3xl p-6 border border-cyan-500/10 space-y-5">
            <div>
              <h2 className="text-xs font-bold text-white uppercase tracking-widest">
                Final Link Reveal
              </h2>
              <p className="text-[10px] text-gray-500 font-mono mt-0.5">
                Collect all fragments to reveal the final link.
              </p>
            </div>

            {/* Fixed-column grid so the icon + 6 slots always sit on ONE row and shrink together instead of wrapping */}
            <div
              className="grid gap-2 items-start"
              style={{ gridTemplateColumns: `40px repeat(${displayFragments.length}, minmax(0, 1fr))` }}
            >
              {/* 1. Distinct Link Icon Box */}
              <div className="h-10 w-10 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan shadow-[0_0_10px_rgba(0,240,255,0.15)] shrink-0">
                <LinkIcon className="h-4 w-4" />
              </div>

              {/* 2. Decrypted Slots */}
              {displayFragments.map((frag, idx) => (
                <div key={idx} className="flex flex-col items-center gap-1.5 min-w-0">
                  <div className={`w-full h-10 rounded-xl border flex items-center justify-center text-[10px] font-mono font-bold tracking-wider text-center px-1 truncate transition-all ${frag.revealed
                      ? 'border-cyan-500/30 bg-cyan-500/5 text-cyan'
                      : 'border-gray-900 bg-gray-950/80 text-gray-650'
                    }`}>
                    {frag.content}
                  </div>

                  {/* Indicator Icon Underneath */}
                  <div className="flex items-center justify-center">
                    {frag.revealed ? (
                      <div className="h-4 w-4 rounded-full bg-cyan-500/15 border border-cyan flex items-center justify-center text-cyan shadow-[0_0_6px_rgba(0,240,255,0.2)]">
                        <Check className="h-2.5 w-2.5 stroke-[3]" />
                      </div>
                    ) : (
                      <div className="h-4 w-4 rounded-full bg-gray-900 border border-gray-800 flex items-center justify-center text-gray-650">
                        <Lock className="h-2 w-2" />
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>

            {/* Sub Info Box */}
            <div className="rounded-xl border border-gray-900 bg-[#070c18]/50 p-4 text-[10px] text-gray-400 flex items-start gap-2.5">
              <Info className="h-4.5 w-4.5 text-cyan shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                Complete all challenges to reveal each part of the link. The full link will lead you to the final destination.
              </p>
            </div>
          </div>

          {/* CARD 2: TEAM STATISTICS */}
          <div className="glass-panel rounded-3xl p-6 border border-cyan-500/10 space-y-4">
            <div>
              <h2 className="text-xs font-bold text-white uppercase tracking-widest">
                Team Statistics
              </h2>
              <p className="text-[10px] text-gray-500 font-mono mt-0.5">
                Your squad's performance so far.
              </p>
            </div>

            {/* 3x2 Grid of Stat Tiles */}
            <div className="grid grid-cols-3 gap-3">

              {/* Tile 1: Checkpoints Verified (Cyan) */}
              <div className="rounded-2xl border border-cyan-500/10 bg-slate-950/70 p-3.5 space-y-2 hover:border-cyan-500/20 transition-all flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[8px] font-bold uppercase tracking-wider text-gray-500">Checkpoints</span>
                  <MapPin className="h-3.5 w-3.5 text-cyan" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-sm font-black text-white">{displayStats.checkpointsVerified} / 6</div>
                  <span className="text-[7px] text-gray-600 font-semibold uppercase block">Verified</span>
                </div>
              </div>

              {/* Tile 2: Challenges Solved (Purple/Magenta) */}
              <div className="rounded-2xl border border-purple-500/10 bg-slate-950/70 p-3.5 space-y-2 hover:border-purple-500/20 transition-all flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[8px] font-bold uppercase tracking-wider text-gray-500">Challenges</span>
                  <Brain className="h-3.5 w-3.5 text-purple-400" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-sm font-black text-white">{displayStats.challengesCompleted} / 6</div>
                  <span className="text-[7px] text-gray-600 font-semibold uppercase block">Solved</span>
                </div>
              </div>

              {/* Tile 3: Hints Used (Purple/Magenta) */}
              <div className="rounded-2xl border border-purple-500/10 bg-slate-950/70 p-3.5 space-y-2 hover:border-purple-500/20 transition-all flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[8px] font-bold uppercase tracking-wider text-gray-500">Hints</span>
                  <HelpCircle className="h-3.5 w-3.5 text-purple-400" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-sm font-black text-white">{displayStats.hintsUsed}</div>
                  <span className="text-[7px] text-gray-600 font-semibold uppercase block">Used</span>
                </div>
              </div>

              {/* Tile 4: Time Remaining (Cyan) */}
              <div className="rounded-2xl border border-cyan-500/10 bg-slate-950/70 p-3.5 space-y-2 hover:border-cyan-500/20 transition-all flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[8px] font-bold uppercase tracking-wider text-gray-500">Time Left</span>
                  <Clock className="h-3.5 w-3.5 text-cyan" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-black text-cyan font-mono tracking-wider">{timeLeft}</div>
                  <span className="text-[7px] text-gray-650 font-semibold uppercase block truncate">Until event ends</span>
                </div>
              </div>

              {/* Tile 5: Points Earned (Magenta) */}
              <div className="rounded-2xl border border-magenta/10 bg-slate-950/70 p-3.5 space-y-2 hover:border-magenta/25 transition-all flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[8px] font-bold uppercase tracking-wider text-gray-500">Points</span>
                  <Star className="h-3.5 w-3.5 text-magenta" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-sm font-black text-white">{displayStats.points ?? displayStats.challengesCompleted * 100}</div>
                  <span className="text-[7px] text-magenta font-black uppercase block tracking-wider">Keep it up!</span>
                </div>
              </div>

              {/* Tile 6: Current Stage (Magenta) */}
              <div className="rounded-2xl border border-magenta/10 bg-slate-950/70 p-3.5 space-y-2 hover:border-magenta/25 transition-all flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[8px] font-bold uppercase tracking-wider text-gray-500">Current</span>
                  <Target className="h-3.5 w-3.5 text-magenta" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-sm font-black text-white">{displayStats.currentStage} / 6</div>
                  <span className="text-[7px] text-gray-600 font-semibold uppercase block truncate">In progress</span>
                </div>
              </div>

            </div>
          </div>

        </div>

      </div>

      {/* 3. BOTTOM BAR: CURRENT OBJECTIVE */}
      <div className="glass-panel rounded-2xl border border-gray-900 bg-gray-950/95 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">

        {/* Objective content */}
        <div className="flex items-start gap-3">
          <div className="h-9 w-9 rounded-xl bg-magenta-500/10 border border-magenta-500/20 text-magenta flex items-center justify-center shrink-0">
            <Target className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-[9px] font-bold uppercase tracking-widest text-magenta leading-none mb-1.5">
              Current Objective
            </h3>
            <p className="text-xs font-black text-white uppercase tracking-wide">
              {currentObjective}
            </p>
            <p className="text-[10px] text-gray-500 font-medium mt-0.5">
              {objectiveSub}
            </p>
          </div>
        </div>

        {/* Map Button */}
        <Link
          href="/map"
          className="rounded-xl border border-magenta/40 bg-magenta/5 text-magenta hover:bg-magenta hover:text-white px-5 py-3 text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
        >
          <Compass className="h-4 w-4" />
          Open Map
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

    </div>
  );
}