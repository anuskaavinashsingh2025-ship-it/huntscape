// Shared: load .env.local into a plain object (no external deps).
import { readFileSync } from 'node:fs';
export function loadEnv(path = '.env.local') {
  const env = {};
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)=(.*)$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '').trim();
  }
  return env;
}
