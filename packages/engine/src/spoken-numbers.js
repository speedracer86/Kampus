/* Reading quantities out of spoken lines and off a screen, the same way.

   This exists so the §4 release-blocker check and the one-off bank audit share ONE
   implementation. If the audit used its own reader, the audit would clear a bank
   that the blocker then rejects — or worse, the reverse — and nobody would know
   which was lying. Promoting the audit to a gate must be a change of severity, not
   a second opinion.

   The word reader is needed because Hope's authored lines spell numbers out. A line
   saying "thirty-five" over a row showing 42 has no digits to compare, so a
   digit-only check waves through exactly the bug it was written to catch. */

const ONES = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
  nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
};
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

/**
 * Quantities a listener hears in a spoken line.
 *
 * Compounds stay whole: read naively, "twenty-five" is the pair 20 and 5 and would
 * match a screen showing either one — the loose reading that lets a real mismatch
 * pass. Both the hyphenated and the spaced form are handled, because the bank
 * contains both.
 */
export function spokenQuantities(say) {
  const out = [];
  /* PUNCTUATION IS A BARRIER. Stripping it first — which this did — merges
     "twenty. Two of them" into 22 and "four, six, five, FORTY, five" into 45:
     quantities nobody said, reported as missing from a screen that never had
     them. A comma is where one number ends and the next begins. */
  for (const clause of String(say == null ? '' : say).toLowerCase().split(/[,.;:!?—…]/)) {
    const words = clause.replace(/[^a-z\s-]/g, ' ').split(/[\s-]+/).filter(Boolean);
    for (let i = 0; i < words.length; i++) {
      const w = words[i];
      if (w === 'point') {
        /* "point two five" is 0.25, which a screen writes as 25 (or 0.25). Read the
           digit run after "point" as one number, not as the separate digits 2 and 5
           — the decimal panels say every one of their figures this way. */
        const digits = [];
        let j = i + 1;
        while (ONES[words[j]] != null && ONES[words[j]] < 10) digits.push(ONES[words[j++]]);
        if (digits.length) { out.push(Number(digits.join(''))); i = j - 1; continue; }
      }
      if (TENS[w] != null) {
        const next = words[i + 1];
        if (ONES[next] != null && ONES[next] > 0 && ONES[next] < 10) { out.push(TENS[w] + ONES[next]); i++; }
        else out.push(TENS[w]);
      } else if (ONES[w] != null) {
        out.push(ONES[w]);
      }
    }
  }
  return out;
}

/**
 * The composite numbers a spoken phrase could ALSO be read as.
 *
 * English says multi-digit numbers in groups: "one forty-eight" is 148, "eight
 * forty-three" is 843, "seven hundred twenty" is 720. A tokeniser that reads those
 * as the pairs [1, 48] and [8, 43] then reports 48 and 43 as missing while the
 * screen plainly shows 148 and 843 — which is most of what my first audit run
 * found, and none of it was real.
 *
 * Rather than parse English properly, this offers the alternatives and lets the
 * caller accept any reading that is on screen. That is the safe direction for a
 * check whose whole purpose is to avoid crying wolf: a genuine mismatch — sixteen
 * spoken over a row showing twelve — has no alternative reading that lands on 12,
 * so nothing real can hide behind it.
 *
 * Punctuation blocks a merge. "four, six, five, FORTY, five" is a list of five
 * figures, and merging "five FORTY" into 540 would invent a quantity nobody said.
 */
export function spokenComposites(say) {
  const out = [];
  for (const clause of String(say == null ? '' : say).toLowerCase().split(/[,.;:!?—…]/)) {
    const words = clause.replace(/[^a-z\s-]/g, ' ').split(/[\s-]+/).filter(Boolean);
    for (let i = 0; i < words.length; i++) {
      const a = ONES[words[i]];
      if (a == null || a < 1 || a > 9) continue;
      // "seven hundred twenty" / "seven hundred"
      if (words[i + 1] === 'hundred') {
        const tail = words[i + 2];
        const t = TENS[tail] != null
          ? TENS[tail] + (ONES[words[i + 3]] > 0 && ONES[words[i + 3]] < 10 ? ONES[words[i + 3]] : 0)
          : (ONES[tail] != null ? ONES[tail] : 0);
        out.push(a * 100 + t, a * 100);
        continue;
      }
      // "one forty-eight" -> 148, "seven twenty" -> 720
      const t = TENS[words[i + 1]];
      if (t != null) {
        const unit = ONES[words[i + 2]];
        out.push(a * 100 + t + (unit > 0 && unit < 10 ? unit : 0), a * 100 + t);
      }
    }
  }
  return out;
}

/**
 * Quantities a reader sees in some screen text — IN DIGITS AND IN WORDS.
 *
 * Reading digits only was wrong in both directions. Panels legitimately spell
 * numbers out ("four threes"), so a digit-only read calls Hope saying "four" over
 * that row a mismatch. And English uses "one" as a determiner — "one at a time",
 * "what one group holds" — which a digit-only screen can never match, so every such
 * line failed for being ordinary prose.
 *
 * Reading both sides the same way loosens nothing: a line claiming nine over a panel
 * holding four and three still has nowhere to hide.
 */
/* Superscripts and subscripts are digits a kid can see. `5¹` and `5⁰` are how the
   powers panels write their exponents, and \d matches neither, so the reader called
   "five to the zero" a number that was not on screen while the screen said `5⁰ = 1`. */
const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9',
              '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9' };
const deSuper = (t) => String(t).replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹₀₁₂₃₄₅₆₇₈₉]/g, (c) => ` ${SUP[c]} `);

export const shownQuantities = (text) => [
  ...(deSuper(String(text == null ? '' : text)).match(/\d+/g) || []).map(Number),
  ...spokenQuantities(text),
];

/** Every piece of text a kid can see on one authored teach step. */
export function visibleOn(step) {
  if (!step) return [];
  /* The real field names, read out of teach-steps-bank.js rather than guessed. The
     first version of this invented plausible ones (`bar.total`, `line.from`) and
     would have reported a clean bank about text it never looked at — the same class
     of lie the whole script exists to catch. `bar.parts` is a count, not a list. */
  const bits = [step.prompt, step.hint, step.takeaway];
  for (const r of step.walk?.rows || []) bits.push(r.value, r.how);
  for (const c of step.faceoff?.cards || []) bits.push(c.label, c.count, c.price, c.each);
  if (step.bar) bits.push(step.bar.parts, step.bar.target, step.bar.context);
  if (step.line) bits.push(step.line.min, step.line.max, step.line.start,
                           step.line.delta, step.line.answer, step.line.unit);
  return bits.flatMap(shownQuantities);
}

/** The text of just the row or card a line points at, or null for a generic cue. */
export function cuedText(step, cue) {
  const row = String(cue).match(/^row\.(\d+)$/);
  if (row) {
    const r = step?.walk?.rows?.[Number(row[1]) - 1];
    return r ? [r.value, r.how] : null;
  }
  const card = String(cue).match(/^card\.(\d+)$/);
  if (card) {
    const c = step?.faceoff?.cards?.[Number(card[1]) - 1];
    return c ? [c.label, c.count, c.price, c.each] : null;
  }
  return null;
}

/* IDIOM EXEMPTIONS — the owner's chosen mechanism (Dec 2026): "real drift gets
   fixed, legitimate idiom gets allowlisted."

   English uses number words that are not quantities. "One more", "one at a time",
   "the warmer one", "two dips", "below zero" — a kid hears no number there, she
   hears grammar. The check cannot tell those apart from a real figure, and it
   should not try: a cleverer reader that guessed at frames would start waving
   through real drift for the sake of a tidier report.

   So the exemptions are DATA, listed one at a time with a reason, and each one is a
   small decision somebody made rather than a rule nobody can see. A line not listed
   here is held to the rule.

   Shape: `${skill}.${section}[${index}] ${cue}` -> [numbers exempted, why]. */
/* Allowlisted after the Dec 2026 bank-wide audit — owner-triaged, each entry
   carrying the reason it is not drift. These are number WORDS doing grammatical
   work: determiners, ordinals, idioms and the names of positions. A reader clever
   enough to tell "one more" from "one lemon" by itself would also start waving real
   drift through, so the judgement is recorded here instead of guessed at there.

   The rule for adding one: the word must not be reporting a quantity the kid is
   meant to read off the screen. If it is, the screen is wrong or the voice is —
   fix one of them. subFrac.steps[0] was exactly that case and was fixed in the
   panel, which is why it is not on this list. */
export const IDIOM_EXEMPTIONS = {
  'equalGroups.reteach[0] row.2': [[1], '"what one group hold" — determiner, not a count'],
  'divAsSharing.reteach[0] row.1': [[1], '"one at a time" — idiom for sharing, not a quantity'],

  'eqFrac.more[0] bar.shade': [[1], '"One more, backwards this time" — another go, not a quantity'],
  'unitRate.steps[0] prompt': [[2], '"Two bags of lemons" — names the two cards in front of her'],
  'addInt.steps[2] pick': [[0], '"Start below zero" — names a position on the line, not a value to read'],
  'addInt.reteach[0] row.1': [[1], '"One more, starting below zero" — another go'],
  'twoStep.steps[0] row.4': [[1], '"One multiply left" — one step remaining, not the number 1'],
  'twoStep.more[0] row.1': [[1], '"One more, with a minus in it" — another go'],
  'twoStep.reteach[0] row.1': [[1], '"on one pan" — names a side of the scale'],
  'cmpInt.steps[0] pick': [[1], '"Tap the warmer one" — pronoun for a choice already on screen'],
  'meanMedian.steps[0] row.1': [[1], '"that one wild forty" — intensifier; the forty IS on screen'],
  'doubleSub.steps[0] line.start': [[2], '"Two dips" — counts the two hops the line draws, not a term'],
  'decNotation.steps[1] pick': [[1], '"one hundredth of a dollar" — names the place, which is the lesson'],
};

/** Is this spoken number exempt on this line? */
export function isIdiom(key, n) {
  const entry = IDIOM_EXEMPTIONS[key];
  return !!entry && entry[0].includes(n);
}
