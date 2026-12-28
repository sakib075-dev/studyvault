import { useState } from 'react'
import { Bar, BarChart, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { analyze, daysBetween, type Group } from '../data/analytics'
import { fromKey, range, shift, type Period } from '../data/history'
import { perDay } from '../data/goals'
import { addDays, dayKey, format } from '../data/stats'
import { targetHistory } from '../data/store'
import { field, main, other, useSessions } from '../history/SessionList'

const tip = { background: 'var(--panel)', border: '1px solid var(--line)' }

export default function Analytics() {
  const { list } = useSessions()
  const [kind, setKind] = useState<Period | 'custom'>('week')
  const [anchor, setAnchor] = useState(() => new Date())
  const [custom, setCustom] = useState(() => ({ from: dayKey(addDays(new Date(), -29)), to: dayKey(new Date()) }))
  const [picked, setGroup] = useState<Group | null>(null)
  const [from, to] = kind === 'custom' ? [custom.from, custom.to] : range(kind, anchor)
  const valid = !!from && !!to && from <= to
  const group = picked ?? (kind === 'year' ? 'month' : 'day')
  const prevFrom = !valid ? from : kind === 'custom' ? dayKey(addDays(fromKey(from), -daysBetween(from, to).length)) : range(kind, shift(kind, anchor, -1))[0]
  const r = analyze(list, valid ? from : '1', valid ? to : '0', prevFrom, targetHistory(), group)
  const heatStart = addDays(new Date(), -((new Date().getDay() + 1) % 7) - 25 * 7)
  const byDay = perDay(list), heat = daysBetween(dayKey(heatStart), dayKey(new Date()))
  const max = Math.max(1, ...heat.map(d => byDay.get(d) ?? 0))
  const cards = [['Total', format(r.total)], ['Sessions', r.count], ['Average per day', format(r.perDay)], ['Average session', format(r.perSession)], ['Longest session', format(r.longest)],
    ['Previous period', format(r.previous)], ['Goal for period', r.goal ? format(r.goal) : 'No goal'], ['Goal achieved', r.goal ? `${Math.round((r.total / r.goal) * 100)}%` : 'No goal']]

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {(['day', 'week', 'month', 'year', 'custom'] as const).map(k => <button key={k} aria-pressed={kind === k} onClick={() => { setKind(k); setGroup(null) }} className={`capitalize ${kind === k ? main : other}`}>{k}</button>)}
      </div>
      {kind === 'custom' ? (
        <div className="grid grid-cols-2 gap-2">
          {(['from', 'to'] as const).map(k => <label key={k} className="capitalize">{k}<input type="date" className={field} value={custom[k]} onChange={e => setCustom({ ...custom, [k]: e.target.value })} /></label>)}
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <button className={other} aria-label="Previous period" onClick={() => setAnchor(shift(kind, anchor, -1))}>←</button>
          <span className="text-center">{from === to ? from : `${from} to ${to}`}</span>
          <button className={other} aria-label="Next period" onClick={() => setAnchor(shift(kind, anchor, 1))}>→</button>
        </div>
      )}
      {!valid && <p role="alert" className="panel">Choose a start date that is not after the end date.</p>}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(([l, v]) => <section key={l} className="panel !p-3"><h2 className="text-sm text-(--muted)">{l}</h2><p className="text-xl font-semibold">{v}</p></section>)}
      </div>
      <section className="panel min-w-0">
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <h2 className="flex-1 font-semibold">Actual vs goal</h2>
          {(['day', 'week', 'month'] as const).map(g => <button key={g} aria-pressed={group === g} onClick={() => setGroup(g)} className={`text-sm ${group === g ? main : other}`}>{g === 'day' ? 'Daily' : g === 'week' ? 'Weekly' : 'Monthly'}</button>)}
        </div>
        {r.total === 0 ? <p className="text-(--muted)">No study time in this period.</p> : (
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={r.series}>
              <XAxis dataKey="label" stroke="var(--muted)" fontSize={12} />
              <YAxis stroke="var(--muted)" fontSize={12} width={44} unit="m" />
              <Tooltip formatter={v => format(Number(v))} contentStyle={tip} />
              <Legend />
              <Bar dataKey="minutes" name="Studied" fill="var(--accent)" isAnimationActive={false} />
              {r.goal > 0 && <Bar dataKey="goal" name="Goal" fill="var(--muted)" isAnimationActive={false} />}
            </BarChart>
          </ResponsiveContainer>
        )}
      </section>
      <section className="panel">
        <h2 className="font-semibold">By subject</h2>
        {r.subjects.length === 0 && <p className="text-(--muted)">Nothing recorded in this period.</p>}
        {r.subjects.map(([name, m]) => (
          <div key={name} className="mt-3">
            <div className="flex justify-between gap-2"><span className="min-w-0 truncate">{name}</span><span className="shrink-0 text-(--muted)">{format(m)} ({Math.round((m / r.total) * 100)}%)</span></div>
            <div className="h-2 rounded bg-(--accent)" style={{ width: `${(m / r.total) * 100}%` }} />
          </div>
        ))}
      </section>
      <section className="panel">
        <h2 className="font-semibold">Insights for this period</h2>
        {r.insights.length === 0 ? <p className="text-(--muted)">Not enough data yet. Insights need at least 3 study days in the period.</p> : <ul className="list-disc pl-5">{r.insights.map(i => <li key={i}>{i}</li>)}</ul>}
      </section>
      <section className="panel">
        <h2 className="mb-3 font-semibold">Consistency, last 26 weeks</h2>
        <div data-heatbox className="overflow-x-auto" ref={el => { if (el) el.scrollLeft = el.scrollWidth }}>
          <div className="grid w-max grid-flow-col grid-rows-7 gap-1">
            {heat.map(d => { const m = byDay.get(d) ?? 0; return <span key={d} data-heat={d} title={`${d}: ${format(m)}`} role="img" aria-label={`${d}: ${format(m)}`} className="size-3 rounded-sm" style={{ background: m ? 'var(--accent)' : 'var(--line)', opacity: m ? 0.35 + 0.65 * (m / max) : 1 }} /> })}
          </div>
        </div>
        <p className="mt-2 text-sm text-(--muted)">Darker blue means more study time. Saturday is the top row.</p>
      </section>
    </div>
  )
}
