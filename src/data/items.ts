import { read, write } from './db'
import { norm, UNASSIGNED } from './subjects'

export type Task = { id: string; title: string; description: string; priority: 'low' | 'medium' | 'high'; due: string; subjectId: string; done: boolean; createdAt: number }
export type Note = { id: string; title: string; body: string; topic: string; subjectId: string; pinned: boolean; createdAt: number; updatedAt: number }
export const newId = (p: string) => `${p}${Date.now()}-${Math.random().toString(36).slice(2, 8)}`

// Throws when stored data cannot be read, so that it is never overwritten.
export function list<T>(key: string): T[] {
  const x = JSON.parse(read(key) ?? '[]')
  if (!Array.isArray(x)) throw new Error('Stored data is not a list')
  return x
}
// next replaces or adds the item with this id; null removes it.
export function put<T extends { id: string }>(key: string, id: string, next: T | null): boolean {
  try {
    const all = list<T>(key)
    const out = !next ? all.filter(x => x.id !== id) : all.some(x => x.id === id) ? all.map(x => x.id === id ? next : x) : [...all, next]
    write(key, JSON.stringify(out))
    return true
  } catch { return false }
}

export const status = (t: Task, today: string) => t.done ? 'completed' : t.due && t.due < today ? 'overdue' : 'pending'
export type TaskFilter = { show: string; priority: string; subjectId: string; query: string }
const bySubject = (id: string, want: string, known: Set<string>) => !want || (want === 'none' ? !known.has(id) : id === want)
export function filterTasks(all: Task[], f: TaskFilter, today: string, known: Set<string>) {
  const rank = { high: 0, medium: 1, low: 2 }
  return all.filter(t => (!f.show || (f.show === 'today' ? t.due === today : status(t, today) === f.show))
    && (!f.priority || t.priority === f.priority) && bySubject(t.subjectId, f.subjectId, known)
    && norm(`${t.title} ${t.description}`).includes(norm(f.query)))
    .sort((a, b) => Number(a.done) - Number(b.done) || (a.due || '9999').localeCompare(b.due || '9999') || rank[a.priority] - rank[b.priority])
}
export function filterNotes(all: Note[], query: string, subjectId: string, topic: string, known: Set<string>) {
  return all.filter(n => bySubject(n.subjectId, subjectId, known) && norm(n.topic).includes(norm(topic)) && norm(`${n.title} ${n.body} ${n.topic}`).includes(norm(query)))
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.updatedAt - a.updatedAt)
}
export const subjectName = (subjects: { id: string; name: string }[], id: string) => !id ? 'No subject' : subjects.find(s => s.id === id)?.name ?? UNASSIGNED
