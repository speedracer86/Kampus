#!/usr/bin/env node
/* The dashboard's missing column (pilot plan §6).
 *
 *   node scripts/pilot-sessions.mjs                 the table, per family per week
 *   node scripts/pilot-sessions.mjs --json          the dashboard's import format
 *   node scripts/pilot-sessions.mjs --from 2027-01-04   number weeks from pilot day 1
 *
 * WHY THIS IS A LOCAL SCRIPT AND NOT A FEATURE. The founder's dashboard needs one
 * number it cannot compute: how many lessons each family's device actually started.
 * Reading that across ten families means reading past row-level security, which
 * needs the service role key — and a service role key in a browser bundle is a
 * total compromise of every family's data, served from a CDN to anyone who opens
 * devtools. There is no version of that which is acceptable, so the key never
 * leaves this machine and this script never ships.
 *
 * It is deliberately read-only: SELECTs and nothing else. A script holding a key
 * that bypasses RLS should not also be able to write, and the narrowest useful
 * shape is the one to give it.
 *
 * THE OTHER COLUMN STAYS HAND-WRITTEN. This fills `appSessions` and must never
 * touch `sessions` — the parent's own count, which the owner ruled is never
 * reconciled with this one. The gap between them is the finding; see
 * packages/engine/src/pilot-log.js. So the import format carries appSessions
 * ALONE, and merging it leaves every hand-typed answer untouched.
 */
import { readFileSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';

const args = process.argv.slice(2);
const JSON_OUT = args.includes('--json');
const FROM = (args[args.indexOf('--from') + 1] || '').match(/^\d{4}-\d{2}-\d{2}$/)
  ? args[args.indexOf('--from') + 1] : null;

/* Read .env by hand rather than adding a dotenv dependency for four lines. The
   file is untracked and stays that way; see .gitignore. */
function env() {
  let raw = '';
  try { raw = readFileSync(new URL('../.env', import.meta.url), 'utf8'); }
  catch { fail('No .env file. This script reads SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY from it.'); }
  const out = {};
  for (const line of raw.split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) out[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
  return out;
}

function fail(msg) {
  console.error(`\n  ${msg}\n`);
  process.exit(1);
}

/* The app's own week bucket, copied rather than imported: this script must keep
   working if it is ever run from a checkout without the workspace installed, and
   four lines of arithmetic are a smaller liability than that. A test asserts it
   still agrees with packages/engine/src/economy.js — a copy that drifts would
   silently file every family's sessions into the wrong week, which is worse than
   the dependency it was avoiding. */
export const weekKey = (ms) => String(Math.floor((ms / 86400000 + 3) / 7));

/* Nothing above this line touches the network, the filesystem or process.exit, so
   the arithmetic can be imported and tested without the script trying to run. */
export async function main() {
const e = env();
if (!e.SUPABASE_URL) fail('SUPABASE_URL is missing from .env');
if (!e.SUPABASE_SERVICE_ROLE_KEY) {
  /* Said plainly, because the key is not in .env yet and a cryptic auth error
     three calls later would send somebody debugging the query instead. */
  fail('SUPABASE_SERVICE_ROLE_KEY is missing from .env.\n'
    + '  Supabase dashboard → Project Settings → API → service_role (secret).\n'
    + '  Paste it into .env as SUPABASE_SERVICE_ROLE_KEY=... — .env is untracked and must stay that way.\n'
    + '  The anon key will not work here: reading across families is exactly what RLS forbids it to do.');
}

const db = createClient(e.SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const { data: rows, error } = await db
  .from('events')
  .select('created_at, student_id, students(display_name, family_id, families(name))')
  .eq('type', 'lesson_start')
  .order('created_at');

if (error) fail(`Supabase said: ${error.message}`);

/* Group by family, then by week. A family with a device that has never synced is
   absent here, which is correct and is NOT a zero — the dashboard renders a blank
   as a blank precisely so this distinction survives. */
const byFamily = new Map();
for (const r of rows || []) {
  const family = r.students?.families?.name || '(unknown family)';
  const wk = weekKey(Date.parse(r.created_at));
  if (!byFamily.has(family)) byFamily.set(family, new Map());
  const weeks = byFamily.get(family);
  weeks.set(wk, (weeks.get(wk) || 0) + 1);
}

/* Pilot week numbers, if a start date was given. Without one the raw bucket keys
   are printed: inventing "week 1" from whenever the first event happens to land
   would quietly renumber every family to its own calendar. */
const startWeek = FROM ? Number(weekKey(Date.parse(`${FROM}T12:00:00Z`))) : null;
const label = (wk) => (startWeek === null ? wk : String(Number(wk) - startWeek + 1));

if (JSON_OUT) {
  /* The dashboard's import format: appSessions ONLY. Nothing here can overwrite a
     hand-typed answer, which is the point. */
  const families = [...byFamily.entries()].map(([family, weeks]) => ({
    family,
    weeks: [...weeks.entries()]
      .sort((a, b) => Number(a[0]) - Number(b[0]))
      .map(([wk, n]) => ({ week: Number(label(wk)), appSessions: n })),
  }));
  console.log(JSON.stringify({ appSessionsOnly: true, families }, null, 2));
} else {
  const names = [...byFamily.keys()].sort();
  if (!names.length) {
    console.log('\n  No lesson_start events yet. Nothing has synced — which is not the same as zero sessions.\n');
    process.exit(0);
  }
  console.log(`\n  lesson_start per family${FROM ? `, weeks numbered from ${FROM}` : ' (raw week buckets)'}\n`);
  for (const name of names) {
    const weeks = [...byFamily.get(name).entries()].sort((a, b) => Number(a[0]) - Number(b[0]));
    console.log(`  ${name}`);
    for (const [wk, n] of weeks) console.log(`    week ${label(wk).padStart(3)} · ${String(n).padStart(4)}`);
  }
  console.log('\n  Type these into the dashboard\u2019s "what the app logged" column, or re-run with --json.');
  console.log('  The parent\u2019s own count is never overwritten by this.\n');
}
}

/* Run only when invoked directly. Imported — by the test that checks the week
   arithmetic — it defines functions and does nothing else. */
if (process.argv[1] && import.meta.url === new URL(`file://${process.argv[1]}`).href) await main();
