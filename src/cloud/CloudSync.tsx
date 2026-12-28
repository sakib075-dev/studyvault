import { useEffect, useState } from 'react'
import type { User } from '@supabase/supabase-js'
import { createBackup } from '../data/backup'
import { main, other } from '../history/SessionList'
import { AuthForm } from './Auth'
import { configProblem, supabase } from './client'
import { check, lastSync, runSync, useSync } from './syncState'

const describe = (v: unknown) => v === null ? 'Deleted' : Object.entries((v as any).value ?? v).filter(([k, x]) => !['id', 'createdAt'].includes(k) && x !== '').map(([k, x]) => `${k}: ${typeof x === 'object' ? JSON.stringify(x) : x}`).join(', ').slice(0, 300)

export default function CloudSync() {
  const [user, setUser] = useState<User | null>(null)
  const [plan, setPlan] = useState<Awaited<ReturnType<typeof check>> | null>(null)
  const [message, setMessage] = useState('')
  const { status, message: detail, conflicts } = useSync()
  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((_, s) => setUser(s?.user ?? null))
    return () => data.subscription.unsubscribe()
  }, [])

  if (!supabase) return (
    <section className="panel">
      <h2 className="font-semibold">Cloud Sync</h2>
      <p>{configProblem}</p>
      <p className="text-sm text-(--muted)">To connect Supabase, follow SUPABASE_SETUP.md in the project folder. Your data stays on this device until then.</p>
    </section>
  )
  async function review() {
    setMessage('Comparing…')
    try { setPlan(await check()); setMessage('') } catch (e) { setMessage(`Could not reach the cloud. ${e instanceof Error ? e.message : ''}`) }
  }
  async function confirm() {
    localStorage.setItem('sv-sync-owner', user!.id); localStorage.setItem('sv-sync-on', '1')
    setPlan(null); await runSync({}, true)
  }
  async function logout() {
    const { error } = await supabase!.auth.signOut({ scope: 'local' })
    if (error) return setMessage('Could not log out. Check your internet and try again.')
    if (localStorage.getItem('sv-sync-owner')) { localStorage.setItem('sv-locked', '1'); location.reload() }
  }
  function backup() {
    try {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([JSON.stringify(createBackup())], { type: 'application/json' }))
      a.download = `studyvault-backup-before-sync-${Date.now()}.json`; a.click()
    } catch { setMessage('Backup failed. Do not sync until this is fixed.') }
  }
  const on = !!localStorage.getItem('sv-sync-on')

  return (
    <section className="panel space-y-3">
      <h2 className="font-semibold">Cloud Sync</h2>
      {!user ? <AuthForm /> : (<>
        <p className="break-words">Account: {user.email} ({user.email_confirmed_at ? 'email verified' : 'email not verified'})</p>
        <p role="status">Status: <strong>{status}</strong>. {detail}</p>
        <p>Last sync: {lastSync() ? new Date(lastSync()).toLocaleString('en-GB') : 'never'}</p>
        <p>Cloud backup: {!on ? 'not started' : conflicts.length ? 'incomplete, conflicts waiting' : status === 'Synced' ? 'up to date at the last sync' : 'may be behind'}</p>
        <div className="flex flex-wrap gap-2">
          {on && <button className={main} disabled={status === 'Syncing'} onClick={() => runSync()}>Sync now</button>}
          <button className={on ? other : main} onClick={review}>Check differences</button>
          <button className={other} onClick={logout}>Log out</button>
        </div>
        {plan && (
          <div className="space-y-2 rounded-lg border border-(--line) p-3">
            <p>Upload {plan.upload}, download {plan.download}, already the same {plan.same}, conflicts {plan.conflicts}. Deletions included: {plan.removals}.</p>
            <p>Download a JSON backup before the first sync.</p>
            <div className="flex flex-wrap gap-2">
              <button className={other} onClick={backup}>Download JSON backup</button>
              <button className={main} onClick={confirm}>Confirm and sync</button>
              <button className={other} onClick={() => setPlan(null)}>Cancel</button>
            </div>
          </div>
        )}
        {conflicts.map(c => (
          <div key={c.key} className="rounded-lg border border-(--line) p-3 break-words">
            <p className="font-semibold">Conflict: {c.table.replaceAll('_', ' ')}</p>
            <p className="text-sm">This device: {describe(c.local)}</p>
            <p className="text-sm">Cloud: {describe(c.cloud)}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button className={other} onClick={() => runSync({ [c.key]: 'local' })}>Keep this device</button>
              <button className={other} onClick={() => runSync({ [c.key]: 'cloud' })}>Keep cloud</button>
            </div>
          </div>
        ))}
      </>)}
      <p role="alert">{message}</p>
    </section>
  )
}
