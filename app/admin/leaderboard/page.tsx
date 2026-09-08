import { Trophy, Shield } from 'lucide-react';

export default function AdminLeaderboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Admin Leaderboard View</h1>
        <p className="text-sm text-gray-400">Full visibility over team standings, penalties, and points</p>
      </div>

      <div className="glass-card-admin rounded-2xl p-8 text-center max-w-lg mx-auto my-12 border border-purple-500/20">
        <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 mb-4">
          <Trophy className="h-8 w-8" />
        </div>
        <h2 className="text-lg font-bold text-white">Admin Unrestricted Score Overview</h2>
        <p className="mt-2 text-xs text-gray-400 leading-relaxed">
          Admins have uninhibited RLS access to read all team scores, raw attempt logs, and issued penalties even when player leaderboard visibility is hidden in <code className="text-amber-400 bg-gray-950 px-1 py-0.5 rounded">event_config</code>.
        </p>
      </div>
    </div>
  );
}
