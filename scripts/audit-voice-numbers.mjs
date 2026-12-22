/* Does Hope ever say a number that is not on the screen?
 *
 *   node scripts/audit-voice-numbers.mjs            the report
 *   node scripts/audit-voice-numbers.mjs --gate     exit 1 on any hard hit
 *
 * The §4 release blocker, run across the WHOLE spoken bank rather than only the
 * four assistant-authored skills. The owner's ruling: an audit first, not a gate —
 * a 702-line assertion dropped on an owner-authored bank would quietly become
 * re-authoring by test. So this reports, the owner triages, and `--gate` is the
 * switch that makes it a blocker once the bank is clean.
 *
 * Two tiers, because they mean different things:
 *
 *   HARD — the quantity appears NOWHERE on the step. Hope says a number the kid
 *          cannot see. This is the bug the plan refuses to ship: invisible to every
 *          adult who glances at a correct-looking screen, and discoverable only by a
 *          child who trusted the voice, answered what she heard, and was marked
 *          wrong with no way to find out she was right.
 *
 *   SOFT — the quantity is on the step but not on the row or card the line cues.
 *          Usually legitimate (she previews the next row, or restates the question
 *          while pointing at the first one) and occasionally a mis-cue, so it is
 *          listed separately and never gates.
 */
import { SPEAK, MOVE_INTROS } from '../packages/curriculum/src/speak.js';
import { teachStepsFor } from '../packages/curriculum/src/teach-steps.js';
import { SECOND_EXAMPLES, PLAN_B } from '../packages/curriculum/src/teach-depth.js';
import { AUTHORED_STEPS } from '../packages/curriculum/src/teach-steps-bank.js';
import { spokenQuantities, spokenComposites, visibleOn, cuedText, shownQuantities, isIdiom, IDIOM_EXEMPTIONS }
  from '../packages/engine/src/spoken-numbers.js';

const GATE = process.argv.includes('--gate');
const ASSISTANT_AUTHORED = new Set(['equalGroups', 'mulAsRepeatedAdd', 'divAsSharing', 'familySequencedFacts']);

/** Is `n` a digit-group of some composite the screen actually shows? */
const isPartOf = (n, composites) => composites.some(c => {
  const s = String(c), p = String(n);
  return s.includes(p) || c - Math.floor(c / 100) * 100 === n || Math.floor(c / 100) === n;
});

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

/* Move intros narrate a lesson move, not a teach panel — there is no screen of
   numbers behind them to compare against, so they are counted and skipped rather
   than reported as clean. Saying "no hits" about text nothing checked would be the
   same class of lie this whole script exists to catch. */
const introLines = Object.values(MOVE_INTROS).reduce((n, v) => n + (v.lines?.length || 0), 0);

const show = (h) => `  ${h.assistant ? '*' : ' '} ${h.skill}.${h.section}[${h.index}] ${h.cue}\n`
  + `      says ${h.n} · screen has ${h.visible.join(', ') || 'no numbers'}`
  + (h.onCue ? ` · cued row has ${h.onCue.join(', ') || 'none'}` : '') + `\n`
  + `      "${h.say}"\n`;

console.log(`\nSPOKEN-QUANTITY AUDIT — ${skills} skills, ${lines} lines checked `
  + `(${withNumbers} carry a quantity), ${introLines} move-intro lines not applicable\n`);

console.log(`HARD — Hope says a number that is nowhere on the step: ${hard.length}`);
for (const h of hard) console.log(show(h));

console.log(`\nSOFT — on the step but not on the cued row: ${soft.length}`);
for (const h of soft) console.log(show(h));

console.log(`\nEXEMPT — signed off as idiom, shown so a wrong call can be withdrawn: ${exempt.length}`);
for (const h of exempt) console.log(`${show(h)}      ↳ ${IDIOM_EXEMPTIONS[h.key]?.[1]}\n`);

console.log(`\n  * = assistant-authored (Dec 2026). Unmarked lines are owner-authored.`);
console.log(hard.length
  ? `\n  ${hard.length} hard hit${hard.length === 1 ? '' : 's'} for owner triage: real drift gets fixed, `
    + `legitimate idiom gets allowlisted.\n`
  : `\n  No hard hits. The bank is clean — safe to promote this to a blocker (--gate).\n`);

if (GATE && hard.length) process.exit(1);
