/* The one-thing Home's three sheets — built to the canvas v94 boards
 * docs/design-reference/menu-sheet.html and whats-next-sheet.html, plus a third
 * (Voice & pace) the owner ruled in as Hope's landing, composed from the idiom those
 * two establish rather than invented.
 *
 * Part of the one-thing Home, gated by the SAME `one_thing_home` flag. They are not
 * a second flag: a Home whose rail opens nothing is not a smaller version of this
 * screen, it is a broken one.
 *
 * WHY THESE DIM THE SCREEN, when §0c killed a dim. That ruling was about dimming the
 * QUESTION while the teaching came forward — the dim wrapped the sheet, so it faded
 * the very thing it was meant to put first. A sheet here is a different surface laid
 * over Home, and every fact it needs is restated inside it: the what's-next sheet
 * repeats the path rather than asking her to read it through the scrim. Nothing a
 * kid needs is behind the dim.
 *
 * NO ENTRANCE ANIMATION, at any motion setting. §0 says reduced motion HOLDS instead
 * of sweeping, and the boards declare no transition. A sheet that slides is a
 * control moving under a kid mid-tap, which is the rule with the most teeth in §0.
 */
import { air, airShadow, airRadius, airType, font, dollars, PILL_MIN_HEIGHT } from './tokens.js';
import { Icon, LockMark, circle } from './marks.jsx';

const sBase = { fontFamily: font.face, color: air.ink, boxSizing: 'border-box' };

/** The three sheets, by id. These ids are what the open/close events carry. */
export const SHEETS = { MENU: 'menu', WHATS_NEXT: 'whats_next', VOICE: 'voice' };

/* The dismissal line under a sheet, in INK rather than the boards' white.
 *
 * The boards set it in rgba(255,255,255,.9), which assumes a dark scrim. This one is
 * ink at 32% over a near-white gradient, so the area behind the line composites to a
 * mid grey — white on that is about 2.0:1 and ink about 8.4:1. Sitting 7
 * moved ~70 strings off a 3.59:1 grey for exactly this reason and the owner ratified
 * the measurement; a kid's only stated way out of a modal is not the place to spend
 * the exception. The contrast is asserted, not asserted-by-eye, in test_layouts.mjs.
 */
const HINT = 'tap anywhere outside to close';

/**
 * The scrim-and-sheet shell. One owner of dismissal, focus and the dialog role, so
 * a new sheet cannot ship with two of the three.
 *
 * Dismissal is THREE ways on purpose — outside, Escape, and (where a board draws
 * one) a button. A kid who feels cornered should not have to find the one exit.
 */
export function Sheet({ id, open, onClose, label, width = 400, padding = 12,
  hint = HINT, children }) {
  const panel = React.useRef(null);
  const opener = React.useRef(null);
  // Kept in a ref so the key handler is never a stale closure while `open` holds.
  const close = React.useRef(onClose);
  close.current = onClose;

  React.useEffect(() => {
    if (!open) return undefined;
    opener.current = typeof document !== 'undefined' ? document.activeElement : null;
    panel.current?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') { e.stopPropagation(); close.current?.('key'); return; }
      if (e.key !== 'Tab' || !panel.current) return;
      /* Tab cycles inside the sheet. Without this, Tab walks straight out into the
         Home behind the scrim — controls that are visible, focusable and
         unclickable, which is a dead end rather than a choice. */
      const f = [...panel.current.querySelectorAll('button:not([disabled]),[href],[tabindex]:not([tabindex="-1"])')];
      if (!f.length) return;
      const [first, last] = [f[0], f[f.length - 1]];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener('keydown', onKey);
    // Focus goes back where it came from, so closing the menu returns her to the
    // rail button she opened it with rather than to the top of the document.
    return () => { document.removeEventListener('keydown', onKey); opener.current?.focus?.(); };
  }, [open]);

  if (!open) return null;

  return <div data-sheet-scrim={id} onClick={(e) => { if (e.target === e.currentTarget) onClose('scrim'); }}
    style={{ ...sBase, position: 'fixed', inset: 0, zIndex: 40, background: air.scrim,
      display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', maxWidth: '100%' }}>
      <div ref={panel} data-sheet={id} role="dialog" aria-modal="true" aria-label={label}
        tabIndex={-1} style={{ ...sBase, background: air.surface, borderRadius: airRadius.sheet,
          padding, width, maxWidth: '100%', boxShadow: airShadow.sheet, outline: 'none' }}>
        {children}
      </div>
      {hint && <div data-sheet-hint style={{ ...airType(12.5, 500), color: air.ink, marginTop: 14 }}>
        {hint}</div>}
    </div>
  </div>;
}

/* ---- a sheet row ---------------------------------------------------------
 * Board: gap 14, padding 13px 16px, radius 17, a 40px icon circle, title 16/600,
 * sub 12.5/400 muted. INK FILL MEANS "this is where you are" — the board spends it
 * on the Play row, and the voice sheet spends it the same way on a setting that is
 * currently on. One meaning for one treatment.
 */
function Row({ icon, title, sub, on, lock, tag, onClick, pressed }) {
  const body = <>
    {icon && <span style={{ ...circle(40), flexShrink: 0,
      background: on ? 'rgba(255,255,255,.14)' : air.fill }}>
      <Icon id={icon} stroke={on ? '#fff' : air.secondary} size={18} /></span>}
    <span style={{ flexGrow: 1, minWidth: 0, textAlign: 'left' }}>
      <span data-row-title style={{ ...airType(16, 600), display: 'block', color: on ? '#fff' : air.ink }}>{title}</span>
      {sub && <span data-row-sub style={{ ...airType(12.5, 400), display: 'block',
        color: on ? 'rgba(255,255,255,.65)' : air.muted }}>{sub}</span>}
    </span>
    {lock && <LockMark stroke={on ? '#fff' : undefined} />}
    {/* A word, not a shade. Greying a disabled row would put its one informative
        string — the reason it is off — under the contrast floor. */}
    {tag && <span data-row-tag style={{ ...airType(11, 500), background: air.chip,
      color: air.secondary, borderRadius: airRadius.pill, padding: '4px 10px', flexShrink: 0 }}>
      {tag}</span>}
  </>;

  const style = { ...sBase, display: 'flex', alignItems: 'center', gap: 14,
    padding: '13px 16px', borderRadius: airRadius.row, width: '100%',
    background: on ? air.ink : 'transparent', textAlign: 'left' };

  if (!onClick) return <div data-sheet-row aria-disabled={tag ? 'true' : undefined}
    style={style}>{body}</div>;

  return <button type="button" data-sheet-row onClick={onClick} aria-pressed={pressed}
    style={{ ...style, border: 'none', cursor: 'pointer' }}>{body}</button>;
}

/* ---- the menu: the rail's overflow --------------------------------------
 * Board rows: Play (you're here), The Stand, Your Bank, Grown-ups with its lock.
 * Hope is NOT here — she is not a place, and her rail button opens the voice sheet.
 *
 * The board draws no trigger for this sheet. The avatar is it: a labelled rail
 * circle already goes somewhere, the flag is a brand mark, and the avatar is the one
 * control at the rail's foot whose destination — Grown-ups — this sheet now owns.
 * Flagged for the owner; moving the trigger is one line.
 */
export function MenuSheet({ open, onClose, onGo, bank, standOpen }) {
  const cents = bank?.cents;
  const receipts = bank?.receipts;
  /* Honest, not decorative. The board shows "$12.12 saved · 3 receipts"; a family on
     day one has neither, and a row that reads "$0.00 saved · 0 receipts" states a
     failure where there is simply nothing yet. */
  const bankSub = cents > 0
    ? `${dollars(cents)} saved${receipts > 0 ? ` · ${receipts} receipt${receipts === 1 ? '' : 's'}` : ''}`
    : 'nothing saved yet';

  return <Sheet id={SHEETS.MENU} open={open} onClose={onClose} label="Where to go" width={400}>
    {/* The board's status line reads "opens after the lesson". Said after the lesson
        is done it is simply false, and a false status on a kid's screen is the same
        defect class as a metric reading zero — so it is derived. */}
    <Row icon="play" title="Play" sub="you’re here — today’s lesson" on
      onClick={() => onClose('here_row')} />
    <Row icon="stand" title="The Stand" onClick={() => onGo('stand')}
      sub={standOpen ? 'open now' : 'opens after the lesson'} />
    <Row icon="bank" title="Your Bank" sub={bankSub} onClick={() => onGo('bank')} />
    <Row icon="person" title="Grown-ups" sub={'for Hope — plan & progress'} lock
      onClick={() => onGo('me')} />
  </Sheet>;
}

/* ---- what's next: the path, expanded -------------------------------------
 * Board: width 440, padding 30/32/26, a 28px circle per step, a 2px connector
 * between them, the "Now" pill on the current step, and a footer.
 *
 * The README calls this board "the path expanded ON DEMAND", which is what settles
 * what opens it: the path card. Sitting 8 made that card a plain div because the
 * board gives it no tap affordance, and that ruling stands — the card is still a
 * div. What it now carries is a VISIBLE link, in the same idiom as "Free practice
 * instead ›", because the objection was to an invisible tap target, not to the
 * route. Mine, and flagged.
 */
export function WhatsNextSheet({ open, onClose, steps = [] }) {
  const list = steps.length ? steps : [{ id: 'lesson', text: 'Finish the lesson', at: true }];
  const nowAt = Math.max(0, list.findIndex(s => s.at));
  const mark = (s, i) => (s.id === 'collect' ? '$' : String(i + 1));

  return <Sheet id={SHEETS.WHATS_NEXT} open={open} onClose={onClose} label="What’s next"
    width={440} padding="30px 32px 26px">
    <div style={{ ...airType(14, 500), color: air.muted }}>What’s next</div>
    <h2 style={{ ...airType(26, 600), margin: '8px 0 0' }}>Today, in order</h2>
    {list.map((s, i) => {
      const now = i === nowAt;
      return <React.Fragment key={s.id}>
        {i > 0 && <div aria-hidden="true" style={{ width: 2, height: 16, background: air.track,
          margin: '6px 0 6px 13px' }} />}
        <div data-next-step={s.id} data-next-now={now ? '1' : '0'}
          style={{ display: 'flex', alignItems: 'center', gap: 14, marginTop: i === 0 ? 20 : 0 }}>
          <span style={{ ...circle(28), flexShrink: 0, ...airType(13, 600),
            background: now ? air.ink : air.fill, color: now ? '#fff' : air.secondary }}>
            {mark(s, i)}</span>
          <span style={{ flexGrow: 1, minWidth: 0 }}>
            <span style={{ ...airType(16, 600), display: 'block' }}>{s.text}</span>
            {s.sub && <span style={{ ...airType(12.5, 400), display: 'block', color: air.muted }}>
              {s.sub}</span>}
          </span>
          {now && <span data-now-pill style={{ ...airType(11, 600), background: air.ink,
            color: '#fff', borderRadius: airRadius.pill, padding: '5px 12px', flexShrink: 0 }}>
            Now</span>}
        </div>
      </React.Fragment>;
    })}
    {/* THE ONE LINE IN THE SYSTEM. §0 says no borders and sitting 7 removed three
        column rules on that authority — then this board drew a divider here, and the
        boards win where they disagree with the prose. presentation-laws.test.js
        counts it: a second one fails the gate. */}
    <div style={{ borderTop: `1px solid ${air.hairline}`, marginTop: 20, paddingTop: 16,
      display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14 }}>
      {/* §0's anti-pressure clause, said out loud: the day has an end and she can see
          it. No streak, no "keep going", nothing waiting after this. */}
      <span data-nothing-else style={{ ...airType(13, 400), color: air.muted }}>
        That’s the whole day. Nothing else is coming.</span>
      {/* The board draws this pill at 40px. §0's 56px floor is a TOUCH TARGET, not a
          style, and this is the sheet's only explicit exit — so the visible pill is
          the board's 40 and the target around it is the law's 56. Both authorities
          get the thing they were protecting. */}
      <button type="button" data-sheet-dismiss onClick={() => onClose('button')}
        style={{ ...sBase, background: 'none', border: 'none', padding: 0, cursor: 'pointer',
          height: PILL_MIN_HEIGHT, display: 'flex', alignItems: 'center', flexShrink: 0 }}>
        <span data-dismiss-pill style={{ background: air.ink, color: '#fff',
          borderRadius: airRadius.pill, height: 40, padding: '0 22px', ...airType(14, 500),
          display: 'inline-flex', alignItems: 'center' }}>Got it</span>
      </button>
    </div>
  </Sheet>;
}

/* ---- voice & pace: Hope's landing ----------------------------------------
 * Ruled by the owner (24 Dec 2026): Hope is the voice, so her rail button adjusts
 * how she speaks. There is no board for this one — it is composed from the menu
 * board's row idiom, with one deliberate difference: NO ICON CIRCLES. A menu row's
 * icon is its rail circle, so the glyph means "this place"; a setting has no place,
 * and three invented glyphs would say less than the words do.
 *
 * IT OWNS NO STATE. Slower and Quiet are `settings.voiceRate` and `settings.sound`
 * in the app — the same two the lesson's voice bar writes — read in as props and
 * written back through onSet. A local copy here would look identical on screen for
 * one session and then disagree with the voice bar, which is the failure the owner
 * named: one owner of that state, don't fork it.
 */
export function VoicePaceSheet({ open, onClose, slower = false, quiet = false, onSet,
  storyMode = null, silent = false }) {
  return <Sheet id={SHEETS.VOICE} open={open} onClose={onClose} label="Voice and pace" width={400}>
    <div style={{ padding: '6px 16px 12px' }}>
      <div style={{ ...airType(14, 500), color: air.muted }}>Hope</div>
      <h2 style={{ ...airType(26, 600), margin: '6px 0 0' }}>Voice &amp; pace</h2>
    </div>
    <Row title="Slower" on={slower} pressed={slower} onClick={() => onSet('slower', !slower)}
      sub={slower ? 'on — she reads at a gentler pace' : 'she reads at a gentler pace'} />
    {/* `silent` is the family's standing sound setting from the baseline interview
        (Focus Settings §7), and it is NOT the same thing as Quiet, which is the
        button she presses here. When the house is set to silent, Quiet reads as on —
        because nothing is speaking — and tapping it could not turn the voice back on.
        A control that reads "on" and cannot be switched off is the thing to avoid, so
        it says plainly who set it instead of pretending it is hers to change. */}
    {silent
      ? <Row title="Quiet" on tag="set by grown-ups" sub="the sound is off for this family" />
      : <Row title="Quiet" on={quiet} pressed={quiet} onClick={() => onSet('quiet', !quiet)}
          sub={quiet ? 'on — she is not reading out loud. Tap to hear her again.'
            : 'she stops reading out loud'} />}
    /* Listed and OFF, with the reason, rather than invented.
     *
     * SITTING 10 CORRECTED THIS REASON, and the correction is worse than the original.
     * Sitting 9 said the setting had no feed; it now has one — `focus.story` from the
     * baseline interview. What it has no HOST for is the thing the setting would
     * change. §1's recurring customer is built (`WaitingOrder`, `waitingOrder()`,
     * `dismissOrder()`, `DISMISS_REPLY`) and MOUNTED NOWHERE: the component renders
     * only in the test gallery, nothing ever creates `biz.order`, and the order's
     * lines are not authored anywhere, which is owner work and not ours to invent.
     * So the answer is recorded in Grown-ups and the row stays off here until an
     * order actually reaches her. */
    {storyMode == null
      ? <Row title="Story or plain" tag="not yet"
          sub="orders always arrive as a story for now" />
      : <Row title="Story or plain" on={storyMode === 'direct'} pressed={storyMode === 'direct'}
          onClick={() => onSet('story', storyMode !== 'direct')}
          sub={storyMode === 'direct' ? 'on — orders arrive as plain tickets'
            : 'orders arrive as a story'} />}
  </Sheet>;
}
