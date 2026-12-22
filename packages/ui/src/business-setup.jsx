/* Her company — the first-session ownership flow (pilot plan §1).

   "Turn 'the stand opens after the lesson' into her company."

   Four choices and a sentence: the name, a mark, a colour, and what she is building
   toward. Two minutes, and then it shows up everywhere her stand appears for the
   rest of the year.

   NO EDITOR, AND THAT IS THE DESIGN. Six marks and six palettes, picked from. An
   editor would turn a two-minute act of ownership into an open-ended design task,
   which is the most reliable way to lose this particular kid before she has done any
   maths at all. Six good options chosen in thirty seconds leave her with something
   that is hers; a colour wheel leaves her with a project she has to finish.

   SKIPPING IS A REAL ANSWER. Every step can be passed over and the whole flow can be
   left, and either way `chosen` is recorded so she is never asked twice. The plan's
   cap is "no repeated customization prompts, customization never required before
   starting" — a kid who declined once and gets asked again has learnt that saying no
   does not stick, which is a worse lesson than any logo is worth.

   The interface stays mono; her stand is the one place content colour is allowed.
   That contrast is what makes it read as hers rather than as more furniture. */
import { color, type, radius, font, shadow } from './tokens.js';
import { Button, Card, Kicker } from './primitives.jsx';
import {
  LOGOS, PALETTES, GOAL_OBJECTS, nameSuggestions, logoById, paletteById, EVENTS,
} from '@kampus/engine';

const base = { fontFamily: font.family, boxSizing: 'border-box' };

/** Her mark, drawn inline. Takes its colour from her palette, nothing else. */
export function StandMark({ logo, palette, size = 44 }) {
  const l = logoById(logo), p = paletteById(palette);
  return <span data-stand-mark={l.id} data-palette={p.id} style={{
    width: size, height: size, borderRadius: radius.pill, background: p.fill,
    display: 'inline-grid', placeItems: 'center', flex: 'none',
  }}>
    <svg width={size * 0.64} height={size * 0.64} viewBox="0 0 28 28" fill="none"
      stroke={p.ink} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"
      aria-hidden="true"><path d={l.d} /></svg>
  </span>;
}

/** The name + mark + colour, as it appears anywhere her stand is named. */
export function StandBadge({ biz, size = 40, style }) {
  const id = biz?.identity || {};
  return <span data-stand-badge style={{ ...base, display: 'inline-flex', alignItems: 'center', gap: 12, ...style }}>
    <StandMark logo={id.logo} palette={id.palette} size={size} />
    <span style={{ fontSize: size * 0.45, fontWeight: 600, letterSpacing: '-.02em' }}>{biz?.name}</span>
  </span>;
}

function Pick({ on, onClick, label, children }) {
  return <button type="button" onClick={onClick} aria-pressed={on ? 'true' : 'false'}
    aria-label={label} data-pick={label} data-on={on ? 'yes' : 'no'} style={{
      ...base, background: on ? color.surface : 'transparent', cursor: 'pointer',
      border: `2px solid ${on ? color.ink : color.rule}`, borderRadius: radius.md,
      padding: 10, display: 'grid', placeItems: 'center', gap: 6,
      minWidth: 64, minHeight: 64, boxShadow: on ? shadow.card : 'none',
    }}>{children}</button>;
}

/**
 * The goal, as a sentence with two slots and no number anywhere in it.
 *
 *   I'm building [her name] so I can add [a thing] to my stand.
 *
 * A target would make every session a measurement against it, and a kid who is
 * behind her own goal has been handed the exact feeling this product exists to
 * avoid. A sentence can only ever be true.
 */
export function GoalSentence({ name, what, onPick, phone }) {
  const slot = (text, filled) => <span data-goal-slot data-filled={filled ? 'yes' : 'no'} style={{
    fontWeight: 600, borderBottom: `2px solid ${filled ? color.ink : color.rule}`,
    padding: '2px 4px', color: filled ? color.ink : color.textMuted,
  }}>{text}</span>;

  return <div data-goal-sentence>
    <p style={{ ...base, fontSize: phone ? 20 : 24, lineHeight: 1.6, margin: '0 0 20px' }}>
      I'm building {slot(name, true)} so I can add {slot(what || 'something', !!what)} to my stand.
    </p>
    <Kicker style={{ marginBottom: 10 }}>Pick one, or leave it for now</Kicker>
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
      {GOAL_OBJECTS.map(g => <Pick key={g} on={what === g} label={g} onClick={() => onPick(g)}>
        <span style={{ fontSize: 14, fontWeight: 600, padding: '0 6px' }}>{g}</span>
      </Pick>)}
    </div>
  </div>;
}

/**
 * The flow. Four steps, each skippable, and a Back that loses nothing.
 *
 * @param {object} props
 * @param {object} props.biz           her business (for the type's nouns and her current name)
 * @param {string} [props.firstName]   seeds the name suggestions; absent is fine
 * @param {Function} props.onDone      (patch) => void — `null` means she skipped the lot
 * @param {Function} [props.onEvent]
 */
export function BusinessSetup({ biz, firstName = '', type = { label: 'Stand', unitPlural: 'cups' },
  onDone, onEvent = () => {}, phone = false }) {
  const [step, setStep] = React.useState(0);
  const [name, setName] = React.useState(biz?.name || '');
  const [logo, setLogo] = React.useState(biz?.identity?.logo || LOGOS[0].id);
  const [palette, setPalette] = React.useState(biz?.identity?.palette || PALETTES[0].id);
  const [what, setWhat] = React.useState(biz?.identity?.goal?.what || null);

  const suggestions = nameSuggestions(firstName, type);
  const finish = (skipped) => {
    /* The vocabulary's names, never string literals: report.js reads EVENTS, so a
       literal here is an event written to storage that nothing will ever read. */
    onEvent(skipped ? EVENTS.BUSINESS_SETUP_SKIPPED : EVENTS.BUSINESS_SETUP_DONE,
      { step, named: !!name, logo, palette, goal: !!what });
    onDone(skipped ? null : { name: name.trim() || suggestions[0], logo, palette, goal: what ? { what } : null });
  };

  const STEPS = [
    { kicker: 'Your company', title: 'What is it called?', body: <>
      <input value={name} onChange={e => setName(e.target.value)} data-name-input
        placeholder={suggestions[0]} aria-label="Business name" style={{
          ...base, width: '100%', fontSize: phone ? 20 : 24, fontWeight: 600, padding: '14px 16px',
          border: `2px solid ${color.rule}`, borderRadius: radius.md, marginBottom: 16,
        }} />
      <Kicker style={{ marginBottom: 10 }}>Or take one of these</Kicker>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        {suggestions.map(s => <Pick key={s} on={name === s} label={s} onClick={() => setName(s)}>
          <span style={{ fontSize: 14, fontWeight: 600, padding: '0 6px' }}>{s}</span>
        </Pick>)}
      </div>
    </> },
    { kicker: 'Your mark', title: 'Pick a sign', body:
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {LOGOS.map(l => <Pick key={l.id} on={logo === l.id} label={l.label} onClick={() => setLogo(l.id)}>
          <StandMark logo={l.id} palette={palette} size={40} />
        </Pick>)}
      </div> },
    { kicker: 'Your colour', title: 'Pick a colour', body:
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
        {PALETTES.map(p => <Pick key={p.id} on={palette === p.id} label={p.label} onClick={() => setPalette(p.id)}>
          <StandMark logo={logo} palette={p.id} size={40} />
          <span style={{ fontSize: 12, color: color.textMuted }}>{p.label}</span>
        </Pick>)}
      </div> },
    { kicker: 'Your goal', title: 'What are you building toward?',
      body: <GoalSentence name={name.trim() || suggestions[0]} what={what} onPick={setWhat} phone={phone} /> },
  ];

  const s = STEPS[step];
  const last = step === STEPS.length - 1;

  return <div data-business-setup data-step={step} style={{ ...base, maxWidth: 640, margin: '0 auto', padding: phone ? 16 : 24 }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 24 }}>
      <StandMark logo={logo} palette={palette} size={52} />
      <div>
        <Kicker>{s.kicker}</Kicker>
        <h1 style={{ fontSize: phone ? 26 : 34, fontWeight: 600, letterSpacing: '-.025em', margin: '4px 0 0' }}>{s.title}</h1>
      </div>
    </div>

    <Card padding={phone ? 18 : 24} style={{ marginBottom: 20 }}>{s.body}</Card>

    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
      {step > 0 && <Button variant="quiet" data-setup-back onClick={() => setStep(step - 1)}>Back</Button>}
      <Button variant="ink" data-setup-next onClick={() => (last ? finish(false) : setStep(step + 1))}>
        {last ? 'That\u2019s my company' : 'Next'}
      </Button>
      {/* Skipping is an answer, offered at every step and never argued with. */}
      <Button variant="quiet" data-setup-skip onClick={() => finish(true)}
        style={{ marginLeft: 'auto', color: color.textMuted }}>Skip for now</Button>
    </div>
  </div>;
}

/**
 * The waiting order.
 *
 * AVAILABLE, never pending — not a synonym swap: pending says somebody is held up by
 * her, available says the work is there when she wants it. One tap to wave it off,
 * no reason asked, and what comes back is cheerful, because a dismissal that sighs
 * at her is the whole thing the narrative laws exist to stop.
 */
export function WaitingOrder({ order, onTake, onDismiss, direct = false, reply = null, phone = false }) {
  if (!order && !reply) return null;
  /* The data hooks live on a wrapper, not on Card. Card destructures its props and
     drops the rest, so `data-waiting-order` never reached the DOM and five checks
     read an element that was not there — while "never pending" passed vacuously
     against empty text, which is the failure mode worth remembering: an absent
     element satisfies every negative assertion you make about it. */
  if (reply) return <div data-order-reply><Card padding={16} style={{ ...base, display: 'flex', gap: 12, alignItems: 'center' }}>
    <span style={{ fontSize: 15, color: color.textMuted }}>{reply}</span>
  </Card></div>;

  return <div data-waiting-order data-status={order.status}><Card padding={phone ? 14 : 18} style={{ ...base }}>
    <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 8 }}>
      <Kicker>{direct ? 'Order ticket' : `From ${order.from}`}</Kicker>
      {/* The word a kid reads about her own order. The lint holds this to "available". */}
      <span data-order-word style={{ ...type.micro, color: color.textMuted }}>available</span>
    </div>
    <p style={{ fontSize: phone ? 17 : 19, lineHeight: 1.5, margin: '0 0 14px' }}>
      {direct ? order.plain : order.line}
    </p>
    <div style={{ display: 'flex', gap: 10 }}>
      <Button variant="ink" data-order-take onClick={onTake}>Fill it</Button>
      <Button variant="quiet" data-order-dismiss onClick={onDismiss}>Not today</Button>
    </div>
  </Card></div>;
}
