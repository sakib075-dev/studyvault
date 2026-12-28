import { read, write } from './db'
export type Session = { id: string; subject: string; title: string; date: string; minutes: number; completed: boolean; topic?: string; notes?: string; subjectId?: string; mode?: string; startTime?: number; endTime?: number }

// Temporary local storage; IndexedDB replaces these functions in Phase 9.
export function loadSessions(): Session[] {
  try {
    const x: unknown = JSON.parse(read('sv-sessions') ?? '[]')
    return Array.isArray(x) ? x.filter(s => typeof s?.date === 'string' && Number.isFinite(s?.minutes) && s.minutes > 0) : []
  } catch { return [] }
}
// Appends once per id. Never overwrites stored data that it cannot read.
export function addSession(s: Session): boolean {
  try {
    const all: unknown = JSON.parse(read('sv-sessions') ?? '[]')
    if (!Array.isArray(all)) return false
    if (!all.some(x => x?.id === s.id)) write('sv-sessions', JSON.stringify([...all, s]))
    return true
  } catch { return false }
}
export function loadTarget(): number {
  try { return Number(read('sv-target')) || 0 } catch { return 0 }
}
export function saveTarget(minutes: number): boolean {
  try {
    const d = new Date(), pad = (n: number) => String(n).padStart(2, '0')
    const from = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
    let list = JSON.parse(read('sv-target-history') ?? '[]')
    const old = loadTarget()
    // The first change keeps the earlier target for past days.
    if (!list.length) list = [{ from: '0000-00-00', minutes: old || minutes }]
    list = [...list.filter((c: TargetChange) => c.from !== from), { from, minutes }]
    write('sv-target-history', JSON.stringify(list))
    write('sv-target', String(minutes))
    return true
  } catch { return false }
}

// Replaces (next) or removes (null) one session. Other records are kept exactly as stored.
export function changeSession(id: string, next: Session | null): boolean {
  try {
    const all = JSON.parse(read('sv-sessions') ?? '[]')
    if (!Array.isArray(all) || !all.some(x => x?.id === id)) return false
    write('sv-sessions', JSON.stringify(next ? all.map(x => x?.id === id ? next : x) : all.filter(x => x?.id !== id)))
    return true
  } catch { return false }
}

type TargetChange = { from: string; minutes: number }
export function targetHistory(): (day: string) => number {
  let list: TargetChange[] = []
  try { const x = JSON.parse(read('sv-target-history') ?? '[]'); if (Array.isArray(x)) list = x } catch { /* use the current target */ }
  const current = loadTarget()
  if (!list.length) return () => current
  return day => ([...list].reverse().find(c => c.from <= day) ?? list[0]).minutes
}
