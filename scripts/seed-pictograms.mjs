import { createClient } from '@supabase/supabase-js';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { loadEnv } from './_env.mjs';

const env = loadEnv();
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth:{persistSession:false} });
const PICS = process.env.OUTDIR || '/tmp/claude-1000/-home-bartmoss/caa6c7e5-9939-49be-a0be-f1dbcf27da0e/scratchpad/pics';
const BUCKET = 'question-images';

// normalize answers for exact-match grading
const norm = s => s.replace(/[‘’]/g,"'").replace(/[“”]/g,'"').replace(/\.\s*$/,'').replace(/\s+/g,' ').trim();

// answers from the PDF, in order
const txt = execFileSync('pdftotext', ['pictogram.pdf','-'], { encoding:'utf8' });
const answers = [];
for (const line of txt.split('\n')) {
  const m = line.match(/^Answer:\s*(.+\S)\s*$/);
  if (m) answers.push(norm(m[1]));
}
console.log(`parsed ${answers.length} answers`);
if (answers.length !== 40) { console.error('expected 40 answers — aborting'); process.exit(1); }

// bucket
const { data: buckets } = await sb.storage.listBuckets();
if (!buckets.some(b=>b.name===BUCKET)) {
  const { error } = await sb.storage.createBucket(BUCKET, { public:true });
  if (error) { console.error('createBucket:', error.message); process.exit(1); }
  console.log(`created public bucket ${BUCKET}`);
} else console.log(`bucket ${BUCKET} exists`);

const { data: ev } = await sb.from('events').select('id').limit(1).single();
const eventId = ev.id;

// idempotency by title
const titles = Array.from({length:40}, (_,i)=>`Pictogram #${String(i+1).padStart(2,'0')}`);
const { data: existing } = await sb.from('challenges').select('title').in('title', titles);
const have = new Set((existing||[]).map(r=>r.title));

let added = 0;
for (let i=1;i<=40;i++) {
  const title = `Pictogram #${String(i).padStart(2,'0')}`;
  if (have.has(title)) continue;
  const path = `pictograms/${String(i).padStart(2,'0')}.png`;
  const buf = readFileSync(`${PICS}/pictogram_${String(i).padStart(2,'0')}.png`);
  const up = await sb.storage.from(BUCKET).upload(path, buf, { contentType:'image/png', upsert:true });
  if (up.error) { console.error(`upload ${i}:`, up.error.message); process.exit(1); }
  const publicUrl = sb.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
  const { data: ch, error: ce } = await sb.from('challenges')
    .insert({ event_id:eventId, title, description:'Solve the rebus — what phrase does the picture spell?', image_url:publicUrl, points:100, repetition:false })
    .select('id').single();
  if (ce) { console.error(`challenge ${i}:`, ce.message); process.exit(1); }
  const { error: se } = await sb.from('challenge_solutions').insert({ challenge_id:ch.id, correct_answer:answers[i-1] });
  if (se) { console.error(`solution ${i}:`, se.message); process.exit(1); }
  added++;
}
console.log(`added ${added} pictogram challenges (skipped ${have.size} existing)`);
const { count } = await sb.from('challenges').select('*',{count:'exact',head:true});
const { count: withImg } = await sb.from('challenges').select('*',{count:'exact',head:true}).not('image_url','is',null);
console.log(`total challenges: ${count}, with images: ${withImg}`);
console.log('answers sample:', answers.slice(0,6).join(' | '));
