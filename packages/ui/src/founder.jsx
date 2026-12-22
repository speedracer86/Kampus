/* The founder's dashboard (pilot plan §5).

   Ten families, four weeks. That sample size is the design constraint and it argues
   against almost everything a dashboard normally does: no ranking, no averages that
   could read as grades, no trend lines through four points, no traffic lights. A
   founder reads this line by line, the way you read ten interviews, because that is
   what it is.

   THE WEEKLY FORM MIRRORS THE OWNER'S SHEET COLUMN FOR COLUMN. That is not tidiness
   — a founder is reading the sheet aloud on a five-minute call, and a form in a
   different order gets transcribed into the wrong box. The sheet is the spec.

   THE TWO SESSION COUNTS ARE NEVER RECONCILED, and this file goes out of its way
   not to resolve them. No "discrepancy" badge, no warning colour, no tooltip
   suggesting one is right. The owner's reasoning: a parent who remembers three
   sessions when the log shows six is describing three sessions so frictionless she
   never registered them, and that is the independence outcome wearing a measurement
   disguise. The gap is the finding. A badge would train a founder to fix it. */
import { color, type, radius, font } from './tokens.js';
import { Button, Card, Kicker, Chip } from './primitives.jsx';
import { IRL_OUTCOMES, IRL_BY_ID, INITIATION, selfStarted, sessionsBothWays } from '@kampus/engine';

const base = { fontFamily: font.family, boxSizing: 'border-box' };
const Num = ({ v, size = 22 }) => <span style={{ fontSize: size, fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>
  {v === null || v === undefined ? <span style={{ color: color.textMuted, fontWeight: 400 }}>—</span> : v}
</span>;

/* An unasked question and a zero are different facts, and the dash is how this
   whole surface says so. Rendering null as 0 would invent data on every blank box
   and then average it into the cohort. */

function Field({ label, hint, children }) {
  return <label style={{ ...base, display: 'block', marginBottom: 14 }}>
    <span style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 4 }}>{label}</span>
    {hint && <span style={{ display: 'block', fontSize: 12, color: color.textMuted, marginBottom: 6 }}>{hint}</span>}
    {children}
  </label>;
}

const inputStyle = {
  ...base, width: '100%', fontSize: 15, padding: '9px 11px',
  border: `1px solid ${color.rule}`, borderRadius: radius.sm,
};

function NumberBox({ value, onChange, 'data-k': k }) {
  return <input type="number" min="0" inputMode="numeric" data-week-field={k}
    value={value === null || value === undefined ? '' : value}
    onChange={e => onChange(e.target.value === '' ? null : Math.max(0, Number(e.target.value)))}
    style={{ ...inputStyle, maxWidth: 110 }} />;
}

/**
 * One week for one family — the sheet's weekly table, as a form.
 *
 * @param {object} props
 * @param {object} props.week      a freshWeek()-shaped entry
 * @param {number} [props.appSessions]  what lesson_start recorded, shown beside the
 *                                      parent's own count and never merged with it
 * @param {Function} props.onChange (patch) => void
 */
export function WeeklyEntry({ week, appSessions = null, onChange, onSave, phone = false }) {
  const set = (k, v) => onChange({ ...week, [k]: v });
  const setInit = (id, v) => onChange({ ...week, initiation: { ...week.initiation, [id]: v } });
  const started = selfStarted(week);

  return <Card padding={phone ? 18 : 24} style={{ ...base }}>
    <div data-weekly-entry data-week={week.week}>
      <Kicker style={{ marginBottom: 2 }}>Week {week.week}</Kicker>
      <h3 style={{ fontSize: 20, fontWeight: 600, margin: '2px 0 18px' }}>
        “Of the days Kampus happened this week — who brought it up?”
      </h3>
      {/* The question is printed verbatim because it is asked verbatim. A founder
          who paraphrases it is measuring a different thing every call. */}

      <div style={{ display: 'grid', gridTemplateColumns: phone ? '1fr 1fr' : 'repeat(5, 1fr)', gap: 10, marginBottom: 18 }}>
        {INITIATION.map(b => <div key={b.id}>
          <div style={{ fontSize: 12, fontWeight: 600, marginBottom: 4 }}>{b.label}</div>
          <NumberBox data-k={`initiation.${b.id}`} value={week.initiation?.[b.id]}
            onChange={v => setInit(b.id, v)} />
        </div>)}
      </div>

      {started && <div data-self-started style={{ fontSize: 14, marginBottom: 20, color: color.textMuted }}>
        {/* Counts, not a percentage. With a denominator of three, "67%" reads as a
            finding and is noise; "2 of 3" reads as what it is. */}
        She started <strong style={{ color: color.ink }}>{started.self} of {started.total}</strong>
        {started.partial ? ' (of the days logged so far)' : ''}.
      </div>}

      <div style={{ display: 'grid', gridTemplateColumns: phone ? '1fr' : '1fr 1fr', gap: phone ? 0 : 20 }}>
        <div>
          <Field label="Sessions — the parent's count"
            hint="What they remember. Not checked against the app, by design.">
            <NumberBox data-k="sessions" value={week.sessions} onChange={v => set('sessions', v)} />
          </Field>
          <Field label="Sessions — what the app logged" hint="Read-only. Kept beside the parent's, never merged.">
            <div data-app-sessions style={{ padding: '9px 0' }}><Num v={appSessions} size={18} /></div>
          </Field>
        </div>
        <div>
          <Field label="Parent minutes of active help" hint="Compare to baseline Q3.">
            <NumberBox data-k="parentMinutes" value={week.parentMinutes} onChange={v => set('parentMinutes', v)} />
          </Field>
          <Field label="Math arguments this week" hint="Compare to baseline Q4.">
            <NumberBox data-k="arguments" value={week.arguments} onChange={v => set('arguments', v)} />
          </Field>
        </div>
      </div>

      {/* "Six answers, none of them a failure" was the first draft, and the layout
          check caught it: naming the frame introduces it, even in a denial, and a
          parent reading over a founder's shoulder sees the word and not the
          reassurance. Same ruling as addBig — the law is simpler when the word is
          absent than when it is excused. */}
      <Field label="Real-world challenge" hint="All six are worth knowing.">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
          {IRL_OUTCOMES.map(o => <Button key={o.id} size="sm"
            variant={week.irl === o.id ? 'ink' : 'outline'} data-irl-pick={o.id}
            onClick={() => set('irl', week.irl === o.id ? null : o.id)}>{o.label}</Button>)}
        </div>
      </Field>

      <Field label="Anything the kid said about Kampus outside of using it?"
        hint="Verbatim if possible — this is the word-of-mouth signal.">
        <textarea rows={2} data-week-field="saidAboutKampus" value={week.saidAboutKampus || ''}
          onChange={e => set('saidAboutKampus', e.target.value)} style={inputStyle} />
      </Field>

      <Field label="Any moment they got stuck or gave up? What screen?">
        <textarea rows={2} data-week-field="stuckMoment" value={week.stuckMoment || ''}
          onChange={e => set('stuckMoment', e.target.value)} style={inputStyle} />
      </Field>

      {onSave && <Button variant="ink" data-week-save onClick={onSave}>Save week {week.week}</Button>}
    </div>
  </Card>;
}

/** One family, one line — the weeks read across. */
export function FamilyRow({ family, onOpen, phone = false }) {
  const weeks = family.weeks || [];
  return <div data-family-row={family.id || family.family} style={{ ...base,
    display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap',
    padding: phone ? '14px 0' : '16px 0', borderBottom: `1px solid ${color.rule}` }}>
    <div style={{ flex: 1, minWidth: 150 }}>
      <div style={{ fontSize: 16, fontWeight: 600 }}>{family.family || family.id}</div>
      {family.kid && <div style={{ fontSize: 13, color: color.textMuted }}>{family.kid}</div>}
    </div>
    <div style={{ display: 'flex', gap: 8 }}>
      {[1, 2, 3, 4].map(n => {
        const w = weeks.find(x => x.week === n);
        const s = w && selfStarted(w);
        return <div key={n} data-week-cell={n} data-logged={w ? 'yes' : 'no'} title={`Week ${n}`}
          style={{ width: 44, height: 44, borderRadius: radius.sm, display: 'grid', placeItems: 'center',
            border: `1px solid ${color.rule}`, background: w ? color.surface : 'transparent' }}>
          {/* Her own starts over the days logged. Blank is blank: a week nobody
              has called about is not a zero. */}
          <span style={{ fontSize: 13, fontWeight: 600, fontVariantNumeric: 'tabular-nums',
            color: w ? color.ink : color.textMuted }}>
            {s ? `${s.self}/${s.total}` : '—'}
          </span>
        </div>;
      })}
    </div>
    {onOpen && <Button variant="outline" size="sm" data-family-open onClick={onOpen}>Open</Button>}
  </div>;
}

/** Across the families. Counts and quotes; no ranking, no scores. */
export function CohortView({ cohort, phone = false }) {
  if (!cohort) return null;
  const s = cohort.sessions || {};
  return <div data-cohort style={{ ...base }}>
    <div style={{ display: 'flex', gap: phone ? 18 : 34, flexWrap: 'wrap', marginBottom: 22 }}>
      <div><Kicker>Families</Kicker><div><Num v={cohort.families} size={30} /></div></div>
      <div><Kicker>Weeks logged</Kicker><div><Num v={cohort.weeksLogged} size={30} /></div></div>
      {/* Side by side, with no verdict between them. */}
      <div><Kicker>Sessions · parent</Kicker><div><Num v={s.parent} size={30} /></div></div>
      <div><Kicker>Sessions · app</Kicker><div><Num v={s.app} size={30} /></div></div>
    </div>

    <Kicker style={{ marginBottom: 8 }}>Who brought it up</Kicker>
    <div data-cohort-initiation style={{ marginBottom: 24 }}>
      {INITIATION.map(b => <div key={b.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '5px 0' }}>
        <span style={{ width: 130, fontSize: 14 }}>{b.label}</span>
        <Num v={cohort.initiation?.[b.id] ?? null} size={17} />
        {b.self && <Chip>her own</Chip>}
      </div>)}
    </div>

    <Kicker style={{ marginBottom: 8 }}>Real-world challenge</Kicker>
    <div data-cohort-irl style={{ marginBottom: 24 }}>
      {IRL_OUTCOMES.map(o => <div key={o.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '5px 0' }}>
        <span style={{ width: 170, fontSize: 14 }}>{o.label}</span>
        <Num v={cohort.irl?.[o.id] ?? null} size={17} />
        {/* No "incomplete" bucket. The three circumstance answers are labelled as
            what they are so a quiet month reads correctly instead of as a slump. */}
        {o.kind === 'didnt_happen' && <Chip>not about her</Chip>}
        {o.kind === 'not_yet' && <Chip>teaching signal</Chip>}
      </div>)}
    </div>

    {!!(cohort.quotes || []).length && <>
      <Kicker style={{ marginBottom: 8 }}>What the kids said, unprompted</Kicker>
      <div data-cohort-quotes style={{ marginBottom: 24 }}>
        {cohort.quotes.map((q, i) => <blockquote key={i} style={{ margin: '0 0 12px', paddingLeft: 14,
          borderLeft: `2px solid ${color.rule}`, fontSize: 15 }}>
          “{q.said}”
          <footer style={{ fontSize: 12, color: color.textMuted, marginTop: 3 }}>{q.family} · week {q.week}</footer>
        </blockquote>)}
      </div>
    </>}

    {!!(cohort.stuck || []).length && <>
      <Kicker style={{ marginBottom: 8 }}>Where they got stuck</Kicker>
      <div data-cohort-stuck>
        {cohort.stuck.map((s2, i) => <div key={i} style={{ fontSize: 14, padding: '4px 0' }}>
          {s2.where} <span style={{ color: color.textMuted }}>— {s2.family}, week {s2.week}</span>
        </div>)}
      </div>
    </>}
  </div>;
}

/**
 * Redemptions, as strips rather than a rate.
 *
 * Does she come back after getting the thing? Seven days either side of each
 * redemption, each day simply whether she turned up. An unsettled window — one too
 * recent to have an answer — says so instead of reading as a no.
 */
export function RedemptionHeatmap({ windows = [], phone = false }) {
  if (!windows.length) return <div data-redemptions data-empty="yes" style={{ ...base, fontSize: 15, color: color.textMuted }}>
    No redemptions yet. The question this answers only exists once a reward has actually arrived.
  </div>;

  return <div data-redemptions style={{ ...base }}>
    {windows.map((w, i) => <div key={i} data-redemption={w.day} data-came-back={w.cameBack ? 'yes' : 'no'}
      data-settled={w.settled ? 'yes' : 'no'} style={{ marginBottom: 18 }}>
      <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, marginBottom: 6, flexWrap: 'wrap' }}>
        <span style={{ fontSize: 15, fontWeight: 600 }}>{w.what || 'Redeemed'}</span>
        <span style={{ fontSize: 13, color: color.textMuted }}>{w.day}</span>
        {!w.settled
          ? <Chip>too recent to say</Chip>
          : <Chip dot={w.cameBack ? color.ink : color.rule}>
              {w.cameBack ? `came back · ${w.daysAfter} day${w.daysAfter === 1 ? '' : 's'}` : 'no days after yet'}
            </Chip>}
      </div>
      <div style={{ display: 'flex', gap: 3 }}>
        {w.strip.map(c => <span key={c.day} data-cell={c.offset} data-active={c.active ? 'yes' : 'no'}
          title={c.day} style={{
            width: phone ? 14 : 18, height: phone ? 14 : 18, borderRadius: 3,
            background: c.redemption ? color.ink : c.active ? color.rule : 'transparent',
            border: c.redemption ? 'none' : `1px solid ${color.rule}`,
            outline: c.redemption ? `2px solid ${color.ink}` : 'none', outlineOffset: 1,
          }} />)}
      </div>
    </div>)}
  </div>;
}
