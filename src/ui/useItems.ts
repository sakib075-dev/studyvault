import { useEffect, useState } from 'react'
import { list, put } from '../data/items'
import { loadSubjects } from '../data/subjects'

export function useItems<T extends { id: string }>(key: string) {
  const read = () => { try { return { items: list<T>(key), broken: false } } catch { return { items: [] as T[], broken: true } } }
  const [state, setState] = useState(read)
  const [error, setError] = useState('')
  useEffect(() => { const sync = () => setState(read()); addEventListener('storage', sync); return () => removeEventListener('storage', sync) }, [])
  function save(id: string, next: T | null) {
    const ok = put(key, id, next)
    setError(ok ? '' : 'Could not save. Your stored data was not changed.')
    setState(read())
    return ok
  }
  return { ...state, error: state.broken ? 'Saved data could not be read. It has not been changed.' : error, save, subjects: loadSubjects() ?? [] }
}
