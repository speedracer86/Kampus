/* Focus Settings — the seven baseline-interview answers, made real.
 *
 * Pilot plan §7: the behavioural questions "hand-set each kid's Focus Settings".
 * pilot-log.js has collected those answers since sitting 3.5, each annotated with the
 * setting it decides — and until now NOTHING IN THE PRODUCT READ ONE OF THEM. The
 * interview asked seven questions and set zero things. Baseline interviews start
 * 29 December, so this is the sitting before the founder sits on those calls.
 *
 * Three rules shape the whole module:
 *
 * 1. ASKED BEHAVIOURALLY, HONOURED MECHANICALLY. The interview never asks for a
 *    label, so neither does this: every value here names what the product DOES, not
 *    what a kid is. `plan: 'always'` is a layout, not a diagnosis.
 *
 * 2. SOME OF THESE MOVE CONTROLS AND SOME DO NOT. §0: "controls never move for a
 *    family mid-stream." Turning celebrations down mid-lesson changes nothing she is
 *    reaching for; switching the plan to always-visible restructures her Home under
 *    her. So each setting DECLARES whether it may be read live, and the ones that
 *    cannot are snapshot at session start exactly as the feature flags are.
 *
 * 3. THE MORE RESTRICTIVE SIGNAL WINS. Reduced motion already disables all juice,
 *    sound included (§8.6). A family that asks for full celebrations does not get
 *    them on a machine that asked for stillness, and `celebrationLevel` is where that
 *    cannot be forgotten.
 */

/**
 * The registry. `from` is the interview field, `what` is what changes, `live` says
 * whether it may be read mid-session.
 *
 * A bare value list would make this a config file. The reasons are here because the
 * next person to add one has to answer the same questions: which answer sets it, what
 * it actually changes, and whether changing it can move something under a kid.
 */
export const FOCUS = {
  voice: {
    from: 'readsInstructions',
    asks: 'Reads instructions, or rushes past them?',
    values: ['automatic', 'on_request'],
    fallback: 'automatic',
    live: true,
    what: 'Whether Hope reads a step out loud without being asked.',
    /* HONOURED IN SITTING 11, at all six auto-reading surfaces: the teach panel, the
       re-teach takeover, the move host, the Snag, the quiz/test paper and the question
       surface. Placement and the assessment papers reach the reader THROUGH the
       question surface, so they hand the setting down rather than reading themselves.
       Threaded as a prop, not read from a module — packages/ui is prop-driven by
       contract, and a session-scoped global read by a shared hook is the kind of
       hidden coupling that makes a reading surface untestable on its own.

       The stand is NOT one of the six, and that is not an omission: its customer line
       has only ever read on a tap, so "on request" was already its behaviour. Sitting
       10's note counted the stand as the sixth and was wrong. */
    /* Live because it only changes what happens at the NEXT step, and because a kid
       who is overwhelmed right now should not have to finish the lesson to be heard
       less. Audio never gates in either direction, so neither setting blocks her. */
    why: 'A kid who rushes past text needs it read; one who reads it is talked over.',
  },
  plan: {
    from: 'thrownByChanges',
    asks: 'Do surprises or plan changes throw them?',
    values: ['always', 'standard'],
    fallback: 'standard',
    live: false,
    what: "Whether today's steps are spelled out on Home or wait one tap away in What's next.",
    why: 'For a kid thrown by surprises, the answer to "what happens next" cannot be one tap away.',
  },
  story: {
    from: 'storyHelps',
    asks: 'Does story help, or get in the way?',
    values: ['story', 'direct'],
    fallback: 'story',
    live: true,
    what: 'Whether an order arrives from Karla or as a plain ticket.',
    /* HONOURED IN SITTING 11. The owner authored both dresses and §1's recurring
       customer is finally mounted on the stand, so `direct` has something to change:
       the same order, the same quantity, the character dropped. */
    why: '§1: the character is optional. "Just tell me the numbers" is a real answer.',
  },
  celebrations: {
    from: 'celebrations',
    asks: 'Are celebrations fun or overwhelming?',
    values: ['full', 'subtle', 'off'],
    fallback: 'full',
    live: true,
    what: 'The burst, the register and the count-up on an earning moment.',
    why: 'The same confetti that delights one kid ends the session for another.',
  },
  audio: {
    from: 'soundSensitivity',
    asks: 'Sound sensitivity?',
    values: ['on', 'voice_only', 'silent'],
    fallback: 'on',
    live: true,
    what: 'Whether Hope speaks, and whether anything else makes a noise.',
    /* NOT the same key as `settings.sound`, deliberately. That boolean is the kid's
       own Quiet, pressed in the moment from the voice bar; this is the family's
       standing choice. Overloading one key with a boolean and a three-way is how
       `sound !== false` would quietly read `'silent'` as sound being on. */
    why: 'Sound sensitivity is a standing fact about a kid, not a per-session toggle.',
  },
  dayLength: {
    from: 'attentionMinutes',
    asks: 'Attention span for one sitting, honestly: ___ minutes',
    values: ['quick', 'regular', 'long'],
    fallback: 'regular',
    live: false,
    what: "The day length her Home starts on before she chooses one.",
    /* The owner's own sheet writes this one with a question mark — "quick day
       default?" — so it is a PROPOSAL and never an automatic consequence. It is also
       the clearest case for snapshotting: changing it mid-day would re-cut a lesson
       she is standing in the middle of. */
    why: 'A default, not a cap. She can still choose any length on the day.',
  },
};

export const FOCUS_IDS = Object.keys(FOCUS);

/**
 * The one interview answer that is NOT a setting, named here rather than omitted so
 * that all seven questions are visibly accounted for. The sheet says it plainly: a
 * note for pacing. The app never punishes a wrong answer, so there is nothing to
 * soften — what changes is how a human writes the intro, not what the code does.
 */
export const NOT_A_SETTING = {
  bigFeelingsWhenWrong: 'a pacing note for the founder; the app never punishes a wrong answer, so there is no behaviour to change',
};

/**
 * Resolve stored settings into a complete, frozen set of Focus Settings.
 *
 * Unknown keys are dropped and an unrecognised value falls back rather than passing
 * through: a stored `celebrations: 'quiet'` from a typo or an older build must not
 * reach a comparison that reads it as "not off" and fires the confetti.
 *
 * @param {object} [settings] a student's `settings` object
 * @returns {Readonly<Record<string, string>>}
 */
export function focusFor(settings) {
  const stored = (settings && typeof settings.focus === 'object' && settings.focus) || {};
  const out = {};
  for (const id of FOCUS_IDS) {
    const v = stored[id];
    out[id] = FOCUS[id].values.includes(v) ? v : FOCUS[id].fallback;
  }
  return Object.freeze(out);
}

/**
 * Write one Focus Setting, without mutating. An unknown id or value is refused
 * outright rather than stored and silently ignored later.
 *
 * @returns {object} the new settings object (the same one back, if nothing changed)
 */
export function setFocus(settings, id, value) {
  if (!FOCUS[id] || !FOCUS[id].values.includes(value)) return settings || {};
  const base = settings || {};
  return { ...base, focus: { ...(base.focus || {}), [id]: value } };
}

/**
 * Compose the live reading with the one taken at session start, per setting.
 *
 * This is the §0 rule in one place. `live: false` settings come from the snapshot, so
 * a grown-up changing them in the Settings tab lands at her next start rather than
 * rearranging the screen she is looking at.
 */
export function effectiveFocus(live, atStart) {
  const out = {};
  for (const id of FOCUS_IDS) out[id] = FOCUS[id].live ? live[id] : atStart[id];
  return Object.freeze(out);
}

/* ---- what the interview proposes ----------------------------------------- */

const bool = (v) => (v === true || v === false ? v : null);

/**
 * Turn section B of a baseline into PROPOSED Focus Settings.
 *
 * Proposed, never applied: the plan says "hand-set", and the founder confirms each
 * one in the Grown-ups panel. This function exists so the mapping lives in code that
 * can be tested rather than in a comment that can drift from what the panel does —
 * `pilot-log.js` carried it as annotations for three sittings and nothing honoured
 * them.
 *
 * An unanswered question proposes nothing. A silent fallback to the default would be
 * indistinguishable from an answer, which is the whole reason these are null to
 * begin with.
 *
 * @param {object} [needs] a baseline's `needs`
 * @param {number[]} [lengths] the lesson-length options, shortest first, used to turn
 *   an attention span in minutes into a day length rather than hardcoding thresholds
 * @returns {Record<string, string>} only the settings the answers actually decide
 */
export function fromBaseline(needs, lengths = [12, 17, 22]) {
  const n = needs || {};
  const out = {};

  /* "Reads instructions, or rushes past them?" — the kid who RUSHES PAST is the one
     who needs it read. The polarity is the whole answer, and it is the easy one to
     get backwards: reading it as "reads well, so read to her" would talk over the
     only kid who did not need it. */
  const reads = bool(n.readsInstructions);
  if (reads !== null) out.voice = reads ? 'on_request' : 'automatic';

  const thrown = bool(n.thrownByChanges);
  if (thrown !== null) out.plan = thrown ? 'always' : 'standard';

  const story = bool(n.storyHelps);
  if (story !== null) out.story = story ? 'story' : 'direct';

  /* These two are asked as the value itself, not as a yes/no. */
  if (FOCUS.celebrations.values.includes(n.celebrations)) out.celebrations = n.celebrations;
  if (FOCUS.audio.values.includes(n.soundSensitivity)) out.audio = n.soundSensitivity;

  /* Minutes, honestly, from a parent. Bucketed against the lesson lengths the
     product actually offers, so the thresholds cannot drift away from the options. */
  const mins = typeof n.attentionMinutes === 'number' && n.attentionMinutes > 0
    ? n.attentionMinutes : null;
  if (mins !== null) {
    const [quick, regular] = lengths;
    out.dayLength = mins < (quick + regular) / 2 ? 'quick'
      : mins < (regular + (lengths[2] ?? regular)) / 2 ? 'regular' : 'long';
  }
  return out;
}

/* ---- composing with the signals the kid and her machine already give ------ */

/**
 * What a celebration is allowed to be, right now.
 *
 * Reduced motion is not a vote, it is a veto: §8.6 disables ALL of it, sound
 * included, and a family's "full" does not overrule a machine that asked for
 * stillness.
 *
 * @returns {{burst: boolean, sound: boolean, countUp: boolean}}
 */
export function celebrationLevel(focus, { reduced = false } = {}) {
  const level = reduced ? 'off' : (focus?.celebrations || FOCUS.celebrations.fallback);
  return {
    // The burst is the loudest thing and the first to go.
    burst: level === 'full',
    /* TWO settings have to agree before anything makes a noise, and the conjunction
       lives here so no call site can hold one of them and forget the other: a full
       celebration is loud, and a `voice_only` or `silent` house is not. */
    sound: level === 'full' && audioAllows(focus, { reduced }).effects,
    /* The count-up survives `subtle` because it is not decoration — it is how much
       she earned, arriving as a number she can watch. At `off` the figure is simply
       there, which is what reduced motion already does to it. */
    countUp: level !== 'off',
  };
}

/**
 * What may make a noise, right now.
 *
 * `quiet` is the kid's own in-the-moment Quiet from the voice bar. It silences the
 * VOICE and nothing else, because that is the button she pressed; `audio: 'silent'`
 * is the family's standing choice and silences everything.
 *
 * Neither gates anything: audio never gates in either direction, so this says what
 * may be heard, never what may be done.
 *
 * @returns {{voice: boolean, effects: boolean}}
 */
export function audioAllows(focus, { quiet = false, reduced = false } = {}) {
  const level = focus?.audio || FOCUS.audio.fallback;
  return {
    voice: level !== 'silent' && !quiet,
    effects: level === 'on' && !reduced,
  };
}

/** Whether Hope reads a step without being asked. */
export const readsUnprompted = (focus, opts = {}) =>
  (focus?.voice || FOCUS.voice.fallback) === 'automatic' && audioAllows(focus, opts).voice;
