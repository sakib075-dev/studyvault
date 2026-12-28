import 'fake-indexeddb/auto'
import { IDBFactory } from 'fake-indexeddb'
import { beforeEach, afterEach, test, expect, vi } from 'vitest'
import { closeDb, initDb, read, write } from './db'
import { createBackup, deleteAll, parseBackup, restore } from './backup'

let m: Map<string, string>
beforeEach(() => {
  m = new Map()
  vi.stubGlobal('indexedDB', new IDBFactory())
  vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v), removeItem: (k: string) => m.delete(k), key: (i: number) => [...m.keys()][i], get length() { return m.size } })
})
afterEach(() => { closeDb(); vi.unstubAllGlobals() })
const settle = () => new Promise(r => setTimeout(r, 50))
const session = { id: 'a', subject: 'English', title: 'বাংলা', date: '2026-12-01', minutes: 5, completed: true }

test('migrates once, keeps old copy, never overwrites newer data', async () => {
  m.set('sv-sessions', JSON.stringify([session]))
  expect(await initDb()).toBe('indexeddb')
  expect(JSON.parse(read('sv-sessions')!)).toEqual([session])
  expect(m.has('sv-sessions')).toBe(true)
  write('sv-sessions', '[]'); await settle(); closeDb()
  await initDb()
  expect(read('sv-sessions')).toBe('[]')
})
test('a write interrupted before IndexedDB confirmed is applied at next start', async () => {
  await initDb(); closeDb()
  m.set('sv-pending:1', JSON.stringify([['sv-notes', '["x"]']]))
  await initDb()
  expect(read('sv-notes')).toBe('["x"]')
  expect(m.has('sv-pending:1')).toBe(false)
})
test('refuses to run on stale data after migration if IndexedDB fails', async () => {
  m.set('sv-migrated', '1')
  vi.stubGlobal('indexedDB', { open: () => { throw new Error('blocked') } })
  await expect(initDb()).rejects.toThrow('blocked')
})
test('backup, delete, restore round trip', async () => {
  m.set('sv-sessions', JSON.stringify([session]))
  await initDb()
  const backup = parseBackup(JSON.stringify(createBackup()))
  if (typeof backup === 'string') throw new Error(backup)
  expect(deleteAll()).toBe(true)
  expect([read('sv-sessions'), m.has('sv-sessions')]).toEqual(['[]', false])
  expect(restore(backup)).toBe(true); await settle(); closeDb(); await initDb()
  expect(JSON.parse(read('sv-sessions')!)).toEqual([session])
})
test('rejects damaged or foreign backups', async () => {
  await initDb()
  const good = createBackup()
  expect(parseBackup('{"app":')).toMatch('not valid JSON')
  expect(parseBackup('{}')).toMatch('not a StudyVault')
  expect(parseBackup(JSON.stringify({ ...good, version: 9 }))).toMatch('version')
  expect(parseBackup(JSON.stringify({ ...good, data: { ...good.data, sessions: [session, session] } }))).toMatch('sessions')
  expect(parseBackup(JSON.stringify({ ...good, data: { ...good.data, notes: undefined } }))).toMatch('notes')
})
