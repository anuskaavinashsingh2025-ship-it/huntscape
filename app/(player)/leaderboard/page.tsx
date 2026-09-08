import { Trophy, Award, Medal } from 'lucide-react';

export default function PlayerLeaderboardPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Live Leaderboard</h1>
        <p className="text-sm text-gray-400">Team standings and score rankings</p>
      </div>

      <div className="glass-panel rounded-2xl p-8 text-center max-w-lg mx-auto my-12 border border-gray-800">
        <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-400 mb-4">
          <Trophy className="h-8 w-8" />
        </div>
        <h2 className="text-lg font-bold text-white">Realtime Leaderboard Ready</h2>
        <p className="mt-2 text-xs text-gray-400 leading-relaxed">
          Leaderboard visibility settings are configured in <code className="text-amber-400 bg-gray-900 px-1 py-0.5 rounded">event_config</code>. Realtime subscriptions will stream live scores as checkpoints are solved.
        </p>
      </div>
    </div>
  );
}
