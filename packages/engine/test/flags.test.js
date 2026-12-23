/* Per-family feature flags, and the rule that makes them safe.
 *
 * §0: "per-family feature flags gate anything that lands mid-pilot, and controls
 * never move for a family mid-stream." The second clause is the one with teeth, and
 * the one a test has to hold, because the natural implementation — read
 * `settings.flags` at render — satisfies the first clause and breaks the second.
 */
import { describe, it, expect } from 'vitest';
import { FLAGS, FLAG_IDS, flagsFor, flagOn, setFlag } from '../src/flags.js';

describe('feature flags', () => {
  it('defaults every flag to off', () => {
    const snap = flagsFor(undefined);
    expect(FLAG_IDS.length).toBeGreaterThan(0);          // not vacuous
    for (const id of FLAG_IDS) expect(snap[id]).toBe(false);
  });

  it('is off for a family with no flags key, and for an empty one', () => {
    for (const settings of [{}, { flags: {} }, { flags: null }, null])
      expect(flagOn(flagsFor(settings), 'one_thing_home')).toBe(false);
  });

  it('is on only for the family that has it', () => {
    expect(flagOn(flagsFor({ flags: { one_thing_home: true } }), 'one_thing_home')).toBe(true);
    expect(flagOn(flagsFor({ flags: { one_thing_home: false } }), 'one_thing_home')).toBe(false);
  });

  it('requires true, not merely truthy', () => {
    /* A dashboard that writes "true", or 1, or "on", must not light up a feature:
       a string is what a form submits, and a flag read loosely is a flag that turns
       itself on by accident. */
    for (const v of ['true', 1, 'on', 'yes', {}, []])
      expect(flagOn(flagsFor({ flags: { one_thing_home: v } }), 'one_thing_home')).toBe(false);
  });

  it('drops a key that is not a declared flag', () => {
    const snap = flagsFor({ flags: { one_thing_home: true, one_thing_hom: true, nonsense: true } });
    expect('one_thing_hom' in snap).toBe(false);   // a dashboard typo is not a flag
    expect('nonsense' in snap).toBe(false);
    expect(flagOn(snap, 'one_thing_hom')).toBe(false);
  });

  it('returns false for an id the code no longer declares', () => {
    /* A flag deleted from FLAGS must stop firing even if the stored settings still
       carry it, or removing a feature leaves it live for whoever had it on. */
    expect(flagOn(flagsFor({ flags: { retired_flag: true } }), 'retired_flag')).toBe(false);
  });

  it('hands back a frozen snapshot, so nothing can flip it mid-session', () => {
    const snap = flagsFor({ flags: { one_thing_home: true } });
    expect(Object.isFrozen(snap)).toBe(true);
    try { snap.one_thing_home = false; } catch { /* strict mode throws; both are fine */ }
    expect(snap.one_thing_home).toBe(true);
  });

  it('setFlag writes without mutating, and ignores an unknown id', () => {
    const before = { flags: { one_thing_home: false }, other: 'kept' };
    const after = setFlag(before, 'one_thing_home', true);
    expect(before.flags.one_thing_home).toBe(false);       // untouched
    expect(after.flags.one_thing_home).toBe(true);
    expect(after.other).toBe('kept');                      // the rest of settings survives
    expect(setFlag(before, 'not_a_flag', true)).toEqual(before);
  });

  it('is read as a session snapshot, never live — the mid-stream rule', async () => {
    /* THE RULE WITH TEETH, and the one every check above misses. Each of them holds
       for a live read of `settings.flags` just as well as for a snapshot, so they
       all stay green while the app happily rearranges a screen under a kid whose
       parent just toggled something in the dashboard. §0: controls never move for a
       family mid-stream.
       The distinction lives at the CALL SITE, not in this module, so this reads the
       call site. A source check is blunt, but the alternative was no check at all on
       the only rule here that can hurt somebody. Caught by mutation: replacing the
       useMemo with a bare `flagsFor(state.settings)` fails this and nothing else. */
    const { readFileSync } = await import('node:fs');
    const { join, dirname } = await import('node:path');
    const { fileURLToPath } = await import('node:url');
    const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
    const app = readFileSync(join(root, 'apps/web/src/App.jsx'), 'utf8');

    const calls = [...app.matchAll(/flagsFor\s*\(/g)];
    expect(calls.length, 'App.jsx does not read flags at all').toBeGreaterThan(0);

    /* Every read must be wrapped in a useMemo with an EMPTY dependency list. A dep
       list containing state is a live read wearing a memo's clothes. */
    const memoised = [...app.matchAll(/useMemo\(\s*\(\)\s*=>\s*flagsFor\([^)]*\)\s*,\s*\[\s*\]\s*\)/g)];
    expect(memoised.length,
      'flagsFor must be read inside useMemo(() => ..., []) — a bare call or a non-empty '
      + 'dep list lets a dashboard toggle move controls under a kid mid-session')
      .toBe(calls.length);
  });

  it('documents every flag it declares', () => {
    /* A flag with no `why` is a flag nobody can decide to remove. */
    for (const id of FLAG_IDS) {
      expect(FLAGS[id].since, `${id} has no date`).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(FLAGS[id].what.length, `${id} has no description`).toBeGreaterThan(20);
      expect(FLAGS[id].why.length, `${id} has no reason`).toBeGreaterThan(40);
    }
  });
});
