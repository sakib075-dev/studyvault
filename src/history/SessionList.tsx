import { useEffect, useState } from 'react'
import { loadSessions, addSession, changeSession, type Session } from '../data/store'
import { loadSubjects, resolve } from '../data/subjects'
import { build, timeOf, toForm, type Form } from '../data/history'
import { dayKey, format } from '../data/stats'
import Modal from '../ui/Modal'

export const field = 'mt-1 w-full min-w-0 rounded-lg border border-(--line) bg-(--bg) px-3 py-2'
export const main = 'rounded-lg bg-(--accent) px-4 py-2 text-white'
export const other = 'rounded-lg border border-(--line) px-4 py-2'

// Stored sessions with current subject names, refreshed after changes here or in another tab.
export function useSessions() {
  const [raw, setRaw] = useState(loadSessions)
  const subjects = loadSubjects() ?? []
  const reload = () => setRaw(loadSessions())
  useEffect(() => { addEventListener('storage', reload); return () => removeEventListener('storage', reload) }, [])
  return { raw, subjects, list: resolve(raw, subjects), reload }
}
type Data = ReturnType<typeof useSessions>
export type Editing = { id: string; old: Session | null; form: Form }
export const newEntry = (day = dayKey(new Date())): Editing => ({ id: `m${Date.now()}-${Math.random().toString(36).slice(2)}`, old: null, form: toForm(null, day) })

export default function SessionList({ items, data, editing, setEditing }: { items: Session[]; data: Data; editing: Editing | null; setEditing: (e: Editing | null) => void }) {
  const [removing, setRemoving] = useState<Session | null>(null)
  const [error, setError] = useState('')
  const close = () => { setEditing(null); setRemoving(null); setError('') }
  const done = (ok: boolean) => { if (!ok) return setError('Could not save. Nothing was changed.'); data.reload(); close() }
  function save() {
    const { id, old, form } = editing!
    const next = build(form, old && data.raw.find(s => s.id === id) || null, id, data.subjects, data.list)
    if (typeof next === 'string') return setError(next)
    done(old ? changeSession(id, next) : addSession(next))
  }
  const edit = (s: Session) => { const old = data.raw.find(r => r.id === s.id)!; setEditing({ id: s.id, old, form: toForm({ ...old, subjectId: s.subjectId }, '') }) }
  const input = (key: keyof Form, label: string, type = 'text') => (
    <label className="block">{label}<input type={type} className={field} step={type === 'number' ? 'any' : undefined} maxLength={100} value={editing!.form[key]} onChange={e => setEditing({ ...editing!, form: { ...editing!.form, [key]: e.target.value } })} /></label>
  )

  return (<>
    {items.length === 0 && <p className="panel text-(--muted)">No study sessions found here.</p>}
    {items.map((s, i) => (
      <div key={s.id}>
        {items[i - 1]?.date !== s.date && <h2 className="mb-2 mt-1 font-semibold">{s.date} · {format(items.filter(x => x.date === s.date).reduce((t, x) => t + x.minutes, 0))}</h2>}
        <article className="panel flex flex-wrap items-center gap-3">
          <div className="min-w-0 flex-1 basis-40 break-words">
            <p className="font-semibold">{s.title}</p>
            <p className="text-sm text-(--muted)">{s.subject}{s.topic ? ` · ${s.topic}` : ''} · {s.startTime ? `${timeOf(s.startTime)}–${timeOf(s.endTime)}` : 'no time recorded'} · {s.mode ?? 'earlier entry'}{!s.completed && ' · incomplete'}</p>
            {s.notes && <p className="text-sm">{s.notes}</p>}
          </div>
          <span className="font-semibold">{format(s.minutes)}</span>
          <button className={other} aria-label={`Edit ${s.title}`} onClick={() => edit(s)}>Edit</button>
          <button className={other} aria-label={`Delete ${s.title}`} onClick={() => setRemoving(s)}>Delete</button>
        </article>
      </div>
    ))}
    {editing && (
      <Modal onClose={close}>
        <div className="space-y-3">
          <h2 className="text-lg font-semibold">{editing.old ? 'Edit session' : 'Add session'}</h2>
          <label className="block">Subject<select className={field} value={editing.form.subjectId} onChange={e => setEditing({ ...editing, form: { ...editing.form, subjectId: e.target.value } })}>
            <option value="">{editing.old ? 'Keep as it is' : 'Choose a subject'}</option>
            {data.subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select></label>
          {input('date', 'Date', 'date')}{input('start', 'Start time', 'time')}{input('minutes', 'Duration (minutes)', 'number')}
          {input('topic', 'Topic or chapter')}{input('title', 'Session title')}{input('notes', 'Notes')}
          <p role="alert" className="text-[#e5484d]">{error}</p>
          <div className="flex gap-2"><button className={main} onClick={save}>Save session</button><button className={other} onClick={close}>Cancel</button></div>
        </div>
      </Modal>
    )}
    {removing && (
      <Modal onClose={close}>
        <h2 className="text-lg font-semibold">Delete this session?</h2>
        <p className="my-3">{removing.title}, {removing.date}, {format(removing.minutes)}. This cannot be undone.</p>
        <p role="alert">{error}</p>
        <div className="flex gap-2"><button className={main} onClick={() => done(changeSession(removing.id, null))}>Delete session</button><button className={other} onClick={close}>Cancel</button></div>
      </Modal>
    )}
  </>)
}
