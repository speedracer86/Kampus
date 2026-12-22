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

   SCOPE: THE WHOLE BANK, as of 22 Dec 2026. It started at the four assistant-
   authored skills, because a 702-line assertion dropped on owner-authored content
   would have become re-authoring by test — the owner's call was an audit first, a
   gate second. That ran (scripts/audit-voice-numbers.mjs), the owner triaged the
   twelve hits it found, and the ruling closed the question: one real drift fixed in
   the PANEL rather than the voice (subFrac's bar never enacted its own removal, so
   Hope alone carried "five twelfths left"), eleven number-words allowlisted as
   grammar with their reasons, and the gate promoted. The drift class is now closed
   before a pilot kid can hear it.

   The four-skill section below stays as it was. It reads `walk` rows directly and
   is narrower than the bank-wide scan, which is the point: if the shared scanner
   ever regresses to vacuous truth, this hand-written one still has teeth. A gate
   with no independent check behind it is a gate that can pass by being broken. */

import { describe, it, expect } from 'vitest';
import { SPEAK } from '../src/speak.js';
import { AUTHORED_STEPS } from '../src/teach-steps-bank.js';
import { SECOND_EXAMPLES } from '../src/teach-depth.js';
import { PILOT_GAPS } from '../../engine/src/gaps.js';
import { spokenQuantities, shownQuantities as shownIn, isIdiom, IDIOM_EXEMPTIONS } from '../../engine/src/spoken-numbers.js';
import { scanSpokenNumbers } from '../../../scripts/voice-scan.mjs';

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


/* ---- THE GATE, bank-wide (owner ruling, 22 Dec 2026) ---------------------------
   The four-skill section above checks the pilot-path lines by hand. This checks all
   697 of them through the same scanner the audit report prints, so the two can never
   disagree about whether the bank is clean. */
describe('the release blocker, over the whole spoken bank', () => {
  const { hard, soft, exempt, lines, skills } = scanSpokenNumbers();

  it('Hope never says a number that is nowhere on the step', () => {
    const show = (h) => `${h.skill}.${h.section}[${h.index}] ${h.cue}: says ${h.n}, `
      + `screen has ${h.visible.join(', ') || 'nothing'} — "${h.say}"`;
    expect(hard.map(show), `${hard.length} hard hit(s). Either the voice is wrong or the `
      + 'screen is incomplete — fix one of them. An entry in IDIOM_EXEMPTIONS is only for a '
      + 'number WORD doing grammatical work ("one more", "below zero"), never for a quantity '
      + 'she is meant to read off the screen.').toEqual([]);
  });

  it('actually read the bank — a scan of nothing would pass the check above', () => {
    /* The failure this whole exercise exists to catch. An empty scan satisfies
       toEqual([]) perfectly, and so does a scanner whose field names are wrong: the
       first version of visibleOn invented `bar.total` and `line.from`, and would
       have reported a spotless bank about text it never looked at. */
    expect(skills).toBeGreaterThanOrEqual(80);
    expect(lines).toBeGreaterThanOrEqual(690);
    expect(soft.length + exempt.length, 'the scanner found nothing at all, which means '
      + 'it is reading the wrong fields, not that the bank is perfect').toBeGreaterThan(0);
  });

  it('declares no exemption for a line that is already clean', () => {
    /* A stale exemption is worse than none: it reads as a known problem long after
       the line was fixed, and quietly re-permits the pattern if it ever returns. */
    const claimed = new Set(exempt.map(h => h.key));
    for (const key of Object.keys(IDIOM_EXEMPTIONS))
      expect(claimed, `IDIOM_EXEMPTIONS["${key}"] fires on nothing — delete it`).toContain(key);
  });

  it('every exemption carries its reason', () => {
    for (const [key, [nums, why]] of Object.entries(IDIOM_EXEMPTIONS)) {
      expect(nums.length, `${key} exempts no number`).toBeGreaterThan(0);
      expect((why || '').length, `${key} has no reason — the next person cannot judge it`)
        .toBeGreaterThan(20);
    }
  });
});
