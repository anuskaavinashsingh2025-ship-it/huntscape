export default function RootLoading() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[#050811] text-gray-100 px-4 select-none relative overflow-hidden">
      {/* Ambient background glow */}
      <div className="absolute w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none -top-20 -left-20 animate-pulse" />
      <div className="absolute w-96 h-96 bg-magenta/10 rounded-full blur-3xl pointer-events-none -bottom-20 -right-20 animate-pulse" style={{ animationDelay: '1s' }} />

      <div className="relative z-10 flex flex-col items-center gap-6 max-w-sm text-center">
        {/* Cyber Radar Spinner */}
        <div className="relative flex items-center justify-center w-24 h-24">
          {/* Outer rotating dashed ring */}
          <div className="absolute inset-0 rounded-full border border-dashed border-cyan/40 animate-[spin_8s_linear_infinite]" />
          {/* Middle counter-rotating ring */}
          <div className="absolute inset-2 rounded-full border border-t-2 border-r-transparent border-b-magenta border-l-transparent animate-[spin_3s_linear_infinite_reverse]" />
          {/* Inner pulsing core */}
          <div className="absolute inset-5 rounded-full border border-cyan/60 bg-cyan/10 animate-ping opacity-75" />
          {/* Center glowing node */}
          <div className="relative w-4 h-4 rounded-full bg-cyan shadow-[0_0_15px_#00f0ff]" />
        </div>

        {/* Status indicator text */}
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-cyan/30 bg-cyan/10 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-cyan">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan animate-pulse" />
            SYNCHRONIZING TELEMETRY
          </div>
          <h2 className="text-base font-black uppercase tracking-wider text-white">
            HUNTSCAPE TACTICAL HUD
          </h2>
          <p className="text-xs font-mono text-gray-400">
            Establishing secure encrypted node link...
          </p>
        </div>

        {/* Progress scan bar */}
        <div className="w-48 h-1 rounded-full bg-gray-900 overflow-hidden border border-gray-800">
          <div className="h-full bg-gradient-to-r from-transparent via-cyan to-magenta w-full animate-[shimmer_1.5s_infinite]" />
        </div>
      </div>
    </div>
  );
}
