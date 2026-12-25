/* The Focus Settings, as WIRED. focus.test.js proves the model; this proves the
 * product honours it, and that the two settings it cannot honour stay honest.
 *
 * These are the failures a screenshot cannot show: a setting read live that should be
 * snapshot, a second place that re-reads the sound flag and bypasses the composition,
 * a pill with no label, a switch quietly forked into local state.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { FOCUS, FOCUS_IDS } from '../src/focus.js';

const ROOT = new URL('../../../', import.meta.url).pathname;
const read = (rel) => readFileSync(ROOT + rel, 'utf8');
// Comments argue for the rules; absence checks must not read the argument as a breach.
const code = (rel) => read(rel).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

const APP = 'apps/web/src/App.jsx';
const PANEL = 'packages/ui/src/parents.jsx';

describe('the panel can only offer what the product honours', () => {
  const panel = read(PANEL);

  it('builds its pills from the registry, not from a list of its own', () => {
    /* A hand-written option list is how a value gets offered that focusFor() will
       silently fall back on — the grown-up taps it, the pill highlights, and nothing
       changes. */
    expect(panel).toMatch(/options=\{def\.values\.map/);
    for (const id of FOCUS_IDS)
      expect(panel, `${id}'s values must not be retyped in the panel`)
        .not.toContain(JSON.stringify(FOCUS[id].values));
  });

  it('has a label for every value of every setting', () => {
    /* A missing label renders a pill with no text in it. */
    const block = panel.slice(panel.indexOf('const FOCUS_LABELS'), panel.indexOf('export function FocusSettings'));
    for (const id of FOCUS_IDS) {
      expect(block, `${id} needs a label block`).toContain(`${id}:`);
      for (const v of FOCUS[id].values) {
        const key = /^[a-z][a-z0-9_]*$/.test(v) ? v : `'${v}'`;
        expect(block, `${id}.${v} needs a label`).toMatch(new RegExp(`${key}: *'`));
      }
    }
  });

  it('tells a grown-up which changes wait for her next start', () => {
    /* Without this the two snapshot settings look like they did not take. */
    expect(panel).toContain('!def.live &&');
    expect(panel).toContain('data-focus-deferred');
  });

  it('says which answers are recorded but not yet honoured', () => {
    /* Otherwise a grown-up taps "Plain" on the call and nothing in the app changes,
       which is the same lie the kid's sheet refuses to tell. */
    expect(panel).toContain('def.pending &&');
    expect(panel).toContain('data-focus-pending');
  });

  it('holds no state of its own', () => {
    const block = code(PANEL).slice(code(PANEL).indexOf('export function FocusSettings'));
    expect(block.slice(0, 1200)).not.toMatch(/useState|useReducer/);
  });
});

describe('one namespace, one writer', () => {
  const app = code(APP);

  it('writes focus through the engine, never into settings directly', () => {
    expect(app).toContain('setFocus(s.settings, id, value)');
    for (const id of FOCUS_IDS)
      expect(app, `${id} must not be written as a top-level setting`)
        .not.toMatch(new RegExp(`setS\\('${id}'`));
  });

  it('keeps the family\'s sound setting off the kid\'s Quiet flag', () => {
    /* `settings.sound` is a boolean the voice bar writes. A three-way stored there
       would make `sound !== false` read 'silent' as sound being ON. */
    expect(app).not.toMatch(/setS\('sound', *'(on|voice_only|silent)'/);
    expect(FOCUS.audio.values).not.toContain(true);
  });

  it('routes muting through audioAllows, with no second reader left behind', () => {
    expect(app).toContain('audioAllows(focusLive, { quiet: quietNow }).voice');
    /* The two inline `settings?.sound === false` muted props that sitting 10 found
       are the exact bug this guards: either would have ignored `audio: 'silent'`
       while everything looked wired. One reading survives — the voice sheet's own
       Quiet row, which is about her button and not about muting. */
    const readers = app.match(/settings\?\.sound === false/g) || [];
    expect(readers.length, 'only the sheet\'s Quiet display may re-read it').toBe(2);
    expect(app).not.toMatch(/muted=\{state\.settings/);
  });
});

describe('what may move mid-session, and what may not', () => {
  const app = code(APP);

  it('composes the live reading with the one taken at session start', () => {
    expect(app).toContain('const focusLive = focusFor(state.settings)');
    expect(app).toMatch(/focusAtStart = useMemo\(\(\) => focusFor\(state\.settings\), \[\]\)/);
    expect(app).toContain('effectiveFocus(focusLive, focusAtStart)');
  });

  it('gives her Home the composed reading and the panel the live one', () => {
    /* Backwards, the grown-up's taps would appear not to register, and her screen
       would rearrange while she was on it. */
    expect(app).toContain('homeOneData(state, focus)');
    expect(app).toContain('focus: focusLive,');
  });
});

describe('celebrations go through one gate', () => {
  it('asks the engine rather than comparing the level in a component', () => {
    for (const rel of ['packages/ui/src/lesson.jsx', 'packages/ui/src/business.jsx',
      'packages/ui/src/assessment.jsx']) {
      const src = code(rel);
      expect(src, `${rel} must ask celebrationLevel`).toContain('celebrationLevel(');
      for (const v of FOCUS.celebrations.values)
        expect(src, `${rel} must not test the level itself`).not.toContain(`'${v}'`);
    }
  });

  it('lets reduced motion still win at every juice site', () => {
    /* `reduced ||` and not just `!cel.x`: celebrationLevel already folds reduced in,
       and keeping the local signal means a site cannot lose it by being passed a
       focus object from somewhere stale. */
    const lesson = code('packages/ui/src/lesson.jsx');
    expect(lesson).toContain('reduced={reduced || !cel.burst}');
    expect(lesson).toContain('reduced={reduced || !cel.countUp}');
    expect(code('packages/ui/src/business.jsx')).toContain('muted: muted || !cel.sound');
    /* Assessment is the site that actually broke: it had no local `reduced`, so the
       first version passed Confetti a bare `!cel.burst` — FALSE on full celebrations,
       which overrides `reduced ?? prefersReduced` and turns the burst back on for a
       family that asked for stillness. Every juice site keeps the device signal. */
    expect(code('packages/ui/src/assessment.jsx')).toContain('reduced={reduced || !cel.burst}');
    for (const rel of ['packages/ui/src/lesson.jsx', 'packages/ui/src/business.jsx',
      'packages/ui/src/assessment.jsx'])
      expect(code(rel), `${rel} must not hand a juice site a bare celebration level`)
        .not.toMatch(/reduced=\{!cel\./);
  });
});

describe('the two that are recorded and not yet honoured say so', () => {
  it('keeps story listed, off, and tied to a host that does not exist', () => {
    /* THE SITTING 10 FINDING. §1's recurring customer is built and mounted nowhere:
       WaitingOrder renders only in the test gallery, nothing creates `biz.order`, and
       the order lines are unauthored. The day it is mounted, this test fails and the
       row is meant to go live. */
    const app = code(APP);
    expect(app).toContain('story: null,');
    expect(app).not.toContain('WaitingOrder');
    expect(code('packages/ui/src/home-one.jsx')).toContain('storyMode={d.voice?.story ?? null}');
    expect(code('packages/ui/src/sheets.jsx')).toContain('tag="not yet"');
  });

  it('keeps Hope-reads recorded but unthreaded, and does not half-honour it', () => {
    /* `voice: on_request` needs `autoplay` at every reading surface — the lesson, the
       quiz, the test, the stand AND placement, which is day one. Honouring it in four
       of six would read as "only when asked" and still talk over her in the other
       two, so it is recorded and not yet wired, deliberately. */
    expect(code(APP)).not.toContain('autoplay=');
    expect(code('packages/ui/src/say-it-show-it.jsx')).toContain('autoplay = true');
  });

  it('declares both of them in the registry rather than in a comment', () => {
    /* So the reason has to be updated when the behaviour lands, instead of a stale
       one outliving it — which is exactly what sitting 10 found in the
       `order_dismissed` declaration, still saying "lands in sitting 5". */
    for (const id of ['story', 'voice']) {
      expect(FOCUS[id].pending, `${id} must declare why it is not honoured`).toBeTruthy();
      expect(FOCUS[id].pending.length).toBeGreaterThan(30);
    }
    for (const id of FOCUS_IDS.filter(i => !['story', 'voice'].includes(i)))
      expect(FOCUS[id].pending, `${id} is honoured and must not claim otherwise`).toBeUndefined();
  });
});
