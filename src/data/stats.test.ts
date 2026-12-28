import { test, expect } from 'vitest'
import { getStats } from './stats'

const s = (date: string, minutes: number) => ({ id: date, subject: 'English', title: 't', date, minutes, completed: true })
const now = new Date(2027, 0, 2) // Saturday, start of a week, month and year

test('empty data gives zeros', () => {
  const r = getStats([], 60, now)
  expect([r.today, r.total, r.streak, r.goal]).toEqual([0, 0, 0, 0])
})
test('totals and streak across a year boundary', () => {
  const r = getStats([s('2026-12-31', 60), s('2027-01-01', 90), s('2027-01-02', 30)], 60, now)
  expect([r.today, r.weekTotal, r.monthTotal, r.total, r.streak, r.goal]).toEqual([30, 30, 120, 180, 2, 50])
})
test('no target means no streak or goal', () => {
  const r = getStats([s('2027-01-02', 30)], 0, now)
  expect([r.streak, r.goal]).toEqual([0, null])
})
