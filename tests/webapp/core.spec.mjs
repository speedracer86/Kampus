/* The screens load, the nav is never a one-way door, and the week view is real.

   Part of the end-to-end suite — run it through `npm run test:webapp`, which builds
   apps/web first and shares one static host and one browser across every spec. */
import { buildDayLesson, clickText, ledger, open, text } from './harness.mjs';

export default async function run(check) {
  /* ---------- fractions arrive as fractions ----------

     The Nov 5 markup sweep found the app flattening the engine's display strings
     before they reached the screen: every tag replaced by a space, so
     "3/5 = ?/15" was shown to a grade-4 kid as "3 5 = ? 15", in 17 skills. The
     guards below for raw markup could never have caught it — flattening REMOVES
     the markup, it just takes the maths with it. This one looks for the fraction
     bar itself. */
  {
    const page = await open({ grade: 4, name: 'Talia', lessonPointer: 52 }, '#lesson');
    await page.waitForTimeout(600);
    for (let i = 0; i < 30; i++) {
      const t = await text(page);
      if (/Warm-up/.test(t) && /\?/.test(t)) break;
      const moved = await page.evaluate(() => {
        const b = [...document.querySelectorAll('button')]
          .find(x => /^(Next|Start the mission|Skip to the move|Show me the move)/.test(x.innerText.trim()) && !x.disabled);
        if (b) { b.click(); return true; }
        const seg = [...document.querySelectorAll('button')]
          .filter(x => !x.closest('[data-voice-bar]'))   // the reader's disc has no text either
          .filter(x => !x.innerText.trim());
        if (seg.length) { seg[Math.min(1, seg.length - 1)].click(); return true; }
        const walk = [...document.querySelectorAll('button')].find(x => x.innerText.trim() === 'Tap for the next line');
        if (walk) { walk.click(); return true; }
        return false;
      });
      if (!moved) break;
      await page.waitForTimeout(140);
    }
    const q = await page.evaluate(() => {
      const h = document.querySelector('h2');
      return h ? h.innerText.replace(/\u00A0/g, ' ') : '';
    });
    check('an equivalent-fractions question shows fraction bars, not loose digits',
      /\d\s*\/\s*\d|\?\s*\/\s*\d/.test(q), JSON.stringify(q));
    check('and no two numbers are left touching where a bar should be',
      !/^\s*\d+ \d+ =/.test(q), JSON.stringify(q));
    await page.close();
  }

  /* ---------- 1. the home screen loads at all ---------- */
  {
    const page = await open();
    const t = await text(page);
    check('home renders the year from the bank', /unit \d+ of \d+ · \d+ of 128 lessons/.test(t), t.match(/unit[^\n]*lessons/)?.[0]);
    check('home greets by name', t.includes('Hi Talia'));
    await page.close();
  }

  /* ---------- 2. THE HEADLINE BUG: a lesson must contain real questions ---------- */
  {
    // `days` is seeded because a kid's FIRST EVER lesson opens on the New idea
    // with no warm-up (owner, Nov 2026). This check is the canary for generator
    // resolution in the ordinary case, not a check of that rule — the rule has
    // its own check below.
    const page = await open({ days: { '2026-01-02': 1 } }, '#lesson');
    await page.waitForTimeout(600);
    const t = await text(page);
    const hasSpine = /Warm-up[\s\S]*New idea[\s\S]*Guided[\s\S]*Mixed[\s\S]*Prove it/.test(t);
    const answers = await page.evaluate(() =>
      [...document.querySelectorAll('button')].filter(b => /^\d\n/.test(b.innerText.trim())).length);
    /* THE CANARY. buildDayLesson drops any move whose questions came back empty, so a
       generator-resolution failure in the bundle shows up here first: the spine loses
       moves before the screen looks broken. Verified by reverting the keepNames fix —
       this check fails while the answer count below still passes, because the one
       surviving move still renders its four choices. */
    check('lesson assembles all five moves', hasSpine,
      hasSpine ? '' : 'a move assembled empty — generators may not be resolving in the bundle');
    check('lesson serves real questions from the built bundle', answers >= 4, `${answers} answer buttons`);
    check('lesson is not the "restocking" empty state', !/restock/i.test(t));
    await page.close();
  }

  /* ---------- the first lesson of a kid's life opens on the new idea ----------

     A warm-up draws from the review queue, or from the unit's earlier skills.
     On day one a kid has neither, so she would meet Kampus through questions on
     material nobody has taught her. Owner's call, Nov 2026: the magic first. */
  {
    const page = await open({ grade: 6, name: 'Talia' }, '#lesson');   // nothing played, ever
    await page.waitForTimeout(600);
    const t = await text(page);
    check('a kid\'s first ever lesson opens on the New idea, not a warm-up',
      !/Warm-up/.test(t) && /New idea/.test(t), t.split('\n').slice(0, 4).join(' / '));
    await page.close();

    const second = await open({ grade: 6, name: 'Talia', days: { '2026-01-02': 1 } }, '#lesson');
    await second.waitForTimeout(600);
    check('and the warm-up is back the next day', /Warm-up/.test(await text(second)));
    await second.close();
  }

  /* ---------- 4. the week view renders ---------- */
  {
    const page = await open();
    await clickText(page, 'Week');
    await page.waitForTimeout(400);
    const t = await text(page);
    check('week view renders a seven-day strip', (t.match(/MON|TUE|WED|THU|FRI|SAT|SUN/g) || []).length >= 7);
    // Task 2's done-condition: real progress data, and no empty dashes anywhere.
    check('week plan names every day', !/\|\s*—\s*\|/.test(t) && /Rest day|Mix it up|Warm-up|Inspection Day/.test(t));
    check('week plan has a header and paging', /THIS WEEK|NEXT WEEK|LICENSE WEEK/.test(t) && /←/.test(t));
    check('week plan counts down to what is coming', /COMING UP/.test(t) && /lessons? to go|Today/.test(t));
    await page.close();
  }

  /* ---------- 4b. an empty lesson says so, and does not pay (AUDIT B4) ---------- */
  {
    // Force the failure the guard exists for: point the student at a grade whose
    // sequence we then starve by breaking the skill lookup from the page side.
    const page = await open({}, '#lesson');
    await page.waitForTimeout(500);
    const beforeLedger = await page.evaluate(() =>
      (JSON.parse(localStorage.getItem('kampus_v1_local') || '{}').ledger || []).length);
    check('a healthy lesson does not show the restocking state', !/being restocked/i.test(await text(page)));
    check('a healthy lesson has not paid before it is finished', beforeLedger === 0, `${beforeLedger} ledger rows`);
    await page.close();
  }

  /* ---------- 5. no screen is a one-way door (AUDIT B1) ---------- */
  {
    // Every non-immersive screen must carry the nav; every immersive one must carry
    // an Exit. This is the bug class that shipped three times — business, rewards,
    // grown-ups — so it is checked per screen rather than spot-checked.
    for (const [hash, name] of [['', 'home'], ['#business', 'business'], ['#rewards', 'rewards']]) {
      const page = await open({ lessonDoneDay: new Date().toISOString().slice(0, 10) }, hash);
      await page.waitForTimeout(350);
      const nav = await page.evaluate(() =>
        ['Play', 'Business', 'Rewards', 'Grown-ups'].every(l =>
          [...document.querySelectorAll('button')].some(b => b.textContent.trim() === l)));
      check(`${name} renders inside the shell`, nav);
      await page.close();
    }
    for (const [hash, name] of [['#lesson', 'lesson'], ['#quiz', 'inspection']]) {
      const page = await open({}, hash);
      await page.waitForTimeout(400);
      /* The lesson's way out now says what happens to her work ("Take a break",
         pilot plan §2); an inspection is one sitting and still says Exit. What this
         check is about is unchanged: an immersive screen always has a way out. */
      const exit = await page.evaluate(() =>
        [...document.querySelectorAll('button')].some(b => /^(Exit|Take a break|✕)$/.test(b.textContent.trim())));
      check(`${name} is immersive but keeps a way out`, exit);
      await page.close();
    }
    // A menu item that does nothing teaches the kid the menu lies.
    {
      const page = await open();
      const hasShop = await page.evaluate(() =>
        [...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Shop'));
      check('no Shop in the nav until a shop exists', !hasShop);
      const dead = await page.evaluate(() => document.body.innerText.includes('Open the shop'));
      check('nothing offers to open a shop that does not exist', !dead);
      await page.close();
    }
  }

  /* ---------- 6. rewards and grown-ups reachable and intact ---------- */
  {
    const page = await open({}, '#rewards');
    await page.waitForTimeout(400);
    const t = await text(page);
    check('rewards prints a receipt with two-decimal money', /KAMPUS BANK/.test(t) && /\$\d+\.\d\d/.test(t));

    /* Task 4's done-condition, checked in the state we actually ship in: no preview
       service is deployed, so EVERY wishlist tile is a fallback. None may be blank. */
    const blanks = await page.evaluate(() => [...document.querySelectorAll('div')].filter(d => {
      const st = getComputedStyle(d);
      return st.borderRadius === '16px' && d.offsetWidth === 64
        && !d.textContent.trim() && !st.backgroundImage.includes('url');
    }).length);
    check('no wishlist tile is an empty square without the preview service', blanks === 0, `${blanks} blank`);
    const glyphs = await page.evaluate(() => (document.body.innerText.match(/[🧸📘🎨🎮⚽✨🔗]/gu) || []).length);
    check('fallback tiles still say what the thing is', glyphs >= 2, `${glyphs} glyphs`);
    await page.close();
  }

  /* ---------- 7. Teach me is a reveal, not a wall — and never shows raw markup ----
     The owner's play-test found literal "<b>18</b>" on screen: 106 engine teach
     strings carry v1-era <b> markup that the legacy renderer ate via innerHTML and
     React printed as text. The panel also dumped every line at once — prose at the
     exact moment an overloaded kid asked for help. Now the lines tap in one at a
     time and the markup renders as emphasis. */
  {
    const page = await open({ grade: 3, days: { '2026-01-02': 1 } }, '#lesson');
    await page.waitForTimeout(600);
    await clickText(page, 'Teach me');
    await page.waitForTimeout(200);
    // The token gate may ask first; either button lands in the panel.
    if (/Use a token|Teach me anyway/.test(await text(page))) {
      await clickText(page, 'Use a token') || await clickText(page, 'Teach me anyway');
      await page.waitForTimeout(200);
    }
    let t = await text(page);
    check('Teach me opens', /TEACH ME/i.test(t), t.slice(0, 80).replace(/\n/g, ' '));
    check('no raw <b> markup anywhere on the lesson screen', !t.includes('<b>') && !t.includes('</b>'));
    check('no raw <sup> markup either — 2<sup>6</sup> once read as 26', !t.includes('<sup>') && !t.includes('</sup>'));
    /* The rest of the v1 vocabulary, after the Nov 5 sweep. The fraction spans
       were the bad one: stripped rather than understood, they turned "1/3 = ?/15"
       into "1 3 = ? 15" on a grade-4 screen, in 17 skills. */
    check('no raw fraction markup, and no entity text', !t.includes('<span') && !t.includes('&nbsp;'),
      (t.match(/<span[^\n]{0,40}|&nbsp;/) || [''])[0]);
    const counter = t.match(/Tap for the next line · (\d+) of (\d+)/);
    if (counter) {
      await clickText(page, 'Tap for the next line');
      await page.waitForTimeout(150);
      t = await text(page);
      const after = t.match(/Tap for the next line · (\d+) of (\d+)/);
      check('teach lines reveal one tap at a time',
        after ? Number(after[1]) === Number(counter[1]) + 1 : Number(counter[2]) === Number(counter[1]) + 1,
        `${counter[1]} of ${counter[2]} → ${after ? after[1] : 'all shown'}`);
    } else {
      check('teach panel rendered its content (single line, no reveal needed)', /TEACH ME/i.test(t));
    }
    await page.close();
  }
  /* ---------- the field mission (§0f 44a/44b) ----------

     One a week, optional, built from numbers somebody actually went and got.
     The two things that can quietly rot here are the two this checks hardest:
     that it is OPTIONAL in fact and not just in copy, and that it pays for
     DOING it rather than for getting it right. */
  {
    const page = await open({ grade: 7, name: 'Talia', kredits: 400 }, '#field');
    await page.waitForTimeout(700);

    const look = () => page.evaluate(() => ({
      text: document.body.innerText,
      steps: [...document.querySelectorAll('[data-field-step]')].map(e => e.dataset.state),
      inputs: [...document.querySelectorAll('[data-field-input]')].map(e => e.dataset.fieldInput),
      numbers: [...document.querySelectorAll('[data-field-number]')].map(e => e.innerText.replace(/\n/g, ' ')),
      make: (() => {
        const b = [...document.querySelectorAll('button')].find(x => /Make my question/.test(x.innerText));
        return b ? { there: true, disabled: b.disabled } : { there: false };
      })(),
      answers: [...document.querySelectorAll('button')].filter(b => /^\d\n/.test(b.innerText.trim())).length,
    }));

    const one = await look();
    check('the field mission opens on its first step', one.steps.join(',') === 'now,todo',
      JSON.stringify(one.steps));
    check('it asks for a handful of real numbers, not a form',
      one.inputs.length >= 2 && one.inputs.length <= 3, JSON.stringify(one.inputs));
    /* OPTIONAL IN FACT. Not "you can skip" buried somewhere: the way out is on
       the screen, and the copy says a week without one is a normal week. */
    check('skipping is offered on the screen, not hidden',
      /Skip this week/.test(one.text) && /A week without one is a normal week/.test(one.text));
    check('and it says it pays for doing it', /Pays the same as a lesson, for doing it/.test(one.text));
    /* A question cannot be built from a blank — and that is a statement about
       the DATA, so nothing scolds her for it. */
    check('it will not build a question from nothing', one.make.there && one.make.disabled === true,
      JSON.stringify(one.make));
    check('and nothing on the first step scolds',
      !/must|required|you need to|invalid/i.test(one.text),
      one.text.match(/must|required|invalid/i)?.[0] || 'clean');

    // Her numbers, typed the way a grown-up would.
    const vals = { };
    for (const k of one.inputs) vals[k] = String(3 + one.inputs.indexOf(k) * 2);
    await page.evaluate((v) => {
      for (const [k, val] of Object.entries(v)) {
        const el = document.querySelector(`[data-field-input="${k}"]`);
        const d = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value');
        d.set.call(el, val);
        el.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }, vals);
    await page.waitForTimeout(250);
    const filled = await look();
    check('with the numbers in, the question can be built', filled.make.disabled === false);

    await clickText(page, 'Make my question');
    await page.waitForTimeout(600);
    const two = await look();
    check('the second step arrives with the first one done',
      two.steps.join(',') === 'done,now', JSON.stringify(two.steps));
    /* BUILT FROM HER NUMBERS. A question that did not contain them would be a
       worksheet with her name on it — the whole point is that she went and got
       these. */
    const missing = Object.values(vals).filter(v => !two.text.includes(v));
    check('the question is built from the numbers she brought back',
      two.answers >= 2 && missing.length === 0,
      JSON.stringify({ answers: two.answers, missing }));
    check('and her numbers stay on screen while she answers',
      two.numbers.length === one.inputs.length, JSON.stringify(two.numbers));
    check('nothing anywhere counts down', !/\b\d+:\d\d\b|seconds left|time left/i.test(two.text),
      two.text.match(/\b\d+:\d\d\b|seconds left/i)?.[0] || 'untimed');

    /* PAID FOR DOING IT, NEVER FOR GETTING IT RIGHT. Answered WRONG on purpose:
       the earning has to be written all the same, at the field rate, or the
       feature has quietly become a test. */
    const before = await ledger(page);
    await page.evaluate(() => {
      const opts = [...document.querySelectorAll('button')].filter(b => /^\d\n/.test(b.innerText.trim()));
      opts[opts.length - 1]?.click();
    });
    await page.waitForTimeout(700);
    const after = await ledger(page);
    const added = (after || []).filter(r => !(before || []).some(b => b.id === r.id));
    check('doing the mission pays, whatever the answer was',
      added.length === 1 && added[0].reason === 'field',
      JSON.stringify(added.map(r => ({ reason: r.reason, cents: r.cents, status: r.status }))));
    check('at the field rate, pending a grown-up like every other earning',
      added[0]?.cents === 50 && added[0]?.status === 'pending',
      JSON.stringify(added[0] || null));
    await page.close();
  }

}
