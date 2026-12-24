/* The sheets' laws — the ones a rendered check cannot see.
 *
 * test_layouts.mjs drives the real sheets in a browser and asserts what is on screen:
 * the rows, the lock, the Now pill, that tapping outside closes. Everything in THIS
 * file is a rule that a passing screenshot is perfectly compatible with.
 *
 * The one that matters most is the first. A Voice & pace sheet holding its own copy
 * of Slower and Quiet looks right, behaves right for one session, and then disagrees
 * with the lesson's voice bar the moment a kid uses both — the sheet says Quiet is
 * on, Hope keeps reading, and nothing is visibly broken anywhere. The owner named it
 * directly: one owner of that state, don't fork it. A DOM test cannot tell a prop
 * from a local copy, so it is checked at the source.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EVENTS } from '../src/metrics.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
/* Comments stripped, for the checks that assert something is ABSENT. The first
   version of the motion check failed on this file's own comment explaining that a
   sheet must not animate — a lint that flags the sentence describing the law is the
   same bug as one that misses the law being broken. Deliberately simple, and
   therefore wrong inside a string containing `//`; there is none here. */
const code = (rel) => read(rel).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');

const SHEETS_SRC = 'packages/ui/src/sheets.jsx';
const HOME_SRC = 'packages/ui/src/home-one.jsx';
const APP_SRC = 'apps/web/src/App.jsx';

describe('the sheets own no settings of their own', () => {
  it('keeps no state for Slower, Quiet or the pace', () => {
    const src = read(SHEETS_SRC);
    /* A forked copy announces itself as a setter. There is no legitimate reason for
       a sheet to hold one of these: the app owns settings.voiceRate and
       settings.sound, and the lesson's voice bar writes the same two. */
    const setters = [...src.matchAll(/\bset(?:Quiet|Slower|Rate|Muted|Voice|Pace)\b/g)].map(m => m[0]);
    expect(setters, 'a sheet is keeping its own voice state').toEqual([]);
  });

  it('reads Slower and Quiet in as props and writes them straight back out', () => {
    const src = read(SHEETS_SRC);
    expect(src, 'VoicePaceSheet must take the state, not make it')
      .toMatch(/export function VoicePaceSheet\(\{[^}]*\bslower\b[^}]*\bquiet\b[^}]*\}/s);
    expect(src, 'and hand every change back to its owner').toMatch(/onSet\('slower',/);
    expect(src, 'and hand every change back to its owner').toMatch(/onSet\('quiet',/);
  });

  it('is wired to the app settings the voice bar already writes', () => {
    const app = read(APP_SRC);
    /* Not a new setting, and not a new default: Slower off restores null — the
       band's own default — rather than a number typed here. If this ever writes to
       anything but setVoiceRate/setMuted, there are two owners again. */
    expect(app).toMatch(/payload\.set === 'slower'.*setVoiceRate\(payload\.on \? SLOWER_RATE : null\)/s);
    expect(app).toMatch(/payload\.set === 'quiet'.*setMuted\(payload\.on\)/s);
  });

  it('does not invent story mode: it lists it and says it is not ready', () => {
    const src = read(SHEETS_SRC);
    /* The baseline interview asks "story or direct?" and §1 says the character is
       optional, but the only code honouring it is WaitingOrder's `direct` prop,
       which nothing passes. A switch wired to nothing is worse than one that admits
       it: a parent would set it and believe it took. */
    expect(src, 'story mode must render from a real value or not at all')
      .toMatch(/storyMode == null/);
    expect(src, 'and must say why it is off').toMatch(/tag="not yet"/);
    const biz = read('packages/ui/src/business-setup.jsx');
    expect(biz, 'if `direct` ever gets a caller, this exemption is stale and must go')
      .toMatch(/WaitingOrder\(\{[^}]*direct = false/s);
  });
});

describe('every sheet reports itself', () => {
  it('declares an open and a close in the vocabulary', () => {
    expect(Object.values(EVENTS)).toContain('sheet_opened');
    expect(Object.values(EVENTS)).toContain('sheet_closed');
  });

  it('emits both from the one place that knows which sheet is open', () => {
    const home = read(HOME_SRC);
    expect(home).toMatch(/onEvent\('sheet', \{ action: 'open'/);
    expect(home).toMatch(/onEvent\('sheet', \{ action: 'close'/);
    /* Three sheets, three openers, ONE closer. A second close path is how a sheet
       starts reporting opens it never reports closing — which reads as a kid who
       opened the menu and never left it. */
    const opens = [...home.matchAll(/open\(SHEETS\.[A-Z_]+,/g)].length;
    expect(opens, 'one opener per sheet').toBe(3);
    const closers = [...home.matchAll(/onClose=\{close\}/g)].length;
    expect(closers, 'every sheet closes through the same handler').toBe(3);
  });

  it('carries how she got out, not just that she did', () => {
    const src = read(SHEETS_SRC);
    /* The read that matters. A kid who only ever leaves by tapping the scrim never
       found the button; a kid who only ever presses Escape is on a keyboard. A bare
       count of closes says neither. */
    for (const via of ['scrim', 'key', 'button', 'here_row'])
      expect(src, `no close reports '${via}'`).toMatch(new RegExp(`\\('${via}'\\)`));
    expect(read(HOME_SRC), 'and navigating away is a close too').toMatch(/close\('navigate'\)/);
  });

  it('counts every rail press, including the two that open a sheet', () => {
    const home = read(HOME_SRC);
    /* Hope and the avatar open sheets rather than navigating. If they stopped
       reporting, rail_tap would show a rail half-used by kids who were using all of
       it — the exact shape of a metric that lies while looking measured. */
    expect(home).toMatch(/onEvent\('rail', \{ id, from: 'rail' \}\)/);
    expect(home, 'a destination chosen in the menu is still a rail destination')
      .toMatch(/onEvent\('rail', \{ id, from: 'menu' \}\)/);
  });
});

describe('a kid can always get out', () => {
  it('offers three ways out of every sheet', () => {
    const src = read(SHEETS_SRC);
    expect(src, 'tapping outside').toMatch(/data-sheet-scrim.*onClick/s);
    expect(src, 'Escape').toMatch(/e\.key === 'Escape'/);
    expect(src, 'and a line saying the outside works').toMatch(/tap anywhere outside to close/);
  });

  it('puts the exit above the touch floor even though the board draws it smaller', () => {
    const src = read(SHEETS_SRC);
    /* The board's Got it pill is 40px. §0's 56 is a TOUCH TARGET, not a style, and
       this is the sheet's only explicit exit — so the visible pill is the board's 40
       and the button around it is the law's 56. Both authorities keep the thing they
       were protecting; neither is quietly overruled. */
    expect(src).toMatch(/height: PILL_MIN_HEIGHT/);
    expect(src).toMatch(/data-dismiss-pill[\s\S]{0,200}height: 40/);
  });

  it('hands focus back to the control that opened it', () => {
    const src = read(SHEETS_SRC);
    /* Otherwise closing the menu drops focus at the top of the document, and a kid
       on a keyboard has to tab the whole rail again to get back where she was. */
    expect(src).toMatch(/opener\.current\?\.focus\?\.\(\)/);
    expect(src, 'and traps Tab while it is open').toMatch(/e\.key !== 'Tab'/);
  });

  it('moves nothing when it opens', () => {
    const src = code(SHEETS_SRC);
    /* §0: reduced motion holds instead of sweeping — and a sheet that slides is a
       control moving under a kid mid-tap. There is no transition at all here, at any
       motion setting, so there is nothing to get wrong per setting. */
    expect(src, 'a sheet must not animate in').not.toMatch(/transition|animation|@keyframes|motion\./);
  });
});

describe('the sheets are part of the one-thing Home, not a second flag', () => {
  it('ships behind the same single flag', () => {
    const app = read(APP_SRC);
    expect([...app.matchAll(/flagOn\(/g)].length, 'still exactly one gate').toBe(1);
    expect(app).toMatch(/flagOn\(flags, 'one_thing_home'\)/);
    /* The sheets are reached only through the gated Home, so App never names them.
       If App imports a sheet directly, something outside the flag can open one. */
    expect(app, 'App must not reach a sheet around the flag').not.toMatch(/@kampus\/ui\/sheets/);
  });

  it('is not passing because it is reading nothing', () => {
    for (const rel of [SHEETS_SRC, HOME_SRC, APP_SRC]) {
      const src = read(rel);
      expect(src.length, `${rel} read as empty`).toBeGreaterThan(3000);
    }
    expect(read(SHEETS_SRC), 'the sheets file must define all three')
      .toMatch(/MenuSheet[\s\S]*WhatsNextSheet[\s\S]*VoicePaceSheet/);
  });
});
