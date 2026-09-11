import { createClient } from '@supabase/supabase-js';
import { loadEnv } from './_env.mjs';
const env = loadEnv();
const URL = env.NEXT_PUBLIC_SUPABASE_URL, ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY, SVC = env.SUPABASE_SERVICE_ROLE_KEY;
const admin = createClient(URL, SVC, { auth:{persistSession:false} });

let pass=0, fail=0;
const ok  = (c,m)=>{ (c?pass++:fail++); console.log(`  ${c?'✅':'❌'} ${m}`); };
const uid = ()=>crypto.randomUUID();
const cleanup = { users:[], teams:[] };

async function mkUser(email, isAdmin) {
  const { data, error } = await admin.auth.admin.createUser({ email, password:'Test!2345', email_confirm:true });
  if (error) throw new Error('createUser '+email+': '+error.message);
  const id = data.user.id; cleanup.users.push(id);
  if (isAdmin) await admin.from('profiles').update({ role:'ADMIN' }).eq('id', id);
  return id;
}
async function jwt(email) {
  const c = createClient(URL, ANON, { auth:{persistSession:false} });
  const { data, error } = await c.auth.signInWithPassword({ email, password:'Test!2345' });
  if (error) throw new Error('signIn '+email+': '+error.message);
  return createClient(URL, ANON, { global:{ headers:{ Authorization:`Bearer ${data.session.access_token}` } }, auth:{persistSession:false} });
}

try {
  const { data: ev } = await admin.from('events').select('id').limit(1).single();
  const eventId = ev.id;
  const { data: cps } = await admin.from('map_checkpoints').select('id,display_order').eq('event_id',eventId).order('display_order');
  console.log(`checkpoints in event: ${cps.length}`);

  // --- setup: 2 teams, 1 admin, 2 players (leaders) ---
  const adminId = await mkUser(`zztest-admin-${Date.now()}@example.com`, true);
  const adminC = await jwt((await admin.auth.admin.getUserById(adminId)).data.user.email);

  async function mkTeam(code) {
    const { data, error } = await admin.from('teams').insert({ event_id:eventId, team_code:code, team_name:code, status:'ACTIVE' }).select('id').single();
    if (error) throw new Error('team '+code+': '+error.message); cleanup.teams.push(data.id); return data.id;
  }
  const tA = await mkTeam('ZZTESTA'+String(Date.now()).slice(-5));
  const tB = await mkTeam('ZZTESTB'+String(Date.now()).slice(-5));
  const pAid = await mkUser(`zztest-pa-${Date.now()}@example.com`, false);
  const pBid = await mkUser(`zztest-pb-${Date.now()}@example.com`, false);
  await admin.from('team_members').insert({ team_id:tA, user_id:pAid, role_in_team:'LEADER' });
  await admin.from('team_members').insert({ team_id:tB, user_id:pBid, role_in_team:'LEADER' });
  const pAC = await jwt((await admin.auth.admin.getUserById(pAid)).data.user.email);
  const pBC = await jwt((await admin.auth.admin.getUserById(pBid)).data.user.email);

  const targetOf = async t => (await admin.from('teams').select('current_checkpoint_id').eq('id',t).single()).data.current_checkpoint_id;

  console.log('\n[1] routing seed');
  await pAC.rpc('seed_team_route', { p_team_id:tA });
  await pBC.rpc('seed_team_route', { p_team_id:tB });
  const gA = await targetOf(tA), gB = await targetOf(tB);
  ok(!!gA && !!gB, `both teams seeded a start place (A=${gA?.slice(0,8)}, B=${gB?.slice(0,8)})`);

  console.log('\n[2] assign at target + routing gate');
  const wrongCp = cps.find(c=>c.id!==gA).id;
  const rWrong = await adminC.rpc('assign_random_question', { p_team_id:tA, p_checkpoint_id:wrongCp });
  ok(!!rWrong.error && /not currently routed/.test(rWrong.error.message), 'assign at WRONG place rejected');
  const rA = await adminC.rpc('assign_random_question', { p_team_id:tA, p_checkpoint_id:gA });
  const rB = await adminC.rpc('assign_random_question', { p_team_id:tB, p_checkpoint_id:gB });
  ok(!rA.error && !rB.error, `assign at correct place ok (A q=${rA.data?.challenge_id?.slice(0,8)}, B q=${rB.data?.challenge_id?.slice(0,8)})`);
  ok(rA.data?.challenge_id !== rB.data?.challenge_id, 'two teams got DIFFERENT questions (global no-repeat)');
  const rA2 = await adminC.rpc('assign_random_question', { p_team_id:tA, p_checkpoint_id:gA });
  ok(rA2.data?.challenge_id === rA.data?.challenge_id, 'double-assign is idempotent (no 2nd question burned)');

  console.log('\n[3] reroll cap + clock preserved');
  const clock0 = (await admin.from('challenge_assignments').select('assigned_at').eq('team_id',tA).eq('checkpoint_id',gA).order('assigned_at').limit(1).single()).data.assigned_at;
  const rr1 = await adminC.rpc('reroll_question', { p_team_id:tA, p_checkpoint_id:gA });
  const rr2 = await adminC.rpc('reroll_question', { p_team_id:tA, p_checkpoint_id:gA });
  const rr3 = await adminC.rpc('reroll_question', { p_team_id:tA, p_checkpoint_id:gA });
  ok(!rr1.error && !rr2.error, 'first 2 rerolls succeed');
  ok(!!rr3.error && /No rerolls left/.test(rr3.error.message), '3rd reroll rejected (cap=2)');
  const skipped = (await admin.from('challenge_assignments').select('id',{count:'exact',head:true}).eq('team_id',tA).eq('checkpoint_id',gA).eq('status','SKIPPED')).count;
  ok(skipped===2, `exactly 2 SKIPPED rows (${skipped})`);
  const clock1 = (await admin.from('challenge_assignments').select('assigned_at').eq('team_id',tA).eq('checkpoint_id',gA).order('assigned_at').limit(1).single()).data.assigned_at;
  ok(clock0===clock1, 'checkpoint clock (MIN assigned_at) unchanged across rerolls');

  console.log('\n[4] submit correct → time-decay score + fragment + advance');
  // backdate the clock 10 min to exercise decay: 100 - 5*10 = 50
  await admin.from('challenge_assignments').update({ assigned_at:new Date(Date.now()-10*60000).toISOString() }).eq('team_id',tA).eq('checkpoint_id',gA);
  const curA = (await admin.from('challenge_assignments').select('challenge_id').eq('team_id',tA).eq('checkpoint_id',gA).in('status',['UNLOCKED','IN_PROGRESS']).single()).data.challenge_id;
  const ansA = (await admin.from('challenge_solutions').select('correct_answer').eq('challenge_id',curA).single()).data.correct_answer;
  const wrong = await pAC.rpc('submit_challenge_answer', { p_challenge_id:curA, p_submitted_answer:'definitely-wrong' });
  ok(!wrong.error && wrong.data?.is_correct===false, 'wrong answer accepted, not correct, no auto-fail');
  const sub = await pAC.rpc('submit_challenge_answer', { p_challenge_id:curA, p_submitted_answer:ansA });
  ok(!sub.error && sub.data?.is_correct===true, 'correct answer solves');
  ok(sub.data?.points_awarded===50, `time-decay points = 50 for 10min (got ${sub.data?.points_awarded})`);
  const fragA = (await admin.from('team_fragments').select('fragment_key',{count:'exact',head:true}).eq('team_id',tA)).count;
  ok(fragA>=1, `fragment revealed for team A (${fragA})`);
  const advA = await targetOf(tA);
  ok(!!advA && advA!==gA, `route advanced to a new place (${advA?.slice(0,8)})`);

  console.log('\n[5] admin fail → fragment + penalty + advance');
  const curB = (await admin.from('challenge_assignments').select('challenge_id').eq('team_id',tB).eq('checkpoint_id',gB).in('status',['UNLOCKED','IN_PROGRESS']).single()).data.challenge_id;
  const failR = await adminC.rpc('fail_checkpoint', { p_team_id:tB, p_challenge_id:curB });
  ok(!failR.error && failR.data?.penalty>0, `fail applied penalty=${failR.data?.penalty}`);
  const penB = (await admin.from('penalties').select('id',{count:'exact',head:true}).eq('team_id',tB)).count;
  const fragB = (await admin.from('team_fragments').select('fragment_key',{count:'exact',head:true}).eq('team_id',tB)).count;
  ok(penB>=1 && fragB>=1, `penalty row (${penB}) + fragment revealed (${fragB}) on fail`);
  const advB = await targetOf(tB);
  ok(!!advB && advB!==gB, 'team B route advanced after fail');

  console.log('\n[6] concurrency: two simultaneous assigns claim different questions');
  // team B now at advB; give A a fresh target too and fire both at once
  const gA2 = await targetOf(tA);
  const [cx,cy] = await Promise.all([
    adminC.rpc('assign_random_question',{p_team_id:tA,p_checkpoint_id:gA2}),
    adminC.rpc('assign_random_question',{p_team_id:tB,p_checkpoint_id:advB}),
  ]);
  ok(!cx.error && !cy.error && cx.data?.challenge_id!==cy.data?.challenge_id, 'concurrent claims → distinct questions (SKIP LOCKED)');

  console.log(`\n=== ${pass} passed, ${fail} failed ===`);
} catch (e) {
  console.error('\nHARNESS ERROR:', e.message);
} finally {
  // teardown
  for (const t of cleanup.teams) await admin.from('teams').delete().eq('id', t);
  for (const u of cleanup.users) await admin.auth.admin.deleteUser(u);
  console.log(`(cleaned up ${cleanup.teams.length} teams, ${cleanup.users.length} users)`);
}
