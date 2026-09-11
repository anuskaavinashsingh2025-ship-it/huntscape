import { createClient } from '@supabase/supabase-js';
import { loadEnv } from './_env.mjs';

const env = loadEnv();
const url = env.NEXT_PUBLIC_SUPABASE_URL;
const svc = env.SUPABASE_SERVICE_ROLE_KEY;
console.log('URL host:', (() => { try { return new URL(url).host } catch { return 'INVALID' } })());
console.log('service key prefix:', svc?.slice(0, 10));

const sb = createClient(url, svc, { auth: { persistSession: false } });
for (const t of ['events','challenges','challenge_solutions','map_checkpoints','teams','fragments','event_config']) {
  const { count, error } = await sb.from(t).select('*', { count: 'exact', head: true });
  console.log(`  ${t}: ${error ? 'ERROR ' + error.message : count + ' rows'}`);
}
