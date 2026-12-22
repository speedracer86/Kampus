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
import { MOVE_INTROS } from '../packages/curriculum/src/speak.js';
import { IDIOM_EXEMPTIONS } from '../packages/engine/src/spoken-numbers.js';
/* One scanner, shared with the gate in packages/curriculum/test/voice-matches-display.test.js.
   See scripts/voice-scan.mjs for why it is not duplicated here. */
import { scanSpokenNumbers, ASSISTANT_AUTHORED } from './voice-scan.mjs';

const GATE = process.argv.includes('--gate');
const { hard, soft, exempt, lines, withNumbers, skills } = scanSpokenNumbers();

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
