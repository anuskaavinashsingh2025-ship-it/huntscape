'use client';

import { RefreshCw } from 'lucide-react';
import { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Huntscape Global Error Boundary caught:', error);
  }, [error]);

  return (
    <html lang="en">
      <body className="min-h-screen flex items-center justify-center bg-[#050811] text-gray-100 font-mono p-4">
        <div className="max-w-md w-full rounded-2xl border border-red-500/40 bg-slate-950 p-6 text-center space-y-5 shadow-2xl shadow-red-950/50">
          <div className="w-12 h-12 rounded-xl bg-red-500/20 border border-red-500/40 flex items-center justify-center text-red-400 mx-auto font-black text-xl">
            !
          </div>

          <div className="space-y-1">
            <span className="text-[10px] font-bold text-red-400 uppercase tracking-widest">
              CRITICAL CORE FAULT // GLOBAL ERROR
            </span>
            <h1 className="text-xl font-black text-white uppercase">
              Root Kernel Desynchronized
            </h1>
            <p className="text-xs text-gray-400">
              {error?.message || 'A catastrophic system error occurred at the root layout boundary.'}
            </p>
          </div>

          {error?.digest && (
            <div className="rounded-lg bg-gray-900 border border-gray-800 p-2 text-[10px] text-gray-400 break-all text-left">
              Digest: {error.digest}
            </div>
          )}

          <button
            onClick={() => reset()}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-red-600 to-magenta px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white hover:opacity-90 active:scale-95 transition-all cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" /> Reboot Kernel System
          </button>
        </div>
      </body>
    </html>
  );
}
