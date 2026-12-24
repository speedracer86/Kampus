/* Measurement (PLAY_SYSTEM §8.8).

   Define the event names NOW, before the pilot, so the data exists from day one. The
   events table in docs/DEPLOYMENT.md already captures the raw stream — every UI
   component emits onEvent and the store appends it — so this module only has to name
   the events and fold them into the weekly numbers the pilot report needs.

   Nothing here is a judgement about a kid. These are product metrics: whether the
   thing gets used, not whether she is good at it. */

/** The event vocabulary. Anything not in here is not measured, by design. */
export const EVENTS = {
  // the lesson runner
  LESSON_START: 'lesson_start',
  LESSON_COMPLETE: 'lesson_complete',
  SNAG_SHOWN: 'snag_shown',
  SNAG_ATTEMPT: 'snag_attempt',
  MOVE_COMPLETE: 'move_complete',
  ANSWER: 'answer',
  TEACH_USED: 'teach_used',
  RETEACH: 'reteach',
  // assessments
  QUIZ_START: 'quiz_start',
  QUIZ_RESULT: 'quiz_result',
  TEST_RESULT: 'test_result',
  // the business
  STAND_OPEN: 'stand_open',
  DAY_CLOSED: 'day_closed',
  // money
  EARN: 'earn',
  ASK: 'ask',
  APPROVE: 'approve',
  /* The redemption: a grown-up has actually handed over the real thing she
     asked for. `approve` is the earning being okayed; this is the reward
     arriving, which is the event the pilot's 7-day post-redemption window is
     measured from — does she come back after getting the thing, or was the
     thing the only reason she came? Nothing recorded it. */
  REDEEMED: 'redeemed',
  // where the time actually went
  /* Business-time vs lesson-time, as one event per screen she leaves rather
     than a timer per screen: `{ screen, ms }`. The pilot asks whether she is
     doing maths or running a shop, and a kid who spends forty minutes arranging
     her stand and four on the lesson is a finding, not a failure — but only if
     someone wrote the minutes down. */
  SCREEN_TIME: 'screen_time',
  /* Named now, emitted when their features land (pilot plan sittings 2 and 5).
     They are in the vocabulary rather than waiting outside it because the
     event-emitters guard then FORCES the question at every run: a feature can't
     ship without either its emitter or a written reason it has none. Naming them
     late is how six events sat unemitted for weeks reading zero. */
  BREAK_TAKEN: 'break_taken',
  BREAK_RESUMED: 'break_resumed',
  DAY_LENGTH_CHOSEN: 'day_length_chosen',
  /* She finished the short day she chose, with the lesson still open. Distinct from
     DAY_CLOSED, which is the stand shutting, and from LESSON_COMPLETE, which is the
     lesson actually done and the only thing that pays. The pilot's real question is
     not how many short days were chosen but how many were SEEN THROUGH — a short day
     abandoned halfway is a different signal from one completed as planned, and
     without this they look identical. */
  SHORT_DAY_DONE: 'short_day_done',
  ORDER_DISMISSED: 'order_dismissed',
  /* Her company (pilot plan §1). Both of these were emitted as bare strings when
     the setup flow landed, which the emitter guard CANNOT catch — it checks that
     every declared name has an emitter, not that every emitted name is declared.
     So they would have been written to storage and read by nothing: report.js only
     knows the vocabulary. An undeclared event is not a small miss; it is a metric
     that reads zero forever while looking like it was measured.
     SKIPPED matters as much as DONE: the plan's cap is that she is never asked
     twice, so the number worth knowing in January is how many kids declined — a
     high skip rate means the offer is landing as a chore, not as ownership. */
  BUSINESS_SETUP_DONE: 'business_setup_done',
  BUSINESS_SETUP_SKIPPED: 'business_setup_skipped',
  /* The one-thing Home's rail is the only navigation on that screen, so where she
     goes from it is the only read on whether the rail works. The payload carries
     `from` — 'rail' or 'menu' — because the same destination is reachable both ways
     once the overflow sheet ships, and a count that merged them could not say
     whether the rail is working or whether everyone is going through the menu. */
  RAIL_TAP: 'rail_tap',
  /* The sheets (sitting 9). ONE pair with a `sheet` payload rather than six names:
     the question is always the same — was it opened, and how did she get out — and
     three pairs of names would make "closed by tapping outside" a different metric
     per sheet instead of the same one sliced three ways.

     `via` on a close is the read that matters. A kid who only ever leaves by tapping
     the scrim never found the button; a kid who only ever presses Escape is on a
     keyboard. Neither is visible from a count of opens. */
  SHEET_OPENED: 'sheet_opened',
  SHEET_CLOSED: 'sheet_closed',
  /* The placement check. Stored since it shipped and named here only in Dec 2026 —
     found by the reverse guard in event-emitters.test.js, which asks whether every
     event the app WRITES is one the vocabulary knows. These three were not, so
     report.js could not read a single placement in the pilot's first week. */
  PLACEMENT_START: 'placement_start',
  PLACEMENT_EXIT: 'placement_exit',
  PLACEMENT_DONE: 'placement_done',
  /* A business moment inside a lesson — the stand reaching into the maths. */
  BUSINESS_MOMENT: 'business_moment',
  // the bridge — the IRL challenge (pilot plan §5)
  /* FIELD_SUBMITTED was declared unemitted on the grounds that the feature had no
     screen. It has one: App.jsx routes screen === 'field' and writes all three of
     the names below. What it does not have is a SUBMISSION — field_done is the kid
     finishing on the device, not a grown-up confirming she did the thing in the
     world, which is what the pilot actually wants to count and what sitting 5's
     manual entry is for. So the name stays declared-unemitted, with the honest
     reason rather than the stale one. */
  FIELD_START: 'field_start',
  FIELD_SKIP: 'field_skip',
  FIELD_DONE: 'field_done',
  FIELD_SUBMITTED: 'field_submitted',
};

const of = (events, type) => events.filter(e => e.type === type);
const rate = (num, den) => (den > 0 ? Math.round((num / den) * 100) / 100 : null);

/**
 * The pilot's weekly numbers.
 * @param {Array<{type: string, payload?: object, day?: string}>} events
 * @param {{days?: number}} [opts] days the week covers, for the stand-open rate
 */
export function weeklyRollup(events = [], { days = 7 } = {}) {
  const lessonsCompleted = of(events, EVENTS.LESSON_COMPLETE).length;
  const snagsShown = of(events, EVENTS.SNAG_SHOWN).length;
  const quizzes = of(events, EVENTS.QUIZ_RESULT);
  const opens = new Set(of(events, EVENTS.STAND_OPEN).map(e => e.day).filter(Boolean));

  // A retake is a second (or later) result for a unit already sat this week.
  const seenUnits = new Map();
  let quizRetakes = 0;
  for (const q of quizzes) {
    const key = q.payload?.unit ?? 'unknown';
    const n = (seenUnits.get(key) || 0) + 1;
    seenUnits.set(key, n);
    if (n > 1) quizRetakes++;
  }

  return {
    lessonsCompleted,
    // Does opening with the problem actually pull her into the lesson?
    snagToLessonRate: rate(lessonsCompleted, snagsShown),
    // Is the business a daily habit, or a thing she opened once?
    standOpenRate: rate(opens.size, days),
    quizRetakes,
    fieldAssignments: of(events, EVENTS.FIELD_SUBMITTED).length,
    teachUsed: of(events, EVENTS.TEACH_USED).length,
    answers: of(events, EVENTS.ANSWER).length,
    reteaches: of(events, EVENTS.RETEACH).length,
  };
}

/**
 * Return rates across a longer window. D7/D30 are the retention questions §8.8 asks;
 * `days` is the set of distinct days with any activity at all.
 */
export function returnRate(days = [], { window = 7, from } = {}) {
  const uniq = [...new Set(days)].sort();
  if (!uniq.length) return { active: 0, window, returned: false };
  const start = from || uniq[0];
  const end = new Date(Date.parse(start + 'T12:00:00Z') + window * 86400000).toISOString().slice(0, 10);
  const inWindow = uniq.filter(d => d > start && d <= end);
  return { active: inWindow.length, window, returned: inWindow.length > 0 };
}

/** A lesson that assembled with nothing to practise. Never a silent success. */
EVENTS.LESSON_EMPTY = 'lesson_empty';

/**
 * Is this lesson actually playable? (AUDIT B4)
 *
 * A lesson may not reach "done" — or pay its real-money $0.50 — unless the moves
 * that do the teaching actually ran questions. Guided and prove-it are the two that
 * matter: guided is where the skill is practised with help, prove-it is where she
 * shows it without. Warm-up and mixed can legitimately be thin.
 *
 * This is the alarm for the bug class that already shipped once: generators that
 * fail to resolve produce moves with zero questions, and without this check the
 * lesson sails through to "done" and pays out for nothing.
 *
 * @param {Array<{id: string, questions?: Array}>} moves
 * @returns {{playable: boolean, missing: string[]}}
 */
export const REQUIRED_MOVES = ['guided', 'prove'];
export function lessonReadiness(moves = []) {
  const missing = REQUIRED_MOVES.filter(id => {
    const move = moves.find(m => m.id === id);
    return !move || !(move.questions?.length > 0);
  });
  return { playable: missing.length === 0, missing };
}

/**
 * Did the run itself do the work? Guards the payout at the END of a lesson, where
 * `answered` counts questions actually answered per move.
 */
export function lessonEarnsPay(answered = {}) {
  return REQUIRED_MOVES.every(id => (answered[id] || 0) > 0);
}
