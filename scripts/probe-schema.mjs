import { createClient } from '@supabase/supabase-js';
import { loadEnv } from './_env.mjs';
const env = loadEnv();
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth:{persistSession:false} });

async function col(table, cols) {
  const { error } = await sb.from(table).select(cols).limit(1);
  console.log(`  ${table}.(${cols}): ${error ? 'MISSING — '+error.message : 'present'}`);
}
console.log('--- new columns ---');
await col('challenges','image_url,repetition');
await col('teams','current_checkpoint_id');
await col('event_config','time_decay_per_min,min_question_points,fail_penalty,max_rerolls');

console.log('--- new functions (no-mutation existence probe) ---');
for (const fn of ['assign_random_question','reroll_question','fail_checkpoint','seed_team_route','advance_team_route']) {
  const { error } = await sb.rpc(fn, fn==='seed_team_route'||fn==='advance_team_route' ? {p_team_id:'00000000-0000-0000-0000-000000000000'} : {p_team_id:'00000000-0000-0000-0000-000000000000', p_checkpoint_id:'00000000-0000-0000-0000-000000000000'});
  const msg = error ? error.message : '(no error)';
  const exists = !/could not find|does not exist|schema cache/i.test(msg);
  console.log(`  ${fn}: ${exists ? 'EXISTS ('+msg+')' : 'MISSING — '+msg}`);
}
