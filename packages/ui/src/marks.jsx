/* The v94 mark set — the rail's icons, the flag, and the two marks the sheets add.
 *
 * These were defined inside home-one.jsx in sitting 8. They live here because the
 * sheets need the same glyphs and home-one.jsx hosts the sheets: importing them back
 * out of home-one would make a cycle, and copying them would let the rail icon and
 * the menu-row icon for the same destination drift apart, which is the one thing a
 * navigation glyph must never do.
 *
 * Every path is read off the canvas v94 boards (docs/design-reference/). Two of them
 * correct the prose brief and the correction is the point: "Play" is a HOUSE, not a
 * play triangle — it names the section she is in, not an action, and a triangle
 * would have made it look like a second Start — and "Hope" is a waveform, which is
 * what she actually is.
 */
import { air, airRadius } from './tokens.js';

const ICONS = {
  play:  'M3.5 9.5 10 3.5l6.5 6V17h-4.5v-4.5h-4V17H3.5z',
  stand: 'M3.5 8h13M4.5 8V16h11V8M3 8l1.5-3.5h11L17 8M8.5 16v-4h3v4',
  hope:  'M2.5 10h3l2-4 3 8 2-4h5',
};

/** The rail / menu-row glyph for a destination. 20×20, stroked, never filled. */
export function Icon({ id, stroke, size = 20 }) {
  const common = { fill: 'none', stroke, strokeWidth: 1.6 };
  return <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden="true">
    {id === 'bank'
      ? <><rect x="3" y="6.5" width="14" height="9.5" rx="2.2" {...common} />
          <path d="M3 10h14" stroke={stroke} strokeWidth="1.6" /></>
      : id === 'person'
        ? <><circle cx="10" cy="6.5" r="3.2" {...common} />
            <path d="M3.5 17c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5" {...common} strokeLinecap="round" /></>
        : <path d={ICONS[id]} {...common} strokeWidth={id === 'play' ? 1.7 : 1.6}
            strokeLinejoin="round" strokeLinecap={id === 'hope' ? 'round' : undefined} />}
  </svg>;
}

/** The Kampus flag. Brand mark, not a button: it goes nowhere on purpose. */
export function FlagMark({ size = 18 }) {
  return <svg width={size} height={size * (20 / 18)} viewBox="0 0 16 18" aria-hidden="true">
    <path d="M3 1v16M3 2h10l-3 3.5L13 9H3" fill="none" stroke={air.ink} strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" />
  </svg>;
}

/* The padlock on the Grown-ups row. It is drawn in `faint` — the gate is real (a PIN
   stands behind it) but it is not a warning, and a kid who taps it is not doing
   anything wrong. */
/* FUNCTIONAL GREY, not the faint one (sitting 11, from the sitting-9 review).
 *
 * The board drew this at `air.faint`, and on glass it nearly disappeared. It is the
 * ONE mark that tells a kid the Grown-ups row is not hers, so it is the last thing in
 * the sheet that should read as decoration — it now matches the stroke of the row's
 * own icon (`air.secondary`), which is the weight a functional mark carries
 * everywhere else in the system.
 *
 * `stroke` lets a row that is ink-filled hand it white. No row with a lock is filled
 * today; the prop is here so the next one cannot make the mark invisible again. */
export function LockMark({ size = 13, stroke = air.secondary }) {
  return <svg data-lock width={size} height={size} viewBox="0 0 14 14" aria-hidden="true">
    <rect x="2.5" y="6" width="9" height="6" rx="1.5" fill="none" stroke={stroke} strokeWidth="1.6" />
    <path d="M4.5 6V4.5a2.5 2.5 0 0 1 5 0V6" fill="none" stroke={stroke} strokeWidth="1.6" />
  </svg>;
}

/** A centred circle of `size`. The rail, the path steps and the sheet rows all use it. */
export const circle = (size) => ({ width: size, height: size, borderRadius: airRadius.pill,
  display: 'flex', alignItems: 'center', justifyContent: 'center' });
