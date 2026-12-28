import { read, write } from './db'
import { getStats } from './stats'
import type { Session } from './store'

export type Targets = { daily: number; weekly: number; monthly: number }
export type Subject = { id: string; name: string; description: string; color: string; icon: string; active: boolean; targets: Targets }
export const colors = ['#2f7bff', '#12a594', '#8e4ec6', '#e5484d', '#f76b15', '#d6409f', '#46a758', '#8b8d98']
export const UNASSIGNED = 'Unassigned'
export const norm = (name: string) => name.normalize('NFC').trim().replace(/\s+/g, ' ').toLowerCase()

const starters = [['math', 'Mathematics Honours', 'calculator'], ['english', 'English', 'languages'], ['python', 'Python Programming', 'code'], ['computer', 'Computer Skills', 'monitor'], ['other', 'Other', 'book']]
  .map(([id, name, icon], i): Subject => ({ id, name, icon, description: '', color: colors[i], active: true, targets: { daily: 0, weekly: 0, monthly: 0 } }))

// null means stored data exists but cannot be read, so it must not be overwritten.
export function loadSubjects(): Subject[] | null {
  try {
    const raw = read('sv-subjects')
    if (raw === null) return starters
    const x = JSON.parse(raw)
    return Array.isArray(x) ? x : null
  } catch { return null }
}

export function validate(s: Subject, all: Subject[]): string {
  if (!norm(s.name)) return 'Write a subject name.'
  if (norm(s.name) === norm(UNASSIGNED)) return 'That name is reserved.'
  if (all.some(o => o.id !== s.id && norm(o.name) === norm(s.name))) return 'A subject with this name already exists.'
  if (Object.values(s.targets).some(n => !Number.isInteger(n) || n < 0 || n > 44640)) return 'Targets must be whole minutes, 0 or more (at most 44640).'
  return ''
}

// Adds subjectId to older sessions that only have a typed name. Nothing else changes.
export const stamp = (list: Session[], name: string, id: string) =>
  list.map(s => !s.subjectId && norm(String(s.subject)) === norm(name) ? { ...s, subjectId: id } : s)

// Display copies with each subject's current name. Stored sessions are not modified.
export function resolve(sessions: Session[], subjects: Subject[]): Session[] {
  return sessions.map(s => {
    const found = subjects.find(x => s.subjectId ? x.id === s.subjectId : norm(String(s.subject)) === norm(x.name))
    return { ...s, subjectId: found?.id, subject: found?.name ?? UNASSIGNED }
  })
}

export function summarize(sessions: Session[], subjects: Subject[], now = new Date()) {
  const linked = resolve(sessions, subjects)
  const rows = subjects.map(subject => ({ subject, stats: getStats(linked.filter(s => s.subjectId === subject.id), 0, now) }))
  const sorted = [...rows].sort((a, b) => b.stats.total - a.stats.total)
  const compare = sorted.length > 1 && sorted[0].stats.total > 0
  return {
    rows, most: compare ? sorted[0] : null, least: compare ? sorted[sorted.length - 1] : null,
    unassigned: getStats(linked.filter(s => !s.subjectId), 0, now).total,
  }
}
export const percent = (actual: number, target: number) => target > 0 ? Math.round((actual / target) * 100) : null

export function saveSubjects(list: Subject[]): boolean {
  try { write('sv-subjects', JSON.stringify(list)); return true } catch { return false }
}
export function linkStored(name: string, id: string): boolean {
  try {
    const all = JSON.parse(read('sv-sessions') ?? '[]')
    if (!Array.isArray(all)) return false
    write('sv-sessions', JSON.stringify(stamp(all, name, id)))
    return true
  } catch { return false }
}
