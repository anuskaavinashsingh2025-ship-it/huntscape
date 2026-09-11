import { createClient } from '@supabase/supabase-js';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { loadEnv } from './_env.mjs';

const env = loadEnv();
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth:{persistSession:false} });

function pdftext(file, layout=true) {
  const args = layout ? ['-layout', file, '-'] : [file, '-'];
  return execFileSync('pdftotext', args, { encoding:'utf8' });
}
const clean = s => s.replace(/[^\x20-\x7E]/g,'').trim();  // strip zero-width etc.

// --- POLYBIUS: "N. WORD dd dd dd ..." → Q = digits, A = word ---
function parsePolybius() {
  const out = [];
  for (const raw of pdftext('POLYBIUS.pdf').split('\n')) {
    const line = clean(raw);
    const m = line.match(/^(\d+)\.\s*([A-Za-z]+)\s+([\d ]+)$/);
    if (m) out.push({ n:+m[1], title:`Polybius #${m[1].padStart(2,'0')}`, description:m[3].replace(/\s+/g,' ').trim(), answer:m[2] });
  }
  return out;
}
// --- BASE64: "N   Phrase   Base64" (columns) → Q = base64, A = phrase ---
function parseBase64() {
  const out = [];
  for (const raw of pdftext('base64_ques.pdf').split('\n')) {
    const line = clean(raw);
    const cols = line.split(/\s{2,}/).map(s=>s.trim()).filter(Boolean);
    if (cols.length < 3) continue;
    if (!/^\d+$/.test(cols[0])) continue;            // skip header row
    const n = cols[0], b64 = cols[cols.length-1], phrase = cols.slice(1,-1).join(' ');
    out.push({ n:+n, title:`Base64 #${n.padStart(2,'0')}`, description:b64, answer:phrase });
  }
  return out;
}

// --- ASCII (a.txt): "word --> dd dd dd" → Q = ascii codes, A = word ---
function parseAscii() {
  const out = [];
  let n = 0;
  for (const raw of readFileSync('a.txt', 'utf8').split('\n')) {
    const m = raw.trim().match(/^([A-Za-z]+)\s*-->\s*([\d ]+)$/);
    if (m) { n++; out.push({ n, title:`ASCII #${String(n).padStart(2,'0')}`, description:m[2].replace(/\s+/g,' ').trim(), answer:m[1] }); }
  }
  return out;
}

// --- MORSE (scripts/morse.csv from Huntscape questions.xlsx): Q = Morse of the
//     dialog, A = movie name. The sheet's Morse column was a dead formula, so we
//     regenerate it here. ---
const MORSE = {A:'.-',B:'-...',C:'-.-.',D:'-..',E:'.',F:'..-.',G:'--.',H:'....',I:'..',J:'.---',K:'-.-',L:'.-..',M:'--',N:'-.',O:'---',P:'.--.',Q:'--.-',R:'.-.',S:'...',T:'-',U:'..-',V:'...-',W:'.--',X:'-..-',Y:'-.--',Z:'--..','0':'-----','1':'.----','2':'..---','3':'...--','4':'....-','5':'.....','6':'-....','7':'--...','8':'---..','9':'----.'};
const toMorse = t => t.toUpperCase().split(/\s+/).filter(Boolean)
  .map(w => w.split('').map(c => MORSE[c] || '').filter(Boolean).join(' '))
  .filter(Boolean).join(' / ');
// only clear typos fixed; everything else trimmed as-is
const MOVIE_FIX = { 'Pushapa':'Pushpa','Race Guram':'Race Gurram','Their':'Theri','Shole':'Sholay','Mr . India':'Mr. India','Gully Boys':'Gully Boy','bahubali':'Baahubali','3 idiots':'3 Idiots','Bhool bhulaiya':'Bhool Bhulaiyaa' };
const cleanMovie = m => (MOVIE_FIX[m] || m).trim();
function parseCsvLine(line) {
  const out=[]; let cur='', q=false;
  for (let i=0;i<line.length;i++) { const c=line[i];
    if (q) { if (c==='"') { if (line[i+1]==='"') { cur+='"'; i++; } else q=false; } else cur+=c; }
    else { if (c===',') { out.push(cur); cur=''; } else if (c==='"') q=true; else cur+=c; } }
  out.push(cur); return out;
}
function parseMorse() {
  const out=[];
  for (const line of readFileSync('scripts/morse.csv','utf8').split('\n')) {
    if (!line.trim()) continue;
    const cols = parseCsvLine(line);
    if (cols.length < 3 || !/^\d+$/.test(cols[0].trim())) continue;
    const sno = cols[0].trim(), movie = cleanMovie(cols[1].trim()), morse = toMorse(cols[2].trim());
    if (morse) out.push({ n:+sno, title:`Morse #${sno.padStart(2,'0')}`, description:morse, answer:movie });
  }
  return out;
}

const poly = parsePolybius();
const b64 = parseBase64();
const ascii = parseAscii();
const morse = parseMorse();
console.log(`parsed: polybius=${poly.length}, base64=${b64.length}, ascii=${ascii.length}, morse=${morse.length}`);
console.log('morse movie answers:', morse.map(q=>q.answer).join(', '));
const all = [...poly, ...b64, ...ascii, ...morse];
if ([poly,b64,ascii,morse].some(a=>a.length!==40)) { console.error('EXPECTED 40 each — aborting'); process.exit(1); }

// event id
const { data: ev } = await sb.from('events').select('id').limit(1).single();
const eventId = ev.id;

// idempotency: skip titles already present
const titles = all.map(q=>q.title);
const { data: existing } = await sb.from('challenges').select('title').in('title', titles);
const have = new Set((existing||[]).map(r=>r.title));
const toAdd = all.filter(q=>!have.has(q.title));
console.log(`already present: ${have.size}, to insert: ${toAdd.length}`);

if (toAdd.length) {
  const { data: ins, error } = await sb.from('challenges')
    .insert(toAdd.map(q=>({ event_id:eventId, title:q.title, description:q.description, points:100, repetition:false })))
    .select('id,title');
  if (error) { console.error('challenge insert error:', error.message); process.exit(1); }
  const idByTitle = new Map(ins.map(r=>[r.title, r.id]));
  const sols = toAdd.map(q=>({ challenge_id:idByTitle.get(q.title), correct_answer:q.answer }));
  const { error: se } = await sb.from('challenge_solutions').insert(sols);
  if (se) { console.error('solution insert error:', se.message); process.exit(1); }
  console.log(`inserted ${ins.length} challenges + solutions`);
}

const { count } = await sb.from('challenges').select('*',{count:'exact',head:true});
console.log(`total challenges now: ${count}`);
console.log('sample:', toAdd.slice(0,2).map(q=>`${q.title}: "${q.description.slice(0,24)}..." => ${q.answer}`));
