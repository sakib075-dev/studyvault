import { useEffect, useState } from 'react'
import { addSession } from '../data/store'
import { loadSubjects, norm } from '../data/subjects'
import { clock, elapsed, pause, resume, stop, toSession, type Mode, type Phase, type TimerState } from './engine'

const read = <T,>(key: string, fallback: T): T => {
  try { return JSON.parse(localStorage.getItem(key) ?? 'null') ?? fallback } catch { return fallback }
}
const write = (key: string, value: unknown) => {
  try { localStorage.setItem(key, JSON.stringify(value)); return true } catch { return false }
}
const loadTimer = () => read<TimerState | null>('sv-timer', null)
const field = 'mt-1 w-full rounded-lg border border-(--line) bg-(--bg) px-3 py-2 disabled:opacity-60'
const main = 'rounded-lg bg-(--accent) px-5 py-2.5 font-semibold text-white'
const other = 'rounded-lg border border-(--line) px-5 py-2.5'
const chip = (on: boolean) => `rounded-lg px-4 py-2 disabled:opacity-50 ${on ? 'bg-(--accent) text-white' : 'border border-(--line)'}`

export default function Timer() {
  const [timer, setTimer] = useState(loadTimer)
  const [now, setNow] = useState(Date.now)
  const [mode, setMode] = useState<Mode>(timer?.mode ?? 'stopwatch')
  const [phase, setPhase] = useState<Phase>(timer?.phase ?? 'focus')
  const [subjects] = useState(() => loadSubjects() ?? [])
  const idOf = (t: TimerState | null) => t?.subjectId ?? subjects.find(s => norm(s.name) === norm(t?.subject ?? ''))?.id ?? ''
  const [subjectId, setSubjectId] = useState(() => idOf(timer))
  const [topic, setTopic] = useState(timer?.topic ?? '')
  const [mins, setMins] = useState(() => read('sv-durations', { countdown: 30, focus: 25, short: 5, long: 15 }))
  const [message, setMessage] = useState('')
  const [asking, setAsking] = useState(false)

  const isBreak = mode === 'pomodoro' && phase !== 'focus'
  const key = mode === 'countdown' ? 'countdown' : phase
  const running = !!timer && timer.resumedAt !== null
  const stopped = !!timer && timer.stoppedAt !== null

  // Saves the new state only if this tab still holds the same timer as storage.
  function update(next: TimerState | null) {
    const stored = loadTimer()
    if (stored?.id !== (timer?.id ?? next?.id) && (stored || timer)) { setTimer(stored); return setMessage('The timer changed in another tab. Now showing the latest.') }
    if (!write('sv-timer', next)) return setMessage('This browser blocked saving, so nothing changed.')
    setTimer(next); setNow(Date.now()); setAsking(false); setMessage('')
  }

  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 250)
    const sync = () => {
      const t = loadTimer(); setTimer(t)
      if (t) { setMode(t.mode); setPhase(t.phase); setSubjectId(idOf(t)); setTopic(t.topic) }
    }
    addEventListener('storage', sync)
    return () => { clearInterval(tick); removeEventListener('storage', sync) }
  }, [])

  // Finish a countdown or break that has reached its end.
  useEffect(() => {
    if (!timer || timer.stoppedAt !== null || timer.duration === null || elapsed(timer, now) < timer.duration) return
    if (timer.phase === 'focus') update(stop(timer, now))
    else { update(null); setPhase('focus'); setMessage('Break finished. Ready for the next focus session.') }
  }, [timer, now])

  function start() {
    const chosen = loadSubjects()?.find(s => s.id === subjectId && s.active)
    if (!isBreak && !chosen) return setMessage('Choose a subject before starting.')
    const m = mode === 'stopwatch' ? null : mins[key]
    if (m !== null && (!Number.isInteger(m) || m < 1 || m > 1440)) return setMessage('Duration must be 1 to 1440 whole minutes.')
    write('sv-durations', mins)
    const at = Date.now()
    update({ id: `${at}-${Math.random().toString(36).slice(2)}`, mode, phase: mode === 'pomodoro' ? phase : 'focus', subject: chosen?.name ?? '', subjectId: chosen?.id, topic: topic.trim(), startedAt: at, resumedAt: at, accumulated: 0, duration: m === null ? null : m * 60000, stoppedAt: null })
  }

  function save() {
    const t = loadTimer()
    if (!t || t.id !== timer?.id || t.stoppedAt === null) return setTimer(t)
    const session = toSession(t)
    if (!addSession(session)) return setMessage('Could not save. Your timer is kept; please try again.')
    update(null)
    let note = 'Session saved.'
    if (t.mode === 'pomodoro' && session.completed) {
      const done = read('sv-pomodoros', 0) + 1
      write('sv-pomodoros', done)
      const next = done % 4 === 0 ? 'long' : 'short'
      setPhase(next); note += ` Pomodoro ${done} done. Time for a ${next} break.`
    }
    setMessage(note)
  }

  const spent = timer ? elapsed(timer, now) : 0
  const length = timer ? timer.duration : mode === 'stopwatch' ? null : mins[key] * 60000
  const shown = length === null ? spent : Math.ceil((length - spent) / 1000) * 1000
  const part = length ? Math.min(spent / length, 1) : 0

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <div className="flex flex-wrap justify-center gap-2">
        {(['stopwatch', 'countdown', 'pomodoro'] as const).map(m => (
          <button key={m} disabled={!!timer} onClick={() => { setMode(m); setPhase('focus') }} aria-pressed={mode === m} className={`capitalize ${chip(mode === m)}`}>{m}</button>
        ))}
      </div>
      {mode === 'pomodoro' && (
        <div className="flex flex-wrap justify-center gap-2 text-sm">
          {([['focus', 'Focus'], ['short', 'Short break'], ['long', 'Long break']] as const).map(([p, label]) => (
            <button key={p} disabled={!!timer} onClick={() => setPhase(p)} aria-pressed={phase === p} className={chip(phase === p)}>{label}</button>
          ))}
        </div>
      )}

      <section className="panel text-center">
        <div className="relative mx-auto aspect-square w-full max-w-72">
          <svg viewBox="0 0 100 100" className="-rotate-90" aria-hidden="true">
            <circle cx="50" cy="50" r="46" fill="none" stroke="var(--line)" strokeWidth="3" />
            <circle cx="50" cy="50" r="46" fill="none" stroke="var(--accent)" strokeWidth="3" pathLength="1" strokeDasharray="1" strokeDashoffset={1 - part} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <p role="timer" className="text-4xl font-bold tabular-nums sm:text-5xl">{clock(shown)}</p>
            <p className="text-(--muted)">{stopped ? 'Stopped' : running ? 'Running' : timer ? 'Paused' : 'Ready'}</p>
          </div>
        </div>

        {stopped ? (
          <div className="mt-4">
            <p className="mb-3">{asking ? 'Discard this time? It cannot be recovered.' : `Save ${clock(spent)} of ${timer.subject}?`}</p>
            <div className="flex flex-wrap justify-center gap-2">
              {asking ? (<>
                <button className={main} onClick={() => update(null)}>Yes, discard</button>
                <button className={other} onClick={() => setAsking(false)}>Keep it</button>
              </>) : (<>
                {spent >= 1000 && <button className={main} onClick={save}>Save session</button>}
                {(timer.duration === null || spent < timer.duration) && <button className={other} onClick={() => update(resume(timer, Date.now()))}>Resume</button>}
                <button className={other} onClick={() => setAsking(true)}>Discard</button>
              </>)}
            </div>
          </div>
        ) : (
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {!timer && <button className={main} onClick={start}>Start</button>}
            {running && <button className={main} onClick={() => update(pause(timer, Date.now()))}>Pause</button>}
            {timer && !running && <button className={main} onClick={() => update(resume(timer, Date.now()))}>Resume</button>}
            {timer && timer.phase === 'focus' && <button className={other} onClick={() => update(stop(timer, Date.now()))}>Stop</button>}
            {timer && <button className={other} onClick={() => asking ? update(null) : setAsking(true)}>{asking ? 'Confirm reset' : 'Reset'}</button>}
          </div>
        )}
        <p role="status" className="mt-3 text-(--muted)">{message}</p>
      </section>

      <section className="panel space-y-3">
        <label className="block">Subject
          <select className={field} value={subjectId} disabled={!!timer} onChange={e => { setSubjectId(e.target.value); setMessage('') }}>
            <option value="">Choose a subject</option>
            {subjects.filter(s => s.active || s.id === subjectId).map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
            {timer && !subjects.some(s => s.id === subjectId) && <option value={subjectId}>{timer.subject || 'No subject'}</option>}
          </select>
        </label>
        <a href="#subjects" className="text-(--accent)">Manage subjects</a>
        <label className="block">Topic or chapter (optional)<input className={field} value={topic} maxLength={100} disabled={!!timer} onChange={e => setTopic(e.target.value)} /></label>
        {mode !== 'stopwatch' && (
          <label className="block">Duration (minutes)<input type="number" min={1} max={1440} className={field} value={mins[key] || ''} disabled={!!timer} onChange={e => setMins({ ...mins, [key]: Number(e.target.value) })} /></label>
        )}
      </section>
    </div>
  )
}
