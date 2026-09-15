import { readFileSync, existsSync } from 'node:fs';
export function loadEnv(preferred = '.env.local') {
  const path = existsSync(preferred) ? preferred : (existsSync('.env') ? '.env' : preferred);
  const env = {};
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
  }
  return env;
}
