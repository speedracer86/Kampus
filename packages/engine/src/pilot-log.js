/* The pilot's hand-written record (pilot plan §5, owner's baseline sheet).

   Everything in here is a number the app CANNOT see. The app knows she opened a
   lesson; it has no idea whether she brought it up herself or was asked four times
   first, and that single distinction is the pilot's whole thesis. So it gets
   written down on a five-minute call, once a week, per family.

   THE SHEET IS THE SPEC. The owner wrote it before this module existed and the
   weekly table here mirrors it column for column, deliberately and verbatim — if a
   founder is reading the sheet aloud on a call, the form in front of them must be
   the same shape or they will transcribe into the wrong box.

   What this module refuses to do is as load-bearing as what it does:

   - NO RECONCILIATION between the app's session count and the parent's. Both are
     kept, side by side, and nothing flags a gap. The owner's ruling, and the
     reasoning is the best thing in this whole file: if a parent remembers three
     sessions and the log shows six, that is not an error to smooth over — it is
     three sessions so frictionless the parent never registered them. The gap IS
     the finding. A "discrepancy" badge would train a founder to resolve the most
     interesting number on the page.

   - NO OUTCOME IS A FAILURE. Six ways an IRL challenge can land, and not one of
     them is scored. "No materials" is a shopping problem. "Didn't want to" is a
     kid exercising the autonomy this product is built on. "Couldn't yet" is a
     teaching signal with a time-stamp on it. Collapsing those into "incomplete"
     would be the fastest way to turn a research instrument into a report card.

   - NO TARGETS. Nothing here divides by a goal, projects a trend or reports a
     percentage of anything. Four weeks of a ten-family pilot is a sample you read,
     not a dashboard you drive. */

/** The six ways an IRL challenge lands. Order is the sheet's order. */
export const IRL_OUTCOMES = [
  { id: 'did_independently', label: 'Did it independently', kind: 'did' },
  { id: 'needed_help', label: 'Needed help', kind: 'did' },
  /* "Couldn't YET" — the word carries the whole product. A kid who cannot do it
     this week is told nothing about herself; she is told about this week. */
  { id: 'couldnt_yet', label: "Couldn't yet", kind: 'not_yet' },
  /* The three below say nothing about the kid at all. They are the week's
     circumstances, or her own choice, and are tracked so that a quiet month can be
     read correctly instead of as a slump. */
  { id: 'no_time', label: 'No time', kind: 'didnt_happen' },
  { id: 'didnt_want_to', label: "Didn't want to", kind: 'didnt_happen' },
  { id: 'no_materials', label: 'No materials', kind: 'didnt_happen' },
];

export const IRL_BY_ID = Object.fromEntries(IRL_OUTCOMES.map(o => [o.id, o]));

/**
 * Who brought it up — the sheet's five buckets, asked verbatim:
 * "Of the days Kampus happened this week — who brought it up?"
 *
 * This is the measurement the whole pilot exists to take. It is ordered from most
 * to least self-started, and `self` marks the ones that count as her own doing, so
 * a reader does not have to remember which end of the list is which.
 */
export const INITIATION = [
  { id: 'kid_initiated', label: 'Kid-initiated', self: true },
  { id: 'given_a_choice', label: 'Given a choice', self: true },
  { id: 'routine', label: 'Routine', self: false },
  { id: 'parent_directed', label: 'Parent-directed', self: false },
  { id: 'negotiated', label: 'Negotiated', self: false },
];

export const INITIATION_IDS = INITIATION.map(b => b.id);

/** A blank week, with every box the sheet has and nothing it does not. */
export function freshWeek(week = 1) {
  return {
    week,
    /* TWO session counts, kept apart on purpose. `sessions` is what the parent
       remembers; `appSessions` is what lesson_start recorded. See the header. */
    sessions: null,
    appSessions: null,
    initiation: Object.fromEntries(INITIATION_IDS.map(id => [id, null])),
    parentMinutes: null,      // compare to baseline Q3, never to a target
    arguments: null,          // compare to baseline Q4
    irl: null,                // one of IRL_OUTCOMES, or null for not asked
    saidAboutKampus: '',      // verbatim — the word-of-mouth signal
    stuckMoment: '',          // verbatim — "what screen?"
  };
}

/** The baseline, section by section, as the owner's sheet lays it out. */
export function freshBaseline() {
  return {
    family: '', kid: '', ageClaimedGrade: '', device: '',
    /* Volunteered only. The sheet is explicit: never ask for labels. */
    diagnosisContext: '',
    /* A. The current maths reality — the seven. Q5 is the churn question and the
       one worth the most on the call, so it is free text, not a dropdown. */
    daysPerWeek: null, asksBeforeStart: null, parentMinutes: null, frustrationFrequency: '',
    triedBefore: '', lastChoseUnprompted: '', indispensableIf: '',
    /* B. What this kid needs — asked behaviourally, never by label. These set her
       Focus Settings, so each one names the setting it decides. */
    needs: {
      readsInstructions: null,      // → voice: automatic | on request
      thrownByChanges: null,        // → plan always visible | standard
      storyHelps: null,             // → story | direct
      celebrations: null,           // → full | subtle | off
      soundSensitivity: null,       // → sound on | voice only | silent
      bigFeelingsWhenWrong: '',     // pacing note, not a setting
      attentionMinutes: null,       // → quick day default?
    },
    /* C. Placement — readiness, not a grade label. "When in doubt, start lower." */
    placement: { gradeLevelFact: '', oneBelow: '', oneAbove: '', startGrade: null, startUnit: null },
    /* D. Logistics. */
    rewardsOk: null, whatMotivates: '', whoReadsEmail: '', checkInSlot: '',
  };
}

/** The week-4 exit, asked exactly and not led. */
export const EXIT_QUESTIONS = [
  'If Kampus disappeared tomorrow, what would you go back to — and what would you miss most?',
  'Have you mentioned Kampus to anyone else? What did you tell them?',
];

/* The courtesy-bias set. These families like the founder, which is precisely why
   their first answers cannot be trusted on their own. */
export const COURTESY_CHECKS = [
  'Which day did they least want to open it?',
  'Did you use any other math resource this week — why?',
  'What did you have to explain that the app should have?',
  'What would make you stop using it next month?',
];

const num = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);

/**
 * One family's week, cleaned up for storage. Unknown stays unknown: a blank box is
 * `null`, never 0, because "the founder did not ask" and "it happened zero times"
 * are different facts and averaging them together would invent data.
 */
export function normalizeWeek(entry = {}) {
  const w = freshWeek(entry.week || 1);
  w.sessions = num(entry.sessions);
  w.appSessions = num(entry.appSessions);
  for (const id of INITIATION_IDS) w.initiation[id] = num(entry.initiation?.[id]);
  w.parentMinutes = num(entry.parentMinutes);
  w.arguments = num(entry.arguments);
  w.irl = IRL_BY_ID[entry.irl] ? entry.irl : null;
  w.saidAboutKampus = String(entry.saidAboutKampus || '').trim();
  w.stuckMoment = String(entry.stuckMoment || '').trim();
  return w;
}

/**
 * How many of this week's sessions she started herself.
 *
 * Returns counts and NOT a percentage, even though a percentage is what everyone
 * will want. With a denominator of three, "67%" reads as a finding and is noise;
 * "2 of 3" reads as what it is. The founder can do the division when there are
 * enough weeks for it to mean anything.
 */
export function selfStarted(week = {}) {
  const init = week.initiation || {};
  const known = INITIATION_IDS.filter(id => typeof init[id] === 'number');
  if (!known.length) return null;
  const total = known.reduce((n, id) => n + init[id], 0);
  const self = INITIATION.filter(b => b.self && typeof init[b.id] === 'number')
    .reduce((n, b) => n + init[b.id], 0);
  return { self, total, partial: known.length < INITIATION_IDS.length };
}

/**
 * The two session counts, side by side, with no verdict attached.
 *
 * `gap` is reported because it is the interesting number, and `flag` is absent
 * because it is not a problem. A founder reading "parent 3 · app 6" should wonder
 * what happened; a founder reading "⚠ MISMATCH" will try to fix the data.
 */
export function sessionsBothWays(week = {}) {
  const { sessions, appSessions } = week;
  if (sessions === null && appSessions === null) return null;
  return {
    parent: sessions,
    app: appSessions,
    gap: sessions !== null && appSessions !== null ? appSessions - sessions : null,
  };
}

/**
 * The cohort view: every family's weeks, read across rather than down.
 *
 * Deliberately thin. It counts and it lists; it does not rank families, score
 * them, or compute an average of anything that could be read as a grade. Ten
 * families over four weeks is a sample you read line by line.
 */
export function cohort(families = []) {
  const weeks = families.flatMap(f => (f.weeks || []).map(w => ({ family: f.family || f.id, ...w })));
  const irl = Object.fromEntries(IRL_OUTCOMES.map(o => [o.id, 0]));
  let irlAsked = 0;
  for (const w of weeks) if (w.irl) { irl[w.irl]++; irlAsked++; }

  const initiation = Object.fromEntries(INITIATION_IDS.map(id => [id, 0]));
  let initiationKnown = 0;
  for (const w of weeks) for (const id of INITIATION_IDS)
    if (typeof w.initiation?.[id] === 'number') { initiation[id] += w.initiation[id]; initiationKnown++; }

  /* Verbatim quotes, carried up whole and attributed. The owner's sheet calls this
     the word-of-mouth signal, and a quote paraphrased into a theme has thrown away
     the only thing that made it evidence. */
  const quotes = weeks.filter(w => w.saidAboutKampus)
    .map(w => ({ family: w.family, week: w.week, said: w.saidAboutKampus }));
  const stuck = weeks.filter(w => w.stuckMoment)
    .map(w => ({ family: w.family, week: w.week, where: w.stuckMoment }));

  return {
    families: families.length,
    weeksLogged: weeks.length,
    irl, irlAsked,
    initiation, initiationKnown,
    /* Both totals, never merged. */
    sessions: {
      parent: weeks.reduce((n, w) => n + (w.sessions || 0), 0),
      app: weeks.reduce((n, w) => n + (w.appSessions || 0), 0),
    },
    quotes, stuck,
  };
}

/* ---- redemption windows (pilot plan §5) ----------------------------------------

   The question the heatmap exists to answer, and it is not "how many rewards did
   she redeem". It is: DOES SHE COME BACK AFTER GETTING THE THING?

   A kid who stops the day the reward arrives was working for the reward. A kid who
   carries on was working, and the reward was a nice thing that happened. Those two
   look identical in every other number this product collects — same lessons, same
   Kredits, same approvals — and they are the difference between a product and a
   bribe. Nothing recorded it until `redeemed` landed in sitting 1.

   Read as DAYS, not as a rate. Seven cells before and seven after, each one simply
   whether she turned up, because with one redemption a percentage is a fiction and
   with a strip of fourteen squares a founder can see the shape at a glance. */

const DAY_MS = 86400000;
const dayStr = (ms) => new Date(ms).toISOString().slice(0, 10);

/**
 * @param {Array} events canonical events, each with a `day` (YYYY-MM-DD) and `type`
 * @param {object} [opts]
 * @param {number} [opts.window=7] days either side
 * @returns {Array} one entry per redemption, oldest first
 */
export function redemptionWindows(events = [], { window = 7 } = {}) {
  const active = new Set(events.filter(e => e.day).map(e => e.day));
  const days = [...active].sort();
  return events
    .filter(e => e.type === 'redeemed' && e.day)
    .sort((a, b) => a.day.localeCompare(b.day))
    .map(e => {
      const at = Date.parse(`${e.day}T12:00:00Z`);
      const strip = [];
      for (let d = -window; d <= window; d++) {
        const day = dayStr(at + d * DAY_MS);
        strip.push({ day, offset: d, active: active.has(day), redemption: d === 0 });
      }
      /* "Came back" means a day of activity AFTER the redemption day itself.
         Deliberately not a count or a rate: with one redemption, "14%" is noise and
         "she came back" is the finding. */
      const after = strip.filter(c => c.offset > 0 && c.active);
      const before = strip.filter(c => c.offset < 0 && c.active);
      return {
        day: e.day,
        what: e.payload?.label || e.payload?.reason || null,
        strip,
        cameBack: after.length > 0,
        daysAfter: after.length,
        daysBefore: before.length,
        /* Whether the window has run out yet. A redemption from yesterday has not
           had time to answer the question, and reading it as "did not come back"
           would be the instrument lying about its own youth. */
        settled: days.length ? days[days.length - 1] > dayStr(at + window * DAY_MS) : false,
      };
    });
}
