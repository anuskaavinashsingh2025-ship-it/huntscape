export default function AdminLoading() {
  return (
    <div className="space-y-6 animate-pulse select-none">
      {/* Admin Header Skeleton */}
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-8 w-64 rounded-xl bg-purple-500/20 border border-purple-500/30" />
          <div className="h-4 w-48 rounded bg-gray-900" />
        </div>
        <div className="flex items-center gap-2 text-purple-400">
          <div className="w-6 h-6 rounded-full border-2 border-purple-400/30 border-t-purple-400 animate-spin" />
          <span className="text-[10px] font-mono font-bold uppercase tracking-widest">
            QUERYING DIRECTORY...
          </span>
        </div>
      </div>

      {/* Admin Metric Cards Skeleton */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="glass-card-admin rounded-2xl p-5 border border-purple-500/20 space-y-3">
            <div className="flex justify-between items-center">
              <div className="h-3 w-20 rounded bg-gray-800" />
              <div className="h-7 w-7 rounded-xl bg-purple-500/20" />
            </div>
            <div className="h-8 w-16 rounded bg-gray-700" />
            <div className="h-2 w-32 rounded bg-gray-900" />
          </div>
        ))}
      </div>

      {/* Admin Table / Card Skeleton */}
      <div className="glass-card-admin rounded-2xl p-6 border border-purple-500/20 space-y-4">
        <div className="h-5 w-44 rounded bg-gray-850" />
        <div className="space-y-2.5">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-12 w-full rounded-xl bg-slate-900/50 border border-gray-900 flex items-center justify-between px-4">
              <div className="h-3.5 w-32 rounded bg-gray-800" />
              <div className="h-3.5 w-20 rounded bg-gray-800" />
              <div className="h-5 w-16 rounded-full bg-purple-500/20" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
