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
import { ORDER_LINES } from '../src/identity.js';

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

/* The six auto-reading surfaces. Named here rather than counted at a call site,
 * because the law is ALL OR NONE: honouring `voice: on_request` at five of them reads
 * as "only when asked" and still talks over her at the sixth, and nothing on screen
 * would look wrong. The list is the test.
 *
 * The stand is deliberately NOT among them. Its customer line has only ever read on a
 * tap (`data-hear`), so "on request" was already its behaviour — sitting 10's note
 * counted it as the sixth and was wrong twice over: the sixth is the move host, and
 * `PlacementRunner` / `AssessmentRunner` are PASS-THROUGHS that reach the reader
 * through `Question` rather than reading themselves. Placement still matters most —
 * it is day one — which is why its pass-through is asserted separately below.
 */
const READING_SURFACES = [
  ['packages/ui/src/lesson.jsx', 'TeachSteps', 'the teach panel'],
  ['packages/ui/src/lesson.jsx', 'ReteachView', 'the re-teach takeover'],
  ['packages/ui/src/lesson.jsx', 'MoveHost', 'the move host'],
  ['packages/ui/src/lesson.jsx', 'SnagScreen', 'the Snag'],
  ['packages/ui/src/quiz.jsx', 'QuizRound', 'the quiz/test paper'],
  ['packages/ui/src/question.jsx', 'Question', 'the question surface'],
];
/** Surfaces that do not read, but own a reader and must hand the setting down. */
const PASS_THROUGH = [
  ['packages/ui/src/placement.jsx', 'PlacementRunner', 'placement — day one'],
  ['packages/ui/src/assessment.jsx', 'AssessmentRunner', 'the quiz and test papers'],
];

describe('Hope reads on request, everywhere or nowhere', () => {
  it('gives every auto-reading surface the setting', () => {
    for (const [rel, comp, what] of READING_SURFACES) {
      const src = code(rel);
      const at = src.indexOf(`function ${comp}(`);
      expect(at, `${comp} not found in ${rel}`).toBeGreaterThan(-1);
      const sig = src.slice(at, src.indexOf(') {', at));
      /* MoveHost's prop is `autoNarrate` — it predates the setting and already meant
         exactly this. DailyLesson feeds it from autoRead; that join is asserted
         below, so the older name is accepted here rather than renamed for tidiness. */
      expect(sig, `${what} (${comp}) must take the setting`)
        .toMatch(comp === 'MoveHost' ? /autoNarrate/ : /autoRead/);
    }
  });

  it('hands it down through the surfaces that own a reader without being one', () => {
    for (const [rel, comp, what] of PASS_THROUGH) {
      const src = code(rel);
      const at = src.indexOf(`function ${comp}(`);
      expect(at, `${comp} not found`).toBeGreaterThan(-1);
      expect(src.slice(at, src.indexOf(') {', at)), `${what} must take autoRead`)
        .toContain('autoRead');
      expect(src.slice(at), `${what} must pass it to its Question`)
        .toContain('autoRead={autoRead}');
    }
  });

  it('joins the move host\'s older prop name to the setting', () => {
    expect(code('packages/ui/src/lesson.jsx')).toContain('autoNarrate={!quiet && autoRead}');
  });

  it('and actually gates the unprompted read on it, not just accepts the prop', () => {
    /* A prop threaded and never read is the quietest way to ship a dead setting. */
    for (const rel of [...new Set(READING_SURFACES.map(r => r[0]))]) {
      const src = code(rel);
      for (const m of src.matchAll(/const cancel = \(([^)]*)\)/g))
        expect(m[1], `an unprompted read in ${rel} that ignores the setting`)
          .toMatch(/autoRead|autoNarrate/);
      for (const m of src.matchAll(/useScript\(\{\s*([^\n]*)/g))
        expect(m[1], `a script in ${rel} that autoplays regardless`).toContain('autoplay: autoRead');
    }
  });

  it('threads it from one composed reading, not six local guesses', () => {
    const app = code(APP);
    expect(app).toContain('const autoRead = readsUnprompted(focusLive, { quiet: quietNow })');
    // Every top-level surface App renders that owns one of the six.
    for (const comp of ['DailyLesson', 'QuizRound', 'AssessmentRunner', 'PlacementRunner']) {
      const at = app.indexOf(`<${comp}`);
      expect(at, `${comp} is not rendered`).toBeGreaterThan(-1);
      expect(app.slice(at, at + 900), `${comp} must be handed autoRead`).toContain('autoRead={autoRead}');
    }
  });

  it('leaves the stand alone, because it never read unprompted', () => {
    /* If this ever fails, the stand has started auto-reading and belongs in the list
       above — which is the point of asserting the absence rather than assuming it. */
    expect(code('packages/ui/src/business.jsx')).not.toContain('auto: true');
    expect(read('packages/ui/src/business.jsx')).toContain('data-hear');
  });

  it('never lets the setting gate anything', () => {
    /* Audio never gates in either direction. `autoRead` says whether she is read to
       without asking; it must never decide whether she may continue. */
    expect(FOCUS.voice.values).toEqual(['automatic', 'on_request']);
    for (const [rel] of READING_SURFACES)
      expect(code(rel), `${rel} must not disable anything on autoRead`)
        .not.toMatch(/disabled=\{[^}]*autoRead/);
  });
});

describe('the recurring customer finally reaches her', () => {
  it('renders outside the test gallery', () => {
    /* FIVE SITTINGS of looking shipped. The component existed from sitting 5 and the
       only thing that rendered it was the layout fixture.

       This assertion is deliberately modest: a mutation that gated the element behind
       a literal `false &&` passed it, because the text was still in the file. Source
       checks cannot see rendering. The guard that bites is business.spec.mjs, which
       reads the order off the real stand — it failed five checks on that same
       mutation. This one only catches outright deletion, and says so. */
    expect(code('packages/ui/src/business.jsx')).toContain('<WaitingOrder');
    expect(code('packages/ui/src/business.jsx'),
      'a render gated on a constant is a mount in name only')
      .not.toMatch(/\{\s*(?:false|0|null)\s*&&[^}]*WaitingOrder/);
    expect(code('apps/web/src/businessData.js')).toContain('waitingOrder(biz');
  });

  it('lets the story setting pick the dress, and nothing else about the order', () => {
    const biz = code('packages/ui/src/business.jsx');
    expect(biz).toContain("const direct = focus?.story === 'direct'");
    expect(biz).toContain('direct={direct}');
    /* The arithmetic is not a style choice: the same quantity, the same unit, both
       ways. Only the sentence changes. */
    expect(ORDER_LINES.story).toContain('{qty}');
    expect(ORDER_LINES.story).toContain('{product}');
    expect(ORDER_LINES.plain).toContain('{qty}');
    expect(ORDER_LINES.plain).toContain('{product}');
  });

  it('emits the dismissal it has been promising since sitting 5', () => {
    const app = code(APP);
    expect(app).toContain("type === 'order_dismissed'");
    expect(app).toContain('EVENTS.ORDER_DISMISSED');
    expect(app).toContain('dismissOrder(biz, { day: bizToday() })');
  });

  it('settles a filled order through the morning that already owns the stand', () => {
    /* Two writers for `biz.order` is how a dismissal gets overwritten by an open. */
    const app = code(APP);
    expect(app).toContain("payload?.from === 'order'");
    expect(app).toContain('takeOrder(biz, { day: bizToday() })');
    expect((app.match(/takeOrder\(/g) || []).length, 'one caller of takeOrder').toBe(1);
    expect((app.match(/dismissOrder\(/g) || []).length, 'one caller of dismissOrder').toBe(1);
  });

  it('wires the kid\'s own story row, and reads it live', () => {
    const app = code(APP);
    expect(app).toContain("setFocusValue('story', payload.on ? 'direct' : 'story')");
    expect(app).toContain('story: focus.story,');
    expect(FOCUS.story.live, 'dropping the character takes nothing off her screen').toBe(true);
  });
});

describe('nothing is left declared-but-unbuilt', () => {
  it('has no pending settings, and would explain one if it appeared', () => {
    for (const id of FOCUS_IDS)
      expect(FOCUS[id].pending, `${id} claims to be unhonoured — say why, at length`)
        .toBeUndefined();
  });

  it('keeps the panel\'s pending line, for the next one', () => {
    /* Not dead code: the line is the pattern. Deleting it would mean the next
       recorded-but-unbuilt answer ships as a switch that does nothing. */
    expect(read(PANEL)).toContain('data-focus-pending');
  });
});
