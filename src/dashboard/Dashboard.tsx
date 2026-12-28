import { lazy, Suspense, useEffect, useState } from 'react'
import { loadSessions, loadTarget, saveTarget, targetHistory } from '../data/store'
import { format, getStats } from '../data/stats'
import { loadSubjects, resolve } from '../data/subjects'
const Chart = lazy(() => import('./Chart'))

export default function Dashboard() {
  const [sessions, setSessions] = useState(loadSessions)
  useEffect(() => {
    const sync = () => setSessions(loadSessions())
    addEventListener('storage', sync)
    return () => removeEventListener('storage', sync)
  }, [])
  const [target, setTarget] = useState(loadTarget)
  const [draft, setDraft] = useState(target ? String(target) : '')
  const [message, setMessage] = useState('')
  const s = getStats(resolve(sessions, loadSubjects() ?? []), target, new Date(), targetHistory())

  const save = () => {
    const n = Number(draft)
    if (!Number.isInteger(n) || n < 1 || n > 1440) return setMessage('Enter whole minutes from 1 to 1440.')
    setTarget(n)
    setMessage(saveTarget(n) ? 'Target saved.' : 'This browser blocked saving.')
  }
  const cards = [
    ['This week', format(s.weekTotal)], ['This month', format(s.monthTotal)], ['All time', format(s.total)],
    ['Completed sessions', s.completed], ['Current streak', target ? `${s.streak} ${s.streak === 1 ? 'day' : 'days'}` : 'Set a target'],
    ['Last 7 days vs previous 7', `${s.last7 >= s.prev7 ? '+' : '−'}${format(Math.abs(s.last7 - s.prev7))}`],
  ]

  return (
    <div className="space-y-4">
      <section className="panel">
        <h2 className="text-(--muted)">Today’s study time</h2>
        <p className="text-5xl font-bold tabular-nums">{format(s.today)}</p>
        <div role="progressbar" aria-label="Daily goal" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(s.goal ?? 0, 100)} className="mt-4 h-3 overflow-hidden rounded-full bg-(--line)">
          <div className="h-full bg-(--accent) transition-all" style={{ width: `${Math.min(s.goal ?? 0, 100)}%` }} />
        </div>
        <p className="mt-2 text-(--muted)">{s.goal === null ? 'No daily target set.' : `${s.goal}% of ${format(target)}`}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <label htmlFor="target">Daily target (minutes)</label>
          <input id="target" type="number" min={1} max={1440} value={draft} onChange={e => setDraft(e.target.value)} className="w-24 rounded-lg border border-(--line) bg-(--bg) px-3 py-1.5" />
          <button onClick={save} className="rounded-lg bg-(--accent) px-4 py-1.5 text-white">Save target</button>
          <span role="status" className="text-sm text-(--muted)">{message}</span>
        </div>
      </section>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        {cards.map(([label, value]) => (
          <section key={label} className="panel">
            <h2 className="text-sm text-(--muted)">{label}</h2>
            <p className="text-2xl font-semibold tabular-nums">{value}</p>
          </section>
        ))}
      </div>
      <Suspense fallback={<p role="status">Loading charts…</p>}>
      <Chart title="This week" data={s.week} x="name" />
      <Chart title="This month" data={s.month} x="day" />
      </Suspense>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="panel">
          <h2 className="mb-3 font-semibold">Time by subject</h2>
          {s.subjects.length === 0 && <p className="text-(--muted)">No subjects studied yet.</p>}
          {s.subjects.map(([name, m]) => (
            <div key={name} className="mb-3">
              <div className="flex justify-between gap-2"><span className="truncate">{name}</span><span className="shrink-0 text-(--muted)">{format(m)}</span></div>
              <div className="h-2 rounded bg-(--accent)" style={{ width: `${(m / s.total) * 100}%` }} />
            </div>
          ))}
        </section>
        <section className="panel">
          <h2 className="mb-3 font-semibold">Recent sessions</h2>
          {s.recent.length === 0 && <p className="text-(--muted)">No sessions yet. Start one on the Timer page.</p>}
          {s.recent.map(r => (
            <div key={r.id} className="flex justify-between gap-2 border-b border-(--line) py-2">
              <span className="min-w-0 truncate">{r.title} · {r.subject}</span><span className="shrink-0 text-(--muted)">{format(r.minutes)}</span>
            </div>
          ))}
        </section>
      </div>
    </div>
  )
}
