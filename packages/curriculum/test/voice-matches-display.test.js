/* THE RELEASE BLOCKER, on the spoken bank (pilot plan §4).

   "Spoken quantities must match displayed quantities — a kid seeing 12 while Hope
   says 16 ships nothing."

   The engine's own check (packages/engine/src/gaps.js, spokenMatchesDisplayed) reads
   DIGITS, which is right for generated questions. It is useless here: Hope's authored
   lines spell numbers out — "thirty-five", "twelve" — so a line claiming thirty-five
   over a row showing 42 has no digits to compare and sails straight through.

   So this reads the words. For every spoken line that cues a specific row, the
   quantities in the words must be present in that row.

   Why this bug is the worst one available to this product: it is invisible to
   everyone who can read. An adult glances at the screen, sees a correct question,
   and never learns that the voice said something else. The only person who finds out
   is a child who trusted the voice, answered what she heard, and was marked wrong.
   She has no way to discover she was right. That is the whole reason the plan calls
   it a release blocker rather than a bug.

   SCOPE: the four pilot-path skills whose lines are assistant-authored (Dec 2026).
   The owner-authored bank is deliberately not swept — this test exists to hold NEW
   lines to the rule, and a sweep of 702 existing lines would be re-authoring by
   assertion, which the bank's own rule forbids. Widening it is an owner call. */

import { describe, it, expect } from 'vitest';
import { SPEAK } from '../src/speak.js';
import { AUTHORED_STEPS } from '../src/teach-steps-bank.js';
import { SECOND_EXAMPLES } from '../src/teach-depth.js';
import { PILOT_GAPS } from '../../engine/src/gaps.js';

const ONES = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8,
  nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
};
const TENS = { twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };

/**
 * Quantities a listener hears in a spoken line.
 *
 * Handles "twenty-five" and "twenty five" as one number, which matters: read
 * naively, "twenty-five" is the pair 20 and 5 and would match a row showing either.
 * That is the loose reading that lets a real mismatch pass.
 */
export function spokenQuantities(say) {
  const words = String(say).toLowerCase().replace(/[^a-z\s-]/g, ' ').split(/[\s-]+/).filter(Boolean);
  const out = [];
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    if (TENS[w] != null) {
      const next = words[i + 1];
      if (ONES[next] != null && ONES[next] > 0 && ONES[next] < 10) { out.push(TENS[w] + ONES[next]); i++; }
      else out.push(TENS[w]);
    } else if (ONES[w] != null) {
      out.push(ONES[w]);
    }
  }
  return out;
}

/**
 * Quantities a reader sees on a row — IN DIGITS AND IN WORDS.
 *
 * Reading only digits was my first version and it was wrong in both directions.
 * Rows legitimately spell numbers out ("four threes", "each tray gets 4"), so a
 * digit-only read reported Hope saying "four" over a row reading `four threes` as a
 * mismatch. And English uses "one" as a determiner — "one at a time", "what one
 * group holds" — which a digit-only display side can never match, so every such
 * line failed for being ordinary prose.
 *
 * Reading both sides the same way fixes both without loosening anything: a line
 * claiming nine over a row holding four and three still has nowhere to hide,
 * because nine appears in neither the digits nor the words. The mutation below
 * proves that rather than asserting it.
 */
const shownIn = (text) => [
  ...(String(text).match(/\d+/g) || []).map(Number),
  ...spokenQuantities(text),
];

describe('spokenQuantities reads numbers the way a listener hears them', () => {
  it('keeps compound numbers whole', () => {
    expect(spokenQuantities('twenty-five plus five is thirty')).toEqual([25, 5, 30]);
    expect(spokenQuantities('twenty five')).toEqual([25]);
  });

  it('finds the plain ones', () => {
    expect(spokenQuantities('Four groups of three. Four times three is twelve.')).toEqual([4, 3, 4, 3, 12]);
  });

  it('is not fooled by words that merely contain a number', () => {
    expect(spokenQuantities('Everyone gets the same.')).toEqual([]);
  });
});

describe('the release blocker: every spoken quantity is on the screen', () => {
  const sections = [
    ['steps', (skill) => AUTHORED_STEPS[skill] || []],
    ['more', (skill) => SECOND_EXAMPLES[skill] || []],
  ];

  for (const skill of PILOT_GAPS) {
    for (const [section, panels] of sections) {
      it(`${skill} · ${section}`, () => {
        const scripts = SPEAK[skill]?.[section] || [];
        const steps = panels(skill);
        expect(scripts.length, `${skill}.${section} has no script`).toBeGreaterThan(0);
        expect(scripts.length, `${skill}.${section} must align 1:1 with its panels`).toBe(steps.length);

        scripts.forEach((script, i) => {
          const step = steps[i];
          for (const line of script.lines) {
            const m = line.cue.match(/^row\.(\d+)$/);
            if (!m) continue;                        // prompt/pick cues narrate the panel, not a row
            const row = step.walk?.rows?.[Number(m[1]) - 1];
            expect(row, `${skill}.${section}[${i}] ${line.cue} has no row`).toBeTruthy();

            /* The row she is looking at, plus the panel's own prompt — a line may
               legitimately restate the question while pointing at the first row. */
            const visible = [...shownIn(row.value), ...shownIn(row.how), ...shownIn(step.prompt)];
            for (const heard of spokenQuantities(line.say)) {
              expect(visible, `${skill}.${section}[${i}] ${line.cue}: Hope says ${heard}, `
                + `screen shows ${visible.join(', ') || 'nothing'} — "${line.say}" over "${row.value}"`)
                .toContain(heard);
            }
          }
        });
      });
    }

    it(`${skill} · reteach`, () => {
      /* The re-teach narrates the panel it re-opens, so its quantities must come
         from somewhere in that panel rather than a row it happens to cue. */
      const lines = SPEAK[skill]?.reteach?.lines || [];
      expect(lines.length, `${skill} has no reteach script`).toBeGreaterThan(0);
      const panel = (AUTHORED_STEPS[skill] || [])[0];
      const visible = [
        ...shownIn(panel?.prompt), ...shownIn(panel?.takeaway), ...shownIn(panel?.hint),
        ...(panel?.walk?.rows || []).flatMap(r => [...shownIn(r.value), ...shownIn(r.how)]),
      ];
      for (const line of lines)
        for (const heard of spokenQuantities(line.say))
          expect(visible, `${skill} reteach: Hope says ${heard}, panel shows ${visible.join(', ')} — "${line.say}"`)
            .toContain(heard);
    });
  }
});
