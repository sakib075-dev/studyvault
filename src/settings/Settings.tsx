import { useEffect, useState } from 'react'
import { createBackup, deleteAll, parseBackup, restore, type Backup } from '../data/backup'
import { usingIndexedDb } from '../data/db'
import { csv, toCsv } from '../data/history'
import { field, main, other } from '../history/SessionList'
import CloudSync from '../cloud/CloudSync'
import Modal from '../ui/Modal'

function download(name: string, text: string, type: string) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([text], { type }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
const counts = (d: Backup['data']) => `${d.sessions.length} sessions, ${d.subjects.length} subjects, ${d.tasks.length} tasks, ${d.notes.length} notes`

export default function Settings() {
  const [message, setMessage] = useState('')
  const [preview, setPreview] = useState<Backup | null>(null)
  const [wiping, setWiping] = useState(false)
  const [sure, setSure] = useState(false)
  const [usage, setUsage] = useState('')
  useEffect(() => { navigator.storage?.estimate?.().then(e => e.usage !== undefined && setUsage(`${(e.usage / 1024).toFixed(0)} KB (includes the offline app files)`)) }, [message])
  let current: Backup | null = null
  try { current = createBackup() } catch { /* shown below */ }

  function backup() {
    try {
      const b = createBackup(), text = JSON.stringify(b, null, 2)
      download(`studyvault-backup-${b.createdAt.slice(0, 19).replaceAll(':', '-')}.json`, text, 'application/json')
      const check = parseBackup(text)
      setMessage(typeof check === 'string' ? `Downloaded, but it has a problem: ${check}` : 'Backup downloaded.')
    } catch { setMessage('Stored data could not be read, so no backup was made.') }
  }
  async function choose(input: HTMLInputElement) {
    const file = input.files?.[0]
    input.value = ''
    if (!file) return
    const result = file.size > 20e6 ? 'This file is too large.' : parseBackup(await file.text())
    if (typeof result === 'string') return setMessage(result)
    setMessage(''); setPreview(result)
  }
  function exportCsv(kind: 'sessions' | 'tasks' | 'notes') {
    if (!current) return
    const d = current.data, subject = (id: string) => d.subjects.find((s: any) => s.id === id)?.name ?? ''
    const text = kind === 'sessions' ? toCsv(d.sessions)
      : kind === 'tasks' ? csv([['Title', 'Description', 'Priority', 'Due', 'Subject', 'Completed'], ...d.tasks.map((t: any) => [t.title, t.description, t.priority, t.due, subject(t.subjectId), t.done ? 'yes' : 'no'])])
      : csv([['Title', 'Note', 'Topic', 'Subject', 'Created', 'Updated'], ...d.notes.map((n: any) => [n.title, n.body, n.topic, subject(n.subjectId), new Date(n.createdAt).toISOString(), new Date(n.updatedAt).toISOString()])])
    download(`studyvault-${kind}.csv`, '\ufeff' + text, 'text/csv;charset=utf-8')
  }

  return (
    <div className="space-y-4">
      <CloudSync />
      <section className="panel">
        <h2 className="font-semibold">Your data</h2>
        <p>{current ? counts(current.data) : 'Stored data could not be read.'}</p>
        <p className="text-sm text-(--muted)">Stored in {usingIndexedDb() ? 'IndexedDB' : 'localStorage (IndexedDB is not available here)'} on this device.{usage && ` Storage used: ${usage}.`}</p>
      </section>
      <section className="panel space-y-3">
        <h2 className="font-semibold">Backup and restore</h2>
        <button className={main} onClick={backup}>Download JSON backup</button>
        <label className="block">Restore from a backup file<input type="file" accept=".json,application/json" className={field} onChange={e => choose(e.target)} /></label>
        <p className="text-sm text-(--muted)">A running timer and the theme are not part of the backup.</p>
      </section>
      <section className="panel">
        <h2 className="mb-2 font-semibold">Export one kind of data (CSV)</h2>
        <div className="flex flex-wrap gap-2">{(['sessions', 'tasks', 'notes'] as const).map(k => <button key={k} className={other} onClick={() => exportCsv(k)}>Export {k}</button>)}</div>
      </section>
      <section className="panel">
        <h2 className="mb-2 font-semibold">Delete all data</h2>
        <button className="rounded-lg border border-[#e5484d] px-4 py-2 text-[#e5484d]" onClick={() => { setSure(false); setWiping(true) }}>Delete all data</button>
      </section>
      <p role="status" className="panel">{message || 'Other settings arrive in later phases.'}</p>
      {preview && (
        <Modal onClose={() => setPreview(null)}>
          <div className="space-y-3">
            <h2 className="text-lg font-semibold">Restore this backup?</h2>
            <p>Made {new Date(preview.createdAt).toLocaleString('en-GB')} (version {preview.version}).</p>
            <p>Backup: {counts(preview.data)}.</p>
            {current && <p>Now: {counts(current.data)}.</p>}
            <p>Restoring replaces all current data. It does not merge.</p>
            <div className="flex flex-wrap gap-2">
              <button className={other} onClick={backup}>Download current data first</button>
              <button className={main} onClick={() => { setMessage(restore(preview) ? 'Backup restored.' : 'Restore failed. Your data was not changed.'); setPreview(null) }}>Replace my data</button>
              <button className={other} onClick={() => setPreview(null)}>Cancel</button>
            </div>
          </div>
        </Modal>
      )}
      {wiping && (
        <Modal onClose={() => setWiping(false)}>
          <div className="space-y-3">
            <h2 className="text-lg font-semibold">Delete all data?</h2>
            <p>This removes sessions, subjects, goals, tasks, notes and the timer from this device only, not from the cloud. Download a backup first; without one this cannot be undone.</p>
            <button className={other} onClick={backup}>Download backup</button>
            <label className="flex gap-2"><input type="checkbox" checked={sure} onChange={e => setSure(e.target.checked)} />I understand</label>
            <div className="flex gap-2">
              <button className={`${main} disabled:opacity-50`} disabled={!sure} onClick={() => { setMessage(deleteAll() ? 'All data deleted.' : 'Could not delete.'); setWiping(false) }}>Delete everything</button>
              <button className={other} onClick={() => setWiping(false)}>Cancel</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
