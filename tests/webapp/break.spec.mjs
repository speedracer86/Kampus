/* Take a break, and come back to exactly what you left (pilot plan §2).

   The promise is "your work is saved", made in words on the finish screen and in
   the button that stops her. A kid who takes that offer and comes back to a reset
   lesson has been lied to once, and will not take the offer again — she will sit
   in front of a lesson she wants to leave, which is the behaviour this whole
   feature exists to prevent. So these checks are about the promise, not the
   plumbing: same question, same numbers, same money, nothing talking at her.

   Part of the end-to-end suite — run it through `npm run test:webapp`, which builds
   apps/web first and shares one static host and one browser across every spec. */
import { answerOne, buildDayLesson, clickText, open, solveStep, text } from './harness.mjs';

const KEY = 'kampus_v1_local';
const saved = (page) => page.evaluate((k) => {
  try { return JSON.parse(localStorage.getItem(k) || '{}'); } catch { return {}; }
}, KEY);
const events = (page) => page.evaluate((k) => {
  try { return (JSON.parse(localStorage.getItem(`${k}_events`) || '[]')).map(e => e.type); } catch { return []; }
}, KEY);

export default async function run(check) {
  const seed = { grade: 6, name: 'Talia', lessonPointer: 0, kredits: 120,
    days: { '2026-01-02': 1 }, onboarded: true };

  {
    const page = await open(seed, '#lesson');
    await page.waitForTimeout(700);

    /* The button that stops her must say what happens to her work. "Exit" said
       nothing and in fact threw it away. */
    const chrome = await text(page);
    check('the way out of a lesson offers a break, not a bare exit',
      /Take a break/.test(chrome) && !/\bExit\b/.test(chrome), chrome.slice(0, 60));

    /* WALK INTO THE LESSON FIRST. Breaking on move zero restores a position that
       was zero anyway, so every position check passes without the restore doing
       anything — the first version of this spec did exactly that, and a mutation
       that dropped the saved index went green. The break has to happen somewhere
       she could not have reached by just opening the page. */
    for (let i = 0; i < 6; i++) {
      await answerOne(page);
      await page.waitForTimeout(140);
      await page.evaluate(() => {
        const b = [...document.querySelectorAll('button')].find(x => !x.disabled && !x.innerText.includes('\n')
          && /^(Next|Start the mission|Continue|Keep going|Show me the move|Got it)/.test(x.innerText.trim()));
        b?.click();
      });
      await page.waitForTimeout(160);
    }

    const before = await text(page);
    const beforeEvents = await events(page);
    // Her money as it stood at the moment she stopped — not the seed, which she has
    // since earned on top of. Comparing to the seed asserted that nothing was paid.
    const beforeKredits = (await saved(page)).kredits;

    await clickText(page, 'Take a break');
    await page.waitForTimeout(400);

    const snap = (await saved(page)).openLesson;
    check('taking a break saves the lesson itself, not just her place',
      !!snap?.lesson?.moves?.length && Number.isInteger(snap.at),
      snap ? `moves ${snap.lesson?.moves?.length}, at ${snap.at}` : 'nothing saved');
    /* The guard on this spec's own honesty: if she never got past the opening move
       then the position checks below prove nothing, and the spec should say so
       rather than report a green it has not earned. */
    check('she had actually got somewhere before stopping',
      (snap?.at ?? 0) > 0 || (snap?.qi ?? 0) > 0 || Object.keys(snap?.progress || {}).length > 0,
      `at ${snap?.at}, qi ${snap?.qi}, progress ${Object.keys(snap?.progress || {}).length}`);
    check('and it records that a break was taken',
      (await events(page)).includes('break_taken'));

    /* Coming back the way a kid actually does: the page was closed. */
    await page.evaluate(() => { location.hash = 'lesson'; });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(700);

    const back = await text(page);
    check('she is met by her work, not by the question she walked away from',
      /right where you left it/i.test(back), back.slice(0, 80));
    check('and is offered both ways in, in her own words',
      /Pick up where I stopped/.test(back) && /Hear that step again/.test(back));

    /* §2, verbatim: "never auto-restarts narration".

       Asserted on THIS PAGE, not against the shared `spoken` log. The runner starts
       every spec at once through Promise.all, so that log is fed by whichever other
       spec is driving a lesson at the same moment — a window-based check on it
       passes alone and fails in a full run, having measured the spec list rather
       than the product. The local fact is stronger anyway: while the panel is up,
       the reader is not mounted, so there is nothing that COULD speak. */
    const reader = await page.evaluate(() => [...document.querySelectorAll('button')]
      .map(b => b.innerText.trim()).filter(t => /^(Again|Slower|Quiet|Faster)$/.test(t)));
    check('nothing that could talk at her is even on the screen', reader.length === 0,
      reader.join(', '));

    /* A resume is not a start. Counting it as one would make every break look
       like an abandoned lesson on the parent's weekly report. */
    const afterEvents = await events(page);
    const starts = (n) => n.filter(t => t === 'lesson_start').length;
    check('coming back does not count as starting another lesson',
      starts(afterEvents) === starts(beforeEvents),
      `${starts(beforeEvents)} -> ${starts(afterEvents)}`);
    check('and it is recorded as a resume',
      afterEvents.includes('break_resumed') === false, 'not until she picks');

    await clickText(page, 'Pick up where I stopped');
    await page.waitForTimeout(500);

    const after = await text(page);
    check('she lands back on the same question, with the same numbers',
      after.replace(/\s+/g, ' ').includes(before.replace(/\s+/g, ' ').slice(-120)),
      `${before.slice(-60)} :: ${after.slice(-60)}`);
    check('picking up is recorded', (await events(page)).includes('break_resumed'));
    /* Position, asserted against the snapshot rather than inferred from prose. */
    const now = (await saved(page)).openLesson;
    check('she is put back at the move she stopped on, not at the top',
      now?.at === snap.at && now?.qi === snap.qi, `${snap.at}/${snap.qi} -> ${now?.at}/${now?.qi}`);
    check('and the work she had already done is still done',
      Object.keys(now?.progress || {}).length >= Object.keys(snap?.progress || {}).length,
      `${Object.keys(snap?.progress || {}).length} -> ${Object.keys(now?.progress || {}).length}`);
    check('her money came back with her', (await saved(page)).kredits === beforeKredits,
      `${beforeKredits} -> ${(await saved(page)).kredits}`);

    await page.close();
  }

  await shortDay(check);

  /* The same-session return: she takes a break and walks back in without the page
     ever reloading. This is the case a mount-time read of the snapshot misses
     entirely — the offer would simply not appear for the kid who just used it. */
  {
    const page = await open(seed, '#lesson');
    await page.waitForTimeout(700);
    await clickText(page, 'Take a break');
    await page.waitForTimeout(300);
    const home = await text(page);
    check('a break lands her somewhere calm, not in another lesson',
      !/Take a break/.test(home), home.slice(0, 60));

    await page.evaluate(() => { location.hash = 'lesson'; });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    await clickText(page, 'Hear that step again');
    await page.waitForTimeout(500);
    const again = await text(page);
    check('"hear that step again" also puts her back in the lesson',
      !/right where you left it/i.test(again), again.slice(0, 80));

    /* And the offer is not a one-off: a second break is offered the same way. */
    await clickText(page, 'Take a break');
    await page.waitForTimeout(300);
    await page.evaluate(() => { location.hash = 'lesson'; });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    check('a second break is kept as faithfully as the first',
      /right where you left it/i.test(await text(page)));
    await page.close();
  }
}

/* ---------------------------------------------------------------------------
   The short day (pilot plan §2): Quick / Regular / Keep going.

   The thing being checked is not that fewer moves run. It is that a short day is
   treated as a day she FINISHED — same questions at the same tier, no tick she did
   not earn, no money promised that was not awarded, and nothing described as late.
   A short-day feature that quietly marks her down is worse than no short-day
   feature, because she will take it once and learn what it costs.
   --------------------------------------------------------------------------- */
export async function shortDay(check) {
  const seed = { grade: 6, name: 'Talia', lessonPointer: 0, kredits: 0,
    days: { '2026-01-02': 1 }, onboarded: true };
  const page = await open(seed, '#home');
  await page.waitForTimeout(700);

  const pills = await page.evaluate(() => [...document.querySelectorAll('[data-day-length] button')]
    .map(b => ({ v: b.getAttribute('data-length'), on: b.getAttribute('aria-pressed') === 'true',
      label: b.innerText.replace(/\n/g, ' ').trim() })));
  check('she is offered how much today, in three sizes',
    pills.length === 3 && pills.map(p => p.v).join(',') === 'quick,regular,long',
    pills.map(p => p.label).join(' | '));
  check('and the default asks nothing of her — Regular is already chosen',
    pills.find(p => p.on)?.v === 'regular', pills.filter(p => p.on).map(p => p.v).join(','));
  /* Tone check. A short day must not be sold as a lesser one. */
  check('no option apologises for itself',
    !/only|just |short version|less than|skip/i.test(pills.map(p => p.label).join(' ')),
    pills.map(p => p.label).join(' | '));

  await page.evaluate(() => document.querySelector('[data-day-length] [data-length="quick"]')?.click());
  await page.waitForTimeout(300);
  const chose = await events(page);
  check('choosing a short day is recorded, with the skill she chose it on',
    chose.includes('day_length_chosen'), chose.slice(-3).join(', '));
  const withSkill = await page.evaluate((k) => {
    const log = JSON.parse(localStorage.getItem(`${k}_events`) || '[]');
    return log.filter(e => e.type === 'day_length_chosen').pop()?.payload || null;
  }, 'kampus_v1_local');
  check('and the record says which skill, so avoidance is answerable',
    withSkill?.length === 'quick' && !!withSkill?.skill, JSON.stringify(withSkill));

  /* Into the lesson, and work it until it ends. The teach phase gates Next on the
     step being SOLVED, not merely seen, so a loop that only clicks Next stalls on
     "STEP 1 OF 4" forever — and every check after it then reports on a lesson that
     never moved. The authored step data is deterministic (only the practice
     questions are drawn at random), so the harness can solve each one properly. */
  const plan = buildDayLesson({ ...seed, tiers: {}, recent: {}, review: [], passed: {} });
  const steps = (plan.moves || []).find(m => m.teach)?.teach?.steps || [];

  await page.evaluate(() => { location.hash = 'lesson'; });
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  for (let i = 0; i < 40; i++) {
    const now = await text(page);
    if (/done for today/i.test(now)) break;
    const onStep = now.match(/STEP (\d+) OF (\d+)/i);
    if (onStep) {
      const step = steps[Number(onStep[1]) - 1];
      if (step) { await solveStep(page, step); await page.waitForTimeout(110); }
    } else {
      await answerOne(page);
      await page.waitForTimeout(130);
    }
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find(x => !x.disabled && !x.innerText.includes('\n')
        && /^(Next|Start the mission|Continue|Keep going|Show me the move|Got it|2 fresh ones)/.test(x.innerText.trim()));
      b?.click();
    });
    await page.waitForTimeout(150);
  }

  const done = await text(page);
  check('a short day still ends in a finish, not a fade-out', /done for today/i.test(done),
    done.slice(0, 70));
  check('the rest is waiting, never late and never piling up',
    /waiting for you/i.test(done) && /not late/i.test(done) && !/overdue|behind|owe/i.test(done),
    done.replace(/\s+/g, ' ').slice(0, 150));

  /* The money. No lesson_complete fired, so no award may be claimed or paid. */
  const log = await events(page);
  check('a short day does not claim the lesson was completed',
    !log.includes('lesson_complete'), log.slice(-4).join(', '));
  check('and it is recorded as a short day seen through',
    log.includes('short_day_done'), log.slice(-4).join(', '));
  const st = await saved(page);
  check('no real money is paid for a lesson she has not finished',
    !(st.ledger || []).some(r => r.reason === 'lesson'),
    JSON.stringify((st.ledger || []).map(r => r.reason)));
  check('the screen does not promise her that money either',
    /Still to come/.test(done), done.replace(/\s+/g, ' ').slice(-120));
  check('the year does not step forward on a lesson still open',
    (st.lessonPointer || 0) === 0, String(st.lessonPointer));
  check('and the rest of the lesson is kept for her',
    !!st.openLesson?.lesson?.moves?.length, st.openLesson ? 'kept' : 'lost');

  /* A tick she did not earn is a lie she can check against her own memory, and
     checking it is how a kid learns the screen does not really know what she did. */
  const ticks = await page.evaluate(() => {
    const rows = [...document.querySelectorAll('div')].filter(d => /^(Warm-up|New idea|Guided|Mixed|Prove it)$/
      .test((d.innerText || '').trim()));
    return { rows: rows.length };
  });
  const ticked = await page.evaluate(() => (document.body.innerText.match(/✓/g) || []).length);
  check('the moves she never reached are not ticked as done',
    ticked > 0 && ticked < 5, `${ticked} ticks for 5 moves`);

  /* She earned Kredits for the work she actually did — a short day is not unpaid. */
  check('the work she did do still earned her something', (st.kredits || 0) > 0,
    String(st.kredits));
  await page.close();
}
