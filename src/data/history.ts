import { addDays, dayKey } from './stats'
import type { Session } from './store'
import { norm } from './subjects'

export type Period = 'day' | 'week' | 'month' | 'year'
export const fromKey = (k: string) => { const [y, m, d] = k.split('-').map(Number); return new Date(y, m - 1, d) }
export const timeOf = (ms?: number) => ms === undefined ? '' : new Date(ms).toTimeString().slice(0, 5)

export function range(kind: Period, anchor: Date): [string, string] {
  const y = anchor.getFullYear(), m = anchor.getMonth()
  if (kind === 'day') return [dayKey(anchor), dayKey(anchor)]
  if (kind === 'week') { const s = addDays(anchor, -((anchor.getDay() + 1) % 7)); return [dayKey(s), dayKey(addDays(s, 6))] }
  if (kind === 'month') return [dayKey(new Date(y, m, 1)), dayKey(new Date(y, m + 1, 0))]
  return [`${y}-01-01`, `${y}-12-31`]
}
export function shift(kind: Period, a: Date, n: number) {
  if (kind === 'day') return addDays(a, n)
  if (kind === 'week') return addDays(a, 7 * n)
  return kind === 'month' ? new Date(a.getFullYear(), a.getMonth() + n, 1) : new Date(a.getFullYear() + n, 0, 1)
}

export type Filter = { from: string; to: string; subjectId: string; topic: string; query: string }
export function filterSessions(list: Session[], f: Filter) {
  const has = (text: string, part: string) => norm(text).includes(norm(part))
  return list.filter(s => s.date >= f.from && s.date <= f.to
    && (!f.subjectId || (f.subjectId === 'none' ? !s.subjectId : s.subjectId === f.subjectId))
    && has(s.topic ?? '', f.topic)
    && has([s.title, s.subject, s.topic, s.notes].join(' '), f.query))
    .sort((a, b) => b.date.localeCompare(a.date) || (b.startTime ?? 0) - (a.startTime ?? 0))
}
export const totalMinutes = (list: Session[]) => list.reduce((t, s) => t + s.minutes, 0)

// Quotes every cell.
export function csv(data: unknown[][]) {
  // A leading quote stops spreadsheet programs from running typed text as a formula.
  const cell = (v: unknown) => { const t = String(v ?? ''); return `"${(/^[=+\-@\t\r]/.test(t) ? "'" + t : t).replaceAll('"', '""')}"` }
  return data.map(r => r.map(cell).join(',')).join('\r\n')
}
export function toCsv(list: Session[]) {
  const rows = list.map(s => [s.date, timeOf(s.startTime), timeOf(s.endTime), Math.round(s.minutes * 100) / 100, s.subject, s.topic, s.title, s.notes, s.mode, s.completed ? 'yes' : 'no'])
  return csv([['Date', 'Start', 'End', 'Minutes', 'Subject', 'Topic', 'Title', 'Notes', 'Type', 'Completed'], ...rows])
}

export type Form = { date: string; start: string; minutes: string; subjectId: string; topic: string; title: string; notes: string }
export const toForm = (s: Session | null, today: string): Form => ({
  date: s?.date ?? today, start: timeOf(s?.startTime), minutes: s ? String(Math.round(s.minutes * 100) / 100) : '',
  subjectId: s?.subjectId ?? '', topic: s?.topic ?? '', title: s?.title ?? '', notes: s?.notes ?? '',
})

// Builds a new session or an edited copy. Returns an error message when the input is not valid.
export function build(f: Form, old: Session | null, id: string, subjects: { id: string; name: string }[], others: Session[], now = Date.now()): Session | string {
  const subject = subjects.find(s => s.id === f.subjectId)
  if (!subject && !old) return 'Choose a subject.'
  const before = old && toForm(old, '')
  const sameTime = !!before && before.date === f.date && before.start === f.start && before.minutes === f.minutes
  let time: Pick<Session, 'date' | 'minutes' | 'startTime' | 'endTime'>
  if (sameTime) time = { date: old!.date, minutes: old!.minutes, startTime: old!.startTime, endTime: old!.endTime }
  else {
    const minutes = Number(f.minutes)
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date) || !/^\d{2}:\d{2}$/.test(f.start)) return 'Enter a date and start time.'
    if (!(minutes > 0 && minutes <= 1440)) return 'Duration must be more than 0 and at most 1440 minutes.'
    const [h, m] = f.start.split(':').map(Number)
    const startTime = fromKey(f.date).setHours(h, m)
    const endTime = startTime + minutes * 60000
    if (endTime > now) return 'A session cannot end in the future.'
    time = { date: f.date, minutes, startTime, endTime }
  }
  const who = subject ? { subject: subject.name, subjectId: subject.id } : { subject: old!.subject, subjectId: old!.subjectId }
  if (time.startTime !== undefined && others.some(s => s.id !== id && s.subjectId === who.subjectId && s.startTime !== undefined && timeOf(s.startTime) === timeOf(time.startTime) && s.date === time.date))
    return 'A session for this subject already starts at that time.'
  return { ...old, ...time, ...who, id, topic: f.topic.trim(), notes: f.notes.trim(), title: f.title.trim() || f.topic.trim() || who.subject, mode: old?.mode ?? 'manual', completed: old?.completed ?? true }
}
