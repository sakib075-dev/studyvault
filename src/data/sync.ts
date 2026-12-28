// Three-way sync: this device, the cloud, and the state both had at the last sync ("base").
export const TABLES = ['subjects', 'study_sessions', 'study_goals', 'tasks', 'notes', 'user_settings'] as const
export type Table = (typeof TABLES)[number]
export type Row = { id: string; data: unknown; rev: number; deleted: boolean }
export type Cloud = {
  pull(table: Table): Promise<Row[]>
  // data null marks the row deleted. Returns the new rev, or null if the row changed meanwhile.
  push(table: Table, id: string, data: unknown, expectedRev: number | null): Promise<number | null>
}
export type Snapshot = { rows: Record<Table, Map<string, unknown>>; pristineSubjects: boolean }
export type Change = { table: Table; id: string; data: unknown }
export type Local = { read(): Snapshot; apply(changes: Change[], base: Base): void; loadBase(): Base }
export type Base = Record<string, { hash: string; rev: number }>
export type Item = { key: string; table: Table; id: string; local: unknown; cloud: unknown; rev: number | null }
export type Plan = { push: Item[]; pull: Item[]; conflicts: Item[]; same: number; base: Base }

// Key order does not matter, because the database may return keys in another order.
export function hash(v: unknown): string {
  if (v === undefined || v === null) return ''
  if (Array.isArray(v)) return `[${v.map(hash).join(',')}]`
  if (typeof v === 'object') return `{${Object.keys(v).sort().filter(k => (v as any)[k] !== undefined).map(k => `${JSON.stringify(k)}:${hash((v as any)[k])}`).join(',')}}`
  return JSON.stringify(v)
}

export function plan(snap: Snapshot, remote: Record<Table, Row[]>, base: Base): Plan {
  const out: Plan = { push: [], pull: [], conflicts: [], same: 0, base: { ...base } }
  for (const table of TABLES) {
    const cloud = new Map(remote[table].map(r => [r.id, r]))
    const ids = new Set([...snap.rows[table].keys(), ...cloud.keys()])
    for (const id of ids) {
      const key = `${table}/${id}`, local = snap.rows[table].get(id), row = cloud.get(id)
      // Deletions are kept as marked rows. A row that is simply missing is not a deletion.
      const b = row ? base[key] : undefined
      const l = hash(local), r = row && !row.deleted ? hash(row.data) : ''
      const item: Item = { key, table, id, local: local ?? null, cloud: row && !row.deleted ? row.data : null, rev: row?.rev ?? null }
      if (l === r) { if (row) out.base[key] = { hash: r, rev: row.rev }; if (l) out.same++; continue }
      const localChanged = b ? l !== b.hash : l !== ''
      const cloudChanged = !!row && (!b || row.rev !== b.rev)
      if (table === 'subjects' && snap.pristineSubjects && !b && row) out.pull.push(item)
      else if (localChanged && cloudChanged) out.conflicts.push(item)
      else if (localChanged) out.push.push(item)
      else out.pull.push(item)
    }
  }
  return out
}

export async function preview(cloud: Cloud, local: Local) {
  const rows = await Promise.all(TABLES.map(t => cloud.pull(t)))
  const remote = Object.fromEntries(TABLES.map((t, i) => [t, rows[i]])) as Record<Table, Row[]>
  return plan(local.read(), remote, local.loadBase())
}
export const removals = (p: Plan) => p.push.filter(i => i.local === null).length + p.pull.filter(i => i.cloud === null).length

// Conflicts without a choice are left untouched on both sides.
export async function sync(cloud: Cloud, local: Local, choices: Record<string, 'local' | 'cloud'> = {}, allowRemovals = false) {
  const p = await preview(cloud, local)
  if (!allowRemovals && removals(p) > 10) throw new Error('This sync would delete more than 10 items. Review it with "Check differences".')
  const push = [...p.push, ...p.conflicts.filter(i => choices[i.key] === 'local')]
  const pull = [...p.pull, ...p.conflicts.filter(i => choices[i.key] === 'cloud')]
  let retry = 0
  for (const i of push) {
    const rev = await cloud.push(i.table, i.id, i.local, i.rev)
    if (rev === null) retry++
    else p.base[i.key] = { hash: hash(i.local), rev }
  }
  // Read again: something may have been edited here while the network was busy.
  const now = local.read()
  const changes: Change[] = []
  for (const i of pull) {
    if (hash(now.rows[i.table].get(i.id)) !== hash(i.local)) { retry++; continue }
    changes.push({ table: i.table, id: i.id, data: i.cloud })
    p.base[i.key] = { hash: hash(i.cloud), rev: i.rev! }
  }
  local.apply(changes, p.base)
  return { uploaded: push.length, downloaded: changes.length, conflicts: p.conflicts.filter(i => !choices[i.key]), retry }
}
