'use client';

import { AlertTriangle, RefreshCw, Home, Terminal } from 'lucide-react';
import Link from 'next/link';
import { useEffect } from 'react';

export default function RootError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Huntscape Root Error Boundary caught:', error);
  }, [error]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#050811] text-gray-100 px-4 select-none relative overflow-hidden">
      {/* Red/Magenta alert glow */}
      <div className="absolute w-96 h-96 bg-red-500/10 rounded-full blur-3xl pointer-events-none top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-pulse" />

      <div className="relative z-10 max-w-lg w-full rounded-2xl border border-red-500/30 bg-slate-950/80 backdrop-blur-xl p-6 sm:p-8 shadow-2xl shadow-red-950/40 text-center space-y-6">
        {/* Error icon badge */}
        <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-red-500/10 border border-red-500/30 text-red-400 mx-auto shadow-[0_0_20px_rgba(239,68,68,0.2)]">
          <AlertTriangle className="h-8 w-8 animate-bounce" />
        </div>

        {/* Title and message */}
        <div className="space-y-2">
          <span className="text-[10px] font-black uppercase tracking-widest text-red-400 border border-red-500/30 bg-red-500/10 px-3 py-1 rounded-full">
            SYSTEM ANOMALY // CODE 500
          </span>
          <h1 className="text-xl sm:text-2xl font-black uppercase tracking-wide text-white">
            Connection Link Interrupted
          </h1>
          <p className="text-xs text-gray-400 leading-relaxed font-mono">
            {error?.message || 'An unexpected telemetry failure interrupted the current operations HUD session.'}
          </p>
        </div>

        {/* Technical Digest Box */}
        {error?.digest && (
          <div className="rounded-xl border border-gray-800 bg-gray-950/70 p-3 text-left">
            <div className="flex items-center gap-1.5 text-[10px] font-mono text-gray-500 mb-1">
              <Terminal className="h-3 w-3" /> FAULT TRACE DIGEST
            </div>
            <code className="text-[11px] font-mono text-gray-300 break-all select-all">
              {error.digest}
            </code>
          </div>
        )}

        {/* Action buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <button
            onClick={() => reset()}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-magenta px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-white shadow-lg shadow-red-500/20 hover:scale-105 active:scale-95 transition-all cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" /> Re-engage Protocol
          </button>
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-gray-800 bg-gray-900 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-gray-300 hover:text-white hover:border-gray-700 hover:bg-gray-850 transition-all cursor-pointer"
          >
            <Home className="h-4 w-4" /> Base Terminal
          </Link>
        </div>
      </div>
    </div>
  );
}
