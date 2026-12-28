import { DATA_KEYS, read, usingIndexedDb, writeMany } from './db'
import { loadSubjects } from './subjects'

const names = ['sessions', 'subjects', 'target', 'targetHistory', 'goals', 'tasks', 'notes'] as const // same order as DATA_KEYS
export type Backup = { app: 'studyvault'; version: 1; createdAt: string; data: Record<(typeof names)[number], any> }

export function createBackup(now = new Date()): Backup {
  const empty: unknown[] = [[], null, 0, [], { weekly: 0, monthly: 0 }, [], []]
  const data = Object.fromEntries(names.map((name, i) => {
    const raw = read(DATA_KEYS[i])
    if (name === 'subjects') { const s = loadSubjects(); if (!s) throw new Error('Subjects cannot be read'); return [name, s] }
    return [name, raw === null ? empty[i] : JSON.parse(raw)]
  })) as Backup['data']
  return { app: 'studyvault', version: 1, createdAt: now.toISOString(), data }
}

type Check = (v: any) => boolean
const str: Check = v => typeof v === 'string'
const bool: Check = v => typeof v === 'boolean'
const num: Check = v => Number.isFinite(v) && v >= 0
const day: Check = v => str(v) && /^\d{4}-\d{2}-\d{2}$/.test(v)
const opt = (c: Check): Check => v => v === undefined || c(v)
const shape = (fields: Record<string, Check>): Check => v => !!v && typeof v === 'object' && Object.entries(fields).every(([k, c]) => c(v[k]))
const listOf = (c: Check): Check => v => Array.isArray(v) && v.every(c) && new Set(v.map(x => x.id)).size === v.length
const checks: Record<(typeof names)[number], Check> = {
  sessions: listOf(shape({ id: str, subject: str, title: str, date: day, minutes: v => num(v) && v > 0, completed: bool, subjectId: opt(str), topic: opt(str), notes: opt(str), mode: opt(str), startTime: opt(num), endTime: opt(num) })),
  subjects: listOf(shape({ id: str, name: str, description: str, color: v => str(v) && /^#[0-9a-f]{6}$/i.test(v), icon: str, active: bool, targets: shape({ daily: num, weekly: num, monthly: num }) })),
  target: num,
  targetHistory: v => Array.isArray(v) && v.every(shape({ from: day, minutes: num })),
  goals: shape({ weekly: num, monthly: num }),
  tasks: listOf(shape({ id: str, title: str, description: str, priority: v => ['low', 'medium', 'high'].includes(v), due: v => v === '' || day(v), subjectId: str, done: bool, createdAt: num })),
  notes: listOf(shape({ id: str, title: str, body: str, topic: str, subjectId: str, pinned: bool, createdAt: num, updatedAt: num })),
}

// Returns the backup, or a message saying why it cannot be restored.
export function parseBackup(text: string): Backup | string {
  let x: any
  try { x = JSON.parse(text) } catch { return 'This file is not valid JSON. It may be damaged.' }
  if (x?.app !== 'studyvault') return 'This is not a StudyVault backup.'
  if (x.version !== 1) return 'This backup version is not supported.'
  if (!str(x.createdAt) || Number.isNaN(Date.parse(x.createdAt)) || !x.data) return 'The backup date or data is missing.'
  const bad = names.find(n => !checks[n](x.data[n]))
  return bad ? `The "${bad}" part of this backup is damaged. Nothing was restored.` : x
}

// Replaces all data in one step.
export function restore(b: Backup): boolean {
  try {
    // After a restore the next sync compares afresh, and must be confirmed again.
    writeMany([...names.map((n, i): [string, string] => [DATA_KEYS[i], JSON.stringify(b.data[n])]), ['sv-sync-base', '{}']])
    localStorage.removeItem('sv-sync-on')
    return true
  } catch { return false }
}
export function deleteAll(): boolean {
  try {
    writeMany([...DATA_KEYS.map((k, i): [string, string | null] => [k, ['target', 'targetHistory', 'goals'].includes(names[i]) ? null : '[]']), ['sv-sync-base', '{}']])
    // Also remove the pre-migration copies and the timer.
    for (const k of [...(usingIndexedDb() ? DATA_KEYS : []), 'sv-timer', 'sv-pomodoros', 'sv-durations', 'sv-sync-on', 'sv-sync-owner', 'sv-locked']) localStorage.removeItem(k)
    return true
  } catch { return false }
}
