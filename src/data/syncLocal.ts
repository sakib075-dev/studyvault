import { read, write, writeMany } from './db'
import { loadSubjects } from './subjects'
import { TABLES, type Local, type Table } from './sync'

const lists: Partial<Record<Table, string>> = { subjects: 'sv-subjects', study_sessions: 'sv-sessions', tasks: 'sv-tasks', notes: 'sv-notes' }
const singles = { target: 'sv-target', targetHistory: 'sv-target-history', goals: 'sv-goals' } as const
const parse = (raw: string | null) => raw === null ? null : JSON.parse(raw) // throws on damaged data, which stops the sync
const array = (key: string): any[] => {
  if (key === 'sv-subjects') { const s = loadSubjects(); if (!s) throw new Error('Subjects cannot be read'); return s }
  const x = parse(read(key)) ?? []
  if (!Array.isArray(x)) throw new Error(`${key} is damaged`)
  return x
}

export const localData: Local = {
  loadBase: () => parse(read('sv-sync-base')) ?? {},
  read() {
    const rows = Object.fromEntries(TABLES.map(t => [t, new Map<string, unknown>()])) as Record<Table, Map<string, unknown>>
    for (const [table, key] of Object.entries(lists)) for (const x of array(key!)) if (typeof x?.id === 'string') rows[table as Table].set(x.id, x)
    for (const [id, key] of Object.entries(singles)) { const v = parse(read(key)); if (v !== null) rows.study_goals.set(id, { value: v }) }
    const durations = parse(localStorage.getItem('sv-durations'))
    if (durations) rows.user_settings.set('durations', { value: durations })
    return { rows, pristineSubjects: read('sv-subjects') === null }
  },
  apply(changes, base) {
    const entries: [string, string | null][] = [['sv-sync-base', JSON.stringify(base)]]
    for (const [table, key] of Object.entries(lists)) {
      const mine = changes.filter(c => c.table === table)
      if (!mine.length) continue
      const byId = new Map(mine.map(c => [c.id, c.data as any]))
      const old = array(key!)
      const next = old.filter(x => !byId.has(x?.id) || byId.get(x.id) !== null).map(x => byId.get(x?.id) ?? x)
      for (const [id, data] of byId) if (data !== null && !old.some(x => x?.id === id)) next.push(data)
      entries.push([key!, JSON.stringify(next)])
    }
    for (const c of changes) {
      const value = (c.data as any)?.value
      if (c.table === 'study_goals' && c.id in singles) entries.push([singles[c.id as keyof typeof singles], c.data === null ? null : JSON.stringify(value)])
      if (c.table === 'user_settings' && c.id === 'durations' && c.data !== null) localStorage.setItem('sv-durations', JSON.stringify(value))
    }
    writeMany(entries)
    if (changes.length && typeof window !== 'undefined') window.dispatchEvent(new Event('storage'))
  },
}
export const resetSyncBase = () => write('sv-sync-base', '{}')
