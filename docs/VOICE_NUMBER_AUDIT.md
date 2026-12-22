# Spoken-quantity audit — 22 Dec 2026

> **CLOSED, and now a gate.** The owner triaged all twelve hits on 22 Dec 2026 and
> ruled: subFrac was real drift but the defect was in the **panel**, not the voice —
> its bar context ended in the future tense ("You'll remove four of them") and the
> layout never enacted the removal, so the worked example never finished its own
> problem on screen and Hope alone carried the answer. Fixed by appending
> "Five twelfths left." to the bar context; the voice is unchanged and no clip was
> regenerated. The other eleven are allowlisted as grammar in `IDIOM_EXEMPTIONS`,
> each with its reason. The bank now reports **0 hard hits**, and the check is a
> blocker in `npm test` over all 697 lines, not just the four assistant-authored
> skills. The drift class is closed before a pilot kid could hear it.
>
> Separately, the one declared narrative-law violation was also closed: addBig's
> "don't forget the one you carried" now reads "and the one you carried comes too"
> (owner-approved reword), its single clip was regenerated for 45 credits, and
> `KNOWN_VIOLATIONS` is empty.

The §4 release blocker run across the whole spoken bank, as a one-off report rather
than a gate (owner's ruling: *"real drift gets fixed, legitimate idiom gets
allowlisted"*). Reproduce with:

```bash
node scripts/audit-voice-numbers.mjs
```

**83 skills · 697 lines · 610 carrying a quantity.** 5 move-intro lines have no panel
of numbers behind them and are counted as not-applicable rather than reported clean —
saying "no hits" about text nothing examined is the same class of lie this check
exists to catch.

## The headline

**12 hard hits, and on my reading 11 of them are English rather than arithmetic.**
One is worth your eyes.

That is a good result for the bank and a chastening one for my instrument. The first
run reported **95**. Every one of the 83 that disappeared was a bug in the reader,
not a fix to the bank — see "What the first run got wrong" below, because it is the
more useful half of this document.

## The one that may be real

| Line | Panel |
|---|---|
| `subFrac.steps[0]` *takeaway* — "Three quarters is nine twelfths — you'll remove four of them. **Five** twelfths left." | bar: `parts 12`, `target 9`, context "Three quarters is nine twelfths. You'll remove four of them." |

The panel shows 12, 9 and 4. It never shows **5**. Hope states the answer to
3/4 − 1/3 and the screen does not carry it.

Two defensible readings, and it is your call which this is:

- **Deliberate.** The voice completes what the bar implies — the shaded remainder
  *is* five twelfths, and naming it is the point of a takeaway.
- **Drift.** A kid who is told "five twelfths" and sees no five has to take it on
  faith, which is the exact gap the rule exists to close.

If it is deliberate, it wants an exemption with that reason recorded. I have not
added one: the whole value of the allowlist is that each entry is a decision someone
made, and guessing yours would hollow it out.

## The eleven I read as idiom

Number words doing grammatical work. A kid hears no quantity in any of these.

| Line | Says | The words |
|---|---|---|
| `eqFrac.more[0]` bar.shade | 1 | "**One more**, backwards this time." |
| `unitRate.steps[0]` prompt | 2 | "**Two bags** of lemons" — counts the faceoff cards |
| `addInt.steps[2]` pick | 0 | "Start **below zero**" — the line's landmark |
| `addInt.reteach[0]` row.1 | 1 | "**One more**, starting below zero" |
| `twoStep.steps[0]` row.4 | 1 | "**One multiply** left" |
| `twoStep.more[0]` row.1 | 1 | "**One more**, with a minus in it" |
| `twoStep.reteach[0]` row.1 | 1 | "a five-block on **one pan**" |
| `cmpInt.steps[0]` pick | 1 | "Tap the warmer **one**" — pronoun |
| `meanMedian.steps[0]` row.1 | 1 | "that **one** wild forty" |
| `doubleSub.steps[0]` line.start | 2 | "**Two dips**" — counts the subtractions |
| `decNotation.steps[1]` pick | 1 | "a **one hundredth** of a dollar" — a fraction's name |

All eleven are owner-authored. None is a mistake; all eleven need an allowlist entry
if this is to become a gate, because the reader cannot distinguish a determiner from
a count and **should not try** — a cleverer reader that guessed at grammatical frames
would start waving real drift through for the sake of a tidier report.

## Already exempt

Two entries are signed off and still printed, so a wrong call can be found and
withdrawn rather than disappearing:

- `equalGroups.reteach[0] row.2` — "what **one** group hold", determiner
- `divAsSharing.reteach[0] row.1` — "**one** at a time", idiom for sharing

## The soft tier — 164, and not a to-do list

Quantities that are on the step but not on the row the line cues. Usually correct:
she previews the next row, or restates the question while pointing at the first. It
is listed because a genuine mis-cue would hide here, and it never gates.

## What the first run got wrong

95 → 12 with no change to a single authored line. Each of these was a real defect in
the instrument, and each would have sent you a batch of correct lines to "fix":

1. **The re-teach narrates the wrong panel.** The biggest one. The app builds the
   re-teach from `PLAN_B[skill][0] || SECOND_EXAMPLES[skill][0]`
   (`apps/web/src/year.js:274`) — a *different* example on purpose, which is what a
   re-teach is for. Comparing those lines against the first teach panel condemned
   every correct one: unitRate's "forty-two dollars for three hours of pet-sitting"
   is precisely what `SECOND_EXAMPLES[unitRate][0]` puts on screen. The blocker test
   had the same bug and passed only because the four new skills' re-teach lines name
   no quantities.
2. **English says multi-digit numbers in groups.** "One forty-eight" is 148, "eight
   forty-three" is 843, "seven hundred twenty" is 720. Read as pairs, those became
   48, 43 and 20 "missing" from screens plainly showing 148, 843 and 720. Rather
   than parse English, the reader now offers composite readings and accepts any that
   is on screen — the safe direction, since sixteen-over-twelve has no alternative
   reading that lands on 12.
3. **Punctuation is a barrier.** Stripping it merged "twenty. **Two** of them" into
   22 and "four, six, five, FORTY, **five**" into 45 — quantities nobody said,
   reported missing from screens that never had them.
4. **Decimals are spoken digit by digit.** "Point two five" is the 25 on screen, not
   a 2 and a 5. Every decimal panel says all its figures this way.
5. **Superscripts are digits.** The powers panels write `5¹` and `5⁰`, which `\d`
   does not match, so "five to the zero" was a number not on screen while the screen
   said `5⁰ = 1`.
6. **Guessed field names.** The first `visibleOn` invented `bar.total` and
   `line.from`. The real fields are `bar.parts/target/context` and
   `line.min/max/start/delta/answer`. It would have reported a clean bank about text
   it never read — which is why the shapes are now taken from the bank rather than
   assumed.

The reader lives in `packages/engine/src/spoken-numbers.js` and is shared by the
audit and the blocker test on purpose. Two copies would mean the audit could clear a
bank the gate then rejects, with nothing to say which was lying.

## Promoting it to a blocker

Once the twelve are triaged and the exemptions recorded:

```bash
node scripts/audit-voice-numbers.mjs --gate
```

Exits 1 on any hard hit. Verified by mutation: changing one line to say "sixteen"
over a row showing twelve blocks it, and so does moving the pet-sitting rate from
$42 to $47 on an owner-authored line.
