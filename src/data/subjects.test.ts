import { test, expect } from 'vitest'
import { loadSubjects, percent, resolve, stamp, summarize, validate, type Subject } from './subjects'

const sub = (id: string, name: string): Subject => ({ id, name, description: '', color: '#000', icon: 'book', active: true, targets: { daily: 0, weekly: 0, monthly: 0 } })
const ses = (subject: string, minutes: number, subjectId?: string) => ({ id: subject + minutes, subject, subjectId, title: 't', date: '2026-12-26', minutes, completed: true })
const now = new Date(2026, 11, 26)

test('blocks duplicate names regardless of case and spaces', () => {
  expect(validate(sub('b', '  ENGLISH '), [sub('a', 'English')])).toMatch('already exists')
  expect(validate(sub('a', 'English'), [sub('a', 'English')])).toBe('')
})
test('rename keeps linked history; delete leaves it unassigned', () => {
  const old = stamp([ses('English', 30)], 'english', 'a')
  expect(old[0]).toMatchObject({ subject: 'English', subjectId: 'a', minutes: 30 })
  expect(resolve(old, [sub('a', 'Literature')])[0].subject).toBe('Literature')
  expect(resolve(old, [sub('new', 'English')])[0].subject).toBe('Unassigned')
})
test('totals, most, least and unassigned', () => {
  const r = summarize([ses('A', 60, 'a'), ses('B', 10, 'b'), ses('gone', 5, 'z')], [sub('a', 'A'), sub('b', 'B')], now)
  expect([r.most?.subject.id, r.least?.subject.id, r.most?.stats.today, r.unassigned]).toEqual(['a', 'b', 60, 5])
})
test('percent', () => expect([percent(45, 60), percent(5, 0)]).toEqual([75, null]))
test('unreadable storage is not replaced by starters', () => expect(loadSubjects()).toBeNull())
