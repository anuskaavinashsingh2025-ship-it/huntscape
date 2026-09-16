import { Crown, Gem, Activity } from 'lucide-react';
import { createAdminClient } from '@/lib/supabase/admin';

export const dynamic = 'force-dynamic';

export default async function PlayerLeaderboardPage() {
  const adminClient = createAdminClient();

  const [{ data: teams }, { data: attempts }, { data: penalties }, { data: fragments }] = await Promise.all([
    adminClient.from('teams').select('id, team_name, team_code'),
    adminClient.from('challenge_attempts').select('team_id, points_awarded'),
    adminClient.from('penalties').select('team_id, points_deducted'),
    adminClient.from('team_fragments').select('team_id'),
  ]);

  const earned: Record<string, number> = {};
  for (const a of attempts || []) earned[a.team_id] = (earned[a.team_id] || 0) + (a.points_awarded || 0);
  const docked: Record<string, number> = {};
  for (const p of penalties || []) docked[p.team_id] = (docked[p.team_id] || 0) + (p.points_deducted || 0);
  const frags: Record<string, number> = {};
  for (const f of fragments || []) frags[f.team_id] = (frags[f.team_id] || 0) + 1;

  const rows = (teams || [])
    .map((t: any) => ({
      ...t,
      points: Math.max(0, (earned[t.id] || 0) - (docked[t.id] || 0)),
      fragments: frags[t.id] || 0,
    }))
    .sort((a, b) => b.points - a.points || b.fragments - a.fragments || a.team_name.localeCompare(b.team_name));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white uppercase tracking-wider">Live Leaderboard</h1>
        <p className="text-sm text-gray-400">Realtime operative standings, points telemetry, and cipher completions.</p>
      </div>

      <div className="glass-panel rounded-2xl border border-cyan-500/20 shadow-xl overflow-x-auto">
        <table className="w-full text-left min-w-[520px]">
          <thead>
            <tr className="text-[10px] uppercase tracking-widest text-gray-500 border-b border-gray-800">
              <th className="px-5 py-3">#</th>
              <th className="px-5 py-3">Team</th>
              <th className="px-5 py-3 text-center">Fragments</th>
              <th className="px-5 py-3 text-right">Points</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr>
                <td colSpan={4} className="px-5 py-10 text-center text-gray-600 text-xs font-mono">
                  No teams registered yet.
                </td>
              </tr>
            )}
            {rows.map((t, i) => {
              const top4 = i < 4;
              return (
                <tr key={t.id} className={`border-b border-gray-900/60 ${top4 ? 'bg-cyan-500/[0.04]' : ''}`}>
                  <td className="px-5 py-3">
                    <span
                      className={`inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs font-black ${
                        top4
                          ? 'bg-amber-500/15 border border-amber-500/40 text-amber-400'
                          : 'bg-gray-900 border border-gray-800 text-gray-500'
                      }`}
                    >
                      {i === 0 ? <Crown className="h-4 w-4" /> : i + 1}
                    </span>
                  </td>
                  <td className="px-5 py-3">
                    <div className="text-sm font-bold text-white uppercase">{t.team_name}</div>
                    <div className="text-[10px] text-gray-500 font-mono">{t.team_code}</div>
                  </td>
                  <td className="px-5 py-3 text-center">
                    <span className="inline-flex items-center gap-1 text-xs text-cyan font-bold">
                      <Gem className="h-3.5 w-3.5" /> {t.fragments}/6
                    </span>
                  </td>
                  <td className={`px-5 py-3 text-right font-black tabular-nums ${top4 ? 'text-amber-400' : 'text-gray-300'}`}>
                    {t.points} PTS
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="text-[11px] text-gray-600 flex items-center gap-1.5 font-mono">
        <Activity className="h-3.5 w-3.5 text-cyan-500" /> Standings auto-calculate based on challenge completions and verified milestone arrivals.
      </p>
    </div>
  );
}
