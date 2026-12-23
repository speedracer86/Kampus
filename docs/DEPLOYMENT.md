# Deployment

The rule this document exists to enforce: **the stack never changes between "one
kid" and "many families" — only the data model has to be right from day one.**
Cloudflare serves static files (one student and ten thousand are the same
architecture), Supabase is Postgres (scale is a tier upgrade, not a rewrite), and
the engine runs entirely on the student's device, so compute scales with the
users who bring it. The only thing that is expensive to fix later is a schema
that assumes a single user. So the schema below is multi-tenant from the first
row, even while the only family is the owner's.

## The stack

| Layer | Service | Plan | Why |
|---|---|---|---|
| Hosting + CDN | Cloudflare Pages | Free | Unlimited static bandwidth, 500 builds/mo, PR preview deploys, commercial use allowed |
| CI gate | GitHub Actions | Free | Already runs `npm test && npm run build` on every push |
| Database + auth | Supabase | Free → Pro ($25/mo) when outside families join | Postgres + magic-link auth + row-level security; free projects pause after ~1 week idle, so Pro before the pilot starts |
| Domain + DNS | mykampus.ai on Cloudflare DNS | ~$ renewal only | One vendor for DNS, hosting, and later edge logic |

No servers. Nothing to patch, scale, or monitor at 3am. There is deliberately no
Node backend: Supabase row-level security does what an API layer would, and
`packages/engine/src/economy.js` + `payout.js` are written to run server-side
later (as a Supabase Edge Function) when earned-dollar validation needs to move
out of the client. That is additive — nothing deployed today changes.

## Domains

- **mykampus.ai** → the app families use. **As of 23 Dec 2026 this serves the
  React build, not the legacy `index.html`** — verified by fetching both domains
  and comparing the asset they reference. The paragraph that used to live here
  described the pre-parity arrangement and was stale; the repoint has happened.
  Both domains now serve byte-identical bundles (see "Verifying a deploy").
- **beta.mykampus.ai** → the React build (`apps/web`), always tracking `main`.
  This is the review target while the rebuild is in progress.
- PR previews live on `*.pages.dev` URLs automatically; no setup.

Set the domain's nameservers to Cloudflare (free DNS tier) so both Pages
projects can claim their hostnames from one place.

## Cloudflare Pages settings (two projects, one repo)

**kampus-beta** (the React app):
- Framework preset: None (monorepo — presets assume a root app)
- Build command: `npm install && npm run build`
- Build output directory: `apps/web/dist`
- Root directory: `/` (workspace install must run at the root)
- Env var `NODE_VERSION=20`
- Env var `VITE_VOICE_CACHE=https://kampus-voice-cache.shastri.workers.dev`
  — Karla's voice on the question screens (`workers/voice-cache`, deployed
  18 Dec 2026). The ORIGIN only; the client appends `?text=`. Capped at
  `DAILY_CHAR_CAP` characters minted a day (20,000), counted in KV under
  `spend:YYYY-MM-DD`; cache hits cost nothing and are not counted.
- Env var `VITE_PREVIEW_URL=https://kampus-preview.shastri.workers.dev`
  — wishlist tile pictures (`workers/preview`, deployed 11 Nov 2026). The ORIGIN
  only; the client appends `/preview?url=`.
- Both are OPTIONAL and absent is a supported state: without the first the
  question screens use the browser voice, without the second every wishlist item
  resolves to its designed fallback tile. Neither absence breaks anything, which
  is why neither is in the build command.
- Custom domain: `beta.mykampus.ai`

**kampus-live** (now the React app too, serving `mykampus.ai`):
- Custom domains: `mykampus.ai`, `www.mykampus.ai`
- Git-connected to `main`, like kampus-beta: **a push to main IS the deploy** for
  both projects. There is no manual `wrangler pages deploy` step and adding one
  would create a second, divergent path to production.
- The legacy `index.html` at the repo root is still tested by `npm run test:e2e`
  and is no longer what this domain serves.

## Verifying a deploy

Two different questions, and only one of them was being asked:

**1. Do both domains serve the same bytes?** Fetch each domain's index, read the
asset it references, and hash it. On 23 Dec 2026 both served
`/assets/index-88h7Q9Ko.js`, sha256 `3f36aa73…` — identical, as they must be,
since both projects build the same commit from the same repo.

**2. Does what is deployed match what the tests ran against?** It did not, and
this is the important one.

`SYNC_ON` in `apps/web/src/supabase.js` is a BUILD-TIME constant:

```js
export const SYNC_ON = (import.meta.env?.VITE_SYNC || 'off') === 'on' && !!URL_ && !!KEY_;
```

With `VITE_SYNC` unset — every local build, and therefore every gauntlet run until
now — Rollup proves it false, deletes the unreachable half of `client()`, and drops
`@supabase/supabase-js` entirely. The numbers:

| Build | Bytes | Auth/sync seam |
|---|---|---|
| Local default (what every test loaded) | 696,793 | absent |
| Pages production (what families receive) | 940,433 | present |

244KB of difference: `createClient`, `GoTrueClient`, `PostgrestClient`, realtime,
phoenix — the entire auth and sync path. A crash on load in any of it would have
reached every pilot parent behind a green suite, because a missing env var does not
error here; it silently removes the code.

So the gauntlet can now be run the way production is built:

```bash
npm run build:sync          # build as Pages builds, then assert the seam is in it
npm run test:webapp:sync    # the webapp suite against that bundle
```

There is deliberately no `test:layouts:sync`. One existed briefly and was wrong:
`test:layouts` builds `tests/fixtures/teach-gallery.jsx` with esbuild and never
touches `apps/web/dist`, so `--expect-sync` was reading whatever bundle happened to
be sitting there. It passed on 23 Dec only because `test:webapp:sync` ran immediately
before it and left a sync build behind — order-dependent, and reporting a property of
an artifact the test does not load. The gallery imports `@kampus/ui` directly and
never imports the sync seam at all, so there is no production configuration for it to
be in. Removed rather than fixed: a check that can only pass by accident is worse than
no check.

`scripts/with-sync-env.mjs` maps the untracked `.env` to the `VITE_` names Pages
sets; `scripts/check-bundle.mjs --expect-sync` fails the run if the vars did not
reach the build, so a sync-on test can never quietly pass against a sync-off
bundle. First run, 23 Dec 2026: **webapp 362/362, layouts 160/160** against the
production shape.

**Before a pilot starts, run the sync gauntlet, not just the default one.**

Vite's `base` stays `/` (the default; do not set a subpath — that was only ever a
GitHub Pages concern).

## The multi-tenant schema (Supabase, Stage 2)

Identity model, fixed now because it is the expensive-to-change part:

- **A family is the tenant.** Every data row traces to a family. There is no
  concept of "the user" singular anywhere in the schema.
- **Adults authenticate; students don't.** A parent signs in by email magic
  link (a Supabase auth user). A student is a *profile row* inside the family —
  display name + PIN, no email, no auth account. This is the COPPA-safe shape:
  the app never holds a child's email or password, and it is also the shape that
  lets a tutor or co-op leader join later as another adult role on the same
  family (or on a future `classroom` tenant) without touching student data.

```sql
families   (id, name, created_at)
members    (user_id → auth.users, family_id → families, role: 'parent'|'tutor')
students   (id, family_id, display_name, pin_hash, settings jsonb, created_at)

-- Append-only facts. The client computes; the server remembers.
events     (id, student_id, type text, payload jsonb, created_at)
-- e.g. answer, round_end, lesson_done, quiz_result, day_closed, earn, ask

-- Materialized current state, one row per student per domain:
progress   (student_id, skill text, tier int, recent jsonb, updated_at)
business   (student_id, state jsonb, updated_at)
ledger     (id, student_id, cents int, reason text, status, created_at)
```

Row-level security on every table, one policy pattern:
`family_id IN (SELECT family_id FROM members WHERE user_id = auth.uid())`
(student-keyed tables join through `students`). Students act through the
parent's session on shared devices or an anon-key scoped flow later; the PIN
gates the kid/parent boundary inside the app, not at the database.

**Why an event log and not just state:** the engine is pure and the client owns
play. Persisting the stream of `onEvent` facts (the prop every UI component
already emits) means sync, parent analytics, term reports, and later server-side
payout validation are all queries over history — none of them schema changes.
The state tables are just caches of the fold.

## store.js contract (do this before Supabase, it makes the swap config-only)

`apps/web/src/store.js` stays the single persistence surface, but its shape is
the server's shape starting now: `load(studentId)` / `save(studentId, state)` /
`append(studentId, event)`, with the active student id chosen outside it. While
the backend is localStorage, keys are `kampus_v1_<studentId>`. Swapping in
Supabase then changes this one file and zero components.

## Environments

- Production = `main` → auto-deploy. Previews = every PR, automatic.
- Supabase: one `kampus-dev` project now (free). Create `kampus-prod` fresh when
  the first outside family is scheduled, flip it to Pro the same day (the free
  tier's idle-pause must never be able to take the pilot down), and point the
  production build's env vars at it. Supabase anon keys are public by design —
  RLS is the security boundary — but keep them in Pages env vars, not the repo.

## Not now, by design

Stripe (if subscriptions ever happen — additive), native/app-store builds (the
PWA manifest is the Stage-3 move; a link outruns an install for homeschool
distribution), analytics SDKs (COPPA: nothing third-party on kid screens; parent
insight comes from the events table), and any server compute beyond the eventual
payout-validation Edge Function.
