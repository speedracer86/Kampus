/* The approved presentation set, enforced rather than remembered.
 *
 * Sitting 7 bound the airy tokens to five surfaces. Binding is a one-time act;
 * without a gate it decays on the next edit, exactly as the spoken-number audit
 * would have decayed before it was promoted. So the laws that were applied by hand
 * are asserted here, scoped to the surfaces that were actually bound — a file not
 * yet rebound is not a violation, it is unfinished work, and the list below is the
 * record of which is which.
 *
 * THE ONE THAT MATTERS MOST is the colour register. air.muted (#8A94A3) is 3.07:1
 * on white and 2.42:1 on the bluest corner of the ground gradient; it does not
 * clear the 4.5:1 floor anywhere, and its own definition in tokens.js says it is
 * decorative only. air.secondary (#5B6472) clears it on every ground stop
 * (5.98 / 5.42 / 4.71 / 5.40). The old palette's color.muted was rgba(35,37,43,.55),
 * which renders #86878A on white at 3.59:1 — BELOW the floor. So this rebind moved
 * roughly seventy functional strings from under the floor to over it, and the gate
 * is what stops the next edit from putting them back.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');

/** Surfaces rebound in sitting 7, in the order §5 names them. */
const BOUND = [
  'packages/ui/src/lesson.jsx',
  'packages/ui/src/home-stack.jsx',
  'packages/ui/src/report.jsx',
  'packages/ui/src/parents.jsx',
  'packages/ui/src/business.jsx',
  'packages/ui/src/onboarding.jsx',
  'packages/ui/src/home-one.jsx',
  'packages/ui/src/marks.jsx',
  'packages/ui/src/sheets.jsx',
];

/* Paper is exempt by the spec: receipts, the License and tickets are OBJECTS, not
   interface, and keep the material style they shipped with. rewards.jsx is the
   paper receipt in full. business.jsx carries its one-cup receipt inside an
   otherwise-interface file, so that span is cut out before the file is scanned —
   named by the same markers the rebind used, so the two cannot drift apart. */
const PAPER_FILES = ['packages/ui/src/rewards.jsx'];
const PAPER_SPANS = {
  'packages/ui/src/business.jsx': ['/** The one-cup receipt:', '/* The numbers in what a customer said,'],
};

const read = (rel) => {
  let src = readFileSync(join(root, rel), 'utf8');
  const span = PAPER_SPANS[rel];
  if (span) {
    const i = src.indexOf(span[0]), j = src.indexOf(span[1]);
    expect(i, `${rel}: paper span start marker moved`).toBeGreaterThan(-1);
    expect(j, `${rel}: paper span end marker moved`).toBeGreaterThan(i);
    src = src.slice(0, i) + src.slice(j);
  }
  return src;
};

describe('the approved presentation set, on the surfaces that were bound', () => {
  it('spends no weight above the cap: hierarchy is size and grey', () => {
    /* THE SECOND HOLE IN THIS GATE, found in sitting 10 the same way the border one
       was: by reading a bound file for another reason. The old pattern required a
       digit immediately after the colon, so `fontWeight: tab === id ? 800 : 600` —
       the ordinary way an active tab gets emphasis — walked straight through it.
       Three real violations were sitting in bound surfaces while this check passed:
       two tab bars in parents.jsx and the step list in onboarding.jsx.

       So the whole declaration is read and EVERY weight in it is checked, not just
       one that happens to be first. */
    const over = [];
    for (const rel of BOUND)
      for (const m of read(rel).matchAll(/fontWeight:[^,}\n]*/g))
        for (const w of m[0].match(/\d{3}/g) || [])
          if (Number(w) > 600) over.push(`${rel}: ${m[0].trim()}`);
    expect(over).toEqual([]);
  });

  /* THE ONE LINE IN THE SYSTEM.
   *
   * §0 says no borders, and sitting 7 removed three column rules from the parent
   * report on that authority. Then the canvas v94 what's-next board drew a single
   * divider above its footer, and the boards win where they disagree with the prose
   * (docs/design-reference/README.md). So the law is not "no borders" any more — it
   * is "one border, the one the board drew, and it is counted".
   *
   * The regex also got wider here. It used to require a digit or a backtick right
   * after the colon, which meant `borderTop: '1px solid'` — a perfectly valid CSS
   * border, in the spelling a React author reaches for first — walked straight
   * through it. A gate with a hole in the shape of the ordinary case is worse than
   * no gate, because it is believed.
   */
  const DIVIDER = 'borderTop: `1px solid ${air.hairline}`';

  it('draws one line in the whole system, and it is the board\'s', () => {
    const lines = [];
    let declared = 0;
    for (const rel of BOUND) {
      const src = read(rel);
      const parts = src.split(DIVIDER);
      declared += parts.length - 1;
      for (const m of parts.join('').matchAll(/border(?:Top|Bottom|Left|Right)?: *['\`"]?\d/g))
        lines.push(`${rel}: ${m[0]}`);
    }
    expect(lines, 'an undeclared border').toEqual([]);
    expect(declared, 'the what’s-next divider, exactly once').toBe(1);
  });

  it('reaches for no rule colour from the superseded palette', () => {
    const hits = [];
    for (const rel of BOUND)
      for (const m of read(rel).matchAll(/color\.(rule|hairline|vRule)\b/g))
        hits.push(`${rel}: ${m[0]}`);
    expect(hits).toEqual([]);
  });

  it('shouts in no uppercase micro-label', () => {
    const hits = [];
    for (const rel of BOUND)
      for (const m of read(rel).matchAll(/textTransform: *'uppercase'/g))
        hits.push(`${rel}: ${m[0]}`);
    expect(hits).toEqual([]);
  });

  it('takes its greys from the air palette, not the superseded one', () => {
    /* Content hue is allowed to stay: the interface is grey and the content
       carries hue, so green/gold/lime/red and their tints are the system working
       as specified, not a leftover. What must not survive is an INTERFACE grey. */
    const INTERFACE_GREYS = /color\.(muted|ink|surface|fill|ground|locked|todo|track|disabledText)\b/g;
    const hits = [];
    for (const rel of BOUND)
      for (const m of read(rel).matchAll(INTERFACE_GREYS))
        hits.push(`${rel}: ${m[0]}`);
    expect(hits).toEqual([]);
  });

  it('hardcodes no hex in a bound surface', () => {
    /* packages/ui inline-styles from tokens.js and never hardcodes a colour. '#fff'
       on an ink pill is the one legitimate literal — it is the absence of colour on
       a solid dark fill, and tokens.js has no name for it. */
    const hits = [];
    for (const rel of BOUND)
      for (const m of read(rel).matchAll(/#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})\b/g))
        if (!/^#fff$/i.test(m[0]) && !/^#ffffff$/i.test(m[0])) hits.push(`${rel}: ${m[0]}`);
    expect(hits).toEqual([]);
  });

  it('leaves the paper alone', () => {
    /* The exemption has to be real, not a hole: the paper receipt must still be
       set in the mono face. If this fails, the exemption deleted the thing it
       was supposed to protect. */
    for (const rel of PAPER_FILES) {
      const src = readFileSync(join(root, rel), 'utf8');
      expect(src, `${rel} should still be paper`).toMatch(/font\.mono/);
    }
    const biz = readFileSync(join(root, 'packages/ui/src/business.jsx'), 'utf8');
    const [a, b] = PAPER_SPANS['packages/ui/src/business.jsx'];
    const paper = biz.slice(biz.indexOf(a), biz.indexOf(b));
    expect(paper).toMatch(/\.\.\.mono/);
  });

  it('is not passing because it is reading nothing', () => {
    /* Every check above is an expect([]).toEqual([]) — all of them pass against an
       empty file. So prove the scan reaches real source: each bound surface must be
       substantial, and must actually use the air tokens it was rebound onto. */
    for (const rel of BOUND) {
      const src = read(rel);
      expect(src.length, `${rel} read as empty`).toBeGreaterThan(2000);
      expect(src, `${rel} does not use the air palette`).toMatch(/\bair\.(secondary|ink|surface|fill|ground|track|muted)\b/);
    }
  });
});
