/* The spoken-quantity scanner — ONE copy, shared by the gate and the report.

   packages/curriculum/test/voice-matches-display.test.js gates on it; and
   scripts/audit-voice-numbers.mjs prints it. A second implementation would let the
   audit clear a bank the gate then rejects, with nothing to say which was lying —
   and given that the first version of this logic carried six separate defects that
   condemned 83 correct owner-authored lines, two copies drifting apart is not a
   hypothetical risk.

   It lives in scripts/ rather than in either package because neither @kampus/engine
   nor @kampus/curriculum imports the other at runtime, and this reads both. Making
   one depend on the other to host a test helper would be the wrong trade.

   Returns { hard, soft, exempt, lines, withNumbers, skills }:
     hard   — the number is NOWHERE on the step. The release blocker.
     soft   — on the step but not on the cued row. Usually legitimate; never gates.
     exempt — a hard hit somebody signed off as idiom. Listed, never hidden. */
import { SPEAK, MOVE_INTROS } from '../packages/curriculum/src/speak.js';
import { teachStepsFor } from '../packages/curriculum/src/teach-steps.js';
import { SECOND_EXAMPLES, PLAN_B } from '../packages/curriculum/src/teach-depth.js';
import { AUTHORED_STEPS } from '../packages/curriculum/src/teach-steps-bank.js';
import { spokenQuantities, spokenComposites, visibleOn, cuedText, shownQuantities, isIdiom, IDIOM_EXEMPTIONS }
  from '../packages/engine/src/spoken-numbers.js';

/* Which lines I wrote and which the owner wrote. The report marks them so a hit
   can be read at a glance as mine to fix or theirs to rule on. */
export const ASSISTANT_AUTHORED = new Set(['equalGroups', 'mulAsRepeatedAdd', 'divAsSharing', 'familySequencedFacts']);

/** Is `n` a digit-group of some composite the screen actually shows? */
const isPartOf = (n, composites) => composites.some(c => {
  const s = String(c), p = String(n);
  return s.includes(p) || c - Math.floor(c / 100) * 100 === n || Math.floor(c / 100) === n;
});

export function scanSpokenNumbers() {
  const hard = [], soft = [], exempt = [];
  let lines = 0, withNumbers = 0, skills = 0;
for (const [skill, script] of Object.entries(SPEAK)) {
  skills++;
  const sections = [
    ['steps', teachStepsFor(skill) || [], script.steps || []],
    ['more', SECOND_EXAMPLES[skill] || [], script.more || []],
    /* THE RE-TEACH DOES NOT NARRATE THE FIRST TEACH PANEL. apps/web/src/year.js
       builds it from PLAN_B[skill][0] || SECOND_EXAMPLES[skill][0] — a different
       example on purpose, which is the point of a re-teach. Comparing those lines
       against the first panel, as my first two versions did, condemned every correct
       one: unitRate's "forty-two dollars for three hours of pet-sitting" is exactly
       what SECOND_EXAMPLES[unitRate][0] puts on screen. Mirror the app or the audit
       is fiction. */
    ['reteach', [(PLAN_B[skill] || [])[0] || (SECOND_EXAMPLES[skill] || [])[0]],
      script.reteach ? [script.reteach] : []],
  ];

  for (const [section, panels, scripts] of sections) {
    scripts.forEach((entry, i) => {
      const step = panels[section === 'reteach' ? 0 : i];
      const visible = visibleOn(step);
      for (const line of entry.lines || []) {
        lines++;
        const heard = spokenQuantities(line.say);
        if (!heard.length) continue;
        withNumbers++;
        const cued = cuedText(step, line.cue);
        const onCue = cued ? cued.flatMap(shownQuantities) : null;
        /* A composite reading that IS on screen satisfies its own parts: if the
           panel shows 148, "one forty-eight" is not two missing numbers. */
        const composites = spokenComposites(line.say).filter(c => visible.includes(c));
        const covered = new Set(composites.flatMap(c => [c, ...String(c).split('').map(Number)]));
        for (const n of new Set(heard)) {
          if (composites.length && !visible.includes(n) && isPartOf(n, composites)) continue;
          const key = `${skill}.${section}[${i}] ${line.cue}`;
          const where = {
            skill, section, index: i, cue: line.cue, n,
            say: line.say, visible: [...new Set(visible)].sort((a, b) => a - b),
            assistant: ASSISTANT_AUTHORED.has(skill),
          };
          if (!visible.includes(n)) {
            /* Listed, never hidden: an exemption somebody signed off is still shown,
               so a wrong one can be found and withdrawn. */
            (isIdiom(key, n) ? exempt : hard).push({ ...where, key });
          } else if (onCue && !onCue.includes(n)) soft.push({ ...where, onCue: [...new Set(onCue)] });
        }
      }
    });
  }
}


  return { hard, soft, exempt, lines, withNumbers, skills };
}
