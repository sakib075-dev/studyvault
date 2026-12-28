import { read, write } from './db'
import { addDays, dayKey } from './stats'
import { fromKey } from './history'

// Current and longest run of days that met the target in force on each day.
export function streaks(byDay: Map<string, number>, targetOn: (day: string) => number, now = new Date()) {
  const met = (d: Date) => { const k = dayKey(d), t = targetOn(k); return t > 0 && (byDay.get(k) ?? 0) >= t }
  let longest = 0, run = 0, last = ''
  for (const k of [...byDay.keys()].filter(k => k <= dayKey(now) && met(fromKey(k))).sort()) {
    run = last === dayKey(addDays(fromKey(k), -1)) ? run + 1 : 1
    longest = Math.max(longest, run); last = k
  }
  let current = 0
  for (let d = met(now) ? now : addDays(now, -1); met(d); d = addDays(d, -1)) current++
  return { current, longest }
}
export const perDay = (list: { date: string; minutes: number }[]) => list.reduce((m, s) => m.set(s.date, (m.get(s.date) ?? 0) + s.minutes), new Map<string, number>())

export type Goals = { weekly: number; monthly: number }
export function loadGoals(): Goals {
  try { const g = JSON.parse(read('sv-goals') ?? '{}'); return { weekly: Number(g.weekly) || 0, monthly: Number(g.monthly) || 0 } }
  catch { return { weekly: 0, monthly: 0 } }
}
export function saveGoals(g: Goals) {
  try { write('sv-goals', JSON.stringify(g)); return true } catch { return false }
}
