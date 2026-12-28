import { useState } from 'react'
import { filterTasks, newId, status, subjectName, type Task } from '../data/items'
import { dayKey } from '../data/stats'
import { field, main, other } from '../history/SessionList'
import Modal from '../ui/Modal'
import { useItems } from '../ui/useItems'

export default function Tasks() {
  const { items, subjects, save, error } = useItems<Task>('sv-tasks')
  const [f, setF] = useState({ show: '', priority: '', subjectId: '', query: '' })
  const [draft, setDraft] = useState<Task | null>(null)
  const [removing, setRemoving] = useState<Task | null>(null)
  const [problem, setProblem] = useState('')
  const today = dayKey(new Date()), known = new Set(subjects.map(s => s.id))
  const shown = filterTasks(items, f, today, known)
  const scope = filterTasks(items, { show: '', priority: '', query: '', subjectId: f.subjectId }, today, known)
  const done = scope.filter(t => t.done).length
  const open = (t?: Task) => { setProblem(''); setDraft(t ?? { id: newId('t'), title: '', description: '', priority: 'medium', due: '', subjectId: f.subjectId === 'none' ? '' : f.subjectId, done: false, createdAt: Date.now() }) }
  const submit = () => {
    if (!draft!.title.trim()) return setProblem('Write a task title.')
    if (save(draft!.id, { ...draft!, title: draft!.title.trim() })) setDraft(null); else setProblem('Could not save.')
  }
  const select = (label: string, value: string, set: (v: string) => void, options: string[][]) => (
    <select aria-label={label} className={field} value={value} onChange={e => set(e.target.value)}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>
  )
  const subjectOptions = subjects.map(s => [s.id, s.name])

  return (
    <div className="space-y-3">
      <section className="panel">
        <p>{done} of {scope.length} tasks completed</p>
        <progress className="h-2 w-full accent-(--accent)" value={done} max={scope.length || 1} aria-label="Task completion" />
        <button className={`mt-2 ${main}`} onClick={() => open()}>Add task</button>
      </section>
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <input aria-label="Search tasks" placeholder="Search tasks" className={field} value={f.query} onChange={e => setF({ ...f, query: e.target.value })} />
        {select('Status', f.show, v => setF({ ...f, show: v }), [['', 'All statuses'], ['today', 'Due today'], ['pending', 'Pending'], ['completed', 'Completed'], ['overdue', 'Overdue']])}
        {select('Priority filter', f.priority, v => setF({ ...f, priority: v }), [['', 'All priorities'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']])}
        {select('Subject filter', f.subjectId, v => setF({ ...f, subjectId: v }), [['', 'All subjects'], ...subjectOptions, ['none', 'No or deleted subject']])}
      </div>
      {error && <p role="alert" className="panel">{error}</p>}
      {shown.length === 0 && <p className="panel text-(--muted)">{items.length ? 'No task matches these filters.' : 'No tasks yet.'}</p>}
      {shown.map(t => (
        <article key={t.id} className="panel flex flex-wrap items-center gap-3">
          <input type="checkbox" className="size-5" checked={t.done} aria-label={`Complete ${t.title}`} onChange={e => save(t.id, { ...t, done: e.target.checked })} />
          <div className="min-w-0 flex-1 basis-40 break-words">
            <p className={`font-semibold ${t.done ? 'line-through' : ''}`}>{t.title}</p>
            {t.description && <p className="whitespace-pre-wrap text-sm">{t.description}</p>}
            <p className="text-sm text-(--muted)">{subjectName(subjects, t.subjectId)} · {t.priority} priority · {t.due || 'no due date'} · <span className={status(t, today) === 'overdue' ? 'text-[#e5484d]' : ''}>{status(t, today)}</span></p>
          </div>
          <button className={other} aria-label={`Edit ${t.title}`} onClick={() => open(t)}>Edit</button>
          <button className={other} aria-label={`Delete ${t.title}`} onClick={() => setRemoving(t)}>Delete</button>
        </article>
      ))}
      {draft && (
        <Modal onClose={() => setDraft(null)}>
          <div className="space-y-3">
            <h2 className="text-lg font-semibold">{items.some(t => t.id === draft.id) ? 'Edit task' : 'Add task'}</h2>
            <label className="block">Title<input className={field} maxLength={120} value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} /></label>
            <label className="block">Description<textarea className={field} maxLength={2000} value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} /></label>
            <label className="block">Priority{select('Priority', draft.priority, v => setDraft({ ...draft, priority: v as Task['priority'] }), [['low', 'Low'], ['medium', 'Medium'], ['high', 'High']])}</label>
            <label className="block">Due date<input type="date" className={field} value={draft.due} onChange={e => setDraft({ ...draft, due: e.target.value })} /></label>
            <label className="block">Subject{select('Subject', draft.subjectId, v => setDraft({ ...draft, subjectId: v }), [['', 'No subject'], ...subjectOptions])}</label>
            <p role="alert">{problem}</p>
            <div className="flex gap-2"><button className={main} onClick={submit}>Save task</button><button className={other} onClick={() => setDraft(null)}>Cancel</button></div>
          </div>
        </Modal>
      )}
      {removing && (
        <Modal onClose={() => setRemoving(null)}>
          <h2 className="mb-3 text-lg font-semibold">Delete “{removing.title}”?</h2>
          <div className="flex gap-2"><button className={main} onClick={() => { save(removing.id, null); setRemoving(null) }}>Delete task</button><button className={other} onClick={() => setRemoving(null)}>Cancel</button></div>
        </Modal>
      )}
    </div>
  )
}
