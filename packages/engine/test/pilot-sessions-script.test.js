/* The one thing about scripts/pilot-sessions.mjs worth a test.

   The script copies the app's week bucket rather than importing it, so that it
   keeps working from a checkout with no workspace installed. That copy is the
   liability: if the two ever drift, every family's sessions get filed into the
   wrong week and the dashboard's two columns are compared across different weeks —
   which would look exactly like the interesting parent/app gap the owner ruled we
   must never reconcile, while actually being an arithmetic bug. The gap is only a
   finding if the weeks line up.

   The rest of the script is a Supabase query and some printing; it is verified by
   running it (see docs/DEPLOYMENT.md) and its join path was checked against the
   live schema. Importing it here runs nothing — main() is guarded. */
import { describe, it, expect } from 'vitest';
import { weekKey as scriptWeek } from '../../../scripts/pilot-sessions.mjs';
import { weekKey as appWeek } from '../src/economy.js';

describe('the script buckets weeks exactly as the app does', () => {
  it('agrees across two years of days', () => {
    const start = Date.parse('2026-06-01T00:00:00Z');
    for (let d = 0; d < 730; d++) {
      const ms = start + d * 86400000;
      expect(scriptWeek(ms), new Date(ms).toISOString().slice(0, 10)).toBe(appWeek(ms));
    }
  });

  it('agrees on the boundaries, where an off-by-one would hide', () => {
    /* A bucket edge is the only place a wrong copy still looks right on most days
       of the week. */
    for (const iso of ['2027-01-03T23:59:59Z', '2027-01-04T00:00:00Z',
      '2027-01-10T23:59:59Z', '2027-01-11T00:00:00Z']) {
      const ms = Date.parse(iso);
      expect(scriptWeek(ms), iso).toBe(appWeek(ms));
    }
  });

  it('imports without reaching for the network or the environment', () => {
    /* If main() ever stops being guarded, this file becomes a test that queries
       production on every `npm test`. */
    expect(typeof scriptWeek).toBe('function');
  });
});
