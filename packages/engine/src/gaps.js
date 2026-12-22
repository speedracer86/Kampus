/* The pilot-path curriculum gaps (pilot plan §4).

   Four generators, and only four: equalGroups, mulAsRepeatedAdd and divAsSharing
   (unit 3-1) and familySequencedFacts (unit 3-2). These are the units the ten pilot
   kids actually reach in Jan–Feb. Every other `gaps` entry in units.js stays open and
   stays honest about being open — a weak stand-in is worse than a tracked gap,
   because a tracked gap gets built and a stand-in gets shipped.

   THE CONTEXT RULE, which replaces "no naked numbers":

     No new concept without a meaningful context;
     no mastered concept without transfer beyond it.

   Two halves, and the second is why the first is not just decoration. A concept
   introduced bare is a rule to memorise; a concept introduced only ever in one
   costume is a trick that works at the lemonade stand and nowhere else. So the
   introduction is always scened — her stand, her product, her words — and the
   transfer to crackers and pencils rides the mixed and review days that already
   exist. Nothing here needs to invent transfer; it needs to not block it.

   AND THE NUMBERS ARE CHOSEN FOR INSTRUCTION, NOT PULLED FROM LIVE STATE. This is
   the part that is easy to get wrong in a way that looks right: it is tempting to
   reach into her real stand and teach 3 × 4 with her real price of $3.75 and her
   real 13 cups, because it feels more "real". It teaches nothing. A child meeting
   multiplication for the first time cannot see the structure of equal groups
   through two-decimal money and an awkward thirteen. The nouns come from her
   business; the quantities come from the declared instructional range, always.

   Each generator therefore DECLARES what it will and will not do — operand ranges,
   operations, prerequisites, whether decimals or remainders are permitted, which
   business state it can use, and a deterministic fallback scene — and `buildGap`
   freezes the business state it actually used onto the question. A problem that
   cannot be reproduced from its own record is a problem nobody can debug when a kid
   says "this one was wrong". */

import { ri, pick } from './util.js';

/** Every field a generator must declare. Checked, not trusted. */
export const REQUIRED_DECLARATIONS = [
  'operands', 'operations', 'prerequisites',
  'decimals', 'remainders', 'businessState', 'fallback',
];

/* The fallback scene. Deterministic by construction — no randomness at all — so a
   kid with no business yet gets the same sensible scene every time rather than a
   different improvisation per render. */
const FALLBACK = Object.freeze({
  name: 'the stand', unit: 'cup', unitPlural: 'cups',
  holder: 'tray', holderPlural: 'trays',
});

/**
 * The nouns a scene is allowed to use, and nothing else.
 *
 * Reads ONLY the naming fields. It cannot see prices, stock or cash, which is how
 * "numbers are chosen for instruction" is enforced structurally rather than by
 * remembering it at four call sites: a generator handed this object has no live
 * quantity available to reach for.
 */
export function sceneFrom(business) {
  if (!business) return { ...FALLBACK, fallback: true };
  return {
    name: business.name || FALLBACK.name,
    unit: business.unit || FALLBACK.unit,
    unitPlural: business.unitPlural || business.unit || FALLBACK.unitPlural,
    holder: business.holder || FALLBACK.holder,
    holderPlural: business.holderPlural || FALLBACK.holderPlural,
    fallback: false,
  };
}

/* ---------------------------------------------------------------------------
   equalGroups — 3.OA.A.1. The idea the whole year stands on: multiplication is
   equal groups you can see. Small numbers on purpose; the structure is the lesson,
   the arithmetic is incidental.
   --------------------------------------------------------------------------- */
const equalGroups = {
  skill: 'equalGroups',
  label: 'Equal groups',
  primary: '3.OA.A.1',
  declares: {
    operands: { groups: [2, 6], perGroup: [2, 6] },
    operations: ['×'],
    prerequisites: [],
    decimals: false,
    remainders: false,
    /* Nouns only, and none of them required — the fallback scene covers a kid who
       has not named a business yet, which on day one is every kid. */
    businessState: { uses: ['name', 'unit', 'unitPlural', 'holder', 'holderPlural'], requires: [] },
    fallback: FALLBACK,
  },
  build(scene, rand) {
    const groups = rand(2, 6);
    const per = rand(2, 6);
    const ans = groups * per;
    const q = `${groups} ${groups === 1 ? scene.holder : scene.holderPlural}, ${per} ${per === 1 ? scene.unit : scene.unitPlural} on each`;
    return {
      prompt: `How many ${scene.unitPlural} altogether?`,
      q,
      ans,
      wrongs: [groups + per, ans + per, ans - per],
      steps: [
        `${groups} equal groups, ${per} in each group.`,
        `That is ${groups} × ${per} — count them up: <b>${ans}</b>.`,
      ],
      say: `You have ${groups} ${scene.holderPlural}, and ${per} ${scene.unitPlural} on each one. How many ${scene.unitPlural} is that altogether?`,
      numbers: [groups, per],
    };
  },
};

/* ---------------------------------------------------------------------------
   mulAsRepeatedAdd — 3.OA.A.1. The bridge: she already knows how to add the same
   number over and over. Multiplication is the short way to write what she is
   already doing, not a new operation to fear.
   --------------------------------------------------------------------------- */
const mulAsRepeatedAdd = {
  skill: 'mulAsRepeatedAdd',
  label: 'Multiplication as repeated addition',
  primary: '3.OA.A.1',
  declares: {
    operands: { groups: [2, 5], perGroup: [2, 6] },
    operations: ['+', '×'],
    prerequisites: ['equalGroups'],
    decimals: false,
    remainders: false,
    businessState: { uses: ['unit', 'unitPlural'], requires: [] },
    fallback: FALLBACK,
  },
  build(scene, rand) {
    const groups = rand(2, 5);
    const per = rand(2, 6);
    const ans = groups * per;
    const chain = Array(groups).fill(per).join(' + ');
    return {
      prompt: `Write it the short way, then total it`,
      q: `${chain} ${scene.unitPlural}`,
      ans,
      /* Near misses that are real misunderstandings, not noise: adding one group
         too many, one too few, or adding the two numbers instead of grouping. */
      wrongs: [ans + per, ans - per, groups + per],
      steps: [
        `${per} added ${groups} times is the same as ${groups} groups of ${per}.`,
        `The short way to write it is ${groups} × ${per}.`,
        `${groups} × ${per} = <b>${ans}</b>.`,
      ],
      /* SPEAKS ONLY WHAT IS ON SCREEN. The first version said "that is 5 added 2
         times" — and the 2 appears nowhere in the display, so a kid hearing it and
         scanning for it finds nothing. The release-blocker check caught it on its
         first run, which is precisely the case it exists for. The bridge from
         repeated addition to × belongs in the steps, where the teaching surface
         shows it, not in a line that contradicts the screen. */
      say: `${chain}. What does that come to altogether?`,
      numbers: [groups, per],
    };
  },
};

/* ---------------------------------------------------------------------------
   divAsSharing — 3.OA.A.2. Division as fair shares, which is the meaning a child
   already owns from sharing anything with a sibling. No remainders here: a
   remainder is a second idea, and meeting two at once is how the first one gets
   lost. The declaration says so, and a test holds it to that.
   --------------------------------------------------------------------------- */
const divAsSharing = {
  skill: 'divAsSharing',
  label: 'Division as sharing',
  primary: '3.OA.A.2',
  declares: {
    operands: { total: [4, 36], shares: [2, 6] },
    operations: ['÷'],
    prerequisites: ['equalGroups'],
    decimals: false,
    remainders: false,
    businessState: { uses: ['name', 'unit', 'unitPlural', 'holderPlural'], requires: [] },
    fallback: FALLBACK,
  },
  build(scene, rand) {
    const shares = rand(2, 6);
    const each = rand(2, 6);
    const total = shares * each;      // built from the answer, so it always divides
    return {
      prompt: `How many on each?`,
      q: `${total} ${scene.unitPlural} shared equally onto ${shares} ${scene.holderPlural}`,
      ans: each,
      wrongs: [each + 1, each - 1 || each + 2, total - shares],
      steps: [
        `Share them out one at a time until they are gone — every ${scene.holder} gets the same.`,
        `${total} ÷ ${shares} asks: what × ${shares} makes ${total}?`,
        `${each} × ${shares} = ${total}, so each ${scene.holder} gets <b>${each}</b>.`,
      ],
      say: `You have ${total} ${scene.unitPlural} to share equally onto ${shares} ${scene.holderPlural}. How many go on each one?`,
      numbers: [total, shares],
    };
  },
};

/* ---------------------------------------------------------------------------
   familySequencedFacts — 3.OA.C.7. Unit 3-2's gap, and the reason it is a gap
   rather than a reuse of multFact: fluency is built family by family, in a fixed
   order, each one anchored to a fact she already owns. multFact draws any fact
   from 2 to max at random, which is practice for a kid who is already fluent and
   noise for one who is not.
   --------------------------------------------------------------------------- */
export const FACT_FAMILIES = [2, 5, 10, 3, 4];

const familySequencedFacts = {
  skill: 'familySequencedFacts',
  label: 'Fact families, in order',
  primary: '3.OA.C.7',
  declares: {
    operands: { family: [2, 10], other: [2, 9] },
    operations: ['×'],
    prerequisites: ['equalGroups', 'mulAsRepeatedAdd'],
    decimals: false,
    remainders: false,
    businessState: { uses: ['unit', 'unitPlural'], requires: [] },
    fallback: FALLBACK,
  },
  /**
   * @param {object} scene
   * @param {Function} rand
   * @param {object} [opts]
   * @param {number} [opts.familyIndex] which family she is on — the SEQUENCE is the
   *   point, so this is an index into FACT_FAMILIES, not a free choice of operand.
   */
  build(scene, rand, { familyIndex = 0 } = {}) {
    const family = FACT_FAMILIES[Math.min(familyIndex, FACT_FAMILIES.length - 1)];
    const other = rand(2, 9);
    const ans = family * other;
    /* Anchored to a neighbour she already owns: one group fewer, then add one more
       group. That is the whole method, and it is why the families are ordered. */
    const anchor = family * (other - 1);
    return {
      prompt: `The ${family}s`,
      q: `${other} ${scene.holderPlural} of ${family}`,
      ans,
      wrongs: [ans + family, ans - family, family + other],
      steps: [
        `${other} groups of ${family}.`,
        `Start from one you know: ${other - 1} × ${family} = ${anchor}.`,
        `One more group of ${family}: ${anchor} + ${family} = <b>${ans}</b>.`,
      ],
      say: `${other} groups of ${family}. How many is that?`,
      numbers: [family, other],
    };
  },
};

export const GAPS = Object.freeze({
  equalGroups, mulAsRepeatedAdd, divAsSharing, familySequencedFacts,
});

/** The gaps this pass closes. Anything not here stays tracked and stays open. */
export const PILOT_GAPS = Object.freeze(Object.keys(GAPS));

/**
 * Build one gap question.
 *
 * The business state is read for NOUNS and frozen onto the question as `source`.
 * Freezing matters for two different reasons that both bite: a kid who renames her
 * stand mid-lesson must not watch the question she is halfway through rewrite
 * itself, and a wrong answer three weeks later has to be reproducible from the
 * record alone.
 *
 * @param {string} skill one of PILOT_GAPS
 * @param {object} [opts]
 * @param {object} [opts.business] naming fields only; quantities are never read
 * @param {Function} [opts.rand] (lo, hi) => int, injectable so tests are deterministic
 * @param {number} [opts.familyIndex] for familySequencedFacts
 */
export function buildGap(skill, { business = null, rand = ri, familyIndex = 0 } = {}) {
  const gen = GAPS[skill];
  if (!gen) return null;
  const scene = sceneFrom(business);
  const built = gen.build(scene, rand, { familyIndex });
  const answer = String(built.ans);
  return {
    prompt: built.prompt,
    q: built.q,
    ans: answer,
    wrongs: [...new Set(built.wrongs.map(String))].filter(w => w !== answer),
    skill: gen.label,
    skillKey: gen.skill,
    steps: built.steps,
    say: built.say,
    /* The frozen record. `scene` is what the words were built from, `numbers` are
       the operands, and both are here rather than recomputable — recomputing would
       re-roll the random draw and produce a different problem. */
    source: Object.freeze({
      skill: gen.skill, standard: gen.primary,
      scene: Object.freeze({ ...scene }),
      numbers: Object.freeze([...built.numbers]),
      builtAt: null,      // set by the caller that persists it; null means unsaved
    }),
  };
}

/** Numbers as a reader would say them, from any display or spoken string. */
export const numbersIn = (s) => (String(s == null ? '' : s).match(/\d+(?:\.\d+)?/g) || []).map(Number);

/**
 * THE RELEASE BLOCKER (pilot plan §4): spoken quantities must match displayed ones.
 *
 * "A kid seeing 12 while Hope says 16 ships nothing." It is the worst class of bug
 * this product can have, because it is invisible to everyone who can read: an adult
 * glances at the screen, sees a correct question, and never learns that the voice
 * said something else. The only person who finds out is a child who trusted the
 * voice, answered what she heard, and was marked wrong for it.
 *
 * Direction matters. Every number SPOKEN must appear on screen; the reverse is not
 * required, because a displayed answer choice or a worked step may legitimately hold
 * figures the intro line never mentions.
 *
 * @returns {{ok: boolean, spoken: number[], displayed: number[], missing: number[]}}
 */
export function spokenMatchesDisplayed(q) {
  const spoken = numbersIn(q?.say);
  const displayed = [...numbersIn(q?.q), ...numbersIn(q?.prompt)];
  const missing = spoken.filter(n => !displayed.includes(n));
  return { ok: missing.length === 0, spoken, displayed, missing };
}

/**
 * Registry adapters, so `generatorForSkill` can serve these like any other skill.
 *
 * Named function expressions on purpose: `problemsForSkill` reads `fn.name` to
 * attribute the source, and the web build keeps names for exactly this reason.
 *
 * `ctx.biz` is handed in WHOLESALE and that is safe by construction — it carries
 * live quantities (`pricePerCup`, `meanCups`, `yesterdayRevenue`) alongside the
 * nouns, and `sceneFrom` reads none of them. The context rule is enforced by what
 * the scene can see, not by each generator remembering to look away.
 */
export const GAP_GENERATORS = {
  equalGroups: function equalGroups(ctx) { return buildGap('equalGroups', { business: ctx?.biz }); },
  mulAsRepeatedAdd: function mulAsRepeatedAdd(ctx) { return buildGap('mulAsRepeatedAdd', { business: ctx?.biz }); },
  divAsSharing: function divAsSharing(ctx) { return buildGap('divAsSharing', { business: ctx?.biz }); },
  familySequencedFacts: function familySequencedFacts(ctx) {
    /* The sequence is the lesson, so the family advances with her tier rather than
       being drawn at random: tier 1 is the 2s, tier 2 the 5s, and so on through
       FACT_FAMILIES. A random family would be practice for a kid who is already
       fluent and noise for the one this generator exists for. */
    const i = Math.max(0, Math.min((ctx?.tier || 1) - 1, FACT_FAMILIES.length - 1));
    return buildGap('familySequencedFacts', { business: ctx?.biz, familyIndex: i });
  },
};
