import { dayKey } from '../data/stats'
import type { Session } from '../data/store'

export type Mode = 'stopwatch' | 'countdown' | 'pomodoro'
export type Phase = 'focus' | 'short' | 'long'
export type TimerState = {
  id: string; mode: Mode; phase: Phase; subject: string; subjectId?: string; topic: string
  startedAt: number; resumedAt: number | null; accumulated: number
  duration: number | null; stoppedAt: number | null
}

export function elapsed(t: TimerState, now: number) {
  const ms = t.accumulated + (t.resumedAt === null ? 0 : Math.max(0, now - t.resumedAt))
  return t.duration === null ? ms : Math.min(ms, t.duration)
}
export const pause = (t: TimerState, now: number): TimerState => ({ ...t, accumulated: elapsed(t, now), resumedAt: null })
export const resume = (t: TimerState, now: number): TimerState => ({ ...t, resumedAt: now, stoppedAt: null })
export function stop(t: TimerState, now: number): TimerState {
  // If time ran out while the page was closed, the end is the moment it ran out.
  const end = t.duration !== null && t.resumedAt !== null ? Math.min(now, t.resumedAt + t.duration - t.accumulated) : now
  return { ...pause(t, now), stoppedAt: end }
}
export function toSession(t: TimerState): Session {
  const ms = elapsed(t, t.stoppedAt!)
  return {
    id: t.id, subject: t.subject, subjectId: t.subjectId, topic: t.topic, title: t.topic || t.subject, mode: t.mode,
    date: dayKey(new Date(t.startedAt)), startTime: t.startedAt, endTime: t.stoppedAt!,
    minutes: ms / 60000, completed: t.duration === null || ms >= t.duration,
  }
}
export function clock(ms: number) {
  const s = Math.floor(ms / 1000)
  return [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60].map(n => String(n).padStart(2, '0')).join(':')
}
