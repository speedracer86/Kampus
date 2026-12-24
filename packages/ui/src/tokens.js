// Kampus design tokens — single source of truth.
//
// §0 pass (STYLE_GUIDE "0. Locked direction", 3b, 2026-10-19). §0 supersedes the
// earlier v2 "Modern" pass and the list in docs/DESIGN_TO_CODE_HANDOFF.md:
// blue-grey ground, one shadowless white sheet per screen, pills, and display
// numerals set in Inter Tight 300 tabular (Instrument Serif is retired).
// Legacy keys below are kept so the v1/legacy surfaces keep rendering; new work
// uses the §0 group.
export const color = {
  // --- §0 core ---
  ground: '#F5F7F9',          // page ground (blue-grey)
  surface: '#FFFFFF',         // the one white sheet per screen
  ink: '#23252B',
  inkHover: '#3A3D45',
  muted: 'rgba(35,37,43,.55)',      // text on ground
  mutedDeep: 'rgba(35,37,43,.60)',
  disabledText: 'rgba(35,37,43,.45)',
  navRule: 'rgba(35,37,43,.12)',    // 1.5px under the nav
  vRule: 'rgba(35,37,43,.14)',      // 1.5px vertical stat divider
  rule: '#EEECE7',                  // 1px in-sheet section rule
  fill: '#F5F7F9',                  // tiles/wells inside the sheet
  track: '#EEF1F4',                 // progress track
  locked: '#E6EAEE',                // locked / disabled solid fill
  todo: '#D9DEE4',                  // not-yet segments, toggle off

  // --- semantic accents ---
  green: '#58B372', greenHover: '#4AA263', greenDeep: '#2E7C46',
  greenTint: '#EAF6EE', savingTint: '#E3F3E6',
  gold: '#E8C94F', goldDeep: '#8A6D1C', held: '#FBF6E4',
  red: '#E4766C',             // wrong-answer ring/tint
  redTint: '#FBEDEC',
  loss: '#C2463B',            // money lost — distinct from the wrong-ring red
  lime: '#D9DE62', limeDeep: '#5B5E1F', limeBody: '#4A4D1E',

  // --- legacy (v1 app + older components; not for new §0 surfaces) ---
  textSecondary: '#5D5A52', textMuted: '#8A8578', textFaint: '#B5B0A4',
  border: '#E5E2DA', borderFaint: '#F1EEE6', trackOff: '#D8D4C9', fillHover: '#EEEBE3',
  onInkMuted: 'rgba(255,255,255,.72)', onInkTrack: 'rgba(255,255,255,.22)',
  goldMid: '#D9B96A', goldAlt: '#D9A93F', goldTint: '#FBF3E4', goldBorder: '#E8D9B8',
  // The held word under Karla's voice, and the text she has not reached yet.
  // Both taken from the owner's say-it-show-it demo (design-incoming/
  // say-it-show-it-demo.html, Nov 4) rather than approximated from the existing
  // ramp: goldTint is too pale to read as a moving highlight at speaking speed.
  goldHold: '#FFE9A8', inkAhead: '#B9BBC1',
  orange: '#EE8A55', orangeDeep: '#7C4A1D', peach: '#F4BE93',
  glass: 'rgba(245,247,249,.8)', hairline: 'rgba(35,37,43,.08)',
  sidebar: '#EEF1F4',
};
export const glassBlur = 'saturate(1.8) blur(20px)';

// Passed grades deepen along one purple ramp (grade 3 -> 6); finishing grade 8
// earns `graduation`. Never world colors — §0.
export const gradePurple = ['#C7B8F0', '#B3A0EA', '#9E87E2', '#8A6FD9'];
export const graduation = '#6E4FCC';
/** The folded "Earlier grades · Review anytime" card (§0b). Lighter than the ramp:
    these grades are hers to revisit, not trophies she won. */
export const earlierGrades = '#DCD2F6';
export const purpleFor = (i) => gradePurple[Math.min(Math.max(i, 0), gradePurple.length - 1)];

/* The world string table — ONE source for every world name in the product
   (POLISH_TASKS Task 0). Keyed by worldId; colors are unchanged from §0, and the
   mascots are the ASSETS.md role assignments. Nothing anywhere should hard-code a
   world name: import `world` or call worldName(). */
/* `area` is the plain-maths name under the world name (§0e). A world name says
   where she is; the area says what it is made of, which is the thing a grown-up
   reading the placement result over her shoulder actually needs. */
export const world = {
  fractions: { id: 'fractions', topic: 'frac', color: '#F0AFCE', name: 'The Kitchen', area: 'Fractions', blob: 'Ice_cream' },
  ratios: { id: 'ratios', topic: 'ratio', color: '#F4BE93', name: 'The Market', area: 'Ratios and money', blob: 'Cash' },
  integers: { id: 'integers', topic: 'int', color: '#5E9FE0', name: 'Outside', area: 'Negatives', blob: 'Rain' },
  equations: { id: 'equations', topic: 'alg', color: '#8F97DE', name: 'The Workshop', area: 'Equations', blob: 'Learning' },
};
/** Internal topic code -> worldId. Topic codes are not display names and never were. */
export const WORLD_BY_TOPIC = Object.fromEntries(Object.values(world).map(w => [w.topic, w]));
export const worldName = (idOrTopic) =>
  (world[idOrTopic] || WORLD_BY_TOPIC[idOrTopic] || {}).name || '';
export const worldTint = (c, pct = 24) => `color-mix(in oklab, ${c} ${pct}%, white)`;

// Inter Tight is the app font. IBM Plex Mono is the ONLY exception, and only on
// the Rewards receipt (§0).
export const font = {
  family: "'Inter Tight', sans-serif",
  mono: "'IBM Plex Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
};
export const type = {
  // §0 display numerals: light, tight, tabular so columns of money line up.
  numeral: { fontWeight: 300, letterSpacing: '-.045em', fontVariantNumeric: 'tabular-nums' },
  display: { fontSize: 52, fontWeight: 600, letterSpacing: '-.03em', lineHeight: 1.02 },
  h1: { fontSize: 44, fontWeight: 700, letterSpacing: '-.03em', lineHeight: 1.05 },
  greeting: { fontSize: 32, fontWeight: 600, letterSpacing: '-.025em', lineHeight: 1.32 },
  cardTitle: { fontSize: 20, fontWeight: 600, letterSpacing: '-.02em' },
  body: { fontSize: 16, fontWeight: 400, lineHeight: 1.5 },
  label: { fontSize: 14.5, fontWeight: 700 },
  kicker: { fontSize: 11, fontWeight: 800, letterSpacing: '.16em', textTransform: 'uppercase' },
  meta: { fontSize: 12.5, fontWeight: 600 },
};
// numeral(size, weight?) — the §0 display-numeral style at a given size.
export const numeral = (fontSize, fontWeight = 300) => ({ ...type.numeral, fontSize, fontWeight, lineHeight: 1 });

export const radius = { sm: 10, md: 14, lg: 20, xl: 28, full: 999, sheet: 28, gradeCard: 20, dayCell: 16 };
export const shadow = {
  sheet: 'none',              // §0: the white sheet has no shadow and no border
  card: '0 1px 2px rgba(35,37,43,.04), 0 8px 24px rgba(35,37,43,.06)',
  float: '0 2px 6px rgba(35,37,43,.06), 0 16px 40px rgba(35,37,43,.12)',
  btn: '0 1px 2px rgba(35,37,43,.08), 0 4px 12px rgba(35,37,43,.10)',
  // Grade-stack edges: cards overlap, so each needs a top highlight + hairline.
  stackTop: 'inset 0 .75px 0 rgba(255,255,255,.55)',
  stackTopGold: 'inset 0 .5px 0 rgba(255,255,255,.4)',
  stackEdge: '0 -.5px 0 rgba(35,37,43,.10), 0 -6px 16px rgba(35,37,43,.06)',
};
/* ===========================================================================
   "Airy pill minimalism" — the pilot's presentation system (pilot plan §0).

   ADDED ALONGSIDE, NOT OVER THE TOP. These are new names, and nothing yet reads
   them, on purpose: §5 sequences the repaint surface by surface (first lesson,
   Home, the parent report, the first receipt, onboarding) and January explicitly
   bars structural relayout. Rebinding `color.ground` here instead would repaint
   every screen in the product in one commit, which is the opposite of "in order",
   and would move a pilot family's furniture mid-stream.

   It also supersedes two older palettes that disagree with each other, which is
   worth writing down because both are still in the repo and both look current:
     - STYLE_GUIDE §1.1's WARM neutrals (ground #F7F5F1, border #E5E2DA). They are
       in `color` below under "legacy", correctly.
     - the locked look's COOL blue-greys (body #E4E7EB, fill #F5F7F9), which is
       what `color` serves today and what the app actually renders.
   Neither is this. Monochrome interface, colour only ever in content.
   =========================================================================== */

/** Colour. One rule above all: the interface is grey, the content carries hue. */
export const air = {
  /* Barely-tinted air, never flat grey — it is a gradient, so it belongs in
     `background`, not `backgroundColor`, and anything that sets both will flatten
     it back to nothing. */
  ground: 'linear-gradient(135deg,#D9E6F2 0%,#EDF2F6 34%,#F7F7F5 70%,#F5F3EF 100%)',
  surface: '#FFFFFF',
  fill: '#F1F4F8',          // nested fills inside a surface
  track: '#E9EEF4',         // progress track
  /* Done segments are hatched ink, not a second colour: the system has no second
     colour to spend on a progress bar. */
  hatch: 'repeating-linear-gradient(90deg,#121214 0 5px,transparent 5px 10px)',
  ink: '#121214',           // text, and the one solid dark fill
  /* 6.4:1 — the floor for any text that INFORMS. Anything a kid or a parent needs
     in order to act uses this, never the decorative grey below it. */
  secondary: '#5B6472',
  /* Decorative only, and only at 14px and up: labels and meta. It does not clear
     the contrast floor, so it must never carry a fact someone needs. */
  muted: '#8A94A3',
  /* Added 23 Dec 2026 from the canvas v94 boards (docs/design-reference/). Both are
     FILLS AND MARKS, never text: `chip` is the not-yet step circle on the path card,
     `faint` is the arrow between steps. They sit below every contrast floor by
     design — an arrow is not read, it is followed — and the gate in
     presentation-laws.test.js forbids a hex in a surface precisely so values like
     these have to be named and explained here rather than typed at a call site. */
  chip: '#EDF1F6',
  faint: '#C3CBD6',
  /* Added 24 Dec 2026 for the v94 sheet boards (menu-sheet.html,
     whats-next-sheet.html). `scrim` is the dim behind a sheet — the boards' own
     rgba(18,18,20,.32), ink at a third rather than black, so the ground's blue
     still reads through it and the screen behind looks held, not switched off.

     `hairline` is the ONE line in the system. §0 says no borders and sitting 7
     removed three column rules on that authority; the what's-next board then draws
     a single divider above its footer, and the boards win where they disagree with
     the prose (docs/design-reference/README.md). It is allowed in exactly one place
     and presentation-laws.test.js counts it, so a second one fails the gate rather
     than quietly starting a trend. */
  scrim: 'rgba(18,18,20,.32)',
  hairline: '#EEF1F5',
};

/* No borders anywhere. Separation is light, not line. */
export const airShadow = {
  card: '0 2px 6px rgba(40,60,90,.05), 0 10px 28px rgba(40,60,90,.05)',
  pill: '0 1px 4px rgba(40,60,90,.04), 0 6px 18px rgba(40,60,90,.04)',
  /* An INK pill casts its own shadow, not the whisper: a solid dark fill with a
     whisper under it reads as printed on, and the v94 boards lift both the active
     rail circle and Start off the ground. Tinted with the ink, not with the blue. */
  inkCircle: '0 8px 20px -6px rgba(18,18,20,.4)',
  inkPill: '0 10px 26px -8px rgba(18,18,20,.4)',
  /* A sheet sits ABOVE the scrim, so it needs a shadow that reads against a dimmed
     ground rather than against white: the boards give it a close contact shadow
     plus a wide, deep one. This is the one place the whisper is not enough. */
  sheet: '0 4px 12px rgba(18,18,20,.08), 0 32px 80px -20px rgba(18,18,20,.35)',
  none: 'none',
};

/* Everything interactive is a full pill; surfaces are generously rounded. */
export const airRadius = { hero: 30, card: 24, sheet: 26, row: 17, pill: 999 };

/** The tightest a pill may be. A 56px floor is a touch target, not a style. */
export const PILL_MIN_HEIGHT = 56;

/** Hierarchy comes from size and grey, never from weight. */
export const AIR_MAX_WEIGHT = 600;
/** The floor for functional copy. Below this, text may only be decorative. */
export const AIR_MIN_FUNCTIONAL_PX = 14;

/**
 * Apple-style optical tracking: big type needs negative tracking to stop looking
 * loose, small type needs positive tracking to stop looking cramped. One function
 * rather than a value per style, so a new size cannot quietly skip it.
 * @param {number} px
 * @returns {string} a CSS letter-spacing value
 */
export function tracking(px) {
  if (px >= 28) return px >= 40 ? '-.03em' : '-.02em';
  if (px >= 17) return '-.01em';
  if (px >= 14) return '0';
  return '.01em';
}

/**
 * A type style in the mono system. Weight is CAPPED rather than trusted: the whole
 * point is that nothing gets emphasis by going heavier, and a cap enforced here
 * cannot be forgotten at a call site.
 * @param {number} px
 * @param {number} [weight]
 * @param {number} [lineHeight] defaults to a title ratio over 28px, body under.
 */
export function airType(px, weight = 400, lineHeight = null) {
  return {
    fontSize: px,
    fontWeight: Math.min(weight, AIR_MAX_WEIGHT),
    letterSpacing: tracking(px),
    lineHeight: lineHeight ?? (px >= 28 ? 1.1 : 1.45),
  };
}

/** Money and anything in a column: figures must line up, so numerals are tabular. */
export const airNumeral = (px, weight = 500) => ({
  ...airType(px, weight),
  fontVariantNumeric: 'tabular-nums',
});

/* Paper is exempt. Receipts, the License and tickets are OBJECTS, not interface —
   they keep the material style they shipped with, mono face included, and none of
   the rules above apply to them. */
export const paper = { face: "'IBM Plex Mono', ui-monospace, monospace" };

export const spring = 'cubic-bezier(.32,.72,.33,1)';
export const motion = {
  bar: `width .5s ${spring}`, fade: 'opacity .3s', knob: `left .25s ${spring}`,
  lift: `transform .25s ${spring}, box-shadow .25s ${spring}, background .2s`,
  grade: `padding .25s ${spring}`,
};
// §0 desktop frame: two columns, generous gutter.
export const layout = { col: 340, gap: 48, pad: 48, sheetPad: 32 };

// Grade-band sizing: band(grade) -> sizes for Play AND Home surfaces.
// The age dial: younger grades get big friendly illustration and saturated
// tints; grades 7-8 get the same world rendered smaller and cooler so a
// pre-teen never feels the app is for little kids.
export const band = (g) => g <= 4
  ? { mascot: 124, question: 58, answer: 26, pad: 24, title: 46, wellH: 150, wellBlob: 96, tint: 24, jumpBlob: 84, standBlob: 96, standFlood: true }
  : g <= 6
    ? { mascot: 92, question: 50, answer: 22, pad: 20, title: 42, wellH: 118, wellBlob: 68, tint: 15, jumpBlob: 64, standBlob: 64, standFlood: true }
    : { mascot: 60, question: 44, answer: 20, pad: 16, title: 36, wellH: 92, wellBlob: 48, tint: 9, jumpBlob: 48, standBlob: 44, standFlood: false };
export const streakColors = { STARTER: '#8A8578', INTERN: '#8F97DE', PRO: '#D9A93F', MANAGER: '#58B372', BOSS: '#EE8A55', CEO: '#5E9FE0', LEGEND: '#8F97DE' };
export const confetti = ['#8F97DE', '#F4BE93', '#7CBF8B', '#F0AFCE', '#5E9FE0', '#D9DE62'];

// §0: Kredits and real money both render with a leading $.
export const money = (n) => `$${Math.round(n).toLocaleString('en-US')}`;
export const signed = (n) => `${n < 0 ? '−' : '+'}$${Math.abs(Math.round(n)).toLocaleString('en-US')}`;
// Real rewards are integer cents and always show two decimals (§0 Rewards).
export const dollars = (cents) => `$${(cents / 100).toFixed(2)}`;
