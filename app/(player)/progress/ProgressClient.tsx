'use client';

import { useState, useEffect } from 'react';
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
  Compass,
  Users,
  ChevronRight,
  Key,
  Copy,
  CheckCheck,
  ExternalLink,
  Radio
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
  totalPoints?: number;
}

interface ProgressClientProps {
  hasTeam: boolean;
  stats: Stats | null;
  timeline: TimelineStep[];
  fragments: Fragment[];
  eventName: string;
  endTimeISO: string | null;
  hasActiveChallenge?: boolean;
  currentTargetCheckpoint?: { id: string; label: string; display_order?: number } | null;
}

export default function ProgressClient({
  hasTeam,
  stats,
  timeline,
  fragments,
  eventName,
  endTimeISO,
  hasActiveChallenge = false,
  currentTargetCheckpoint = null
}: ProgressClientProps) {
  const displayHasTeam = hasTeam;
  const displayStats = stats;
  const displayTimeline = timeline;
  const displayFragments = fragments;
  const displayEndTimeISO = endTimeISO;

  // Real-time countdown clock state
  const [timeLeft, setTimeLeft] = useState('00:00:00');
  const [isMounted, setIsMounted] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedKey, setCopiedKey] = useState<number | null>(null);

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

  // Fragment analysis
  const revealedCount = displayFragments.filter(f => f.revealed).length;
  const allFragmentsUnlocked = displayFragments.length === 6 && displayFragments.every(f => f.revealed);
  const assembledPreview = displayFragments
    .map(f => (f.revealed ? f.content : '••••'))
    .join('');
  const fullUnlockedUrl = allFragmentsUnlocked ? displayFragments.map(f => f.content).join('') : null;

  const handleCopyLink = () => {
    const textToCopy = fullUnlockedUrl || assembledPreview;
    navigator.clipboard.writeText(textToCopy);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyFragment = (content: string, seq: number) => {
    if (!content) return;
    navigator.clipboard.writeText(content);
    setCopiedKey(seq);
    setTimeout(() => setCopiedKey(null), 1500);
  };

  // Determine current active objective text and target CTA
  let currentObjective = "Locate and investigate the next anomaly on the map.";
  let objectiveSub = "Study the map carefully and travel to the coordinates.";
  let objectiveCta = { label: "Open Map", href: "/map", icon: Compass };

  if (displayHasTeam && displayStats) {
    const fragmentsRevealed = displayStats.fragmentsRevealed || 0;

    if (fragmentsRevealed === 6) {
      currentObjective = "DECRYPT COMPLETED: Reconstruct the Final Link Decryption Vault.";
      objectiveSub = "Expose all 6 decrypted fragments to find the final escape destination coordinates.";
      objectiveCta = { label: "Vault Link Ready", href: "#final-link", icon: LinkIcon };
    } else if (hasActiveChallenge) {
      currentObjective = "UNLOCKED SIGNAL: Solve the current active challenge terminal.";
      objectiveSub = "Input the correct code on your terminal to decrypt the reward fragment.";
      objectiveCta = { label: "Open Challenge", href: "/challenge", icon: Target };
    } else if (currentTargetCheckpoint) {
      currentObjective = `NEXT DESTINATION: Reach ${currentTargetCheckpoint.label}`;
      objectiveSub = `Your assigned location is ${currentTargetCheckpoint.label}. Report to the station volunteer to verify arrival.`;
      objectiveCta = { label: "Open Map", href: "/map", icon: Compass };
    } else {
      currentObjective = `Locate and investigate Anomaly Milestone #0${Math.min(6, (displayStats.checkpointsVerified || 0) + 1)}.`;
      objectiveSub = "Open the campus map grid, physically travel to the coordinates, and verify arrival.";
      objectiveCta = { label: "Open Map", href: "/map", icon: Compass };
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
            className="btn-cyber-outline inline-flex px-6 py-3 rounded-xl text-xs font-bold uppercase tracking-widest"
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
            <div className="space-y-4">
              {displayTimeline.map((step, idx) => {
                const isCompleted = step.status === 'COMPLETED';
                const isPending = step.status === 'PENDING';
                const isLast = idx === displayTimeline.length - 1;

                return (
                  <div key={idx} className="flex items-stretch gap-3 sm:gap-4">
                    {/* Stepper Column: Circle + Center Line */}
                    <div className="flex flex-col items-center shrink-0 w-8">
                      {/* Step Circle Indicator */}
                      <div className={`h-8 w-8 rounded-full border flex items-center justify-center text-[10px] font-mono font-black z-10 shrink-0 transition-all ${
                        isCompleted
                          ? 'border-cyan bg-slate-950 text-cyan shadow-[0_0_8px_rgba(0,240,255,0.25)]'
                          : isPending
                          ? 'border-magenta bg-slate-950 text-magenta animate-pulse shadow-[0_0_8px_rgba(255,0,128,0.25)]'
                          : 'border-gray-800 bg-gray-950 text-gray-650'
                      }`}>
                        {step.name}
                      </div>

                      {/* Continuous Connector Line, perfectly centered below circle */}
                      {!isLast && (
                        <div className={`w-[2px] flex-1 my-1 transition-all ${
                          isCompleted
                            ? 'bg-cyan-500 shadow-[0_0_4px_rgba(0,240,255,0.4)]'
                            : isPending
                            ? 'bg-gradient-to-b from-cyan-500 to-magenta/60'
                            : 'bg-gray-800/80'
                        }`} />
                      )}
                    </div>

                    {/* Step Content Card */}
                    <div className={`flex-1 flex items-center justify-between gap-4 rounded-2xl border bg-gray-950/40 p-4 transition-all min-w-0 ${
                      isCompleted
                        ? 'border-cyan-500/15 hover:border-cyan-500/25'
                        : isPending
                        ? 'border-magenta-500/25'
                        : 'border-gray-900 opacity-60'
                    }`}>
                      <div className="flex items-center gap-3.5 min-w-0">
                        {/* Status Icon */}
                        <div className={`h-8 w-8 rounded-xl flex items-center justify-center shrink-0 border ${
                          isCompleted
                            ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan'
                            : isPending
                            ? 'bg-magenta-500/10 border-magenta-500/20 text-magenta'
                            : 'bg-gray-900 border-gray-800 text-gray-650'
                        }`}>
                          {renderTimelineIcon(step.iconName, isCompleted)}
                        </div>

                        {/* Labels */}
                        <div className="space-y-0.5 min-w-0">
                          <span className={`text-[10px] font-bold uppercase tracking-wider block truncate ${
                            isCompleted ? 'text-white' : isPending ? 'text-magenta' : 'text-gray-500'
                          }`}>
                            {step.label}
                          </span>
                          <span className="text-[9px] text-gray-500 block leading-tight">
                            {step.description}
                          </span>
                        </div>
                      </div>

                      {/* Timestamp / Status Badge */}
                      <div className="shrink-0 font-mono text-[9px] font-bold">
                        {isCompleted ? (
                          <div className="flex items-center gap-1.5">
                            {step.timestamp && (
                              <span className="text-gray-400 text-[9px] hidden sm:inline">
                                {isMounted ? new Date(step.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '--:--'}
                              </span>
                            )}
                            <div className="h-5 px-2 rounded-md bg-cyan-500/15 border border-cyan/50 flex items-center gap-1 text-cyan shadow-[0_0_8px_rgba(0,240,255,0.2)]">
                              <Check className="h-3 w-3 stroke-[3]" />
                              <span className="text-[8px] uppercase tracking-wider font-black">DONE</span>
                            </div>
                          </div>
                        ) : isPending ? (
                          <span className="px-2 py-0.5 rounded bg-magenta/15 border border-magenta/50 text-magenta text-[8px] font-black tracking-wider uppercase animate-pulse">
                            PENDING
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-gray-900 border border-gray-800 text-gray-600 text-[8px] font-bold tracking-wider uppercase">
                            LOCKED
                          </span>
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

          {/* CARD 1: FINAL LINK REVEAL (UNIFIED SINGLE BOX) */}
          <div id="final-link" className="glass-panel rounded-3xl p-6 border border-cyan-500/25 shadow-xl shadow-cyan-950/15 space-y-5 bg-gradient-to-b from-slate-950 via-[#060a14] to-slate-950 relative overflow-hidden">
            {/* Ambient corner glow */}
            <div className="absolute top-0 right-0 -mt-10 -mr-10 w-40 h-40 bg-cyan-500/10 rounded-full blur-2xl pointer-events-none" />

            {/* Box Header */}
            <div className="flex items-center justify-between border-b border-gray-900/80 pb-4 relative z-10">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <div className="h-7 w-7 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-cyan">
                    <Radio className="h-3.5 w-3.5 animate-pulse" />
                  </div>
                  <h2 className="text-xs font-bold text-white uppercase tracking-widest">
                    Final Link Decryption Matrix
                  </h2>
                </div>
                <p className="text-[10px] text-gray-400 font-mono">
                  Assemble all 6 recovered signal keys to reconstruct the extraction destination.
                </p>
              </div>

              <div className="shrink-0">
                <span className={`px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-wider border ${
                  allFragmentsUnlocked
                    ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-[0_0_12px_rgba(16,185,129,0.3)] animate-pulse'
                    : 'bg-cyan-500/10 text-cyan border-cyan-500/30'
                }`}>
                  {revealedCount} / 6 Keys Decrypted
                </span>
              </div>
            </div>

            {/* Signal Integrity Progress Bar */}
            <div className="space-y-1.5 relative z-10">
              <div className="flex items-center justify-between text-[9px] font-mono text-gray-400">
                <span className="uppercase tracking-wider">Signal Stream Integrity</span>
                <span className="font-bold text-cyan">{Math.round((revealedCount / 6) * 100)}%</span>
              </div>
              <div className="grid grid-cols-6 gap-1.5 h-2 w-full">
                {displayFragments.map((frag, idx) => (
                  <div
                    key={idx}
                    className={`h-full rounded-full transition-all duration-500 ${
                      frag.revealed
                        ? 'bg-gradient-to-r from-cyan-400 to-cyan-500 shadow-[0_0_8px_rgba(0,240,255,0.6)]'
                        : 'bg-gray-900 border border-gray-850'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* The 6 Fragment Key Cards Grid (Click-to-Copy with Feedback) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 relative z-10">
              {displayFragments.map((frag) => {
                const isRevealed = frag.revealed;
                const isCopied = copiedKey === frag.sequence;

                return (
                  <button
                    key={frag.sequence}
                    type="button"
                    disabled={!isRevealed}
                    onClick={() => handleCopyFragment(frag.content, frag.sequence)}
                    title={isRevealed ? "Click to copy key string" : "Signal encrypted"}
                    className={`group rounded-xl border p-3 text-left transition-all flex flex-col justify-between space-y-1.5 outline-none select-none relative overflow-hidden ${
                      isRevealed
                        ? isCopied
                          ? 'border-emerald-500/60 bg-emerald-950/30 shadow-[0_0_15px_rgba(16,185,129,0.2)]'
                          : 'border-cyan-500/30 bg-slate-950/80 hover:border-cyan-500/60 hover:bg-cyan-950/25 cursor-pointer shadow-[0_0_10px_rgba(0,240,255,0.05)] active:scale-[0.98]'
                        : 'border-gray-900 bg-gray-950/60 opacity-60 cursor-not-allowed'
                    }`}
                  >
                    {/* Top Row: Key Number & Status Badge */}
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className={`font-black tracking-wider ${isRevealed ? (isCopied ? 'text-emerald-400' : 'text-cyan') : 'text-gray-500'}`}>
                        KEY #{frag.sequence}
                      </span>
                      <span className="text-[9px] font-bold">
                        {isRevealed ? (
                          isCopied ? (
                            <span className="text-emerald-400 flex items-center gap-1 font-black">
                              <Check className="h-3 w-3 stroke-[3]" />
                            </span>
                          ) : (
                            <span className="text-cyan/40 group-hover:text-cyan transition-colors">
                              <Copy className="h-3 w-3" />
                            </span>
                          )
                        ) : (
                          <Lock className="h-3 w-3 text-gray-650" />
                        )}
                      </span>
                    </div>

                    {/* Content: Replaces text with COPIED! feedback when clicked */}
                    <div className="font-mono text-xs font-bold pt-0.5">
                      {isCopied ? (
                        <span className="text-emerald-400 font-black animate-pulse flex items-center gap-1">
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                          COPIED!
                        </span>
                      ) : isRevealed ? (
                        <span className="text-white group-hover:text-cyan transition-colors truncate block">
                          {frag.content}
                        </span>
                      ) : (
                        <span className="text-gray-600 tracking-wider text-[10px]">
                          ENCRYPTED
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Bottom of All Fragments: The Full Assembled Link Container */}
            <div className="rounded-2xl border border-cyan-500/30 bg-black/90 p-4 space-y-3 font-mono shadow-[inset_0_0_25px_rgba(0,0,0,0.9)] relative z-10">
              <div className="flex items-center justify-between text-[9px] uppercase tracking-widest text-gray-500 border-b border-gray-900 pb-2">
                <span className="flex items-center gap-1.5 text-cyan font-bold">
                  <LinkIcon className="h-3 w-3 text-cyan" />
                  RECONSTRUCTED MASTER LINK
                </span>
                <span className={`font-bold ${allFragmentsUnlocked ? 'text-emerald-400 animate-pulse' : 'text-amber-400'}`}>
                  {allFragmentsUnlocked ? '● 100% UNLOCKED' : `● ${6 - revealedCount} REMAINING`}
                </span>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-950/90 border border-gray-850 space-y-3">
                {/* Full-width URL string display */}
                <div className="rounded-lg bg-black/70 border border-gray-800/90 px-3.5 py-3 font-mono text-xs text-gray-200 break-all select-all tracking-wide leading-relaxed">
                  {assembledPreview}
                </div>

                {/* Actions row directly below URL */}
                <div className="flex items-center justify-end gap-2.5 flex-wrap pt-0.5">
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    title="Copy Full Assembled Link"
                    className="px-4 py-2 rounded-xl border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/25 text-cyan text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 shadow-lg shadow-cyan-950/40 active:scale-[0.98]"
                  >
                    {copiedLink ? <CheckCheck className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    <span className="text-[10px] uppercase font-black tracking-wider">
                      {copiedLink ? 'COPIED!' : 'COPY FULL LINK'}
                    </span>
                  </button>

                  {allFragmentsUnlocked && fullUnlockedUrl && (
                    <a
                      href={fullUnlockedUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 shadow-[0_0_15px_rgba(16,185,129,0.5)]"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span className="text-[10px] uppercase font-black tracking-wider">OPEN VAULT</span>
                    </a>
                  )}
                </div>
              </div>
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

              {/* Tile 3: Signal Fragments (Cyan/Key) */}
              <div className="rounded-2xl border border-cyan-500/10 bg-slate-950/70 p-3.5 space-y-2 hover:border-cyan-500/20 transition-all flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[8px] font-bold uppercase tracking-wider text-gray-500">Fragments</span>
                  <Key className="h-3.5 w-3.5 text-cyan" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-sm font-black text-white">{displayStats.fragmentsRevealed} / 6</div>
                  <span className="text-[7px] text-gray-600 font-semibold uppercase block">Unlocked</span>
                </div>
              </div>

              {/* Tile 4: Time Remaining */}
              <div className="rounded-2xl border border-cyan-500/10 bg-slate-950/70 p-3.5 space-y-2 hover:border-cyan-500/20 transition-all flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[8px] font-bold uppercase tracking-wider text-gray-500">Time Left</span>
                  <Compass className="h-3.5 w-3.5 text-cyan" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-xs font-mono font-black text-white">{timeLeft}</div>
                  <span className="text-[7px] text-gray-600 font-semibold uppercase block truncate">Until Event Ends</span>
                </div>
              </div>

              {/* Tile 5: Net Points */}
              <div className="rounded-2xl border border-magenta-500/10 bg-slate-950/70 p-3.5 space-y-2 hover:border-magenta-500/20 transition-all flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[8px] font-bold uppercase tracking-wider text-gray-500">Points</span>
                  <Target className="h-3.5 w-3.5 text-magenta" />
                </div>
                <div className="space-y-0.5">
                  <div className="text-sm font-black text-white">
                    {displayStats.totalPoints ?? displayStats.points ?? (displayStats.challengesCompleted * 100)}
                  </div>
                  <span className="text-[7px] text-magenta font-semibold uppercase block truncate">Keep it up!</span>
                </div>
              </div>

              {/* Tile 6: Current Stage (Magenta) */}
              <div className="rounded-2xl border border-magenta-500/10 bg-slate-950/70 p-3.5 space-y-2 hover:border-magenta-500/20 transition-all flex flex-col justify-between">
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

        {/* Action Button */}
        <Link
          href={objectiveCta.href}
          className={`${
            objectiveCta.href === '/challenge'
              ? 'btn-cyber-primary'
              : 'btn-cyber-solid-magenta'
          } px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5 cursor-pointer shrink-0`}
        >
          <objectiveCta.icon className="h-4 w-4" />
          {objectiveCta.label}
          <ChevronRight className="h-4 w-4" />
        </Link>
      </div>

    </div>
  );
}