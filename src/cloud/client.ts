import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Cloud } from '../data/sync'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined

// A secret key skips Row Level Security, so the app refuses to use one.
function isSecret(k: string) {
  if (k.startsWith('sb_secret_')) return true
  try { return JSON.parse(atob(k.split('.')[1].replaceAll('-', '+').replaceAll('_', '/'))).role === 'service_role' } catch { return false }
}
export const configProblem = !url || !key ? 'Supabase is not connected yet.' : isSecret(key) ? 'A secret key is configured. Remove it and use the publishable key.' : ''
export const supabase: SupabaseClient | null = configProblem ? null : createClient(url!, key!, { auth: { flowType: 'pkce' } })

export const cloud: Cloud = {
  async pull(table) {
    const rows = []
    for (let from = 0; ; from += 1000) {
      const { data, error } = await supabase!.from(table).select('id,data,rev,deleted').order('id').range(from, from + 999)
      if (error) throw new Error(error.message)
      rows.push(...data)
      if (data.length < 1000) return rows
    }
  },
  async push(table, id, data, expected) {
    const values = data === null ? { deleted: true } : { data, deleted: false }
    const query = expected === null
      ? supabase!.from(table).insert({ id, ...values }).select('rev')
      : supabase!.from(table).update(values).eq('id', id).eq('rev', expected).select('rev')
    const { data: out, error } = await query
    if (error?.code === '23505') return null
    if (error) throw new Error(error.message)
    return out[0]?.rev ?? null
  },
}
