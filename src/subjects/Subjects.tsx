import { useEffect, useState } from 'react'
import { BookOpen, Calculator, Code, FlaskConical, Globe, Languages, Monitor, Shapes } from 'lucide-react'
import { loadSessions } from '../data/store'
import { format, getStats } from '../data/stats'
import { colors, linkStored, loadSubjects, percent, resolve, saveSubjects, summarize, validate, type Subject } from '../data/subjects'
import Modal from '../ui/Modal'
import Chart from '../dashboard/Chart'

const icons = { book: BookOpen, calculator: Calculator, languages: Languages, code: Code, monitor: Monitor, science: FlaskConical, globe: Globe, shapes: Shapes }
const field = 'mt-1 w-full rounded-lg border border-(--line) bg-(--bg) px-3 py-2'
const main = 'rounded-lg bg-(--accent) px-4 py-2 text-white'
const other = 'rounded-lg border border-(--line) px-4 py-2'
const periods = [['daily', 'Today'], ['weekly', 'This week'], ['monthly', 'This month']] as const

function Icon({ s }: { s: Subject }) {
  const I = icons[s.icon as keyof typeof icons] ?? BookOpen
  return <span className="shrink-0 rounded-lg p-2 text-white" style={{ background: s.color }}><I size={20} /></span>
}
export function Progress({ label, actual, target, color }: { label: string; actual: number; target: number; color: string }) {
  const p = percent(actual, target)
  return (
    <div className="mt-2 text-sm">
      <div className="flex flex-wrap justify-between gap-x-2"><span>{label}</span><span className="text-(--muted)">{format(actual)}{p === null ? ', no target' : ` of ${format(target)} (${p}%)`}</span></div>
      <div className="h-2 overflow-hidden rounded bg-(--line)"><div className="h-full" style={{ width: `${Math.min(p ?? 0, 100)}%`, background: color }} /></div>
    </div>
  )
}
export default function Subjects() {
  const [subjects, setSubjects] = useState(loadSubjects)
  const [sessions, setSessions] = useState(loadSessions)
  const [hash, setHash] = useState(location.hash)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [draft, setDraft] = useState<Subject | null>(null)
  const [removing, setRemoving] = useState<Subject | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const route = () => setHash(location.hash)
    const sync = () => { setSubjects(loadSubjects()); setSessions(loadSessions()) }
    addEventListener('hashchange', route); addEventListener('storage', sync)
    return () => { removeEventListener('hashchange', route); removeEventListener('storage', sync) }
  }, [])

  if (!subjects) return <p className="panel" role="alert">Saved subjects could not be read. They have not been changed or replaced.</p>

  // next is null to delete. Older sessions are linked first, so history survives a rename or delete.
  function change(id: string, next: Subject | null) {
    const list = loadSubjects()
    if (!list) return setError('Saved subjects could not be read.')
    const before = list.find(s => s.id === id)
    if (next) { const problem = validate(next, list); if (problem) return setError(problem) }
    if (before && !linkStored(before.name, id)) return setError('Could not protect old sessions, so nothing changed.')
    const after = !next ? list.filter(s => s.id !== id) : before ? list.map(s => s.id === id ? next : s) : [...list, next]
    if (!saveSubjects(after)) return setError('This browser blocked saving.')
    setSubjects(after); setSessions(loadSessions()); setDraft(null); setRemoving(null); setError('')
    if (!next) location.hash = 'subjects'
  }
  const open = (s?: Subject) => {
    setError('')
    setDraft(s ?? { id: `s${Date.now()}`, name: '', description: '', color: colors[0], icon: 'book', active: true, targets: { daily: 0, weekly: 0, monthly: 0 } })
  }

  const { rows, most, least, unassigned } = summarize(sessions, subjects)
  const id = hash.split('/')[1]
  const detail = rows.find(r => r.subject.id === id)
  const shown = rows.filter(({ subject: s }) => (s.name + s.description).toLowerCase().includes(query.toLowerCase()) && (filter === 'all' || s.active === (filter === 'active')))
  const bars = [...rows.map(r => ({ name: r.subject.name, color: r.subject.color, total: r.stats.total })), ...(unassigned ? [{ name: 'Unassigned', color: '#8b8d98', total: unassigned }] : [])]
  const max = Math.max(...bars.map(b => b.total), 0)
  const tied = (total: number) => rows.filter(r => r.stats.total === total).map(r => r.subject.name).join(', ')

  return (
    <div className="space-y-4">
      {id ? (!detail ? <p className="panel">Subject not found. <a className="text-(--accent)" href="#subjects">All subjects</a></p> : (() => {
        const { subject: s, stats } = detail
        const actual = { daily: stats.today, weekly: stats.weekTotal, monthly: stats.monthTotal }
        const week = getStats(resolve(sessions, subjects).filter(x => x.subjectId === s.id), 0).week
        return (<>
          <a className="text-(--accent)" href="#subjects">← All subjects</a>
          <section className="panel" style={{ borderTop: `4px solid ${s.color}` }}>
            <div className="flex items-center gap-3"><Icon s={s} /><h2 className="min-w-0 break-words text-2xl font-bold">{s.name}</h2></div>
            <p className="mt-2 break-words text-(--muted)">{s.description}{!s.active && ' (Inactive)'}</p>
            <div className="mt-3 flex gap-2"><button className={main} onClick={() => open(s)}>Edit subject and targets</button><button className={other} onClick={() => setRemoving(s)}>Delete</button></div>
          </section>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            {[['All time', format(stats.total)], ['Today', format(stats.today)], ['This week', format(stats.weekTotal)], ['This month', format(stats.monthTotal)], ['Completed sessions', stats.completed]].map(([l, v]) => (
              <div key={l} className="panel"><p className="text-sm text-(--muted)">{l}</p><p className="text-xl font-semibold">{v}</p></div>
            ))}
          </div>
          <section className="panel">{periods.map(([k, l]) => <Progress key={k} label={l} actual={actual[k]} target={s.targets[k]} color={s.color} />)}</section>
          <Chart title="This week" data={week} x="name" />
        </>)
      })()) : (<>
        <div className="flex flex-wrap gap-2">
          <input aria-label="Search subjects" placeholder="Search subjects" value={query} onChange={e => setQuery(e.target.value)} className="min-w-0 flex-1 rounded-lg border border-(--line) bg-(--panel) px-3 py-2" />
          <select aria-label="Filter subjects" value={filter} onChange={e => setFilter(e.target.value)} className="rounded-lg border border-(--line) bg-(--panel) px-3 py-2"><option value="all">All</option><option value="active">Active</option><option value="inactive">Inactive</option></select>
          <button className={main} onClick={() => open()}>Add subject</button>
        </div>
        {shown.length === 0 && <p className="panel text-(--muted)">{subjects.length ? 'No subject matches your search.' : 'No subjects yet. Add your first one.'}</p>}
        <div className="grid gap-3 lg:grid-cols-2">
          {shown.map(({ subject: s, stats }) => (
            <a key={s.id} href={`#subjects/${s.id}`} className="panel block min-w-0">
              <div className="flex items-center gap-3"><Icon s={s} /><h2 className="min-w-0 flex-1 break-words font-semibold">{s.name}</h2>{!s.active && <span className="text-sm text-(--muted)">Inactive</span>}</div>
              <p className="mt-2 text-2xl font-semibold">{format(stats.total)}</p>
              <Progress label="Today" actual={stats.today} target={s.targets.daily} color={s.color} />
              <Progress label="This week" actual={stats.weekTotal} target={s.targets.weekly} color={s.color} />
            </a>
          ))}
        </div>
        <section className="panel">
          <h2 className="font-semibold">Total time by subject</h2>
          {max === 0 ? <p className="text-(--muted)">No study time recorded yet.</p> : bars.map(b => (
            <div key={b.name} className="mt-3">
              <div className="flex justify-between gap-2"><span className="truncate">{b.name}</span><span className="shrink-0 text-(--muted)">{format(b.total)}</span></div>
              <div className="h-3 rounded" style={{ width: `${(b.total / max) * 100}%`, background: b.color }} />
            </div>
          ))}
          {most && least && <p className="mt-4 text-(--muted)">Most studied: {tied(most.stats.total)}. Least studied: {tied(least.stats.total)}.</p>}
        </section>
      </>)}

      {draft && (
        <Modal onClose={() => setDraft(null)}>
          <div className="space-y-3">
            <h2 className="text-lg font-semibold">{subjects.some(s => s.id === draft.id) ? 'Edit subject' : 'Add subject'}</h2>
            <label className="block">Name<input className={field} maxLength={60} value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} /></label>
            <label className="block">Description<textarea className={field} maxLength={300} value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} /></label>
            <div className="flex flex-wrap gap-2">{colors.map(c => <button key={c} aria-label={`Color ${c}`} aria-pressed={draft.color === c} onClick={() => setDraft({ ...draft, color: c })} className={`size-8 rounded-full ${draft.color === c ? 'ring-2 ring-(--text)' : ''}`} style={{ background: c }} />)}</div>
            <div className="flex flex-wrap gap-2">{Object.entries(icons).map(([k, I]) => <button key={k} aria-label={`Icon ${k}`} aria-pressed={draft.icon === k} onClick={() => setDraft({ ...draft, icon: k })} className={`rounded-lg border p-2 ${draft.icon === k ? 'border-(--accent) bg-(--line)' : 'border-(--line)'}`}><I size={20} /></button>)}</div>
            {periods.map(([k]) => <label key={k} className="block capitalize">{k} target (minutes, 0 = none)<input type="number" min={0} className={field} value={draft.targets[k]} onChange={e => setDraft({ ...draft, targets: { ...draft.targets, [k]: Number(e.target.value) } })} /></label>)}
            <label className="flex items-center gap-2"><input type="checkbox" checked={draft.active} onChange={e => setDraft({ ...draft, active: e.target.checked })} />Active (can be chosen in the timer)</label>
            <p role="alert" className="text-[#e5484d]">{error}</p>
            <div className="flex gap-2"><button className={main} onClick={() => change(draft.id, { ...draft, name: draft.name.trim() })}>Save subject</button><button className={other} onClick={() => setDraft(null)}>Cancel</button></div>
          </div>
        </Modal>
      )}
      {removing && (
        <Modal onClose={() => setRemoving(null)}>
          <h2 className="text-lg font-semibold">Delete {removing.name}?</h2>
          <p className="my-3">Its study sessions are kept and will count as Unassigned. The subject and its targets cannot be recovered.</p>
          <p role="alert">{error}</p>
          <div className="flex gap-2"><button className={main} onClick={() => change(removing.id, null)}>Delete subject</button><button className={other} onClick={() => setRemoving(null)}>Cancel</button></div>
        </Modal>
      )}
    </div>
  )
}
