/* Every measured event must have something that emits it.

   This exists because six names sat in EVENTS for weeks with no emitter anywhere:
   stand_open, day_closed, approve, earn, snag_shown, field_submitted. A metric
   whose event nobody records does not read "no data" — it reads ZERO, which on a
   parent-facing weekly report is not a gap but a false statement about a kid who
   may have done everything asked of her.

   The vocabulary is a promise to record. This checks the promise is kept, and
   forces anything still unrecorded to be declared here with a reason rather than
   quietly reading zero. */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { EVENTS } from '../src/metrics.js';

const ROOT = new URL('../../../', import.meta.url).pathname;
const SOURCES = ['apps/web/src', 'packages/ui/src'];

/**
 * Names with no emitter yet, each with the reason. Shrinking this list is the
 * point; adding to it requires saying why in the same breath.
 */
const NOT_YET_EMITTED = {
  /* STALE REASON CORRECTED, Dec 2026. The old one said the feature had no screen;
     it has had one for a while (App.jsx, screen === 'field') and writes field_start,
     field_skip and field_done. What is genuinely missing is the SUBMISSION: a
     grown-up confirming she did the thing in the world. field_done is her tapping
     through on the device, which is not the same claim and must not be counted as
     one. Sitting 5's manual entry is where this gets an emitter. */
  field_submitted: 'needs a grown-up confirmation path — sitting 5 manual entry',
  /* break_taken, break_resumed and day_length_chosen graduated in sitting 2 —
     take-a-break and the short-day option both ship. */
  /* Pilot plan §1: Karla's standing order, dismissible in one tap. Sitting 5.
     Worth measuring precisely because dismissal must stay cost-free — if
     dismissals cluster, the order is reading as pressure despite the words. */
  order_dismissed: 'the recurring customer lands in sitting 5 (pilot plan §1)',
};

const files = [];
const walk = (p) => {
  for (const e of readdirSync(p)) {
    const full = join(p, e);
    if (statSync(full).isDirectory()) walk(full);
    else if (/\.(js|jsx)$/.test(e)) files.push(full);
  }
};
SOURCES.forEach(s => walk(join(ROOT, s)));
// Comments and HANDLERS are not emitters. `if (type === 'ask')` reads an event;
// it does not produce one, and counting it let an unrecorded event look covered.
const source = files.map(f => readFileSync(f, 'utf8')).join('\n')
  .replace(/\/\*[\s\S]*?\*\//g, '')
  .replace(/\/\/[^\n]*/g, '')
  .replace(/type\s*===\s*['`][a-z_]+['`]/g, '');

describe('the event vocabulary is a promise to record', () => {
  it('emits every event it claims to measure', () => {
    const missing = Object.values(EVENTS).filter(name => {
      if (NOT_YET_EMITTED[name]) return false;
      /* Emitted as a stored type, through a component's onEvent, or by reference
         to the vocabulary itself. The constant form was invisible here until Dec
         2026, which quietly pushed authors toward the weaker one: a typo in
         'busines_setup_done' is silent and reads zero forever, while a typo in
         EVENTS.BUSINES_SETUP_DONE is undefined at the call site. A guard should not
         penalise the safer spelling. */
      const CONST = Object.keys(EVENTS).find(k => EVENTS[k] === name);
      return !new RegExp(`['\`]${name}['\`]`).test(source)
        && !new RegExp(`EVENTS\\.${CONST}\\b`).test(source);
    });
    expect(missing, `no emitter for: ${missing.join(', ')}`).toEqual([]);
  });

  it('declares anything it cannot record yet, with a reason', () => {
    for (const [name, why] of Object.entries(NOT_YET_EMITTED)) {
      expect(Object.values(EVENTS), `${name} is declared unemitted but is not in EVENTS`).toContain(name);
      expect(why.length, `${name} needs a reason`).toBeGreaterThan(10);
    }
  });

  /* THE REVERSE DIRECTION, and the one that actually bit. Everything above checks
     that each DECLARED name has an emitter. Nothing checked that each EMITTED name
     is declared — so sitting 4 shipped onEvent('business_setup_done') as a bare
     literal, which stored fine, read as nothing, and passed every test here. An
     undeclared event is worse than a missing one: it looks measured. */
  it('emits no event the vocabulary has never heard of', () => {
    /* Scoped to what reaches STORAGE, not to onEvent generally. A component's
       onEvent is also how it hands actions to its host — onEvent('price', 9) asks
       the app to change a price and is never written anywhere — so checking every
       onEvent name flagged 49 UI callbacks and buried the 7 real ones. The event
       log is the thing with a vocabulary; append() is its only door. */
    const known = new Set(Object.values(EVENTS));
    const undeclared = new Set();
    for (const m of source.matchAll(/append\([^;]{0,200}?type:\s*['`]([a-z][a-z0-9_]*)['`]/g))
      if (!known.has(m[1])) undeclared.add(m[1]);
    expect([...undeclared], `emitted but not in EVENTS — report.js will never read `
      + `these: ${[...undeclared].join(', ')}`).toEqual([]);
  });

  it('does not let a name sit in the unemitted list once it IS emitted', () => {
    const stale = Object.keys(NOT_YET_EMITTED).filter(name => new RegExp(`['\`]${name}['\`]`).test(source));
    expect(stale, `emitted now — drop from NOT_YET_EMITTED: ${stale.join(', ')}`).toEqual([]);
  });
});
