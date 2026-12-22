/* The founder's own notes (pilot plan §5).

   SEPARATE STORAGE, AND THAT IS THE POINT. A family's device holds that family's
   state; this holds ten families' worth of call notes and lives only on the
   founder's machine. Putting them in the same store would mean one family's device
   could carry notes about another's, which is a privacy problem invented for no
   reason — the dashboard needs no sync to do its job, because what it mostly holds
   is what a human typed during a five-minute phone call.

   What the app logged per family arrives the same way: typed in from the weekly
   report a family already receives, or left blank. Blank is a perfectly good
   answer here and the dashboard renders it as one. */
import { freshWeek, freshBaseline, normalizeWeek } from '@kampus/engine';

const KEY = 'kampus_pilot_log_v1';

export function loadPilot() {
  try {
    const raw = localStorage.getItem(KEY);
    const d = raw ? JSON.parse(raw) : {};
    return { families: Array.isArray(d.families) ? d.families : [] };
  } catch { return { families: [] }; }
}

export function savePilot(data) {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch { /* full or blocked */ }
  return data;
}

export const newFamily = (family = '') => ({
  id: `f${Date.now().toString(36)}`,
  family, kid: '',
  baseline: freshBaseline(),
  weeks: [freshWeek(1)],
});

/** Upsert one week for one family, normalising on the way in. */
export function putWeek(data, familyId, entry) {
  const families = (data.families || []).map(f => {
    if (f.id !== familyId) return f;
    const w = normalizeWeek(entry);
    const weeks = (f.weeks || []).some(x => x.week === w.week)
      ? f.weeks.map(x => (x.week === w.week ? w : x))
      : [...(f.weeks || []), w].sort((a, b) => a.week - b.week);
    return { ...f, weeks };
  });
  return savePilot({ ...data, families });
}

/**
 * The whole log as JSON, for the founder to keep somewhere that is not a browser.
 *
 * Four weeks of ten families is a small, irreplaceable dataset living in
 * localStorage, which a cleared cache deletes without asking. An export button is
 * not a nice-to-have here; it is the only backup.
 */
export const exportPilot = (data) => JSON.stringify(data, null, 2);
