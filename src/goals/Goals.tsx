import { useState } from 'react'
import { loadGoals, perDay, saveGoals, streaks } from '../data/goals'
import { filterSessions, range, totalMinutes } from '../data/history'
import { dayKey } from '../data/stats'
import { loadTarget, saveTarget, targetHistory } from '../data/store'
import { percent, summarize } from '../data/subjects'
import { Progress } from '../subjects/Subjects'
import { field, main, useSessions } from '../history/SessionList'

export default function Goals() {
  const data = useSessions()
  const [draft, setDraft] = useState(() => ({ daily: loadTarget(), ...loadGoals() }))
  const [saved, setSaved] = useState(draft)
  const [message, setMessage] = useState('')
  const now = new Date(), targetOn = targetHistory(), byDay = perDay(data.list)
  const actual = (k: 'day' | 'week' | 'month') => { const [from, to] = range(k, now); return totalMinutes(filterSessions(data.list, { from, to, subjectId: '', topic: '', query: '' })) }
  const rows = [['daily', 'Today', actual('day')], ['weekly', 'This week', actual('week')], ['monthly', 'This month', actual('month')]] as const
  const { current, longest } = streaks(byDay, targetOn, now)
  const met = Array.from({ length: now.getDate() }, (_, i) => dayKey(new Date(now.getFullYear(), now.getMonth(), i + 1))).filter(k => targetOn(k) > 0 && (byDay.get(k) ?? 0) >= targetOn(k)).length

  function save() {
    const limits = { daily: 1440, weekly: 10080, monthly: 44640 }
    if ((['daily', 'weekly', 'monthly'] as const).some(k => !Number.isInteger(draft[k]) || draft[k] < 0 || draft[k] > limits[k])) return setMessage('Use whole minutes: daily up to 1440, weekly 10080, monthly 44640.')
    if (!draft.daily && saved.daily) return setMessage('The daily goal cannot be removed here; set a new number.')
    const ok = (draft.daily === saved.daily || saveTarget(draft.daily)) && saveGoals({ weekly: draft.weekly, monthly: draft.monthly })
    if (ok) setSaved(draft)
    setMessage(ok ? 'Goals saved.' : 'Could not save goals.')
  }
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        {[['Current streak', current], ['Longest streak', longest], ['Goal days this month', `${met}/${now.getDate()} (${percent(met, now.getDate())}%)`]].map(([l, v]) => (
          <section key={l} className="panel !p-3"><h2 className="text-sm text-(--muted)">{l}</h2><p className="text-xl font-semibold">{v}</p></section>
        ))}
      </div>
      <section className="panel">
        <h2 className="font-semibold">Target and actual</h2>
        {rows.map(([k, label, a]) => <Progress key={k} label={label} actual={a} target={saved[k]} color="var(--accent)" />)}
        <div className="mt-4 grid gap-2 md:grid-cols-3">
          {rows.map(([k]) => <label key={k} className="capitalize">{k} goal (minutes)<input type="number" min={0} className={field} value={draft[k]} onChange={e => setDraft({ ...draft, [k]: Number(e.target.value) })} /></label>)}
        </div>
        <button className={`mt-3 ${main}`} onClick={save}>Save goals</button>
        <p role="status" className="mt-2 text-(--muted)">{message}</p>
      </section>
      <section className="panel">
        <h2 className="font-semibold">Subject goals</h2>
        {data.subjects.length === 0 && <p className="text-(--muted)">No subjects yet.</p>}
        {summarize(data.raw, data.subjects).rows.filter(r => r.subject.active).map(({ subject: s, stats }) => (
          <div key={s.id} className="mt-4 border-t border-(--line) pt-3">
            <a href={`#subjects/${s.id}`} className="font-semibold text-(--accent)">{s.name}: edit targets</a>
            <Progress label="Today" actual={stats.today} target={s.targets.daily} color={s.color} />
            <Progress label="This week" actual={stats.weekTotal} target={s.targets.weekly} color={s.color} />
            <Progress label="This month" actual={stats.monthTotal} target={s.targets.monthly} color={s.color} />
          </div>
        ))}
      </section>
    </div>
  )
}
