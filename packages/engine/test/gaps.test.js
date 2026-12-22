/* The guardrails for the pilot-path gap generators (pilot plan §4).

   A declaration nobody checks is a comment. Each generator states its operand
   ranges, its operations, whether decimals and remainders are permitted and what
   business state it may read, and every one of those claims is held to here —
   because the failure mode is not a crash, it is a question that is quietly wrong
   for a seven-year-old and looks fine to the adult reading the diff. */

import { describe, it, expect } from 'vitest';
import {
  GAPS, PILOT_GAPS, REQUIRED_DECLARATIONS, FACT_FAMILIES,
  buildGap, sceneFrom, spokenMatchesDisplayed, numbersIn,
} from '../src/gaps.js';
import { hasGenerator, problemsForSkill } from '../src/skill-index.js';

/* A business whose live numbers are exactly the ones the context rule forbids in an
   introduction: two-decimal money and an awkward thirteen. If any of these leak into
   a generated question, the rule is broken and these tests say so. */
const LIVE = {
  name: "Talia's Lemonade", unit: 'cup', unitPlural: 'cups',
  pricePerCup: 3.75, meanCups: 13, yesterdayRevenue: 48.75, kredits: 237,
};
const LIVE_NUMBERS = [3.75, 13, 48.75, 237];

/** Deterministic draws, so a failure is reproducible rather than a story. */
const seq = (...vals) => { let i = 0; return () => vals[i++ % vals.length]; };

describe('the declaration contract', () => {
  it('is complete for every generator', () => {
    for (const key of PILOT_GAPS) {
      const d = GAPS[key].declares;
      for (const field of REQUIRED_DECLARATIONS) {
        expect(d, `${key} is missing a declaration`).toHaveProperty(field);
        expect(d[field], `${key}.${field} is undefined`).toBeDefined();
      }
    }
  });

  it('closes exactly the four pilot-path gaps and no others', () => {
    /* Scope is a feature. "Nothing else" is in the plan because a sixth generator
       built in December is a sixth generator nobody tested with a real kid. */
    expect([...PILOT_GAPS].sort()).toEqual(
      ['divAsSharing', 'equalGroups', 'familySequencedFacts', 'mulAsRepeatedAdd']);
  });

  it('names prerequisites that are real skills', () => {
    for (const key of PILOT_GAPS)
      for (const pre of GAPS[key].declares.prerequisites)
        expect(PILOT_GAPS.includes(pre) || hasGenerator(pre), `${key} needs ${pre}`).toBe(true);
  });

  it('carries a Common Core standard, not a made-up code', () => {
    for (const key of PILOT_GAPS)
      expect(GAPS[key].primary).toMatch(/^3\.(OA|NBT|NF)\.[A-C]\.\d/);
  });
});

describe('the context rule', () => {
  it('never puts a naked number on screen', () => {
    /* "No new concept without a meaningful context." A question that is only digits
       and an operator is the thing this rule exists to forbid. */
    for (const key of PILOT_GAPS)
      for (let i = 0; i < 50; i++) {
        const q = buildGap(key, { business: LIVE, familyIndex: i % 5 });
        expect(q.q.replace(/[\d\s+×÷=.-]/g, ''), `${key}: ${q.q}`).not.toBe('');
      }
  });

  it('chooses numbers for instruction, never from live state', () => {
    /* The heart of it. Her real price is $3.75 and her real average is 13 cups; a
       first meeting with multiplication cannot carry either. Run every generator
       against that state many times and assert none of those figures appears. */
    for (const key of PILOT_GAPS)
      for (let i = 0; i < 200; i++) {
        const q = buildGap(key, { business: LIVE, familyIndex: i % 5 });
        const shown = [...numbersIn(q.q), ...numbersIn(q.say)];
        for (const live of LIVE_NUMBERS)
          expect(shown, `${key} leaked ${live}: ${q.q} / ${q.say}`).not.toContain(live);
      }
  });

  it('keeps operands inside the declared ranges', () => {
    for (let i = 0; i < 200; i++) {
      const eg = buildGap('equalGroups', { business: LIVE });
      const [groups, per] = eg.source.numbers;
      expect(groups).toBeGreaterThanOrEqual(2); expect(groups).toBeLessThanOrEqual(6);
      expect(per).toBeGreaterThanOrEqual(2); expect(per).toBeLessThanOrEqual(6);

      const ds = buildGap('divAsSharing', { business: LIVE });
      const [total, shares] = ds.source.numbers;
      expect(shares).toBeGreaterThanOrEqual(2); expect(shares).toBeLessThanOrEqual(6);
      expect(total).toBeLessThanOrEqual(36);
    }
  });

  it('reads nouns from the business and nothing else', () => {
    /* sceneFrom is the whole enforcement: a generator handed the scene has no live
       quantity available to reach for, so the rule cannot be forgotten at a call
       site. If a price ever appears on a scene, this fails. */
    const scene = sceneFrom(LIVE);
    expect(scene.unitPlural).toBe('cups');
    expect(scene).not.toHaveProperty('pricePerCup');
    expect(scene).not.toHaveProperty('meanCups');
    expect(Object.values(scene).some(v => typeof v === 'number')).toBe(false);
  });

  it('uses her own words when she has them', () => {
    const q = buildGap('equalGroups', { business: { unit: 'bag', unitPlural: 'bags', holderPlural: 'shelves' } });
    expect(q.q).toContain('bags');
    expect(q.q).toContain('shelves');
  });
});

describe('what the declarations forbid', () => {
  it('produces no decimals anywhere', () => {
    for (const key of PILOT_GAPS)
      for (let i = 0; i < 100; i++) {
        const q = buildGap(key, { business: LIVE, familyIndex: i % 5 });
        expect(GAPS[key].declares.decimals).toBe(false);
        for (const n of [...numbersIn(q.q), ...numbersIn(q.say), Number(q.ans)])
          expect(Number.isInteger(n), `${key} produced ${n}`).toBe(true);
      }
  });

  it('never leaves a remainder in division', () => {
    /* Declared `remainders: false`, and it has to be true in the arithmetic: a
       remainder is a second idea, and meeting two at once is how the first is lost. */
    for (let i = 0; i < 300; i++) {
      const q = buildGap('divAsSharing', { business: LIVE });
      const [total, shares] = q.source.numbers;
      expect(total % shares, `${total} ÷ ${shares} leaves a remainder`).toBe(0);
      expect(Number(q.ans)).toBe(total / shares);
    }
  });

  it('offers no distractor that is secretly right, or negative', () => {
    for (const key of PILOT_GAPS)
      for (let i = 0; i < 100; i++) {
        const q = buildGap(key, { business: LIVE, familyIndex: i % 5 });
        expect(q.wrongs).not.toContain(q.ans);
        for (const w of q.wrongs) expect(Number(w), `${key}: ${w}`).toBeGreaterThan(0);
      }
  });
});

describe('the frozen record', () => {
  it('does not rewrite itself when she renames her stand mid-question', () => {
    const biz = { name: 'Old', unit: 'cup', unitPlural: 'cups' };
    const q = buildGap('equalGroups', { business: biz });
    const before = q.q;
    biz.name = 'New'; biz.unitPlural = 'jars';
    expect(q.q).toBe(before);
    expect(q.source.scene.unitPlural).toBe('cups');
  });

  it('is frozen, so nothing downstream can edit the evidence', () => {
    const q = buildGap('divAsSharing', { business: LIVE });
    expect(Object.isFrozen(q.source)).toBe(true);
    expect(Object.isFrozen(q.source.scene)).toBe(true);
    expect(Object.isFrozen(q.source.numbers)).toBe(true);
  });

  it('records the operands that built the problem', () => {
    const q = buildGap('equalGroups', { business: LIVE, rand: seq(4, 3) });
    expect(q.source.numbers).toEqual([4, 3]);
    expect(q.ans).toBe('12');
    expect(q.q).toContain('4 trays');
    expect(q.q).toContain('3 cups');
  });
});

describe('the fallback scene', () => {
  it('is deterministic — a kid with no business gets the same scene every time', () => {
    const a = sceneFrom(null), b = sceneFrom(undefined), c = sceneFrom(null);
    expect(a).toEqual(b); expect(b).toEqual(c);
    expect(a.fallback).toBe(true);
  });

  it('still produces a scened question with no business at all', () => {
    for (const key of PILOT_GAPS) {
      const q = buildGap(key, { business: null });
      expect(q.q).toMatch(/[a-z]/);
      expect(q.source.scene.fallback).toBe(true);
    }
  });
});

describe('the release blocker: spoken quantities match displayed ones', () => {
  it('holds for every generator across many draws, with and without a business', () => {
    /* "A kid seeing 12 while Hope says 16 ships nothing." This caught a real
       mismatch in mulAsRepeatedAdd on its first run — the spoken line named a group
       count that appeared nowhere on screen. */
    for (const key of PILOT_GAPS)
      for (let i = 0; i < 300; i++) {
        const q = buildGap(key, { business: i % 2 ? LIVE : null, familyIndex: i % 5 });
        const m = spokenMatchesDisplayed(q);
        expect(m.ok, `${key} says ${m.missing.join(', ')} but shows ${m.displayed.join(', ')} — "${q.say}" / "${q.q}"`).toBe(true);
      }
  });

  it('catches a mismatch rather than waving it through', () => {
    /* The check has to be able to fail, or it is decoration. */
    const q = buildGap('equalGroups', { business: LIVE, rand: seq(4, 3) });
    const broken = { ...q, say: 'You have 4 trays and 9 cups on each one.' };
    const m = spokenMatchesDisplayed(broken);
    expect(m.ok).toBe(false);
    expect(m.missing).toContain(9);
  });

  it('allows the display to carry figures the voice does not say', () => {
    /* Direction matters: steps and answer choices legitimately hold numbers the
       intro line never mentions. Only the reverse is a bug. */
    const q = buildGap('equalGroups', { business: LIVE, rand: seq(4, 3) });
    expect(spokenMatchesDisplayed({ ...q, q: `${q.q} — and 99 more` }).ok).toBe(true);
  });
});

describe('fact families run in sequence', () => {
  it('follows the authored order, not a random draw', () => {
    /* The ORDER is the pedagogy: friendly families first, each later one built from
       a fact she already owns. A random family is practice for a kid who is already
       fluent and noise for the one this generator exists for. */
    expect(FACT_FAMILIES).toEqual([2, 5, 10, 3, 4]);
    FACT_FAMILIES.forEach((family, i) => {
      const q = buildGap('familySequencedFacts', { business: LIVE, familyIndex: i, rand: seq(6) });
      expect(q.ans).toBe(String(family * 6));
      expect(q.q).toContain(String(family));
    });
  });

  it('clamps past the end instead of producing undefined', () => {
    const q = buildGap('familySequencedFacts', { business: LIVE, familyIndex: 99, rand: seq(6) });
    expect(q.ans).toBe(String(4 * 6));
  });

  it('anchors each fact to its neighbour', () => {
    const q = buildGap('familySequencedFacts', { business: LIVE, familyIndex: 1, rand: seq(4) });
    expect(q.steps.join(' ')).toContain('3 × 5 = 15');   // one group fewer, then add one
  });
});

describe('the engine serves them like any other skill', () => {
  it('reports a generator for each, so the bank can stop calling them gaps', () => {
    for (const key of PILOT_GAPS) expect(hasGenerator(key), key).toBe(true);
  });

  it('returns assembled problems through problemsForSkill', () => {
    for (const key of PILOT_GAPS) {
      const out = problemsForSkill(key, 1, { count: 3, ctx: { biz: LIVE } });
      expect(out.length, key).toBe(3);
      for (const p of out) expect(p.q).toMatch(/[a-z]/);
    }
  });

  it('advances the fact family with her tier, not at random', () => {
    const at = t => problemsForSkill('familySequencedFacts', t, { count: 1, ctx: { biz: LIVE, tier: t } })[0];
    /* Tier 1 is the 2s and tier 3 is the 10s. Asserted through the registry path,
       because that is the path the lesson runner actually takes. */
    expect(numbersIn(at(1).q).includes(2) || at(1).q.includes(' of 2')).toBe(true);
    expect(at(3).q).toContain('10');
  });

  it('builds unbroken questions even when handed no context at all', () => {
    for (const key of PILOT_GAPS) {
      const out = problemsForSkill(key, 1, { count: 1 });
      expect(out.length, key).toBe(1);
    }
  });
});
