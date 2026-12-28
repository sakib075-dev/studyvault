import { test, expect } from 'vitest'
import { elapsed, pause, resume, stop, toSession, clock, type TimerState } from './engine'

const base: TimerState = { id: 'a', mode: 'stopwatch', phase: 'focus', subject: 'English', topic: '', startedAt: 1000, resumedAt: 1000, accumulated: 0, duration: null, stoppedAt: null }

test('paused time is not counted', () => {
  const p = pause(base, 61000)
  expect(elapsed(p, 999999)).toBe(60000)
  expect(elapsed(resume(p, 100000), 130000)).toBe(90000)
})
test('countdown ends at its real end time, even if checked later', () => {
  const t = stop({ ...base, mode: 'countdown', duration: 60000 }, 9999999)
  expect(toSession(t)).toMatchObject({ endTime: 61000, minutes: 1, completed: true })
})
test('early stop is incomplete', () => {
  expect(toSession(stop({ ...base, duration: 60000 }, 31000))).toMatchObject({ minutes: 0.5, completed: false })
})
test('clock format', () => expect(clock(3723999)).toBe('01:02:03'))
