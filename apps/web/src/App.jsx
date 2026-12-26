/* Phase-0 vertical slice: Home → pick a world → QuizRound fed by @kampus/engine → back home.
   Proves the engine ↔ component-library contract end to end. The remaining screens
   (shop, rewards, stand, grown-ups, onboarding, grade tests) arrive in Phase 3. */
import { useState, useMemo, useRef, useEffect } from 'react';
import { toQuizQuestion, recordAnswer, GRADE_WORLDS, bonusPct, payout,
  buildUnitQuiz, gradeUnitQuiz, buildGradeTest, gradeGradeTest, testIntroCopy,
  award, ask, cancelAsk, availableCents, receiptModel, howYouEarn, DEFAULT_CAP_CENTS, weekKey, APPROVED,
  firstReview, review, dayNumber, problemsForSkill, unitTopic, hasGenerator,
  awayFeed, buildStage, seasonFor, unlocks as bizUnlocks, gradeStates, foldGradeStack, wishTile, storeNameOf, resolveTimeouts, PREVIEW_TIMEOUT_MS,
  startPlacement, nextProbe, recordProbe, placementDone, placementProgress, placementResult, placementQuestion,
  placementTopics,
  weekPlan, weekHeader, comingUp, weekOffsetFor,
  approveEarning, deferEarning, undoEarning, approveAllEarned, pendingEarnings, earnedThisWeek, approve as approveAsk, RATES,
  weeklyAssignment, buildFieldQuestion, FIELD_PAY_REASON } from '@kampus/engine';
import { color } from '@kampus/ui/tokens';
import { Shell } from '@kampus/ui/app';
import { HomeStack } from '@kampus/ui/home-stack';
import { OneThingHome } from '@kampus/ui/home-one';
import { QuizRound } from '@kampus/ui/quiz';
import { DailyLesson } from '@kampus/ui/lesson';
import { AssessmentIntro, AssessmentRunner, UnitQuizResults, GradeTestResults } from '@kampus/ui/assessment';
import { voiceMode } from '@kampus/ui/teach-layouts';
/* The one definition of what "slower" is. The voice sheet shows Slower as ON when
   her saved pace is at or below it, so the sheet and the lesson's voice bar cannot
   disagree about the state of the same setting. */
import { SLOWER_RATE } from '@kampus/ui/say-it-show-it';
import { RewardsScreen } from '@kampus/ui/rewards';
import { GrownUps } from '@kampus/ui/parents';
import { BusinessScreen } from '@kampus/ui/business';
import { businessData, ensureBiz, gatesFor, today as bizToday,
  dailyTick, buySupplies, customersForDay, openDay, closeDay } from './businessData.js';
import { capabilities, lemonCount, EVENTS, flagsFor, flagOn,
  FOCUS, focusFor, effectiveFocus, setFocus, audioAllows,
  takeOrder, dismissOrder, readsUnprompted } from '@kampus/engine';
import { PinGate } from '@kampus/ui/pin-gate';
import { ParentSetup, StudentFirstRun, Doorway } from '@kampus/ui/onboarding';
import { PlacementIntro, PlacementRunner, PlacementResult } from '@kampus/ui/placement';
import { FieldMission } from '@kampus/ui/field';
import { buildDayLesson, currentDay, yearProgress, todayCard, quizPlanFor, bizCtx, worldForUnit } from './year.js';
import { pilotReport } from './report.js';
import { unitById, lessonsFor, YEAR } from '@kampus/curriculum';
import { load, save, append, events as storedEvents, DEFAULT_STUDENT_ID,
  loadFamily, saveFamily, createStudent, updateStudent, startSync } from './store.js';
import { SYNC_ON, sendMagicLink, verifyEmailCode, signOut, onAuth, currentUser } from './supabase.js';
import { WORLDS, TOPIC_ORDER } from './worlds.js';
import { BusinessSetup, StandBadge } from '@kampus/ui/business-setup';
import { WeeklyEntry, FamilyRow, CohortView, RedemptionHeatmap } from '@kampus/ui/founder';
import { Button } from '@kampus/ui/primitives';
import { loadPilot, savePilot, putWeek, newFamily, exportPilot } from './pilot-store.js';
import { shouldOfferSetup, setIdentity, freshIdentity, typeById, cohort, redemptionWindows } from '@kampus/engine';

const ROUND_LENGTH = 12;
const BLOB_DIR = '/blobs/';
const VOICE_DIR = '/voice/';
/* The voice cache Worker, when the owner has deployed it (workers/voice-cache).
   Absent is the normal state and a supported one: the question screens use the
   browser voice, which still sweeps on its own boundary events. */
const VOICE_CACHE_URL = import.meta.env?.VITE_VOICE_CACHE || null;
/* The link-preview Worker (workers/preview), when the owner has deployed it and
   pointed this at its origin. Absent is a supported state and the one that
   shipped for a year: a pasted item resolves straight to its designed fallback
   tile, and the done-condition for those tiles was "killing the preview service
   leaves every tile looking intentional". A trailing slash is tolerated because
   a dashboard field is typed by a human. */
const PREVIEW_URL = (import.meta.env?.VITE_PREVIEW_URL || '').replace(/\/+$/, '') || null;

/**
 * Ask the Worker what a pasted link is, and answer with a patch for the item.
 *
 * NEVER THROWS AND NEVER REJECTS. A refusal, a non-200, a dead network and the
 * give-up below all return the same thing — `fetch: 'miss'` — because they all
 * mean the same thing to the kid: the tile she was always going to get before
 * this Worker existed. A preview that fails must not be able to break the
 * screen it was decorating.
 *
 * The give-up is the engine's own PREVIEW_TIMEOUT_MS, so the request and the
 * shimmer stop together. A fetch still running after the tile has given up can
 * only arrive to repaint a card she has already read and moved past.
 */
async function fetchPreview(link) {
  if (!PREVIEW_URL) return { fetch: 'miss' };
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), PREVIEW_TIMEOUT_MS);
  try {
    const r = await fetch(`${PREVIEW_URL}/preview?url=${encodeURIComponent(link)}`, { signal: stop.signal });
    const d = r.ok ? await r.json() : null;
    // The Worker answers a refusal as 200 + { ok: false } on purpose, so this
    // one check covers both "it said no" and "it never answered".
    if (!d?.ok) return { fetch: 'miss' };
    return {
      fetch: 'hit',
      // The shop's own title is the only name we have. A grown-up renames it in
      // Approvals when that title is a paragraph of SEO.
      ...(d.title ? { name: d.title, title: d.title } : {}),
      ...(d.imageUrl ? { imageUrl: d.imageUrl } : {}),
      /* A real price beats the $10 placeholder every pasted item used to get.
         A scraped price can still be wrong — a sale price, another variant —
         and nothing moves on it unsupervised: asking for it goes through
         Approvals before a single cent is held. */
      ...(Number.isFinite(d.priceCents) && d.priceCents > 0
        ? { cents: d.priceCents, priceCents: d.priceCents }
        : {}),
    };
  } catch {
    return { fetch: 'miss' };
  } finally {
    clearTimeout(timer);
  }
}
/* What every question surface needs to be read aloud: where the clips come
   from (absent until the Worker deploys, and then it is the browser voice),
   and which band the kid is in. One object so the lesson, the paper, the
   mission and placement cannot drift into different contracts. */


/* Karla's clips, loaded once. A missing manifest is the normal state for a tranche
   that has not been generated: every step without clips falls back to
   speechSynthesis, which is what shipped before the voice pass. */
function useVoiceManifest() {
  // null means NOT YET; an object (even an empty one) means settled. The
  // difference matters: Karla's move host waits for the answer rather than
  // speaking in the browser voice and being cut off a moment later by the clip
  // it did not know existed.
  const [manifest, setManifest] = useState(null);
  useMemo(() => {
    fetch(`${VOICE_DIR}manifest.json`)
      .then(r => (r.ok ? r.json() : {}))
      .then(m => setManifest(m || {}))
      .catch(() => setManifest({}));
  }, []);
  return manifest;
}

const tierKey = (grade, topic) => `${grade}_${topic}`;

function buildRound(state, topic) {
  const tier = state.tiers[tierKey(state.grade, topic)] || 1;
  return Array.from({ length: ROUND_LENGTH }, () => toQuizQuestion(state.grade, topic, tier));
}

/** The §0 Home contract: grade placement, today's lesson, free practice, bank, gate. */
/** Inspection Day's sheet: the unit's own skills, plus the bank's review picks. */
function buildUnitQuizFromPlan(state) {
  const plan = quizPlanFor(state);
  const { day } = currentDay(state);
  const world = worldForUnit(unitById(day?.unit));
  const tier = state.tiers?.[`${state.grade}_${world.id}`] || 1;
  const ctx = bizCtx(state);
  // Markup intact, like the lesson's own questions: rich() renders it, and
  // flattening it here is what turned "4/5" into "4 5" (see year.js asQuestion).
  const toQ = (p, group) => ({
    ask: p.prompt || null,
    text: String(p.q),
    answers: p.choices, correct: p.correctIdx, answerIndex: p.correctIdx, choices: p.choices,
    skill: p.skill || p.skillKey, teachSteps: p.steps, hint: p.steps?.[0], group,
  });
  const unitQs = plan.unit.flatMap(sk => problemsForSkill(sk, tier, { count: 3, ctx }).map(p => toQ(p, 'unit'))).slice(0, 7);
  const reviewPool = plan.review.length ? plan.review : plan.unit;
  const reviewQs = reviewPool.flatMap(sk => problemsForSkill(sk, Math.max(1, tier - 1), { count: 2, ctx }).map(p => toQ(p, 'review'))).slice(0, 3);
  return [...unitQs, ...reviewQs];
}

/** Whole days since she last opened the app; 1 when we have never seen her. */
const daysSince = (iso) => {
  if (!iso) return 1;
  return Math.max(0, Math.round((Date.now() - Date.parse(iso + 'T12:00:00Z')) / 86400000));
};

/* The nav, defined once. Shop is deliberately absent: a menu item that does nothing
   teaches the kid the menu lies, so it returns when a shop exists (AUDIT B1). */
const NAV_ITEMS = [
  { id: 'home', label: 'Play', dot: color.green },
  { id: 'business', label: 'Business', dot: color.lime },
  { id: 'rewards', label: 'Rewards', dot: color.gold },
  { id: 'parents', label: 'Grown-ups', dot: color.textFaint },
];

/** Exactly one customer is "Next": the first who has not been dealt with. */
function markNext(q) {
  let marked = false;
  for (let i = 0; i < q.length; i++) {
    if (q[i].status === 'served' || q[i].status === 'soldout') continue;
    q[i] = { ...q[i], status: !marked ? 'next' : 'waiting' };
    marked = true;
  }
  return q;
}

const dayName = () => ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][new Date().getDay()];

/* Seed wishlists until a grown-up sets their own in Grown-ups (Step 8). */
const DEMO_STORE = [
  { id: 's1', name: 'Lego Speed Champions', store: 'Amazon', url: 'https://www.amazon.com/dp/x', cents: 2400, category: 'toy', fetch: 'miss' },
  { id: 's2', name: 'Sticker book', store: 'Target', url: 'https://www.target.com/p/y', cents: 600, category: 'art', fetch: 'miss' },
];
const DEMO_HOME_REWARDS = [
  { id: 'h1', name: 'Pick what we watch tonight', sub: 'One film, your call', cents: 200, icon: '📺' },
  { id: 'h2', name: '30 min extra screen time', sub: 'Any day this week', cents: 150, icon: '⏱' },
];

/* The one-thing Home's data (flag `one_thing_home`).
 *
 * Deliberately NOT homeStackData with extra keys: the whole point of the screen is
 * that six of the seven things are gone, and a shaper that still computed the week
 * plan, the practice list and the folded grade stack would keep paying for them on
 * every render and invite them back one key at a time.
 *
 * `hour` is passed in rather than read inside the component so the greeting is
 * testable without faking a clock in the browser.
 */
function homeOneData(state, focus = {}) {
  const today = new Date().toISOString().slice(0, 10);
  const yp = yearProgress(state);
  return {
    at: 'play',
    planAlways: focus.plan === 'always',
    name: state.name || 'there',
    hour: new Date().getHours(),
    bank: state.kredits,
    grade: state.grade,
    unit: { unit: yp.unit, units: yp.units },
    /* Focus Settings §7: "attention span for one sitting, honestly: ___ minutes"
       becomes the length her day STARTS on. A default, not a cap — she can still pick
       any length on the day, and once she has, her own choice wins for the rest of
       it. It is a snapshot setting because changing it would re-cut a lesson she is
       standing in the middle of. */
    dayLength: (state.dayPlan?.day === today && state.dayPlan?.length)
      || focus.dayLength || 'regular',
    lesson: todayCard(state),
    /* The path is the screen's only sequencing claim, so step 2 carries the same
       gate the old StandBand did: the stand opens after the lesson, and saying so
       here is the band's whole remaining job.

       `sub` is read only by the what's-next sheet, which the board gives a second
       line per step. Every one of them is DERIVED: the board's own subs name a
       specific lesson, a specific season and a specific wish ("save for movie
       night"), and typing those in would have put three sentences on a kid's screen
       that are true of the mock and of nobody. Where there is no goal saved, the
       line says what is true instead of naming one. */
    path: [
      { id: 'lesson', text: 'Finish the lesson', at: state.lessonDoneDay !== today,
        sub: lessonSub(state) },
      { id: 'stand', text: 'Open your stand', at: state.lessonDoneDay === today,
        sub: `${(seasonFor(new Date()).label || '').toLowerCase()} — sell to the crowd` },
      { id: 'collect', text: `Collect ${state.kredits} Kredits`,
        sub: state.goal?.name ? `save for ${state.goal.name}` : 'spend them or save' },
    ],
    /* The menu sheet's two live rows. The stand's status is DERIVED rather than the
       board's fixed "opens after the lesson", which is simply false once the lesson
       is done — a false status on a kid's screen is the same defect class as a
       metric that reads zero. */
    standOpen: state.lessonDoneDay === today,
    bankDetail: bankDetail(state),
    /* Voice & pace reads the SAME two settings the lesson's voice bar writes. No
       copy, no mirror: `settings.voiceRate` and `settings.sound` are the owners. */
    voice: {
      slower: (state.settings?.voiceRate ?? null) !== null
        && state.settings.voiceRate <= SLOWER_RATE,
      quiet: state.settings?.sound === false,
      /* The family's standing sound setting, which is not her Quiet. The sheet needs
         both: silent makes Quiet read as on and not hers to switch off. */
      silent: focus.audio === 'silent',
      /* Live as of sitting 11: the recurring customer is mounted, so the row can
         actually change something. It is her own switch — the kid chose whether
         Karla exists — and it is read live, because dropping the character takes
         nothing off a screen she is standing on. */
      story: focus.story,
    },
  };
}

/** The lesson step's second line: which lesson, and where in it she is. */
function lessonSub(state) {
  const card = todayCard(state);
  const of_ = card?.steps || 5;
  const done = Math.max(0, Math.min(of_, card?.stepsDone || 0));
  return card?.title ? `${card.title.toLowerCase()} · step ${Math.min(done + 1, of_)} of ${of_}` : null;
}

/**
 * What the menu's Bank row says. A receipt is per WEEK — receiptModel numbers them
 * that way — so the count is the number of weeks she has been paid in, not the
 * number of earnings.
 */
function bankDetail(state) {
  const rows = state.ledger || [];
  const paid = rows.filter(r => r.cents > 0 && r.status === APPROVED);
  return { cents: availableCents(rows), receipts: new Set(paid.map(r => r.week)).size };
}

function homeStackData(state) {
  const grade = state.grade;
  const today = new Date().toISOString().slice(0, 10);
  const curTier = state.tiers[tierKey(grade, state.lastTopic)] || 1;
  return {
    name: state.name || 'there',
    // Yesterday's choice is not today's. A stale plan would quietly shorten a day
    // she never asked to shorten.
    dayLength: (state.dayPlan?.day === today && state.dayPlan?.length) || 'regular',
    bank: state.kredits,
    weekKredits: state.week.earned,
    // Grade states and the folded "earlier grades" card come from the engine, so the
    // placed-vs-locked distinction is one rule with tests rather than a ternary here.
    ...(() => {
      const states = gradeStates({ grade, passed: state.passed || {}, tests: state.tests || {}, earned: state.testEarned || {} });
      const { earlier, rows } = foldGradeStack(states);
      return {
        earlierGrades: earlier,
        grades: rows.map(r => (r.state === 'current' ? { ...r, unit: curTier, units: 7 } : r)),
      };
    })(),
    unit: (({ unit, units, lessonsDone, lessonsTotal }) => ({ unit, units, lessonsDone, lessonsTotal }))(yearProgress(state)),
    lesson: todayCard(state),
    practice: TOPIC_ORDER.map(topic => ({
      id: topic,
      world: WORLDS[topic],
      title: GRADE_WORLDS[grade][topic].desc,
      questions: 6,
      kredits: 6 * (8 + 4 * (state.tiers[tierKey(grade, topic)] || 1)),
      blitz: false,
    })),
    standGated: state.lessonDoneDay !== today,
    // Care loop + growth loop (PLAY_SYSTEM §4/§6).
    feed: awayFeed({ ...ensureBiz(state), gates: gatesFor(state) }, {
      daysAway: daysSince(state.lastSeenDay),
      season: seasonFor(new Date()),
      unlocks: bizUnlocks({ ...ensureBiz(state), gates: gatesFor(state) }),
    }),
    standStage: buildStage(ensureBiz(state)),
    blobDir: BLOB_DIR,
    // The week plan, from the real sequence (Task 2). `history` is the day map the
    // lesson runner writes, so past days show what she actually did and what it paid.
    week: (() => {
      const sequence = lessonsFor(state.grade) || [];
      const offsetWeeks = state.weekOffset || 0;
      const days = weekPlan({ sequence, pointer: state.lessonPointer || 0, history: state.history || {}, offsetWeeks });
      return {
        days,
        header: weekHeader(days, offsetWeeks),
        comingUp: comingUp({ sequence, pointer: state.lessonPointer || 0 }),
        earnedCents: days.reduce((n, d) => n + (d.earnedCents || 0), 0),
      };
    })(),
  };
}

function homeData(state) {
  const grade = state.grade;
  const worlds = TOPIC_ORDER.map(topic => {
    const w = WORLDS[topic];
    const tier = state.tiers[tierKey(grade, topic)] || 1;
    return {
      id: topic,
      name: w.name,
      skill: GRADE_WORLDS[grade][topic].desc,
      worldColor: w.color,
      blob: w.blob,
      tier,
      tierLabel: `0${TOPIC_ORDER.indexOf(topic) + 1} · TIER ${tier}`,
    };
  });
  const last = WORLDS[state.lastTopic];
  return {
    headline: state.week.earned > 0 ? `${state.week.earned} Kredits this week.` : 'Nothing earned yet. Lock in.',
    grades: [3, 4, 5, 6, 7, 8].map(g => ({
      grade: g,
      status: state.passed[g] ? 'passed' : g === grade ? 'current' : 'locked',
      pct: state.passed[g] ? 100 : g === grade ? 40 : 0,
      detail: state.passed[g] ? 'test passed' : g === grade ? 'in progress' : `after grade ${g - 1}`,
    })),
    jumpBack: {
      world: last.name,
      tier: state.tiers[tierKey(grade, state.lastTopic)] || 1,
      skill: GRADE_WORLDS[grade][state.lastTopic].desc,
      blob: last.blob,
      color: last.color,
    },
    worlds,
    tickets: state.tickets,
    nextReward: { name: '$5 treat (or Robux!)', cost: 10 },
    weekEarned: state.week.earned,
    weekSpent: state.week.spent,
    weekHint: state.week.earned === 0 ? 'Play a round to start earning.' : undefined,
    recentRuns: state.recentRuns.slice(0, 4),
    practiceDays: state.days || {},
    records: [
      { n: state.tickets, label: 'Tickets saved', bg: '#FBF3E4', fg: '#A8862A' },
      { n: state.week.earned, label: 'Kredits this week', bg: '#EAF6EE', fg: '#2E7C46' },
      { n: Object.keys(state.passed || {}).length, label: 'Grades passed', bg: '#EDEBFA', fg: '#4F56A3' },
      { n: Object.values(state.days || {}).reduce((a, b) => a + b, 0), label: 'Total runs', bg: '#FBEDF5', fg: '#A3537D' },
    ],
  };
}

export function App() {
  // One student per device until family profiles exist; the id is chosen here, not
  // inside store.js, so adding a profile switcher touches only this line.
  /* Who is on the device, and who is playing. The roster lives at the family key;
     a student's own state lives under her id. A device that has never been set up
     has an empty roster, which is what puts onboarding in front of everything. */
  const [family, setFamily] = useState(loadFamily);
  /* SYNC (work order step 3/6). Reads still come from the local cache — the
     store's API is synchronous on purpose — so a pull just bumps this counter
     and the app re-reads what it always reads. Off, startSync() returns a
     no-op and none of this runs. */
  const [, setPulled] = useState(0);
  const [account, setAccount] = useState(null);
  useEffect(() => {
    if (!SYNC_ON) return undefined;
    currentUser().then(setAccount);
    const offAuth = onAuth(setAccount);
    const stop = startSync({ onChange: () => { setFamily(loadFamily()); setPulled(n => n + 1); } });
    return () => { offAuth(); stop(); };
  }, []);
  const [studentId, setStudentId] = useState(() => loadFamily().students[0]?.id || DEFAULT_STUDENT_ID);
  // The field mission's two steps: the numbers she brought back, then the
  // question built from them. Cleared when the mission is done or skipped.
  const [fieldValues, setFieldValues] = useState({});
  const [fieldQ, setFieldQ] = useState(null);
  const [state, setState] = useState(() => load(studentId));
  /* FOCUS SETTINGS (pilot plan §7). Two readings, composed by the engine:
     `live` is now, `atStart` was taken when the session opened, and each setting
     declares which it uses. §0's rule — controls never move for a family mid-stream —
     means the plan layout and the day's cut come from the snapshot, so a grown-up
     changing them in the Settings tab lands at her next start instead of
     rearranging the screen she is looking at. The rest take effect at once, because
     a kid who is overwhelmed right now should not have to finish the lesson first. */
  const focusLive = focusFor(state.settings);
  const focusAtStart = useMemo(() => focusFor(state.settings), []); // eslint-disable-line react-hooks/exhaustive-deps
  const focus = effectiveFocus(focusLive, focusAtStart);
  /* One reading of the sound setting, for every screen that can make a noise.
     It was written inline at each call site, and the three new question
     surfaces referenced a `muted` that did not exist — which builds clean and
     throws ReferenceError in front of a kid. */
  const quietNow = state.settings?.sound === false;
  /* The kid's Quiet and the family's sound sensitivity are two different facts, and
     `muted` is where they meet: Quiet is the button she pressed on the voice bar,
     `audio: 'silent'` is the standing answer from the baseline interview. Either one
     stops the voice. Neither gates anything — audio never gates in either
     direction — and the register is governed separately, by celebrationLevel. */
  const muted = !audioAllows(focusLive, { quiet: quietNow }).voice;
  /* Whether Hope reads a step WITHOUT being asked (§7's `voice` setting), composed in
     the engine with the family's sound sensitivity and her own Quiet — reading
     automatically to a kid who cannot hear it would leave the lesson narrating into
     a silent room. Threaded to all six auto-reading surfaces or none: see
     `readsUnprompted`. It never gates anything; she can always tap to hear. */
  const autoRead = readsUnprompted(focusLive, { quiet: quietNow });
  /* How fast Hope reads for THIS kid. Unset means "use the band's default"
     (bands a and b 0.9, c 1.0); pressing Slower anywhere saves 0.75 here and it
     applies on every surface, this session and every one after. */
  const voiceRate = state.settings?.voiceRate ?? null;
  const VOICE = { cacheUrl: VOICE_CACHE_URL, rate: voiceRate };
  /* Focus Settings go through the engine's setFocus, which refuses an id or a value
     the product does not honour rather than storing it for a reader that will drop it
     later. `settings.focus` is its own namespace on purpose: overloading
     `settings.sound` — a boolean — with a three-way would make `sound !== false` read
     'silent' as sound being on.

     It lives here, not inside the Grown-ups branch, because TWO surfaces write focus
     now: the panel, and the kid's own story row in Voice & pace. */
  const setFocusValue = (id, value) => update(s => (setFocus(s.settings, id, value) === s.settings
    ? s : { ...s, settings: setFocus(s.settings, id, value) }));
  const setVoiceRate = (r) => update(s => {
    s.settings = { ...(s.settings || {}), voiceRate: r };
    return s;
  });
  /* Quiet, from the voice bar on any reading surface (§0c). It is the SOUND
     SETTING, not a per-screen toggle: a kid who cannot bear the voice presses it
     once and means it everywhere and tomorrow too. */
  const setMuted = (m) => update(s => {
    s.settings = { ...(s.settings || {}), sound: !m };
    return s;
  });
  // A hash deep-link so a screen can be opened directly (headless screenshots, sharing a
  // repro). Home remains the default; the hash is read once, not watched.
  const [screen, setScreen] = useState(() => {
    const h = typeof location !== 'undefined' ? location.hash.slice(1) : '';
    if (['lesson', 'quiz', 'test', 'rewards', 'parents', 'business', 'placement', 'field', 'founder'].includes(h)) return h;
    // A paper in progress outranks Home: she was in the middle of it.
    const open = load(loadFamily().students[0]?.id || DEFAULT_STUDENT_ID).openPaper;
    if (open?.kind) return open.kind;
    // A queued placement check outranks Home: a kid whose grown-up chose "find her
    // level" has not been placed yet, so Home would be showing her someone else's
    // year. Exiting the check clears the flag, so this is an offer and not a trap.
    return load(loadFamily().students[0]?.id || DEFAULT_STUDENT_ID).placementQueued ? 'placement' : 'home';
  });
  /* WHERE THE TIME WENT. One `screen_time` event per screen she LEAVES, rather
     than a timer inside each screen: twenty-three places call setScreen, and a
     stopwatch in each would be twenty-three chances to forget one.

     Flushed on pagehide too, because the last screen of a session is the one she
     quits from — without that flush every session silently loses its final
     stretch, which is a systematic undercount of whatever she was doing when she
     stopped, not a random one. `visibilitychange` is the pair that actually
     fires on iPad: pagehide alone misses a tab simply being switched away from.

     Nothing under a second is recorded. Passing through Home to reach the stand
     is navigation, not time spent, and counting it would pad the screen that
     happens to sit in the middle of every route. */
  const screenAt = useRef({ screen, at: Date.now() });
  useEffect(() => {
    const flush = (next) => {
      const { screen: was, at } = screenAt.current;
      const ms = Date.now() - at;
      screenAt.current = { screen: next, at: Date.now() };
      if (was && ms >= 1000) append(studentId, { type: 'screen_time', payload: { screen: was, ms } });
    };
    if (screenAt.current.screen !== screen) flush(screen);
    const onHide = () => { if (document.visibilityState === 'hidden') flush(screen); };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onHide);
    };
  }, [screen, studentId]);

  const [paper, setPaper] = useState(null);     // graded quiz / test result
  // The assembled question sheet. Restored from the store when one is in progress:
  // an untimed twenty-question test is exactly the thing a kid walks away from, and
  // a reload used to throw away every answer and drop her back at the intro.
  const [papers, setPapers] = useState(() => load(loadFamily().students[0]?.id || DEFAULT_STUDENT_ID).openPaper?.questions || null);
  const [pinOk, setPinOk] = useState(false);    // parent gate, per session
  /* The founder's call notes (pilot plan §5), in their own store — see
     pilot-store.js for why they are not in the family's. */
  const [pilot, setPilot] = useState(() => loadPilot());
  const [pilotOpen, setPilotOpen] = useState(null);
  // Onboarding routing: 'setup' | 'firstrun' | 'doorway' | null (play as usual).
  const [gate, setGate] = useState(() => {
    const h = typeof location !== 'undefined' ? location.hash.slice(1) : '';
    if (h === 'setup' || h === 'doorway') return h;
    const f = loadFamily();
    // A device with a save but no roster predates profiles — leave it alone.
    if (!f.students.length) return load(DEFAULT_STUDENT_ID).name ? null : 'setup';
    // One kid walks straight in; her PIN is for telling two kids apart.
    return f.students.length > 1 ? 'doorway' : null;
  });
  const [pending, setPending] = useState(null);  // the profile mid-first-run
  // The placement check: engine state machine + the question it is currently asking.
  const [placement, setPlacement] = useState(null);
  const voiceManifest = useVoiceManifest();
  const deepLink = useRef(typeof location !== 'undefined'
    && ['lesson', 'quiz', 'test', 'rewards', 'parents', 'business', 'placement'].includes(location.hash.slice(1)));
  /* The per-family feature-flag SNAPSHOT. §0: "controls never move for a family
     mid-stream." The empty dependency list is the whole mechanism — the flags are
     read once, when this session opens, and a flag flipped in the dashboard while
     she is playing cannot rearrange the screen under her hands. It lands at her next
     start, which is soon enough for a pilot and never disruptive. Do not add `state`
     to these deps; that would reintroduce exactly what the rule forbids. */
  const flags = useMemo(() => flagsFor(state.settings), []); // eslint-disable-line react-hooks/exhaustive-deps

  const [topic, setTopic] = useState(state.lastTopic);
  const [blitzOn, setBlitzOn] = useState(false);

  // A fresh question set per round entry; key by nonce so "Run it back" gets new problems too
  const [roundNonce, setRoundNonce] = useState(0);
  const questions = useMemo(
    () => (screen === 'play' ? buildRound(state, topic) : []),
    [screen, topic, roundNonce] // eslint-disable-line react-hooks/exhaustive-deps
  );

  /** Everything the frame needs, so no screen assembles its own chrome. */
  const shellProps = (active) => ({
    items: NAV_ITEMS, active,
    onNav: (id) => setScreen(id),
    weekLabel: `+$${state.week.earned} this week`,
    kredits: state.kredits,
    avatar: state.name || 'K',
    avatarColor: WORLDS[state.lastTopic]?.color,
  });

  const update = mutate => setState(prev => {
    const next = mutate(structuredClone(prev));
    save(studentId, next);
    return next;
  });

  const startRound = (t, { blitz = false } = {}) => {
    setTopic(t);
    setBlitzOn(blitz);
    setRoundNonce(n => n + 1);
    update(s => { s.lastTopic = t; return s; });
    setScreen('play');
  };

  // buildLesson() draws random questions, so it must be built once per attempt —
  // rebuilding on a re-render would swap the questions mid-lesson.
  // The day the student is actually on. Rebuilt only when the pointer or her tier moves —
  // the questions are random, so rebuilding on a re-render would swap them mid-lesson.
  const built = useMemo(() => buildDayLesson(state),
    [state.grade, state.lessonPointer, state.tiers[tierKey(state.grade, topic)], roundNonce]); // eslint-disable-line react-hooks/exhaustive-deps

  /* A LESSON SHE WALKED AWAY FROM (pilot plan §2).

     Decided ONCE PER VISIT to the lesson screen, during render so the runner has it
     before it mounts. It cannot be read live: the runner rewrites `openLesson` on
     every change, so a live read would see its own writing and hold up the "welcome
     back" panel forever. It cannot be read once per app mount either, or a break and
     a return inside one session — which never reloads the page — would silently drop
     the offer for the exact kid who used the feature.

     The SAVED lesson wins over a freshly built one. buildDayLesson draws random
     questions, so a rebuild would restore her position inside a DIFFERENT lesson —
     same unit, different numbers — and "your work is saved" would be a lie told
     precisely to the kid who trusted it. */
  const visit = useRef({ screen: null, resume: null });
  if (visit.current.screen !== screen) {
    visit.current = { screen, resume: screen === 'lesson' ? (state.openLesson || null) : null };
  }
  const resumeLesson = visit.current.resume;
  const lesson = resumeLesson?.lesson || built;

  /* Events the runner emits that are NOT lesson-scoped and must keep their own name.
     The scoped names (`lesson_answer`, `lesson_snag_shown`, …) are deliberate and
     report.js translates them back through ALIAS — that architecture stays. But
     `break_resumed` has no ALIAS entry and is not a lesson-scoped act, so the blind
     prefix would have filed it as `lesson_break_resumed`: a name nothing reads, for
     a metric that would then report zero breaks resumed no matter how many were.
     Its pair `break_taken` is appended bare from onBreak, so this also keeps the two
     halves of one feature under one convention rather than two. */
  const UNSCOPED = new Set([EVENTS.BREAK_RESUMED, EVENTS.SHORT_DAY_DONE]);

  const onLessonEvent = (type, payload) => {
    // `answer` wants the prefix, to tell it from a quiz answer; `lesson_complete`
    // already names itself.
    const name = (type.startsWith('lesson_') || UNSCOPED.has(type)) ? type : `lesson_${type}`;
    append(studentId, { type: name, payload });
    if (type === 'answer' && payload.right) update(s => { s.kredits += payload.gain; s.week.earned += payload.gain; return s; });
    if (type === 'lesson_complete') update(s => {
      s.lessonDoneDay = new Date().toISOString().slice(0, 10);
      /* Finished work is not work in progress. Left behind, the snapshot would put
         the "welcome back" panel in front of a lesson she had already completed —
         and, worse, offer to resume a lesson whose pay has already been banked. */
      s.openLesson = null;
      // Prove-it finished: step the year forward and put the skill into the review ladder.
      const { day, seq } = currentDay(s);
      if (day?.skill) {
        const existing = (s.review || []).find(r => r.skill === day.skill);
        s.review = existing
          ? (s.review || []).map(r => (r.skill === day.skill ? review(r, true, dayNumber()) : r))
          : (s.review || []).concat(firstReview(day.skill, dayNumber()));
      }
      s.history = { ...(s.history || {}),
        [new Date().toISOString().slice(0, 10)]: { lessonN: (s.lessonPointer || 0) + 1, earnedCents: payload.rewardCents } };
      s.lessonPointer = Math.min((s.lessonPointer || 0) + 1, seq.length - 1);
      s.ledger = award(s.ledger || [], { reason: 'lesson', day: dayName(), week: weekKey() }).rows;
      append(studentId, { type: 'earn', payload: { reason: 'lesson', cents: RATES.lesson } });
      return s;
    });
  };

  const onQuizEvent = (type, payload) => {
    append(studentId, { type, payload });
    if (type === 'answer') {
      update(s => {
        if (payload.right) {
          s.kredits += payload.gain;
          s.week.earned += payload.gain;
        }
        const k = tierKey(s.grade, topic);
        const r = recordAnswer(s.recent[k] || [], s.tiers[k] || 1, payload.right);
        s.recent[k] = r.recent;
        s.tiers[k] = r.tier;
        return s;
      });
    }
    if (type === 'round_end') {
      update(s => {
        s.recentRuns.unshift({
          world: WORLDS[topic].name,
          color: WORLDS[topic].color,
          meta: `${payload.correct}/${payload.asked} · +${payload.kredits} Kredits`,
        });
        s.recentRuns = s.recentRuns.slice(0, 8);
        const day = new Date().toISOString().slice(0, 10);
        s.days = s.days || {};
        s.days[day] = (s.days[day] || 0) + 1;
        return s;
      });
    }
    if (type === 'again') setRoundNonce(n => n + 1);
  };

  /** Make a roster row the live student, and load her state. */
  const becomeStudent = (id) => {
    setStudentId(id);
    setState(load(id));
    setPinOk(false);
    // A deep link survives the doorway exactly once: #lesson on a two-kid device
    // should still open the lesson after she says who she is, but switching
    // profiles later goes home rather than dropping the next kid mid-screen.
    if (deepLink.current) { deepLink.current = false; return; }
    setScreen('home');
  };

  /* ---- onboarding (§0a) sits in front of everything, before any nav exists ---- */
  if (gate === 'setup') {
    return <ParentSetup blobDir={BLOB_DIR}
      // Absent with sync off, and the screen keeps its local-setup copy.
      onSendLink={SYNC_ON ? sendMagicLink : undefined}
      onVerifyCode={SYNC_ON ? verifyEmailCode : undefined}
      onPickProfile={() => setGate('doorway')}
      onDone={({ name, pin, grade, settings, email }) => {
        const id = createStudent({ name, pin, grade, settings, parentEmail: email || null });
        setFamily(loadFamily());
        setStudentId(id);
        setState(load(id));
        setPending({ id, name, pin, grade });
        setGate('firstrun');
      }} />;
  }

  if (gate === 'firstrun') {
    return <StudentFirstRun profile={pending} blobDir={BLOB_DIR}
      onDone={({ worldId }) => {
        const topicOf = { fractions: 'frac', ratios: 'ratio', integers: 'int', equations: 'alg' };
        const t = topicOf[worldId] || 'frac';
        updateStudent(pending.id, { worldTopic: t });
        setFamily(loadFamily());
        update(s => { s.onboarded = true; s.lastTopic = t; return s; });
        setTopic(t);
        setPending(null);
        setGate(null);
        // A queued placement check is the first thing she sees — NOT the Grade 3
        // License, which is what this used to route to: that one pays, promotes and
        // prints a repair plan, none of which the setup screen promised.
        setScreen(pending?.grade === 'placement' ? 'placement' : 'home');
      }} />;
  }

  if (gate === 'doorway') {
    return <Doorway profiles={family.students} parentPin={family.parentPin} blobDir={BLOB_DIR}
      onSetup={() => setGate('setup')}
      onEnterStudent={(p) => { becomeStudent(p.id); setGate(null); }}
      onEnterParent={(entered) => {
        if (!family.parentPin) { const f = { ...loadFamily(), parentPin: entered }; saveFamily(f); setFamily(f); }
        setPinOk(true);
        setGate(null);
        setScreen('parents');
      }} />;
  }

  /* ---- the placement check (§0a 13k) ---------------------------------------
     Untimed, pays nothing, costs nothing, and ends on a grade rather than a pass
     or a fail — all four promised on the setup screen and enforced in
     packages/engine/src/placement.js. The engine is the state machine; this owns
     only which question is on screen. */
  if (screen === 'placement') {
    if (!placement) {
      return <PlacementIntro name={state.name} blobDir={BLOB_DIR}
        onExit={() => { update(s => { s.placementQueued = false; return s; }); setScreen('home'); }}
        onStart={() => {
          const machine = startPlacement();
          setPlacement({ machine, question: placementQuestion(nextProbe(machine)) });
          append(studentId, { type: 'placement_start', payload: {} });
        }} />;
    }

    if (placement.result) {
      return <PlacementResult result={placement.result} name={state.name} blobDir={BLOB_DIR}
        onStart={() => {
          update(s => {
            s.grade = placement.result.grade;
            s.placementQueued = false;
            s.lessonPointer = 0;
            return s;
          });
          setPlacement(null);
          setScreen('home');
        }} />;
    }

    return <PlacementRunner question={placement.question} autoRead={autoRead}
      voice={VOICE} mode={voiceMode(state.grade)} blobDir={BLOB_DIR} muted={muted}
      onRate={setVoiceRate} onMuted={setMuted}
      progress={placementProgress(placement.machine)}
      topics={placementTopics(placement.machine)}
      onExit={() => {
        // She chose to stop. Clear the flag rather than re-offering on every load.
        update(s => { s.placementQueued = false; return s; });
        append(studentId, { type: 'placement_exit', payload: { asked: placement.machine.asked } });
        setPlacement(null); setScreen('home');
      }}
      onAnswer={(choice) => {
        const right = choice === placement.question.answerIndex;
        const machine = recordProbe(placement.machine, right);
        if (placementDone(machine)) {
          const result = placementResult(machine);
          append(studentId, { type: 'placement_done', payload: { grade: result.grade, perTopic: result.perTopic, asked: machine.asked } });
          return setPlacement({ machine, result });
        }
        setPlacement({ machine, question: placementQuestion(nextProbe(machine)) });
      }} />;
  }

  /* THE FIELD MISSION (§0f 44a/44b). One a week, optional, and the engine
     chooses which so it cannot change under her. Two steps: the numbers she
     brought back, then the one question built from them. */
  if (screen === 'field') {
    const band = state.grade <= 4 ? 'a' : state.grade <= 6 ? 'b' : 'c';
    const assignment = weeklyAssignment(band, weekKey());
    const built = fieldQ;
    return <Shell {...shellProps('field')}><FieldMission
      assignment={assignment} values={fieldValues} question={built}
      voice={VOICE} mode={voiceMode(state.grade)} muted={muted}
      onRate={setVoiceRate} onMuted={setMuted} blobDir={BLOB_DIR}
      onChange={(k, v) => setFieldValues(f => ({ ...f, [k]: v }))}
      onMake={() => {
        const q = buildFieldQuestion(assignment, fieldValues);
        if (!q) return;
        setFieldQ(q);
        append(studentId, { type: 'field_start', payload: { assignment: assignment.id } });
      }}
      onSkip={() => { append(studentId, { type: 'field_skip', payload: {} }); setScreen('home'); }}
      onAnswer={(i) => {
        /* Paid for DOING it, exactly like a lesson, and never for getting it
           right — so the answer is recorded and the pay is not conditional on
           it. The engine owns the rate; this only says which reason it is. */
        append(studentId, { type: 'field_done',
          payload: { assignment: assignment.id, right: i === built.correct } });
        update(st => {
          // Through `award`, like every other earning: it owns the row's shape,
          // its id, its label and the week it belongs to. A hand-rolled row here
          // would be a second definition of what an earning IS.
          st.ledger = award(st.ledger || [], {
            reason: FIELD_PAY_REASON, day: dayName(), week: weekKey() }).rows;
          return st;
        });
        append(studentId, { type: 'earn', payload: { reason: FIELD_PAY_REASON, cents: RATES[FIELD_PAY_REASON] } });
        setFieldQ(null); setFieldValues({}); setScreen('home');
      }} /></Shell>;
  }

  /* ---- the founder's dashboard (pilot plan §5) -------------------------------
     Reached at ?founder=1 and behind the same PIN as Grown-ups. Not a security
     boundary and not pretending to be one: the data is the founder's own call notes
     on the founder's own machine, and a family's device holds nothing about any
     other family. The PIN is here so a kid poking at the URL lands somewhere
     boring rather than in a spreadsheet about herself. */
  if (screen === 'founder') {
    if (!pinOk) return <PinGate pin={family.parentPin || state.pin || null} blobDir={BLOB_DIR}
      onPass={() => setPinOk(true)} onCancel={() => setScreen('home')} />;
    const data = pilot;
    const fam = data.families.find(f => f.id === pilotOpen) || null;
    return <Shell {...shellProps('founder')}>
      <div style={{ maxWidth: 820, margin: '0 auto', padding: 20 }}>
        {fam
          ? <>
            <button type="button" data-founder-back onClick={() => setPilotOpen(null)}
              style={{ font: 'inherit', fontSize: 14, background: 'none', border: 'none',
                cursor: 'pointer', padding: '0 0 14px' }}>← All families</button>
            <h1 style={{ fontSize: 28, fontWeight: 600, margin: '0 0 18px' }}>{fam.family}</h1>
            {(fam.weeks || []).map(w => <div key={w.week} style={{ marginBottom: 18 }}>
              <WeeklyEntry week={w} appSessions={w.appSessions}
                onChange={(next) => setPilot(putWeek(data, fam.id, next))} />
            </div>)}
            <Button variant="outline" data-founder-add-week
              onClick={() => setPilot(putWeek(data, fam.id,
                { week: (fam.weeks || []).length + 1 }))}>Add a week</Button>
          </>
          : <>
            <h1 style={{ fontSize: 28, fontWeight: 600, margin: '0 0 6px' }}>Pilot</h1>
            <p style={{ fontSize: 15, color: '#5B6472', margin: '0 0 22px' }}>
              Ten families, four weeks. Read it line by line.
            </p>
            <div data-founder-families>
              {data.families.map(f => <FamilyRow key={f.id} family={f}
                onOpen={() => setPilotOpen(f.id)} />)}
            </div>
            <div style={{ display: 'flex', gap: 10, margin: '18px 0 32px', flexWrap: 'wrap' }}>
              <Button variant="ink" data-founder-add onClick={() => {
                const name = window.prompt('Family name');
                if (name) setPilot(savePilot({ ...data, families: [...data.families, newFamily(name)] }));
              }}>Add a family</Button>
              {/* The only backup. Four weeks of ten families is small and
                  irreplaceable, and a cleared cache deletes localStorage without
                  asking anybody first. */}
              <Button variant="outline" data-founder-export onClick={() => {
                const blob = new Blob([exportPilot(data)], { type: 'application/json' });
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = `kampus-pilot-${new Date().toISOString().slice(0, 10)}.json`;
                a.click(); URL.revokeObjectURL(a.href);
              }}>Export the log</Button>
            </div>
            <CohortView cohort={cohort(data.families)} />
            <h2 style={{ fontSize: 20, fontWeight: 600, margin: '32px 0 12px' }}>After a reward arrives</h2>
            <RedemptionHeatmap windows={redemptionWindows(storedEvents(studentId))} />
          </>}
      </div>
    </Shell>;
  }

  /* ---- her company (pilot plan §1) ------------------------------------------
     Offered, never demanded. `shouldOfferSetup` goes false the moment she finishes
     OR skips, so the offer appears once in her life and a no sticks. Reached from
     the stand, so it can never stand between her and a lesson. */
  if (screen === 'stand-setup') {
    const stand = state.stand || { name: '', identity: freshIdentity() };
    return <Shell {...shellProps('stand-setup')}>
      <BusinessSetup biz={stand} firstName={state.name || ''}
        type={typeById(stand.typeId || 'lemonade')}
        onEvent={(type, payload) => append(studentId, { type, payload })}
        onDone={(patch) => {
          update(s => {
            const base = s.stand || { name: '', typeId: 'lemonade', identity: freshIdentity() };
            /* A skip is a real answer and is recorded as one — setIdentity marks
               `chosen` either way, which is what stops the second prompt. */
            s.stand = patch ? setIdentity(base, patch) : setIdentity(base, {});
            return s;
          });
          setScreen('business');
        }} />
    </Shell>;
  }

  if (screen === 'business') {
    return <Shell {...shellProps('business')}>
      {/* Her company, where she can see it. Once she has been through setup this
          becomes her badge; until then it is the one invitation she ever gets, and
          it sits HERE rather than on the way to a lesson — "customization never
          required before starting" is a routing decision, not a copy decision. */}
      {state.stand?.identity?.chosen
        ? <div style={{ padding: '0 0 16px' }}><StandBadge biz={state.stand} /></div>
        : <div data-stand-offer style={{ padding: '0 0 16px' }}>
            <button type="button" onClick={() => setScreen('stand-setup')} data-stand-setup-open
              style={{ font: 'inherit', fontSize: 15, fontWeight: 600, cursor: 'pointer',
                background: 'transparent', border: '2px solid currentColor', borderRadius: 999,
                padding: '10px 18px' }}>Name your company</button>
          </div>}
      {/* The Grown-ups sound toggle, honoured. Reduced motion is read from the
          device inside the juice module and needs no setting to find. */}
      <BusinessScreen data={{ ...businessData(state), voice: VOICE, voiceMode: voiceMode(state.grade) }}
        blobDir={BLOB_DIR} muted={muted} focus={focus}
        onEvent={(type, payload) => {
          if (type === 'start_lesson') {
            const { day } = currentDay(state);
            setScreen(day?.type === 'quiz' ? 'quiz' : day?.type === 'test' ? 'test' : 'lesson');
          }
          if (type === 'price') update(s => { s.biz = { ...ensureBiz(s), price: payload }; return s; });
          if (type === 'stock') update(s => {
            s.order = { ...(s.order || {}), [payload.key]: Math.max(0, (s.order?.[payload.key] || 0) + payload.delta) };
            return s;
          });
          if (type === 'promo') update(s => { s.promo = payload.id === 'none' ? null : payload.id; return s; });
          if (type === 'karla_dismiss') update(s => {
            if (payload?.key) s.karlaSeen = { ...(s.karlaSeen || {}), [payload.key]: true };
            return s;
          });
          if (type === 'open_day') update(s => {
            // Morning: the world ticks, the order is bought, the line forms.
            let biz = { ...ensureBiz(s), gates: gatesFor(s) };
            biz = dailyTick(biz, bizToday()).biz;
            if (Object.values(s.order || {}).some(n => n > 0)) {
              const bought = buySupplies(biz, s.order, bizToday(), s.kredits || 0);
              if (!bought.error) { biz = bought.biz; s.kredits = Math.round(((s.kredits || 0) - bought.cost) * 100) / 100; }
            }
            const queue = customersForDay(biz, { forecast: 'sunny', grade: s.grade });
            const servable = capabilities(biz.band).inventory
              ? Math.min(lemonCount(biz), biz.sugar ?? 0, biz.cups ?? 0)
              : queue.length;
            /* `payload.from === 'order'` means she opened by filling Karla's standing
               order rather than by pressing Open. Settling it here, in the one update
               that already owns the morning, keeps a single writer for `biz.order`.
               NOTE: `s.order` below is the SUPPLIES basket — a different field with
               the same name on a different object. */
            if (payload?.from === 'order') biz = takeOrder(biz, { day: bizToday() });
            s.biz = biz;
            s.order = {};
            s.dayQueue = queue.map((c, i) => ({ ...c, status: i === 0 ? 'next' : 'waiting' }));
            s.dayServable = servable;
            s.dayCounters = { served: 0, missed: 0, left: servable };
            s.dayMomentAt = -1;
            // Measured from day one (PLAY_SYSTEM §8.8): the rollup asks whether the
            // stand is a daily habit, and could not answer without this.
            append(studentId, { type: 'stand_open', day: bizToday(), payload: { queue: queue.length } });
            return s;
          });
          /* §1: one tap, no reason asked, and what comes back is cheerful. The event
             is worth measuring precisely because dismissal must stay cost-free — if
             dismissals cluster, the order is reading as pressure despite the words.
             It has been declared "not yet emitted" since sitting 5; this is the
             emitter that finally earns the declaration's removal. */
          if (type === 'order_dismissed') update(s => {
            const biz = { ...ensureBiz(s), gates: gatesFor(s) };
            s.biz = dismissOrder(biz, { day: bizToday() });
            append(studentId, { type: EVENTS.ORDER_DISMISSED, day: bizToday(),
              payload: { qty: s.biz.order?.qty ?? null, dress: focus.story } });
            return s;
          });
          if (type === 'serve_next' || type === 'serve_rest') update(s => {
            // Per-tap serving is theater over the engine's math: stock decides, in order.
            const q = [...(s.dayQueue || [])];
            const serveOne = () => {
              const i = q.findIndex(c => c.status === 'next' || c.status === 'waiting');
              if (i < 0) return false;
              // A customer who came with a math moment stops the line until it is
              // answered. "Serve the rest" serves everyone up to them and then asks:
              // the fast path stays useful, but the math is never skipped in one tap —
              // these are the world-sourced questions (PLAY_SYSTEM §2), not filler.
              if (q[i].moment && !q[i].momentDone) { s.dayMomentAt = i; return false; }
              const servedSoFar = q.filter(c => c.status === 'served').length;
              q[i] = { ...q[i], status: servedSoFar < (s.dayServable ?? q.length) ? 'served' : 'soldout' };
              return true;
            };
            if (type === 'serve_next') serveOne(); else while (serveOne());
            // Exactly one "Next". This used to mark the first waiting customer
            // without clearing the old marker, so when a moment stopped the line the
            // queue showed two people as next at once.
            markNext(q);
            const served = q.filter(c => c.status === 'served').length;
            s.dayQueue = q;
            s.dayCounters = { served, missed: q.filter(c => c.status === 'soldout').length,
              left: Math.max(0, (s.dayServable ?? q.length) - served) };
            return s;
          });
          // A moment never changes the day: openDay reads stock and orders, never
          // answers. Getting it wrong costs her nothing — the §5 rule has to hold for
          // the questions standing inside the business too — and it pays nothing
          // either, because serving the line is the job and the profit is the reward.
          if (type === 'moment_answer') {
            append(studentId, { type: 'business_moment', payload: { right: !!payload?.right, skill: payload?.skill } });
          }
          if (type === 'moment_done') update(s => {
            /* The counter (§0f) serves one customer at a time and never ran
               serve_next past this one, so dayMomentAt was never set. It says
               which customer it means; the old marker is the fallback for the
               list-shaped path that set it. */
            const i = payload?.at ?? s.dayMomentAt ?? -1;
            if (i < 0) return s;
            const q = [...(s.dayQueue || [])];
            q[i] = { ...q[i], momentDone: true };
            // Now serve the customer she just worked out, and move the line on.
            const servedSoFar = q.filter(c => c.status === 'served').length;
            q[i] = { ...q[i], status: servedSoFar < (s.dayServable ?? q.length) ? 'served' : 'soldout' };
            markNext(q);
            const served = q.filter(c => c.status === 'served').length;
            s.dayQueue = q;
            s.dayMomentAt = -1;
            s.dayCounters = { served, missed: q.filter(c => c.status === 'soldout').length,
              left: Math.max(0, (s.dayServable ?? q.length) - served) };
            return s;
          });
          if (type === 'close_books') update(s => {
            // The engine's day is authoritative; the taps were its preview.
            const biz = { ...ensureBiz(s), gates: gatesFor(s) };
            const { biz: after, result } = openDay(biz, s.dayQueue || [], bizToday());
            s.biz = closeDay(after, result, bizToday());
            append(studentId, { type: 'day_closed', day: bizToday(), payload: { profit: result.profit, served: result.served } });
            s.kredits = Math.round(((s.kredits || 0) + (result.revenue || 0)) * 100) / 100;
            s.dayQueue = [];
            s.dayCounters = { served: result.served, missed: result.missed, left: 0 };
            return s;
          });
          if (type === 'event_action') update(s => {
            if (payload?.kind === 'comeback') s.promo = 'comeback';
            return s;
          });
        }} />
    </Shell>;
  }

  if (screen === 'parents') {
    // The family PIN, not the kid's: her unlock PIN must not open this side. Unset
    // means the pad runs in 'set' mode and the first grown-up through chooses it.
    if (!pinOk) return <PinGate pin={family.parentPin || state.pin || null} blobDir={BLOB_DIR}
      onPass={(entered) => {
        if (!family.parentPin && !state.pin) {
          const f = { ...loadFamily(), parentPin: entered };
          saveFamily(f); setFamily(f);
        }
        setPinOk(true);
      }}
      onCancel={() => setScreen('home')} />;
    const ledger = state.ledger || [];
    const cap = state.settings?.cap ?? DEFAULT_CAP_CENTS;
    const setS = (k, v) => update(s => { s.settings = { ...(s.settings || {}), [k]: v }; return s; });
    return <Shell {...shellProps('parents')}><GrownUps
      onLock={() => setPinOk(false)}
      account={account ? { email: account.email } : null}
      onSignOut={SYNC_ON ? (() => { signOut().then(() => setAccount(null)); }) : undefined}
      onSendLink={SYNC_ON ? sendMagicLink : undefined}
      onVerifyCode={SYNC_ON ? verifyEmailCode : undefined}
      blobDir={BLOB_DIR}
      data={{
        // The weekly artifact a pilot family receives. Folded in report.js out of
        // weeklyRollup / returnRate / lessonReadiness — this screen formats only.
        report: pilotReport(state, storedEvents(studentId), { week: weekKey() }),
        kid: { name: state.name || 'Your kid', grade: state.grade, day: Object.keys(state.days || {}).length },
        /* This week's real-world challenge, so a grown-up can say whether it
           actually happened. The app sees field_done — her tapping through the
           arithmetic — and cannot see whether she went and measured anything,
           which is the only part an IRL challenge is for. */
        challenge: weeklyAssignment(state.grade <= 4 ? 'a' : state.grade <= 6 ? 'b' : 'c', weekKey()),
        // Waiting first, then recently decided — §0 keeps closed rows visible with an Undo.
        pending: [
          ...ledger.filter(r => r.cents > 0 && r.status === 'pending'),
          ...ledger.filter(r => r.cents > 0 && r.status !== 'pending'),
        ].slice(0, 12),
        asks: ledger.filter(r => r.status === 'held').map(r => ({ id: r.id, label: r.label, cents: Math.abs(r.cents) })),
        approvedThisWeek: earnedThisWeek(ledger, weekKey()),
        settings: { cap, ...(state.settings || {}) },
        /* The panel reads the LIVE values, not the session snapshot: a grown-up
           changing a setting has to see the change take, even when what it affects
           waits for her next start. The row says so itself. */
        focus: focusLive,
        progress: TOPIC_ORDER.map(t => ({ topic: t, name: WORLDS[t].name, color: WORLDS[t].color,
          unit: state.tiers[tierKey(state.grade, t)] || 1, placement: state.grade,
          verdict: (state.tiers[tierKey(state.grade, t)] || 1) >= 3 ? 'solid' : (state.tiers[tierKey(state.grade, t)] || 1) === 2 ? 'shaky' : 'notyet' })),
        stats: [
          { label: 'Lessons done', value: Object.keys(state.days || {}).length },
          { label: 'Kredits', value: state.kredits },
          { label: 'Waiting', value: pendingEarnings(ledger).length },
        ],
      }}
      onEvent={(type, payload) => {
        /* field_submitted, at last. It sat in NOT_YET_EMITTED behind a reason that
           went stale — "the feature has no screen" — when what was really missing
           was this: a grown-up's word that the thing happened off the device. */
        if (type === 'field_submitted') append(studentId, { type: EVENTS.FIELD_SUBMITTED, payload });
        if (type === 'approve_earning') update(s => {
          const before = s.ledger;
          s.ledger = approveEarning(s.ledger, payload.id, { week: weekKey(), cap }).rows;
          if (s.ledger !== before) append(studentId, { type: 'approve', payload: { cents: payload.cents, reason: payload.reason } });
          return s;
        });
        if (type === 'hold_earning') update(s => { s.ledger = deferEarning(s.ledger, payload.id); return s; });
        if (type === 'undo_earning') update(s => { s.ledger = undoEarning(s.ledger, payload.id); return s; });
        if (type === 'approve_all') update(s => { s.ledger = approveAllEarned(s.ledger, { week: weekKey(), cap }).rows; return s; });
        if (type === 'approve_ask') update(s => {
          const before = s.ledger;
          s.ledger = approveAsk(s.ledger, payload.id);
          /* Only when the ledger actually moved. approve() refuses a row that is
             already approved, and recording a redemption that did not happen
             would put a reward in the dashboard twice — the same guard
             approve_earning already uses one block up. */
          if (s.ledger !== before) {
            append(studentId, { type: 'redeemed', payload: { cents: payload.cents, label: payload.label } });
          }
          return s;
        });
        if (type === 'decline_ask') update(s => { s.ledger = cancelAsk(s.ledger, payload.id); return s; });
        if (type === 'set_cap') setS('cap', payload);
        if (type === 'set_lesson_length') setS('lessonLength', payload);
        if (type === 'set_allow_blitz') setS('allowBlitz', payload);
        if (type === 'set_sprints') setS('sprints', payload);
        if (type === 'set_vacation') setS('vacation', payload);
        if (type === 'set_business_coach') setS('businessCoach', payload);
        if (type === 'set_sound') setS('sound', payload);
        if (type === 'set_focus') setFocusValue(payload.id, payload.value);
      }} /></Shell>;
  }

  if (screen === 'rewards') {
    const ledger = state.ledger || [];
    return <Shell {...shellProps('rewards')}><RewardsScreen
      data={{
        receipt: receiptModel(ledger, { name: state.name || null, week: weekKey(), cap: state.settings?.cap ?? DEFAULT_CAP_CENTS, goal: state.goal, number: ledger.length + 1 }),
        howYouEarn: howYouEarn(),
        available: availableCents(ledger),
        goal: state.goal?.id,
        // Every row carries its tile state, so a failed preview still looks designed.
        /* resolveTimeouts first: a tab closed mid-fetch leaves `fetch: 'pending'`
           in the store forever. tileState already draws the fallback once the
           timeout has passed, so without this the row the UI shows and the flag
           the store holds disagree — and the flag is what a later reader sees. */
        store: resolveTimeouts(state.wishlist || DEMO_STORE).map(it => ({ ...it, tile: wishTile(it) })),
        home: state.homeRewards || DEMO_HOME_REWARDS,
        waiting: ledger.filter(r => r.status === 'held').map(r => ({ id: r.id, label: r.label, cents: Math.abs(r.cents) })),
      }}
      onEvent={(type, payload) => {
        // Recorded, not just handled: the Rewards screen emitted these and nothing
        // appended them, so `ask` was in the measured vocabulary and absent from
        // every log. Emission by a component is not the same as the store keeping it.
        append(studentId, { type, payload });
        if (type === 'ask') update(s => { s.ledger = ask(s.ledger || [], { name: payload.name, cents: payload.cents, day: dayName() }).rows; return s; });
        if (type === 'cancel') update(s => { s.ledger = cancelAsk(s.ledger || [], payload.id); return s; });
        if (type === 'save') update(s => { s.goal = { id: payload.id, name: payload.name, cents: payload.cents }; return s; });
        if (type === 'paste' && payload.link) {
          /* The id is minted HERE, once, and not inside update(): `w${Date.now()}`
             evaluated inside the updater is a different id each time React runs
             it, and the patch below would then land on a row that does not
             exist — the tile would shimmer for four seconds and fall back
             having actually succeeded. */
          const id = `w${Date.now()}`;
          const asking = !!PREVIEW_URL;
          update(s => {
            s.wishlist = (s.wishlist || DEMO_STORE).concat({
              id, url: payload.link, name: '', store: storeNameOf(payload.link),
              cents: 1000,
              /* Pending only when something can actually answer. With no Worker
                 deployed the item resolves straight to its fallback tile rather
                 than shimmering for four seconds over a request nobody sent. */
              ...(asking ? { fetch: 'pending', requestedAt: Date.now() } : { fetch: 'miss' }),
            });
            return s;
          });
          /* Outside update(), because a fetch fired from inside a state updater
             is a side effect React is allowed to run twice. */
          if (asking) fetchPreview(payload.link).then(patch => update(s => {
            s.wishlist = (s.wishlist || []).map(w => (w.id === id ? { ...w, ...patch } : w));
            return s;
          }));
        }
      }} /></Shell>;
  }

  if (screen === 'quiz' || screen === 'test') {
    const isQuiz = screen === 'quiz';
    if (paper) {
      return isQuiz
        ? <UnitQuizResults result={paper} onDone={() => { setPaper(null); setScreen('home'); }}
            onPractice={() => { setPaper(null); startRound(topic); }} />
        : <GradeTestResults grade={state.grade} result={paper} worlds={WORLDS} focus={focus}
            onDone={() => { setPaper(null); setScreen('home'); }}
            onRepair={() => { setPaper(null); setScreen('lesson'); }} />;
    }
    if (!papers) {
      return <div style={{ minHeight: '100vh', background: color.ground, padding: 48 }}>
        <AssessmentIntro kind={isQuiz ? 'quiz' : 'test'} grade={state.grade}
          onExit={() => { setPapers(null); setScreen('home'); }}
          unit={state.tiers[tierKey(state.grade, topic)] || 1}
          intro={isQuiz
            ? 'Inspection Day. Ten questions on this unit, plus a few from earlier — the stand stays shut this morning. No timer, and Read it to me stays on. Nothing here can hurt your business.'
            : `${testIntroCopy(state.grade)} Pass it and you earn the Grade ${state.grade} License — the district gets built.`}
          onStart={() => {
            append(studentId, { type: isQuiz ? 'quiz_start' : 'test_start', payload: { grade: state.grade } });
            const sheet = isQuiz ? buildUnitQuizFromPlan(state) : buildGradeTest({ grade: state.grade });
            // Persisted so a reload resumes rather than restarts. The sheet carries
            // its own answerIndex, which the bundle's generators already expose —
            // this is not a new way to find the answers, just a way not to lose work.
            update(s => { s.openPaper = { kind: isQuiz ? 'quiz' : 'test', grade: state.grade, questions: sheet, answers: sheet.map(() => null), at: 0 }; return s; });
            setPapers(sheet);
          }} />
      </div>;
    }
    return <AssessmentRunner kind={isQuiz ? 'quiz' : 'test'} questions={papers} autoRead={autoRead}
      voice={VOICE} mode={voiceMode(state.grade)} blobDir={BLOB_DIR} muted={muted}
      onRate={setVoiceRate} onMuted={setMuted}
      worldColor={worldForUnit(unitById(currentDay(state).day?.unit))?.color}
      initialAnswers={state.openPaper?.answers} initialAt={state.openPaper?.at || 0}
      onProgress={(answers, at) => update(s => {
        if (s.openPaper) s.openPaper = { ...s.openPaper, answers, at };
        return s;
      })}
      onExit={() => { update(s => { s.openPaper = null; return s; }); setPapers(null); setScreen('home'); }}
      onHandIn={(answers) => {
        const res = isQuiz ? gradeUnitQuiz(papers, answers) : gradeGradeTest({ grade: state.grade, questions: papers, answers });
        append(studentId, { type: isQuiz ? 'quiz_result' : 'test_result', payload: res });
        update(s => {
          s.ledger = award(s.ledger || [], { reason: isQuiz ? 'quiz' : 'test', day: dayName(), week: weekKey() }).rows;
          append(studentId, { type: 'earn', payload: { reason: isQuiz ? 'quiz' : 'test', cents: isQuiz ? RATES.quiz : RATES.test } });
          let promoted = false;
          if (!isQuiz && res.passed) {
            // The License: the district is built and the next grade opens (PLAY_SYSTEM §5).
            s.passed[state.grade] = true;
            s.tests = { ...(s.tests || {}), [state.grade]: `${res.score}/${res.asked}` };
            s.districts = [...new Set([...(s.districts || []), state.grade])];
            if (state.grade < 8) { s.grade = state.grade + 1; s.lessonPointer = 0; promoted = true; }
          }
          if (!isQuiz && !res.passed) {
            /* A repair plan is a schedule, not a punishment: its clusters go into
               review. This read `u.unitId`, which the engine has never put on a
               repair row — the rows are {index, unit, world, reason} — so every miss
               scheduled exactly nothing and the plan was decoration. The rows are
               per CLUSTER, and a cluster is a topic, so the units to redo are her
               grade's units in that topic. Capped per cluster: a three-cluster miss
               should hand her a week of review, not fifty skills. */
            const PER_CLUSTER = 4;
            for (const row of res.repairPlan || []) {
              const units = (YEAR[state.grade] || []).filter(u => unitTopic(u.world) === row.world);
              const skills = units.flatMap(u => u.skills || []).filter(hasGenerator).slice(0, PER_CLUSTER);
              for (const sk of skills) if (!(s.review || []).some(r => r.skill === sk)) {
                s.review = (s.review || []).concat(firstReview(sk, dayNumber()));
              }
            }
          }
          // A quiz or test never touches the business — §5 is an invariant, not a habit.
          // Advance a day, UNLESS the License just moved her to a new grade: that sets
          // the pointer to day 0, and incrementing it again skipped the first lesson
          // of every grade from 7 up.
          if (!promoted) s.lessonPointer = Math.min((s.lessonPointer || 0) + 1, (currentDay(s).seq.length - 1));
          s.openPaper = null;                 // handed in; nothing left to resume
          return s;
        });
        setPapers(null); setPaper(res);
      }} />;
  }

  if (screen === 'lesson') {
    return <div style={{ minHeight: '100vh', background: color.ground }}>
      <DailyLesson
        lesson={lesson}
        tier={state.tiers[tierKey(state.grade, topic)] || 1}
        grade={state.grade}
        blobDir={BLOB_DIR}
        voiceManifest={voiceManifest} voiceBase={VOICE_DIR} voiceCacheUrl={VOICE_CACHE_URL}
        voiceRate={voiceRate} onVoiceRate={setVoiceRate} onMuted={setMuted}
        muted={muted}
        focus={focus}
        autoRead={autoRead}
        pricer={(a) => { const p = payout({ ...a, bonusPct: bonusPct(state.owned) });
          return { amount: p.total, pills: p.parts.map(label => ({ label, kind: /streak/.test(label) ? 'streak' : /first/.test(label) ? 'first' : /blitz/.test(label) ? 'blitz' : /token/.test(label) ? 'token' : 'help' })) }; }}
        onEvent={onLessonEvent}
        resume={resumeLesson}
        /* Quick stops after the guided move: the warm-up, the new idea and guided
           practice all run at full difficulty, and prove-it waits for the next
           sitting. Regular and Keep going are the whole lesson. */
        stopAfterMove={(state.dayPlan?.day === new Date().toISOString().slice(0, 10)
          && state.dayPlan?.length === 'quick') ? 'guided' : null}
        /* Written on every change, not only on the button: a kid who closes the lid
           mid-question did not decline the offer, she just never saw it. */
        onSnapshot={(snap) => update(s => { s.openLesson = snap; return s; })}
        onBreak={(snap) => {
          update(s => { s.openLesson = snap; return s; });
          append(studentId, { type: 'break_taken', payload: { move: snap.at, earned: snap.earned, assisted: snap.assisted } });
          setScreen('home');
        }}
        onExit={() => setScreen('home')}
        onDone={() => setScreen('home')}
      />
    </div>;
  }

  if (screen === 'play') {
    const w = WORLDS[topic];
    return <div style={{ minHeight: '100vh', background: color.ground }}>
      <QuizRound
        voice={VOICE} muted={muted} onRate={setVoiceRate} onMuted={setMuted} autoRead={autoRead}
        questions={questions}
        grade={state.grade}
        tier={state.tiers[tierKey(state.grade, topic)] || 1}
        gearBonus={bonusPct(state.owned)}
        worldColor={w.color}
        mascot={w.blob}
        blobDir={BLOB_DIR}
        focusMode
        blitz={blitzOn}
        onEvent={onQuizEvent}
        onQuit={() => setScreen('home')}
      />
    </div>;
  }

  /* §0: controls never move for a family mid-stream. `flags` is a snapshot taken
     when the session opened (see the useMemo at the top of this component), not a
     live read, so flipping the flag in the dashboard cannot rearrange the screen
     under a kid who is already playing. It lands at her next start. */
  /* NOT wrapped in <Shell>: the board has no top nav, and the rail replaces it.
     Wrapping would render the NavBar above a screen whose whole premise is that
     there is one thing on it. */
  if (flagOn(flags, 'one_thing_home')) return <div style={{ minHeight: '100vh' }}>
    <OneThingHome
      data={homeOneData(state, focus)}
      onEvent={(type, payload) => {
        if (type === 'start_lesson') {
          const { day } = currentDay(state);
          setScreen(day?.type === 'quiz' ? 'quiz' : day?.type === 'test' ? 'test' : 'lesson');
        }
        if (type === 'day_length') {
          const today = new Date().toISOString().slice(0, 10);
          update(s => { s.dayPlan = { day: today, length: payload }; return s; });
          const { day } = currentDay(state);
          append(studentId, { type: 'day_length_chosen',
            payload: { length: payload, skill: day?.skill || null, unit: day?.unit || null } });
        }
        /* The rail is the only navigation on this screen, so it carries what the
           top nav used to. Two of its buttons navigate; two OPEN A SHEET and are
           handled inside the component, which is why neither 'me' nor 'hope' sets a
           screen here.
             - 'me' (the avatar) opens the menu — the rail's overflow. Grown-ups is
               reached from inside it, which is why 'parents' is a destination below
               and 'me' is no longer one. The board draws no trigger for that sheet;
               the avatar is my reading of it and is flagged for the owner.
             - 'hope' opens Voice & pace. Hope's landing was ruled by the owner on
               24 Dec: she is the voice, so her button adjusts how she speaks. Before
               that she reported `rail_tap` and went nowhere. */
        if (type === 'rail') {
          if (payload.id === 'stand') setScreen('business');
          if (payload.id === 'bank') setScreen('rewards');
          if (payload.id === 'parents') setScreen('parents');
          append(studentId, { type: EVENTS.RAIL_TAP,
            payload: { id: payload.id, from: payload.from || 'rail' } });
        }
        /* Every open and close, both sheets' and the voice sheet's. */
        if (type === 'sheet') {
          append(studentId, {
            type: payload.action === 'open' ? EVENTS.SHEET_OPENED : EVENTS.SHEET_CLOSED,
            payload: { sheet: payload.sheet, via: payload.via },
          });
        }
        /* Voice & pace writes through to the SAME settings the lesson's voice bar
           writes — setVoiceRate and setMuted, not a copy. Slower is a pace, so
           turning it off restores the band default (null) rather than guessing a
           number. */
        if (type === 'voice') {
          if (payload.set === 'slower') setVoiceRate(payload.on ? SLOWER_RATE : null);
          if (payload.set === 'quiet') setMuted(payload.on);
          /* `on` means direct — the row reads "on" when the character is dropped,
             which is the switch she pressed, not a verdict about stories. */
          if (payload.set === 'story') setFocusValue('story', payload.on ? 'direct' : 'story');
        }
        /* The practice link opens the world grid, which is the `play` screen with no
           topic chosen yet — it is a screen, never a row here. */
        if (type === 'practice_grid') setScreen('play');
      }}
    />
  </div>;

  return <Shell {...shellProps('home')}>
    <HomeStack
      data={homeStackData(state)}
      onEvent={(type, payload) => {
        if (type === 'start_lesson') {
          const { day } = currentDay(state);
          setScreen(day?.type === 'quiz' ? 'quiz' : day?.type === 'test' ? 'test' : 'lesson');
        }
        if (type === 'day_length') {
          const today = new Date().toISOString().slice(0, 10);
          update(s => { s.dayPlan = { day: today, length: payload }; return s; });
          /* Carries the skill, because §2 asks whether short days lead to completion
             or to AVOIDANCE OF SPECIFIC SKILLS — a question you cannot answer from a
             count of short days alone, only from which lesson each one was sitting
             in front of. Joined to lesson_complete by day, that read is available. */
          const { day } = currentDay(state);
          append(studentId, { type: 'day_length_chosen',
            payload: { length: payload, skill: day?.skill || null, unit: day?.unit || null } });
        }
        if (type === 'practice') startRound(payload.id, { blitz: !!payload.blitz });
        if (type === 'stand') setScreen('business');
        if (type === 'week_page') update(s => { s.weekOffset = (s.weekOffset || 0) + (payload === 'next' ? 1 : -1); return s; });
        if (type === 'week_jump') update(s => {
          s.weekOffset = weekOffsetFor(payload.index, { sequence: lessonsFor(s.grade) || [], pointer: s.lessonPointer || 0 });
          return s;
        });
      }}
    />
  </Shell>;
}
