import { createClient } from '@supabase/supabase-js';
import { loadEnv } from './_env.mjs';
const env = loadEnv();
const URL = env.NEXT_PUBLIC_SUPABASE_URL, ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY, SVC = env.SUPABASE_SERVICE_ROLE_KEY;
const admin = createClient(URL, SVC, { auth:{persistSession:false} });
let pass=0, fail=0; const ok=(c,m)=>{(c?pass++:fail++);console.log(`  ${c?'✅':'❌'} ${m}`);};
const cleanup={users:[],teams:[]};
const mkUser=async(email,isAdmin)=>{const{data,error}=await admin.auth.admin.createUser({email,password:'Test!2345',email_confirm:true});if(error)throw error;cleanup.users.push(data.user.id);if(isAdmin)await admin.from('profiles').update({role:'ADMIN'}).eq('id',data.user.id);return data.user.id;};
const jwt=async(email)=>{const c=createClient(URL,ANON,{auth:{persistSession:false}});const{data,error}=await c.auth.signInWithPassword({email,password:'Test!2345'});if(error)throw error;return createClient(URL,ANON,{global:{headers:{Authorization:`Bearer ${data.session.access_token}`}},auth:{persistSession:false}});};

try {
  const {data:ev}=await admin.from('events').select('id').limit(1).single();
  const aEmail=`zzpr-a-${Date.now()}@ex.com`, pEmail=`zzpr-p-${Date.now()}@ex.com`;
  const adminId=await mkUser(aEmail,true); const pId=await mkUser(pEmail,false);
  const adminC=await jwt(aEmail);
  const {data:team}=await admin.from('teams').insert({event_id:ev.id,team_code:'ZZPR'+String(Date.now()).slice(-5),team_name:'ReadTest',status:'ACTIVE'}).select('id').single();
  cleanup.teams.push(team.id);
  await admin.from('team_members').insert({team_id:team.id,user_id:pId,role_in_team:'LEADER'});
  const playerC=await jwt(pEmail);

  // player seeds route + admin serves a question at target
  await playerC.rpc('seed_team_route',{p_team_id:team.id});
  const {data:t1}=await admin.from('teams').select('current_checkpoint_id').eq('id',team.id).single();
  await adminC.rpc('assign_random_question',{p_team_id:team.id,p_checkpoint_id:t1.current_checkpoint_id});

  // --- replicate getChallengeDetailsAction reads AS THE PLAYER ---
  const {data:asgns,error:aerr}=await playerC.from('challenge_assignments')
    .select('id,status,assigned_at,checkpoint_id,challenge_id, challenges(id,title,description,image_url,points)').eq('team_id',team.id);
  ok(!aerr && asgns?.length>=1, `player reads own assignment w/ challenge (${asgns?.length}, err=${aerr?.message||'none'})`);
  ok(asgns?.[0]?.challenges && 'image_url' in asgns[0].challenges, 'challenge row exposes image_url field to player');
  const {data:cps,error:cerr}=await playerC.from('active_checkpoints').select('id,label,display_order');
  ok(!cerr && cps?.length>=1, `player reads active_checkpoints view (${cps?.length})`);
  const {data:tr}=await playerC.from('teams').select('current_checkpoint_id').eq('id',team.id).maybeSingle();
  ok(!!tr?.current_checkpoint_id, 'player reads own current_checkpoint_id (routing target)');

  // before solving: no fragment readable
  const {data:f0}=await playerC.from('fragments').select('sequence,content');
  const before=(f0||[]).length;

  // solve → fragment should become readable to the player
  const chId=asgns[0].challenge_id;
  const {data:ans}=await admin.from('challenge_solutions').select('correct_answer').eq('challenge_id',chId).single();
  const sub=await playerC.rpc('submit_challenge_answer',{p_challenge_id:chId,p_submitted_answer:ans.correct_answer});
  ok(!sub.error && sub.data?.is_correct, 'player submits correct answer');
  const {data:f1}=await playerC.from('fragments').select('sequence,content');
  ok((f1||[]).length===before+1, `player can now read exactly one more fragment (${before}→${(f1||[]).length})`);

  console.log(`\n=== player-read: ${pass} passed, ${fail} failed ===`);
} catch(e){ console.error('HARNESS ERROR:',e.message); }
finally { for(const t of cleanup.teams) await admin.from('teams').delete().eq('id',t); for(const u of cleanup.users) await admin.auth.admin.deleteUser(u); console.log(`(cleaned ${cleanup.teams.length} teams, ${cleanup.users.length} users)`); }
