import type { Session } from './store'

export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
export const format = (m: number) => `${Math.floor(Math.round(m) / 60)}h ${Math.round(m) % 60}m`
const sum = (list: Session[]) => list.reduce((t, s) => t + s.minutes, 0)

export function getStats(all: Session[], target: number, now = new Date(), targetOn: (day: string) => number = () => target) {
  const byDay = new Map<string, number>()
  for (const s of all) byDay.set(s.date, (byDay.get(s.date) ?? 0) + s.minutes)
  const on = (d: Date) => byDay.get(dayKey(d)) ?? 0
  const range = (start: Date, n: number) => Array.from({ length: n }, (_, i) => {
    const d = addDays(start, i)
    return { date: dayKey(d), day: d.getDate(), name: d.toLocaleDateString('en', { weekday: 'short' }), minutes: on(d) }
  })
  const total = (days: { minutes: number }[]) => days.reduce((t, d) => t + d.minutes, 0)

  // Week starts on Saturday.
  const week = range(addDays(now, -((now.getDay() + 1) % 7)), 7)
  const month = range(new Date(now.getFullYear(), now.getMonth(), 1), new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate())

  // A day counts only if it meets the target. An unfinished today does not break the streak.
  let streak = 0
  const met = (d: Date) => targetOn(dayKey(d)) > 0 && on(d) >= targetOn(dayKey(d))
  for (let d = met(now) ? now : addDays(now, -1); met(d); d = addDays(d, -1)) streak++

  const subjects = new Map<string, number>()
  for (const s of all) subjects.set(s.subject, (subjects.get(s.subject) ?? 0) + s.minutes)

  return {
    today: on(now), week, month, streak,
    weekTotal: total(week), monthTotal: total(month), total: sum(all),
    completed: all.filter(s => s.completed).length,
    goal: target > 0 ? Math.round((on(now) / target) * 100) : null,
    last7: total(range(addDays(now, -6), 7)), prev7: total(range(addDays(now, -13), 7)),
    subjects: [...subjects].sort((a, b) => b[1] - a[1]),
    recent: [...all].sort((a, b) => b.date.localeCompare(a.date) || (b.startTime ?? 0) - (a.startTime ?? 0)).slice(0, 5),
  }
}
