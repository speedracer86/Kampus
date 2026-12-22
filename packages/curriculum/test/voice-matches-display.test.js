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
import { spokenQuantities, shownQuantities as shownIn, isIdiom } from '../../engine/src/spoken-numbers.js';

/* One reader, shared with scripts/audit-voice-numbers.mjs. A second copy here would
   mean the audit could clear a bank this gate then rejects, with nothing to say
   which was lying. */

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
              if (isIdiom(`${skill}.${section}[${i}] ${line.cue}`, heard)) continue;
              expect(visible, `${skill}.${section}[${i}] ${line.cue}: Hope says ${heard}, `
                + `screen shows ${visible.join(', ') || 'nothing'} — "${line.say}" over "${row.value}"`)
                .toContain(heard);
            }
          }
        });
      });
    }

    it(`${skill} · reteach`, () => {
      /* The re-teach does NOT re-open the first teach panel. apps/web/src/year.js
         builds it from PLAN_B || SECOND_EXAMPLES — a different example on purpose.
         This originally compared against AUTHORED_STEPS[0] and passed only because
         these four reteach scripts happen to name no quantities; the audit script
         hit the same bug and condemned a dozen correct owner-authored lines for it. */
      const lines = SPEAK[skill]?.reteach?.lines || [];
      expect(lines.length, `${skill} has no reteach script`).toBeGreaterThan(0);
      const panel = (SECOND_EXAMPLES[skill] || [])[0];
      const visible = [
        ...shownIn(panel?.prompt), ...shownIn(panel?.takeaway), ...shownIn(panel?.hint),
        ...(panel?.walk?.rows || []).flatMap(r => [...shownIn(r.value), ...shownIn(r.how)]),
      ];
      for (const line of lines)
        for (const heard of spokenQuantities(line.say)) {
          if (isIdiom(`${skill}.reteach[0] ${line.cue}`, heard)) continue;
          expect(visible, `${skill} reteach: Hope says ${heard}, panel shows ${visible.join(', ')} — "${line.say}"`)
            .toContain(heard);
        }
    });
  }
});
