import { Target, Image as ImageIcon } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

// ponytail: category is derived from the "Prefix #NN" title convention the seed
// scripts use; anything without " #" (legacy demo Qs) buckets under "Other".
function categoryOf(title: string) {
  const i = title.indexOf(' #');
  return i === -1 ? 'Other' : title.slice(0, i);
}

export default async function AdminChallengesPage() {
  const supabase = await createClient();

  const [{ data: challenges }, { data: solutions }] = await Promise.all([
    supabase.from('challenges').select('id, title, description, points, image_url').order('title'),
    supabase.from('challenge_solutions').select('challenge_id, correct_answer'),
  ]);

  const answerById = new Map<string, string>();
  for (const s of solutions || []) answerById.set(s.challenge_id, s.correct_answer);

  const counts = new Map<string, number>();
  for (const c of challenges || []) {
    const cat = categoryOf(c.title);
    counts.set(cat, (counts.get(cat) || 0) + 1);
  }
  const categories = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const total = challenges?.length || 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white uppercase tracking-wider">Challenge Pool</h1>
        <p className="text-sm text-gray-400">
          {total} challenges in the assignment pool, grouped by cipher type.
        </p>
      </div>

      {/* category summary */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {categories.map(([cat, n]) => (
          <div key={cat} className="glass-card-admin rounded-xl border border-purple-500/20 p-4">
            <div className="text-xs uppercase tracking-wider text-gray-400">{cat}</div>
            <div className="mt-1 text-2xl font-bold text-purple-300">{n}</div>
          </div>
        ))}
      </div>

      {/* full pool */}
      <div className="glass-card-admin rounded-2xl border border-purple-500/20 overflow-x-auto">
        <table className="w-full text-left min-w-[720px]">
          <thead>
            <tr className="border-b border-purple-500/20 text-xs uppercase tracking-wider text-gray-400">
              <th className="p-3">Type</th>
              <th className="p-3">Title</th>
              <th className="p-3">Prompt</th>
              <th className="p-3">Answer</th>
              <th className="p-3 text-right">Pts</th>
            </tr>
          </thead>
          <tbody>
            {(challenges || []).map((c: any) => (
              <tr key={c.id} className="border-b border-white/5 text-sm hover:bg-white/5">
                <td className="p-3 whitespace-nowrap text-purple-300">{categoryOf(c.title)}</td>
                <td className="p-3 whitespace-nowrap font-medium text-white">
                  <span className="inline-flex items-center gap-1.5">
                    {c.image_url && <ImageIcon className="h-3.5 w-3.5 text-gray-500" />}
                    {c.title}
                  </span>
                </td>
                <td className="p-3 max-w-md truncate text-gray-400" title={c.description}>
                  {c.description}
                </td>
                <td className="p-3 whitespace-nowrap font-mono text-green-300">
                  {answerById.get(c.id) ?? <span className="text-red-400">— no solution —</span>}
                </td>
                <td className="p-3 text-right text-gray-400">{c.points}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {total === 0 && (
          <div className="p-8 text-center text-gray-400">
            <Target className="mx-auto mb-2 h-8 w-8 text-purple-400" />
            No challenges seeded yet. Run <code className="text-purple-300">node scripts/seed-questions.mjs</code>.
          </div>
        )}
      </div>
    </div>
  );
}
