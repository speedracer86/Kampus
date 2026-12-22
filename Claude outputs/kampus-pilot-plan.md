# Kampus — Pilot Plan (build: December · pilot: January)

Paste for Claude Code. Owner: Shastri. Verifier: the strategy session (every report gets independently ratified there before it counts).

**The two questions the pilot answers:** Does the kid ask to use Kampus without being told? Does the parent experience something worth telling another parent? Every dev-day below serves one of those or gets cut.

**Budget: 30 developer-days of scope — built in December.** The unit is scope, not calendar: Claude Code lands workstreams in sittings, not weeks. Target: all six workstreams built, gauntlet-green, verified, and deployed by Dec 31. The pilot version is then FROZEN — no mid-pilot releases at all, which beats the incremental plan for the autism stability rules. The 6-day reserve becomes live-support capacity during the pilot weeks.

| # | Workstream | Days |
|---|---|---|
| 1 | Persistent business ownership | 5 |
| 2 | Independent-routine completion | 4 |
| 3 | Kampus IRL (weekly real-world challenge) | 1 |
| 4 | Curriculum gap-closing, pilot path only | 6 |
| 5 | Presentation pass (mono tokens + legibility) | 3 |
| 6 | Instrumentation, dashboard, sign-in, reliability | 5 |
| 7 | **Reserve — pilot-driven fixes only** | 6 |

The reserve is protected. It is not for polishing; it is spent only on friction observed in real families after launch.

---

## 0. Design (owner-approved on the canvas, v94)

This is the starting system, not a frozen one: iteration continues against the real build on real glass — small refinements as the owner sees screens in the product, not new directions on mocks.

**The system — "airy pill minimalism":** monochrome interface, color only ever in content.

- **Ground:** `linear-gradient(135deg,#D9E6F2 0%,#EDF2F6 34%,#F7F7F5 70%,#F5F3EF 100%)` — barely-tinted air, never flat grey.
- **Surfaces:** floating white, **no borders anywhere**, whisper shadows only: cards `0 2px 6px rgba(40,60,90,.05), 0 10px 28px rgba(40,60,90,.05)`; small pills slightly lighter. Nested fills `#F1F4F8`; progress track `#E9EEF4`; done-segments as hatched ink stripes (`repeating-linear-gradient(90deg,#121214 0 5px,transparent 5px 10px)`).
- **Ink:** text `#121214`; functional secondary `#5B6472` (6.4:1 — the floor for any text that informs); decorative muted `#8A94A3` only at 14px+ for labels/meta.
- **CTAs:** ink pills — `#121214`, radius 999, height ≥56px, white text, weight 500. One primary CTA per screen.
- **Rail:** floating circular buttons 52–54px; inactive white circles, active a solid ink circle; **labels always visible** beneath (11.5px/500). No information behind hover, anywhere — the device has no hover.
- **Radii:** hero cards 28–30, cards 24, sheets 26, list rows 16–17, everything interactive 999.
- **Type (Inter Tight only):** weights capped at **600** — hierarchy comes from size and grey, never bold. Apple-style tracking by size: ≥28px −0.02 to −0.03em · 17–24px −0.01em · 14–16px 0 · ≤13px +0.01em. Sentence case everywhere; no uppercase micro-labels; tabular numerals for money; title line-height 1.05–1.15, body 1.4–1.5. 14px floor for functional copy.
- **Paper is exempt:** receipts, the License, tickets keep their shipped material style (white, torn, IBM Plex Mono) — they are objects, not interface.

Canvas v94 is the reference: both Homes, Question, Stand, books-closed, and the menu / what's-next sheets all demonstrate the system.

**Surface priority for the presentation days:** 1 first lesson, 2 Home, 3 parent weekly report, 4 first receipt, 5 onboarding. License styling deferred.

**Explicitly NOT in January:** structural relayout (column reversal, full-width practice row, icon rail, play-circle removal), illustrations, lavender parent mode, any new navigation. Those live in the February backlog. During the pilot the app must be boringly stable; per-family feature flags gate anything that lands mid-pilot, and **controls never move for a family mid-stream.**

---

## 1. Persistent business ownership (5 days)

Turn "the stand opens after the lesson" into "her company." First session: she names the business (suggested names + custom), picks a logo (4–6 curated options, **no editor**), a stand color scheme (6 options — content color is allowed; the UI stays mono), a first product, and a goal. Every decision persists and shows everywhere her stand appears.

**The goal is a fill-in-the-blank sentence, never a number:**
> I'm building **Talia's Lemonade** so I can add **a smoothie machine** to my stand.
Bold slots are her selections (underlined, generous touch area). Cumulative progress only — no deadlines, no projections, no shortfall display, no monetary targets.

**One recurring customer** (Karla). Her order waits, never expires, is dismissible in one tap with no explanation asked and a cheerful response. The character is optional: in direct mode the same math arrives as a plain order ticket.

**Age skin:** same mechanics, two copy layers — "my lemonade stand / make drinks / pick a flavor" vs. "my beverage company / fulfill orders / manage inventory." The kid chooses. Mostly copy.

**Caps:** no repeated customization prompts; customization never required before starting; log business-time and lesson-time as separate metrics.

**Narrative laws — extend `adhd-laws.test.js` to language.** A lint over every bank string and Hope line fails the build on pressure patterns: "waiting for you", "don't forget", "needs you", "your stand has been closed", "missed", or any disappointment on dismissal. Orders are "available", never "pending". The only re-entry line: *"Welcome back. Everything is where you left it."* The software already can't punish her; now the words can't either.

## 2. Independent-routine completion (4 days)

One-button start, the plan sheet, and the help ladder are shipped. Finish the frame around them:

- **Take a break, exact state restore.** Preserve: current question + its generated numbers, manipulative arrangement, partial answer, active teach strategy, revealed hints, worked-example step, business state, earned Kredits, independent/assisted flag. On return Hope offers "continue where you stopped, or hear that step again?" — never auto-restarts narration.
- **Short-day option** (Quick / Regular / Keep going). Same academic difficulty, split at checkpoints, unfinished work preserved, no duplicate pay, nothing accumulates as overdue. Track whether short days lead to completion or to avoidance of specific skills.
- **A genuine finish:** "You're done for today. You completed your order and learned X. Your work is saved." Stopping is as easy as starting; nothing feeds.
- **Session 1 teaches that help is safe:** Hope demonstrates the help button before it's needed — "you keep everything you've earned."

## 3. Kampus IRL (1 day of software)

One pre-authored five-minute household challenge per week, delivered inside the parent report, matched to the skill just practiced. Parent logs the outcome with one tap: *did it independently / needed help / couldn't yet / no time / didn't want to / didn't have materials* (each answer diagnoses something different). Optional, no Kredits attached initially, no uploads. The 24 grade-week briefs are authored by hand (owner + strategy session), not generated.

## 4. Curriculum gaps, pilot path only (6 days)

Close the `gaps` flags **only for the units the ten pilot kids hit in Jan–Feb** (per placement; e.g. Grade 3 units 1–2: equalGroups, mulAsRepeatedAdd, divAsSharing, familySequencedFacts). Nothing else.

**The context rule (replaces "no naked numbers"):** *No new concept without a meaningful context; no mastered concept without transfer beyond it.* Intro numbers are chosen for instruction (3×4, never $3.75×13 pulled from live state); her stand's name and world frame the scene; transfer to other contexts (crackers, pencils) rides the existing mixed/review days.

**Every new generator declares:** operand ranges, allowed operations, prerequisites, decimals/remainders permitted, valid business-state conditions, a deterministic fallback scene, and a frozen snapshot of business state per problem.

**Voice:** clips for all new lines via the content-addressed pipeline. **First close the filtered-run stale-sha gap in the manifest guard** (the known `--only`/`--budget` bug) so partial runs can't mark skills complete. **Release blocker:** spoken quantities must match displayed quantities — a kid seeing 12 while Hope says 16 ships nothing.

## 5. Presentation pass (3 days)

Section 0 into `tokens.js` and the five priority surfaces, in order. Record in `packages/ui/CHANGES.md`. Nothing structural.

## 6. Instrumentation, dashboard, sign-in, reliability (5 days)

- **Sign-in fix, week 1:** add "have a code?" — email OTP entry (`verifyOtp`, template gets `{{ .Token }}`) so a parent reading mail on their phone can sign in the iPad. COPPA shape unchanged: only the parent authenticates, kids keep PIN-only.
- **Events:** verify every pilot metric has an emitter (event-emitters test), add: business-time vs lesson-time, redemption events, break/resume, short-day choice, dismissed orders.
- **Founder dashboard:** a Node script pulling Supabase events → static HTML. Ten family rows: last active, sessions/week, lesson days, position in sequence, help-ladder mix, re-teach triggers, business vs lesson minutes, redemptions + the 7-day post-redemption window, IRL outcomes, product version/flags. Cohort view: the five targets, weekly voluntary-start curve (novelty decay), per-family usage heatmap. Plus a manual-entry section for weekly parent check-ins — **voluntary-vs-prompted cannot come from app events.** No service keys in the static site; the script runs locally.
- **Reliability:** full gauntlet green on every landing (`npm test`, build, `test:webapp`, `test:layouts`); every report independently verified before it counts.

## 7. Pilot operations (founder work, not dev-days)

- **Baseline interview** per family: current days/week of math, prompts needed to start, minutes of active help, frustration frequency, what was tried before and why it stopped, last voluntary math, "what would make Kampus indispensable" — plus the behavioral needs questions (reading aloud? surprises? story vs direct? celebrations?) that hand-set each kid's Focus Settings. Place each kid by readiness, not grade label.
- **Week-1 arc:** Day 1 trust (8–12 min, one choice, one success, one Hope moment, one visible stand change, a clear ending — no diagnostic, no tutorial wall). Day 2 independent return. Day 3 successful struggle using help. Day 4 transfer + first IRL challenge.
- **Measurement discipline:** classify every sampled session's initiation (spontaneous / child-selected / routine / parent-directed / parent-negotiated — a routine start is a success for a routine-loving kid, not a failure). Track three independences separately: navigation, learning (uses Hope, no adult), academic. Log founder concierge minutes per family — that's the automation backlog. Courtesy-bias questions, not satisfaction questions. Log which version each family runs.
- **Week-4 targets:** 8/10 retained (2+ days in week 4) · 6/10 voluntary return · 7/10 independent completion · 4/10 organic word-of-mouth · 2+ families requesting access through pilot families. Exit: *"If Kampus disappeared tomorrow, what would you go back to, and what would you miss most?"* then *"Have you mentioned Kampus to anyone? What did you tell them?"*

## Build order (December sprint)

| Sitting | Lands |
|---|---|
| 1 | Instrumentation + events, OTP sign-in, voice stale-sha fix, finish screen |
| 2 | Presentation tokens (mono spec), break/restore + short day |
| 3 | Gap generators + context rule + voice clips |
| 4 | Business naming/branding/goal sentence + narrative-law lint |
| 5 | Recurring customer + dismissal, age skin, IRL logging |
| 6 | Founder dashboard, full-gauntlet hardening pass, deploy + freeze |

Each sitting ends with the gauntlet green and an independently verified report before the next begins. If scope must shrink: cut business customization options first; never cut measurement, reliability, or curriculum gaps.

**Calendar:** build Dec 21–31 (Talia uses the finished build immediately — she is family zero). Recruiting asks go out before Dec 24 and resume Dec 26. Baseline interviews Dec 29–Jan 4. Pilot day 1: the first Monday of January. The pilot itself cannot compress into December: measurement weeks need normal family routine, and Christmas-week data on "voluntary return" and "independence" would be garbage. Starting in January is measurement validity, not slowness.

## Not in scope (hold, with triggers)

More curriculum breadth · other subjects · illustrated neighborhood/worlds · second businesses · AI tutor · AI-generated curriculum · diagnostic engine (place 10 kids by hand) · economy restructuring · passport/badges · referral program (would destroy the organic-WOM measurement) · social features · native apps · physical centers · structural redesign · illustrations (post-pilot, likely with a human designer and real usage data).
