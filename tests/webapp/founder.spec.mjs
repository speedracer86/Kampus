/* The founder's dashboard and the grown-up's confirmation (pilot plan §5).

   Driven against the BUILT bundle, because the laws here are about what a founder
   and a parent actually meet on screen, and half of them are about what is absent:
   no verdict on the session gap, no zero where nobody has answered, no score on an
   IRL outcome. An absent element satisfies every negative assertion you make about
   it — so each of these first proves the thing is on the page, then proves what it
   does not say.

   Part of the end-to-end suite — run through `npm run test:webapp`. */
import { clickText, open, text } from './harness.mjs';

const PILOT_KEY = 'kampus_pilot_log_v1';
const seedPilot = (page, data) => page.evaluate(([k, d]) => {
  localStorage.setItem(k, JSON.stringify(d));
}, [PILOT_KEY, data]);

const stored = (page) => page.evaluate((k) => {
  try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch { return {}; }
}, PILOT_KEY);

const events = (page) => page.evaluate(() => {
  try { return JSON.parse(localStorage.getItem('kampus_v1_local_events') || '[]'); } catch { return []; }
});

export default async function run(check) {
  const seed = { grade: 4, name: 'Talia', pin: '1234', onboarded: true,
    days: { '2027-01-04': 1 }, kredits: 40 };

  /* ---- the grown-up's confirmation ------------------------------------------
     field_submitted is a different claim from field_done: a grown-up's word that
     she went and measured the thing, which no device can witness. */
  {
    const page = await open(seed, '#parents');
    await page.waitForTimeout(400);
    // Through the PIN, the way a parent arrives.
    for (const d of ['1', '2', '3', '4']) await clickText(page, d).catch(() => {});
    await page.waitForTimeout(500);

    const onReport = await page.evaluate(() => !!document.querySelector('[data-irl-confirm]'));
    if (!onReport) {
      // The report tab is not the landing tab; go to it the way a parent would.
      await clickText(page, 'Week').catch(() => {});
      await page.waitForTimeout(400);
    }

    const confirm = await page.evaluate(() => {
      const el = document.querySelector('[data-irl-confirm]');
      return el ? { text: el.textContent, options: [...el.querySelectorAll('[data-irl-outcome]')].map(b => b.dataset.irlOutcome) } : null;
    });
    check('a grown-up is asked how the real-world challenge went', !!confirm, confirm ? 'present' : 'absent');

    if (confirm) {
      check('with all six answers, not a yes/no', confirm.options.length === 6, confirm.options.join(','));
      check('and nothing in the question grades anybody',
        !/\bfail|\bpass\b|well done|should have|try harder/i.test(confirm.text), 'clean');

      await page.click('[data-irl-outcome="no_time"]');
      await page.waitForTimeout(300);
      const ev = (await events(page)).filter(e => e.type === 'field_submitted');
      check('a circumstance answer reaches the event log', ev.length === 1, JSON.stringify(ev.map(e => e.payload?.outcome)));
      check('and it is recorded as the outcome it was, not as a failure',
        ev[0]?.payload?.outcome === 'no_time', String(ev[0]?.payload?.outcome));
      /* field_done is the kid tapping through the arithmetic. This is the parent
         saying it happened in the world. Conflating them was the stale reason
         field_submitted sat unemitted behind for weeks. */
      const done = (await events(page)).filter(e => e.type === 'field_done');
      check('and is not confused with the kid finishing on the device', done.length === 0, String(done.length));
    }
    await page.close();
  }

  /* ---- the dashboard ---------------------------------------------------------- */
  {
    const page = await open(seed, '#founder');
    await seedPilot(page, { families: [
      { id: 'rivera', family: 'Rivera', kid: 'Talia', weeks: [
        { week: 1, sessions: 3, appSessions: 6, initiation: { kid_initiated: 2, routine: 1 },
          parentMinutes: 12, arguments: 0, irl: 'no_materials',
          saidAboutKampus: 'she asked if she could do two' },
      ] },
      { id: 'okafor', family: 'Okafor', kid: 'Ada', weeks: [] },
    ] });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(400);
    for (const d of ['1', '2', '3', '4']) await clickText(page, d).catch(() => {});
    await page.waitForTimeout(500);

    const rows = await page.evaluate(() => [...document.querySelectorAll('[data-family-row]')]
      .map(r => r.dataset.familyRow));
    check('every family has a row', rows.length === 2, rows.join(','));

    /* A family nobody has called about yet shows dashes. A zero would be a claim
       about that family that nobody made. */
    const empty = await page.evaluate(() => [...document.querySelectorAll('[data-family-row="okafor"] [data-week-cell]')]
      .map(c => c.textContent.trim()));
    check('an uncalled family reads as blank, never as zero',
      empty.length === 4 && empty.every(t => t === '—'), empty.join(' '));

    const cohortText = await page.evaluate(() => document.querySelector('[data-cohort]')?.textContent || '');
    check('the cohort view is on the page', cohortText.length > 0, `${cohortText.length} chars`);
    check('with both session totals, side by side',
      /Sessions · parent/.test(cohortText) && /Sessions · app/.test(cohortText), 'both');
    check('and no verdict between them',
      !/discrepanc|mismatch|should match|incorrect|⚠/i.test(cohortText), 'clean');
    check('the kid quote survives whole', /she asked if she could do two/.test(cohortText), 'verbatim');

    /* Open one family and type into the sheet's own form. */
    await page.click('[data-family-row="rivera"] [data-family-open]');
    await page.waitForTimeout(400);
    const form = await page.evaluate(() => {
      const el = document.querySelector('[data-weekly-entry]');
      return el ? {
        parent: el.querySelector('[data-week-field="sessions"]')?.value,
        app: el.querySelector('[data-app-sessions]')?.textContent.trim(),
        buckets: [...el.querySelectorAll('[data-week-field^="initiation."]')].map(i => i.dataset.weekField.split('.')[1]),
        said: el.querySelector('[data-week-field="saidAboutKampus"]')?.value,
      } : null;
    });
    check('the weekly form opens on what was logged', form?.parent === '3' && form?.said === 'she asked if she could do two',
      JSON.stringify(form));
    check('the app count sits beside the parent count, unmerged', form?.app === '6', form?.app);
    check('and the five buckets are in the sheet order',
      form?.buckets.join(',') === 'kid_initiated,given_a_choice,routine,parent_directed,negotiated', form?.buckets.join(','));

    /* Typing persists — a founder on a call cannot lose the week to a refresh. */
    await page.fill('[data-week-field="sessions"]', '5');
    await page.waitForTimeout(350);
    const after = await stored(page);
    check('a typed answer is saved as it is typed',
      after.families?.find(f => f.id === 'rivera')?.weeks?.[0]?.sessions === 5,
      String(after.families?.find(f => f.id === 'rivera')?.weeks?.[0]?.sessions));

    /* Clearing a box must mean "not asked", not "zero". */
    await page.fill('[data-week-field="parentMinutes"]', '');
    await page.waitForTimeout(350);
    const cleared = await stored(page);
    check('clearing a box records unknown, not zero',
      cleared.families?.find(f => f.id === 'rivera')?.weeks?.[0]?.parentMinutes === null,
      String(cleared.families?.find(f => f.id === 'rivera')?.weeks?.[0]?.parentMinutes));

    await page.close();
  }
}
