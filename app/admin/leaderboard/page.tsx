import { Trophy, Crown, Shield, Gem } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function AdminLeaderboardPage() {
  const supabase = await createClient();

  const [{ data: teams }, { data: attempts }, { data: penalties }, { data: fragments }] = await Promise.all([
    supabase.from('teams').select('id, team_name, team_code'),
    supabase.from('challenge_attempts').select('team_id, points_awarded'),
    supabase.from('penalties').select('team_id, points_deducted'),
    supabase.from('team_fragments').select('team_id'),
  ]);

  const earned = new Map<string, number>();
  for (const a of attempts || []) earned.set(a.team_id, (earned.get(a.team_id) || 0) + (a.points_awarded || 0));
  const docked = new Map<string, number>();
  for (const p of penalties || []) docked.set(p.team_id, (docked.get(p.team_id) || 0) + (p.points_deducted || 0));
  const frags = new Map<string, number>();
  for (const f of fragments || []) frags.set(f.team_id, (frags.get(f.team_id) || 0) + 1);

  const rows = (teams || [])
    .map((t: any) => ({
      ...t,
      points: (earned.get(t.id) || 0) - (docked.get(t.id) || 0),
      fragments: frags.get(t.id) || 0,
    }))
    .sort((a, b) => b.points - a.points || b.fragments - a.fragments);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white uppercase tracking-wider">Leaderboard</h1>
        <p className="text-sm text-gray-400">Live standings — time-based points minus penalties. Top 4 highlighted.</p>
      </div>

      <div className="glass-card-admin rounded-2xl border border-purple-500/20 overflow-x-auto">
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
              <tr><td colSpan={4} className="px-5 py-10 text-center text-gray-600 text-xs font-mono">No teams yet.</td></tr>
            )}
            {rows.map((t, i) => {
              const top4 = i < 4;
              return (
                <tr key={t.id} className={`border-b border-gray-900/60 ${top4 ? 'bg-amber-500/[0.06]' : ''}`}>
                  <td className="px-5 py-3">
                    <span className={`inline-flex h-7 w-7 items-center justify-center rounded-lg text-xs font-black ${
                      top4 ? 'bg-amber-500/15 border border-amber-500/40 text-amber-400' : 'bg-gray-900 border border-gray-800 text-gray-500'}`}>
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
                    {t.points}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="text-[11px] text-gray-600 flex items-center gap-1.5">
        <Shield className="h-3.5 w-3.5" /> Admin view — full RLS access even when player leaderboard visibility is off.
      </p>
    </div>
  );
}
