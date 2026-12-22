/* Her company's identity (pilot plan §1) — the laws, not the data.

   What is worth testing here is not that six logos exist. It is that the goal cannot
   become a number, that nothing is required before she starts, and that saying no
   sticks. Those are the three places this feature could quietly turn into the thing
   it was built to replace. */
import { describe, it, expect } from 'vitest';
import {
  LOGOS, PALETTES, GOAL_OBJECTS, nameSuggestions, freshIdentity, logoById, paletteById,
  goalSentence, standGoalProgress, shouldOfferSetup, setIdentity, addTowardGoal,
  waitingOrder, dismissOrder, DISMISS_REPLY,
} from '../src/identity.js';
import { goalProgress } from '../src/earnings.js';

const biz = (over = {}) => ({ name: "Talia's Lemonade", identity: freshIdentity(), ...over });

describe('curated, with no editor', () => {
  it('offers between four and six of everything', () => {
    /* The plan's number, and the restraint is the feature: an editor turns two
       minutes of ownership into an open-ended design task. */
    expect(LOGOS.length).toBeGreaterThanOrEqual(4);
    expect(LOGOS.length).toBeLessThanOrEqual(6);
    expect(PALETTES.length).toBe(6);
    expect(GOAL_OBJECTS.length).toBeGreaterThanOrEqual(4);
  });

  it('resolves an unknown id instead of rendering nothing', () => {
    /* A saved palette from a future build must not blank her stand. */
    expect(logoById('does-not-exist').id).toBe(LOGOS[0].id);
    expect(paletteById(undefined).id).toBe(PALETTES[0].id);
  });

  it('suggests names with or without a first name', () => {
    const t = { label: 'Lemonade Stand', unitPlural: 'cups' };
    expect(nameSuggestions('Talia', t)[0]).toBe("Talia's Lemonade Stand");
    expect(nameSuggestions('', t)[0]).toBe('My Lemonade Stand');
    for (const n of nameSuggestions('  ', t)) expect(n).not.toMatch(/\s\s|'s\s*$/);
  });
});

describe('the goal is a sentence and can never be a number', () => {
  it('reads as one sentence with her own name in it', () => {
    const b = setIdentity(biz(), { goal: { what: 'a smoothie machine' } });
    expect(goalSentence(b).text)
      .toBe("I'm building Talia's Lemonade so I can add a smoothie machine to my stand.");
  });

  it('is nothing at all until she sets one', () => {
    /* Rather than a half-sentence with an empty slot showing. */
    expect(goalSentence(biz())).toBeNull();
    expect(standGoalProgress(biz())).toBeNull();
  });

  it('suggests objects, never amounts', () => {
    /* An object is something to build toward; a number is a score to fall short of.
       This is the law that would rot first if someone added "$50" to the list. */
    for (const g of GOAL_OBJECTS) {
      expect(g, `${g} names a number`).not.toMatch(/\d/);
      expect(g, `${g} names money`).not.toMatch(/\$|dollar|cent/i);
    }
  });

  it('reports only what she has done, never what is left', () => {
    let b = setIdentity(biz(), { goal: { what: 'an umbrella' } });
    expect(standGoalProgress(b).text).toBe('Everything you earn from here goes toward an umbrella.');
    b = addTowardGoal(b, 250);
    expect(standGoalProgress(b).text).toBe('You have put $2.50 toward an umbrella.');
    /* No percentage, no remainder, no deadline — there is no target for any of them
       to be measured against, and that is deliberate. */
    for (const key of ['percent', 'remaining', 'target', 'due', 'projected'])
      expect(standGoalProgress(b), key).not.toHaveProperty(key);
    expect(standGoalProgress(b).text).not.toMatch(/%|left|to go|remaining|by /);
  });

  it('ignores a negative or absent award rather than going backwards', () => {
    const b = setIdentity(biz(), { goal: { what: 'a bigger sign' } });
    expect(standGoalProgress(addTowardGoal(b, -500)).cents).toBe(0);
    expect(standGoalProgress(addTowardGoal(b, 0)).cents).toBe(0);
  });

  it('does not collect toward a goal she has not set', () => {
    expect(addTowardGoal(biz(), 500).identity.earnedTowardGoal).toBe(0);
  });

  it('did not steal the parent-side goalProgress export', () => {
    /* Both live in the engine and `export *` drops a name two modules share — which
       would have broken every existing consumer with "not a function", a long way
       from the cause. */
    expect(typeof goalProgress).toBe('function');
    expect(goalProgress).not.toBe(standGoalProgress);
  });
});

describe('nothing is required, and saying no sticks', () => {
  it('is complete and valid before she has chosen anything', () => {
    const b = biz();
    expect(logoById(b.identity.logo).id).toBeTruthy();
    expect(paletteById(b.identity.palette).id).toBeTruthy();
    expect(b.identity.goal).toBeNull();
  });

  it('stops offering once she has finished', () => {
    const b = biz();
    expect(shouldOfferSetup(b)).toBe(true);
    expect(shouldOfferSetup(setIdentity(b, { logo: 'sun' }))).toBe(false);
  });

  it('stops offering once she has SKIPPED — a no that does not stick is not a no', () => {
    /* The cap that matters most. A kid asked again after declining has learnt that
       her answer did not count, which is a worse lesson than any logo is worth. */
    expect(shouldOfferSetup(setIdentity(biz(), { goal: null }))).toBe(false);
  });

  it('keeps her name when the patch carries none', () => {
    expect(setIdentity(biz(), { logo: 'star' }).name).toBe("Talia's Lemonade");
    expect(setIdentity(biz(), { name: 'The Corner Stand' }).name).toBe('The Corner Stand');
  });
});

describe('the waiting order', () => {
  const withOrder = (over = {}) => biz({ order: { line: 'Two lemonades, please.', skill: 'multFact', ...over } });

  it('is available and never pending', () => {
    /* Not a synonym swap: pending says somebody is held up by her, available says
       the work is there when she wants it. The narrative lint holds the word. */
    expect(waitingOrder(withOrder()).status).toBe('available');
    expect(JSON.stringify(waitingOrder(withOrder()))).not.toMatch(/pending/i);
  });

  it('goes away in one tap and does not come back', () => {
    const b = dismissOrder(withOrder());
    expect(waitingOrder(b)).toBeNull();
    expect(waitingOrder(dismissOrder(b))).toBeNull();
  });

  it('answers a dismissal cheerfully, with no reason asked', () => {
    expect(DISMISS_REPLY).toBe("No problem. I'll be around.");
    expect(DISMISS_REPLY).not.toMatch(/sure|why|sorry|miss|next time|instead/i);
  });

  it('keeps the maths when the character is switched off', () => {
    const o = waitingOrder(withOrder({ plain: '2 lemonades' }));
    expect(o.plain).toBe('2 lemonades');
    expect(o.skill).toBe('multFact');
  });

  it('is simply absent when there is no order, rather than an empty one', () => {
    expect(waitingOrder(biz())).toBeNull();
    expect(waitingOrder(null)).toBeNull();
  });
});
