/* The link-preview path, end to end in the built bundle.

   This needs its own runner because the thing under test is read at BUILD time:
   `import.meta.env.VITE_PREVIEW_URL`. The main webapp suite builds without it —
   which is the shipped state and is covered there by every wishlist tile still
   rendering — so a spec in that suite could not make the fetch happen at all,
   and a route interception cannot intercept a request the bundle never sends.

   So: build once against a stub Worker on localhost, then drive Rewards the way
   a kid does — type a link, press the button, watch the tile.

   The stub answers by what is in the pasted URL, so one server covers every
   case including the one with no answer at all. It sets CORS because the real
   Worker does, and without it every case would "pass" as a miss for the wrong
   reason — the fetch would fail before it ever reached the tile logic. */
import { createServer } from 'node:http';
import { execSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { start, stop, open, createCheck, pageErrors } from './webapp/harness.mjs';
import { PREVIEW_TIMEOUT_MS } from '@kampus/engine';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { check, results, lines } = createCheck();

/* ---- the stub Worker ------------------------------------------------------ */
const seen = [];
let hung = null;                       // kept so the server can close

const stub = createServer((req, res) => {
  seen.push(req.url);
  const cors = { 'access-control-allow-origin': '*', 'content-type': 'application/json' };
  const target = new URL(req.url, 'http://x').searchParams.get('url') || '';

  // No answer, ever. The tile must give up on its own.
  if (target.includes('hang')) { hung = res; return; }

  if (target.includes('refused')) {
    // The real Worker answers a refusal as 200 + ok:false, on purpose.
    res.writeHead(200, cors);
    return res.end(JSON.stringify({ ok: false, reason: 'unsupported-url' }));
  }

  res.writeHead(200, cors);
  res.end(JSON.stringify({
    ok: true,
    url: target,
    domain: 'example-shop.com',
    title: 'Lego Speed Champions Ferrari',
    imageUrl: 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
    priceCents: 2499,
  }));
});

/* ---- helpers -------------------------------------------------------------- */
/* THE HARNESS SEALS THE NETWORK, AND THAT SEAL CAUGHT THIS FILE OUT.
   `open()` calls sealOffsite(), which aborts every request that is not the
   static host's own port — rightly, because the suite must never reach the real
   internet. The stub is a different port, so the first version of this file
   watched all three cases "pass" on requests that were ABORTED before they left
   the page: pending -> miss is what an abort looks like from the tile's side,
   and it is also what a refusal and a timeout look like. Two green blocks
   asserting nothing.

   So the stub is let back through explicitly, and every case below now asserts
   that the request ACTUALLY WENT OUT. A tile state alone cannot tell the
   difference between code that worked and a network that was never touched. */
const unseal = (page) => page.route(`${base}/**`, route => route.continue());

const intoRewards = async (page) => {
  await page.evaluate(() => [...document.querySelectorAll('button')]
    .find(b => b.innerText.trim() === 'Rewards')?.click());
  await page.waitForTimeout(400);
};

const paste = async (page, link) => {
  await page.evaluate((l) => {
    const input = [...document.querySelectorAll('input')]
      .find(i => /Paste a link/i.test(i.placeholder || ''));
    if (!input) return;
    // React listens to the input event, so set the value through the native
    // setter rather than assigning it — assigning leaves React's state stale and
    // the button would submit an empty link.
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')
      .set.call(input, l);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, link);
  await page.evaluate(() => [...document.querySelectorAll('button')]
    .find(b => b.innerText.trim() === 'Add to wishlist')?.click());
};

/** The newest wishlist row as the store holds it. */
const lastItem = (page) => page.evaluate(() => {
  const s = JSON.parse(localStorage.getItem('kampus_v1_local') || '{}');
  const w = s.wishlist || [];
  return w[w.length - 1] || null;
});

/** Wait for the stub to have been asked. A tile state cannot stand in for this:
    an aborted request and an unanswered one look identical from the page. */
const asked = async (page, before, ms = 3000) => {
  for (let i = 0; i < ms / 50; i += 1) {
    if (seen.length > before) return true;
    await page.waitForTimeout(50);
  }
  return false;
};

const until = async (page, pred, ms = 8000) => {
  for (let i = 0; i < ms / 100; i += 1) {
    const it = await lastItem(page);
    if (it && pred(it)) return it;
    await page.waitForTimeout(100);
  }
  return lastItem(page);
};

/* ---- run ------------------------------------------------------------------ */
await new Promise(r => stub.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${stub.address().port}`;

console.log(`\nBuilding the bundle against the stub Worker at ${base} …`);
execSync('npm run build', { cwd: ROOT, stdio: 'pipe', env: { ...process.env, VITE_PREVIEW_URL: base } });

await start();
const SEED = { grade: 5, name: 'Talia', kredits: 400, days: { '2026-01-02': 1 } };

try {
  /* ---------- a preview that answers ---------- */
  {
    const page = await open(SEED, '#home');
    await unseal(page);
    const before = seen.length;
    await intoRewards(page);
    await paste(page, 'https://example-shop.com/good/ferrari');

    const it = await until(page, i => i.fetch !== 'pending');
    check('a pasted link is asked about, not guessed at',
      seen.length > before && seen.some(u => u.startsWith('/preview?url=')),
      JSON.stringify(seen.slice(0, 2)));
    /* The path matters: VITE_PREVIEW_URL is the Worker's ORIGIN and the client
       adds /preview. Pointing it at the origin and forgetting the suffix is a
       404 on every link, which is exactly what happened the first time this
       Worker was called by hand. */
    check('and asked at /preview, not at the bare origin',
      seen.every(u => u.startsWith('/preview?')), JSON.stringify(seen));
    check('the answer lands on the tile', it?.fetch === 'hit', JSON.stringify(it));
    check('the shop\u2019s own title becomes the name', it?.name === 'Lego Speed Champions Ferrari', it?.name);
    check('and its price replaces the $10 placeholder', it?.cents === 2499, String(it?.cents));

    const photo = await page.evaluate(() => document.body.innerHTML.includes('R0lGODlhAQABAIAAAAAAAP'));
    check('the tile draws the photo it was given', photo);
    await page.close();
  }

  /* ---------- a preview that says no ---------- */
  {
    const page = await open(SEED, '#home');
    await unseal(page);
    const before = seen.length;
    await intoRewards(page);
    await paste(page, 'https://example-shop.com/refused/thing');

    const it = await until(page, i => i.fetch !== 'pending');
    // FIRST: the Worker was actually asked. Without this the check below is
    // satisfied by a request that never happened.
    check('the refusal was actually fetched, not assumed', await asked(page, before),
      `${before} -> ${seen.length}`);
    check('a refusal is a miss, not an error', it?.fetch === 'miss', JSON.stringify(it));
    check('and nothing is invented to fill the gap',
      !it?.imageUrl && it?.cents === 1000, JSON.stringify(it));
    /* The done-condition for these tiles: killing the preview service leaves
       every tile looking intentional. So the row must still read as a row. */
    const text = await page.evaluate(() => document.body.innerText);
    check('the row still reads as a designed row', /Example-shop|Add details|\$10\.00/.test(text));
    check('no page error from a refusal', pageErrors.length === 0, JSON.stringify(pageErrors));
    await page.close();
  }

  /* ---------- a preview that never answers ---------- */
  {
    const page = await open(SEED, '#home');
    await unseal(page);
    const before = seen.length;
    await intoRewards(page);
    await paste(page, 'https://example-shop.com/hang/forever');

    check('the request that will hang actually went out', await asked(page, before),
      `${before} -> ${seen.length}`);
    const pending = await lastItem(page);
    check('it shimmers while it waits', pending?.fetch === 'pending', JSON.stringify(pending));

    /* THE GIVE-UP IS THE ENGINE'S OWN. If the request outlived the tile's
       timeout the kid would watch a shimmer with nothing behind it, and a late
       answer would repaint a card she had already read and moved past. */
    const it = await until(page, i => i.fetch !== 'pending', PREVIEW_TIMEOUT_MS + 4000);
    check(`it gives up at PREVIEW_TIMEOUT_MS (${PREVIEW_TIMEOUT_MS}ms) rather than hanging`,
      it?.fetch === 'miss', JSON.stringify(it));
    check('no page error from a request that never came back',
      pageErrors.length === 0, JSON.stringify(pageErrors));
    await page.close();
  }
} finally {
  await stop();
  if (hung) hung.destroy();
  stub.close();
  /* Rebuild WITHOUT the var. dist/ is shared: test:layouts does not build, so
     leaving a bundle here that points at a dead stub would break the next suite
     to run and the cause would look like anything but this file. */
  execSync('npm run build', { cwd: ROOT, stdio: 'pipe' });
}

console.log(lines.join('\n'));
const failed = results.filter(r => !r.ok);
console.log(`\nLINK PREVIEW: ${results.length - failed.length}/${results.length} passed`);
if (failed.length) { console.error('FAILED:', failed.map(f => f.name).join(', ')); process.exit(1); }
