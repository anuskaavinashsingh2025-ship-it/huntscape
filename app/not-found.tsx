import { Compass, Home, ArrowLeft } from 'lucide-react';
import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#050811] text-gray-100 px-4 select-none relative overflow-hidden">
      {/* Cyan grid background glow */}
      <div className="absolute w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 animate-pulse" />

      <div className="relative z-10 max-w-md w-full rounded-2xl border border-cyan-500/30 bg-slate-950/80 backdrop-blur-xl p-8 text-center space-y-6 shadow-2xl shadow-cyan-950/30">
        {/* Radar compass icon */}
        <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-cyan-500/10 border border-cyan-500/30 text-cyan mx-auto shadow-[0_0_20px_rgba(0,240,255,0.2)]">
          <Compass className="h-8 w-8 animate-[spin_12s_linear_infinite]" />
        </div>

        {/* 404 Typography */}
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-cyan">
            SECTOR 404 // UNMAPPED COORDINATE
          </div>
          <h1 className="text-3xl font-black uppercase tracking-wider text-white">
            Anomaly Not Found
          </h1>
          <p className="text-xs text-gray-400 leading-relaxed font-mono">
            The requested tactical coordinates or mission checkpoint does not exist on the current campus grid.
          </p>
        </div>

        {/* Navigation CTAs */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
          <Link
            href="/dashboard"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-cyan px-5 py-2.5 text-xs font-black uppercase tracking-wider text-black shadow-lg shadow-cyan/20 hover:bg-cyan/90 hover:scale-105 active:scale-95 transition-all"
          >
            <Compass className="h-4 w-4" /> Go to Dashboard
          </Link>
          <Link
            href="/"
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-gray-800 bg-gray-900 px-5 py-2.5 text-xs font-bold uppercase tracking-wider text-gray-300 hover:text-white hover:border-gray-700 transition-all"
          >
            <Home className="h-4 w-4" /> Base Terminal
          </Link>
        </div>
      </div>
    </div>
  );
}
