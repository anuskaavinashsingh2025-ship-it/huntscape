export default function PlayerLoading() {
  return (
    <div className="space-y-6 select-none pointer-events-none">
      {/* Top HUD Telemetry Progress Line */}
      <div className="w-full h-1 rounded-full bg-slate-900/60 overflow-hidden border border-slate-800/40">
        <div className="h-full bg-gradient-to-r from-transparent via-cyan to-magenta w-full animate-[shimmer_1.2s_infinite]" />
      </div>

      {/* Subtle, borderless placeholder stream that avoids visual flashing */}
      <div className="space-y-4 animate-pulse opacity-40">
        <div className="h-7 w-56 rounded-lg bg-slate-800/50" />
        <div className="h-3.5 w-80 max-w-full rounded bg-slate-850/40" />
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-24 rounded-2xl bg-slate-900/40 border border-slate-900/40" />
          ))}
        </div>
      </div>
    </div>
  );
}
