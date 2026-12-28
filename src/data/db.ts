// IndexedDB is the main store. Reads come from a memory copy loaded at startup.
// Each write is first noted in localStorage, so a refresh cannot lose it before IndexedDB confirms.
export const DATA_KEYS = ['sv-sessions', 'sv-subjects', 'sv-target', 'sv-target-history', 'sv-goals', 'sv-tasks', 'sv-notes']
type Entry = [key: string, value: string | null]
let db: IDBDatabase | null = null
let cache: Map<string, string> | null = null
let channel: BroadcastChannel | null = null
let seq = 0

export const usingIndexedDb = () => cache !== null
export const read = (key: string): string | null => cache ? cache.get(key) ?? null : localStorage.getItem(key)
export const write = (key: string, value: string) => writeMany([[key, value]])

const apply = (entries: Entry[]) => { for (const [k, v] of entries) if (v === null) cache!.delete(k); else cache!.set(k, v) }
function commit(entries: Entry[]) {
  return new Promise<void>((done, fail) => {
    const tx = db!.transaction('kv', 'readwrite')
    for (const [k, v] of entries) if (v === null) tx.objectStore('kv').delete(k); else tx.objectStore('kv').put(v, k)
    tx.oncomplete = () => done()
    tx.onerror = tx.onabort = () => fail(tx.error)
  })
}

// Throws if the browser refuses to store, like localStorage.setItem.
export function writeMany(entries: Entry[]) {
  if (!cache) { for (const [k, v] of entries) if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); return }
  const note = `sv-pending:${Date.now()}-${String(seq++).padStart(6, '0')}`
  localStorage.setItem(note, JSON.stringify(entries))
  apply(entries)
  channel?.postMessage(entries)
  // On failure the note stays and is applied at the next start.
  commit(entries).then(() => localStorage.removeItem(note), e => console.error('Saving to IndexedDB was delayed', e))
}

export async function initDb(): Promise<'indexeddb' | 'fallback'> {
  try {
    db = await new Promise<IDBDatabase>((done, fail) => {
      const open = indexedDB.open('studyvault', 1)
      open.onupgradeneeded = () => open.result.createObjectStore('kv')
      open.onsuccess = () => done(open.result)
      open.onerror = () => fail(open.error)
    })
  } catch (e) {
    // After migration the old localStorage copy is out of date, so do not run on it.
    if (localStorage.getItem('sv-migrated')) throw e
    return 'fallback'
  }
  const loaded = new Map<string, string>()
  await new Promise<void>((done, fail) => {
    const tx = db!.transaction('kv')
    const cursor = tx.objectStore('kv').openCursor()
    cursor.onsuccess = () => { const c = cursor.result; if (c) { loaded.set(String(c.key), c.value); c.continue() } }
    tx.oncomplete = () => done()
    tx.onerror = () => fail(tx.error)
  })
  // One-time migration, in a single transaction. The old values are left in place.
  if (!loaded.has('sv-migrated')) {
    const entries: Entry[] = DATA_KEYS.filter(k => !loaded.has(k) && localStorage.getItem(k) !== null).map(k => [k, localStorage.getItem(k)])
    entries.push(['sv-migrated', new Date().toISOString()])
    await commit(entries)
    for (const [k, v] of entries) loaded.set(k, v!)
  }
  localStorage.setItem('sv-migrated', '1')
  cache = loaded
  const notes = Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!).filter(k => k.startsWith('sv-pending:')).sort()
  for (const note of notes) {
    const entries: Entry[] = JSON.parse(localStorage.getItem(note)!)
    await commit(entries); apply(entries); localStorage.removeItem(note)
  }
  if (typeof BroadcastChannel !== 'undefined' && typeof window !== 'undefined') {
    channel = new BroadcastChannel('studyvault')
    channel.onmessage = e => { apply(e.data); window.dispatchEvent(new Event('storage')) }
  }
  return 'indexeddb'
}
export function closeDb() { db?.close(); channel?.close(); db = null; cache = null; channel = null }
