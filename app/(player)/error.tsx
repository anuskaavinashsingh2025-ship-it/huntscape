'use client';

import { AlertTriangle, RefreshCw, LayoutDashboard } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';

export default function PlayerError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Player Section Error caught:', error);
  }, [error]);

  return (
    <div className="rounded-2xl border border-red-500/30 bg-slate-950/80 backdrop-blur-xl p-8 sm:p-10 text-center space-y-6 shadow-xl shadow-red-950/20">
      {/* Tactical Error Badge */}
      <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 mx-auto shadow-[0_0_20px_rgba(239,68,68,0.2)]">
        <AlertTriangle className="h-7 w-7 animate-bounce" />
      </div>

      <div className="space-y-2 max-w-md mx-auto">
        <span className="text-[10px] font-black uppercase tracking-widest text-red-400 border border-red-500/30 bg-red-500/10 px-3 py-1 rounded-full">
          OPERATIONAL DISRUPTION
        </span>
        <h2 className="text-xl font-black uppercase tracking-wider text-white">
          HUD Telemetry Stream Lost
        </h2>
        <p className="text-xs text-gray-400 font-mono leading-relaxed">
          {error?.message || 'Unable to load mission data stream from campus network.'}
        </p>
      </div>

      {error?.digest && (
        <div className="max-w-sm mx-auto rounded-xl border border-gray-800 bg-gray-950/90 p-3 text-left">
          <div className="text-[9px] font-mono uppercase text-gray-500 mb-1">Fault Digest</div>
          <code className="text-[10px] font-mono text-gray-300 break-all select-all block">
            {error.digest}
          </code>
        </div>
      )}

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
        <button
          onClick={() => reset()}
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-magenta px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:scale-105 active:scale-95 transition-all cursor-pointer shadow-lg shadow-red-500/20"
        >
          <RefreshCw className="h-4 w-4" /> Reload Operational Stream
        </button>
        <Link
          href="/dashboard"
          className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-gray-800 bg-gray-900 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-gray-300 hover:text-white hover:border-gray-700 transition-all"
        >
          <LayoutDashboard className="h-4 w-4" /> Return to Dashboard
        </Link>
      </div>
    </div>
  );
}
