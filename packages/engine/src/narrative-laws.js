/* The narrative laws (pilot plan §1, final paragraph).

     "The software already can't punish her; now the words can't either."

   The mechanics have been safe for a while: nothing dies, absence is never
   punished, no streak can be broken. But a product can keep every one of those
   promises and still make a kid feel behind, because the feeling does not come from
   the mechanics — it comes from the sentence. "Your stand has been waiting for you"
   punishes nobody and costs nothing, and it is still the voice of a thing she has
   let down. A kid with ADHD has heard that voice from software her whole life.

   So the pressure patterns are lint, failing the build the way a broken mechanic
   would.

   WHAT THIS SCANS AND WHY THAT IS THE WHOLE PROBLEM. The law is about strings a kid
   or a grown-up READS. A grep over raw source finds the pattern in comments, in
   variable names, in test fixtures written to prove the pattern is caught — and a
   lint that cries wolf gets switched off, which is worse than no lint. So this
   extracts string literals and JSX text and ignores everything else. It will still
   miss a sentence assembled from fragments at runtime; that is a known hole, named
   here rather than papered over. */

/** Pressure patterns, each with the reason it is banned, because a bare regex teaches nobody. */
export const PRESSURE = [
  [/\bwaiting for you\b/i,
    'makes her the reason something is stalled. "Waiting on a grown-up" is fine — that waits on the adult.'],
  [/\bdon['’]?t forget\b/i, 'presumes she already failed to remember.'],
  [/\bneeds? you\b/i, 'gives the software a claim on her.'],
  [/\bhas been closed\b/i, 'frames her absence as a consequence.'],
  [/\byou (?:missed|forgot|skipped)\b/i, 'names an absence as a fault.'],
  [/\b(?:missed|skipped) (?:a |your |the )?(?:day|days|lesson|lessons|practice)\b/i,
    'an absence is not a thing she lost.'],
  [/\bcome back soon\b/i, 'a request dressed as a goodbye.'],
  [/\bwe missed you\b/i, 'the product does not get to be hurt.'],
  [/\bstill (?:waiting|here waiting)\b/i, 'patience displayed at her is pressure.'],
  /* The negative lookahead matters: "nothing is behind you" is the law being KEPT,
     and the first version flagged the reassurance for containing the word. */
  [/\bbehind\b(?!\s+(?:the|an?|her|his|its|it|you|us|me|them)\b)/i, 'there is no schedule to be behind.'],
  [/\bcatch up\b/i, 'implies a race she is losing.'],
  [/\bstreak\b/i, 'a streak is a thing that breaks.'],
  [/\bkeep it going\b/i, 'the same debt in friendlier words.'],
  [/\bdays? in a row\b/i, 'counts a run that can end.'],
  [/\bare you (?:still )?there\b/i, 'checks up on her.'],
  [/\bpending\b/i, 'an order is "available" — pending means someone is held up by her.'],
  [/\boverdue\b/i, 'nothing here accrues.'],
  [/\blast chance\b/i, 'nothing expires.'],
  [/\bexpires?\b/i, 'nothing expires.'],
  [/\bhurry\b/i, 'untimed means untimed in the words too.'],
  [/\brunning out of time\b/i, 'untimed means untimed in the words too.'],
  [/\bdisappointed\b/i, 'the product does not get to feel let down.'],
  [/\bsorry to see you go\b/i, 'guilt on dismissal.'],
  [/\bare you sure\?.*(?:give up|quit|leave)/i, 'a confirm that argues with her.'],
];

/** The one sanctioned re-entry line (§1). Anything else greeting a return is drift. */
export const RE_ENTRY_LINE = 'Welcome back. Everything is where you left it.';

/* Strip comments so a comment EXPLAINING a banned pattern is not itself a hit. This
   is deliberately simple and therefore wrong inside strings that contain `//` —
   a URL, for instance. Those are re-admitted below rather than silently dropped. */
function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/(^|[^:\\])\/\/[^\n]*/g, '$1 ');   // not `://`, so URLs survive
}

/**
 * Does this string literal read as COPY, or is it a value the code passes around?
 *
 * This distinction is the difference between a lint and a nuisance. `'pending'` as
 * an order status, `streak` as a state key and `behind:` as a CSS property are not
 * sentences anyone reads, and the first version reported all 21 of them alongside
 * the single real violation. A lint that cries wolf gets switched off, which leaves
 * the product less protected than no lint at all.
 *
 * So copy is: at least two words. That is crude, and it is the right kind of crude —
 * it cannot mistake an identifier for a sentence, and the thing it misses (a
 * one-word label like "Missed") is rare and would be caught by eye in review. What
 * it genuinely cannot see is a sentence assembled from fragments at runtime; that
 * hole is real and named in the header rather than papered over.
 */
const isCopy = (text) => /[a-z]{3}/i.test(text) && /[a-z]{2,}[\s][a-z]{2,}/i.test(text);

/**
 * The text a human can actually read in one source file: string literals and JSX
 * text nodes. Returns `{ text, line }` so a hit can be pointed at.
 */
export function readableStrings(src) {
  const out = [];
  const clean = stripComments(src);
  const lineOf = (index) => clean.slice(0, index).split('\n').length;

  /* String and template literals.
     Templates keep their ${...} holes as a marker rather than being dropped, so
     "you ${n} missed" is still seen as a sentence.

     TWO RULES THAT LOOK FUSSY AND ARE NOT. The opening quote must not follow a word
     character, because an apostrophe inside prose — `she's`, `don't` — otherwise
     opens a string that runs on through the code until the next apostrophe, dragging
     in whatever lay between. That is where the six phantom `streak` hits came from:
     not copy at all, but JSX and arrow functions captured between two apostrophes.
     And a quoted literal may not span a newline, which JavaScript does not allow
     either; only backticks may. */
  const literal = /(?<![\w\\])(?:(['"])((?:\\.|(?!\1)[^\\\n])*)\1|`((?:\\.|[^\\`])*)`)/g;
  for (let m; (m = literal.exec(clean));) {
    const text = (m[2] ?? m[3] ?? '').replace(/\$\{[^}]*\}/g, ' … ');
    if (isCopy(text)) out.push({ text, line: lineOf(m.index) });
  }

  /* JSX text: between a tag close and the next tag open. Caught separately because
     copy is as often written as <p>Don't forget…</p> as it is in quotes. */
  const jsx = />([^<>{}]*[a-z]{3}[^<>{}]*)</gi;
  for (let m; (m = jsx.exec(clean));) {
    const text = m[1].trim();
    if (isCopy(text)) out.push({ text, line: lineOf(m.index) });
  }

  return out;
}

/**
 * Every pressure-pattern hit in one file's readable text.
 * @returns {{text: string, line: number, why: string, pattern: string}[]}
 */
export function pressureHits(src) {
  const hits = [];
  for (const { text, line } of readableStrings(src))
    for (const [re, why] of PRESSURE)
      if (re.test(text)) hits.push({ text: text.trim(), line, why, pattern: String(re) });
  return hits;
}

/** The same scan over an authored bank object — every string it holds, however deep. */
export function pressureInBank(value, path = '') {
  const hits = [];
  if (typeof value === 'string') {
    for (const [re, why] of PRESSURE)
      if (re.test(value)) hits.push({ text: value, line: 0, why, pattern: String(re), path });
    return hits;
  }
  if (value && typeof value === 'object')
    for (const [k, v] of Object.entries(value)) hits.push(...pressureInBank(v, path ? `${path}.${k}` : k));
  return hits;
}

/* KNOWN VIOLATIONS — accepted, visible, and waiting on the owner.
 *
 * Mirrors NOT_YET_EMITTED in the event-emitter guard: the repo's existing way of
 * saying "we know, it is listed, the build stays green." The alternative was to
 * rewrite an owner-authored line myself, which the bank rule forbids, or to let the
 * build fail until someone noticed — and a red build nobody can fix teaches a team
 * to ignore red.
 *
 * Each entry is a bank path and the reason it is still here. Deleting a line from
 * this list is the whole fix. */
/* Empty, and it should stay that way. addBig's "don't forget the one you carried"
   was the one entry: the owner approved the reword on 22 Dec 2026 and the line now
   reads "and the one you carried comes too", which keeps the beat and the law. A
   test asserts nothing sits in here that is already clean, so a stale entry cannot
   quietly re-permit a pattern long after the line was fixed. */
export const KNOWN_VIOLATIONS = {};
