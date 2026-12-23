#!/usr/bin/env node
/* Is the built bundle the one we think we just built?
 *
 *   node scripts/check-bundle.mjs              report
 *   node scripts/check-bundle.mjs --expect-sync   exit 1 unless the sync seam is in it
 *
 * THE FAILURE THIS EXISTS TO PREVENT is the one that hid for a month: a green
 * `test:webapp:sync` that quietly built the sync-OFF bundle and proved nothing. The
 * flag is a build-time constant, so a missing env var does not error — it silently
 * deletes 244KB of auth and sync code and every test still passes, against an app no
 * family will ever run. An absent thing satisfies every assertion you forget to make
 * about it.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const DIST = new URL('../apps/web/dist/assets/', import.meta.url).pathname;
const EXPECT_SYNC = process.argv.includes('--expect-sync');

let file;
try {
  file = readdirSync(DIST).find(f => /^index-.*\.js$/.test(f));
} catch { 
  console.error('\n  No build in apps/web/dist. Run a build first.\n');
  process.exit(1);
}
if (!file) { console.error('\n  No index-*.js in apps/web/dist/assets.\n'); process.exit(1); }

const path = join(DIST, file);
const src = readFileSync(path, 'utf8');
const bytes = statSync(path).size;

/* Named from the inside of @supabase/supabase-js rather than from its package name,
   because the package name appears in comments and sourcemap hints that survive in
   a bundle which does not actually include the client. */
const MARKERS = ['GoTrueClient', 'PostgrestClient'];
const present = MARKERS.filter(m => src.includes(m));
const hasSync = present.length === MARKERS.length;

console.log(`\n  ${file} · ${bytes.toLocaleString()} bytes`);
console.log(`  auth/sync seam: ${hasSync ? 'present' : 'absent'}${present.length && !hasSync ? ` (partial: ${present.join(', ')})` : ''}`);
console.log(hasSync
  ? '  This is the shape families receive.\n'
  : '  This is the local-only shape. Production is NOT this — see scripts/with-sync-env.mjs.\n');

if (EXPECT_SYNC && !hasSync) {
  console.error('  Expected the production shape and got the local-only one. The VITE_ vars did not\n'
    + '  reach the build, so whatever just passed was testing the wrong bundle.\n');
  process.exit(1);
}
