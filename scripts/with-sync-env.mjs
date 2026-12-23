#!/usr/bin/env node
/* Run a command with the app configured the way PRODUCTION is configured.
 *
 *   node scripts/with-sync-env.mjs npm run test:webapp
 *
 * WHY THIS EXISTS, which is the whole point. `SYNC_ON` in apps/web/src/supabase.js
 * is a BUILD-TIME constant:
 *
 *   export const SYNC_ON = (import.meta.env?.VITE_SYNC || 'off') === 'on' && ...
 *
 * With VITE_SYNC unset — which is every local build and therefore every gauntlet
 * run — Rollup proves it false, deletes the unreachable half of client(), and drops
 * @supabase/supabase-js entirely. The bundle families actually get is 940,433 bytes;
 * the bundle every test has ever loaded is 696,793. The 244KB difference is the
 * whole auth and sync seam: createClient, GoTrueClient, PostgrestClient, realtime.
 *
 * So a crash on load in that seam — a bad detectSessionInUrl, a storage exception
 * behind persistSession, anything — would reach every pilot parent and could not
 * have been caught by a green gauntlet. Found 23 Dec 2026 by comparing the deployed
 * bundle's hash against a local build of the same commit, which is exactly what the
 * hash check was asked for.
 *
 * Credentials come from the untracked .env and are mapped to the VITE_ names Pages
 * sets. Nothing is printed and nothing is written.
 */
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const raw = (() => {
  try { return readFileSync(new URL('../.env', import.meta.url), 'utf8'); }
  catch { return ''; }
})();

const env = {};
for (const line of raw.split('\n')) {
  const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
  if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
}

const url = env.SUPABASE_URL || '';
const key = env.SUPABASE_PUBLISHABLE_KEY || env.SUPABASE_ANON_KEY || '';
if (!url || !key) {
  console.error('\n  .env needs SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to build the way production builds.\n'
    + '  Without them this would just rebuild the sync-OFF bundle and quietly prove nothing.\n');
  process.exit(1);
}

const [cmd, ...args] = process.argv.slice(2);
if (!cmd) { console.error('\n  Give it a command, e.g. npm run test:webapp\n'); process.exit(2); }

const r = spawnSync(cmd, args, {
  stdio: 'inherit',
  env: { ...process.env, VITE_SYNC: 'on', VITE_SUPABASE_URL: url, VITE_SUPABASE_KEY: key },
});
process.exit(r.status ?? 1);
