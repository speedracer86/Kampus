/* Karla's standing order (pilot plan §1) — built in sitting 5, mounted in sitting 11.
 *
 * The laws here are about PRESSURE, not arithmetic. An order that changed under her,
 * came back after she waved it off, or asked for more than a walk-in would each turn
 * a standing offer into a standing debt, and none of them would look like a bug.
 */
import { describe, it, expect } from 'vitest';
import { ORDER_LINES, standingOrder, waitingOrder, dismissOrder, takeOrder,
  settleOrder, DISMISS_REPLY } from '../src/identity.js';
import { PRESSURE } from '../src/narrative-laws.js';
import { BUSINESS_TYPES } from '../src/business-types.js';

const biz = () => ({ name: 'Lemon Co', typeId: 'lemonade' });
const DAY = '2026-12-26';

describe('the owner\'s copy', () => {
  it('says the same facts in both dresses', () => {
    /* The `story` Focus Setting drops the character, never the arithmetic: a kid who
       said "just tell me the numbers" still has to be told the same numbers. */
    for (const dress of ['story', 'plain']) {
      expect(ORDER_LINES[dress]).toContain('{qty}');
      expect(ORDER_LINES[dress]).toContain('{product}');
    }
    const o = standingOrder(biz(), { day: DAY, draw: 0.5 });
    expect(o.line).toContain(String(o.qty));
    expect(o.plain).toContain(String(o.qty));
    expect(o.line).toContain(o.product);
    expect(o.plain).toContain(o.product);
  });

  it('carries no pressure, in either dress or any quantity', () => {
    /* Run here as well as in the lint, because these are ASSEMBLED strings and the
       lint's own docs name runtime assembly as its known hole. */
    const strings = [ORDER_LINES.story, ORDER_LINES.plain, DISMISS_REPLY];
    for (const draw of [0.01, 0.2, 0.9]) {
      const o = standingOrder(biz(), { day: DAY, draw });
      strings.push(o.line, o.plain);
    }
    const hits = [];
    for (const str of strings)
      for (const [re, why] of PRESSURE) if (re.test(str)) hits.push(`"${str}" — ${why}`);
    expect(hits).toEqual([]);
  });

  it('keeps the dismissal cheerful and unchanged', () => {
    expect(DISMISS_REPLY).toBe("No problem. I'll be around.");
  });

  it('never says "1 cups"', () => {
    /* The seam that makes a kid stop believing the voice. */
    expect(standingOrder(biz(), { day: DAY, draw: 0.9 })).toMatchObject({ qty: 1, product: 'cup' });
    expect(standingOrder(biz(), { day: DAY, draw: 0.2 })).toMatchObject({ qty: 2, product: 'cups' });
    expect(standingOrder(biz(), { day: DAY, draw: 0.01 })).toMatchObject({ qty: 3, product: 'cups' });
  });

  it('uses the business\'s own noun, not lemonade\'s', () => {
    const t = BUSINESS_TYPES.cookie;
    const o = standingOrder({ name: 'Crumb', typeId: 'cookie' },
      { day: DAY, unit: t.unit, unitPlural: t.unitPlural, draw: 0.2 });
    expect(o.product).toBe('cookies');
    expect(o.line).toContain('2 cookies');
  });
});

describe('the order stands all day and never pushes', () => {
  it('is the same order every time it is asked for', () => {
    /* Derived, not stored — so a `Math.random()` here would give her a different
       order on every render, and persisting one would mean writing state when a
       screen merely opens. The day is the seed. */
    const a = waitingOrder(biz(), { day: DAY });
    const b = waitingOrder(biz(), { day: DAY });
    expect(a).toEqual(b);
    expect(a.status).toBe('available');     // never 'pending' — see the lint
  });

  it('differs between days, and between two kids on the same day', () => {
    const days = new Set(['2026-12-26', '2026-12-27', '2026-12-29', '2027-01-02']
      .map(d => waitingOrder(biz(), { day: d }).qty));
    expect(days.size, 'a constant quantity would be a fixture, not a draw')
      .toBeGreaterThan(1);
  });

  it('asks for no more than a walk-in would', () => {
    /* business.js gives a regular 1, sometimes 2, rarely 3. A standing order that
       asked for more would read as a demand. */
    for (let i = 0; i < 400; i++) {
      const q = standingOrder(biz(), { day: `2027-01-${String(i % 28 + 1).padStart(2, '0')}` }).qty;
      expect(q).toBeGreaterThanOrEqual(1);
      expect(q).toBeLessThanOrEqual(3);
    }
  });

  it('goes away in one tap and does not come back that day', () => {
    const b = dismissOrder(biz(), { day: DAY });
    expect(waitingOrder(b, { day: DAY })).toBeNull();
    expect(waitingOrder(dismissOrder(b, { day: DAY }), { day: DAY })).toBeNull();
  });

  it('goes away when she fills it, too', () => {
    expect(waitingOrder(takeOrder(biz(), { day: DAY }), { day: DAY })).toBeNull();
  });

  it('does not let yesterday\'s answer settle today', () => {
    /* "Never expires" means it never expires ON HER. It does stop being yesterday's
       business — otherwise one dismissal would end the feature for good. */
    const b = dismissOrder(biz(), { day: DAY });
    const next = waitingOrder(b, { day: '2026-12-27' });
    expect(next, 'a new day brings a new order').not.toBeNull();
    expect(next.status).toBe('available');
  });

  it('keeps one writer for the record, and refuses anything else', () => {
    expect(settleOrder(biz(), { day: DAY, outcome: 'ignored' }).order).toBeUndefined();
    expect(settleOrder(biz(), { outcome: 'taken' }).order).toBeUndefined();
    expect(settleOrder(biz(), { day: DAY, outcome: 'taken' }).order)
      .toMatchObject({ day: DAY, taken: true });
  });

  it('still honours an order handed in explicitly, with no business behind it', () => {
    /* The layout gallery drives the component this way. */
    const g = { order: { line: 'Two lemonades, please.', plain: '2 lemonades', skill: 'multFact' } };
    expect(waitingOrder(g).line).toBe('Two lemonades, please.');
    expect(waitingOrder(dismissOrder(g))).toBeNull();
  });
});
