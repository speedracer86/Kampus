/* The §0b layout gallery, desktop and phone.

   POLISH_TASKS Task 1's done-condition is that all four layouts render on both
   widths and that a wrong pick shows the hint WITHOUT blocking. That last clause
   is an ADHD law in disguise — a layout that locks after a wrong tap turns a
   teaching step into a punishment — so it is checked here rather than trusted.

   Builds tests/fixtures/teach-gallery.jsx with esbuild, serves it, drives it.
   Usage: node tests/test_layouts.mjs   (PW_CHROME as in CLAUDE.md) */
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
let PORT = 0;                       // OS-assigned: see test_webapp.mjs
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

/* ---------- the presentation tokens (pilot plan §0) ----------

   Checked here rather than in a unit suite because `packages/ui` is zero-dependency
   by contract — adding a test runner to it to assert four numbers would cost more
   than the numbers are worth — and this is where the library is already tested.
   No browser needed: tokens.js is plain JS.

   These are the rules that cannot be seen by looking at a screenshot. A weight that
   crept to 700, or a secondary grey nudged two shades lighter, looks fine in review
   and quietly breaks the system's two actual promises: hierarchy without bold, and
   a contrast floor for text that informs. */
{
  const t = await import('../packages/ui/src/tokens.js');

  // WCAG relative luminance, so the contrast floor is measured and not eyeballed.
  const lum = (hex) => {
    const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a, b) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  /* CHROMA, not HSL saturation. At near-white lightness HSL divides by a vanishing
     denominator, so #F1F4F8 — seven values of spread across its channels, which is
     the "barely-tinted air" the system asks for — reports 33% "saturated" and looks
     like a colour leak when it is nothing of the sort. Channel spread says how much
     hue is actually present. */
  const chroma = (hex) => {
    const v = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    return (Math.max(...v) - Math.min(...v)) / 255;
  };

  /* "Monochrome interface, colour only ever in content." Greys may be cool, but a
     grey carrying real hue is a colour that escaped into the chrome. */
  /* The threshold has to depend on the role, because the same chroma reads very
     differently by lightness. #D9E6F2 — a plainly blue tint — carries 9.8% channel
     spread, and so does the legitimate mid-grey #8A94A3: on a near-white surface
     that spread is visible as colour, on a mid grey it is not. A single threshold
     loose enough for the grey waves the tint through, which is exactly what a first
     version of this check did. So: surfaces are held tight, text greys less so. */
  const hues = [['surface', 5], ['fill', 5], ['track', 5], ['ink', 5],
    ['secondary', 12], ['muted', 12]]
    .map(([k, max]) => [k, Math.round(chroma(t.air[k]) * 100), max])
    .filter(([, v, max]) => v > max);
  check('the interface palette carries no real colour',
    hues.length === 0, hues.map(([k, v, max]) => `${k} ${v}% chroma (max ${max})`).join(', '));

  /* The floor for any text that informs.

     THE SPEC'S OWN FIGURE DOES NOT MATCH ITS OWN COLOUR. §0 gives this grey as
     `#5B6472` and annotates it "(6.4:1 — the floor for any text that informs)".
     Measured against white it is 5.98:1. The colour is the owner's decision and is
     kept as given; what is asserted here is the floor it genuinely clears — WCAG AA
     for body text — so this check states something true rather than a number copied
     from the brief. #565F6D, five shades down the same hue, measures 6.45:1 if the
     6.4 figure is the one that was meant; that is the owner's call, not a silent fix
     to either the colour or the test. */
  const inform = ratio(t.air.secondary, t.air.surface);
  check('text that informs clears WCAG AA for body copy',
    inform >= 4.5, `${inform.toFixed(2)}:1 — §0 claims 6.4, AA floor 4.5`);
  check('and the primary ink clears it comfortably',
    ratio(t.air.ink, t.air.surface) >= 15, `${ratio(t.air.ink, t.air.surface).toFixed(1)}:1`);
  /* The decorative grey is NOT expected to pass — that is exactly why it is capped
     at labels and meta. Pinned so nobody promotes it to body copy by accident. */
  check('the decorative grey is known not to, and is labelled as decorative',
    ratio(t.air.muted, t.air.surface) < 4.5 && t.AIR_MIN_FUNCTIONAL_PX === 14,
    `${ratio(t.air.muted, t.air.surface).toFixed(2)}:1`);

  /* Hierarchy comes from size and grey, never from weight — enforced in the helper
     rather than trusted at the call site. */
  const heavy = [700, 800, 900].map(w => t.airType(40, w).fontWeight).filter(w => w > 600);
  check('no type style can go heavier than the system allows',
    heavy.length === 0 && t.AIR_MAX_WEIGHT === 600, heavy.join(', '));

  /* The tracking table, at its boundaries, where an off-by-one would live. */
  const want = { 13: '.01em', 14: '0', 17: '-.01em', 24: '-.01em', 28: '-.02em', 40: '-.03em' };
  const wrong = Object.entries(want).filter(([px, v]) => t.tracking(Number(px)) !== v);
  check('tracking follows the size table exactly',
    wrong.length === 0, wrong.map(([px, v]) => `${px}: want ${v}, got ${t.tracking(Number(px))}`).join('; '));

  /* Money must line up in a column, or a parent cannot scan a week of it. */
  check('money is set in tabular numerals',
    t.airNumeral(24).fontVariantNumeric === 'tabular-nums');

  /* Everything interactive is a pill, and a pill is a touch target first. */
  check('everything interactive is a full pill', t.airRadius.pill === 999);
  check('and a pill is big enough to hit', t.PILL_MIN_HEIGHT >= 56, String(t.PILL_MIN_HEIGHT));

  /* "No borders anywhere": separation is light. A border token here would be the
     first step back to strokes. */
  check('the system separates with light, not lines',
    !Object.keys(t.airShadow).some(k => /border|stroke|rule/i.test(k))
    && /rgba\(40,60,90/.test(t.airShadow.card), Object.keys(t.airShadow).join(', '));

  /* The ground is a gradient, so it must be set as `background`. Stated here
     because `backgroundColor` silently flattens it to nothing. */
  check('the ground is air, not flat grey', /linear-gradient/.test(t.air.ground));

  /* Paper is exempt and must stay exempt — a receipt is an object, not interface. */
  check('paper keeps its own material face', /Plex Mono/.test(t.paper.face));
}

const out = await mkdtemp(path.join(tmpdir(), 'kampus-gallery-'));
execFileSync('npx', ['esbuild', 'tests/fixtures/teach-gallery.jsx',
  '--bundle', '--loader:.jsx=jsx', '--format=esm', `--outfile=${path.join(out, 'gallery.js')}`],
  { cwd: ROOT, stdio: 'pipe' });
await writeFile(path.join(out, 'index.html'),
  '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
  '<div id="root"></div><script type="module" src="/gallery.js"></script>');

const server = createServer(async (req, res) => {
  const url = (req.url || '/').split('?')[0];
  try {
    const body = await readFile(path.join(out, url === '/' ? 'index.html' : url));
    res.writeHead(200, { 'Content-Type': url.endsWith('.js') ? 'text/javascript' : 'text/html' });
    res.end(body);
  } catch { res.writeHead(404); res.end('not found'); }
});
await new Promise(r => server.listen(0, r));
PORT = server.address().port;

const browser = await chromium.launch(process.env.PW_CHROME ? { executablePath: process.env.PW_CHROME } : {});
const errors = [];
const LAYOUTS = ['walk', 'faceoff', 'line', 'bar'];

try {
  for (const vp of [{ name: 'desktop', width: 1280, height: 1000 }, { name: 'phone', width: 390, height: 844 }]) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
    page.on('pageerror', e => errors.push(`${vp.name}: ${e.message.slice(0, 160)}`));
    // The fixture ships no favicon; the browser asking for one is not a defect.
    page.on('console', m => { if (m.type() === 'error' && !/favicon|status of 404/.test(m.text())) errors.push(`${vp.name}: ${m.text().slice(0, 160)}`); });
    await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);

    const drawn = await page.evaluate(() => Object.fromEntries(
      [...document.querySelectorAll('section[data-layout]')].map(s => [s.dataset.layout,
        { h: s.offsetHeight, buttons: s.querySelectorAll('button').length }])));
    for (const l of LAYOUTS) {
      const d = drawn[l];
      check(`${vp.name}: the ${l} layout draws something tappable`,
        !!d && d.h > 120 && d.buttons > 0, JSON.stringify(d));
    }
    // Nothing may overflow the viewport sideways — the phone pass is the real test.
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(`${vp.name}: no horizontal overflow`, overflow <= 1, `${overflow}px`);

    /* The placement runner changes shape rather than shrinking: four named
       world cells on desktop, four segments plus one named chip on a phone.
       Four 14px dots with names beside them do not fit 390px, and squeezing
       them is how the bar would become unreadable instead of becoming phone. */
    const pl = await page.evaluate(() => {
      const sec = document.querySelector('section[data-placement="start"]');
      if (!sec) return null;
      const cells = [...sec.querySelectorAll('[data-world-cell]')];
      return { cells: cells.length, named: cells.filter(c => (c.innerText || '').trim()).length,
        text: sec.innerText };
    });
    check(`${vp.name}: the runner shows all four worlds`, pl?.cells === 4, JSON.stringify(pl?.cells));
    if (vp.name === 'phone') {
      check('phone: the worlds are segments, with one named chip, not four labelled cells',
        pl?.named === 0 && /Looking now/.test(pl?.text || '') && /Finding your level/.test(pl?.text || ''),
        `${pl?.named} labelled cells`);
    } else {
      check('desktop: every world cell carries its own name and status',
        pl?.named === 4 && /Up next/.test(pl?.text || ''), `${pl?.named} labelled cells`);
    }
    await page.close();
  }

  /* The clause that matters: a wrong pick explains and lets her carry on. */
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
    page.on('pageerror', e => errors.push(`wrong-pick: ${e.message.slice(0, 160)}`));
    await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);

    // Face-off: pick the dearer bag (card 0 is the 45¢ one).
    const faceoff = await page.evaluate(() => {
      const s = document.querySelector('section[data-layout="faceoff"]');
      s.querySelectorAll('button')[0].click();
      return new Promise(r => setTimeout(() => r({ text: s.innerText, solved: s.dataset.solved }), 120));
    });
    check('a wrong face-off pick shows the step instead of just "wrong"',
      /Here is the step/.test(faceoff.text), faceoff.text.split('\n').pop()?.slice(0, 60));
    check('a wrong face-off pick does not mark the step solved', faceoff.solved === 'no');

    // Bar: overshoot the target, then come back down to it.
    const bar = await page.evaluate(() => {
      const s = document.querySelector('section[data-layout="bar"]');
      const segs = [...s.querySelectorAll('button')];
      segs[segs.length - 1].click();                    // shade everything: over the target
      return new Promise(r => setTimeout(() => r({ text: s.innerText, solved: s.dataset.solved }), 120));
    });
    check('overshooting the bar says so and offers the step', /Too many/.test(bar.text) && /Here is the step/.test(bar.text));
    check('overshooting does not lock the bar', bar.solved === 'no');

    const recovered = await page.evaluate(() => {
      const s = document.querySelector('section[data-layout="bar"]');
      s.querySelectorAll('button')[1].click();          // back down to 2 of 3
      return new Promise(r => setTimeout(() => r(s.dataset.solved), 150));
    });
    check('she can recover from a wrong bar without reloading', recovered === 'yes', recovered);

    // Line: tap a tick that is not the answer, then the one that is.
    const line = await page.evaluate(() => {
      const s = document.querySelector('section[data-layout="line"]');
      s.querySelectorAll('button')[0].click();
      return new Promise(r => setTimeout(() => r({ text: s.innerText, solved: s.dataset.solved }), 120));
    });
    check('a wrong tick on the line shows the step', /Here is the step/.test(line.text), line.text.slice(0, 60));
    check('nothing in the layouts counts down or scolds',
      !/seconds|hurry|too slow|wrong!|locked/i.test(await page.evaluate(() => document.body.innerText)));
    await page.close();
  }

  /* The re-teach panel: the plumbing for Karla's voice, before the scripts exist.

     Two things are worth a test here and nowhere else. The silent panel is what
     ships today and must be untouched by the plumbing. The voiced one proves the
     cue contract on a surface where nothing CAN be solved: a cue highlights the
     row it names, every row stays on screen, and the one control off the panel
     fires on a tap and on nothing else. That last clause is the gating law in the
     direction that nearly shipped broken once already — audio may not block her,
     and it may not advance her either. */
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
    page.on('pageerror', e => errors.push(`reteach: ${e.message.slice(0, 160)}`));
    // Stub Audio: CI is silent, but every play() must still be observable and each
    // "clip" has to end promptly so the sequence advances without real durations.
    await page.addInitScript(() => {
      window.__played = [];
      const Real = window.Audio;
      window.Audio = function (src) {
        const el = new Real();
        let live = false;
        el.play = () => {
          window.__played.push(String(src).replace(location.origin, ''));
          live = true;
          // 200ms, not 20: short enough to keep the suite fast, long enough that a
          // 40ms poll sees each line's cue rather than only the one left standing
          // at the end. The first version of this check sampled after the sequence
          // had finished and would have passed with only the LAST cue firing.
          setTimeout(() => { if (live) { live = false; el.dispatchEvent(new Event('ended')); } }, 200);
          return Promise.resolve();
        };
        el.pause = () => { live = false; };
        return el;
      };
      window.Audio.prototype = Real.prototype;
    });
    await page.goto(`http://localhost:${PORT}/?voice=1`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);

    const read = (sel) => page.evaluate((s) => {
      const el = document.querySelector(s);
      if (!el) return null;
      const go = [...el.querySelectorAll('button')].find(b => /fresh ones/.test(b.innerText));
      return {
        text: el.innerText,
        rows: el.querySelectorAll('[data-reteach-row]').length,
        lit: [...el.querySelectorAll('[data-reteach-row]')].filter(r => r.dataset.lit === 'yes')
          .map(r => Number(r.dataset.reteachRow)),
        goDisabled: go ? go.disabled : null,
        litTitle: el.querySelector('[data-reteach-title]')?.dataset.lit,
        continued: window.__continued,
      };
    }, sel);

    const silent = await read('section[data-reteach="silent"]');
    check('an unscripted re-teach panel still renders its rows', silent?.rows === 3, JSON.stringify(silent?.rows));
    /* §0c: the bar is there whether or not the bank scripted this panel — an
       unscripted one still reads its title aloud. What it must NOT have is the
       old Again / Unmute chrome, which the bar replaced. */
    check('an unscripted panel still gets the voice bar, and none of the old chrome',
      /Slower/.test(silent?.text || '') && /Quiet/.test(silent?.text || '')
      && !/\bAgain\b/.test(silent?.text || '') && !/Unmute/.test(silent?.text || ''),
      (silent?.text || '').split('\n').slice(-2).join(' / '));
    check('nothing is highlighted when there is no script', silent?.lit.length === 0, JSON.stringify(silent?.lit));

    const voiced = await read('section[data-reteach="voiced"]');
    check('a scripted re-teach panel shows the spoken lines as text',
      /Look at the bottom row first/.test(voiced?.text || ''));
    check('and offers the same bar as the teach steps — a disc, Slower, Quiet',
      /Slower/.test(voiced?.text || '') && /Quiet/.test(voiced?.text || '')
      && !/\bAgain\b/.test(voiced?.text || ''));
    check('the way off the panel is live before a single clip plays', voiced?.goDisabled === false,
      voiced?.goDisabled === false ? 'enabled' : 'DISABLED');

    // Replay from the top and watch it, rather than reading the state it settles
    // in: the script is prompt → row.1 → row.2, and the order is the contract.
    await page.evaluate(() =>
      document.querySelector('section[data-reteach="voiced"] [data-voice-play]')?.click());
    const during = [];
    for (let i = 0; i < 20; i++) {
      during.push(await read('section[data-reteach="voiced"]'));
      await page.waitForTimeout(40);
    }
    // Each distinct highlight, in the order it first appeared: 'title' for the
    // prompt cue, then the row numbers.
    const seq = [];
    for (const d of during) {
      const mark = d?.litTitle === 'yes' ? 'title' : (d?.lit?.[0] ?? null);
      if (mark !== null && mark !== seq[seq.length - 1]) seq.push(mark);
    }
    check('the cues highlight what they name, in the order Karla says them',
      JSON.stringify(seq) === JSON.stringify(['title', 1, 2]), `saw ${JSON.stringify(seq)}`);
    check('one highlight at a time, never two',
      during.every(d => (d?.lit.length || 0) + (d?.litTitle === 'yes' ? 1 : 0) <= 1),
      JSON.stringify(during.map(d => [d?.litTitle, d?.lit])));
    check('every row stays on screen while she listens — a cue highlights, it does not reveal',
      during.every(d => d?.rows === 3), JSON.stringify(during.map(d => d?.rows)));
    check('the clips that played are this panel\'s clips',
      (await page.evaluate(() => window.__played)).every(c => c.includes('/voice/fake/')),
      (await page.evaluate(() => window.__played)).slice(0, 2).join(', '));

    const after = await read('section[data-reteach="voiced"]');
    check('audio never gates: the way off the panel was never disabled',
      during.every(d => d?.goDisabled === false) && after?.goDisabled === false,
      JSON.stringify(during.map(d => d?.goDisabled)));
    check('audio never advances her either: nothing moved on without a tap',
      after?.continued === 0, `onContinue fired ${after?.continued} times`);

    // Quiet, the control a kid who cannot bear the voice will reach for.
    await page.evaluate(() =>
      document.querySelector('section[data-reteach="voiced"] [data-voice-pill="quiet"]')?.click());
    await page.waitForTimeout(60);
    await page.evaluate(() => { window.__played.length = 0; });
    await page.waitForTimeout(300);
    const quiet = await read('section[data-reteach="voiced"]');
    check('Quiet stops the voice and nothing plays after it',
      (await page.evaluate(() => window.__played)).length === 0,
      (await page.evaluate(() => window.__played)).join(', '));
    check('Quiet does not take the way off the panel with it',
      quiet?.goDisabled === false && quiet?.rows === 3, JSON.stringify(quiet));

    // And the tap itself still works, which is the whole point of the panel.
    await page.evaluate(() => [...document.querySelectorAll('section[data-reteach="voiced"] button')]
      .find(b => /fresh ones/.test(b.innerText))?.click());
    await page.waitForTimeout(60);
    check('a tap on it moves her on', (await page.evaluate(() => window.__continued)) === 1,
      String(await page.evaluate(() => window.__continued)));
    await page.close();
  }

  /* rich() and plainSpeech(): the screen and the voice, on the same strings. */
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
    page.on('pageerror', e => errors.push(`rich: ${e.message.slice(0, 160)}`));
    await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(200);

    const seen = await page.evaluate(() => {
      const cases = [...document.querySelectorAll('[data-rich-case]')];
      return {
        n: cases.length,
        text: cases.map(c => c.innerText),
        sups: cases.map(c => c.querySelectorAll('sup').length),
        brs: cases.map(c => c.querySelectorAll('br').length),
        bolds: cases.map(c => c.querySelectorAll('strong').length),
        plain: window.__plain, want: window.__plainWant,
      };
    });

    check('the markup cases rendered at all', seen.n === 10, `${seen.n} cases`);
    check('a superscript becomes a real <sup> element, not flat digits',
      seen.sups[0] === 1 && seen.sups.filter(Boolean).length >= 3, JSON.stringify(seen.sups));
    check('no tag is ever printed as text', !seen.text.join(' ').includes('<'),
      seen.text.find(x => x.includes('<')) || 'none');
    const bolded = seen.text.findIndex(t => /is the one to beat/.test(t));
    check('a bolded exponent keeps BOTH the bold and the superscript',
      seen.bolds[bolded] === 1 && seen.sups[bolded] === 1, `strong ${seen.bolds[bolded]}, sup ${seen.sups[bolded]}`);
    check('an unknown tag is dropped, not shown', seen.text.at(-1) === 'Nothing special here.', seen.text.at(-1));
    /* The sweep's findings (owner's order, Nov 5). Each of these was leaking in
       the live product: a stacked fraction rendered as "13", &nbsp; as five
       literal characters, and <br> as nothing at all — joining two sentences. */
    const flat = (t) => String(t).replace(/\u00A0/g, ' ');
    check('a stacked fraction reads as a fraction, not two joined digits',
      flat(seen.text[1]).startsWith('1/3') && flat(seen.text[1]).includes('?/15'), seen.text[1]);
    check('&nbsp; is a space, not five characters on screen',
      !seen.text.join(' ').includes('&nbsp;') && !seen.text.join(' ').includes('&'),
      seen.text.find(x => x.includes('&')) || 'none');
    check('<br> breaks the line instead of joining the sentences',
      seen.brs[3] === 1 && !flat(seen.text[3]).includes('$12.What'), `${seen.brs[3]} <br>, "${flat(seen.text[3]).slice(10, 40)}"`);
    check('bold still survives alongside a break', seen.bolds.at(-2) === 1, String(seen.bolds.at(-2)));
    const wrong = (seen.plain || []).map((got, i) => (got === seen.want[i] ? null : `${i}: "${got}"`)).filter(Boolean);
    check('the voice says "to the", never the flattened number', wrong.length === 0,
      wrong.join(' | ') || seen.plain[1]);

    /* The sweep's timing sources. */
    const rates = await page.evaluate(() => window.__rates);
    check('bands a and b are read to more slowly than the band that asks',
      rates.a === 0.9 && rates.b === 0.9 && rates.c === 1,
      `a ${rates.a}, b ${rates.b}, c ${rates.c}`);
    check('Slower is one number, the same everywhere', rates.slower === 0.75, String(rates.slower));
    check('a kid\'s saved pace beats her band\'s default', rates.savedWins === 0.75, String(rates.savedWins));
    check('and a nonsense saved value falls back to the default', rates.ignoresRubbish === 0.9,
      String(rates.ignoresRubbish));

    const sw = await page.evaluate(() => window.__sweep);
    check('a line splits into its words', sw.nWords === 11, `${sw.nWords} words`);
    check('word starts rise through the line', sw.startsRise);
    check('a longer word gets a longer slice of the clip', sw.longerWordGetsLongerSlice);
    check('exact timings are used when the manifest has them', sw.exactUsed, JSON.stringify(sw.exactUsed));
    check('timings that do not match the words are refused, not stretched', sw.mismatchRefused);
    check('without a duration nothing is swept rather than guessed', sw.noDuration === -1, String(sw.noDuration));
    check('exact timings need no duration', sw.exactIgnoresDuration === 2, String(sw.exactIgnoresDuration));
    check('the first word is held at t=0 and the last at the end',
      sw.firstWord === 0 && sw.lastWord === sw.nWords - 1, `${sw.firstWord} … ${sw.lastWord}`);
    check('the held word never goes backwards', sw.monotonic);
    await page.close();
  }

  /* ---------- the worked animation stage (§0c) ---------- */
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
    page.on('pageerror', e => errors.push(String(e)));
    await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(900);          // long enough for every move to land

    const read = (kind) => page.evaluate((k) => {
      const sec = document.querySelector(`section[data-stage="${k}"]`);
      if (!sec) return null;
      const svg = sec.querySelector('svg');
      const texts = [...svg.querySelectorAll('text')]
        .map(t => ({ ch: t.textContent, x: Number(t.getAttribute('x')), op: Number(getComputedStyle(t).opacity) }));
      const circle = svg.querySelector('circle');
      const rects = [...svg.querySelectorAll('rect')]
        .map(r => ({ x: Number(r.getAttribute('x')), w: Number(r.getAttribute('width')),
          fill: getComputedStyle(r).fill }));
      const readout = [...sec.querySelectorAll('div')]
        .find(d => d.children.length === 0 && /=/.test(d.innerText));
      return { landed: svg.dataset.landed, texts, rects, label: svg.getAttribute('aria-label'),
        dot: circle ? { cx: Number(circle.getAttribute('cx')), fill: getComputedStyle(circle).fill } : null,
        readout: readout ? { text: readout.innerText, op: Number(getComputedStyle(readout).opacity) } : null,
        watch: !!sec.querySelector('[data-watch]') };
    }, kind);

    const hop = await read('hop');
    check('the decimal hop lands', hop?.landed === 'yes', JSON.stringify(hop?.landed));
    /* The move IS the point travelling: it has to end up left of where it was,
       between different digits, or the animation showed nothing happening. */
    const digits = (hop?.texts || []).filter(t => /\d/.test(t.ch));
    const leftOfDot = digits.filter(t => t.x < (hop?.dot?.cx ?? 0)).length;
    check('the point ends up one place left, not where it started',
      leftOfDot === 1 && digits.length >= 3, `${leftOfDot} digit(s) left of the point`);
    /* "$64.00 x 10%" is "$6.40", not "$6.400": the spare zero goes. */
    check('the spare trailing zero is dropped, not left behind',
      digits.filter(t => t.op === 0).length === 1,
      digits.map(t => `${t.ch}:${t.op}`).join(' '));
    check('and the money mark is not treated as a digit that moves',
      (hop?.texts || []).some(t => t.ch === '$' && t.x === 0));

    const split = await read('split');
    check('the split opens one bar into two', (split?.rects || []).length === 2
      && split.rects[1].x > split.rects[0].x + split.rects[0].w, JSON.stringify(split?.rects));
    check('and the half she is not using greys out, rather than vanishing',
      split?.rects?.[1].fill === 'rgb(230, 234, 238)', split?.rects?.[1].fill);

    const join = await read('join');
    check('the join closes the gap and turns the bar green',
      join?.rects?.every(r => r.fill === 'rgb(46, 124, 70)')
      && join.rects[1].x <= join.rects[0].w, JSON.stringify(join?.rects));

    /* The readout is the CONSEQUENCE of the move, so it may not be there before
       it. Checked after the landing, when it must be. */
    for (const k of ['hop', 'split', 'join']) {
      const st = await read(k);
      check(`${k}: the readout arrives with the landing`, st?.readout?.op === 1,
        JSON.stringify(st?.readout));
      check(`${k}: it offers to play it again`, st?.watch === true);
      // A screen reader gets the move as a sentence, not as a box of shapes.
      check(`${k}: the move says what it is`, /becomes/.test(st?.label || ''), st?.label);
    }

    /* NOTHING WAITS ON IT, and reduced motion HOLDS rather than crawling: the
       move is shown finished, with the readout already there. */
    const still = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
    await still.emulateMedia({ reducedMotion: 'reduce' });
    await still.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' });
    await still.waitForTimeout(250);
    const held = await still.evaluate(() => {
      const sec = document.querySelector('section[data-stage="hop"]');
      const svg = sec.querySelector('svg');
      const readout = [...sec.querySelectorAll('div')]
        .find(d => d.children.length === 0 && /=/.test(d.innerText));
      const moving = [...sec.querySelectorAll('*')]
        .filter(el => (getComputedStyle(el).transition || '').match(/\b0?\.\d+s|\b[1-9]\d*s/)).length;
      return { landed: svg.dataset.landed, readout: readout ? Number(getComputedStyle(readout).opacity) : null, moving };
    });
    check('reduced motion shows the move already made, with no transitions left',
      held?.landed === 'yes' && held?.readout === 1 && held?.moving === 0, JSON.stringify(held));
    await still.close();
    await page.close();
  }

  /* ---------- the placement check (§0e) ---------- */
  {
    const page = await browser.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    await page.setViewportSize({ width: 1340, height: 1000 });
    await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' });

    const read = (sel) => page.evaluate((s) => {
      const el = document.querySelector(s);
      if (!el) return null;
      const cells = [...el.querySelectorAll('[data-world-cell]')]
        .map(c => ({ name: c.dataset.world, status: c.dataset.status }));
      return { text: el.innerText, cells, discs: el.querySelectorAll('[data-voice-play]').length };
    }, sel);

    const start = await read('section[data-placement="start"]');
    check('the runner names all four worlds, not a progress bar',
      start?.cells.length === 4, JSON.stringify(start?.cells));
    check('exactly one world is being looked at, the rest are waiting',
      start?.cells.filter(c => c.status === 'looking').length === 1
      && start?.cells.filter(c => c.status === 'next').length === 3,
      JSON.stringify(start?.cells.map(c => c.status)));
    check('the check says untimed where a test would put a clock',
      /Untimed/.test(start?.text || ''));
    /* The ONLY way out, and never a score, a mark, a tally or money — the four
       things that would turn a start line into an exam. */
    check('the only way out is Exit', /Exit/.test(start?.text || '')
      && !/Today|Business|Grades|Rewards/.test(start?.text || ''));
    check('no score, no tally, no money on the runner',
      !/\$\d/.test(start?.text || '') && !/\b\d+\s*(of|out of)\s*\d+\b/i.test(start?.text || '')
      && !/score|right so far|correct/i.test(start?.text || ''),
      (start?.text || '').match(/\$\d[^\n]*|\b\d+\s*(of|out of)\s*\d+\b/i)?.[0] || '');
    check('the question is read by one voice bar, in the sheet', start?.discs === 1,
      String(start?.discs));

    const mid = await read('section[data-placement="midway"]');
    check('settled worlds read Found, and the search moves on',
      mid?.cells.filter(c => c.status === 'found').length === 2
      && mid?.cells.filter(c => c.status === 'looking').length === 1,
      JSON.stringify(mid?.cells.map(c => c.status)));

    const res = await read('section[data-placement="result"]');
    check('the result names the world she is ahead in',
      /already ahead in The Market/.test(res?.text || ''),
      (res?.text || '').split('\n').slice(0, 9).join(' / '));
    check('a world above her grade is tagged Ahead, one below Starts earlier',
      /Ahead/.test(res?.text || '') && /Starts earlier/.test(res?.text || ''));
    check('and the grade reads as a start line, not a mark',
      /That is where your lessons begin, not a mark/.test(res?.text || ''));
    check('no score, no percentage, no money on the result',
      !/\$\d/.test(res?.text || '') && !/%/.test(res?.text || '')
      && !/score|out of/i.test(res?.text || ''),
      (res?.text || '').match(/\$\d[^\n]*|%|out of/i)?.[0] || '');

    /* A kid level across all four has no world to be ahead in, and the first
       thing this screen says may not be invented. */
    const level = await read('section[data-placement="level"]');
    check('a level result names no world it cannot name',
      /level across all four/.test(level?.text || '') && !/already ahead in/.test(level?.text || ''),
      (level?.text || '').split('\n').slice(0, 8).join(' / '));
    check('and tags nothing Ahead or Starts earlier when she is level',
      !/Ahead/.test(level?.text || '') && !/Starts earlier/.test(level?.text || ''));

    /* Kampus starts at grade 3. A kid placed there has nothing below her, and
       the footer may not offer her a review shelf that does not exist. */
    const floor = await read('section[data-placement="floor"]');
    check('a kid at the floor is not promised a review shelf she does not have',
      !/Everything below/.test(floor?.text || '') && /where Kampus begins/.test(floor?.text || ''),
      (floor?.text || '').split('\n').slice(-3).join(' / '));
    await page.close();
  }

  /* ---------- the genuine finish (pilot plan §2) ---------- */
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
    page.on('pageerror', e => errors.push(`finish: ${e.message.slice(0, 160)}`));
    await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);

    const read = (sel) => page.evaluate((s) => {
      const el = document.querySelector(s);
      if (!el) return null;
      return {
        text: el.innerText,
        buttons: [...el.querySelectorAll('button')].map(b => b.innerText.trim()),
        done: window.__finishDone,
        again: window.__finishAgain,
      };
    }, sel);

    const both = await read('section[data-finish="both"]');
    const learned = await read('section[data-finish="learned-only"]');
    const bare = await read('section[data-finish="bare"]');

    /* The sentence the screen exists for. A kid who has learned that stopping
       means losing her place needs telling, in words, that it does not. */
    check('every finish says she is done for today, and that her work is kept',
      [both, learned, bare].every(f => /done for today/i.test(f?.text || '')
        && /Your work is saved/i.test(f?.text || '')),
      [both, learned, bare].map(f => (f?.text || '').split('\n')[0]).join(' | '));

    check('a finish with both names the order and the skill',
      /Karla/.test(both?.text || '') && /Equal groups/.test(both?.text || ''),
      (both?.text || '').split('\n').slice(0, 4).join(' / '));

    /* NOTHING IS CLAIMED THAT DID NOT HAPPEN. A lesson that touched no order
       knows only what she learned, and congratulating her on an order she never
       filled teaches her the app is not watching — which costs more than the
       sentence gains. */
    check('a finish with no order does not invent one',
      /Equal groups/.test(learned?.text || '') && !/filled/i.test(learned?.text || '')
      && !/order/i.test(learned?.text || ''),
      (learned?.text || '').split('\n').slice(0, 4).join(' / '));

    check('a finish with neither still reads as finished English',
      /finished everything today asked for/i.test(bare?.text || '')
      && !/order/i.test(bare?.text || '') && !/learned/i.test(bare?.text || ''),
      (bare?.text || '').split('\n').slice(0, 4).join(' / '));

    /* "Stopping is as easy as starting": the way out is present on every state,
       and it is the ink pill — never behind the invitation to do more. */
    check('the way out is offered on every finish',
      [both, learned, bare].every(f => (f?.buttons || []).includes('Back to Today')),
      JSON.stringify(both?.buttons));

    check('and nothing has advanced or re-run on its own',
      both?.done === 0 && both?.again === 0, `done ${both?.done} again ${both?.again}`);

    // Stopping actually works, from the first tap, with nothing tapped before it.
    await page.evaluate(() => [...document.querySelectorAll('section[data-finish="both"] button')]
      .find(b => b.innerText.trim() === 'Back to Today')?.click());
    await page.waitForTimeout(80);
    const after = await read('section[data-finish="both"]');
    check('one tap on the way out is enough', after?.done === 1 && after?.again === 0,
      `done ${after?.done} again ${after?.again}`);
    await page.close();
  }

  /* ---------- signing in from Grown-ups (pilot plan §6) ---------- */
  {
    const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
    page.on('pageerror', e => errors.push(`signin: ${e.message.slice(0, 160)}`));
    await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);

    const read = (sel) => page.evaluate((s) => {
      const el = document.querySelector(s);
      if (!el) return null;
      return {
        text: el.innerText,
        buttons: [...el.querySelectorAll('button')].map(b => b.innerText.trim()),
        panel: !!document.querySelector(`${s} [data-signin], ${s} + [data-signin]`),
        signedOut: window.__signedOut,
        linksSent: window.__linksSent,
        codes: [...(window.__codesTried || [])],
      };
    }, sel);
    const click = (sel, label) => page.evaluate(({ s, l }) => {
      const b = [...document.querySelectorAll(`${s} button`)].find(x => x.innerText.trim() === l);
      if (b) { b.click(); return true; } return false;
    }, { s: sel, l: label });

    const out = await read('section[data-account="out"]');
    check('a parent who is not signed in is offered a way in',
      (out?.buttons || []).includes('Sign in'), JSON.stringify(out?.buttons));

    /* THE BUG, pinned. Sign in must not run sign-out. */
    await click('section[data-account="out"]', 'Sign in');
    await page.waitForTimeout(100);
    const opened = await read('section[data-account="out"]');
    check('tapping Sign in does not sign anyone out', opened?.signedOut === 0,
      `signedOut ${opened?.signedOut}`);
    check('and it opens somewhere to actually sign in',
      /you@example.com|Email me a link/.test(opened?.text || ''),
      (opened?.text || '').split('\n').slice(0, 5).join(' / '));

    const inRow = await read('section[data-account="in"]');
    check('a signed-in parent is named, and offered the way out',
      /parent@example.com/.test(inRow?.text || '') && (inRow?.buttons || []).includes('Sign out'),
      JSON.stringify(inRow?.buttons));
    await click('section[data-account="in"]', 'Sign out');
    await page.waitForTimeout(100);
    check('and signing out is the only thing that signs out',
      (await read('section[data-account="in"]'))?.signedOut === 1);

    /* With sync off there is no link and no code, so the row must not offer a
       sign-in that cannot happen — the mock this file's header used to describe. */
    const local = await read('section[data-account="local"]');
    check('sync off offers no sign-in it cannot honour',
      !(local?.buttons || []).includes('Sign in') && /on its own/.test(local?.text || ''),
      JSON.stringify(local?.buttons));

    /* ---- the code itself ---- */
    const codeSel = 'section[data-code="bare"]';
    const before = await read(codeSel);
    check('the code box is closed until asked for',
      !(before?.text || '').includes('six digits') && /Have a code/.test(before?.text || ''),
      (before?.text || '').slice(0, 80));

    await page.evaluate((s) => document.querySelector(`${s} [data-code-open]`)?.click(), codeSel);
    await page.waitForTimeout(80);

    // A short code must not be sendable: six digits is the contract.
    const typed = async (v) => page.evaluate(({ s, val }) => {
      const i = document.querySelector(`${s} [data-code-input]`);
      Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(i, val);
      i.dispatchEvent(new Event('input', { bubbles: true }));
    }, { s: codeSel, val: v });

    await typed('123');
    await page.waitForTimeout(60);
    const short = await page.evaluate((s) => {
      const b = [...document.querySelectorAll(`${s} button`)].find(x => /Sign in with code/.test(x.innerText));
      return { disabled: b?.disabled, codes: [...(window.__codesTried || [])] };
    }, codeSel);
    check('three digits cannot be submitted', short?.disabled === true && short.codes.length === 0,
      JSON.stringify(short));

    // A wrong code explains and KEEPS the digits — retyping six to learn it
    // expired is the kind of small cruelty this product does not do.
    await typed('222222');
    await page.waitForTimeout(60);
    await click(codeSel, 'Sign in with code');
    await page.waitForTimeout(150);
    const wrong = await page.evaluate((s) => ({
      why: document.querySelector(`${s} [data-code-why]`)?.innerText || '',
      value: document.querySelector(`${s} [data-code-input]`)?.value,
      codes: [...(window.__codesTried || [])],
    }), codeSel);
    check('a wrong code says what to do next', /expire|did not work/i.test(wrong?.why || ''), wrong?.why);
    check('and does not wipe what was typed', wrong?.value === '222222', wrong?.value);
    check('the code reached the verifier, not just the UI',
      (wrong?.codes || []).includes('222222'), JSON.stringify(wrong?.codes));

    /* THE CONFIG-DRIFT GUARD. The project's OTP length lives in a dashboard, not in
       this repo, and it was 8 while this input truncated at 6 — so the real code
       from the real email lost two digits and the parent was told she had mistyped.
       Nothing here can see that setting; what it can do is refuse to throw digits
       away. An eight-digit code must survive intact. */
    await typed('71333787');
    await page.waitForTimeout(60);
    const long = await page.evaluate((sel) => ({
      value: document.querySelector(`${sel} [data-code-input]`)?.value,
      can: !([...document.querySelectorAll(`${sel} button`)]
        .find(x => /Sign in with code/.test(x.innerText))?.disabled),
    }), codeSel);
    check('a code longer than six digits is not truncated', long?.value === '71333787', long?.value);
    check('and it can still be submitted', long?.can === true, String(long?.can));

    await typed('111111');
    await page.waitForTimeout(60);
    await click(codeSel, 'Sign in with code');
    await page.waitForTimeout(150);
    const good = await page.evaluate((s) => ({
      ok: document.querySelector(`${s} [data-code-ok]`)?.innerText || '',
      why: document.querySelector(`${s} [data-code-why]`)?.innerText || '',
    }), codeSel);
    check('a good code signs this device in', /Signed in on this device/.test(good?.ok || ''), good?.ok);
    check('and the earlier failure is gone', good?.why === '', good?.why);
    await page.close();
  }

  /* ---- her company (pilot plan §1) -----------------------------------------
     Read off the rendered page, because the laws here are about what she SEES: that
     the goal sentence carries no number, that the order says available, and that
     waving it off gets a cheerful answer rather than a sigh. */
  {
    const page = await browser.newPage();
    await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);

    const badge = await page.evaluate(() => document.querySelector('[data-stand-badge-case] [data-stand-badge]')?.innerText || '');
    check('her stand wears her own name', /Talia/.test(badge), badge);

    const mark = await page.evaluate(() => {
      const m = document.querySelector('[data-stand-badge-case] [data-stand-mark]');
      return m ? { logo: m.dataset.standMark, palette: m.dataset.palette, bg: getComputedStyle(m).backgroundColor } : null;
    });
    check('and the mark and colour she picked', mark?.logo === 'wedge' && mark?.palette === 'mint', JSON.stringify(mark));
    check('her colour is actually coloured — the one place content colour is allowed',
      mark?.bg && mark.bg !== 'rgba(0, 0, 0, 0)' && mark.bg !== 'rgb(255, 255, 255)', mark?.bg);

    const goal = await page.evaluate(() => {
      const el = document.querySelector('[data-goal-case] [data-goal-sentence]');
      return { text: el?.innerText || '', slots: el?.querySelectorAll('[data-goal-slot]').length || 0 };
    });
    check('the goal reads as one sentence', /I'm building .* so I can add .* to my stand\./.test(goal.text.replace(/\n/g, ' ')), goal.text.slice(0, 90));
    check('with two filled-in slots', goal.slots === 2, String(goal.slots));
    /* THE LAW. A number in this sentence turns every session into a measurement
       against it, and a kid behind her own goal has the exact feeling the product
       exists to prevent. */
    check('and no number anywhere in it', !/\d/.test(goal.text.split('Pick one')[0]), goal.text.split('Pick one')[0]);
    check('no deadline or shortfall language', !/%|left|to go|by |deadline|target/i.test(goal.text.split('Pick one')[0]), goal.text.slice(0, 80));

    const order = await page.evaluate(() => {
      const el = document.querySelector('[data-order-case] [data-waiting-order]');
      return { status: el?.dataset.status, word: el?.querySelector('[data-order-word]')?.innerText, text: el?.innerText || '' };
    });
    check('her order is available', order?.status === 'available', order?.status);
    check('and says so in the word she reads', /available/i.test(order?.word || ''), order?.word);
    check('never pending', !/pending/i.test(order?.text || ''), order?.text?.slice(0, 60));

    /* Direct mode: the character goes, the maths stays. */
    /* textContent, not innerText: innerText reflects RENDERED text and collapses to
       almost nothing for these nested cards in headless layout, which made this read
       "FROM KARLA" while the ticket was on the page the whole time. */
    const direct = await page.evaluate(() => [...document.querySelectorAll('[data-order-case] [data-waiting-order]')]
      .map(e => e.textContent).join(' | '));
    check('direct mode drops the character and keeps the order', /Order ticket/.test(direct) && /2 lemonades/.test(direct), direct.slice(0, 90));

    await page.click('[data-order-case] [data-order-dismiss]');
    await page.waitForTimeout(150);
    const reply = await page.evaluate(() => document.querySelector('[data-order-case] [data-order-reply]')?.innerText || '');
    check('one tap waves it off', reply.length > 0, reply);
    check('and the answer is cheerful, with no reason asked',
      /I'll be around/.test(reply) && !/sure|why|sorry|next time/i.test(reply), reply);

    /* Skipping is a real answer, offered at every step. */
    const skip = await page.evaluate(() => !!document.querySelector('[data-business-setup] [data-setup-skip]'));
    check('setup can be skipped from the first step', skip === true, String(skip));
    await page.click('[data-business-setup] [data-setup-skip]');
    await page.waitForTimeout(150);
    const after = await page.evaluate(() => window.__standDone);
    check('and skipping is recorded as an answer, not as nothing', after === 'skipped', String(after));

    await page.close();
  }

  /* ---- the founder's dashboard (pilot plan §5) ------------------------------
     Read off the rendered page, because every law here is about what a founder
     SEES: that the two session counts sit side by side with no verdict between
     them, that a blank box reads as blank rather than zero, that no outcome is
     scored, and that a redemption too recent to judge says so. */
  {
    const page = await browser.newPage();
    await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(250);

    /* The question is printed verbatim because it is ASKED verbatim — a founder
       who paraphrases is measuring something different every call. */
    const ask = await page.evaluate(() => document.querySelector('[data-weekly-case] [data-weekly-entry] h3')?.textContent || '');
    check('the who-started-it question is printed as it is asked',
      /Of the days Kampus happened this week — who brought it up\?/.test(ask), ask.slice(0, 70));

    const buckets = await page.evaluate(() => [...document.querySelectorAll('[data-weekly-case] [data-week-field^="initiation."]')]
      .map(e => e.dataset.weekField.split('.')[1]));
    check('all five buckets, in the sheet order',
      buckets.join(',') === 'kid_initiated,given_a_choice,routine,parent_directed,negotiated', buckets.join(','));

    /* THE RULING, as the founder meets it. */
    const sessions = await page.evaluate(() => {
      const root = document.querySelector('[data-weekly-case]');
      return {
        parent: root.querySelector('[data-week-field="sessions"]')?.value,
        app: root.querySelector('[data-app-sessions]')?.textContent.trim(),
        text: root.textContent,
      };
    });
    check('the parent count and the app count both appear', sessions.parent === '3' && sessions.app === '6',
      `parent ${sessions.parent} · app ${sessions.app}`);
    check('and nothing calls the gap a problem',
      !/discrepanc|mismatch|conflict|incorrect|should match|⚠/i.test(sessions.text || ''),
      (sessions.text || '').slice(0, 60));
    check('the app count is read-only — it is a record, not a correction',
      sessions.app === '6' && !/input/i.test(await page.evaluate(() =>
        document.querySelector('[data-weekly-case] [data-app-sessions]')?.innerHTML || '')), sessions.app);

    const started = await page.evaluate(() => document.querySelector('[data-weekly-case] [data-self-started]')?.textContent || '');
    check('self-started reads as a count, not a percentage', /2 of 3/.test(started) && !/%/.test(started), started.trim().slice(0, 60));

    /* Six answers and not one of them scored. */
    const outcomes = await page.evaluate(() => [...document.querySelectorAll('[data-weekly-case] [data-irl-pick]')]
      .map(e => e.dataset.irlPick));
    check('six IRL outcomes offered', outcomes.length === 6, outcomes.join(','));
    const irlText = await page.evaluate(() => document.querySelector('[data-weekly-case]')?.textContent || '');
    check('none of them is scored or praised',
      !/\bfail|\bpass\b|well done|great job|incomplete|missed\b/i.test(irlText), 'clean');
    check("and couldn't YET keeps its tense", /Couldn’t yet|Couldn't yet/.test(irlText), 'present');

    /* A blank box must read as blank. */
    const blanks = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('[data-families-case] [data-family-row="okafor"] [data-week-cell]')];
      return cells.map(c => ({ n: c.dataset.weekCell, logged: c.dataset.logged, text: c.textContent.trim() }));
    });
    check('a week nobody has called about shows a dash, never a zero',
      blanks.filter(b => b.logged === 'no').every(b => b.text === '—' && b.text !== '0'),
      JSON.stringify(blanks));

    const cohortText = await page.evaluate(() => document.querySelector('[data-cohort-case] [data-cohort]')?.textContent || '');
    check('the cohort keeps both session totals apart',
      /Sessions · parent/.test(cohortText) && /Sessions · app/.test(cohortText), 'both present');
    check('and ranks nobody', !/rank|best|worst|leaderboard|top performer/i.test(cohortText), 'clean');
    check('the three circumstance answers are labelled as not about her',
      (cohortText.match(/not about her/g) || []).length === 3, String((cohortText.match(/not about her/g) || []).length));
    check('a kid quote is carried up whole and attributed',
      /she asked if she could do two/.test(cohortText) && /Rivera · week 1/.test(cohortText), 'verbatim');

    /* Redemptions: a shape, and an honest one about its own age. */
    const red = await page.evaluate(() => {
      const el = document.querySelector('[data-redemption-case] [data-redemption]');
      return { cameBack: el?.dataset.cameBack, settled: el?.dataset.settled,
        cells: el?.querySelectorAll('[data-cell]').length, text: el?.textContent || '' };
    });
    check('a redemption shows seven days either side', red.cells === 15, String(red.cells));
    check('and says whether she came back', red.cameBack === 'yes' && /came back/.test(red.text), red.text.slice(0, 50));
    check('with no rate attached', !/%|retention|rate/i.test(red.text), red.text.slice(0, 40));

    /* The grown-up confirmation — the claim field_done was never making. */
    const irlOpts = await page.evaluate(() => [...document.querySelectorAll('[data-irl-case] [data-irl-outcome]')]
      .map(e => e.dataset.irlOutcome));
    check('the grown-up is offered all six, not a yes/no', irlOpts.length === 6, irlOpts.join(','));
    await page.click('[data-irl-case] [data-irl-outcome="no_materials"]');
    await page.waitForTimeout(120);
    const after = await page.evaluate(() => ({
      picked: window.__irlPicked,
      said: document.querySelector('[data-irl-case] [data-irl-picked]')?.textContent || '',
    }));
    check('a circumstance answer is logged as given', after.picked === 'no_materials', String(after.picked));
    check('and the reply thanks her without grading anyone',
      /can’t see|can't see/.test(after.said) && !/sorry|next time|try|should/i.test(after.said), after.said.trim());

    await page.close();
  }

  /* ---- the one-thing Home (flag `one_thing_home`) ------------------------
     Read against docs/design-reference/home-one-thing.html. These assert the
     THINGS THAT ARE GONE as hard as the things that are there: the whole claim of
     the screen is that six of seven are absent, and absence is exactly what a
     check forgets to make. */
  {
    const page = await browser.newPage();
    page.on('pageerror', e => errors.push(`one-thing: ${e.message}`));
    await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-case="one-thing-home"]');
    const home = '[data-case="one-thing-home"] ';

    const seen = await page.evaluate((sel) => {
      const root = document.querySelector(sel);
      const q = (s) => root.querySelector(s);
      const txt = (s) => (q(s)?.textContent || '').trim();
      const css = (s, prop) => { const e = q(s); return e ? getComputedStyle(e)[prop] : null; };
      return {
        greeting: txt('[data-greeting]'),
        subline: txt('[data-subline]'),
        kredits: txt('[data-kredits-pill]'),
        label: txt('[data-featured-label]'),
        title: txt('[data-featured-title]'),
        caption: txt('[data-featured-caption]'),
        startText: txt('[data-start-lesson]'),
        startH: q('[data-start-lesson]')?.getBoundingClientRect().height,
        startBg: css('[data-start-lesson]', 'backgroundColor'),
        /* §0's "one primary CTA per screen" is about the CONTENT column. The rail
           spends ink differently and on purpose: the active circle means "where you
           are" and the avatar means "you", neither of which is a call to action. An
           unscoped count found three and called Start a violation — the check was
           wrong, not the screen. Scoped to main, and the rail's two are asserted
           separately above by data-rail-active and data-rail-avatar. */
        inkPills: [...root.querySelectorAll('main button')]
          .filter(b => getComputedStyle(b).backgroundColor === 'rgb(18, 18, 20)').length,
        inkInRail: [...root.querySelectorAll('[data-rail-column] button')]
          .filter(b => getComputedStyle(b).backgroundColor === 'rgb(18, 18, 20)').length,
        segments: root.querySelector('[data-segments]')?.dataset.segments,
        done: root.querySelectorAll('[data-segment="done"]').length,
        todo: root.querySelectorAll('[data-segment="todo"]').length,
        hatched: /repeating-linear-gradient/.test(css('[data-segment="done"]', 'backgroundImage') || ''),
        railLabels: [...root.querySelectorAll('[data-rail-label]')].map(e => e.textContent.trim()),
        railActive: [...root.querySelectorAll('[data-rail]')]
          .filter(e => e.dataset.railActive === '1').map(e => e.dataset.rail),
        avatar: txt('[data-rail-avatar]'),
        steps: [...root.querySelectorAll('[data-path-step]')].map(e => e.textContent.trim()),
        stepNow: [...root.querySelectorAll('[data-path-step]')]
          .filter(e => e.dataset.pathNow === '1').map(e => e.dataset.pathStep),
        pathIsButton: q('[data-path-card]')?.tagName,
        grade: txt('[data-grade-line]'),
        practice: txt('[data-free-practice]'),
        dayOptions: [...root.querySelectorAll('[data-day-option]')].map(e => e.textContent.trim()),
        borders: [...root.querySelectorAll('*')].filter(e => {
          const c = getComputedStyle(e);
          return ['Top', 'Right', 'Bottom', 'Left'].some(side =>
            parseFloat(c[`border${side}Width`]) > 0 && c[`border${side}Style`] !== 'none');
        }).length,
        overweight: [...root.querySelectorAll('*')]
          .filter(e => Number(getComputedStyle(e).fontWeight) > 600).length,
        uppercase: [...root.querySelectorAll('*')]
          .filter(e => getComputedStyle(e).textTransform === 'uppercase').length,
      };
    }, home);

    check('the greeting names her and the time of day', seen.greeting === 'Good morning, Talia.', seen.greeting);
    check('the subline says what today is', /One lesson today/.test(seen.subline), seen.subline);
    check('the bank shows one number, not a stat pair', seen.kredits === '72 Kredits waiting', seen.kredits);
    check('the lesson is the featured card', seen.title === 'Multiplication facts', seen.title);
    check('with its unit named above it', /Today.s lesson · The Market/.test(seen.label), seen.label);
    check('and the step and minutes beneath', /step 2 of 5 · about 17 minutes/.test(seen.caption), seen.caption);

    check('Start is the single ink pill in the content column', seen.inkPills === 1, `${seen.inkPills} ink pills`);
    check('and the rail spends ink only on where-you-are and you', seen.inkInRail === 2, `${seen.inkInRail} in rail`);
    check('Start clears the 56px touch floor', seen.startH >= 56, `${Math.round(seen.startH)}px`);
    check('Start says Start', seen.startText === 'Start', seen.startText);

    check('five segments, one done', seen.segments === '1/5' && seen.done === 1 && seen.todo === 4,
      `${seen.segments} · ${seen.done} done / ${seen.todo} todo`);
    check('a done segment is hatched ink, not a second colour', seen.hatched === true, String(seen.hatched));

    check('the rail labels every circle, always visible', 
      seen.railLabels.join(',') === 'Play,Stand,Bank,Hope', seen.railLabels.join(','));
    check('exactly one rail circle is active', seen.railActive.join(',') === 'play', seen.railActive.join(','));
    check('and the avatar carries her initial', seen.avatar === 'T', seen.avatar);

    check('the path is three steps in order',
      seen.steps.join(' | ') === '1Finish the lesson | 2Open your stand | 3Collect 72 Kredits',
      seen.steps.join(' | '));
    check('with only the current one in ink', seen.stepNow.join(',') === 'lesson', seen.stepNow.join(','));
    /* The board draws the path card as a div. A tappable card with no affordance is
       worse on a kid's primary screen than no tap at all. */
    check('the path card is not a hidden tap target', seen.pathIsButton === 'DIV', seen.pathIsButton);

    check('the grade stack is reduced to one line', /Grade 3 · Unit 1 of 7/.test(seen.grade), seen.grade);
    check('and practice is a link, not a row of worlds', /Free practice instead/.test(seen.practice), seen.practice);
    check('the day-length choice is in the card, beside Start',
      seen.dayOptions.join(',') === 'Quick,Regular,Keep going', seen.dayOptions.join(','));

    /* ---- what must NOT be here ---- */
    const gone = await page.evaluate((sel) => {
      const root = document.querySelector(sel);
      const body = root.textContent;
      return {
        grid: root.querySelectorAll('[data-practice-row]').length,
        week: root.querySelectorAll('[data-week-cell], [data-week-header]').length,
        stack: root.querySelectorAll('[data-grade-card]').length,
        band: root.querySelectorAll('[data-stand-band]').length,
        nav: root.querySelectorAll('nav[data-nav], [data-navbar]').length,
        weekWord: /this week|Kredits this week/i.test(body),
      };
    }, home);
    check('no practice rows on Home', gone.grid === 0, String(gone.grid));
    check('no week view on Home', gone.week === 0 && !gone.weekWord, `${gone.week} cells`);
    check('no grade stack on Home', gone.stack === 0, String(gone.stack));
    check('no separate stand band — the stand is step 2', gone.band === 0, String(gone.band));
    check('no top nav', gone.nav === 0, String(gone.nav));

    check('one-thing Home draws no borders', seen.borders === 0, `${seen.borders} bordered elements`);
    check('one-thing Home spends no weight above 600', seen.overweight === 0, `${seen.overweight} elements`);
    check('one-thing Home shouts nowhere', seen.uppercase === 0, `${seen.uppercase} elements`);

    /* The empty state the board never draws. */
    const empty = await page.evaluate(() => {
      const root = document.querySelector('[data-case="one-thing-empty"]');
      const txt = (s) => (root.querySelector(s)?.textContent || '').trim();
      return { greeting: txt('[data-greeting]'), kredits: txt('[data-kredits-pill]'),
        grade: txt('[data-grade-line]'), steps: [...root.querySelectorAll('[data-path-step]')]
          .map(e => e.textContent.trim()) };
    });
    check('an afternoon greeting says afternoon', empty.greeting === 'Good afternoon, Sam.', empty.greeting);
    check('a new family sees zero, not a blank', empty.kredits === '0 Kredits waiting', empty.kredits);
    check('an unplaced grade reads as a dash, never as grade 0',
      /Grade — · Unit — of —/.test(empty.grade), empty.grade);
    check('and the path still names all three steps', empty.steps.length === 3, String(empty.steps.length));

    await page.close();
  }

  /* ---- the three sheets (sitting 9) --------------------------------------
     Read against docs/design-reference/menu-sheet.html and whats-next-sheet.html.
     The Voice & pace sheet has no board — the owner ruled it in as Hope's landing
     and it is composed from the other two's idiom, so what is checked there is the
     idiom holding, not a pixel.

     THE CHECK THAT COULD NOT BE WRITTEN ANY OTHER WAY is "the sheet does not
     pretend". The gallery hands the voice sheet static props and only logs what it
     emits, so a sheet that forked Slower into local state would light its own row up
     and a sheet that honours one owner cannot. A screenshot of either looks correct;
     only the second is. */
  {
    const page = await browser.newPage();
    page.on('pageerror', e => errors.push(`sheets: ${e.message}`));
    await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' });
    await page.waitForSelector('[data-case="one-thing-home"]');
    const home = '[data-case="one-thing-home"] ';
    const empty = '[data-case="one-thing-empty"] ';

    check('Home opens with no sheet over it',
      (await page.$$('[data-sheet]')).length === 0, 'none open');

    /* Where Start sits, measured three times. A modal must not reflow the screen
       behind it — the usual way this breaks is a scroll lock that removes the
       scrollbar and shifts everything left under a kid's finger. */
    const startBox = async () => JSON.stringify(
      await page.$eval(`${home}[data-start-lesson]`, e => {
        const r = e.getBoundingClientRect();
        /* DOCUMENT coordinates, not viewport. The first version of this check read
           the viewport box and failed because Playwright scrolls the gallery down to
           reach the avatar — a real movement of the page, and not the reflow the
           check is about. A box in document space moves only if the layout does. */
        return [Math.round(r.x + window.scrollX), Math.round(r.y + window.scrollY),
          Math.round(r.width)];
      }));
    const boxBefore = await startBox();

    /* ---- the menu ---- */
    await page.click(`${home}[data-rail-avatar]`);
    await page.waitForSelector(`${home}[data-sheet="menu"]`);
    const boxOpen = await startBox();

    const menu = await page.evaluate((sel) => {
      const root = document.querySelector(sel);
      const panel = root.querySelector('[data-sheet="menu"]');
      const rows = [...panel.querySelectorAll('[data-sheet-row]')];
      const ink = (e) => getComputedStyle(e).backgroundColor === 'rgb(18, 18, 20)';
      return {
        role: panel.getAttribute('role'),
        modal: panel.getAttribute('aria-modal'),
        label: panel.getAttribute('aria-label'),
        titles: rows.map(r => r.querySelector('span > span')?.textContent.trim()),
        subs: rows.map(r => r.querySelector('[data-row-sub]')?.textContent.trim() || ''),
        inkRows: rows.filter(ink).length,
        inkIs: rows.findIndex(ink),
        locks: panel.querySelectorAll('[data-lock]').length,
        tags: [...panel.querySelectorAll('[data-row-tag]')].map(e => e.textContent.trim()),
        hint: root.querySelector('[data-sheet-hint]')?.textContent.trim(),
        hintColor: getComputedStyle(root.querySelector('[data-sheet-hint]')).color,
        scrim: getComputedStyle(root.querySelector('[data-sheet-scrim="menu"]')).backgroundColor,
        focused: document.activeElement === panel,
      };
    }, home);

    check('the avatar opens the rail’s overflow', menu.role === 'dialog' && menu.modal === 'true',
      `${menu.role}/${menu.modal}`);
    check('and it is named for a screen reader', menu.label === 'Where to go', menu.label);
    check('focus lands inside the sheet, not behind it', menu.focused === true, String(menu.focused));
    check('the four places, in the board’s order',
      menu.titles.join(' · ') === 'Play · The Stand · Your Bank · Grown-ups', menu.titles.join(','));
    check('Hope is not one of them — she is not a place',
      !menu.titles.includes('Hope'), menu.titles.join(','));
    check('Play is marked as where she already is',
      /you.re here/.test(menu.subs[0]), menu.subs[0]);
    check('and is the one row spent in ink', menu.inkRows === 1 && menu.inkIs === 0,
      `${menu.inkRows} ink, first at ${menu.inkIs}`);
    check('Grown-ups carries its lock', menu.locks === 1, `${menu.locks} locks`);
    check('the bank row says what is actually in it',
      menu.subs[2] === '$12.12 saved · 3 receipts', menu.subs[2]);
    check('and the stand says it is still shut',
      menu.subs[1] === 'opens after the lesson', menu.subs[1]);
    check('the way out is written down', menu.hint === 'tap anywhere outside to close', menu.hint);
    /* The boards set this line in white, which assumes a dark scrim. Ink at 32% over
       a near-white gradient is not one: white there measures ~2.0:1. A kid's only
       stated way out of a modal is not where the contrast floor gets an exception. */
    check('and is readable against a dim that is not dark',
      menu.hintColor === 'rgb(18, 18, 20)', menu.hintColor);
    check('the dim holds the screen rather than switching it off',
      menu.scrim === 'rgba(18, 18, 20, 0.32)', menu.scrim);
    check('nothing behind the sheet moved when it opened', boxOpen === boxBefore,
      `${boxBefore} -> ${boxOpen}`);
    /* And the scroll is NOT locked, asserted directly rather than inferred from the
       box above — which was the plan until a mutation proved it hollow. Locking the
       body while a sheet is open passed all 238 checks, because this browser draws
       overlay scrollbars: removing the scrollbar costs no width, so nothing reflows
       HERE and everything reflows on a machine with classic scrollbars. A check that
       is right only on the machine it ran on is the kind that gets believed.

       The trade is deliberate. An unlocked background can be scrolled behind the
       dim, which is odd; a lock can shift the whole page sideways under a kid's
       finger mid-tap, which is §0's rule with the most teeth. */
    check('and the page behind is not locked, which is how it would move',
      await page.evaluate(() => getComputedStyle(document.body).overflow) !== 'hidden',
      await page.evaluate(() => getComputedStyle(document.body).overflow));

    /* Out by tapping the scrim — at a corner, because its centre is the panel. */
    await page.click(`${home}[data-sheet-scrim="menu"]`, { position: { x: 10, y: 10 } });
    await page.waitForSelector(`${home}[data-sheet="menu"]`, { state: 'detached' });
    check('tapping outside closes it', (await page.$$(`${home}[data-sheet]`)).length === 0, 'closed');
    check('and nothing moved on the way back', (await startBox()) === boxBefore, await startBox());

    /* Out by Escape. */
    await page.click(`${home}[data-rail-avatar]`);
    await page.waitForSelector(`${home}[data-sheet="menu"]`);
    await page.keyboard.press('Escape');
    await page.waitForSelector(`${home}[data-sheet="menu"]`, { state: 'detached' });
    check('Escape closes it too', (await page.$$(`${home}[data-sheet]`)).length === 0, 'closed');

    /* ---- what's next ---- */
    check('the path card is still not a hidden tap target',
      await page.$eval(`${home}[data-path-card]`, e => e.tagName) === 'DIV', 'DIV');
    check('the route to it is a visible link in the card',
      await page.$eval(`${home}[data-path-card] [data-whats-next]`, e => e.textContent.trim())
        === "What's next ›", 'present');

    await page.click(`${home}[data-whats-next]`);
    await page.waitForSelector(`${home}[data-sheet="whats_next"]`);
    const next = await page.evaluate((sel) => {
      const panel = document.querySelector(`${sel}[data-sheet="whats_next"]`);
      const steps = [...panel.querySelectorAll('[data-next-step]')];
      const pill = panel.querySelector('[data-dismiss-pill]');
      const btn = panel.querySelector('[data-sheet-dismiss]');
      const bordered = [...panel.querySelectorAll('*')].filter(e => {
        const c = getComputedStyle(e);
        return ['Top', 'Right', 'Bottom', 'Left'].some(s =>
          parseFloat(c[`border${s}Width`]) > 0 && c[`border${s}Style`] !== 'none');
      });
      return {
        heading: panel.querySelector('h2')?.textContent.trim(),
        marks: steps.map(s => s.querySelector('span')?.textContent.trim()),
        texts: steps.map(s => s.querySelector('span + span > span')?.textContent.trim()),
        now: steps.filter(s => s.dataset.nextNow === '1').map(s => s.dataset.nextStep),
        pills: panel.querySelectorAll('[data-now-pill]').length,
        closing: panel.querySelector('[data-nothing-else]')?.textContent.trim(),
        pillH: Math.round(pill.getBoundingClientRect().height),
        targetH: Math.round(btn.getBoundingClientRect().height),
        borders: bordered.length,
        borderSide: bordered.length === 1
          ? ['Top', 'Right', 'Bottom', 'Left'].filter(s =>
              parseFloat(getComputedStyle(bordered[0])[`border${s}Width`]) > 0).join(',')
          : null,
      };
    }, home);

    check('the path opens on demand, in order', next.heading === 'Today, in order', next.heading);
    check('three steps, the last marked as money not a number',
      next.marks.join(',') === '1,2,$', next.marks.join(','));
    check('each one named', next.texts.join(' · ')
      === 'Finish the lesson · Open your stand · Collect 72 Kredits', next.texts.join(','));
    check('one Now pill, on the step she is on',
      next.pills === 1 && next.now.join(',') === 'lesson', `${next.pills} on ${next.now}`);
    /* §0's anti-pressure clause said out loud: the day has an end and she can see it. */
    check('and the day is told that it ends',
      next.closing === 'That’s the whole day. Nothing else is coming.', next.closing);
    /* The one line in the system. §0 says no borders; this board drew one, and the
       boards win — so what is checked is that there is exactly one and it is that. */
    check('exactly one line in the sheet, and it is the divider',
      next.borders === 1 && next.borderSide === 'Top', `${next.borders} / ${next.borderSide}`);
    check('Got it looks like the board drew it', next.pillH === 40, `${next.pillH}px`);
    check('and is tappable to the law’s floor, not the board’s',
      next.targetH >= 56, `${next.targetH}px target`);

    await page.click(`${home}[data-sheet-dismiss]`);
    await page.waitForSelector(`${home}[data-sheet="whats_next"]`, { state: 'detached' });
    check('Got it closes it', (await page.$$(`${home}[data-sheet]`)).length === 0, 'closed');

    /* ---- voice & pace: Hope's landing ---- */
    await page.click(`${home}[data-rail="hope"]`);
    await page.waitForSelector(`${home}[data-sheet="voice"]`);
    const voice = await page.evaluate((sel) => {
      const panel = document.querySelector(`${sel}[data-sheet="voice"]`);
      const rows = [...panel.querySelectorAll('[data-sheet-row]')];
      return {
        heading: panel.querySelector('h2')?.textContent.trim(),
        titles: rows.map(r => r.querySelector('span > span')?.textContent.trim()),
        subs: rows.map(r => r.querySelector('[data-row-sub]')?.textContent.trim()),
        inkRows: rows.filter(r => getComputedStyle(r).backgroundColor === 'rgb(18, 18, 20)').length,
        tags: [...panel.querySelectorAll('[data-row-tag]')].map(e => e.textContent.trim()),
        storyIsButton: rows[2]?.tagName,
        storyDisabled: rows[2]?.getAttribute('aria-disabled'),
        icons: panel.querySelectorAll('svg').length,
      };
    }, home);

    check('Hope’s button lands on how she speaks', voice.heading === 'Voice & pace', voice.heading);
    check('with the two controls the lesson already has, and the third listed',
      voice.titles.join(',') === 'Slower,Quiet,Story or plain', voice.titles.join(','));
    check('both of hers read as off for a kid who has not changed them',
      voice.inkRows === 0, `${voice.inkRows} ink rows`);
    /* Not invented: nothing passes WaitingOrder's `direct` prop and no setting feeds
       it, so the row says so instead of being a switch wired to nothing. */
    check('story mode says it is not ready rather than pretending',
      voice.tags.join(',') === 'not yet', voice.tags.join(','));
    check('and is not tappable', voice.storyIsButton === 'DIV' && voice.storyDisabled === 'true',
      `${voice.storyIsButton}/${voice.storyDisabled}`);
    /* A menu row's icon is its rail circle — it means "this place". A setting is not
       a place, so these rows carry words and no glyph. */
    check('a setting row carries no destination glyph', voice.icons === 0, `${voice.icons} icons`);

    /* THE FORK CHECK. The gallery supplies static props and only logs, so a sheet
       that kept its own copy of Slower would light this row up and one that honours
       the app's single owner cannot. Both look right in a screenshot. */
    await page.click(`${home}[data-sheet="voice"] [data-sheet-row]`);
    const after = await page.evaluate((sel) => {
      const panel = document.querySelector(`${sel}[data-sheet="voice"]`);
      const row = panel.querySelector('[data-sheet-row]');
      return {
        ink: getComputedStyle(row).backgroundColor === 'rgb(18, 18, 20)',
        log: (window.__sheetLog || []).map(e => `${e.type}:${JSON.stringify(e.payload)}`),
      };
    }, home);
    check('Slower does not light itself up — the app owns that setting',
      after.ink === false, after.ink ? 'the sheet forked the state' : 'asked, did not decide');
    check('it asks the owner instead',
      after.log.some(l => l === 'voice:{"set":"slower","on":true}'), after.log.slice(-1)[0] || 'nothing');

    /* Every open and close reported, with how she got out. */
    check('every sheet reported opening',
      ['menu', 'whats_next', 'voice'].every(s =>
        after.log.includes(`sheet:{"action":"open","sheet":"${s}","via":${
          { menu: '"rail_avatar"', whats_next: '"path_card"', voice: '"rail_hope"' }[s]}}`)),
      after.log.filter(l => l.includes('"open"')).length + ' opens');
    check('and closing, by the way she actually left',
      ['scrim', 'key', 'button'].every(v => after.log.includes(
        `sheet:{"action":"close","sheet":"${v === 'button' ? 'whats_next' : 'menu'}","via":"${v}"}`)),
      after.log.filter(l => l.includes('"close"')).map(l => l.split('"via":"')[1]).join(','));
    check('the two rail buttons that open a sheet still count as rail presses',
      after.log.includes('rail:{"id":"me","from":"rail"}')
      && after.log.includes('rail:{"id":"hope","from":"rail"}'),
      after.log.filter(l => l.startsWith('rail:')).length + ' rail presses');

    await page.keyboard.press('Escape');

    /* ---- the honest empty states ---- */
    await page.click(`${empty}[data-rail-avatar]`);
    await page.waitForSelector(`${empty}[data-sheet="menu"]`);
    const bare = await page.evaluate((sel) => {
      const rows = [...document.querySelectorAll(`${sel}[data-sheet="menu"] [data-sheet-row]`)];
      return rows.map(r => r.querySelector('[data-row-sub]')?.textContent.trim() || '');
    }, empty);
    /* "$0.00 saved · 0 receipts" states a failure where there is simply nothing yet. */
    check('a bank with nothing in it says so, not $0.00',
      bare[2] === 'nothing saved yet', bare[2]);
    /* The board's fixed "opens after the lesson" is simply false once it is done. */
    check('and a stand that is open says open, not "opens after the lesson"',
      bare[1] === 'open now', bare[1]);
    await page.keyboard.press('Escape');

    await page.click(`${empty}[data-rail="hope"]`);
    await page.waitForSelector(`${empty}[data-sheet="voice"]`);
    const on = await page.evaluate((sel) => {
      const rows = [...document.querySelectorAll(`${sel}[data-sheet="voice"] [data-sheet-row]`)];
      return {
        ink: rows.filter(r => getComputedStyle(r).backgroundColor === 'rgb(18, 18, 20)').length,
        subs: rows.map(r => r.querySelector('[data-row-sub]')?.textContent.trim()),
        pressed: rows.map(r => r.getAttribute('aria-pressed')),
      };
    }, empty);
    check('a kid who chose both sees both as chosen', on.ink === 2, `${on.ink} ink rows`);
    check('and the row says which way it is set',
      on.subs[0].startsWith('on —') && on.subs[1].startsWith('on —'), on.subs.join(' | '));
    check('with the state on the control, not only in the colour',
      on.pressed.slice(0, 2).join(',') === 'true,true', on.pressed.join(','));

    await page.close();
  }

  /* ---- FOCUS SETTINGS (sitting 10, pilot plan §7) -------------------------
   * The baseline interview's answers, on both sides: what a grown-up taps, and what
   * a kid's Home looks like once they have. The failure these catch is a setting
   * that LOOKS set — a pill highlights, a row reads "on" — and changes nothing, or
   * changes something she is standing in the middle of.
   */
  {
    const page = await browser.newPage();
    page.on('pageerror', e => errors.push(`focus: ${e.message}`));
    await page.setViewportSize({ width: 1280, height: 1000 });
    await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' });

    const panel = '[data-case="focus-settings"] ';
    const rows = await page.evaluate((sel) => {
      const out = {};
      for (const r of document.querySelectorAll(`${sel}[data-focus-row]`)) {
        const pills = [...r.querySelectorAll('button')];
        out[r.getAttribute('data-focus-row')] = {
          value: r.getAttribute('data-focus-value'),
          labels: pills.map(p => p.textContent.trim()),
          // An empty pill is what a value with no label renders as.
          blank: pills.filter(p => !p.textContent.trim()).length,
          deferred: !!r.querySelector('[data-focus-deferred]'),
          pending: !!r.querySelector('[data-focus-pending]'),
        };
      }
      return out;
    }, panel);

    check('every focus setting has a row', Object.keys(rows).length === 6,
      Object.keys(rows).join(','));
    check('and no pill is unlabelled',
      Object.values(rows).every(r => r.blank === 0 && r.labels.length > 1),
      Object.entries(rows).map(([k, r]) => `${k}:${r.labels.length}p/${r.blank}blank`).join(' '));
    check('the settings that wait for her next start say so',
      rows.plan?.deferred && rows.dayLength?.deferred
      && !rows.celebrations?.deferred && !rows.audio?.deferred,
      `plan=${rows.plan?.deferred} day=${rows.dayLength?.deferred} cel=${rows.celebrations?.deferred}`);
    /* Sitting 10 shipped `story` and `voice` with "Recorded — not in the app yet."
       Sitting 11 honoured both, so the panel must stop saying it — a note that
       outlives the gap is the same lie pointing the other way. */
    check('no row still claims the app has not caught up',
      Object.values(rows).every(r => !r.pending),
      Object.entries(rows).filter(([, r]) => r.pending).map(([k]) => k).join(',') || 'none');
    check('a family that has set nothing reads as the fallback, not as blank',
      rows.plan?.value === 'standard' && rows.story?.value === 'story',
      `plan=${rows.plan?.value} story=${rows.story?.value}`);
    check('and one that has reads as what it set',
      rows.celebrations?.value === 'subtle' && rows.audio?.value === 'voice_only',
      `cel=${rows.celebrations?.value} audio=${rows.audio?.value}`);

    // Tapping a value reports it once, with the id, and takes.
    await page.click(`${panel}[data-focus-row="celebrations"] button:nth-of-type(3)`);
    const after = await page.evaluate((sel) => ({
      log: window.__focusLog || [],
      value: document.querySelector(`${sel}[data-focus-row="celebrations"]`)
        ?.getAttribute('data-focus-value'),
    }), panel);
    check('a tap reports the setting and the value, once',
      after.log.length === 1 && after.log[0].id === 'celebrations' && after.log[0].value === 'off',
      JSON.stringify(after.log));
    check('and the row shows the new value', after.value === 'off', after.value);

    /* ---- and what the kid sees ---- */
    const focusHome = '[data-case="one-thing-focus"] ';
    const plan = await page.evaluate((sel) => {
      const ol = document.querySelector(`${sel}[data-path-card] ol`);
      const subs = [...ol.querySelectorAll('[data-path-sub]')].map(n => n.textContent.trim());
      const sheetSubs = [...document.querySelectorAll('[data-case="one-thing-home"] [data-path-sub]')];
      return {
        expanded: ol.getAttribute('data-path-expanded'),
        column: getComputedStyle(ol).flexDirection,
        subs,
        arrows: ol.textContent.includes('→'),
        link: !!document.querySelector(`${sel}[data-whats-next]`),
        standardHasSubs: sheetSubs.length,
      };
    }, focusHome);
    check('always-visible spells the steps out on Home',
      plan.expanded === '1' && plan.column === 'column' && plan.subs.length === 3,
      `${plan.expanded} ${plan.column} ${plan.subs.length} subs`);
    check('in the same words the sheet uses, not new ones',
      plan.subs[0] === 'multiplication facts · step 2 of 5', plan.subs[0]);
    check('and drops the link, because nothing is left to reveal',
      plan.link === false && plan.arrows === false, `link=${plan.link} arrows=${plan.arrows}`);
    check('while a standard family keeps the one-line path',
      plan.standardHasSubs === 0, `${plan.standardHasSubs} subs on the standard card`);

    // The Quiet row under a silent house: reads on, says who set it, cannot be tapped.
    await page.click(`${focusHome}[data-rail="hope"]`);
    await page.waitForSelector(`${focusHome}[data-sheet="voice"]`);
    const quiet = await page.evaluate((sel) => {
      const rows = [...document.querySelectorAll(`${sel}[data-sheet="voice"] [data-sheet-row]`)];
      const q = rows[1];
      return {
        title: q.querySelector('[data-row-title]')?.textContent.trim(),
        tag: q.textContent.includes('set by grown-ups'),
        tappable: q.tagName === 'BUTTON',
        disabled: q.getAttribute('aria-disabled'),
        ink: getComputedStyle(q).backgroundColor,
      };
    }, focusHome);
    check('a silent house shows Quiet as on', quiet.title === 'Quiet'
      && quiet.ink === 'rgb(18, 18, 20)', `${quiet.title} ${quiet.ink}`);
    check('says who set it, and is not hers to switch off',
      quiet.tag && !quiet.tappable && quiet.disabled === 'true',
      `tag=${quiet.tag} button=${quiet.tappable} disabled=${quiet.disabled}`);

    await page.close();
  }

  /* ---- SITTING 11: the order she meets, and the mark that says what is hers ---- */
  {
    const page = await browser.newPage();
    page.on('pageerror', e => errors.push(`order: ${e.message}`));
    await page.setViewportSize({ width: 1280, height: 1000 });
    await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'networkidle' });

    const dress = await page.evaluate(() => {
      const read = (d) => {
        const el = document.querySelector(`[data-dress="${d}"] [data-waiting-order]`);
        return { text: el?.innerText || '',
          word: el?.querySelector('[data-order-word]')?.innerText,
          buttons: [...el.querySelectorAll('button')].map(b => b.innerText.trim()) };
      };
      return { story: read('story'), direct: read('direct') };
    });
    // The facts have to survive the change of clothes: same quantity, same noun.
    const qty = (dress.story.text.match(/\b([1-3])\b/) || [])[1];
    check('both dresses carry the same quantity', !!qty && dress.direct.text.includes(qty),
      `story=${qty} direct="${dress.direct.text.replace(/\n/g, ' ')}"`);
    check('and the same noun', /cups?/.test(dress.story.text) && /cups?/.test(dress.direct.text),
      dress.story.text.replace(/\n/g, ' '));
    check('the story dress names Karla and asks nothing of her',
      /Karla's back/.test(dress.story.text) && /whenever you're open/.test(dress.story.text),
      dress.story.text.replace(/\n/g, ' '));
    check('the plain dress drops the character and keeps the order',
      /Order ticket/i.test(dress.direct.text) && /Karla · [1-3] cups?/.test(dress.direct.text),
      dress.direct.text.replace(/\n/g, ' '));
    check('neither says pending; both say available',
      dress.story.word === 'available' && dress.direct.word === 'available',
      `${dress.story.word} / ${dress.direct.word}`);
    check('and both offer the same two ways out, one tap each',
      dress.story.buttons.join('|') === 'Fill it|Not today'
      && dress.direct.buttons.join('|') === 'Fill it|Not today',
      `${dress.story.buttons.join('|')} / ${dress.direct.buttons.join('|')}`);

    // The lock: the one mark telling a kid the Grown-ups row is not hers.
    await page.click('[data-case="one-thing-home"] [data-rail-avatar]');
    await page.waitForSelector('[data-case="one-thing-home"] [data-sheet="menu"]');
    const lock = await page.evaluate(() => {
      const el = document.querySelector('[data-case="one-thing-home"] [data-sheet="menu"] [data-lock]');
      const row = el?.closest('[data-sheet-row]');
      const icon = [...(row?.querySelectorAll('svg') || [])].find(s => !s.hasAttribute('data-lock'));
      return { stroke: el?.querySelector('rect')?.getAttribute('stroke'),
        iconStroke: icon?.querySelector('[stroke]')?.getAttribute('stroke'),
        rowInk: row ? getComputedStyle(row).backgroundColor : null };
    });
    check('the lock is drawn in functional grey, not the faint one',
      lock.stroke === '#5B6472', `${lock.stroke}`);
    check("matching the weight of its own row's icon",
      lock.stroke === lock.iconStroke, `lock=${lock.stroke} icon=${lock.iconStroke}`);
    check('on a row that is not ink, so the mark reads at all',
      lock.rowInk !== 'rgb(18, 18, 20)', lock.rowInk);
    await page.keyboard.press('Escape');

    // The story row, live now that the order is mounted.
    await page.click('[data-case="one-thing-focus"] [data-rail="hope"]');
    await page.waitForSelector('[data-case="one-thing-focus"] [data-sheet="voice"]');
    const story = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('[data-case="one-thing-focus"] [data-sheet="voice"] [data-sheet-row]')];
      const r = rows[2];
      return { title: r?.querySelector('[data-row-title]')?.textContent.trim(),
        tag: !!r?.querySelector('[data-row-tag]'),
        tappable: r?.tagName === 'BUTTON',
        pressed: r?.getAttribute('aria-pressed'),
        sub: r?.querySelector('[data-row-sub]')?.textContent.trim() };
    });
    check('story or plain is a live switch now, not a "not yet"',
      story.title === 'Story or plain' && story.tappable && !story.tag,
      `${story.title} button=${story.tappable} tag=${story.tag}`);
    check('and says which way it is set', story.pressed === 'true'
      && (story.sub || '').startsWith('on —'), `${story.pressed} "${story.sub}"`);

    await page.close();
  }

  check('no uncaught errors in any layout', errors.length === 0, errors.slice(0, 2).join(' | '));
} finally {
  await browser.close();
  server.close();
}

const failed = results.filter(r => !r.ok);
console.log(`\nLAYOUT GALLERY: ${results.length - failed.length}/${results.length} passed`);
if (failed.length) { console.error('FAILED:', failed.map(f => f.name).join(', ')); process.exit(1); }
