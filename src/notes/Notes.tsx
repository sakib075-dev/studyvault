import { useState } from 'react'
import { filterNotes, newId, subjectName, type Note } from '../data/items'
import { field, main, other } from '../history/SessionList'
import Modal from '../ui/Modal'
import { useItems } from '../ui/useItems'

const when = (ms: number) => new Date(ms).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })

export default function Notes() {
  const { items, subjects, save, error } = useItems<Note>('sv-notes')
  const [f, setF] = useState({ query: '', subjectId: '', topic: '' })
  const [draft, setDraft] = useState<Note | null>(null)
  const [removing, setRemoving] = useState<Note | null>(null)
  const [saved, setSaved] = useState('')
  const shown = filterNotes(items, f.query, f.subjectId, f.topic, new Set(subjects.map(s => s.id)))
  const open = (n?: Note) => { setSaved(''); setDraft(n ?? { id: newId('n'), title: '', body: '', topic: '', subjectId: '', pinned: false, createdAt: Date.now(), updatedAt: Date.now() }) }
  // Auto-save: every change is stored at once. A note that was never filled in is not stored.
  function edit(change: Partial<Note>) {
    const next = { ...draft!, ...change, updatedAt: Date.now() }
    setDraft(next)
    if (items.some(n => n.id === next.id) || next.title.trim() || next.body.trim()) setSaved(save(next.id, next) ? 'Saved automatically' : 'Not saved. Copy your text before closing.')
  }
  const options = <>{subjects.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</>

  return (
    <div className="space-y-3">
      <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-4">
        <input aria-label="Search notes" placeholder="Search notes" className={field} value={f.query} onChange={e => setF({ ...f, query: e.target.value })} />
        <select aria-label="Subject filter" className={field} value={f.subjectId} onChange={e => setF({ ...f, subjectId: e.target.value })}><option value="">All subjects</option>{options}<option value="none">No or deleted subject</option></select>
        <input aria-label="Topic filter" placeholder="Filter by topic" className={field} value={f.topic} onChange={e => setF({ ...f, topic: e.target.value })} />
        <button className={main} onClick={() => open()}>New note</button>
      </div>
      {error && <p role="alert" className="panel">{error}</p>}
      {shown.length === 0 && <p className="panel text-(--muted)">{items.length ? 'No note matches your search.' : 'No notes yet.'}</p>}
      <div className="grid gap-3 lg:grid-cols-2">
        {shown.map(n => (
          <article key={n.id} className="panel min-w-0 break-words">
            <h2 className="font-semibold">{n.title || 'Untitled'}{n.pinned && <span className="ml-2 text-sm text-(--accent)">Pinned</span>}</h2>
            <p className="line-clamp-4 whitespace-pre-wrap">{n.body}</p>
            <p className="my-2 text-sm text-(--muted)">{subjectName(subjects, n.subjectId)}{n.topic && ` · ${n.topic}`}<br />Created {when(n.createdAt)} · Updated {when(n.updatedAt)}</p>
            <div className="flex flex-wrap gap-2">
              <button className={other} aria-label={`Open ${n.title}`} onClick={() => open(n)}>Open</button>
              <button className={other} aria-label={`${n.pinned ? 'Unpin' : 'Pin'} ${n.title}`} onClick={() => save(n.id, { ...n, pinned: !n.pinned })}>{n.pinned ? 'Unpin' : 'Pin'}</button>
              <button className={other} aria-label={`Delete ${n.title}`} onClick={() => setRemoving(n)}>Delete</button>
            </div>
          </article>
        ))}
      </div>
      {draft && (
        <Modal onClose={() => setDraft(null)}>
          <div className="space-y-3">
            <label className="block">Title<input className={field} maxLength={150} value={draft.title} onChange={e => edit({ title: e.target.value })} /></label>
            <label className="block">Note<textarea className={field} rows={10} maxLength={50000} value={draft.body} onChange={e => edit({ body: e.target.value })} /></label>
            <label className="block">Subject<select className={field} value={draft.subjectId} onChange={e => edit({ subjectId: e.target.value })}><option value="">No subject</option>{options}</select></label>
            <label className="block">Topic or chapter<input className={field} maxLength={100} value={draft.topic} onChange={e => edit({ topic: e.target.value })} /></label>
            <p role="status" className="text-sm text-(--muted)">{saved}</p>
            <button className={main} onClick={() => setDraft(null)}>Close</button>
          </div>
        </Modal>
      )}
      {removing && (
        <Modal onClose={() => setRemoving(null)}>
          <h2 className="mb-3 text-lg font-semibold">Delete “{removing.title || 'Untitled'}”?</h2>
          <div className="flex gap-2"><button className={main} onClick={() => { save(removing.id, null); setRemoving(null) }}>Delete note</button><button className={other} onClick={() => setRemoving(null)}>Cancel</button></div>
        </Modal>
      )}
    </div>
  )
}
