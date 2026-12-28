import { useState } from 'react'
import { filterSessions, fromKey, range, shift, toCsv, totalMinutes, type Period } from '../data/history'
import { dayKey, format } from '../data/stats'
import SessionList, { field, main, newEntry, other, useSessions, type Editing } from './SessionList'

export default function History() {
  const data = useSessions()
  const linked = location.hash.split('/')[1]
  const valid = /^\d{4}-\d{2}-\d{2}$/.test(linked ?? '')
  const [kind, setKind] = useState<Period | 'custom'>(valid ? 'day' : 'month')
  const [anchor, setAnchor] = useState(() => valid ? fromKey(linked) : new Date())
  const [custom, setCustom] = useState({ from: dayKey(new Date()), to: dayKey(new Date()) })
  const [f, setF] = useState({ subjectId: '', topic: '', query: '' })
  const [editing, setEditing] = useState<Editing | null>(null)
  const [from, to] = kind === 'custom' ? [custom.from, custom.to] : range(kind, anchor)
  const items = filterSessions(data.list, { from, to, ...f })

  function exportCsv() {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob(['\ufeff' + toCsv(items)], { type: 'text/csv;charset=utf-8' }))
    a.download = `studyvault-${from}-to-${to}.csv`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {(['day', 'week', 'month', 'year', 'custom'] as const).map(k => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)} className={`capitalize ${kind === k ? main : other}`}>{k}</button>)}
      </div>
      {kind === 'custom' ? (
        <div className="grid grid-cols-2 gap-2">
          <label>From<input type="date" className={field} value={custom.from} onChange={e => setCustom({ ...custom, from: e.target.value })} /></label>
          <label>To<input type="date" className={field} value={custom.to} onChange={e => setCustom({ ...custom, to: e.target.value })} /></label>
        </div>
      ) : (
        <div className="flex items-center justify-between gap-2">
          <button className={other} onClick={() => setAnchor(shift(kind, anchor, -1))} aria-label="Previous period">←</button>
          <span className="text-center">{from === to ? from : `${from} to ${to}`}</span>
          <button className={other} onClick={() => setAnchor(shift(kind, anchor, 1))} aria-label="Next period">→</button>
        </div>
      )}
      <div className="grid gap-2 md:grid-cols-3">
        <select aria-label="Filter by subject" className={field} value={f.subjectId} onChange={e => setF({ ...f, subjectId: e.target.value })}>
          <option value="">All subjects</option>{data.subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}<option value="none">Unassigned</option>
        </select>
        <input aria-label="Filter by topic" placeholder="Filter by topic" className={field} value={f.topic} onChange={e => setF({ ...f, topic: e.target.value })} />
        <input aria-label="Search sessions" placeholder="Search sessions" className={field} value={f.query} onChange={e => setF({ ...f, query: e.target.value })} />
      </div>
      <section className="panel flex flex-wrap items-center gap-2">
        <p className="flex-1">Total <strong className="text-2xl">{format(totalMinutes(items))}</strong> in {items.length} {items.length === 1 ? 'session' : 'sessions'}</p>
        <button className={main} onClick={() => setEditing(newEntry())}>Add session</button>
        <button className={`${other} disabled:opacity-50`} disabled={!items.length} onClick={exportCsv}>Export CSV</button>
      </section>
      <SessionList items={items} data={data} editing={editing} setEditing={setEditing} />
    </div>
  )
}
