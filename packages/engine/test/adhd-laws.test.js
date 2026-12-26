/* The ADHD laws, enforced where the engine can enforce them (PLAY_SYSTEM preamble).
   Untimed by default · no punitive mechanics · no streak guilt · nothing dies ·
   absence is never punished. These are invariants, so they are tests, not intentions. */
import { describe, it, expect } from 'vitest';
import { BLITZ_FAST_MS, payout } from '../src/payout.js';
import { freshBiz, dailyTick, closeDay, REP_FLOOR, SPOIL_CAP_PER_DAY, lemonCount, unlocks } from '../src/business.js';
import { awayFeed } from '../src/care.js';
import { SEASONS, orderStatus, specialOrder } from '../src/seasons.js';
import { typeById } from '../src/business-types.js';
import { RATES, award, DEFAULT_CAP_CENTS } from '../src/earnings.js';
import { review, firstReview } from '../src/review.js';

const day = (n) => `2026-10-${String(n).padStart(2, '0')}`;
const graduated = (b) => ({ ...b, opening: { openDays: 5, done: true } });

describe('untimed by default', () => {
  it('only measures time when Blitz is explicitly on', () => {
    const untimed = payout({ tier: 2, streak: 1 });
    const blitzed = payout({ tier: 2, streak: 1, blitzFast: true });
    expect(untimed.parts.some(p => /blitz/i.test(p))).toBe(false);
    expect(blitzed.total).toBeGreaterThan(untimed.total);
    expect(BLITZ_FAST_MS).toBeGreaterThan(0);          // a window exists, opt-in only
  });
});

describe('no streak guilt', () => {
  it('pays the five-day streak quietly through the ledger, as an ordinary row', () => {
    expect(RATES.streak5).toBeGreaterThan(0);
    const { rows } = award([], { reason: 'streak5', day: 'Fri', week: 'w' });
    expect(rows[0].status).toBe('pending');            // same as every other earning
    expect(rows[0].label).not.toMatch(/🔥|flame|chain|don't break/i);
  });

  it('never puts a streak in the care feed', () => {
    const biz = graduated(freshBiz(7));
    const text = awayFeed(biz, { daysAway: 10, season: SEASONS[0], unlocks: unlocks(biz) }).map(l => l.text).join(' ');
    expect(text).not.toMatch(/streak|in a row|🔥/i);
  });
});

describe('nothing dies and absence is never punished', () => {
  it('floors reputation however long she is away', () => {
    let biz = graduated({ ...freshBiz(8), lastOpenDay: day(1), reputation: REP_FLOOR + 20 });
    for (let d = 2; d <= 60; d++) biz = dailyTick(biz, day(d)).biz;
    expect(biz.reputation).toBe(REP_FLOOR);
    expect(biz.reputation).toBeGreaterThan(0);
  });

  it('caps spoilage per day, so a long absence is a lesson and not a wipeout', () => {
    let biz = graduated(freshBiz(7));
    biz = { ...biz, lots: [{ qty: 40, boughtDay: day(1) }] };
    const after = dailyTick(biz, day(20)).biz;
    expect(lemonCount(biz) - lemonCount(after)).toBeLessThanOrEqual(SPOIL_CAP_PER_DAY);
  });

  it('freezes everything in vacation mode', () => {
    let biz = graduated({ ...freshBiz(8), lastOpenDay: day(1), reputation: 60, vacation: true });
    for (let d = 2; d <= 30; d++) biz = dailyTick(biz, day(d)).biz;
    expect(biz.reputation).toBe(60);
  });

  it('lets a missed season expire with nothing taken', () => {
    const order = specialOrder(SEASONS[0], typeById('lemonade'));
    expect(orderStatus(order, 1, 500)).toBe('expired');
    expect(JSON.stringify(order)).not.toMatch(/penalt|forfeit|lose/i);
  });

  it('contracts a missed review by one rung, never back to nothing', () => {
    let e = firstReview('s', 100);
    for (let i = 0; i < 4; i++) e = review(e, true, 100);
    const missed = review(e, false, 200);
    expect(missed.step).toBe(e.step - 1);
    expect(missed.step).toBeGreaterThanOrEqual(0);
  });
});

describe('no punitive mechanics in the money', () => {
  it('has no negative earning reason — nothing can fine her', () => {
    for (const cents of Object.values(RATES)) expect(cents).toBeGreaterThan(0);
  });

  it('caps the week without ever removing what was already approved', () => {
    let rows = [];
    for (let i = 0; i < 9; i++) ({ rows } = award(rows, { reason: 'quiz', day: 'Mon', week: 'w' }));
    expect(rows.every(r => r.cents > 0)).toBe(true);
    expect(DEFAULT_CAP_CENTS).toBeGreaterThan(0);
  });
});

/* Not an ADHD law — a naming one, and it lives here because this is the file that
   already walks the source for things that must not exist anywhere.

   POLISH_TASKS Task 0's done-condition is that a retired world name returns zero
   hits. It passed for a while without being true: six of them sat in both copies of
   GRADE_WORLDS, unread by the React app and overwritten at load by the legacy one.

   The check is scoped to the surfaces that RENDER. `unit-world.js` names the
   retired worlds on purpose — it is the translation layer that maps them onto
   topics — and the bank keeps its own wording because it is owner-authored. What
   must never happen again is one of these names reaching a screen. */
describe('the retired world names never reach a screen', () => {
  const RETIRED = ['Number Mine', 'Puzzle Lab', 'Decimal Depths', 'Frozen Obby',
    'Power Plant', 'Slope City', 'The Store', 'The Trip', 'The Build'];
  // Everything a kid or a grown-up can actually see.
  const SURFACES = ['packages/ui/src', 'apps/web/src', 'index.html'];

  it('appears nowhere in the rendering surfaces', async () => {
    const { readdirSync, readFileSync, statSync, existsSync } = await import('node:fs');
    const { join } = await import('node:path');
    const root = new URL('../../../', import.meta.url).pathname;

    const files = [];
    const walk = (p) => {
      if (!existsSync(p)) return;
      if (!statSync(p).isDirectory()) return void files.push(p);
      for (const e of readdirSync(p)) walk(join(p, e));
    };
    SURFACES.forEach(s => walk(join(root, s)));

    const hits = [];
    for (const f of files.filter(f => /\.(js|jsx|html)$/.test(f))) {
      const text = readFileSync(f, 'utf8');
      for (const name of RETIRED) if (text.includes(name)) hits.push(`${f.replace(root, '')}: ${name}`);
    }
    expect(hits).toEqual([]);
  });
});

/* ---------------------------------------------------------------------------
   THE NARRATIVE LAWS (pilot plan §1): "The software already can't punish her;
   now the words can't either."

   Everything above this line proves the MECHANICS are safe. That has been true for
   a while, and it is not enough: a product can keep every one of those promises and
   still make a kid feel behind, because the feeling does not come from the mechanic,
   it comes from the sentence. "Your stand has been waiting for you" punishes nobody
   and is still the voice of a thing she has let down — a voice a kid with ADHD has
   heard from software her whole life.
   --------------------------------------------------------------------------- */
import { PRESSURE, KNOWN_VIOLATIONS, pressureHits, pressureInBank, readableStrings }
  from '../src/narrative-laws.js';
import { SPEAK, MOVE_INTROS } from '../../curriculum/src/speak.js';
import { TEACH } from '../../curriculum/src/teach.js';
import { AUTHORED_STEPS } from '../../curriculum/src/teach-steps-bank.js';
import { SECOND_EXAMPLES, PLAN_B } from '../../curriculum/src/teach-depth.js';
import { SNAGS } from '../../curriculum/src/snags.js';

describe('the narrative laws — the words cannot punish her either', () => {
  it('reads copy and ignores the code around it', () => {
    /* The instrument first, because this lint lives or dies on telling a sentence
       from a value. An apostrophe in prose used to open a phantom string that ran on
       through the surrounding code, which produced six imaginary `streak` hits in
       quiz.jsx and not one of them was copy. */
    const src = `const s = { status: 'pending', streak: 0 };\n`
      + `const copy = "Don't forget your lemons.";\n`
      + `// don't forget is banned, and this comment must not count as a hit\n`
      + `const el = <p>she's fine</p>;\n`;
    const texts = readableStrings(src).map(t => t.text);
    expect(texts).toContain("Don't forget your lemons.");
    expect(texts).not.toContain('pending');               // a value, not a sentence
    expect(texts.some(t => /const|=>|\{/.test(t))).toBe(false);  // never captured code
    expect(pressureHits(src).map(h => h.text)).toEqual(["Don't forget your lemons."]);
  });

  it('does not flag the law being kept', () => {
    /* "nothing is behind you" is the promise, and the first version of the `behind`
       pattern reported the reassurance for containing the word. */
    expect(pressureHits(`const c = "Grade 3 is where Kampus begins, so nothing is behind you.";`)).toEqual([]);
    expect(pressureHits(`const c = "$0.50 waiting on a grown-up";`)).toEqual([]);
  });

  it('catches every pattern it claims to', () => {
    for (const [re] of PRESSURE) {
      /* Each pattern must be able to fire, or it is decoration in a list that looks
         like protection. Built from the pattern itself so a new entry cannot be
         added without a case that trips it. */
      const sample = {
        'waiting for you': 'Your stand is waiting for you now.',
        "don't forget": 'Hey, don\u2019t forget to practice.',
        'needs you': 'Your stand needs you today.',
        'has been closed': 'Your stand has been closed since Tuesday.',
        'you missed': 'Looks like you missed yesterday.',
        'missed a day': 'You missed a day of practice.',
        'come back soon': 'Come back soon, we will be here.',
        'we missed you': 'We missed you this week.',
        'still waiting': 'Karla is still waiting on that order.',
        behind: 'You are a little behind now.',
        'catch up': 'Two lessons today and you can catch up.',
        streak: 'Your streak is at four.',
        'keep it going': 'Nice work, keep it going.',
        'days in a row': 'Three days in a row so far.',
        'are you there': 'Hello, are you still there?',
        pending: 'You have one pending order.',
        overdue: 'That lesson is overdue.',
        'last chance': 'Last chance to finish today.',
        expire: 'This order expires tonight.',
        hurry: 'Better hurry up.',
        'running out of time': 'You are running out of time.',
        disappointed: 'Karla was disappointed.',
        'sorry to see you go': 'Sorry to see you go.',
        'are you sure': 'Are you sure? You will give up your progress.',
      };
      const hit = Object.values(sample).find(s => re.test(s));
      expect(hit, `no sample trips ${re} — add one, or drop the pattern`).toBeTruthy();
      expect(pressureHits(`const c = ${JSON.stringify(hit)};`).length,
        `${re} does not fire through the scanner on: ${hit}`).toBeGreaterThan(0);
    }
  });

  it('finds no pressure in anything a kid or a grown-up reads', async () => {
    const { readdirSync, readFileSync, statSync, existsSync } = await import('node:fs');
    const { join } = await import('node:path');
    const root = new URL('../../../', import.meta.url).pathname;
    const files = [];
    const walk = (p) => {
      if (!existsSync(p)) return;
      if (!statSync(p).isDirectory()) return void files.push(p);
      for (const e of readdirSync(p)) walk(join(p, e));
    };
    /* SITTING 11 ADDED THE ENGINE. The lint scanned the two rendering packages and
       not `packages/engine/src` — where KARLA_LINES has held eight lines of
       kid-facing copy since the stand shipped, and where the owner's standing-order
       copy lands now. Authored copy that lives next to the mechanics is still copy,
       and it was outside the one gate built to read it.

       The retired-world-names check above is deliberately NOT widened: it asks
       whether a name reaches a SCREEN, and `curriculum.js` / `unit-world.js` hold
       those names as mapping data, which is the check working as written. */
    ['packages/ui/src', 'apps/web/src', 'packages/engine/src'].forEach(s => walk(join(root, s)));

    /* Two exemptions, each with the reason, because the alternative is reworking a
       sanctioned design decision or switching the lint off.

       `narrative-laws.js` is excluded WHOLE: it is the file that defines the
       patterns, so every one of its own reason strings is a hit by construction.

       `earnings.js`'s five-day label is sanctioned by the `no streak guilt` law a few
       describes above, which deliberately keeps that bonus and pays it "quietly
       through the ledger, as an ordinary row" — never as a chain, never with a flame
       on it. The word survives in the row a grown-up approves because the row has to
       say what the money was for. */
    const EXEMPT_FILES = ['packages/engine/src/narrative-laws.js'];
    const EXEMPT_STRINGS = {
      'packages/engine/src/earnings.js': ['Five-day streak'],
    };

    const hits = [];
    for (const f of files.filter(f => /\.(js|jsx)$/.test(f))) {
      const rel = f.replace(root, '');
      if (EXEMPT_FILES.includes(rel)) continue;
      for (const h of pressureHits(readFileSync(f, 'utf8'))) {
        if ((EXEMPT_STRINGS[rel] || []).includes(h.text)) continue;
        hits.push(`${rel}:${h.line} "${h.text}" — ${h.why}`);
      }
    }
    expect(hits).toEqual([]);

    /* A stale exemption is worse than none: it re-permits a pattern long after the
       line was fixed. Same rule the bank's KNOWN_VIOLATIONS already lives under. */
    for (const [rel, strings] of Object.entries(EXEMPT_STRINGS)) {
      const live = new Set(pressureHits(readFileSync(join(root, rel), 'utf8')).map(h => h.text));
      for (const t of strings)
        expect(live.has(t), `"${t}" is clean now — delete its exemption`).toBe(true);
    }
  });

  it('finds no pressure in the authored bank, beyond what is declared', () => {
    const BANKS = { SPEAK, MOVE_INTROS, TEACH, AUTHORED_STEPS, SECOND_EXAMPLES, PLAN_B, SNAGS };
    const hits = [];
    for (const [name, bank] of Object.entries(BANKS))
      for (const h of pressureInBank(bank)) {
        const key = `${name}.${h.path}`;
        if (KNOWN_VIOLATIONS[key]) continue;
        hits.push(`${key} "${h.text}" — ${h.why}`);
      }
    expect(hits).toEqual([]);
  });

  it('declares nothing that is already clean', () => {
    /* A stale exception is worse than none: it reads as a known problem long after
       it is fixed, and it quietly re-permits the pattern on that line. */
    const BANKS = { SPEAK, MOVE_INTROS, TEACH, AUTHORED_STEPS, SECOND_EXAMPLES, PLAN_B, SNAGS };
    const live = new Set();
    for (const [name, bank] of Object.entries(BANKS))
      for (const h of pressureInBank(bank)) live.add(`${name}.${h.path}`);
    for (const key of Object.keys(KNOWN_VIOLATIONS))
      expect(live.has(key), `${key} is clean now — delete its KNOWN_VIOLATIONS entry`).toBe(true);
  });
});
