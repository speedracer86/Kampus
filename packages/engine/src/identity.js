/* Her company's identity — the curated choices that turn "the stand opens after the
   lesson" into something she owns (pilot plan §1).

   CURATED, AND NO EDITOR. Six logos, six palettes, a handful of suggested names and
   goals, plus a custom field for the name and the goal only. That restraint is the
   feature: an editor turns a two-minute act of ownership into an open-ended design
   task, which is the single most reliable way to lose the kid this product is for
   before she has done any maths. Six good options she picks from in thirty seconds
   leave her with a thing that is hers; a colour wheel leaves her with a project.

   THE GOAL IS A SENTENCE AND NEVER A NUMBER:

     I'm building [Talia's Lemonade] so I can add [a smoothie machine] to my stand.

   No target, no deadline, no projection, no shortfall. A number would make every
   session a measurement against it, and a kid who is behind her own goal has been
   handed the exact feeling this product exists to avoid. A sentence can only ever be
   true. Progress is cumulative and shown as what she has done, never as what is
   left — see `goalProgress`, which deliberately cannot compute a percentage.

   NOTHING HERE IS REQUIRED BEFORE SHE STARTS. `freshIdentity` is complete and valid
   on its own; every screen reads it without checking whether she has chosen. The
   plan's cap — "customization never required before starting, no repeated prompts" —
   is enforced in `shouldOfferSetup`, which goes false permanently the first time she
   either finishes or skips. */

/** The curated marks. Geometry only, drawn inline — no asset pipeline, no uploads. */
export const LOGOS = [
  { id: 'cup', label: 'Cup', d: 'M7 6h14l-1.6 13.2a2 2 0 0 1-2 1.8h-6.8a2 2 0 0 1-2-1.8Z M9 10h10' },
  { id: 'sun', label: 'Sun', d: 'M14 7.5v-3 M14 23.5v-3 M20.6 14h3 M4.4 14h3 M18.7 9.3l2.1-2.1 M7.2 20.8l2.1-2.1 M18.7 18.7l2.1 2.1 M7.2 7.2l2.1 2.1' },
  { id: 'wedge', label: 'Wedge', d: 'M4 20a10 10 0 0 1 20 0Z M14 20v-9 M8.5 20l3-6 M19.5 20l-3-6' },
  { id: 'awning', label: 'Awning', d: 'M5 12h18l-2-5H7Z M7 12v9 M21 12v9 M5 21h18' },
  { id: 'star', label: 'Star', d: 'M14 5.5l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9Z' },
  { id: 'leaf', label: 'Leaf', d: 'M21 7c0 8-5.5 13-13 13 0-8 5.5-13 13-13Z M8 20c3-3 6.5-5.5 10-7' },
];

/* Six palettes. CONTENT colour is allowed here and the interface stays mono — her
   stand is the one place in the product that gets to be coloured, which is precisely
   what makes it read as hers rather than as part of the furniture. */
export const PALETTES = [
  { id: 'lemon', label: 'Lemon', ink: '#8A6A00', fill: '#FFF2C2', edge: '#F2D469' },
  { id: 'berry', label: 'Berry', ink: '#7A2048', fill: '#FBE2EC', edge: '#E8A0BE' },
  { id: 'mint', label: 'Mint', ink: '#13624F', fill: '#DCF3EB', edge: '#8FD3BF' },
  { id: 'sky', label: 'Sky', ink: '#1C4E80', fill: '#DEEBF8', edge: '#96C2E8' },
  { id: 'clay', label: 'Clay', ink: '#8A4420', fill: '#FBE7D8', edge: '#E7B089' },
  { id: 'grape', label: 'Grape', ink: '#4B2E83', fill: '#E8E1F7', edge: '#B4A2E0' },
];

/** Name suggestions. She can take one or type her own; both land in the same field. */
export const nameSuggestions = (first = '', type = { unitPlural: 'cups', label: 'Stand' }) => {
  const who = String(first).trim();
  const mine = who ? `${who}'s` : 'My';
  return [
    `${mine} ${type.label}`,
    `${mine} ${type.unitPlural[0].toUpperCase()}${type.unitPlural.slice(1)}`,
    `The Corner ${type.label}`,
    `${mine} Little Company`,
  ];
};

/* Suggested second halves of the goal sentence. Deliberately concrete objects she
   could point at, not amounts: "a smoothie machine", never "fifty dollars". The
   difference is the whole law — an object is something to build towards, a number is
   a score to fall short of. */
export const GOAL_OBJECTS = [
  'a smoothie machine', 'a bigger sign', 'a second table', 'an umbrella',
  'a cash box of my own', 'a delivery wagon',
];

/** A complete, valid identity before she has chosen anything. */
export const freshIdentity = () => ({
  logo: LOGOS[0].id,
  palette: PALETTES[0].id,
  goal: null,            // {what} — the sentence's second slot. null reads as "no goal yet".
  chosen: false,         // has she been through setup (either finishing or skipping)?
  earnedTowardGoal: 0,   // cumulative cents, for the progress line. Never a target.
});

export const logoById = (id) => LOGOS.find(l => l.id === id) || LOGOS[0];
export const paletteById = (id) => PALETTES.find(p => p.id === id) || PALETTES[0];

/**
 * The goal sentence, assembled. Returns null when she has not set one, so a caller
 * renders nothing rather than a half-sentence with an empty slot in it.
 */
export function goalSentence(biz) {
  const what = biz?.identity?.goal?.what;
  if (!what) return null;
  return { name: biz.name, what, text: `I'm building ${biz.name} so I can add ${what} to my stand.` };
}

/**
 * Cumulative progress toward the goal — and NOTHING ELSE.
 *
 * Named `standGoalProgress` rather than `goalProgress` because earnings.js already
 * exports that for the PARENT's real-money savings goal. Two star-exports of one
 * name do not conflict loudly in ESM — the name is dropped from the namespace
 * entirely, so the existing export would have vanished and every consumer of it
 * would have broken with "not a function", a long way from the cause.
 *
 * There is no percentage here and no remainder, because there is no target to be a
 * percentage of. This returns what she has earned since setting the goal and a
 * sentence that says so. Any caller wanting "63% of the way there" or "$18 to go" is
 * asking for a number the plan forbids, and will find this function unhelpful on
 * purpose.
 */
export function standGoalProgress(biz) {
  const goal = goalSentence(biz);
  if (!goal) return null;
  const cents = Math.max(0, biz?.identity?.earnedTowardGoal || 0);
  const dollars = (cents / 100).toFixed(2);
  return {
    cents,
    text: cents > 0
      ? `You have put $${dollars} toward ${goal.what}.`
      : `Everything you earn from here goes toward ${goal.what}.`,
  };
}

/**
 * Should the setup be offered?
 *
 * False forever once she has been through it, finished or skipped. The plan's cap is
 * "no repeated customization prompts", and a kid who declined once and is asked
 * again has learnt that saying no does not stick — which is a worse lesson than any
 * logo is worth.
 */
export const shouldOfferSetup = (biz) => !!biz && !biz.identity?.chosen;

/** Record her choices. Skipping is a real answer and is recorded as one. */
export function setIdentity(biz, patch = {}) {
  const prev = biz?.identity || freshIdentity();
  const next = { ...prev, ...patch, chosen: true };
  if (patch.goal === null) next.goal = null;
  else if (patch.goal?.what) next.goal = { what: patch.goal.what, setOn: patch.goal.setOn || null };
  return { ...biz, ...(patch.name ? { name: patch.name } : {}), identity: next };
}

/** Add to the cumulative goal pot. Called where Kredits are awarded, never scheduled. */
export const addTowardGoal = (biz, cents) => (!biz?.identity?.goal || !(cents > 0) ? biz : {
  ...biz,
  identity: { ...biz.identity, earnedTowardGoal: (biz.identity.earnedTowardGoal || 0) + cents },
});

/* ---------------------------------------------------------------------------
   ONE WAITING CUSTOMER.

   Her order is AVAILABLE, never pending. That is not a synonym swap: pending says
   somebody is held up by her, available says the work is there when she wants it.
   It never expires, it is dismissed in one tap, no explanation is asked for, and
   what comes back is cheerful — "No problem. I'll be around." A dismissal that
   sighs at her is the whole thing the narrative laws exist to stop.
   --------------------------------------------------------------------------- */

/* OWNER-AUTHORED COPY (sitting 11). Verified, not re-authored: both dresses were
 * supplied by the owner verbatim and both were run through the narrative lint and the
 * spoken-parity gate before landing. Do not reword them here.
 *
 * The two say the SAME FACTS in different dress, which is the whole point of the
 * `story` Focus Setting: a kid who said "just tell me the numbers" loses the
 * character and keeps the arithmetic. "whenever you're open" is load-bearing — it is
 * the sentence that makes a standing order an offer instead of a debt.
 */
export const ORDER_LINES = {
  story: "Karla's back — she'd like {qty} {product}, whenever you're open.",
  plain: 'Karla · {qty} {product}',
};

const fill = (tpl, qty, product) => tpl.replace('{qty}', String(qty)).replace('{product}', product);

/* The day, as a number in [0,1). Deterministic ON PURPOSE.
 *
 * The order has to be the SAME ORDER all day without being written to state, and
 * those are the two ways to get that wrong: a `Math.random()` on a read path gives
 * her a different order on every render, and persisting one means writing state when
 * a screen merely opens. Hashing the day gives a stable draw with neither. */
function dayDraw(day, salt = '') {
  let h = 2166136261;
  for (const ch of `${day}|${salt}`) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 10000) / 10000;
}

/**
 * Today's standing order, built from the business's own unit noun.
 *
 * The quantity uses the SAME distribution as a regular customer in the queue
 * (`business.js`: 1, sometimes 2, rarely 3) rather than a number invented here — a
 * standing order that asked for more than a walk-in would read as a demand.
 *
 * @param {object} biz
 * @param {{day: string, unit?: string, unitPlural?: string, skill?: string|null,
 *          draw?: number}} opts
 */
export function standingOrder(biz, { day, unit = 'cup', unitPlural = 'cups',
  skill = null, draw = null } = {}) {
  if (!biz || !day) return null;
  const r = draw == null ? dayDraw(day, biz.name || biz.typeId || '') : draw;
  const qty = r < 0.08 ? 3 : r < 0.25 ? 2 : 1;
  // "1 cups" is the kind of seam that makes a kid stop believing the voice.
  const product = qty === 1 ? unit : unitPlural;
  return {
    day,
    from: 'Karla',
    qty,
    product,
    skill,
    line: fill(ORDER_LINES.story, qty, product),
    plain: fill(ORDER_LINES.plain, qty, product),
  };
}

/**
 * Settle today's order — taken or dismissed — on the stand.
 *
 * Only an OUTCOME is written. Yesterday's record is replaced rather than
 * accumulated, which is what "never expires" means in practice: it never expires on
 * her; it simply stops being yesterday's business.
 */
export function settleOrder(biz, { day, outcome, unit, unitPlural } = {}) {
  if (!biz || !day || !['taken', 'dismissed'].includes(outcome)) return biz;
  const base = biz.order?.day === day ? biz.order : standingOrder(biz, { day, unit, unitPlural });
  return { ...biz, order: { ...base, [outcome]: true } };
}

/** @returns {{status: 'available', from: string, line: string, skill: string}|null} */
export function waitingOrder(biz, { skill = null, day = null,
  unit = 'cup', unitPlural = 'cups' } = {}) {
  if (!biz) return null;
  const stored = biz.order;
  /* YESTERDAY'S RECORD SETTLES YESTERDAY. A stored order counts as today's when it
     carries today's day, or when it carries none at all — a caller handing one in
     explicitly, as the test gallery does, so the component can be driven with no
     business behind it. Anything else is stale and today derives its own.

     The first version put the explicit case first and let a dismissed explicit order
     back through, which `identity.test.js` caught on the next run: "goes away in one
     tap and does not come back" is the whole law of this feature. */
  const current = stored && (!stored.day || !day || stored.day === day) ? stored : null;
  if (current?.dismissed || current?.taken) return null;
  const o = current || (day ? standingOrder(biz, { day, unit, unitPlural }) : null);
  if (!o) return null;
  return {
    status: 'available',          // never 'pending' — see the narrative-law lint
    from: o.from || 'Karla',
    line: o.line,
    skill: o.skill || skill,
    /* Direct mode drops the character and keeps the maths: the same order as a plain
       ticket. The kid chose whether Karla exists; the arithmetic does not change. */
    plain: o.plain || o.line,
    qty: o.qty ?? null,
    product: o.product ?? null,
  };
}

/** One tap, no reason asked, nothing lost. */
export const dismissOrder = (biz, opts = {}) =>
  (opts.day ? settleOrder(biz, { ...opts, outcome: 'dismissed' })
    : { ...biz, order: biz?.order ? { ...biz.order, dismissed: true } : null });

/* Taking it is not the opposite of dismissing it. Dismissal is a choice with no cost
   and no follow-up; taking it opens her stand, which is where cups actually get sold.
   Both simply mean today's order is settled, so neither re-offers. */
export const takeOrder = (biz, opts = {}) => settleOrder(biz, { ...opts, outcome: 'taken' });

/** What Karla says when an order is waved off. Cheerful, and that is load-bearing. */
export const DISMISS_REPLY = "No problem. I'll be around.";
