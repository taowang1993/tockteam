import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createUserRaycastReadinessDeadline } from '../src/user-raycast-readiness-deadline.ts'

function fixture() {
  type Timer = { callback: () => void; delay: number; cleared: boolean }
  const timers: Timer[] = []
  let now = 0, expired = 0
  const deadline = createUserRaycastReadinessDeadline(() => { expired++ }, {
    now: () => now,
    setTimer: (callback, delay) => { const timer = { callback, delay, cleared: false }; timers.push(timer); return timer as unknown as ReturnType<typeof setTimeout> },
    clearTimer: timer => { (timer as unknown as Timer).cleared = true },
  })
  return { deadline, timers, advance: (amount: number) => { now += amount }, expired: () => expired, fire: () => timers.at(-1)!.callback() }
}

test('ordinary startup keeps its original 15 second deadline and completed readiness revokes it', () => {
  const f = fixture(); assert.equal(f.timers[0]!.delay, 15000)
  f.advance(15000); f.fire(); assert.equal(f.expired(), 1); f.fire(); assert.equal(f.expired(), 1)
  const completed = fixture(); completed.deadline.stop(); completed.advance(75000); completed.fire(); assert.equal(completed.expired(), 0)
})

test('an owned question pauses rather than renews the remaining active import budget', () => {
  const f = fixture(); f.advance(3000); f.deadline.begin(); assert.equal(f.timers.at(-1)!.delay, 72000)
  f.advance(10000); f.deadline.end(); assert.equal(f.timers.at(-1)!.delay, 12000)
  f.advance(12000); f.fire(); assert.equal(f.expired(), 1)
})

test('concurrent and successive questions share at most 60 seconds of total startup pause', () => {
  const f = fixture(); f.advance(1000); f.deadline.begin(); f.deadline.begin()
  f.advance(40000); f.deadline.end(); assert.equal(f.timers.at(-1)!.delay, 34000)
  f.advance(10000); f.deadline.end(); assert.equal(f.timers.at(-1)!.delay, 14000)
  f.advance(2000); f.deadline.begin(); assert.equal(f.timers.at(-1)!.delay, 22000)
  f.advance(15000); f.deadline.end(); assert.equal(f.timers.at(-1)!.delay, 7000)
  f.advance(7000); f.fire(); assert.equal(f.expired(), 1)
})

test('a question that never ends cannot extend total startup beyond 75 seconds', () => {
  const f = fixture(); f.advance(5000); f.deadline.begin(); assert.equal(f.timers.at(-1)!.delay, 70000)
  f.advance(70000); f.fire(); assert.equal(f.expired(), 1)
  f.deadline.begin(); f.deadline.end(); assert.equal(f.expired(), 1)
})
