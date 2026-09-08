import { Target, FileText } from 'lucide-react';

export default function AdminChallengesPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Challenges Architecture</h1>
        <p className="text-sm text-gray-400">Assignment pool for ~240 initial challenges</p>
      </div>

      <div className="glass-card-admin rounded-2xl p-8 text-center max-w-lg mx-auto my-12 border border-purple-500/20">
        <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-purple-500/10 border border-purple-500/20 text-purple-400 mb-4">
          <Target className="h-8 w-8" />
        </div>
        <h2 className="text-lg font-bold text-white">Challenge Schema Ready</h2>
        <p className="mt-2 text-xs text-gray-400 leading-relaxed">
          Tables <code className="text-purple-300 bg-purple-950 px-1 py-0.5 rounded">challenges</code> and <code className="text-purple-300 bg-purple-950 px-1 py-0.5 rounded">challenge_assignments</code> are structured to support dispatching challenges across checkpoints.
        </p>
      </div>
    </div>
  );
}
