/* Per-family feature flags.
 *
 * §0 of the pilot plan: "per-family feature flags gate anything that lands
 * mid-pilot, and **controls never move for a family mid-stream**."
 *
 * The second half is the hard part, and it is why this is a module rather than a
 * boolean read off `settings` at each render. A flag flipped in the dashboard while
 * a kid is mid-session must NOT rearrange the screen under her hands. For an adult
 * that is a surprise; for a kid who has just learned where Start lives, it is the
 * app breaking its promise. So a flag is SNAPSHOT once, when the session opens, and
 * the snapshot is what the UI reads for the rest of that session. The dashboard's
 * change lands at her next start, which is soon enough for a pilot and never
 * disruptive.
 *
 * Default off, always. A flag that defaults on is not a flag, it is a release with
 * extra steps.
 */

/** Every flag that exists, with what it does and why it is gated. */
export const FLAGS = {
  one_thing_home: {
    since: '2026-12-23',
    what: 'Home shows one thing: the lesson. Rail, greeting, featured card, path.',
    why: 'Structural relayout of the primary kid-facing screen. §0 holds it for '
       + 'February; it is built early behind this flag so it can be reviewed on '
       + 'real glass without any family seeing it move.',
  },
};

export const FLAG_IDS = Object.keys(FLAGS);

/**
 * The flags a family has on, as a frozen snapshot.
 * Unknown keys are dropped rather than trusted: a typo in the dashboard must not
 * become a live flag, and a flag deleted from the code must not keep firing.
 * @param {object} [settings] the family's stored settings
 * @returns {Readonly<Record<string, boolean>>}
 */
export function flagsFor(settings) {
  const raw = (settings && settings.flags) || {};
  const out = {};
  for (const id of FLAG_IDS) out[id] = raw[id] === true;
  return Object.freeze(out);
}

/**
 * Is a flag on in a snapshot? Takes the snapshot, never the settings, so a call
 * site cannot accidentally read live state and reintroduce mid-stream movement.
 * An unknown id is false, loudly in dev and quietly in production — a mistyped
 * flag name should not light up a feature.
 * @param {Readonly<Record<string, boolean>>} snapshot from flagsFor()
 * @param {string} id
 */
export function flagOn(snapshot, id) {
  if (!FLAG_IDS.includes(id)) return false;
  return !!(snapshot && snapshot[id] === true);
}

/** Turn a flag on or off in a settings object, returning new settings. */
export function setFlag(settings, id, on) {
  if (!FLAG_IDS.includes(id)) return settings || {};
  const s = settings || {};
  return { ...s, flags: { ...(s.flags || {}), [id]: !!on } };
}
