/* Focus Settings — the interview's seven answers, and what they are allowed to do.
 *
 * The expensive mistake here is not a wrong default. It is a POLARITY: "reads
 * instructions" means the kid who needs Hope least, and reading it the other way
 * would talk over the one kid who was fine and leave silent the one who rushes past
 * text. Nothing on screen would look wrong. So the mapping is tested answer by
 * answer, in the interview's own words.
 */
import { describe, it, expect } from 'vitest';
import { FOCUS, FOCUS_IDS, NOT_A_SETTING, focusFor, setFocus, effectiveFocus,
  fromBaseline, celebrationLevel, audioAllows, readsUnprompted } from '../src/focus.js';
import { freshBaseline } from '../src/pilot-log.js';

describe('the registry accounts for the whole interview', () => {
  it('names the interview field each setting comes from, and it exists', () => {
    const needs = freshBaseline().needs;
    for (const id of FOCUS_IDS)
      expect(needs, `${id} claims to come from needs.${FOCUS[id].from}`)
        .toHaveProperty(FOCUS[id].from);
  });

  it('leaves no section-B question unaccounted for', () => {
    /* Seven questions. Six become settings and one is explicitly not one — the sheet
       says so. Omitting the seventh would look identical to forgetting it. */
    const asked = Object.keys(freshBaseline().needs);
    const claimed = [...FOCUS_IDS.map(id => FOCUS[id].from), ...Object.keys(NOT_A_SETTING)];
    expect([...asked].sort(), 'every question is either a setting or declared not to be')
      .toEqual([...claimed].sort());
  });

  it('says what each one changes and why, not just its values', () => {
    for (const id of FOCUS_IDS) {
      expect(FOCUS[id].values.length, `${id} needs at least two values`).toBeGreaterThan(1);
      expect(FOCUS[id].values, `${id}'s fallback must be one of its values`)
        .toContain(FOCUS[id].fallback);
      expect(FOCUS[id].what.length, `${id} needs to say what it changes`).toBeGreaterThan(20);
      expect(FOCUS[id].why.length, `${id} needs to say why it exists`).toBeGreaterThan(20);
      expect(typeof FOCUS[id].live, `${id} must declare whether it may be read live`)
        .toBe('boolean');
    }
  });

  it('declares nothing live that would move a control under her', () => {
    /* §0's rule with the most teeth. The plan's layout and the day's cut are the two
       that restructure a screen or re-cut a lesson she is standing in, so both are
       snapshot; the rest only change what happens next. */
    expect(FOCUS.plan.live, 'the plan layout must not change mid-session').toBe(false);
    expect(FOCUS.dayLength.live, 'the day length must not re-cut mid-day').toBe(false);
  });
});

describe('stored settings resolve to something safe', () => {
  it('fills every setting for a family that has set none', () => {
    const f = focusFor(undefined);
    expect(Object.keys(f).sort()).toEqual([...FOCUS_IDS].sort());
    for (const id of FOCUS_IDS) expect(f[id]).toBe(FOCUS[id].fallback);
  });

  it('refuses a value it does not recognise instead of passing it through', () => {
    /* A stored `celebrations: 'quiet'` — a typo, or a value an older build wrote —
       must not reach a `!== 'off'` comparison and fire the confetti. */
    const f = focusFor({ focus: { celebrations: 'quiet', audio: 'silent' } });
    expect(f.celebrations).toBe('full');
    expect(f.audio).toBe('silent');
  });

  it('drops a key that is not a setting', () => {
    const f = focusFor({ focus: { celebrations: 'off', diagnosis: 'adhd' } });
    expect(f).not.toHaveProperty('diagnosis');
    expect(f.celebrations).toBe('off');
  });

  it('is frozen, so nothing downstream can edit a kid’s settings in passing', () => {
    const f = focusFor({ focus: { audio: 'silent' } });
    expect(() => { f.audio = 'on'; }).toThrow();
  });

  it('writes without mutating, and refuses a value that is not offered', () => {
    const before = { sound: false, focus: { audio: 'voice_only' } };
    const after = setFocus(before, 'celebrations', 'subtle');
    expect(before.focus.celebrations).toBeUndefined();
    expect(after.focus).toEqual({ audio: 'voice_only', celebrations: 'subtle' });
    expect(after.sound, 'the rest of settings survives').toBe(false);
    expect(setFocus(before, 'celebrations', 'loud')).toBe(before);
    expect(setFocus(before, 'diagnosis', 'adhd')).toBe(before);
  });

  it('takes the moving ones from the start of the session and the rest from now', () => {
    const atStart = focusFor({ focus: { plan: 'standard', celebrations: 'full' } });
    const live = focusFor({ focus: { plan: 'always', celebrations: 'off' } });
    const eff = effectiveFocus(live, atStart);
    expect(eff.celebrations, 'turning celebrations down takes effect at once').toBe('off');
    expect(eff.plan, 'the plan layout waits for her next start').toBe('standard');
  });
});

describe('what the interview proposes', () => {
  it('proposes nothing for a question nobody answered', () => {
    expect(fromBaseline(freshBaseline().needs)).toEqual({});
    expect(fromBaseline(undefined)).toEqual({});
  });

  it('reads the instructions question the right way round', () => {
    /* THE POLARITY. "Reads instructions, or rushes past them?" — the kid who rushes
       past is the one who needs it read aloud. Backwards, this silences the kid who
       needed Hope and talks over the one who did not, and every screen looks fine. */
    expect(fromBaseline({ readsInstructions: false }).voice).toBe('automatic');
    expect(fromBaseline({ readsInstructions: true }).voice).toBe('on_request');
  });

  it('maps the rest as the sheet words them', () => {
    expect(fromBaseline({ thrownByChanges: true }).plan).toBe('always');
    expect(fromBaseline({ thrownByChanges: false }).plan).toBe('standard');
    expect(fromBaseline({ storyHelps: true }).story).toBe('story');
    expect(fromBaseline({ storyHelps: false }).story).toBe('direct');
    expect(fromBaseline({ celebrations: 'off' }).celebrations).toBe('off');
    expect(fromBaseline({ soundSensitivity: 'voice_only' }).audio).toBe('voice_only');
  });

  it('buckets an attention span against the lengths the product offers', () => {
    expect(fromBaseline({ attentionMinutes: 8 }).dayLength).toBe('quick');
    expect(fromBaseline({ attentionMinutes: 17 }).dayLength).toBe('regular');
    expect(fromBaseline({ attentionMinutes: 40 }).dayLength).toBe('long');
    /* Thresholds come from the options, not from numbers typed here, so a change to
       the lesson lengths cannot leave the bucketing behind. */
    expect(fromBaseline({ attentionMinutes: 17 }, [20, 30, 40]).dayLength).toBe('quick');
    expect(fromBaseline({ attentionMinutes: 0 }).dayLength).toBeUndefined();
  });

  it('proposes, and never decides', () => {
    /* The plan says hand-set. A proposal that applied itself would make the founder's
       confirmation a formality and a mis-heard answer permanent. */
    const proposed = fromBaseline({ celebrations: 'off' });
    expect(focusFor({}).celebrations, 'nothing is applied by proposing it').toBe('full');
    expect(proposed).toEqual({ celebrations: 'off' });
  });
});

describe('the more restrictive signal wins', () => {
  it('lets a full celebration be full', () => {
    expect(celebrationLevel({ celebrations: 'full', audio: 'on' }))
      .toEqual({ burst: true, sound: true, countUp: true });
  });

  it('keeps a full celebration silent in a voice-only house', () => {
    /* Two settings have to agree before anything makes a noise. A family that said
       "celebrations: full" and "sound: voice only" asked for the burst and not the
       bang, and a call site holding only one of the two would give them both. */
    expect(celebrationLevel({ celebrations: 'full', audio: 'voice_only' }))
      .toEqual({ burst: true, sound: false, countUp: true });
    expect(celebrationLevel({ celebrations: 'full', audio: 'silent' }))
      .toEqual({ burst: true, sound: false, countUp: true });
  });

  it('keeps the money visible when the celebration is turned down', () => {
    /* The count-up is not decoration — it is how much she earned. `subtle` drops the
       burst and the noise and keeps the number. */
    expect(celebrationLevel({ celebrations: 'subtle', audio: 'on' }))
      .toEqual({ burst: false, sound: false, countUp: true });
  });

  it('stops everything at off', () => {
    expect(celebrationLevel({ celebrations: 'off' }))
      .toEqual({ burst: false, sound: false, countUp: false });
  });

  it('lets reduced motion veto a family that asked for everything', () => {
    /* §8.6 disables ALL of it, sound included. A family preference does not overrule
       a machine that asked for stillness. */
    expect(celebrationLevel({ celebrations: 'full', audio: 'on' }, { reduced: true }))
      .toEqual({ burst: false, sound: false, countUp: false });
  });

  it('silences the voice for Quiet and everything for silent', () => {
    expect(audioAllows({ audio: 'on' })).toEqual({ voice: true, effects: true });
    /* Quiet is the button she pressed on the voice bar: it stops the VOICE, which is
       what it says it does, and leaves the register alone. */
    expect(audioAllows({ audio: 'on' }, { quiet: true })).toEqual({ voice: false, effects: true });
    expect(audioAllows({ audio: 'voice_only' })).toEqual({ voice: true, effects: false });
    expect(audioAllows({ audio: 'silent' })).toEqual({ voice: false, effects: false });
  });

  it('never lets a sound setting gate anything', () => {
    /* The standing law: audio never gates in either direction. These two functions
       answer "may it be heard", and there is no third key here that could answer
       "may she continue" — if one ever appears, this is where it gets caught. */
    for (const level of FOCUS.audio.values)
      expect(Object.keys(audioAllows({ audio: level })).sort()).toEqual(['effects', 'voice']);
    for (const level of FOCUS.celebrations.values)
      expect(Object.keys(celebrationLevel({ celebrations: level })).sort())
        .toEqual(['burst', 'countUp', 'sound']);
  });

  it('does not read to a kid who cannot hear it', () => {
    /* Automatic reading plus a silent setting is a contradiction that would otherwise
       leave the lesson waiting on narration nobody can hear. */
    expect(readsUnprompted({ voice: 'automatic', audio: 'on' })).toBe(true);
    expect(readsUnprompted({ voice: 'on_request', audio: 'on' })).toBe(false);
    expect(readsUnprompted({ voice: 'automatic', audio: 'silent' })).toBe(false);
    expect(readsUnprompted({ voice: 'automatic', audio: 'on' }, { quiet: true })).toBe(false);
  });
});
