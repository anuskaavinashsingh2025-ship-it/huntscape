import { createClient } from '@supabase/supabase-js';
import { loadEnv } from './_env.mjs';
const env = loadEnv();
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth:{persistSession:false} });
const { error } = await sb.rpc('fail_checkpoint', { p_team_id:'00000000-0000-0000-0000-000000000000', p_challenge_id:'00000000-0000-0000-0000-000000000000' });
const msg = error ? error.message : '(no error)';
const exists = !/could not find|schema cache/i.test(msg);
console.log(`fail_checkpoint: ${exists ? 'EXISTS ('+msg+')' : 'MISSING — '+msg}`);
