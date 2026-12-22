/* The pilot's hand-written record (pilot plan §5) — the refusals, mostly.

   What is worth testing here is not that six outcomes exist. It is that none of
   them is scored, that the two session counts are never reconciled, that a blank
   box never becomes a zero, and that nothing divides by a target. Those are the
   four places this instrument could quietly turn into the report card it was built
   to replace. */
import { describe, it, expect } from 'vitest';
import {
  IRL_OUTCOMES, IRL_BY_ID, INITIATION, INITIATION_IDS, EXIT_QUESTIONS, COURTESY_CHECKS,
  freshWeek, freshBaseline, normalizeWeek, selfStarted, sessionsBothWays, cohort,
  redemptionWindows,
} from '../src/pilot-log.js';

const week = (over = {}) => normalizeWeek({ week: 1, ...over });

describe('the sheet is the spec', () => {
  it('asks the five who-started-it buckets, in the sheet order', () => {
    /* A founder reads the sheet aloud and types into this form. A different order
       is a transcription error waiting to happen, every call. */
    expect(INITIATION_IDS).toEqual(
      ['kid_initiated', 'given_a_choice', 'routine', 'parent_directed', 'negotiated']);
  });

  it('offers the six IRL outcomes, in the sheet order', () => {
    expect(IRL_OUTCOMES.map(o => o.id)).toEqual(
      ['did_independently', 'needed_help', 'couldnt_yet', 'no_time', 'didnt_want_to', 'no_materials']);
  });

  it('keeps the exit questions and the courtesy-bias set verbatim', () => {
    expect(EXIT_QUESTIONS).toHaveLength(2);
    expect(EXIT_QUESTIONS[0]).toMatch(/^If Kampus disappeared tomorrow/);
    expect(COURTESY_CHECKS.length).toBeGreaterThanOrEqual(4);
    /* These families like the founder, which is exactly why their first answers
       cannot stand alone. Leading the question defeats the point of asking it. */
    for (const q of [...EXIT_QUESTIONS, ...COURTESY_CHECKS]) expect(q).toMatch(/\?$/);
  });

  it('carries every section of the baseline', () => {
    const b = freshBaseline();
    for (const k of ['daysPerWeek', 'asksBeforeStart', 'triedBefore', 'indispensableIf'])
      expect(b, `section A is missing ${k}`).toHaveProperty(k);
    for (const k of ['readsInstructions', 'storyHelps', 'soundSensitivity', 'attentionMinutes'])
      expect(b.needs, `section B is missing ${k}`).toHaveProperty(k);
    expect(b.placement).toHaveProperty('startUnit');
    expect(b).toHaveProperty('checkInSlot');
  });

  it('never asks for a diagnosis, only records one volunteered', () => {
    /* The sheet's own instruction. A field that invites the label would change the
       conversation it is supposed to be listening to. */
    expect(freshBaseline()).toHaveProperty('diagnosisContext');
    const src = JSON.stringify(freshBaseline());
    expect(src).not.toMatch(/diagnosis(Required|Ask)|askDiagnosis/);
  });
});

describe('no outcome is a failure', () => {
  it('scores nothing — there is no pass, fail, score or grade anywhere in the vocabulary', () => {
    const src = JSON.stringify([IRL_OUTCOMES, INITIATION]);
    expect(src).not.toMatch(/fail|pass\b|score|grade|points?\b|good|bad/i);
  });

  it('marks the three that say nothing about the kid', () => {
    /* No time is a calendar. No materials is a shopping list. Didn't want to is a
       kid exercising the autonomy the product is built on. Collapsing those into
       "incomplete" is the fastest route from research instrument to report card. */
    const circumstance = IRL_OUTCOMES.filter(o => o.kind === 'didnt_happen').map(o => o.id);
    expect(circumstance).toEqual(['no_time', 'didnt_want_to', 'no_materials']);
  });

  it("keeps couldn't YET in the tense that does the work", () => {
    expect(IRL_BY_ID.couldnt_yet.label).toMatch(/yet/i);
    expect(IRL_BY_ID.couldnt_yet.kind).toBe('not_yet');
  });

  it('has no bucket that lumps the six into done and not-done', () => {
    const kinds = new Set(IRL_OUTCOMES.map(o => o.kind));
    expect(kinds.size, 'three kinds, so a quiet month reads correctly').toBe(3);
  });
});

describe('the two session counts are never reconciled', () => {
  it('reports both and the gap, and passes no verdict on it', () => {
    const s = sessionsBothWays(week({ sessions: 3, appSessions: 6 }));
    expect(s).toEqual({ parent: 3, app: 6, gap: 3 });
    /* THE RULING. A parent who remembers three when the log shows six is describing
       three sessions so frictionless she never registered them — the independence
       outcome wearing a measurement disguise. A flag would train a founder to
       resolve the most interesting number on the page. */
    for (const k of ['flag', 'mismatch', 'discrepancy', 'error', 'warning', 'correct', 'truth'])
      expect(s, `${k} would make the gap a problem instead of a finding`).not.toHaveProperty(k);
  });

  it('has no gap to report when only one side is known', () => {
    expect(sessionsBothWays(week({ sessions: 3 })).gap).toBeNull();
    expect(sessionsBothWays(week({ appSessions: 6 })).gap).toBeNull();
  });

  it('is simply absent when neither side is known', () => {
    expect(sessionsBothWays(week())).toBeNull();
  });

  it('keeps both totals apart in the cohort too', () => {
    const c = cohort([{ family: 'A', weeks: [week({ sessions: 3, appSessions: 6 })] }]);
    expect(c.sessions).toEqual({ parent: 3, app: 6 });
    expect(c).not.toHaveProperty('sessionsReconciled');
  });
});

describe('a blank box is not a zero', () => {
  it('keeps unasked as null through normalisation', () => {
    const w = normalizeWeek({ week: 2 });
    expect(w.sessions).toBeNull();
    expect(w.parentMinutes).toBeNull();
    expect(w.irl).toBeNull();
    for (const id of INITIATION_IDS) expect(w.initiation[id]).toBeNull();
  });

  it('refuses junk rather than coercing it to a number', () => {
    const w = normalizeWeek({ week: 1, sessions: 'four', parentMinutes: -3, arguments: NaN });
    expect(w.sessions).toBeNull();
    expect(w.parentMinutes).toBeNull();
    expect(w.arguments).toBeNull();
  });

  it('counts only the buckets somebody actually answered', () => {
    /* Averaging an unasked question in with a real zero invents data, and four
       weeks of ten families has no slack for invented data. */
    const s = selfStarted(week({ initiation: { kid_initiated: 2, routine: 1 } }));
    expect(s).toEqual({ self: 2, total: 3, partial: true });
    expect(selfStarted(week())).toBeNull();
  });

  it('drops an unknown IRL outcome instead of inventing one', () => {
    expect(normalizeWeek({ week: 1, irl: 'crushed_it' }).irl).toBeNull();
  });
});

describe('nothing divides by a target', () => {
  it('reports self-started as a count, never a percentage', () => {
    const s = selfStarted(week({ initiation: Object.fromEntries(INITIATION_IDS.map(id => [id, 1])) }));
    expect(s).toEqual({ self: 2, total: 5, partial: false });
    /* With a denominator of five, "40%" reads as a finding and is noise. The
       founder can divide when there are enough weeks for it to mean anything. */
    for (const k of ['percent', 'pct', 'rate', 'ratio', 'target', 'goal'])
      expect(s, k).not.toHaveProperty(k);
  });

  it('ranks no family and averages nothing that could read as a grade', () => {
    const c = cohort([
      { family: 'A', weeks: [week({ sessions: 5, initiation: { kid_initiated: 4 } })] },
      { family: 'B', weeks: [week({ sessions: 1, initiation: { kid_initiated: 0 } })] },
    ]);
    for (const k of ['rank', 'best', 'worst', 'average', 'mean', 'score', 'leaderboard', 'percentile'])
      expect(c, `${k}: ten families over four weeks is a sample you read, not a board`)
        .not.toHaveProperty(k);
  });

  it('carries quotes up whole and attributed', () => {
    /* A quote paraphrased into a theme has thrown away the only thing that made it
       evidence. */
    const said = 'she asked if she could do two';
    const c = cohort([{ family: 'Rivera', weeks: [week({ saidAboutKampus: said })] }]);
    expect(c.quotes).toEqual([{ family: 'Rivera', week: 1, said }]);
  });
});

describe('redemption windows answer whether she comes back', () => {
  const ev = (day, type, payload) => ({ day, type, payload });
  const base = [
    ev('2027-01-04', 'lesson_start'), ev('2027-01-05', 'lesson_start'),
    ev('2027-01-06', 'redeemed', { label: 'Movie night' }),
  ];

  it('reads the days after the reward arrived', () => {
    const [w] = redemptionWindows([...base, ev('2027-01-08', 'lesson_start'), ev('2027-01-20', 'lesson_start')]);
    expect(w.what).toBe('Movie night');
    expect(w.cameBack).toBe(true);
    expect(w.daysAfter).toBe(1);
    expect(w.strip).toHaveLength(15);
    expect(w.strip.find(c => c.offset === 0).redemption).toBe(true);
  });

  it('does not count the redemption day itself as coming back', () => {
    /* She was there to collect it. That is not evidence of anything. */
    const [w] = redemptionWindows([...base, ev('2027-01-25', 'lesson_start')]);
    expect(w.cameBack).toBe(false);
    expect(w.daysAfter).toBe(0);
  });

  it('says a young window is young rather than calling it a no', () => {
    /* A redemption from yesterday has not had time to answer the question, and
       reading it as "did not come back" would be the instrument lying about its
       own age — the same class of mistake as a scan that reports a clean bank it
       never read. */
    const [w] = redemptionWindows([...base, ev('2027-01-07', 'lesson_start')]);
    expect(w.settled).toBe(false);
    const [settled] = redemptionWindows([...base, ev('2027-01-30', 'lesson_start')]);
    expect(settled.settled).toBe(true);
  });

  it('is empty when nothing has been redeemed', () => {
    expect(redemptionWindows([ev('2027-01-04', 'lesson_start')])).toEqual([]);
  });

  it('reports no rate — the question is a shape, not a number', () => {
    const [w] = redemptionWindows([...base, ev('2027-01-08', 'lesson_start'), ev('2027-01-30', 'lesson_start')]);
    for (const k of ['rate', 'percent', 'retention', 'score'])
      expect(w, k).not.toHaveProperty(k);
  });
});
