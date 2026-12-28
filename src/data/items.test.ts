import { test, expect, vi } from 'vitest'
import { filterNotes, filterTasks, list, put, status, type Note, type Task } from './items'

const task = (id: string, extra: Partial<Task> = {}): Task => ({ id, title: id, description: '', priority: 'medium', due: '', subjectId: '', done: false, createdAt: 0, ...extra })
const note = (id: string, extra: Partial<Note> = {}): Note => ({ id, title: id, body: '', topic: '', subjectId: '', pinned: false, createdAt: 0, updatedAt: 0, ...extra })
const all = { show: '', priority: '', subjectId: '', query: '' }

test('task status and filters', () => {
  const t = [task('a', { due: '2026-12-01' }), task('b', { due: '2026-12-26', priority: 'high' }), task('c', { due: '2026-12-01', done: true })]
  expect(t.map(x => status(x, '2026-12-26'))).toEqual(['overdue', 'pending', 'completed'])
  expect(filterTasks(t, { ...all, show: 'today' }, '2026-12-26', new Set()).map(x => x.id)).toEqual(['b'])
  expect(filterTasks(t, { ...all, priority: 'high' }, '2026-12-26', new Set())).toHaveLength(1)
})
test('Bangla search and pinned notes first', () => {
  const n = [note('a', { body: 'বাংলা ব্যাকরণ', updatedAt: 9 }), note('b', { pinned: true })]
  expect(filterNotes(n, '', '', '', new Set()).map(x => x.id)).toEqual(['b', 'a'])
  expect(filterNotes(n, 'ব্যাকরণ'.normalize('NFD'), '', '', new Set()).map(x => x.id)).toEqual(['a'])
})
test('create, edit, delete; unreadable data is kept', () => {
  const m = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v) })
  put('k', 'a', task('a')); put('k', 'a', task('a', { title: 'new' }))
  expect(list<Task>('k').map(x => x.title)).toEqual(['new'])
  put('k', 'a', null); expect(list('k')).toEqual([])
  m.set('k', 'broken'); expect(put('k', 'b', task('b'))).toBe(false); expect(m.get('k')).toBe('broken')
  vi.unstubAllGlobals()
})
