import { test, expect, vi, beforeEach, afterEach } from 'vitest'
import { preview, sync, hash, TABLES, type Cloud, type Row, type Table } from './sync'
import { localData } from './syncLocal'

// An in-memory cloud with the same rev rule as the database.
function fakeCloud() {
  let rev = 0
  const db = Object.fromEntries(TABLES.map(t => [t, new Map<string, Row>()])) as Record<Table, Map<string, Row>>
  const cloud: Cloud = {
    pull: async t => structuredClone([...db[t].values()]),
    push: async (t, id, data, expected) => {
      const old = db[t].get(id)
      if ((old?.rev ?? null) !== expected) return null
      db[t].set(id, { id, data: data === null ? old!.data : structuredClone(data), deleted: data === null, rev: ++rev })
      return rev
    },
  }
  return { cloud, db }
}
type Device = Map<string, string>
function use(m: Device) {
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v), removeItem: (k: string) => m.delete(k) })
}
const task = (title: string, id = 't1') => ({ id, title })
const set = (m: Device, v: unknown) => m.set('sv-tasks', JSON.stringify(v))
const get = (m: Device) => JSON.parse(m.get('sv-tasks') ?? '[]')
let a: Device, b: Device, server: ReturnType<typeof fakeCloud>
const run = (m: Device, choices = {}) => { use(m); return sync(server.cloud, localData, choices) }
beforeEach(() => { a = new Map(); b = new Map(); server = fakeCloud() })
afterEach(() => vi.unstubAllGlobals())

test('upload, download and no duplicates when repeated', async () => {
  set(a, [task('one')]); await run(a); await run(a); await run(b); await run(b)
  expect(get(b)).toEqual([task('one')])
  expect(server.db.tasks.size).toBe(1)
  expect(server.db.subjects.size).toBe(5)
})
test('preview changes nothing', async () => {
  set(a, [task('one')]); use(a)
  const p = await preview(server.cloud, localData)
  expect([p.push.length > 0, server.db.tasks.size, a.has('sv-sync-base')]).toEqual([true, 0, false])
})
test('edit and delete travel to the other device', async () => {
  set(a, [task('one'), task('two', 't2')]); await run(a); await run(b)
  set(a, [task('one edited')]); await run(a); await run(b)
  expect(get(b)).toEqual([task('one edited')])
  expect(server.db.tasks.get('t2')!.deleted).toBe(true)
})
test('conflict keeps both until a choice is made', async () => {
  set(a, [task('start')]); await run(a); await run(b)
  set(a, [task('from A')]); set(b, [task('from B')]); await run(a)
  expect((await run(b)).conflicts.map(c => c.key)).toEqual(['tasks/t1'])
  expect([get(b)[0].title, (server.db.tasks.get('t1')!.data as any).title]).toEqual(['from B', 'from A'])
  await run(b, { 'tasks/t1': 'local' }); await run(a)
  expect(get(a)[0].title).toBe('from B')
})
test('offline changes are sent after the network returns', async () => {
  set(a, [task('one')])
  use(a)
  await expect(sync({ ...server.cloud, pull: async () => { throw new Error('offline') } }, localData)).rejects.toThrow('offline')
  expect(get(a)).toEqual([task('one')])
  await run(a)
  expect(server.db.tasks.size).toBe(1)
})
test('a failure halfway does not duplicate on retry', async () => {
  set(a, [task('one'), task('two', 't2')]); use(a)
  let n = 0
  await expect(sync({ ...server.cloud, push: async (...x) => { if (n++ === 6) throw new Error('lost'); return server.cloud.push(...x) } }, localData)).rejects.toThrow()
  expect((await run(a)).conflicts).toEqual([])
  expect(server.db.tasks.size).toBe(2)
})
test('an emptied cloud does not delete local data', async () => {
  set(a, [task('one')]); await run(a)
  server = fakeCloud(); await run(a)
  expect([get(a).length, server.db.tasks.size]).toEqual([1, 1])
})
test('mass deletion needs confirmation', async () => {
  set(a, Array.from({ length: 11 }, (_, i) => task('x', `t${i}`))); await run(a)
  set(a, [])
  await expect(run(a)).rejects.toThrow('more than 10')
  expect([...server.db.tasks.values()].every(r => !r.deleted)).toBe(true)
})
test('goals sync, and key order does not count as a change', async () => {
  a.set('sv-target', '60'); await run(a); await run(b)
  expect(b.get('sv-target')).toBe('60')
  expect(hash({ a: 1, b: [2] })).toBe(hash({ b: [2], a: 1 }))
})
