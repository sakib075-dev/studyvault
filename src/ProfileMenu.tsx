import { useEffect, useRef } from 'react'
import { CircleUser } from 'lucide-react'
import { useSync } from './cloud/syncState'

export default function ProfileMenu() {
  const ref = useRef<HTMLDetailsElement>(null)
  const { status } = useSync()
  useEffect(() => {
    const close = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === 'Escape' : !ref.current?.contains(e.target as Node)) ref.current?.removeAttribute('open')
    }
    addEventListener('click', close); addEventListener('keydown', close)
    return () => { removeEventListener('click', close); removeEventListener('keydown', close) }
  }, [])
  return (
    <details ref={ref} className="relative">
      <summary className="cursor-pointer list-none" aria-label="Profile menu"><CircleUser size={22} /></summary>
      <div className="panel absolute right-0 mt-3 w-56">
        <p className="text-sm text-(--muted)">Cloud sync: {status}. Manage your account in Settings.</p>
        <a href="#settings" onClick={() => ref.current?.removeAttribute('open')} className="mt-2 block text-(--accent)">Settings</a>
      </div>
    </details>
  )
}
