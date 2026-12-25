/* Grown-ups — STYLE_GUIDE §0 "Grown-ups" (11a desktop, 11b phone).

   Three tabs behind the PIN gate: Approvals (the queue that turns effort into real
   money), Progress (where each world stands), and Settings. The weekly limit bar and
   the line under it — "Paid for effort. Never for scores." — are always visible,
   because that is the promise the whole reward system rests on.

   Presentational: every total and every decision comes from @kampus/engine's
   earnings.js; this reports intent through onEvent. */
import { color, radius, font, numeral, dollars,
  air, airShadow, airRadius, airType } from './tokens.js';
import { Button, Kicker, Chip, Toggle } from './primitives.jsx';
import { useWidth } from './util.jsx';
import { PilotReport } from './report.jsx';
import { VerdictPill } from './assessment.jsx';
import { EmailCodeEntry } from './onboarding.jsx';
import { IRL_OUTCOMES, IRL_BY_ID, FOCUS, FOCUS_IDS } from '@kampus/engine';

const gBase = { fontFamily: font.family, boxSizing: 'border-box' };

/** Segmented pills — the §0 settings control. */
export function PillGroup({ options, value, onChange }) {
  return <div style={{ ...gBase, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
    {options.map(o => {
      const sel = o.value === value;
      return <button key={String(o.value)} onClick={() => onChange && onChange(o.value)}
        style={{ ...gBase, border: 'none', cursor: 'pointer', borderRadius: airRadius.pill,
          padding: '10px 18px', fontSize: 14, fontWeight: 600,
          background: sel ? air.ink : air.fill, color: sel ? '#fff' : air.ink }}>{o.label}</button>;
    })}
  </div>;
}

function SettingRow({ label, sub, children }) {
  return <div style={{ ...gBase, display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap',
    padding: '20px 0' }}>
    <div style={{ flex: 1, minWidth: 180 }}>
      <div style={{ fontSize: 17, fontWeight: 600 }}>{label}</div>
      {sub && <div style={{ fontSize: 13.5, color: air.secondary, marginTop: 3 }}>{sub}</div>}
    </div>
    {children}
  </div>;
}

/**
 * Signing in from Grown-ups, which is the case the pilot actually hits.
 *
 * THE BUTTON USED TO SIGN YOU OUT. Both states called `onSignOut`, so a parent
 * who was not signed in tapped "Sign in" and ran sign-OUT: nothing visible
 * happened, and the one route back into their account from inside the app did
 * nothing at all. Setup is the only other place an email is ever asked for, and
 * a family that skipped it there — which setup explicitly invites, "carry on,
 * you can sign in later from Grown-ups" — had no way in.
 *
 * So this is the promise setup makes, kept. Email, then either route: the link
 * for the device reading the mail, the code for the one across the room.
 */
/* Exported for tests/fixtures/teach-gallery.jsx only. The whole defect was one
   callback doing two jobs, which is invisible from outside GrownUps — and
   GrownUps itself needs a full `data` tree to mount, so checking it there would
   mean building a parent report to assert a button. */
export function AccountRow({ account, onSignOut, onSendLink, onVerifyCode, phone }) {
  const [open, setOpen] = React.useState(false);
  const [email, setEmail] = React.useState('');
  const [sent, setSent] = React.useState(null);
  const canSignIn = !!(onSendLink || onVerifyCode);

  if (account?.email) return <SettingRow label="Your account"
    sub={`Signed in as ${account.email}. Her progress syncs to your devices.`}>
    <Button variant="outline" size="sm" onClick={onSignOut}>Sign out</Button>
  </SettingRow>;

  return <>
    <SettingRow label="Your account"
      sub={canSignIn
        ? 'Not signed in. Her progress stays on this device only.'
        : 'This device keeps her progress on its own. Syncing is off.'}>
      {canSignIn && <Button variant="outline" size="sm" data-signin-open
        onClick={() => setOpen(o => !o)}>{open ? 'Not now' : 'Sign in'}</Button>}
    </SettingRow>
    {open && canSignIn && <div data-signin style={{ padding: '4px 0 22px' }}>
      <input value={email} onChange={e => { setEmail(e.target.value); setSent(null); }}
        placeholder="you@example.com" inputMode="email" autoComplete="email" aria-label="Your email"
        style={{ ...gBase, width: '100%', maxWidth: 420, height: 56, borderRadius: airRadius.pill,
          border: 'none', outline: 'none', background: air.fill, padding: '0 22px',
          fontSize: 17, color: air.ink }} />
      <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
        {onSendLink && <Button variant="ink" size="sm" disabled={!email.includes('@') || sent === 'working'}
          onClick={() => {
            setSent('working');
            Promise.resolve(onSendLink(email)).then(setSent).catch(() => setSent({ ok: false }));
          }}>{sent === 'working' ? 'Sending…' : 'Email me a link and a code'}</Button>}
      </div>
      {sent && sent !== 'working' && <p style={{ fontSize: 14, color: air.secondary, marginTop: 10 }}>
        {sent.ok ? `Sent to ${email}. Open the link here, or type the code below.`
          : 'That did not send. Check the address and try again.'}</p>}
      {/* Offered whether or not the send succeeded: a parent may already be
          holding a code from an earlier email, and hiding the box behind a
          successful send would make them send another one to use it. */}
      {onVerifyCode && email.includes('@')
        && <EmailCodeEntry email={email} onVerify={onVerifyCode} phone={phone} />}
    </div>}
  </>;
}

/** One pending earning, with the §0 button pair and the "Over limit" state. */
function EarnedRow({ row, overLimit, onApprove, onHold, onUndo, phone }) {
  const closed = row.status !== 'pending';
  return <div style={{ ...gBase, display: 'flex', alignItems: 'center', gap: 16, flexWrap: 'wrap',
    padding: phone ? '16px 20px' : '18px 32px' }}>
    <div style={{ flex: 1, minWidth: 170 }}>
      <div style={{ fontSize: 17, fontWeight: 600 }}>{row.label}</div>
      <div style={{ fontSize: 13.5, color: air.secondary, marginTop: 2 }}>{row.day}</div>
    </div>
    <div style={{ ...numeral(32), color: color.greenDeep }}>{dollars(row.cents)}</div>
    {closed
      ? <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <span style={{ ...gBase, background: row.status === 'approved' ? color.greenTint : air.track,
          color: row.status === 'approved' ? color.greenDeep : air.secondaryDeep, borderRadius: airRadius.pill,
          padding: '6px 13px', fontSize: 13, fontWeight: 600 }}>
          {row.status === 'approved' ? 'Approved' : 'On hold'}</span>
        <Button variant="ghost" size="sm" onClick={() => onUndo(row)}>Undo</Button>
      </div>
      : <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <Button variant="outline" size="sm" onClick={() => onHold(row)}>Hold</Button>
        <Button variant="ink" size="sm" disabled={overLimit} onClick={() => onApprove(row)}>
          {overLimit ? 'Over limit' : 'Approve'}</Button>
      </div>}
  </div>;
}

/**
 * data: {kid{name, grade, day}, pending[], asks[], approvedThisWeek, cap,
 *        progress[], stats[], settings{cap, lessonLength, allowBlitz, sprints, vacation}}
 */
/**
 * @param {object} p
 * @param {{email: string}|null} [p.account] the signed-in parent, when syncing.
 * @param {() => void} [p.onSignOut] absent with sync off, and then nothing about
 *   this screen changes — there is no account to sign out of.
 */
/**
 * Did the real-world challenge actually happen?
 *
 * THIS IS A DIFFERENT CLAIM FROM field_done. `field_done` is the kid tapping
 * through the arithmetic on the device, which the app can see perfectly well. This
 * is a grown-up saying she went and measured the thing in the kitchen — the part
 * no device can witness, and the whole point of an IRL challenge. Counting the
 * first as the second was the stale reason that sat in NOT_YET_EMITTED for weeks.
 *
 * SIX ANSWERS AND NOT ONE OF THEM IS A FAILURE. Three say nothing about the kid at
 * all — no time is a calendar, no materials is a shopping list, didn't want to is a
 * kid exercising the autonomy this product is built on — and "couldn't yet" has its
 * tense doing the work. A parent who feels graded by this question answers it to
 * look good, and then the pilot has worse data than no answer at all. So the
 * buttons sit in the sheet's own order and the screen offers no "well done".
 */
export function IrlConfirm({ challenge, onPick, phone = false }) {
  const [picked, setPicked] = React.useState(null);
  if (!challenge) return null;
  return <div data-irl-confirm style={{ padding: phone ? '18px 20px' : '22px 32px', }}>
    <Kicker style={{ marginBottom: 6 }}>This week's real-world challenge</Kicker>
    <div style={{ fontSize: 17, fontWeight: 600, marginBottom: 4 }}>{challenge.title}</div>
    <div style={{ fontSize: 15, color: air.secondary, marginBottom: 14 }}>How did it go?</div>
    {picked
      ? <div data-irl-picked style={{ fontSize: 15 }}>
          Logged: <strong>{IRL_BY_ID[picked]?.label}</strong>. Thanks — that's the part we can't see.
        </div>
      : <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {IRL_OUTCOMES.map(o => <Button key={o.id} variant="outline" size="sm"
            data-irl-outcome={o.id}
            onClick={() => { setPicked(o.id); onPick(o.id); }}>{o.label}</Button>)}
        </div>}
  </div>;
}

/* FOCUS SETTINGS (pilot plan §7) — the baseline interview's answers, hand-set.
 *
 * The interview has collected these since sitting 3.5 and nothing in the product read
 * one of them: seven questions that set zero things. This is where they land, and
 * "hand-set" is the plan's own word — nothing here applies itself from an answer. The
 * founder hears the answer on the call and taps it.
 *
 * The values and what each one does come from the engine's FOCUS registry, so the
 * panel cannot offer a value the product does not honour. Only the parent-facing
 * labels are here, and they are deliberately not the kid-facing ones: a grown-up
 * reads "Story / Plain", and the same setting reaches her as "orders arrive as a
 * story" in Voice & pace. Different register, same setting.
 */
const FOCUS_LABELS = {
  voice: ['How Hope reads', { automatic: 'Automatic', on_request: 'When asked' }],
  plan: ["Today's steps", { always: 'Always visible', standard: 'Standard' }],
  story: ['Orders', { story: 'Story', direct: 'Plain' }],
  celebrations: ['Celebrations', { full: 'Full', subtle: 'Subtle', off: 'Off' }],
  audio: ['Sound sensitivity', { on: 'On', voice_only: 'Voice only', silent: 'Silent' }],
  dayLength: ['Day length to start on', { quick: 'Quick', regular: 'Regular', long: 'Keep going' }],
};

export function FocusSettings({ focus, onSet = () => {} }) {
  const f = focus || {};
  return <div data-focus-settings>
    <div style={{ ...gBase, paddingTop: 26 }}>
      <div style={{ fontSize: 17, fontWeight: 600 }}>Focus settings</div>
      {/* Said out loud on the surface, not only in a comment: these describe what the
          product does, never what a kid is. The interview is asked behaviourally for
          the same reason. */}
      <div style={{ fontSize: 13.5, color: air.secondary, marginTop: 3 }}>
        From the baseline interview. Each one changes how Kampus behaves — none of them
        is a label, and none of them changes the maths.</div>
    </div>
    {FOCUS_IDS.map(id => {
      const [label, labels] = FOCUS_LABELS[id];
      const def = FOCUS[id];
      return <SettingRow key={id} label={label} sub={def.what}>
        <div data-focus-row={id} data-focus-value={f[id] || def.fallback}>
          <PillGroup value={f[id] || def.fallback} onChange={v => onSet(id, v)}
            options={def.values.map(v => ({ value: v, label: labels[v] }))} />
          {/* The two that restructure a screen say so, rather than appearing not to
              have taken. §0: controls never move for a family mid-stream, so these
              land at her next start. */}
          {!def.live && <div data-focus-deferred style={{ fontSize: 12.5, color: air.secondary,
            marginTop: 6, textAlign: 'right' }}>Takes effect at her next start.</div>}
          {/* And the ones the product does not honour YET say that, instead of
              letting a grown-up tap an answer into a setting that changes nothing.
              The answer is still worth recording — the interview asked it, and it
              will be honoured — so the row stays usable and tells the truth about
              what it does today. */}
          {def.pending && <div data-focus-pending style={{ fontSize: 12.5, color: air.secondary,
            marginTop: 6, textAlign: 'right' }}>Recorded — not in the app yet.</div>}
        </div>
      </SettingRow>;
    })}
  </div>;
}

export function GrownUps({ data, blobDir = '/blobs/', onEvent = () => {}, account, onSignOut,
  onSendLink, onVerifyCode, onLock }) {
  const ref = React.useRef(null);
  const phone = useWidth(ref) < 900;
  const [tab, setTab] = React.useState('report');
  const d = data || {};
  const kid = d.kid || {};
  const s = d.settings || {};
  const cap = s.cap ?? 500;
  const used = d.approvedThisWeek || 0;
  const capLeft = Math.max(0, cap - used);

  const TABS = [
    ['report', 'This week', 0],
    ['approvals', 'Approvals', (d.pending || []).length + (d.asks || []).length],
    ['progress', 'Progress', 0],
    ['settings', 'Settings', 0],
  ];

  const sheet = (children) => <div style={{ background: air.surface, borderRadius: airRadius.sheet, overflow: 'hidden' }}>{children}</div>;

  return <div ref={ref} style={{ ...gBase, background: air.ground, minHeight: '100%', padding: phone ? '20px 16px 40px' : '36px 48px 48px' }}>
    <div style={{ maxWidth: 1280, margin: '0 auto', display: 'grid',
      gridTemplateColumns: phone ? '1fr' : '340px 1fr', gap: 48, alignItems: 'start' }}>

      <div>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <h1 style={{ flex: 1, fontSize: phone ? 24 : 28, fontWeight: 600, letterSpacing: '-.025em',
            margin: '0 0 4px' }}>{kid.name || 'Your kid'}</h1>
          {/* A way back behind the PIN without leaving the page — the grown-ups
              side should not stay open because nobody found the door. */}
          {onLock && <button onClick={onLock} style={{ ...gBase, border: 'none', cursor: 'pointer',
            background: air.surface, borderRadius: airRadius.pill, padding: '8px 14px',
            fontSize: 13, fontWeight: 600, flex: 'none' }}>Lock</button>}
        </div>
        <div style={{ fontSize: 14, color: air.secondary, fontWeight: 600 }}>
          {/* Days played, not a streak: §4 bans the chain on the kid's side, and showing
              a parent one just moves the guilt. */}
          Grade {kid.grade} · day {kid.day}</div>

        {/* §0d: four stacked rows is a desktop sidebar. On a phone it is ONE
            segmented control — four equal options in a single white pill —
            because four full-width rows push the week itself below the fold,
            and the week is the thing this screen now opens on. */}
        {phone
          ? <div style={{ display: 'flex', background: air.surface, borderRadius: airRadius.pill,
            padding: 4, gap: 2, marginTop: 16 }}>
            {TABS.map(([id, label, count]) => <button key={id} onClick={() => setTab(id)}
              style={{ ...gBase, flex: 1, minWidth: 0, border: 'none', cursor: 'pointer',
                borderRadius: airRadius.pill, padding: '10px 4px', fontSize: 13, fontWeight: 600,
                background: tab === id ? air.ink : 'transparent', color: tab === id ? '#fff' : air.ink,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {label}
              {count > 0 && <span style={{ background: tab === id ? 'rgba(255,255,255,.22)' : air.ink,
                color: '#fff', borderRadius: airRadius.pill, minWidth: 18, padding: '1px 5px',
                fontSize: 11, fontWeight: 600 }}>{count}</span>}
            </button>)}
          </div>
          : <div style={{ marginTop: 22 }}>
            {TABS.map(([id, label, count]) => <button key={id} onClick={() => setTab(id)}
              style={{ ...gBase, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10,
                width: '100%', border: 'none', cursor: 'pointer', textAlign: 'left', marginBottom: 6,
                borderRadius: 16, padding: '13px 16px', fontSize: 16,
                fontWeight: 600,
                background: tab === id ? air.surface : 'transparent', color: air.ink }}>
              <span>{label}</span>
              {count > 0 && <span style={{ background: air.ink, color: '#fff', borderRadius: airRadius.pill,
                minWidth: 22, padding: '2px 8px', fontSize: 12.5, fontWeight: 600, textAlign: 'center' }}>{count}</span>}
            </button>)}
          </div>}

        <div style={{ background: air.surface, borderRadius: 16, padding: 18, marginTop: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13.5, fontWeight: 600, marginBottom: 8 }}>
            <span>Weekly limit</span><span>{dollars(used)} of {dollars(cap)}</span>
          </div>
          <div style={{ height: 8, borderRadius: 4, background: air.track, overflow: 'hidden' }}>
            <div style={{ width: `${cap ? Math.min(100, (used / cap) * 100) : 0}%`, height: '100%', background: color.greenDeep }} />
          </div>
          <div style={{ fontSize: 13, color: air.secondary, marginTop: 10 }}>Paid for effort. Never for scores.</div>
        </div>
      </div>

      <div>
        {tab === 'approvals' && sheet(<>
          <div style={{ padding: phone ? '16px 20px 6px' : '18px 32px 6px' }}><Kicker>Earned</Kicker></div>
          {(d.pending || []).length
            ? (d.pending || []).map(row => <EarnedRow key={row.id} row={row} phone={phone}
              overLimit={row.status === 'pending' && row.cents > capLeft}
              onApprove={r => onEvent('approve_earning', r)}
              onHold={r => onEvent('hold_earning', r)}
              onUndo={r => onEvent('undo_earning', r)} />)
            : <div style={{ padding: phone ? '0 20px 18px' : '0 32px 22px', fontSize: 15, color: air.secondary }}>
              Nothing waiting. New effort shows up here.</div>}

          <div style={{ padding: phone ? '16px 20px 6px' : '18px 32px 6px' }}><Kicker>Asks</Kicker></div>
          {(d.asks || []).length
            ? (d.asks || []).map(a => <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 16,
              flexWrap: 'wrap', padding: phone ? '16px 20px' : '18px 32px' }}>
              <div style={{ flex: 1, minWidth: 170, fontSize: 17, fontWeight: 600 }}>{a.label}</div>
              <div style={{ ...numeral(32) }}>{dollars(a.cents)}</div>
              <div style={{ display: 'flex', gap: 8 }}>
                <Button variant="outline" size="sm" onClick={() => onEvent('decline_ask', a)}>Not now</Button>
                <Button variant="ink" size="sm" onClick={() => onEvent('approve_ask', a)}>Say yes</Button>
              </div>
            </div>)
            : <div style={{ padding: phone ? '0 20px 18px' : '0 32px 22px', fontSize: 15, color: air.secondary }}>
              No asks waiting.</div>}

          <div style={{ padding: phone ? '16px 20px' : '18px 32px' }}>
            <Button variant="ink" disabled={!(d.pending || []).some(r => r.status === 'pending' && r.cents <= capLeft)}
              onClick={() => onEvent('approve_all', {})}>Approve all earned</Button>
          </div>
        </>)}

        {tab === 'report' && (d.report
          ? <><PilotReport report={d.report} name={d.kid?.name || 'She'} blobDir={blobDir}
            onOpenApprovals={() => setTab('approvals')}
            onShare={() => onEvent('share_week', { week: d.report?.week })} />
            <IrlConfirm challenge={d.challenge} onPick={(outcome) =>
              onEvent('field_submitted', { assignment: d.challenge?.id, outcome })} phone={phone} /></>
          : sheet(<div style={{ padding: phone ? '20px' : '26px 32px', fontSize: 15, color: air.secondary }}>
            No week to show yet.</div>))}

        {tab === 'progress' && <>
          <div style={{ display: 'grid', gridTemplateColumns: phone ? '1fr' : 'repeat(3, 1fr)', gap: 14, marginBottom: 22 }}>
            {(d.stats || []).map(st => <div key={st.label} style={{ background: air.fill, borderRadius: airRadius.card, padding: 22 }}>
              <Kicker style={{ marginBottom: 8 }}>{st.label}</Kicker>
              <div style={{ ...numeral(40) }}>{st.value}</div>
            </div>)}
          </div>
          {sheet((d.progress || []).map(w => <div key={w.topic} style={{ display: 'flex', alignItems: 'center', gap: 16,
            flexWrap: 'wrap', padding: phone ? '16px 20px' : '18px 32px' }}>
            <span style={{ width: 10, height: 10, borderRadius: airRadius.pill, background: w.color, flex: 'none' }} />
            <div style={{ flex: 1, minWidth: 170 }}>
              <div style={{ fontSize: 17, fontWeight: 600 }}>{w.name}</div>
              <div style={{ fontSize: 13.5, color: air.secondary, marginTop: 2 }}>unit {w.unit} of 7</div>
            </div>
            <span style={{ fontSize: 14, fontWeight: 600, color: air.secondary }}>Grade {w.placement}</span>
            <VerdictPill verdict={w.verdict} />
          </div>))}
        </>}

        {tab === 'settings' && sheet(<div style={{ padding: phone ? '8px 20px 20px' : '10px 32px 26px' }}>
          {/* The account, where a grown-up would look for it. The kid's PIN is a
              different boundary and is not touched by signing out. */}
          <AccountRow account={account} onSignOut={onSignOut} onSendLink={onSendLink}
            onVerifyCode={onVerifyCode} phone={phone} />
          <SettingRow label="Weekly limit" sub="The most real money that can be approved in a week.">
            <PillGroup value={cap} onChange={v => onEvent('set_cap', v)}
              options={[{ value: 300, label: '$3' }, { value: 500, label: '$5' }, { value: 800, label: '$8' }]} />
          </SettingRow>
          <SettingRow label="Lesson length" sub="A target, never a timer.">
            <PillGroup value={s.lessonLength ?? 17} onChange={v => onEvent('set_lesson_length', v)}
              options={[{ value: 12, label: '12 min' }, { value: 17, label: '17 min' }, { value: 22, label: '22 min' }]} />
          </SettingRow>
          <SettingRow label="Allow Blitz" sub="Opt-in speed rounds. Off means untimed everywhere.">
            <Toggle on={!!s.allowBlitz} onChange={v => onEvent('set_allow_blitz', v)} />
          </SettingRow>
          <SettingRow label="Fluency sprints" sub="Short fact practice. No countdown either way.">
            <Toggle on={!!s.sprints} onChange={v => onEvent('set_sprints', v)} />
          </SettingRow>
          <SettingRow label="Shop vacation mode" sub="Freezes the business: no reputation drift while you're away.">
            <Toggle on={!!s.vacation} onChange={v => onEvent('set_vacation', v)} />
          </SettingRow>
          <SettingRow label="Business coach" sub="Karla's one-line tips on the business screen.">
            <Toggle on={s.businessCoach !== false} onChange={v => onEvent('set_business_coach', v)} />
          </SettingRow>
          <SettingRow label="Sound" sub="The register and the count-ups. Motion and sound both off in reduced-motion mode.">
            <Toggle on={s.sound !== false} onChange={v => onEvent('set_sound', v)} />
          </SettingRow>
          <FocusSettings focus={d.focus} onSet={(id, v) => onEvent('set_focus', { id, value: v })} />
        </div>)}
      </div>
    </div>
  </div>;
}
