import { useEffect, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './client'
import { autoSync } from './syncState'

const field = 'mt-1 w-full rounded-lg border border-(--line) bg-(--bg) px-3 py-2'
const main = 'rounded-lg bg-(--accent) px-4 py-2 text-white disabled:opacity-50'
const back = () => location.origin + location.pathname

export function AuthForm() {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (mode === 'register' && password.length < 8) return setMessage('Use at least 8 characters for the password.')
    setBusy(true); setMessage('')
    try {
      const { error } = mode === 'login' ? await supabase!.auth.signInWithPassword({ email, password })
        : mode === 'register' ? await supabase!.auth.signUp({ email, password, options: { emailRedirectTo: back() } })
        : await supabase!.auth.resetPasswordForEmail(email, { redirectTo: back() + '?reset=1' })
      if (error) setMessage(error.message)
      else if (mode === 'register') setMessage('Check your email and open the link in this browser to verify your account.')
      else if (mode === 'forgot') setMessage('If an account exists, a reset link has been sent. Open it in this browser.')
    } catch { setMessage('Network error. Check your internet and try again.') }
    setBusy(false)
  }
  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="flex flex-wrap gap-3">
        {([['login', 'Log in'], ['register', 'Register'], ['forgot', 'Forgot password']] as const).map(([m, l]) => <button type="button" key={m} aria-pressed={mode === m} onClick={() => { setMode(m); setMessage('') }} className={mode === m ? 'font-semibold text-(--accent)' : 'text-(--muted)'}>{l}</button>)}
      </div>
      <label className="block">Email<input type="email" required autoComplete="email" className={field} value={email} onChange={e => setEmail(e.target.value)} /></label>
      {mode !== 'forgot' && <label className="block">Password<input type="password" required autoComplete={mode === 'login' ? 'current-password' : 'new-password'} className={field} value={password} onChange={e => setPassword(e.target.value)} /></label>}
      <button className={main} disabled={busy}>{mode === 'login' ? 'Sign in' : mode === 'register' ? 'Create account' : 'Send reset link'}</button>
      <p role="alert">{message}</p>
    </form>
  )
}

function NewPassword({ done }: { done: () => void }) {
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')
  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (password.length < 8) return setMessage('Use at least 8 characters.')
    const { error } = await supabase!.auth.updateUser({ password })
    if (error) return setMessage(error.message)
    history.replaceState(null, '', back()); done()
  }
  return (
    <form onSubmit={save} className="space-y-3">
      <h1 className="text-xl font-bold">Set a new password</h1>
      <label className="block">New password<input type="password" autoComplete="new-password" className={field} value={password} onChange={e => setPassword(e.target.value)} /></label>
      <button className={main}>Save password</button>
      <p role="alert">{message}</p>
    </form>
  )
}

const box = (child: ReactNode) => <main className="mx-auto max-w-md p-4 pt-16"><div className="panel">{child}</div></main>

// The app stays open without an account. Once a device is linked, logging out locks it to that account.
export default function AuthGate({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [recovery, setRecovery] = useState(() => new URLSearchParams(location.search).has('reset'))
  const [ready, setReady] = useState(!supabase)
  useEffect(() => {
    if (!supabase) return
    const { data } = supabase.auth.onAuthStateChange((event, s) => {
      if (event === 'PASSWORD_RECOVERY') setRecovery(true)
      if (s) localStorage.removeItem('sv-locked')
      setSession(s); setReady(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  const owner = localStorage.getItem('sv-sync-owner')
  const mine = !!session && (!owner || owner === session.user.id)
  useEffect(() => (mine ? autoSync() : undefined), [mine, session?.user.id])

  if (!supabase) return children
  if (!ready) return box(<p role="status">Loading…</p>)
  if (recovery && session) return box(<NewPassword done={() => setRecovery(false)} />)
  if (session && !mine) return box(<><p className="mb-3">This device holds data belonging to another account, so it cannot be opened with this one. Nothing has been uploaded or changed.</p><button className={main} onClick={() => supabase!.auth.signOut({ scope: 'local' })}>Log out</button></>)
  if (!session && localStorage.getItem('sv-locked')) return box(<><h1 className="mb-3 text-xl font-bold">Sign in to open StudyVault</h1><AuthForm /></>)
  return children
}
