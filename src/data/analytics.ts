import { addDays, dayKey, format } from './stats'
import { fromKey } from './history'
import { perDay } from './goals'
import type { Session } from './store'

export type Group = 'day' | 'week' | 'month'
export function daysBetween(from: string, to: string) {
  const out: string[] = []
  for (let d = fromKey(from); dayKey(d) <= to && out.length < 3660; d = addDays(d, 1)) out.push(dayKey(d))
  return out
}
const within = (list: Session[], days: string[]) => { const set = new Set(days); return list.filter(s => set.has(s.date)) }
const sum = (list: Session[]) => list.reduce((t, s) => t + s.minutes, 0)

// prevFrom is the start of the period being compared with. Only the same number of elapsed days is compared.
export function analyze(all: Session[], from: string, to: string, prevFrom: string, targetOn: (d: string) => number, group: Group, today = dayKey(new Date())) {
  const elapsed = daysBetween(from, to < today ? to : today)
  const list = within(all, elapsed)
  const prevDays = daysBetween(prevFrom, dayKey(addDays(fromKey(from), -1))).slice(0, elapsed.length)
  const prevList = within(all, prevDays)
  const byDay = perDay(list)
  const first = all.reduce((min, s) => (s.date < min ? s.date : min), '9999')
  // Goals are compared only from the first recorded study day.
  const goalDays = elapsed.filter(d => d >= first && targetOn(d) > 0)
  const bySubject = new Map<string, number>()
  for (const s of list) bySubject.set(s.subject, (bySubject.get(s.subject) ?? 0) + s.minutes)
  const buckets = new Map<string, { label: string; minutes: number; goal: number }>()
  const goalSet = new Set(goalDays)
  for (const d of daysBetween(from, to)) {
    const date = fromKey(d)
    const key = group === 'day' ? d : group === 'month' ? d.slice(0, 7) : dayKey(addDays(date, -((date.getDay() + 1) % 7)))
    const b = buckets.get(key) ?? { label: group === 'month' ? key : key.slice(5), minutes: 0, goal: 0 }
    b.minutes += byDay.get(d) ?? 0
    if (goalSet.has(d)) b.goal += targetOn(d)
    buckets.set(key, b)
  }
  const r = {
    total: sum(list), count: list.length, days: elapsed.length, studied: byDay.size,
    perDay: elapsed.length ? sum(list) / elapsed.length : 0,
    perSession: list.length ? sum(list) / list.length : 0,
    longest: list.reduce((m, s) => Math.max(m, s.minutes), 0),
    previous: sum(prevList), previousStudied: perDay(prevList).size,
    goal: goalDays.reduce((t, d) => t + targetOn(d), 0), goalDays: goalDays.length,
    goalMet: goalDays.filter(d => (byDay.get(d) ?? 0) >= targetOn(d)).length,
    subjects: [...bySubject].sort((a, b) => b[1] - a[1]), series: [...buckets.values()],
  }
  return { ...r, insights: insights(r, byDay) }
}

type Result = { total: number; days: number; studied: number; previous: number; previousStudied: number; goalDays: number; goalMet: number; subjects: [string, number][] }
export function insights(r: Result, byDay: Map<string, number>): string[] {
  if (r.studied < 3) return []
  const out = [`You studied on ${r.studied} of ${r.days} days.`]
  if (r.subjects.length > 1 && r.subjects[0][1] > r.subjects[1][1]) out.push(`${r.subjects[0][0]} took the most time: ${Math.round((r.subjects[0][1] / r.total) * 100)}% of the total.`)
  if (r.goalDays) out.push(`You met the daily goal on ${r.goalMet} of ${r.goalDays} days.`)
  if (r.previousStudied >= 3) {
    const diff = r.total - r.previous
    out.push(Math.round(diff) === 0 ? 'Same study time as the previous period.' : `${format(Math.abs(diff))} ${diff > 0 ? 'more' : 'less'} than the same span of the previous period.`)
  }
  if (r.days >= 14 && r.studied >= 7) {
    const week = Array(7).fill(0)
    for (const [d, m] of byDay) week[fromKey(d).getDay()] += m
    const best = Math.max(...week)
    if (week.filter(m => m === best).length === 1) out.push(`Most of your time falls on ${['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][week.indexOf(best)]}s.`)
  }
  return out
}
