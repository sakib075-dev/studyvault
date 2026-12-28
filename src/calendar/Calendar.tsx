import { useState } from 'react'
import { fromKey, range, filterSessions } from '../data/history'
import { perDay } from '../data/goals'
import { addDays, dayKey, format } from '../data/stats'
import { targetHistory } from '../data/store'
import SessionList, { main, newEntry, other, useSessions, type Editing } from '../history/SessionList'

const short = (m: number) => m < 60 ? `${Math.round(m)}m` : `${Math.round(m / 6) / 10}h`

export default function Calendar() {
  const data = useSessions()
  const today = dayKey(new Date())
  const [selected, setSelected] = useState(today)
  const [editing, setEditing] = useState<Editing | null>(null)
  const day = fromKey(selected)
  const [first, last] = range('month', day)
  const byDay = perDay(data.list), targetOn = targetHistory()
  const blanks = (fromKey(first).getDay() + 1) % 7
  const days = Array.from({ length: fromKey(last).getDate() }, (_, i) => dayKey(addDays(fromKey(first), i)))
  const move = (n: number) => setSelected(dayKey(new Date(day.getFullYear(), day.getMonth() + n, 1)))

  return (
    <div className="space-y-3">
      <section className="panel !p-2 sm:!p-4">
        <div className="mb-3 flex items-center justify-between gap-2">
          <button className={other} onClick={() => move(-1)} aria-label="Previous month">←</button>
          <h2 className="font-semibold">{day.toLocaleDateString('en', { month: 'long', year: 'numeric' })}</h2>
          <button className={other} onClick={() => move(1)} aria-label="Next month">→</button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {['Sat', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri'].map(n => <span key={n} className="text-xs text-(--muted)">{n}</span>)}
          {Array.from({ length: blanks }, (_, i) => <span key={i} />)}
          {days.map(k => {
            const m = byDay.get(k) ?? 0, met = targetOn(k) > 0 && m >= targetOn(k)
            return (
              <button key={k} data-day={k} onClick={() => setSelected(k)} aria-pressed={k === selected} aria-label={`${k}: ${format(m)}${met ? ', goal met' : ''}`}
                className={`flex min-h-14 min-w-0 flex-col items-center justify-center rounded-lg border text-sm ${k === selected ? 'border-(--accent) border-2' : 'border-(--line)'} ${met ? 'bg-(--accent) text-white' : m ? 'bg-(--line)' : ''}`}>
                <span className={k === today ? 'font-bold underline' : ''}>{Number(k.slice(8))}</span>
                <span className="text-xs">{m ? short(m) : ''}{met ? ' ✓' : ''}</span>
              </button>
            )
          })}
        </div>
        <p className="mt-2 text-sm text-(--muted)">Shaded: studied. Blue with ✓: daily goal met.</p>
      </section>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="flex-1 font-semibold">{selected}: {format(byDay.get(selected) ?? 0)}</h2>
        <a className={other} href={`#history/${selected}`}>Open in History</a>
        {selected <= today && <button className={main} onClick={() => setEditing(newEntry(selected))}>Add session</button>}
      </div>
      <SessionList items={filterSessions(data.list, { from: selected, to: selected, subjectId: '', topic: '', query: '' })} data={data} editing={editing} setEditing={setEditing} />
    </div>
  )
}
