import { test, expect, vi } from 'vitest'
import { build, filterSessions, range, shift, toCsv, toForm, totalMinutes } from './history'
import { perDay, streaks } from './goals'
import { addSession, changeSession, loadSessions, saveTarget, targetHistory } from './store'
import { dayKey } from './stats'

const s = (id: string, date: string, minutes: number, extra = {}) => ({ id, date, minutes, subject: 'English', subjectId: 'e', title: id, completed: true, ...extra })
const subjects = [{ id: 'e', name: 'English' }]
const form = { date: '2026-12-25', start: '10:00', minutes: '45', subjectId: 'e', topic: 'Poetry', title: '', notes: '' }
const now = new Date(2026, 11, 26, 12).getTime()

test('periods, including year boundaries', () => {
  expect(range('week', new Date(2027, 0, 1))).toEqual(['2026-12-26', '2027-01-01'])
  expect(range('month', new Date(2028, 1, 10))).toEqual(['2028-02-01', '2028-02-29'])
  expect(range('year', new Date(2026, 5, 1))).toEqual(['2026-01-01', '2026-12-31'])
  expect(dayKey(shift('month', new Date(2026, 0, 31), 1))).toBe('2026-02-01')
})
test('filters and totals', () => {
  const list = [s('a', '2026-12-01', 30, { topic: 'Verbs' }), s('b', '2026-12-02', 15, { subjectId: undefined }), s('c', '2025-01-01', 99)]
  const all = { from: '2026-01-01', to: '2026-12-31', subjectId: '', topic: '', query: '' }
  expect(totalMinutes(filterSessions(list, all))).toBe(45)
  expect(filterSessions(list, { ...all, topic: 'verb' }).map(x => x.id)).toEqual(['a'])
  expect(filterSessions(list, { ...all, subjectId: 'none' }).map(x => x.id)).toEqual(['b'])
  expect(filterSessions(list, { ...all, query: 'VERBS' }).map(x => x.id)).toEqual(['a'])
})
test('manual entry, validation, duplicates and unchanged times', () => {
  const made = build(form, null, 'm', subjects, [], now)
  if (typeof made === 'string') throw new Error(made)
  expect(made).toMatchObject({ minutes: 45, title: 'Poetry', mode: 'manual', endTime: made.startTime! + 2700000 })
  expect(build(form, null, 'n', subjects, [made], now)).toMatch('already starts')
  expect(build({ ...form, date: '2027-01-01' }, null, 'n', subjects, [], now)).toMatch('future')
  expect(build({ ...form, minutes: '0' }, null, 'n', subjects, [], now)).toMatch('Duration')
  const paused = s('p', '2026-12-25', 10.12345, { startTime: 1000, endTime: 9999999 })
  expect(build({ ...toForm(paused, ''), notes: 'x' }, paused, 'p', subjects, [], now)).toMatchObject({ minutes: 10.12345, endTime: 9999999, notes: 'x' })
})
test('CSV escapes quotes and formulas', () => {
  expect(toCsv([s('=1+1', '2026-12-01', 5, { notes: 'say "hi"' })])).toContain('"\'=1+1","say ""hi"""')
})
test('current and longest streak', () => {
  const days = perDay([s('1', '2026-12-01', 60), s('2', '2026-12-02', 60), s('3', '2026-12-03', 60), s('4', '2026-12-25', 30), s('5', '2026-12-25', 30), s('6', '2026-12-26', 5)])
  expect(streaks(days, () => 60, new Date(now))).toEqual({ current: 1, longest: 3 })
  expect(streaks(days, () => 0, new Date(now))).toEqual({ current: 0, longest: 0 })
})
test('stored edit and delete, and target history', () => {
  const m = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v) })
  addSession(s('a', '2026-12-01', 5)); addSession(s('a', '2026-12-01', 5)); addSession(s('b', '2026-12-02', 6))
  changeSession('a', s('a', '2026-12-01', 50))
  expect(loadSessions().map(x => x.minutes)).toEqual([50, 6])
  changeSession('a', null)
  expect(loadSessions().map(x => x.id)).toEqual(['b'])
  m.set('sv-target', '30'); saveTarget(90)
  expect([targetHistory()('2020-01-01'), targetHistory()(dayKey(new Date()))]).toEqual([30, 90])
  vi.unstubAllGlobals()
})
