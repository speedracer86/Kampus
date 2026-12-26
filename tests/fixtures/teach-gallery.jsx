/* A test-only gallery that mounts the four §0b teach layouts with the authored
   reference steps, so "all four layouts render on desktop and phone, and a wrong
   pick shows the hint without blocking" can be checked directly instead of being
   driven through four different days of the year.

   Built by tests/test_layouts.mjs with esbuild; never part of the app bundle. */
import React from 'react';
import { createRoot } from 'react-dom/client';
import { REFERENCE_STEPS } from '@kampus/curriculum';
import { TEACH_LAYOUTS, TeachStage } from '@kampus/ui/teach-layouts';
import { ReteachView, LessonDone } from '@kampus/ui/lesson';
import { AccountRow } from '@kampus/ui/parents';
import { EmailCodeEntry } from '@kampus/ui/onboarding';
import { rich, plainSpeech } from '@kampus/ui/question';
import { sweepPlan, wordAt, rateFor, SLOWER_RATE } from '@kampus/ui/say-it-show-it';
import { color } from '@kampus/ui/tokens';
import { PlacementRunner, PlacementResult } from '@kampus/ui/placement';
import { BusinessSetup, StandBadge, WaitingOrder, GoalSentence } from '@kampus/ui/business-setup';
import { WeeklyEntry, FamilyRow, CohortView, RedemptionHeatmap } from '@kampus/ui/founder';
import { OneThingHome } from '@kampus/ui/home-one';
import { IrlConfirm, FocusSettings } from '@kampus/ui/parents';
import { freshWeek, normalizeWeek, cohort, redemptionWindows } from '@kampus/engine';
import { waitingOrder, DISMISS_REPLY, freshIdentity, setIdentity } from '@kampus/engine';

// The library reads React off the global, exactly as the app's jsxInject supplies it.
window.React = React;

/* One panel per layout, taken from the reference skill that authored it. */
const PANELS = [
  { layout: 'bar', skill: 'eqFrac', step: REFERENCE_STEPS.eqFrac.find(s => s.layout === 'bar') },
  { layout: 'faceoff', skill: 'unitRate', step: REFERENCE_STEPS.unitRate.find(s => s.layout === 'faceoff') },
  { layout: 'line', skill: 'addInt', step: REFERENCE_STEPS.addInt.find(s => s.layout === 'line') },
  { layout: 'walk', skill: 'twoStep', step: REFERENCE_STEPS.twoStep.find(s => s.layout === 'walk') },
];

function Panel({ layout, skill, step, phone }) {
  const [solved, setSolved] = React.useState(false);
  const Layout = TEACH_LAYOUTS[layout];
  return <section data-layout={layout} data-solved={solved ? 'yes' : 'no'}
    style={{ background: color.surface, borderRadius: 28, padding: phone ? 20 : 32, marginBottom: 24 }}>
    <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: '.14em', color: color.muted, textTransform: 'uppercase' }}>
      {layout} · {skill}</div>
    <h2 style={{ fontSize: phone ? 23 : 34, fontWeight: 600, letterSpacing: '-.025em', margin: '10px 0 22px' }}>{step.prompt}</h2>
    <Layout step={step} solved={solved} phone={phone} onSolve={setSolved} />
  </section>;
}

/* The re-teach panel, twice.

   It is the one teaching surface with no scripts yet (they arrive in the tranche-3
   bank patch), so the plumbing is checked here rather than through a lesson: the
   silent panel proves the no-script path still renders exactly as it ships today,
   and the voiced one proves a cue highlights its row without touching the only
   control on the panel. Clips are fake paths; tests/test_layouts.mjs stubs Audio.

   `?voice=1` arms the voiced panel. Without it there are no clips at all, so the
   two viewport passes never ask the page for an mp3 that does not exist. */
const RETEACH = {
  kicker: 'Another way to see it',
  title: 'Two-thirds of the pan, in twelfths',
  lede: 'Same brownies, thinner slices.',
  rows: [
    { lead: '', how: 'three pieces became twelve', value: '×4' },
    { lead: '', how: 'so two pieces became', value: '8' },
    { lead: '', how: 'which is', value: '8/12' },
  ],
};
const RETEACH_LINES = [
  { say: 'Look at the bottom row first.', cue: 'prompt' },
  { say: 'Three pieces became twelve. That is times four.', cue: 'row.1' },
  { say: 'So the two shaded pieces became eight.', cue: 'row.2' },
];
const FAKE_CLIPS = ['/voice/fake/r0-0.mp3', '/voice/fake/r0-1.mp3', '/voice/fake/r0-2.mp3'];

function ReteachPanels({ phone }) {
  const armed = new URLSearchParams(location.search).get('voice') === '1';
  const voiced = {
    ...RETEACH,
    speak: RETEACH_LINES.map(l => l.say).join(' '),
    speakLines: RETEACH_LINES,
    voiceRef: { kind: 'reteach', index: 0 },
  };
  // A manifest shaped exactly as the generator writes one, pointing at the fakes.
  const manifest = { eqFrac: { reteach: [FAKE_CLIPS.map(f => ({ file: f.replace('/voice/', ''), sha: '0' }))] } };
  // Counted, not assumed: the one way off this panel must fire only on a tap.
  // If a clip, a cue or an autoplay ever advanced the kid, this is where it shows.
  window.__continued = window.__continued || 0;
  const onContinue = () => { window.__continued++; };
  return <>
    <section data-reteach="silent">
      <ReteachView teach={RETEACH} phone={phone} label="2 fresh ones →" onContinue={onContinue} />
    </section>
    {armed && <section data-reteach="voiced">
      <ReteachView teach={voiced} phone={phone} label="2 fresh ones →" onContinue={onContinue}
        voice={{ manifest, base: '/voice/', skill: 'eqFrac' }} />
    </section>}
  </>;
}

/* The markup the question text actually carries.

   `rich()` raises superscripts and `plainSpeech()` says them out loud, and both
   matter for the same string: 2<sup>6</sup> rendered flat reads as 26, and spoken
   flat reads as "twenty-six" — a wrong answer in a confident voice. The webapp
   suite can only check this where it happens to drive a question that has one, so
   the transform is checked here against the shapes curriculum.js really emits.

   The nested case is in the list because nothing in the bank nests them YET. */
const FR = (n, d) => `<span class="fr"><span class="fn">${n}</span><span class="fd">${d}</span></span>`;
const RICH_CASES = [
  { raw: '7<sup>2</sup> = ?', said: '7 to the 2 = ?' },
  // The sweep's catch: stripped, this read "13 = ?15" on a grade-4 screen.
  { raw: `${FR(1, 3)} &nbsp;=&nbsp; ${FR('?', 15)}`, said: '1 over 3 = ? over 15' },
  { raw: `${FR(2, 4)} &nbsp;or&nbsp; ${FR(3, 5)}`, said: '2 over 4 or 3 over 5' },
  { raw: 'Someone bought 3 cups for $12.<br>What\u2019s one cup?', said: 'Someone bought 3 cups for $12. What\u2019s one cup?' },
  { raw: 'Split 20 in the ratio 2:3.<br>How many is the <b>smaller</b> share?', said: 'Split 20 in the ratio 2:3. How many is the smaller share?' },
  { raw: '2<sup>6</sup> means multiply 2 by itself 6 times.', said: '2 to the 6 means multiply 2 by itself 6 times.' },
  { raw: '4,500 = 4.5 × 10<sup>?</sup>', said: '4,500 = 4.5 × 10 to the ?' },
  { raw: '<b>Halve</b> it, then add 2.', said: 'Halve it, then add 2.' },
  { raw: '<b>2<sup>6</sup></b> is the one to beat.', said: '2 to the 6 is the one to beat.' },
  { raw: 'Nothing <i>special</i> here.', said: 'Nothing special here.' },
];

function RichCases() {
  // Read back by tests/test_layouts.mjs: the spoken form is a string, so it is
  // compared as one rather than scraped off the screen.
  window.__plain = RICH_CASES.map(c => plainSpeech(c.raw));
  window.__sweep = sweepProbe();
  /* The reading pace, by band. Owner's play-test, Nov 2026: Hope was too fast
     for the kid this is built for. Fixed at playback, so it costs nothing and
     can be retuned in an afternoon — the bands being READ TO start slower than
     the band that has to ask. A saved choice always wins. */
  window.__rates = {
    a: rateFor('a'), b: rateFor('b'), c: rateFor('c'),
    savedWins: rateFor('c', 0.75), slower: SLOWER_RATE,
    ignoresRubbish: rateFor('a', 0),
  };
  window.__plainWant = RICH_CASES.map(c => c.said);
  return <section data-rich style={{ position: 'absolute', left: -9999, top: 0 }}>
    {RICH_CASES.map((c, i) => <div key={i} data-rich-case={i}>{rich(c.raw)}</div>)}
  </section>;
}

/* The word sweep's two timing sources, checked as data rather than as pixels.

   The webapp spec proves the sweep MOVES on screen; this proves it would move in
   the right places, and that an exact timing set is preferred when one exists —
   which is how the renewal run's timestamps will arrive. */
function sweepProbe() {
  const say = 'Here is a pan of brownies, cut into three equal pieces.';
  const prop = sweepPlan(say, null);
  const words = say.split(/\s+/);
  const exactMeta = { words: words.map((w, i) => ({ word: w, start: i * 0.25 })) };
  const exact = sweepPlan(say, exactMeta);
  // Timings for a DIFFERENT line length must be refused, not stretched over this one.
  const mismatched = sweepPlan(say, { words: [{ word: 'Here', start: 0 }] });
  return {
    nWords: prop.words.length,
    propExact: prop.exact,
    startsRise: prop.starts.every((v, i) => i === 0 ? v === 0 : v > prop.starts[i - 1]),
    // "brownies," (9) must get a wider slice than "a" (1).
    longerWordGetsLongerSlice: (() => {
      const i = prop.words.indexOf('a'), j = prop.words.indexOf('brownies,');
      return (prop.starts[j + 1] - prop.starts[j]) > (prop.starts[i + 1] - prop.starts[i]);
    })(),
    exactUsed: exact.exact && exact.starts[2] === 0.5,
    mismatchRefused: mismatched.exact === false,
    // No duration yet: sweep nothing rather than guess.
    noDuration: wordAt(prop, 0.4, NaN),
    firstWord: wordAt(prop, 0, 10),
    lastWord: wordAt(prop, 10, 10),
    monotonic: (() => {
      let last = -1;
      for (let t = 0; t <= 10; t += 0.2) { const k = wordAt(prop, t, 10); if (k < last) return false; last = k; }
      return true;
    })(),
    exactIgnoresDuration: wordAt(exact, 0.6, NaN),
  };
}

/* THE PLACEMENT CHECK (§0e), in the three states the bar can be in and the one
   result shape that is hard to reach by playing: a kid who placed unevenly.
   Driving the real engine to a spread takes two dozen right answers in the
   right order, so the states are mounted directly instead. */
const PROBE = {
  text: 'A recipe needs 3/4 cup of sugar. You are making half the recipe. How much sugar?',
  answers: ['3/8 cup', '1/4 cup', '1 1/2 cups', '3/2 cups'], correct: 0, mode: 'choice',
};
const BAR_STATES = [
  { key: 'start', topics: [
    { topic: 'frac', status: 'looking' }, { topic: 'ratio', status: 'next' },
    { topic: 'int', status: 'next' }, { topic: 'alg', status: 'next' }] },
  { key: 'midway', topics: [
    { topic: 'frac', status: 'found' }, { topic: 'ratio', status: 'found' },
    { topic: 'int', status: 'looking' }, { topic: 'alg', status: 'next' }] },
];

function PlacementPanels({ phone }) {
  return <>
    {BAR_STATES.map(b => <section key={b.key} data-placement={b.key} style={{ marginBottom: 28 }}>
      <PlacementRunner question={PROBE} topics={b.topics} mode="c" muted
        onAnswer={() => {}} onExit={() => {}} />
    </section>)}
    {/* Uneven: ahead in one world, behind in another, level in two. */}
    <section data-placement="result" style={{ marginBottom: 28 }}>
      <PlacementResult name="Maya" onStart={() => {}}
        result={{ grade: 6, perTopic: { frac: 5, ratio: 7, int: 6, alg: 6 }, strongest: 'ratio', spread: 2 }} />
    </section>
    {/* Level across all four: there is no world to name, and the headline may
        not invent one. */}
    <section data-placement="level" style={{ marginBottom: 28 }}>
      <PlacementResult name="Maya" onStart={() => {}}
        result={{ grade: 4, perTopic: { frac: 4, ratio: 4, int: 4, alg: 4 }, strongest: 'frac', spread: 0 }} />
    </section>
    {/* The floor: Kampus starts at grade 3, so there is no review shelf below
        her and the footer may not promise one. */}
    <section data-placement="floor" style={{ marginBottom: 28 }}>
      <PlacementResult name="Maya" onStart={() => {}}
        result={{ grade: 3, perTopic: { frac: 3, ratio: 3, int: 4, alg: 3 }, strongest: 'int', spread: 1 }} />
    </section>
  </>;
}

/* THE WORKED ANIMATION STAGE (§0c), one panel per move.

   These numbers are the FIXTURE's, not the bank's: §0c draws the stage for one
   money walk, and authoring stage data for a skill is the bank owner's job. The
   component is what is under test here — that each move lands, that the readout
   waits for it, and that Watch again plays it again. */
const STAGES = [
  { kind: 'hop', from: '$64.00', to: '$6.40', line: 'The point hops one place left.',
    readout: '$64.00 × 10% = $6.40' },
  { kind: 'split', from: '$6.40', to: '$3.20', line: 'One bar opens into two halves.',
    readout: 'Half of $6.40 = $3.20' },
  { kind: 'join', from: '$6.40', to: '$9.60', line: 'The two close up into one.',
    readout: '$6.40 + $3.20 = $9.60' },
];

function StagePanels({ phone }) {
  return <>
    {STAGES.map((st, i) => <section key={st.kind} data-stage={st.kind} style={{ marginBottom: 24 }}>
      <TeachStage stage={st} index={i} of={STAGES.length} phone={phone} />
    </section>)}
  </>;
}

/* THE GENUINE FINISH, in all three states it can be handed.

   The copy is the feature — "you're done for today", what she did, and that her
   work is saved — so it is checked where every state can be shown at once,
   rather than by driving five moves of a lesson to reach exactly one of them.

   The three states exist because the screen must never claim what did not
   happen: with an order and a skill, with a skill alone (what a lesson that
   touched no order actually knows), and with neither, which is the fallback a
   caller gets wrong by omission. All three have to read as finished English. */
const FINISH_STATES = [
  { key: 'both', learned: 'Equal groups', order: 'Karla\u2019s order' },
  { key: 'learned-only', learned: 'Equal groups', order: null },
  { key: 'bare', learned: null, order: null },
];

function FinishPanels({ phone }) {
  /* Counted, not assumed: stopping must be reachable and must not depend on
     anything else being tapped first. */
  window.__finishDone = window.__finishDone || 0;
  window.__finishAgain = window.__finishAgain || 0;
  return <>
    {FINISH_STATES.map(st => <section key={st.key} data-finish={st.key} style={{ marginBottom: 24 }}>
      <LessonDone earned={6} rewardCents={50} phone={phone}
        moves={[{ id: 'guided' }, { id: 'prove' }]}
        learned={st.learned} order={st.order}
        onDone={() => { window.__finishDone++; }}
        onAgain={() => { window.__finishAgain++; }} />
    </section>)}
  </>;
}

/* THE SIGN-IN FIX (pilot plan §6).

   The defect was one callback doing two jobs: "Sign in" and "Sign out" both
   called onSignOut, so a parent who was not signed in tapped Sign in and ran
   sign-OUT. Nothing threw, nothing moved, and the only route back into an
   account from inside the app did nothing. The counters below are the check:
   tapping Sign in must open a way in and must NOT touch sign-out. */
function SignInPanels({ phone }) {
  window.__signedOut = window.__signedOut || 0;
  window.__linksSent = window.__linksSent || 0;
  window.__codesTried = window.__codesTried || [];
  const sendLink = () => { window.__linksSent++; return Promise.resolve({ ok: true }); };
  const verify = (email, code) => {
    window.__codesTried.push(code);
    // 111111 is the good one; everything else exercises a failure path.
    return Promise.resolve(code === '111111' ? { ok: true } : { ok: false, why: 'invalid' });
  };
  return <>
    <section data-account="out">
      <AccountRow account={null} phone={phone}
        onSignOut={() => { window.__signedOut++; }}
        onSendLink={sendLink} onVerifyCode={verify} />
    </section>
    <section data-account="in">
      <AccountRow account={{ email: 'parent@example.com' }} phone={phone}
        onSignOut={() => { window.__signedOut++; }}
        onSendLink={sendLink} onVerifyCode={verify} />
    </section>
    {/* Sync off: no link, no code, and therefore no button promising either. */}
    <section data-account="local">
      <AccountRow account={null} phone={phone} onSignOut={() => { window.__signedOut++; }} />
    </section>
    <section data-code="bare">
      <EmailCodeEntry email="parent@example.com" onVerify={verify} phone={phone} />
    </section>
  </>;
}

/* Her company (pilot plan §1) — the setup flow, the goal sentence and the waiting
   order, so the checks can read what a kid actually sees rather than what the
   components claim. */
function StandPanels({ phone }) {
  const [done, setDone] = React.useState(null);
  const [dismissed, setDismissed] = React.useState(false);
  const stand = setIdentity({ name: "Talia's Lemonade", identity: freshIdentity() },
    { logo: 'wedge', palette: 'mint', goal: { what: 'a smoothie machine' } });
  const order = waitingOrder({ order: { line: 'Two lemonades, please.', plain: '2 lemonades', skill: 'multFact' } });
  /* Sitting 11: the order a kid actually meets, built the way the stand builds it —
     owner-authored copy, the business's own noun, the day as the seed. The explicit
     one above stays, because a caller handing an order in is its own supported path
     and the gallery is the only place that drives it. */
  const real = waitingOrder({ name: 'Lemon Co', typeId: 'lemonade' },
    { day: '2026-12-29', unit: 'cup', unitPlural: 'cups' });
  window.__standDone = done;
  return <div>
    <h3 style={{ fontSize: 13, letterSpacing: '.08em', textTransform: 'uppercase', margin: '40px 0 12px' }}>her company</h3>
    <div data-stand-badge-case><StandBadge biz={stand} /></div>
    <BusinessSetup biz={{ name: '', identity: freshIdentity() }} firstName="Talia"
      type={{ label: 'Lemonade Stand', unitPlural: 'cups' }} phone={phone}
      onDone={(p) => setDone(p === null ? 'skipped' : 'done')} />
    <div data-goal-case style={{ marginTop: 24 }}>
      <GoalSentence name="Talia's Lemonade" what="a smoothie machine" onPick={() => {}} phone={phone} />
    </div>
    <div data-order-case style={{ marginTop: 24, display: 'grid', gap: 12 }}>
      <WaitingOrder order={dismissed ? null : order} reply={dismissed ? DISMISS_REPLY : null}
        onTake={() => {}} onDismiss={() => setDismissed(true)} phone={phone} />
      <WaitingOrder order={order} direct onTake={() => {}} onDismiss={() => {}} phone={phone} />
    </div>
    {/* The same order in both dresses, side by side, so a check can read that the
        facts survive the change of clothes. */}
    <div data-order-dress style={{ marginTop: 24, display: 'grid', gap: 12 }}>
      <div data-dress="story">
        <WaitingOrder order={real} onTake={() => {}} onDismiss={() => {}} phone={phone} /></div>
      <div data-dress="direct">
        <WaitingOrder order={real} direct onTake={() => {}} onDismiss={() => {}} phone={phone} /></div>
    </div>
  </div>;
}

/* The founder's dashboard (pilot plan §5). Rendered so the checks can read what a
   founder actually sees — above all that the goal-free, target-free, verdict-free
   rules survive the trip from the engine to the screen. */
function FounderPanels({ phone }) {
  const [w, setW] = React.useState(normalizeWeek({
    week: 1, sessions: 3, initiation: { kid_initiated: 2, routine: 1 },
    parentMinutes: 12, arguments: 0, irl: 'no_materials',
    saidAboutKampus: 'she asked if she could do two',
    stuckMoment: 'the fraction bar on unit 4',
  }));
  const [picked, setPicked] = React.useState(null);
  window.__weekEntry = w;
  window.__irlPicked = picked;

  const families = [
    { id: 'rivera', family: 'Rivera', kid: 'Talia', weeks: [w] },
    { id: 'okafor', family: 'Okafor', kid: 'Ada', weeks: [
      normalizeWeek({ week: 1, sessions: 1, appSessions: 1, initiation: { parent_directed: 1 }, irl: 'couldnt_yet' }),
      normalizeWeek({ week: 2, sessions: 4, appSessions: 4, initiation: { kid_initiated: 3, negotiated: 1 } }),
    ] },
  ];
  const windows = redemptionWindows([
    { day: '2027-01-04', type: 'lesson_start' }, { day: '2027-01-05', type: 'lesson_start' },
    { day: '2027-01-06', type: 'redeemed', payload: { label: 'Movie night' } },
    { day: '2027-01-08', type: 'lesson_start' }, { day: '2027-01-30', type: 'lesson_start' },
  ]);

  return <div>
    <h3 style={{ fontSize: 13, letterSpacing: '.08em', textTransform: 'uppercase', margin: '40px 0 12px' }}>founder dashboard</h3>
    <div data-weekly-case><WeeklyEntry week={w} appSessions={6} onChange={setW} phone={phone} /></div>
    <div data-families-case style={{ marginTop: 24 }}>
      {families.map(f => <FamilyRow key={f.id} family={f} phone={phone} />)}
    </div>
    <div data-cohort-case style={{ marginTop: 24 }}>
      <CohortView cohort={cohort(families)} phone={phone} />
    </div>
    <div data-redemption-case style={{ marginTop: 24 }}>
      <RedemptionHeatmap windows={windows} phone={phone} />
    </div>
    <div data-irl-case style={{ marginTop: 24 }}>
      <IrlConfirm challenge={{ id: 'kitchen', title: 'Measure three things in the kitchen' }}
        onPick={setPicked} phone={phone} />
    </div>
  </div>;
}

/* The one-thing Home (flag `one_thing_home`), built to
   docs/design-reference/home-one-thing.html. Rendered at both widths because the
   board is a 1280px artboard and the phone arrangement is ours, not its. */
function OneThingPanels({ phone }) {
  const lesson = { label: "Today's lesson · The Market", title: 'Multiplication facts',
    steps: 5, stepsDone: 1, mins: 17 };
  /* `sub` per step is read only by the what's-next sheet, which the board gives a
     second line per step. Shaped here exactly as homeOneData shapes it. */
  const path = [
    { id: 'lesson', text: 'Finish the lesson', at: true, sub: 'multiplication facts · step 2 of 5' },
    { id: 'stand', text: 'Open your stand', sub: 'gift season — sell to the crowd' },
    { id: 'collect', text: 'Collect 72 Kredits', sub: 'save for a movie night' },
  ];
  const base = { name: 'Talia', hour: 9, bank: 72, grade: 3, unit: { unit: 1, units: 7 },
    dayLength: 'regular', lesson, path, standOpen: false,
    bankDetail: { cents: 1212, receipts: 3 }, voice: { slower: false, quiet: false, story: null } };
  return <>
    <section data-case="one-thing-home" style={{ marginTop: 28 }}>
      <h3 style={{ fontFamily: 'Inter Tight', fontWeight: 600 }}>One-thing Home</h3>
      <OneThingHome data={base} onEvent={(type, payload) => {
        /* The gallery is the only place the sheets can be driven without an app, so
           it records what they emit where a check can read it. */
        window.__sheetLog = [...(window.__sheetLog || []), { type, payload }];
      }} />
    </section>
    {/* Nothing earned yet, no grade placed: every number on the screen is absent at
        once. The board never shows this state and it is the one a first-run family
        actually sees. The voice settings are ON here and the stand is already open,
        so the two derived rows and the two toggle rows are each covered in one state
        by one case and the other state by the other. */}
    <section data-case="one-thing-empty" style={{ marginTop: 28 }}>
      <h3 style={{ fontFamily: 'Inter Tight', fontWeight: 600 }}>One-thing Home · nothing yet</h3>
      <OneThingHome data={{ name: 'Sam', hour: 15, bank: 0, lesson: { title: 'Counting on' },
        standOpen: true, bankDetail: { cents: 0, receipts: 0 },
        voice: { slower: true, quiet: true, story: null } }} />
    </section>
    {/* The Focus Settings as a kid meets them (§7): the plan always visible, and the
        house set to silent so Quiet is not hers to switch off. Both are states a
        grown-up sets from the interview and neither appears on any board. */}
    <section data-case="one-thing-focus" style={{ marginTop: 28 }}>
      <h3 style={{ fontFamily: 'Inter Tight', fontWeight: 600 }}>One-thing Home · focus settings</h3>
      <OneThingHome data={{ ...base, name: 'Ivy', planAlways: true,
        voice: { slower: false, quiet: false, story: 'direct', silent: true } }}
        onEvent={(type, payload) => {
          window.__sheetLog = [...(window.__sheetLog || []), { type, payload }];
        }} />
    </section>
  </>;
}

/* The grown-ups' side of the same settings. GrownUps itself needs a whole family's
 * data to render, so the section is exercised on its own — it is a pure function of
 * one `focus` object, which is the point of keeping it stateless. */
function FocusPanel() {
  const [focus, setFocus] = React.useState({ celebrations: 'subtle', audio: 'voice_only' });
  return <section data-case="focus-settings" style={{ marginTop: 28 }}>
    <h3 style={{ fontFamily: 'Inter Tight', fontWeight: 600 }}>Grown-ups · focus settings</h3>
    <FocusSettings focus={focus} onSet={(id, value) => {
      window.__focusLog = [...(window.__focusLog || []), { id, value }];
      setFocus(f => ({ ...f, [id]: value }));
    }} />
  </section>;
}

function Gallery() {
  const phone = window.innerWidth < 860;
  return <div style={{ background: color.ground, minHeight: '100vh', padding: phone ? 16 : 40,
    fontFamily: 'Inter Tight, system-ui, sans-serif' }}>
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      {PANELS.map(p => <Panel key={p.layout} {...p} phone={phone} />)}
      <ReteachPanels phone={phone} />
      <StagePanels phone={phone} />
      <PlacementPanels phone={phone} />
      <FinishPanels phone={phone} />
      <SignInPanels phone={phone} />
      <StandPanels phone={phone} />
      <FounderPanels phone={phone} />
      <OneThingPanels phone={phone} />
      <FocusPanel />
      <RichCases />
    </div>
  </div>;
}

createRoot(document.getElementById('root')).render(<Gallery />);
