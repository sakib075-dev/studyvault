import { lazy, Suspense, useEffect, useState } from 'react'
import { Menu, Moon, Sun, X } from 'lucide-react'
import { pages } from './pages'
const Analytics = lazy(() => import('./analytics/Analytics'))
const Tasks = lazy(() => import('./tasks/Tasks'))
const Notes = lazy(() => import('./notes/Notes'))
const Settings = lazy(() => import('./settings/Settings'))
const History = lazy(() => import('./history/History'))
const Calendar = lazy(() => import('./calendar/Calendar'))
const Goals = lazy(() => import('./goals/Goals'))
const Subjects = lazy(() => import('./subjects/Subjects'))
import Timer from './timer/Timer'
import Dashboard from './dashboard/Dashboard'
import ProfileMenu from './ProfileMenu'

const current = () => pages.find(p => p.id === location.hash.slice(1).split('/')[0]) ?? pages[0]
const savedTheme = () => { try { return localStorage.getItem('sv-theme') ?? 'dark' } catch { return 'dark' } }

export default function App() {
  const [page, setPage] = useState(current)
  const [theme, setTheme] = useState(savedTheme)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const change = () => { setPage(current()); setOpen(false) }
    addEventListener('hashchange', change)
    return () => removeEventListener('hashchange', change)
  }, [])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try { localStorage.setItem('sv-theme', theme) } catch { /* storage blocked */ }
  }, [theme])

  const link = (p: (typeof pages)[number]) => (
    <a key={p.id} href={'#' + p.id} onClick={() => setOpen(false)} aria-current={p.id === page.id ? 'page' : undefined}
      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 ${p.id === page.id ? 'bg-(--accent) text-white' : 'text-(--muted)'}`}>
      <p.icon size={18} /> {p.label}
    </a>
  )

  return (
    <div className="min-h-screen md:pl-60">
      {open && <div className="fixed inset-0 z-20 bg-black/50 md:hidden" onClick={() => setOpen(false)} />}
      <aside className={`${open ? 'block' : 'hidden'} md:block fixed inset-y-0 left-0 z-30 w-60 overflow-y-auto border-r border-(--line) bg-(--panel) p-3`}>
        <div className="flex items-center justify-between px-3 py-3 text-xl font-bold">
          StudyVault
          <button className="md:hidden" onClick={() => setOpen(false)} aria-label="Close menu"><X /></button>
        </div>
        <nav className="space-y-1">{pages.map(link)}</nav>
      </aside>

      <header className="sticky top-0 z-10 flex items-center gap-3 border-b border-(--line) bg-(--bg) px-4 py-3">
        <button className="md:hidden" onClick={() => setOpen(true)} aria-label="Open menu"><Menu /></button>
        <h1 className="flex-1 text-lg font-semibold">{page.label}</h1>
        <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
          aria-label={theme === 'dark' ? 'Use light mode' : 'Use dark mode'}>
          {theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
        </button>
        <ProfileMenu />
      </header>

      <main className="mx-auto max-w-5xl p-4 pb-24 md:p-8">
        {page.id === 'dashboard' ? <Dashboard /> : page.id === 'timer' ? <Timer /> : page.id === 'settings' ? <Suspense fallback={<p role="status">Loading…</p>}><Settings /></Suspense> : page.id === 'tasks' || page.id === 'notes' ? <Suspense fallback={<p role="status">Loading…</p>}>{page.id === 'tasks' ? <Tasks /> : <Notes />}</Suspense> : page.id === 'analytics' ? <Suspense fallback={<p role="status">Loading…</p>}><Analytics /></Suspense> : page.id === 'history' || page.id === 'calendar' || page.id === 'goals' ? <Suspense fallback={<p role="status">Loading…</p>}>{page.id === 'history' ? <History /> : page.id === 'calendar' ? <Calendar /> : <Goals />}</Suspense> : page.id === 'subjects' ? <Suspense fallback={<p role="status">Loading…</p>}><Subjects /></Suspense> : (
          <section className="panel">
            <h2 className="font-semibold">{page.label} is not built yet</h2>
            <p className="text-(--muted)">It arrives in Phase {page.phase}.</p>
          </section>
        )}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-10 flex justify-around border-t border-(--line) bg-(--panel) text-xs md:hidden">
        {pages.slice(0, 4).map(p => (
          <a key={p.id} href={'#' + p.id} className={`flex flex-col items-center p-2 ${p.id === page.id ? 'text-(--accent)' : 'text-(--muted)'}`}>
            <p.icon size={20} />{p.label}
          </a>
        ))}
        <button onClick={() => setOpen(true)} className="flex flex-col items-center p-2 text-(--muted)"><Menu size={20} />More</button>
      </nav>
    </div>
  )
}
