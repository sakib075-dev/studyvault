import { test, expect } from 'vitest'
import { analyze, daysBetween } from './analytics'

const s = (date: string, minutes: number, subject = 'A') => ({ id: date + subject, date, minutes, subject, title: 't', completed: true })
test('ranges cross years and leap days', () => {
  expect(daysBetween('2027-12-31', '2028-01-01')).toHaveLength(2)
  expect(daysBetween('2028-02-28', '2028-03-01')).toHaveLength(3)
  expect(daysBetween('2027-02-02', '2027-02-01')).toEqual([])
})
test('totals, averages, goal and comparison over elapsed days only', () => {
  const list = [s('2026-11-02', 30), s('2026-11-20', 500), s('2026-12-01', 60), s('2026-12-02', 120, 'B'), s('2026-12-03', 60), s('2026-12-30', 999)]
  const r = analyze(list, '2026-12-01', '2026-12-31', '2026-11-01', () => 60, 'month', '2026-12-04')
  expect([r.total, r.count, r.days, r.studied, r.perDay, r.perSession, r.longest, r.previous]).toEqual([240, 3, 4, 3, 60, 80, 120, 30])
  expect([r.goal, r.goalMet, r.goalDays]).toEqual([240, 3, 4])
  expect(r.series[0].minutes).toBe(240)
})
test('no insight from too little data', () => {
  expect(analyze([s('2026-12-01', 60)], '2026-12-01', '2026-12-07', '2026-11-24', () => 0, 'day', '2026-12-07').insights).toEqual([])
})
