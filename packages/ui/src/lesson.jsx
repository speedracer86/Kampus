/* The Daily Lesson — STYLE_GUIDE §0 "Daily lesson" (7a desktop, 7b phone).

   Five moves, in order: Warm-up (drawn from the review queue) -> New idea (the
   teach phase, with its cheat-sheet column and hands-on steps) -> Guided (fading
   scaffolds) -> Mixed (interleaved) -> Prove it (no help; a miss branches into a
   re-teach and two fresh questions).

   The runner owns only session state and never persists anything: questions,
   teach content and pricing all arrive as props, and everything the backend
   needs leaves through onEvent (answer, teach_used, move_complete, reteach,
   lesson_complete). No timer appears anywhere — the lesson is untimed by rule. */
import { color, type, radius, font, numeral, dollars,
  air, airShadow, airRadius, airType } from './tokens.js';
import { Button, Kicker, Blob } from './primitives.jsx';
import { useWidth, speak } from './util.jsx';
import { Question, rich, richWords, plainSpeech } from './question.jsx';
import { INTERACTIVES } from './interactives.jsx';
import { TEACH_LAYOUTS, TakeawayBand, NotesCounter, voiceMode, TeachStage } from './teach-layouts.jsx';
import { CountUp, Confetti, useReducedMotion } from './juice.jsx';
import { celebrationLevel } from '@kampus/engine';
import { useScript, clipsFor, clipMetaFor, useSpokenLine, SweptLine, rateFor, whenVoiceQuiet, VoiceBar, SLOWER_RATE } from './say-it-show-it.jsx';

const lBase = { fontFamily: font.family, boxSizing: 'border-box' };
export const MOVES = ['warmup', 'new', 'guided', 'mixed', 'prove'];
const MOVE_LABEL = { warmup: 'Warm-up', new: 'New idea', guided: 'Guided', mixed: 'Mixed', prove: 'Prove it' };

/* Mirrors packages/engine/src/metrics.js lessonReadiness/lessonEarnsPay, for the same
   reason defaultPricer mirrors payout.js: this library is zero-dependency by contract,
   so it cannot import the engine. The engine is the tested source of truth; these two
   predicates are four lines each and are kept deliberately trivial so they cannot
   drift in behaviour. AUDIT B4. */
const REQUIRED_MOVES = ['guided', 'prove'];
const lessonReadiness = (moves = []) => {
  const missing = REQUIRED_MOVES.filter(id => {
    const m = moves.find(x => x.id === id);
    return !m || !(m.questions?.length > 0);
  });
  return { playable: missing.length === 0, missing };
};
const lessonEarnsPay = (answered = {}) => REQUIRED_MOVES.every(id => (answered[id] || 0) > 0);

/** Mirrors packages/engine/src/payout.js so the library stays dependency-free.
    apps/web passes the engine's own payout() in as `pricer`; this is the fallback. */
const MULT = (s) => (s >= 10 ? 3 : s >= 6 ? 2 : s >= 3 ? 1.5 : 1);
const defaultPricer = ({ tier = 1, streak = 1, firstTry = false, teachUsed = false, tokenUsed = false }) => {
  const mult = MULT(streak);
  let amount = Math.round((8 + 4 * tier) * mult);
  const pills = [];
  if (mult > 1) pills.push({ label: `×${mult} streak`, kind: 'streak' });
  if (firstTry) { amount += 5; pills.push({ label: '+5 first try', kind: 'first' }); }
  if (teachUsed && tokenUsed) pills.push({ label: 'token used · full pay', kind: 'token' });
  if (teachUsed && !tokenUsed) { amount = Math.ceil(amount / 2); pills.push({ label: 'half pay · help', kind: 'help' }); }
  return { amount, pills };
};

/** §0 top bar: five labelled columns, one 6px segment per question, clickable to jump. */
export function LessonSpine({ moves, active, progress, earned, tokensLeft, onJump, phone }) {
  return <div style={{ ...lBase, display: 'flex', alignItems: 'flex-end', gap: phone ? 10 : 18, flexWrap: 'wrap' }}>
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${moves.length}, 1fr)`, gap: phone ? 8 : 14, flex: 1, minWidth: phone ? '100%' : 460 }}>
      {moves.map((m, mi) => {
        const segs = Math.max(1, m.questions?.length || 1);
        const done = progress[m.id]?.done || 0;
        const isCurrent = mi === active;
        return <button key={m.id} onClick={() => onJump && onJump(mi)} style={{ ...lBase, border: 'none', background: 'none',
          padding: 0, textAlign: 'left', cursor: onJump ? 'pointer' : 'default' }}>
          {!phone && <>
            <div style={{ fontSize: 13, fontWeight: 600, color: isCurrent ? air.ink : air.secondary }}>{MOVE_LABEL[m.id]}</div>
            <div style={{ fontSize: 11.5, color: air.secondary, marginBottom: 7 }}>{m.meta || ''}</div>
          </>}
          <div style={{ display: 'flex', gap: 3 }}>
            {Array.from({ length: segs }, (_, i) => <span key={i} style={{ flex: 1, height: 6, borderRadius: 3,
              background: i < done ? color.green : isCurrent && i === done ? air.ink : air.track }} />)}
          </div>
        </button>;
      })}
    </div>
    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
      <span style={{ ...lBase, background: color.greenTint, color: color.greenDeep, borderRadius: airRadius.pill,
        padding: '7px 13px', fontSize: 13, fontWeight: 600 }}>+${earned} today</span>
      <span style={{ ...lBase, display: 'inline-flex', alignItems: 'center', gap: 6, background: air.surface,
        borderRadius: airRadius.pill, padding: '7px 13px', fontSize: 13, fontWeight: 600 }}>
        Teach Tokens
        {Array.from({ length: 3 }, (_, i) => <i key={i} style={{ width: 9, height: 9, borderRadius: airRadius.pill,
          background: i < tokensLeft ? color.gold : 'transparent', boxShadow: i < tokensLeft ? 'none' : `inset 0 0 0 1.5px ${air.ink}` }} />)}
      </span>
      <span style={{ ...lBase, background: air.surface, borderRadius: airRadius.pill, padding: '7px 13px', fontSize: 13, fontWeight: 600 }}>Untimed</span>
    </div>
  </div>;
}

/** The teach phase: cheat-sheet column on the left, one step at a time on the right.
    Each step gates Next — reading is not enough, the step has to be solved.

    Two shapes of step are supported. A §0b step carries `layout` and its payload
    and renders through TEACH_LAYOUTS; the older shape (prompt/body, optional
    `interactive`) still renders as it did, so panels the bank has not upgraded
    keep working. Lesson state is {stepIdx, solved[], notes[]} — notes are what
    "Write it down" appends, and they are the cheat-sheet column she keeps. */
export function TeachSteps({ teach, grade = 6, worldColor, blobDir = '/blobs/', voice, muted = false, autoRead = true,
  onDone, onEvent = () => {}, phone, voiceRate, onRate, onMuted }) {
  // The second worked example is IN teach.steps, spliced in by the seam (year.js)
  // before the final Try it. It used to sit behind a "Show me another one" button;
  // owner verdict, Nov 2026: an opt-in affordance asks for exactly the executive
  // function an ADHD kid is short on, so the kid who needs it most never taps it.
  // The full teaching is the default; nothing here is gated on asking.
  // Never dereference a missing teach: the phase/move mismatch above is fixed at
  // source, but rendering nothing beats taking the application down with it.
  const steps = teach?.steps || [];
  const [at, setAt] = React.useState(0);
  // A step with nothing to solve is solved on arrival; a layout or an interactive
  // has to be done. Next reads this array and nothing else.
  const [solved, setSolved] = React.useState(() => steps.map(s => !s.interactive && !s.layout));
  const [notes, setNotes] = React.useState([]);
  const [fresh, setFresh] = React.useState(null);     // the note highlighted for one beat
  // The cue from the line Karla is on. A nonce rather than a plain string so the
  // same cue twice running (Again, or two lines that both pulse) fires twice.
  const [cue, setCue] = React.useState({ name: null, nonce: 0 });
  const step = steps[at];
  const canNext = solved[at];
  const setSolvedAt = (i, v) => setSolved(s => (s[i] === v ? s : s.map((x, j) => (j === i ? v : x))));
  // Clear the cue when the step changes: a cue left over from the previous step
  // would fire into a layout it was never written for.
  React.useEffect(() => { setCue(c => ({ name: null, nonce: c.nonce })); }, [at]);

  const Interactive = step?.interactive ? INTERACTIVES[step.interactive] : null;
  const Layout = step?.layout ? TEACH_LAYOUTS[step.layout] : null;
  const mode = voiceMode(grade);

  const writeNote = () => {
    const note = step?.takeaway;
    if (!note || notes.includes(note)) return;
    setNotes(n => [...n, note]);
    setFresh(note);
    onEvent('note_written', { index: at, note });
    setTimeout(() => setFresh(null), 1400);
  };

  const column = <div>
    <Kicker style={{ marginBottom: 14 }}>
      Kampus Class · 2–3 min<NotesCounter count={notes.length} /></Kicker>
    {steps.map((s, i) => {
      const isDone = i < at && solved[i], isNow = i === at;
      return <button key={i} onClick={() => i <= at && setAt(i)} style={{ ...lBase, display: 'flex', gap: 14, width: '100%',
        textAlign: 'left', background: 'none', border: 'none', padding: 0, cursor: i <= at ? 'pointer' : 'default' }}>
        <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', flex: 'none' }}>
          <span style={{ width: 24, height: 24, borderRadius: airRadius.pill, display: 'grid', placeItems: 'center',
            fontSize: 13, fontWeight: 600, color: isDone ? '#fff' : air.ink,
            background: isDone ? color.green : 'transparent',
            boxShadow: isDone ? 'none' : `inset 0 0 0 ${isNow ? 2 : 1.5}px ${isNow ? air.ink : 'rgba(35,37,43,.22)'}` }}>
            {isDone ? '✓' : ''}</span>
          {i < steps.length - 1 && <span style={{ width: 1.5, flex: 1, minHeight: 26, background: 'rgba(35,37,43,.14)' }} />}
        </span>
        <span style={{ paddingBottom: 18 }}>
          <span style={{ display: 'block', fontSize: 20, fontWeight: 600, color: isNow || isDone ? air.ink : air.secondary }}>
            {s.title || s.verb || `Step ${i + 1}`}</span>
          {isDone && s.takeaway && <span style={{ display: 'block', fontSize: 17, fontWeight: 400, color: air.secondary, marginTop: 4 }}>{s.takeaway}</span>}
        </span>
      </button>;
    })}
    {/* The notes she wrote down, in the column she will look at during the mission. */}
    {!!notes.length && <div style={{ marginTop: 6 }}>
      <Kicker style={{ marginBottom: 10 }}>Your notes</Kicker>
      {notes.map(n => <div key={n} style={{ fontSize: 16, lineHeight: 1.4, padding: '10px 12px', marginBottom: 6,
        borderRadius: 12, background: fresh === n ? color.greenTint : 'transparent',
        transition: 'background .5s ease' }}>{n}</div>)}
    </div>}
  </div>;

  const kicker = step?.layout
    ? `New idea · step ${at + 1} of ${steps.length}${step.verb ? ` · ${step.verb}` : ''}`
    : null;
  const promptSize = phone ? 23 : (String(step?.prompt || '').length > 56 ? 32 : 34);
  /* The size the prompt actually renders at — band a gets 40 on desktop. ONE
     variable, because the spoken line is supposed to match it: two expressions
     drifted apart the moment the hero script arrived (34 against the h2's 40). */
  const headlineSize = Layout ? (mode === 'a' && !phone ? 40 : promptSize) : (phone ? 24 : 36);

  /* Say-it-show-it owns the read on this surface — the voice bar and, where the
     bank has a script and the manifest has clips, the swept script under it. A
     step with neither still gets the bar and reads its prompt aloud.

     NOTE for anyone touching this: nothing below feeds `solved`, `canNext` or Next
     in any way. Audio never gates (docs/VOICE_PASS.md §2) and the spec asserts the
     gating logic is identical with clips present. */
  // Resolved from the step's own voiceRef, never from its on-screen position.
  const sayLines = step?.speakLines;
  const clips = step?.voiceRef && voice?.manifest
    ? clipsFor(voice.manifest, voice.skill, step.voiceRef.kind, step.voiceRef.index, voice.base)
    : null;
  // The same entries, unmapped: per-word timings will ride on them.
  const clipMeta = step?.voiceRef && voice?.manifest
    ? clipMetaFor(voice.manifest, voice.skill, step.voiceRef.kind, step.voiceRef.index)
    : null;
  /* THE VOICE BAR IS THE SHEET'S FIRST ROW (§0c), so the sheet itself carries no
     padding: the bar sits at its edges and the body below has its own. And
     say-it-show-it is rendered for EVERY step, script or not — it is what owns
     the voice state, so a step the bank has not scripted still gets the bar and
     still reads its prompt through the browser voice. VoiceRow, which used to
     stand in for exactly that case with a different chrome, is gone. */
  /* The body's left edge has to be the BAR's left edge (§0c's whole point was
     that the reader, the prompt and the controls stopped agreeing): 16 on phone,
     40 on desktop, matching the bar's own padding. */
  const sheetPad = phone ? '20px 16px' : '32px 40px';
  const voiced = useScript({
    autoplay: autoRead,
    lines: sayLines || [], clips, meta: clipMeta, muted, phone,
    mode, worldColor: worldColor || air.ink, blobDir, voiceRate, onRate, onMuted,
    speak, fallbackText: step?.speak || step?.prompt,
    onCue: (name, i) => {
      setCue(c => ({ name, nonce: c.nonce + 1 }));
      onEvent('speak_line', { cue: name, index: i, step: at });
    },
  });
  const body = <div style={{ background: air.surface, borderRadius: airRadius.sheet, padding: 0, overflow: 'hidden' }}>
    {voiced.bar}
    <div style={{ padding: sheetPad }}>
    {voiced.script}
    {kicker && <Kicker style={{ marginBottom: 10 }}>{kicker}</Kicker>}
    {/* `prompt` and `takeaway` highlight what they name — the only two cues that
        point at screen furniture rather than at the math. Safe on a Try it: they
        draw the eye and change nothing. */}
    <h2 style={{ fontSize: headlineSize,
      fontWeight: 600, letterSpacing: '-.025em', lineHeight: 1.2, margin: '0 0 22px',
      background: cue.name === 'prompt' ? color.goldTint : 'transparent',
      borderRadius: airRadius.row, transition: 'background .3s',
      boxShadow: cue.name === 'prompt' ? '0 0 0 8px ' + color.goldTint : 'none' }}>{step?.prompt}</h2>
    {/* THE WORKED ANIMATION (§0c). It illustrates the step's own number and sits
        between the prompt and the work, because it is what the prompt just said
        happening. Drawn only where the bank authored one: a step without `stage`
        renders exactly as it did before stages existed, and NOTHING on the path
        to solving the step consults it. */}
    {step?.stage && <TeachStage stage={step.stage} index={at} of={steps.length} phone={phone} />}
    {/* Keyed by step identity, not left to React's reconciler: two walks in a row
        are the same component type, and an un-keyed layout keeps the previous
        step's reveal state — the next walk arrives pre-revealed and self-solved,
        or pre-revealed and UNSOLVABLE, since its reveal effect never re-fires.
        The key makes every step start un-revealed and earn its own solve. */}
    {Layout && <Layout key={step.id ?? at} step={step} solved={solved[at]} phone={phone} cue={cue}
      onSolve={(ok) => { setSolvedAt(at, ok); if (ok) onEvent('teach_solved', { index: at, layout: step.layout }); }} />}
    {Interactive && <Interactive key={step.id ?? at} {...(step.config || {})} onSolve={(ok) => setSolvedAt(at, ok)} />}
    {!Interactive && !Layout && step?.body && <div style={{ fontSize: 18, lineHeight: 1.55 }}>{step.body}</div>}
    {/* The takeaway band only opens once the step is actually solved. */}
    {canNext && step?.takeaway && <TakeawayBand note={step.takeaway} written={notes.includes(step.takeaway)}
      lit={cue.name === 'takeaway'} onWrite={writeNote} phone={phone} />}
    <div style={{ display: 'flex', gap: 10, justifyContent: 'space-between', marginTop: 28, paddingTop: 20 }}>
      <Button variant="outline" size="sm" disabled={at === 0} onClick={() => setAt(a => Math.max(0, a - 1))}>Back</Button>
      <Button variant="ink" size="sm" disabled={!canNext} onClick={() => {
        onEvent('teach_step', { index: at, id: step?.id });
        if (at + 1 < steps.length) return setAt(at + 1);
        onDone();
      }}>{at + 1 < steps.length ? 'Next' : 'Start the mission →'}</Button>
    </div>
    </div>
  </div>;

  return <div style={{ ...lBase }}>
    {phone ? <>{body}<div style={{ marginTop: 20 }}>{column}</div></>
      : <div style={{ display: 'grid', gridTemplateColumns: '340px 1fr', gap: 48, alignItems: 'start' }}>{column}{body}</div>}
  </div>;
}

/** A Snag with no honest distractors: the question, then the answer on request.
    Nothing is scored here either way — the Snag never pays and never penalises. */
export function SnagReveal({ sn, shown, onReveal, phone, sweep, mode = 'c', worldColor,
  blobDir = '/blobs/', muted = false, onRate, onMuted }) {
  const [localQuiet, setLocalQuiet] = React.useState(false);
  const quiet = muted || localQuiet;
  return <div style={{ ...lBase, background: air.surface, borderRadius: airRadius.sheet, padding: 0, overflow: 'hidden' }}>
    <VoiceBar mode={mode} phone={phone} worldColor={worldColor || air.ink} blobDir={blobDir}
      speaking={!!sweep?.speaking} muted={quiet}
      onPlay={() => {
        if (quiet) { setLocalQuiet(false); onMuted?.(false); }
        sweep?.onRead?.(undefined, { force: quiet });
      }}
      onSlower={() => { onRate?.(SLOWER_RATE); sweep?.onRead?.(SLOWER_RATE); }}
      onQuiet={(next) => { setLocalQuiet(next); onMuted?.(next); }} />
    <div style={{ padding: phone ? '22px 16px' : '32px 40px' }}>
    {/* Through rich(), like every other question: this one rendered its string
        raw, so a fraction or an exponent in a Snag would have printed its tags. */}
    <h2 style={{ fontSize: phone ? 24 : 34, fontWeight: 600, letterSpacing: '-.025em', lineHeight: 1.25, margin: 0 }}>
      {rich(sn.q, sweep && sweep.word >= 0 ? sweep : undefined)}</h2>
    {shown
      ? <div style={{ marginTop: 22, background: color.greenTint, borderRadius: airRadius.row, padding: phone ? '16px 18px' : '20px 24px' }}>
        <Kicker style={{ marginBottom: 6 }}>What it was</Kicker>
        <div style={{ fontSize: phone ? 26 : 34, fontWeight: 600, color: color.greenDeep }}>{sn.ans}</div>
      </div>
      : <>
        <p style={{ fontSize: 17, color: air.secondary, lineHeight: 1.5, marginTop: 16 }}>
          Say it out loud or just think it. Then look — this one is not marked.</p>
        <Button variant="outline" style={{ marginTop: 18 }} onClick={onReveal}>Show me what it was</Button>
      </>}
    </div>
  </div>;
}

/* Karla hosts every move (owner, Nov 2026).

   A kid used to arrive at four questions with nobody introducing them. One
   spoken line when a move opens says what this stretch is for — "Quick ones
   first", "Last stretch. No help on these" — so the shape of the lesson is
   audible, not just inferred from a label.

   Band policy is the one that already governs the voice: a is read to without
   asking, b has the companion to tap, c reads the line. And like everything
   else in the voice path, it cannot gate — it renders above the move and
   touches nothing the move depends on. */
function MoveHost({ intro, voice, mode = 'c', muted = false, autoNarrate = true, worldColor, blobDir = '/blobs/', phone }) {
  const src = intro && voice?.manifest
    ? (clipsFor(voice.manifest, intro.voiceSkill, intro.kind, intro.index, voice.base) || [])[0]
    : null;
  const meta = intro && voice?.manifest
    ? (clipMetaFor(voice.manifest, intro.voiceSkill, intro.kind, intro.index) || [])[0]
    : null;
  const line = useSpokenLine({ src, text: intro?.say, meta, muted, rate: rateFor(mode, voice?.rate) });
  const { play, stop } = line;
  // The manifest arrives a moment after the first render, so auto-play waits for
  // it to SETTLE (null means not yet, an object means answered). Speaking before
  // then used the browser voice every time on a cold load, and then got cut off
  // by the clip when it turned up.
  const settled = !!voice?.manifest;
  React.useEffect(() => {
    /* autoNarrate false = she came back from a break and chose to pick up rather
       than hear it again (pilot plan §2). The line is still here and the replay
       control still works; it just does not start talking at her unbidden. */
    const cancel = (intro && settled && mode === 'a' && !muted && autoNarrate)
      ? whenVoiceQuiet(() => play(undefined, { auto: true })) : null;
    return () => { cancel?.(); stop(); };
  }, [intro?.say, settled, mode, muted, autoNarrate]);   // eslint-disable-line react-hooks/exhaustive-deps
  if (!intro) return null;

  return <div data-move-host style={{ ...lBase, display: 'flex', alignItems: 'center', gap: 12,
    marginBottom: phone ? 14 : 18, flexWrap: 'wrap' }}>
    {mode !== 'c' && <button onClick={() => play()} aria-label="Hear it again" style={{ ...lBase, border: 'none',
      padding: 0, cursor: 'pointer', width: 44, height: 44, flex: 'none', borderRadius: airRadius.pill,
      background: worldColor || air.ink, display: 'grid', placeItems: 'center', overflow: 'hidden' }}>
      <Blob name="Singing" size={34} dir={blobDir} /></button>}
    <div style={{ fontSize: phone ? 15 : 16.5, fontWeight: 600, lineHeight: 1.4, flex: 1, minWidth: 220 }}>
      {line.speaking && line.word >= 0
        ? <SweptLine plan={line.plan} word={line.word} />
        : <span style={{ color: line.speaking ? air.ink : air.secondary }}>{intro.say}</span>}
    </div>
  </div>;
}

/* The Snag reads too (owner's play-test, Nov 2026).

   It was the one question surface still silent, and it is the FIRST beat of a
   new idea — the kid meets it before anything has been taught, which is the
   worst possible moment to leave her decoding alone.

   One reader for the whole beat: the scene, then the question, as one sentence.
   The held word crosses from the scene paragraph into the question's own
   heading, which is why `rich()` takes an offset and why Question accepts an
   external sweep instead of starting a second voice of its own.

   "No pay, just a look" means there is nothing here to protect: no answer to
   give away, no gate to open. The standard law still holds — nothing read
   aloud points at the answer, and nothing here touches what the Snag records. */
function SnagScreen({ sn, intro, pickable, snagTried, onAttempt, onReveal, phone, tokensLeft, autoRead = true,
  voice, mode = 'c', blobDir = '/blobs/', muted = false, worldColor, onRate, onMuted }) {
  /* Karla's intro, the scene and the question are ONE beat, read by one voice.

     They were three things a moment ago: the move host read the intro with its
     own face and its own clip while this screen read the scene with a second
     face — two companions on one surface and two utterances cancelling each
     other, which is the bug this whole order is about. The intro is folded in
     here instead, so there is one reader, one face, and the kid hears
     "Wait — look at this first", the scene, and the question in that order.

     The cost is that the Snag does not use the recorded move_snag clip; the
     whole beat is one line, and the voice cache will serve it as one clip the
     moment the Worker ships. */
  const introWords = React.useMemo(() => (intro?.say ? richWords(intro.say) : []), [intro?.say]);
  const sceneWords = React.useMemo(() => richWords(sn.scene), [sn.scene]);
  const leadWords = introWords.length + sceneWords.length;
  const words = React.useMemo(
    () => [...introWords, ...sceneWords, ...richWords(sn.q)], [introWords, sceneWords, sn.q]);
  const saying = React.useMemo(
    () => [intro?.say, sn.scene, sn.q].filter(Boolean).map(plainSpeech).join(' ').trim(),
    [intro?.say, sn.scene, sn.q]);
  const clipSrc = voice?.cacheUrl && saying.length <= 200
    ? `${voice.cacheUrl}?text=${encodeURIComponent(saying)}`
    : null;
  const line = useSpokenLine({ src: clipSrc, text: words, speech: saying, muted,
    rate: rateFor(mode, voice?.rate) });
  const { play, stop } = line;
  React.useEffect(() => {
    const cancel = (mode === 'a' && !muted && autoRead) ? whenVoiceQuiet(() => play(undefined, { auto: true })) : null;
    return () => { cancel?.(); stop(); };
  }, [sn.q, mode, muted]);   // eslint-disable-line react-hooks/exhaustive-deps

  const live = line.speaking && line.word >= 0;
  /* The pale "not reached yet" grey belongs INSIDE the line being read, not
     across the whole screen. The beat is three blocks and thirty-odd words, so
     a single sweep spanning all of them left the question greyed for the ten
     seconds it took to read the intro and the scene — which is the "greyed out"
     a kid saw, just not stuck. A block that is not being read right now renders
     normally; only the one she is on carries the sweep. */
  const at = line.word;
  const on = (start, end) => (live && at >= start && at < end ? { word: at, offset: start } : undefined);
  const sweep = { word: on(leadWords, words.length) ? at : -1, offset: leadWords,
    onRead: (r, o) => play(r, o), speaking: line.speaking };

  return <>
    {!!intro?.say && <div style={{ ...lBase, fontSize: phone ? 15 : 16.5, fontWeight: 600,
      lineHeight: 1.4, marginBottom: 12, color: air.secondary }}>
      {rich(intro.say, on(0, introWords.length))}</div>}
    <div style={{ background: air.surface, borderRadius: airRadius.sheet, padding: phone ? 22 : 32, marginBottom: 18 }}>
      <Kicker style={{ marginBottom: 10 }}>The snag</Kicker>
      <p style={{ fontSize: phone ? 18 : 22, lineHeight: 1.45, margin: 0 }}>
        {rich(sn.scene, on(introWords.length, leadWords))}</p>
    </div>
    {pickable
      ? <Question
        snag
        question={{ text: sn.q, answers: sn.answers, correct: sn.answers.indexOf(String(sn.ans)) }}
        context="lesson" tokensLeft={tokensLeft} feedback={null}
        sweep={sweep} worldColor={worldColor} blobDir={blobDir} muted={muted} mode={mode}
        onRate={onRate} onMuted={onMuted}
        onAnswer={onAttempt}
        onHelp={() => {}} />
      : <SnagReveal sn={sn} shown={snagTried} phone={phone} sweep={sweep} mode={mode}
        worldColor={worldColor} blobDir={blobDir} muted={muted} onRate={onRate} onMuted={onMuted}
        onReveal={onReveal} />}
  </>;
}

/** The New idea / re-teach view: title, lede, three ruled step rows, last value green.

    This is the lowest moment in the lesson — she has just missed the prove-it — so
    it is the one teaching surface that most needs Karla's voice, and the last to get
    it (owner's call, Nov 2026). The plumbing is here; the scripts arrive with the
    tranche-3 bank patch. Until they do, `teach.speakLines` is undefined and this
    renders exactly as it did before — no voice row, no highlight, nothing new.

    Two differences from TeachSteps, both deliberate:

      - a `row.N` cue HIGHLIGHTS its row, it does not reveal it. The rows are a
        reference she is reading after a miss; hiding four of them to reveal them
        one at a time takes information away at the worst possible moment.
      - nothing here can be solved, so there is no `onSolve` for a cue to reach.
        `onContinue` is the only control and no cue, clip or audio state touches it:
        the button is enabled from first paint whether or not Karla is talking.
        AUDIO NEVER GATES (docs/VOICE_PASS.md §2), in both directions — it may not
        block her, and it may not advance her either. */
export function ReteachView({ teach, onContinue, label = 'Try one →', phone, autoRead = true,
  voice, muted = false, onEvent, mode = 'c', worldColor, blobDir = '/blobs/',
  voiceRate, onRate, onMuted }) {
  const [cue, setCue] = React.useState({ name: null, nonce: 0 });
  const lines = teach?.speakLines;
  const clips = teach?.voiceRef && voice?.manifest
    ? clipsFor(voice.manifest, voice.skill, teach.voiceRef.kind, teach.voiceRef.index, voice.base)
    : null;
  const clipMeta = teach?.voiceRef && voice?.manifest
    ? clipMetaFor(voice.manifest, voice.skill, teach.voiceRef.kind, teach.voiceRef.index)
    : null;
  // `row.3` means the third row, 1-based, as the bank's cue vocabulary has it.
  const litRow = /^row\.\d+$/.test(cue.name || '') ? Number(cue.name.slice(4)) - 1 : -1;
  const litTitle = cue.name === 'prompt';
  const held = color.goldTint;
  const voiced = useScript({
    autoplay: autoRead,
    lines: lines || [], clips, meta: clipMeta, muted, phone, mode,
    worldColor: worldColor || air.ink, blobDir, voiceRate, onRate, onMuted,
    speak, fallbackText: teach.speak || teach.title,
    onCue: (name, i) => {
      setCue(c => ({ name, nonce: c.nonce + 1 }));
      onEvent?.('speak_line', { cue: name, index: i, where: 'reteach' });
    },
  });

  const pad = phone ? '22px 16px' : '36px 40px';
  return <div style={{ ...lBase, background: air.surface, borderRadius: airRadius.sheet, padding: 0, overflow: 'hidden' }}>
    {voiced.bar}
    <div style={{ padding: pad }}>
    <Kicker style={{ marginBottom: 10 }}>{teach.kicker || 'New idea'}</Kicker>
    <h2 data-reteach-title data-lit={litTitle ? 'yes' : 'no'}
      style={{ fontSize: phone ? 28 : 40, fontWeight: 600, letterSpacing: '-.025em', margin: '0 0 10px',
        background: litTitle ? held : 'transparent', borderRadius: airRadius.row, transition: 'background .3s',
        boxShadow: litTitle ? `0 0 0 8px ${held}` : 'none' }}>{teach.title}</h2>
    {teach.lede && <p style={{ fontSize: 18, lineHeight: 1.5, color: air.secondary, margin: '0 0 24px' }}>{teach.lede}</p>}
    {voiced.script}
    {/* Same stage, same rule: the bank authors it or there isn't one. */}
    {teach.stage && <TeachStage stage={teach.stage} index={0} phone={phone} />}
    <div>
      {(teach.rows || []).map((r, i, all) => <div key={i} data-reteach-row={i + 1}
        data-lit={i === litRow ? 'yes' : 'no'} style={{ display: 'flex', alignItems: 'baseline', gap: 18,
          justifyContent: 'space-between', padding: '16px 0',
          background: i === litRow ? held : 'transparent', transition: 'background .3s' }}>
        <span style={{ ...numeral(40), flex: 'none', minWidth: 90 }}>{r.lead}</span>
        <span style={{ fontSize: 17, fontWeight: 600, flex: 1 }}>{r.how}</span>
        <span style={{ ...numeral(40), color: i === all.length - 1 ? color.greenDeep : air.ink }}>{r.value}</span>
      </div>)}
    </div>
    <div style={{ marginTop: 26 }}><Button variant="ink" onClick={onContinue}>{label}</Button></div>
    </div>
  </div>;
}

/**
 * Done: a GENUINE FINISH, then what today paid.
 *
 * "Lesson done." was a label, not an ending. The pilot plan §2 asks for a real
 * one — she is told she is finished, what she actually did, and that her work is
 * kept — because for a kid who has learned that stopping means losing her place,
 * the fear is not of the work but of leaving it.
 *
 * NOTHING HERE CLAIMS WHAT DID NOT HAPPEN. `learned` and `order` are rendered
 * only when the caller actually has them: a finish screen that congratulates her
 * on an order she never filled teaches her the app does not watch, which costs
 * more than the sentence gains. Both are optional and the screen reads correctly
 * with neither.
 *
 * Stopping stays the primary action. "Run it again" is hers to choose, never the
 * ink pill, and nothing counts down or advances on its own.
 */
/**
 * @param {object} p
 * @param {boolean} [p.partial] she chose a short day, so the DAY is done and the
 *   LESSON is not. Nothing on this screen may claim otherwise: the moves she never
 *   reached are not ticked, and no real reward is promised, because none was
 *   awarded — `lesson_complete` is what pays, and it has not fired.
 * @param {number} [p.through] how many moves she actually got through.
 */
export function LessonDone({ earned, rewardCents = 50, moves, onAgain, onDone, phone,
  learned = null, order = null, partial = false, through = null, focus = null }) {
  // An earning moment, so: the money counts up and a calm burst lands. No sound —
  // the one register in the product belongs to the books closing.
  const reduced = useReducedMotion();
  /* Focus Settings (pilot plan §7): "are celebrations fun or overwhelming?" At
     `subtle` the burst goes and the COUNT-UP STAYS, because the count-up is not
     decoration — it is how much she earned, arriving as a number she can watch. */
  const cel = celebrationLevel(focus, { reduced });
  return <div style={{ ...lBase, position: 'relative', display: phone ? 'block' : 'grid', gridTemplateColumns: '340px 1fr', gap: 48, alignItems: 'start' }}>
    <Confetti run reduced={reduced || !cel.burst} />
    <div>
      <Kicker style={{ marginBottom: 14 }}>Today’s lesson</Kicker>
      {moves.map((m, i) => {
        // A tick she did not earn is a small lie she can check, and checking it is
        // how a kid learns the screen does not really know what she did.
        const did = through == null || i < through;
        return <div key={m.id} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12 }}>
          <span style={{ width: 24, height: 24, borderRadius: airRadius.pill,
            background: did ? color.green : 'transparent', color: '#fff',
            boxShadow: did ? 'none' : `inset 0 0 0 2px ${air.track}`,
            display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 600 }}>{did ? '✓' : ''}</span>
          <span style={{ fontSize: 17, fontWeight: 600, color: did ? air.ink : air.secondary }}>{MOVE_LABEL[m.id]}</span>
        </div>;
      })}
    </div>
    <div style={{ background: air.surface, borderRadius: airRadius.sheet, padding: phone ? 22 : 32, marginTop: phone ? 20 : 0 }}>
      <h2 style={{ fontSize: phone ? 28 : 40, fontWeight: 600, letterSpacing: '-.025em', margin: '0 0 10px' }}>
        You&rsquo;re done for today.</h2>
      <p style={{ fontSize: 16, lineHeight: 1.45, color: air.ink, margin: '0 0 6px' }}>
        {order ? <>You filled {order}{learned ? ' and ' : '.'}</> : null}
        {learned ? <>{order ? 'learned ' : 'You learned '}{learned}.</> : null}
        {!order && !learned ? <>You finished everything today asked for.</> : null}
      </p>
      {/* A short day is a day she finished, not a lesson she failed to. The rest is
          described as waiting, never as owed, behind or left over — "nothing
          accumulates as overdue" has to be true in the words too, or the feature
          hands her the guilt it was built to remove. */}
      {partial && <p style={{ fontSize: 16, lineHeight: 1.45, color: air.ink, margin: '0 0 6px' }}>
        You chose a short one, and you did it. The rest of this lesson is waiting
        for you — it is not late and it is not piling up.</p>}
      {/* The sentence the whole screen exists for. Stopping is safe: she does
          not have to hold her place in her head overnight. */}
      <p style={{ fontSize: 16, lineHeight: 1.45, color: air.secondary, margin: '0 0 24px' }}>
        Your work is saved.</p>
      <div style={{ display: 'grid', gridTemplateColumns: phone ? '1fr' : '1fr 1fr', gap: 14 }}>
        <div style={{ background: air.fill, borderRadius: airRadius.card, padding: 22 }}>
          <Kicker style={{ marginBottom: 8 }}>Kredits today</Kicker>
          <div style={{ ...numeral(56), color: color.greenDeep }}>
            <CountUp value={earned} from={0} format={(v) => `+$${v}`} reduced={reduced || !cel.countUp} /></div>
        </div>
        {/* No lesson_complete means no award, so a figure here would be money she
            has not got and nobody owes her. It names what is actually true instead:
            the pay is still ahead of her, on the part she has not done. */}
        {partial
          ? <div style={{ background: air.fill, borderRadius: airRadius.card, padding: 22 }}>
            <Kicker style={{ marginBottom: 8 }}>Real reward</Kicker>
            <div style={{ fontSize: 17, fontWeight: 600, lineHeight: 1.35, marginTop: 4 }}>
              Still to come</div>
            <div style={{ fontSize: 13.5, color: air.secondary, marginTop: 6 }}>
              {dollars(rewardCents)} when you finish this lesson</div>
          </div>
          : <div style={{ background: air.fill, borderRadius: airRadius.card, padding: 22 }}>
            <Kicker style={{ marginBottom: 8 }}>Real reward</Kicker>
            <div style={{ ...numeral(56) }}>{dollars(rewardCents)}</div>
            <div style={{ fontSize: 13.5, color: air.secondary, marginTop: 6 }}>Waiting on a grown-up</div>
          </div>}
      </div>
      <div style={{ display: 'flex', gap: 10, marginTop: 26, flexWrap: 'wrap' }}>
        <Button variant="outline" onClick={onAgain}>Run it again</Button>
        {/* There is no shop yet, and a button that goes nowhere teaches her the
            app lies. It points home until a shop exists (AUDIT B1). */}
        <Button variant="ink" onClick={onDone}>Back to Today</Button>
      </div>
    </div>
  </div>;
}

/**
 * The five-move runner.
 * lesson: {title, unit, world, moves:[{id, meta, questions?, teach?, teachFree?, scaffoldFades?}], reteach?}
 * pricer: ({tier, streak, firstTry, teachUsed, tokenUsed}) -> {amount, pills} — pass the engine's payout().
 */
/** Which phase a move opens in. A function rather than only an effect, because
    advancing has to set `at` and `phase` in the SAME batch — see finishMove. */
const phaseFor = (m) => (m?.snag ? 'snag' : (m?.teach && !m.questions) ? 'teach' : 'run');

export function DailyLesson({ lesson, tier = 1, grade = 6, tokensPerRun = 3, rewardCents = 50,
  blobDir = '/blobs/', voiceManifest = null, voiceBase = '/voice/', voiceCacheUrl = null,
  voiceRate = null, onVoiceRate, muted = false, onMuted,
  pricer = defaultPricer, onEvent = () => {}, onExit, onDone,
  resume = null, onSnapshot, onBreak, stopAfterMove = null, focus = null, autoRead = true }) {
  /* `autoRead` is the `voice: on_request` Focus Setting (pilot plan §7), threaded
     rather than read from a module: packages/ui is prop-driven by contract, and a
     session-scoped global read by a shared hook is exactly the hidden coupling that
     makes a reading surface impossible to test in isolation.

     ALL SIX auto-reading surfaces take it or none do. Honouring it at four would
     read as "only when asked" and still talk over her at the other two, which is
     worse than a setting that admits it is not ready — see sitting 10's panel line. */

  const ref = React.useRef(null);
  const phone = useWidth(ref) < 860;
  // Opened at all. Paired with lesson_complete, this is the only way to see how
  // many lessons are started and not finished — it had no emitter.
  const announced = React.useRef(false);
  React.useEffect(() => {
    if (announced.current) return;
    announced.current = true;
    /* A RESUME IS NOT A START. Coming back from a break re-mounts this component,
       and emitting lesson_start again would count one lesson as two — inflating
       lessons-started while lesson_complete stayed put, so the completion rate on
       a parent's weekly report would fall every time her kid took a break. The
       break is the feature; it must not read as abandonment. App emits
       break_resumed instead. */
    if (resume) return;
    onEvent('lesson_start', { unit: lesson?.unit, title: lesson?.title });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const moves = lesson.moves || [];

  /* TAKE A BREAK (pilot plan §2). Every piece of state below is restored exactly,
     because a kid who is told her work is saved and comes back to a reset lesson
     has been lied to once, and will not believe the offer again. `lesson` itself
     rides in the snapshot — buildDayLesson draws RANDOM questions, so restoring
     only the indices would put her back on question three of a different lesson,
     with different numbers, which is worse than losing it honestly. */
  const [at, setAt] = React.useState(resume?.at ?? 0);          // move index
  const [qi, setQi] = React.useState(resume?.qi ?? 0);          // question index inside the move
  const [progress, setProgress] = React.useState(resume?.progress ?? {});
  // Questions actually ANSWERED per move. A lesson pays only if the teaching moves
  // really ran (AUDIT B4) — assembling them is not the same as doing them.
  const [answered, setAnswered] = React.useState(resume?.answered ?? {});
  const [earned, setEarned] = React.useState(resume?.earned ?? 0);
  const [streak, setStreak] = React.useState(resume?.streak ?? 0);
  const [tokensLeft, setTokensLeft] = React.useState(resume?.tokensLeft ?? tokensPerRun);
  /* The partial answer, the open help, the teach strategy she is mid-way through
     and the independent/assisted flags all live in `ui`, so restoring it whole is
     what makes those four items on §2's list true rather than approximately true. */
  const [ui, setUi] = React.useState(resume?.ui
    ?? { feedback: null, picked: null, help: null, teachConfirm: false, payout: null, teachUsed: false, tokenUsed: false, tries: 0 });
  /* A SNAPSHOT IS DATA, AND DATA GOES STALE. The pair (at, phase) is written on
     every change, so a render where `at` has moved and `phase` has not yet caught
     up can be persisted — and because a resume deliberately suppresses the effect
     that would correct it, that pair would stay wrong for good. A snapshot from an
     older build, or one whose lesson shape has changed underneath it, lands the
     same way. So the phase is only honoured if the move it names can actually serve
     it; otherwise the move decides, which is what the live code does anyway. */
  const resumedPhase = (() => {
    const want = resume?.phase;
    if (!want || want === 'done') return null;
    const m = (lesson.moves || [])[resume?.at ?? 0];
    if (!m) return null;
    if (want === 'snag' && !m.snag) return null;
    if ((want === 'teach' || want === 'reteach') && !(m.teach || lesson.reteach)) return null;
    return want;
  })();
  const [phase, setPhase] = React.useState(resumedPhase ?? (resume ? phaseFor((lesson.moves || [])[resume.at ?? 0]) : 'run')); // run | snag | teach | reteach | done
  const [snagTried, setSnagTried] = React.useState(resume?.snagTried ?? false);
  const [fresh, setFresh] = React.useState(resume?.fresh ?? false); // in the post-reteach fresh pair

  /* Held until she chooses. §2: "never auto-restarts narration" — so while this is
     true the move is not rendered at all, which is the only way to be sure nothing
     speaks: MoveHost auto-plays from its own effect the moment it mounts. */
  const [held, setHeld] = React.useState(!!resume);
  /* Chose "pick up where I stopped": the step she is ON stays silent, but the NEXT
     one speaks as usual. Muting the lesson would be a different, unasked-for change. */
  const [quiet, setQuiet] = React.useState(false);

  const move = moves[at];
  /* A resumed lesson is ALREADY at its move, so this effect must not run for it on
     mount. Letting it would do two wrong things at once: overwrite the restored
     phase with phaseFor(move) — dropping her out of a teach or reteach she was in
     the middle of, which is precisely the "active teach strategy" §2 says to keep —
     and re-fire snag_shown, counting one snag again on every single resume. */
  const placed = React.useRef(!resume);
  // A move that teaches opens with its Snag (PLAY_SYSTEM §1) before the teach panel.
  React.useEffect(() => {
    if (!placed.current) { placed.current = true; return; }
    setQuiet(false);                 // a move she moved to herself speaks as usual
    setPhase(phaseFor(move));
    if (move?.snag) {
      setSnagTried(false);
      // Measured from day one (§8.8). Without it the rollup cannot tell whether
      // opening with the problem is what pulls her into the lesson — it had no
      // emitter at all, so that rate read as "no data" forever.
      onEvent('snag_shown', { move: move.id });
    }
  }, [at]);
  // Moving on within a move also ends the quiet; only the step she returned to is silent.
  React.useEffect(() => { if (qi > 0) setQuiet(false); }, [qi]);

  /* The snapshot, kept current so a CLOSED LID restores as well as a pressed button.
     A kid who walks away mid-question did not decline the offer — she just did not
     see it, and "your work is saved" has to be true either way. */
  const snapshot = () => ({ lesson, at, qi, progress, answered, earned, streak, tokensLeft,
    ui, phase, snagTried, fresh, assisted: !!(ui.teachUsed || ui.tokenUsed), savedAt: Date.now() });
  const snapRef = React.useRef(snapshot);
  snapRef.current = snapshot;
  /* There has to BE work before we promise it was kept. Opening a lesson and
     closing it again is not work: a snapshot at move zero with nothing answered,
     nothing earned and nothing typed would still put "your work is right where you
     left it" in front of a kid who had done none, which is both noise and a small
     untruth — and it would stand between her and the Start she just pressed.

     A partial answer counts, and so does a used token: §2 asks for those kept, and
     a kid who has reached for help has already invested something in this lesson. */
  const worthKeeping = at > 0 || qi > 0 || earned > 0
    || Object.keys(progress).length > 0 || Object.keys(answered).length > 0
    || ui.picked != null || ui.tries > 0 || ui.teachUsed || ui.tokenUsed;

  React.useEffect(() => {
    // Not while the resume choice is still up: writing then would just rewrite what
    // we are reading, and a done lesson is not work in progress.
    if (held || phase === 'done' || !onSnapshot) return;
    onSnapshot(worthKeeping ? snapRef.current() : null);
  }, [at, qi, progress, answered, earned, streak, tokensLeft, ui, phase, snagTried, fresh, held]);

  const questions = fresh && move?.fresh ? move.fresh : (move?.questions || []);
  const q = questions[qi];
  const teachFree = !!move?.teachFree;
  const resetUi = () => setUi({ feedback: null, picked: null, help: null, teachConfirm: false, payout: null, teachUsed: false, tokenUsed: false, tries: 0 });

  /* THE SHORT DAY'S CUT (pilot plan §2). An index, resolved from a move ID rather
     than hard-coded: `moves` is filtered down to the moves that actually have
     content, so position 2 is not reliably the guided move in every lesson.

     Falls back to one move short of the end, so a lesson without the named move
     still shortens rather than silently running full length — and never to zero,
     because a "day" that contains no work at all is not a short day, it is a day
     she was turned away from. */
  const cutAt = (() => {
    if (!stopAfterMove) return null;
    const i = moves.findIndex(m => m.id === stopAfterMove);
    const idx = i >= 0 ? i : moves.length - 2;
    return Math.max(0, Math.min(idx, moves.length - 1));
  })();
  /* A cut that lands on the last move is not a short day at all — the lesson ends
     there anyway — so it must not suppress the pay or the pointer. */
  const cuts = cutAt !== null && cutAt < moves.length - 1;

  const finishMove = () => {
    onEvent('move_complete', { move: move.id });
    /* Stopping for today, not finishing the lesson. No lesson_complete, so no real
       money and no step forward through the year: the snapshot keeps the rest and
       tomorrow resumes it. That is what makes "no duplicate pay" structural rather
       than a rule someone has to remember — the award fires once, on the real
       completion, whenever that happens to be. */
    if (cuts && at >= cutAt) {
      onEvent('short_day_done', { stoppedAfter: move.id, kredits: earned, of: moves.length, through: at + 1 });
      setPhase('done');
      return;
    }
    if (at + 1 < moves.length) {
      // Set the phase HERE, not only in the effect on [at]. The effect runs after
      // render, so advancing alone left one render with `at` on the next move while
      // `phase` was still the old one — and a teach phase pointing at a move with no
      // teach data threw, which unmounted the whole app. Clicking "Start the mission"
      // blanked the screen for every kid, every lesson with a New idea.
      setPhase(phaseFor(moves[at + 1]));
      setAt(at + 1); setQi(0); setFresh(false); resetUi();
      return;
    }
    // No "done" and no real money unless the teaching moves actually ran questions.
    // A silent success here is how an empty lesson would pay out for nothing.
    if (!lessonEarnsPay(answered)) {
      onEvent('lesson_empty', { reason: 'required moves did not run', answered });
      setPhase('empty');
      return;
    }
    onEvent('lesson_complete', { kredits: earned, rewardCents });
    setPhase('done');
  };

  const nextQuestion = () => {
    resetUi();
    if (qi + 1 < questions.length) return setQi(qi + 1);
    if (fresh) { setFresh(false); return finishMove(); }
    finishMove();
  };

  const answer = (i) => {
    if (ui.feedback) return;
    const right = i === q.correct;
    if (right) {
      const s = streak + 1;
      const payout = pricer({ tier, streak: s, firstTry: ui.tries === 0, teachUsed: ui.teachUsed, tokenUsed: ui.tokenUsed });
      setStreak(s); setEarned(e => e + payout.amount);
      setProgress(p => ({ ...p, [move.id]: { done: Math.min(questions.length, (p[move.id]?.done || 0) + 1) } }));
      setAnswered(a => ({ ...a, [move.id]: (a[move.id] || 0) + 1 }));
      onEvent('answer', { right: true, move: move.id, gain: payout.amount, streak: s, firstTry: ui.tries === 0, teachUsed: ui.teachUsed, tokenUsed: ui.tokenUsed });
      setUi(u => ({ ...u, feedback: 'correct', picked: i, payout }));
      setTimeout(nextQuestion, 1400);
      return;
    }
    setStreak(0);
    onEvent('answer', { right: false, move: move.id });
    setUi(u => ({ ...u, feedback: 'wrong', picked: i, tries: u.tries + 1 }));
  };

  // Prove it is the only move where a miss branches into a re-teach + two fresh questions.
  const onWrongNext = () => {
    if (move.id === 'prove' && lesson.reteach && !fresh) {
      onEvent('reteach', { move: move.id, skill: q?.skill });
      setPhase('reteach');
      return;
    }
    resetUi();
  };

  // Assembly-time check: if the lesson came back without its teaching moves, say so
  // plainly rather than presenting a hollow lesson (AUDIT B4).
  const readiness = lessonReadiness(moves);
  React.useEffect(() => {
    if (!readiness.playable) onEvent('lesson_empty', { reason: 'assembled empty', missing: readiness.missing });
  }, [readiness.playable]);

  const frame = (children) => <div ref={ref} style={{ ...lBase, background: air.ground, minHeight: '100%', padding: phone ? '18px 16px 40px' : '28px 48px 56px' }}>
    <div style={{ maxWidth: 1180, margin: '0 auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 10 }}>
        {/* "Exit" said nothing about what happened to her work, and in fact threw it
            away. It now saves and says so — stopping is as easy as starting only if
            the button that stops you is not a gamble. */}
        {(onBreak || onExit) && <button data-break onClick={() => {
          if (onBreak && phase !== 'done') onBreak(snapRef.current());
          else onExit?.();
        }} style={{ ...lBase, border: 'none', cursor: 'pointer', background: air.surface,
          borderRadius: airRadius.pill, padding: '8px 16px', fontSize: 13, fontWeight: 600 }}>
          {onBreak && phase !== 'done' ? 'Take a break' : 'Exit'}</button>}
        <span style={{ fontSize: 13, fontWeight: 600, color: air.secondary }}>{lesson.unit}</span>
      </div>
      {phase !== 'done' && <div style={{ marginBottom: phone ? 20 : 30 }}>
        <LessonSpine moves={moves} active={at} progress={progress} earned={earned} tokensLeft={tokensLeft}
          onJump={(i) => { if (i <= at) { setAt(i); setQi(0); setFresh(false); resetUi(); } }} phone={phone} />
      </div>}
      {children}
    </div>
  </div>;

  if (!readiness.playable || phase === 'empty') return frame(
    <div style={{ background: air.surface, borderRadius: airRadius.sheet, padding: phone ? 24 : 36, maxWidth: 560 }}>
      <Kicker style={{ marginBottom: 10 }}>Back in a moment</Kicker>
      <h2 style={{ fontSize: phone ? 26 : 34, fontWeight: 600, letterSpacing: '-.025em', margin: '0 0 12px' }}>
        This lesson is being restocked.</h2>
      <p style={{ fontSize: 17, lineHeight: 1.5, color: air.secondary, margin: '0 0 24px' }}>
        Nothing you did wrong — today's questions didn't come through. Try free practice
        while we sort it, and this one will be here tomorrow.</p>
      <Button variant="ink" onClick={onExit}>Back to Today</Button>
    </div>);

  /* THE RETURN. §2: "continue where you stopped, or hear that step again?" — and
     never an auto-restart of the narration. The move is not rendered behind this
     panel, which is what actually guarantees the silence: MoveHost speaks from its
     own mount effect, so a hidden-but-mounted move would still talk. */
  if (held) return frame(
    <div data-resume style={{ background: air.surface, borderRadius: airRadius.sheet, padding: phone ? 24 : 36, maxWidth: 560 }}>
      <Kicker style={{ marginBottom: 10 }}>Welcome back</Kicker>
      <h2 style={{ fontSize: phone ? 26 : 34, fontWeight: 600, letterSpacing: '-.025em', margin: '0 0 12px' }}>
        Your work is right where you left it.</h2>
      <p style={{ fontSize: 17, lineHeight: 1.5, color: air.secondary, margin: '0 0 10px' }}>
        You kept everything you earned{earned > 0 ? <> — {earned} Kredits so far</> : null}.
      </p>
      <p style={{ fontSize: 17, lineHeight: 1.5, color: air.secondary, margin: '0 0 24px' }}>
        Pick up where you stopped, or hear that step again?</p>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <Button variant="ink" data-resume-go onClick={() => {
          onEvent('break_resumed', { how: 'continue', move: move?.id, earned });
          setQuiet(true); setHeld(false);
        }}>Pick up where I stopped</Button>
        <Button variant="outline" data-resume-again onClick={() => {
          onEvent('break_resumed', { how: 'again', move: move?.id, earned });
          setQuiet(false); setHeld(false);
        }}>Hear that step again</Button>
      </div>
    </div>);

  if (phase === 'done') return frame(<LessonDone earned={earned} partial={cuts} through={cuts ? at + 1 : null} rewardCents={rewardCents} moves={moves}
    learned={lesson.unit || null}
    onAgain={() => { setAt(0); setQi(0); setEarned(0); setStreak(0); setTokensLeft(tokensPerRun); resetUi(); setPhase('run'); }}
    onDone={onDone || onExit} phone={phone} focus={focus} />);

  const host = (intro) => <MoveHost intro={intro} voice={{ manifest: voiceManifest, base: voiceBase, rate: voiceRate }}
    mode={voiceMode(grade)} muted={muted} autoNarrate={!quiet && autoRead}
    worldColor={lesson.world?.color} blobDir={blobDir} phone={phone} />;

  /* A phase its move cannot serve is not a state to render, it is a state to leave.
     SnagScreen reads sn.scene and sn.answers, so a 'snag' phase on a move with no
     snag threw and unmounted the whole app — the blank screen finishMove's comment
     describes. The live code keeps the two in step; this is the backstop for when
     something does not, and the honest fallback is the move's own phase. */
  if (phase === 'snag' && !move?.snag) return frame(host(null));

  if (phase === 'snag') {
    const sn = move.snag;
    /* A Snag is authored as a scene, not a quiz, so it only gets buttons when the
       answer is a plain number and real near misses exist (B7). Otherwise it is a
       scene and a reveal: think about it, then look. Four choices where one is
       "The 8-pack (43¢ vs 45¢)" and the rest are bare integers is not a question —
       she wins it by shape and learns nothing. */
    /* `sn?.` not `sn.` — the optional chain was on `.answers`, so a phase of 'snag'
       pointing at a move with no snag threw here and unmounted the whole app, the
       same blank screen finishMove's comment above describes. Reachable from a
       restored snapshot, and from any future path that sets a phase its move cannot
       serve, so it is guarded at the read rather than only at the writers. */
    const pickable = (sn?.answers?.length || 0) > 1;
    return frame(<div>
      <SnagScreen sn={sn} intro={move.snagIntro} pickable={pickable} snagTried={snagTried} phone={phone} tokensLeft={tokensLeft} autoRead={autoRead}
        voice={{ cacheUrl: voiceCacheUrl, rate: voiceRate }} mode={voiceMode(grade)} blobDir={blobDir} muted={muted}
        worldColor={lesson.world?.color} onRate={onVoiceRate} onMuted={onMuted}
        onAttempt={() => { onEvent('snag_attempt', { move: move.id }); setSnagTried(true); }}
        onReveal={() => { onEvent('snag_attempt', { move: move.id, revealed: true }); setSnagTried(true); }} />
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', marginTop: 20 }}>
        <span style={{ fontSize: 16, color: air.secondary, flex: 1, minWidth: 220 }}>
          {snagTried ? 'You don’t have the move for this one yet. Here it is.' : 'Have a go. It costs nothing either way.'}</span>
        <Button variant="ink" onClick={() => { onEvent('snag_done', { move: move.id }); setPhase('teach'); }}>
          {snagTried ? 'Show me the move →' : 'Skip to the move →'}</Button>
      </div>
    </div>);
  }

  // The grade picks the voice mode, and the world picks the companion's colour.
  if (phase === 'teach') return frame(<TeachSteps teach={move.teach} phone={phone} onEvent={onEvent} autoRead={autoRead}
    grade={grade} worldColor={lesson.world?.color} blobDir={blobDir} muted={muted}
    voice={{ manifest: voiceManifest, base: voiceBase, skill: lesson.skill }}
    voiceRate={voiceRate} onRate={onVoiceRate} onMuted={onMuted}
    onDone={() => { onEvent('move_complete', { move: move.id }); setProgress(p => ({ ...p, [move.id]: { done: 1 } })); finishMove(); }} />);

  if (phase === 'reteach') return frame(<ReteachView teach={lesson.reteach} phone={phone} label="2 fresh ones →" autoRead={autoRead}
    muted={muted} onEvent={onEvent} mode={voiceMode(grade)} worldColor={lesson.world?.color}
    blobDir={blobDir} voiceRate={voiceRate} onRate={onVoiceRate} onMuted={onMuted}
    voice={{ manifest: voiceManifest, base: voiceBase, skill: lesson.skill }}
    onContinue={() => { setFresh(true); setQi(0); resetUi(); setPhase('run'); }} />);

  if (!q) return frame(<div style={{ fontSize: 17, color: air.secondary }}>Nothing to practise here.</div>);

  return frame(<>
    {host(move.intro)}
    <Question question={q} context="lesson" teachFree={teachFree} tokensLeft={tokensLeft}
    worldColor={lesson.world?.color} mode={voiceMode(grade)} blobDir={blobDir} muted={muted}
    voice={{ cacheUrl: voiceCacheUrl, rate: voiceRate }} onRate={onVoiceRate} onMuted={onMuted}
    feedback={ui.feedback} picked={ui.picked} payout={ui.payout} help={ui.help} teachConfirm={ui.teachConfirm}
    onAnswer={answer}
    onHelp={(next, { needsConfirm } = {}) => setUi(u => ({ ...u, help: next, teachConfirm: next === 'teach' && !!needsConfirm && !teachFree }))}
    onTeachConfirm={(use) => {
      if (!use) return setUi(u => ({ ...u, help: null, teachConfirm: false }));
      onEvent('teach_used', { token: tokensLeft > 0, move: move.id, free: teachFree });
      if (!teachFree && tokensLeft > 0) setTokensLeft(t => t - 1);
      setUi(u => ({ ...u, teachConfirm: false, teachUsed: true, tokenUsed: teachFree || tokensLeft > 0 }));
    }}
    onNext={onWrongNext} onEvent={onEvent} />
  </>);
}
