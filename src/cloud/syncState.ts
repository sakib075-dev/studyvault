import { useSyncExternalStore } from 'react'
import { localData } from '../data/syncLocal'
import { removals, preview, sync, type Item } from '../data/sync'
import { cloud } from './client'

type State = { status: 'Not connected' | 'Syncing' | 'Synced' | 'Offline' | 'Error'; message: string; conflicts: Item[] }
let state: State = { status: 'Not connected', message: '', conflicts: [] }
const listeners = new Set<() => void>()
const set = (s: Partial<State>) => { state = { ...state, ...s }; listeners.forEach(f => f()) }
export const useSync = () => useSyncExternalStore(f => { listeners.add(f); return () => { listeners.delete(f) } }, () => state)
export const lastSync = () => Number(localStorage.getItem('sv-last-sync')) || 0

let busy = false
export async function runSync(choices: Record<string, 'local' | 'cloud'> = {}, allowRemovals = false) {
  if (busy) return
  if (!navigator.onLine) return set({ status: 'Offline', message: 'Changes are saved on this device and will sync later.' })
  busy = true
  set({ status: 'Syncing', message: '' })
  try {
    const work = () => sync(cloud, localData, choices, allowRemovals)
    const r = navigator.locks ? await navigator.locks.request('sv-sync', work) : await work()
    localStorage.setItem('sv-last-sync', String(Date.now()))
    set({ conflicts: r.conflicts, status: r.conflicts.length || r.retry ? 'Error' : 'Synced', message: r.conflicts.length ? `${r.conflicts.length} item(s) changed in two places. Choose which to keep.` : r.retry ? 'Some items changed during sync. Press Sync now again.' : `Uploaded ${r.uploaded}, downloaded ${r.downloaded}.` })
  } catch (e) {
    set({ status: navigator.onLine ? 'Error' : 'Offline', message: `Not synced. Your data is still on this device. ${e instanceof Error ? e.message : ''}` })
  } finally { busy = false }
}
export async function check() {
  const p = await preview(cloud, localData)
  return { upload: p.push.length, download: p.pull.length, same: p.same, conflicts: p.conflicts.length, removals: removals(p) }
}

// Runs while signed in, after the first sync was confirmed. Paused while a dialog is open.
export function autoSync() {
  const go = () => { if (localStorage.getItem('sv-sync-on') && !document.querySelector('dialog[open]')) void runSync() }
  const offline = () => set({ status: 'Offline', message: 'Changes are saved on this device and will sync later.' })
  go()
  const timer = setInterval(go, 30000)
  addEventListener('online', go); addEventListener('offline', offline); document.addEventListener('visibilitychange', go)
  return () => { clearInterval(timer); removeEventListener('online', go); removeEventListener('offline', offline); document.removeEventListener('visibilitychange', go); set({ status: 'Not connected', message: '', conflicts: [] }) }
}
