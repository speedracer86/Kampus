/* The one-thing Home — built to docs/design-reference/home-one-thing.html.
 *
 * That file is the owner-approved canvas v94 board. Its README is explicit: "Where a
 * pixel here disagrees with §0's words, these boards win." So every value below is
 * read off the board, and where the board and the prose brief disagreed the board
 * won — noted at each site, because a future reader will otherwise assume the prose.
 *
 * Home used to render seven things competing for one screen. This renders ONE: the
 * lesson. Where the other six went, so nothing is silently lost:
 *   TodaysLesson  -> the featured card. The only primary action on the screen.
 *   StandBand     -> step 2 of the path. No separate band anywhere.
 *   GradeStack    -> one text line. The full stack lives on License/Grown-ups.
 *   PracticeRow   -> the "Free practice instead" link. The world grid is the
 *                    screen that link OPENS; it is never on Home.
 *   StatPair      -> the Kredits pill, bank only. Week-shaped data is the parent
 *                    report's, not hers.
 *   WeekView      -> off Home entirely, same reason.
 *   DayLength     -> inside the featured card beside Start.
 *
 * Gated by `one_thing_home`, default off, per family. §0: controls never move for a
 * family mid-stream, so the flag is read from a session snapshot — see flags.js.
 */
import { air, airShadow, airRadius, airType, airNumeral, font } from './tokens.js';
import { useWidth } from './util.jsx';
import { Icon, FlagMark, circle } from './marks.jsx';
import { SHEETS, MenuSheet, WhatsNextSheet, VoicePaceSheet } from './sheets.jsx';

export { FlagMark };

const oBase = { fontFamily: font.face, color: air.ink, boxSizing: 'border-box' };

/* ---- the rail ------------------------------------------------------------
 * Board: 124px column, padding 36px 0 32px, gap 14px. A white pill circle holding
 * the flag mark on top, a 26px spacer, then four labelled circles, flex-grow
 * spacer, and a 48px ink avatar.
 *
 * The icons are the board's own paths, and two of them correct the brief: "Play" is
 * drawn as a HOUSE, not a play triangle — it names the section she is in, not an
 * action — and "Hope" is a waveform, which is what she actually is. Keeping the
 * brief's triangle would have made Play look like a second Start.
 *
 * No `title` attributes. The board carries them; §0 does not allow information
 * behind hover, and every label is rendered anyway, so a title is at best dead
 * weight and at worst the only copy a hover-less device never shows.
 */
const RAIL = 54;

/* The glyphs, the flag and `circle` moved to marks.jsx in sitting 9: the menu sheet
   needs the same marks and this file hosts the sheets, so importing them back out of
   here would make a cycle — and two copies of a navigation glyph is exactly the pair
   that drifts. The corrections they carry (Play is a house, Hope is a waveform) are
   recorded there. */

function RailButton({ id, label, active, onClick }) {
  return <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 7 }}>
    <button type="button" onClick={onClick} data-rail={id} data-rail-active={active ? '1' : '0'}
      aria-label={label} aria-current={active ? 'page' : undefined}
      style={{ ...oBase, ...circle(RAIL), border: 'none', padding: 0, cursor: 'pointer',
        background: active ? air.ink : air.surface,
        boxShadow: active ? airShadow.inkCircle : airShadow.pill }}>
      <Icon id={id} stroke={active ? '#fff' : air.secondary} />
    </button>
    {/* Always rendered: §0 forbids information behind hover. Board: 11.5/500, ink
        when active and MUTED when not — muted, not secondary, because a rail label
        names a place rather than telling her anything. */}
    <span data-rail-label style={{ ...airType(11.5, 500), color: active ? air.ink : air.muted }}>
      {label}</span>
  </div>;
}

export function Rail({ at = 'play', name = '', onGo = () => {} }) {
  const items = [['play', 'Play'], ['stand', 'Stand'], ['bank', 'Bank'], ['hope', 'Hope']];
  const initial = (name || '').trim().slice(0, 1).toUpperCase() || '·';
  return <nav data-rail-column aria-label="Kampus" style={{ ...oBase, width: 124, flexShrink: 0,
    display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '36px 0 32px', gap: 14 }}>
    <span data-rail-flag style={{ ...circle(RAIL), background: air.surface, boxShadow: airShadow.pill }}>
      <FlagMark /></span>
    <span style={{ height: 26 }} />
    {items.map(([id, label]) =>
      <RailButton key={id} id={id} label={label} active={at === id} onClick={() => onGo(id)} />)}
    <span style={{ flexGrow: 1 }} />
    <button type="button" data-rail-avatar onClick={() => onGo('me')} aria-label="You"
      style={{ ...oBase, ...circle(48), background: air.ink, color: '#fff', border: 'none',
        cursor: 'pointer', ...airType(15, 600) }}>{initial}</button>
  </nav>;
}

/* ---- the featured card ---------------------------------------------------
 * Board: radius 30, padding 40px 44px, row with gap 36, Start vertically centred.
 * Segments are five bars, 9px, gap 6, capped at 320px wide; a done segment is
 * HATCHED INK, because §0 gives the interface no second colour to spend on a
 * progress bar.
 */
function Segments({ done = 0, of = 5 }) {
  return <div data-segments={`${done}/${of}`} style={{ display: 'flex', gap: 6,
    marginTop: 22, maxWidth: 320 }}>
    {Array.from({ length: of }, (_, i) =>
      <span key={i} data-segment={i < done ? 'done' : 'todo'}
        style={{ height: 9, flexGrow: 1, borderRadius: airRadius.pill,
          background: i < done ? air.hatch : air.track }} />)}
  </div>;
}

const DAY_LENGTHS = [['quick', 'Quick'], ['regular', 'Regular'], ['long', 'Keep going']];

/* The ONE thing on this screen the board does not draw. It shows a single state and
 * no day-length control, but §2 ships Quick / Regular / Keep going and the owner's
 * brief placed it "inside the featured card beside Start". Building the board
 * literally would have deleted a required control rather than relocated it, which is
 * a functional regression wearing a design decision's clothes. So it is here, under
 * Start, in the board's own idiom: quiet pills, muted until chosen, never an ink
 * fill — there is one ink pill on this screen and it is Start.
 */
function DayLengthInline({ value = 'regular', onChange }) {
  return <div data-day-length={value} role="group" aria-label="How long today"
    style={{ display: 'flex', gap: 6, justifyContent: 'flex-end', flexWrap: 'wrap' }}>
    {DAY_LENGTHS.map(([id, label]) => {
      const on = value === id;
      return <button key={id} type="button" data-day-option={id} aria-pressed={on}
        onClick={() => onChange && onChange(id)}
        style={{ ...oBase, ...airType(13, 500), padding: '9px 14px', borderRadius: airRadius.pill,
          border: 'none', cursor: 'pointer', background: on ? air.chip : air.surface,
          color: on ? air.ink : air.muted, boxShadow: on ? airShadow.none : airShadow.pill }}>
        {label}</button>;
    })}
  </div>;
}

export function FeaturedLesson({ lesson, dayLength, onStart, onDayLength, phone }) {
  const l = lesson || {};
  const of_ = l.steps || 5;
  const done = Math.max(0, Math.min(of_, l.stepsDone || 0));
  const mins = l.mins || 17;

  return <section data-featured-card style={{ ...oBase, background: air.surface,
    boxShadow: airShadow.card, borderRadius: airRadius.hero, marginTop: phone ? 24 : 36,
    padding: phone ? '26px 24px' : '40px 44px', display: 'flex', alignItems: 'center',
    gap: phone ? 22 : 36, flexDirection: phone ? 'column' : 'row' }}>
    <div style={{ flexGrow: 1, minWidth: 0, width: phone ? '100%' : 'auto' }}>
      <div data-featured-label style={{ ...airType(15, 500), color: air.muted }}>
        {l.label || `Today's lesson · ${l.unitName || 'The Market'}`}</div>
      <h2 data-featured-title style={{ ...airType(phone ? 26 : 33, 600), margin: '8px 0 0' }}>
        {l.title || 'Multiplication facts'}</h2>
      <Segments done={done} of={of_} />
      <div data-featured-caption style={{ ...airType(14, 500), color: air.muted, marginTop: 10 }}>
        {l.caption || `Warm-up first — step ${Math.min(done + 1, of_)} of ${of_} · about ${mins} minutes`}</div>
    </div>
    <div style={{ display: 'grid', gap: 14, justifyItems: phone ? 'stretch' : 'end',
      flexShrink: 0, width: phone ? '100%' : 'auto' }}>
      {/* Board: height 58, padding 0 38px, 17/500, the triangle after the word. */}
      <button type="button" data-start-lesson onClick={() => onStart && onStart(l)}
        style={{ ...oBase, background: air.ink, color: '#fff', border: 'none',
          borderRadius: airRadius.pill, height: 58, padding: '0 38px', ...airType(17, 500),
          cursor: 'pointer', display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
          gap: 11, boxShadow: airShadow.inkPill }}>
        Start
        <svg width="14" height="14" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M4 2.5v11l9-5.5z" fill="#fff" /></svg>
      </button>
      <DayLengthInline value={dayLength} onChange={onDayLength} />
    </div>
  </section>;
}

/* ---- the two quiet cards -------------------------------------------------
 * Board: both radius 24, padding 24px 28px, row gap 18, margin-top 22. The path
 * card GROWS; the grade card does not.
 *
 * The path card is a plain div on the board, not a button — so it is still one here,
 * and the sitting-8 ruling stands: an invisible tap target on a kid's primary screen
 * is worse than a missing one.
 *
 * What sitting 9 adds is the route, VISIBLY. The boards' README calls
 * whats-next-sheet.html "the path expanded ON DEMAND", so the demand has to come
 * from somewhere, and the only honest reading is this card. So the card stays a div
 * and carries a link, in the same idiom as "Free practice instead ›" — the objection
 * was to an invisible target, never to the route. The link is mine, and flagged.
 */
/* `expanded` is the Focus Setting "today's steps: always visible" (pilot plan §7),
 * for a kid the interview says is thrown by surprises. It is the SAME three steps and
 * the same words as the what's-next sheet — the board calls that sheet "the path
 * expanded on demand", so always-visible is that content inline and the "What's next"
 * link goes away, because nothing is left to reveal. Nothing new is invented for it.
 *
 * This is why `plan` is one of the two snapshot settings: it restructures the card,
 * and §0 does not let a control move under her mid-stream.
 */
export function PathCard({ steps, kredits = 0, phone, onWhatsNext, expanded = false }) {
  const list = steps && steps.length ? steps : [
    { id: 'lesson', text: 'Finish the lesson', at: true },
    { id: 'stand', text: 'Open your stand' },
    { id: 'collect', text: `Collect ${kredits} Kredits` },
  ];
  const nowAt = Math.max(0, list.findIndex(s => s.at));
  return <div data-path-card style={{ ...oBase, background: air.surface, boxShadow: airShadow.card,
    borderRadius: airRadius.card, padding: phone ? '20px 22px' : '24px 28px', flexGrow: 1, minWidth: 0 }}>
    <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
      <span style={{ ...airType(14, 500), color: air.muted }}>Today's path</span>
      {onWhatsNext && !expanded && <button type="button" data-whats-next onClick={onWhatsNext}
        style={{ ...oBase, ...airType(14, 500), color: air.ink, background: 'none', border: 'none',
          padding: 0, cursor: 'pointer', flexShrink: 0 }}>What's next ›</button>}
    </div>
    <ol data-path-expanded={expanded ? '1' : '0'}
      style={{ display: 'flex', alignItems: expanded ? 'stretch' : 'center',
        flexDirection: expanded ? 'column' : 'row', gap: expanded ? 12 : 10,
        marginTop: 14, marginBottom: 0, padding: 0, listStyle: 'none',
        flexWrap: expanded ? 'nowrap' : 'wrap' }}>
      {list.map((s, i) => {
        const now = i === nowAt;
        return <React.Fragment key={s.id}>
          <li data-path-step={s.id} data-path-now={now ? '1' : '0'}
            style={{ display: 'flex', alignItems: expanded ? 'flex-start' : 'center', gap: 10 }}>
            <span style={{ ...circle(26), background: now ? air.ink : air.chip,
              color: now ? '#fff' : air.secondary, ...airType(12.5, 600), flexShrink: 0 }}>
              {i + 1}</span>
            <span style={{ display: expanded ? 'block' : 'contents', minWidth: 0 }}>
              <span style={{ ...airType(15, 500), color: now ? air.ink : air.muted,
                display: expanded ? 'block' : 'inline' }}>{s.text}</span>
              {/* The sub is what the what's-next sheet shows for this step. Same text,
                  no tap. It only appears expanded: inline on one row it would be a
                  second line of prose on a card the board keeps to one. */}
              {expanded && s.sub && <span data-path-sub style={{ ...airType(12.5, 400),
                color: air.muted, display: 'block', marginTop: 2 }}>{s.sub}</span>}
            </span>
          </li>
          {!expanded && i < list.length - 1
            && <span aria-hidden="true" style={{ color: air.faint }}>→</span>}
        </React.Fragment>;
      })}
    </ol>
  </div>;
}

export function GradeLine({ grade, unit, units, onPractice, phone }) {
  const dash = (v) => (v == null ? '—' : v);
  return <div data-grade-line style={{ ...oBase, background: air.surface, boxShadow: airShadow.card,
    borderRadius: airRadius.card, padding: phone ? '20px 22px' : '24px 28px', display: 'flex',
    flexDirection: 'column', justifyContent: 'center', gap: 6, flexShrink: 0 }}>
    <div style={{ ...airType(14, 500), color: air.muted }}>
      {`Grade ${dash(grade)} · Unit ${dash(unit)} of ${dash(units)}`}</div>
    {/* Board: 15/500 and INK, not grey — it is the one other thing she may choose,
        so it is allowed to look choosable. The grid is the screen this opens. */}
    <button type="button" data-free-practice onClick={() => onPractice && onPractice()}
      style={{ ...oBase, ...airType(15, 500), color: air.ink, background: 'none', border: 'none',
        padding: 0, cursor: 'pointer', textAlign: 'left' }}>Free practice instead ›</button>
  </div>;
}

/* ---- the screen ---------------------------------------------------------- */

export function OneThingHome({ data, onEvent = () => {} }) {
  const ref = React.useRef(null);
  const w = useWidth(ref);
  const phone = w < 900;
  const d = data || {};
  const hour = typeof d.hour === 'number' ? d.hour : 9;
  const part = hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';

  /* WHICH SHEET IS OPEN is the only state this screen keeps. It is screen state, not
     settings state: Slower and Quiet are read from `d.voice` and written straight
     back out, because the lesson's voice bar owns them and two owners of one setting
     disagree the moment a kid uses both. */
  const [sheet, setSheet] = React.useState(null);
  const open = (id, via) => { setSheet(id); onEvent('sheet', { action: 'open', sheet: id, via }); };
  const close = (via) => { onEvent('sheet', { action: 'close', sheet, via }); setSheet(null); };

  /* Every rail press reports itself, including the two that open a sheet rather than
     navigate — rail_tap is the only read on whether the rail works, and a count that
     silently omitted Hope and the avatar would make the rail look half-used. A
     destination chosen INSIDE the menu reports the same event with from: 'menu', so
     the count stays whole and the route is still visible in it. */
  const railGo = (id) => {
    onEvent('rail', { id, from: 'rail' });
    if (id === 'hope') open(SHEETS.VOICE, 'rail_hope');
    if (id === 'me') open(SHEETS.MENU, 'rail_avatar');
  };
  const menuGo = (id) => {
    close('navigate');
    onEvent('rail', { id, from: 'menu' });
  };

  return <div ref={ref} data-one-thing-home style={{ ...oBase, background: air.ground,
    minHeight: '100%', display: 'flex', flexDirection: phone ? 'column' : 'row' }}>
    <Rail at={d.at || 'play'} name={d.name} onGo={railGo} />

    <main style={{ flexGrow: 1, minWidth: 0, display: 'flex', flexDirection: 'column',
      padding: phone ? '8px 16px 40px' : '52px 72px 48px 28px' }}>
      {/* Board: greeting 44/600 at -1.32px (which is -.03em at 44, so the tracking
          table gives the same value), line-height 1.05; subline 16/400 muted; the
          bank as a white pill on the right at 14.5/500 secondary. One number,
          because one number is what she has. */}
      <header style={{ display: 'flex', alignItems: phone ? 'flex-start' : 'center',
        justifyContent: 'space-between', gap: phone ? 16 : 24,
        flexDirection: phone ? 'column' : 'row' }}>
        <div style={{ minWidth: 0 }}>
          <div data-greeting style={{ ...airType(phone ? 30 : 44, 600, 1.05) }}>
            {`Good ${part}, ${d.name || 'you'}.`}</div>
          <div data-subline style={{ ...airType(16, 400), color: air.muted, marginTop: 8 }}>
            One lesson today — then the stand opens.</div>
        </div>
        <div data-kredits-pill style={{ ...airNumeral(14.5, 500), color: air.secondary,
          background: air.surface, boxShadow: airShadow.pill, borderRadius: airRadius.pill,
          padding: '12px 22px', whiteSpace: 'nowrap', flexShrink: 0 }}>
          {`${d.bank || 0} Kredits waiting`}</div>
      </header>

      <FeaturedLesson lesson={d.lesson} dayLength={d.dayLength} phone={phone}
        onStart={(l) => onEvent('start_lesson', l)}
        onDayLength={(v) => onEvent('day_length', v)} />

      <div style={{ display: 'flex', gap: phone ? 14 : 18, marginTop: 22,
        flexDirection: phone ? 'column' : 'row', alignItems: 'stretch' }}>
        <PathCard steps={d.path} kredits={d.bank || 0} phone={phone} expanded={!!d.planAlways}
          onWhatsNext={() => open(SHEETS.WHATS_NEXT, 'path_card')} />
        <GradeLine grade={d.grade} unit={d.unit?.unit} units={d.unit?.units} phone={phone}
          onPractice={() => onEvent('practice_grid', {})} />
      </div>
    </main>

    {/* OUTSIDE <main>, deliberately. §0's "one primary CTA per screen" is measured on
        the content column, and the menu's "you're here" row is an ink fill that is
        not a call to action — the same reason the rail's two ink circles are counted
        separately. A dialog is also not the page's main content. */}
    <MenuSheet open={sheet === SHEETS.MENU} onClose={close} onGo={menuGo}
      bank={d.bankDetail} standOpen={!!d.standOpen} />
    <WhatsNextSheet open={sheet === SHEETS.WHATS_NEXT} onClose={close} steps={d.path} />
    <VoicePaceSheet open={sheet === SHEETS.VOICE} onClose={close}
      slower={!!d.voice?.slower} quiet={!!d.voice?.quiet} storyMode={d.voice?.story ?? null}
      silent={!!d.voice?.silent}
      onSet={(set, on) => onEvent('voice', { set, on })} />
  </div>;
}
