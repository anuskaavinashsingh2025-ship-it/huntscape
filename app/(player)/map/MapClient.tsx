'use client';

import { useState, useEffect } from 'react';
import CampusMap from '@/components/CampusMapLoader';
import { MapPin, Target, ShieldCheck, Compass } from 'lucide-react';
import Link from 'next/link';
import { getPlayerCheckpointsAction } from '@/lib/actions/checkpoint';
import { createClient } from '@/lib/supabase/client';

interface Checkpoint {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  distortion_description?: string;
  verified?: boolean;
  failed?: boolean;
  isCurrentTarget?: boolean;
}

interface MapClientProps {
  checkpoints: Checkpoint[];
  currentTarget?: Checkpoint | null;
}

export default function MapClient({ checkpoints: initialCheckpoints, currentTarget: initialCurrentTarget }: MapClientProps) {
  const [checkpoints, setCheckpoints] = useState(initialCheckpoints);
  const verifiedCount = checkpoints.filter(c => c.verified).length;
  const totalCount = checkpoints.length;

  const currentTarget = checkpoints.find(c => c.isCurrentTarget) || initialCurrentTarget || null;

  // Realtime subscriptions for live updates
  useEffect(() => {
    const supabase = createClient();
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

    // Skip realtime in demo mode
    if (!supabaseUrl) return;

    const refresh = async () => {
      const res = await getPlayerCheckpointsAction();
      if (res.success) {
        setCheckpoints(res.checkpoints || []);
      }
    };

    // Subscribe to team_checkpoint_verifications changes
    const verificationsSubscription = supabase
      .channel('player-verifications')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'team_checkpoint_verifications'
        },
        refresh
      )
      .subscribe();

    // Subscribe to challenge_assignments changes so a checkpoint that becomes
    // FAILED (or SOLVED) recolours live without needing a manual refresh.
    const assignmentsSubscription = supabase
      .channel('player-map-assignments')
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'challenge_assignments'
        },
        refresh
      )
      .subscribe();

    return () => {
      verificationsSubscription.unsubscribe();
      assignmentsSubscription.unsubscribe();
    };
  }, []);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      
      {/* Interactive Map HUD (2 cols) */}
      <div className="lg:col-span-2">
        <div className="glass-panel rounded-2xl p-4 border border-cyan-500/20 shadow-xl shadow-cyan-950/10 space-y-4">
          <div className="flex items-center justify-between border-b border-gray-800 pb-2">
            <span className="text-[10px] text-cyan font-bold uppercase tracking-widest flex items-center gap-1.5">
              <Compass className="h-3.5 w-3.5" /> HUD Live Map Feed
            </span>
            <span className="text-[10px] text-gray-400 font-mono">
              VIT Vellore Coordinate Grid
            </span>
          </div>

          <CampusMap checkpoints={checkpoints} />
        </div>
      </div>

      {/* Sidebar HUD (1 col) */}
      <div className="space-y-6">
        
        {/* Active Target Waypoint Panel */}
        {currentTarget && !currentTarget.verified ? (
          <div className="glass-panel rounded-2xl p-6 border border-amber-500/30 shadow-xl shadow-amber-950/20 space-y-3 bg-gradient-to-b from-amber-500/10 via-slate-950/80 to-slate-950">
            <div className="flex items-center justify-between border-b border-amber-500/20 pb-2">
              <span className="text-[10px] text-amber-400 font-bold uppercase tracking-widest flex items-center gap-1.5 animate-pulse">
                <Target className="h-3.5 w-3.5 text-amber-400" /> Active Assigned Target
              </span>
              <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-amber-500/20 text-amber-300 border border-amber-500/40">
                PROCEED HERE
              </span>
            </div>

            <div>
              <h3 className="text-base font-black text-white uppercase tracking-wide">
                {currentTarget.label}
              </h3>
              {currentTarget.distortion_description && (
                <p className="text-xs text-amber-200/80 mt-1 italic leading-relaxed">
                  "{currentTarget.distortion_description}"
                </p>
              )}
            </div>

            <div className="rounded-xl border border-amber-500/20 bg-slate-950/80 p-2.5 text-[11px] text-gray-300 font-mono flex items-center justify-between">
              <span className="text-gray-500">Coordinates:</span>
              <span className="text-amber-400 font-bold">
                {currentTarget.latitude.toFixed(4)}, {currentTarget.longitude.toFixed(4)}
              </span>
            </div>

            <p className="text-[10px] text-gray-400 leading-normal">
              Physically locate the WhiteHat organizer desk stationed at this anomaly to verify arrival and unlock your puzzle.
            </p>
          </div>
        ) : verifiedCount === totalCount && totalCount > 0 ? (
          <div className="glass-panel rounded-2xl p-6 border border-emerald-500/30 shadow-xl shadow-emerald-950/20 space-y-2 bg-gradient-to-b from-emerald-500/10 via-slate-950 to-slate-950 text-center">
            <span className="text-xs font-black uppercase text-emerald-400 tracking-wider">
              ALL WAYPOINTS COMPLETED!
            </span>
            <p className="text-[11px] text-gray-400">
              All 6 physical milestones verified. Proceed to Decryptor to complete any remaining challenge terminals.
            </p>
          </div>
        ) : null}

        {/* Mission Status Panel */}
        <div className="glass-panel rounded-2xl p-6 border border-cyan-500/20 shadow-xl shadow-cyan-950/10 space-y-4">
          <h2 className="text-xs font-bold text-white uppercase tracking-wider border-b border-gray-800 pb-2 flex items-center gap-2">
            <MapPin className="h-4 w-4 text-cyan" /> Anomaly Status Summary
          </h2>

          <div className="space-y-3">
            <div className="rounded-xl bg-slate-950 p-4 border border-gray-800 text-center">
              <span className="text-[9px] text-gray-500 font-bold uppercase tracking-wider block">Arrivals Verified</span>
              <span className="text-xl font-black text-cyan glow-text-cyan block mt-1">
                {verifiedCount} / {totalCount} Locations
              </span>
            </div>

            <div className="text-xs text-gray-400 space-y-2 leading-relaxed">
              <p>
                <strong>Protocol:</strong> Spot visual distortions or map errors in the coordinates. Physically travel to the spot and request verification from the club volunteer stationed on-site.
              </p>
              <p className="text-[11px] text-gray-500 border-t border-gray-900 pt-2 font-mono">
                Verified locations turn <span className="text-emerald-400 font-bold">GREEN</span> and immediately dispatch the corresponding mystery challenge to your terminal.
              </p>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <Link
                href="/challenge"
                className="btn-cyber-primary w-full text-center rounded-xl py-3 text-xs font-black uppercase tracking-wider flex items-center justify-center gap-1.5"
              >
                <Target className="h-3.5 w-3.5" />
                Solve Dispatched Challenges
              </Link>
              
              <Link
                href="/progress"
                className="btn-cyber-outline w-full text-center rounded-xl py-3 text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1.5"
              >
                View Quest Progression
              </Link>
            </div>
          </div>
        </div>

        {/* HUD Quick Info Panel */}
        <div className="rounded-2xl border border-gray-800 bg-gray-900/30 p-4 text-[10px] text-gray-500 leading-normal flex items-start gap-2.5">
          <ShieldCheck className="h-4 w-4 shrink-0 text-cyan mt-0.5" />
          <span>
            Position accuracy &plusmn; 3 meters. Active GPS ping enabled. Volunteer verifications are audited server-side in real-time.
          </span>
        </div>

      </div>

    </div>
  );
}
