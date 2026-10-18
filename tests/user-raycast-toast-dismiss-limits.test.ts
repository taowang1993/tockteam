import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'
import type { UserRaycastFeedbackClock } from '../src/user-raycast-toast-contract.ts'

type TimerId = ReturnType<typeof setTimeout>
type FakeTimer = { callback: () => void; delay: number; cleared: boolean; fired: boolean }
function feedbackClock(): { timers: FakeTimer[]; clock: UserRaycastFeedbackClock; fire(timer: FakeTimer): void } {
  const timers: FakeTimer[] = []
  return {
    timers,
    clock: {
      setTimer(callback, delay) { const timer = { callback, delay, cleared: false, fired: false }; timers.push(timer); return timer as unknown as TimerId },
      clearTimer(id) { (id as unknown as FakeTimer).cleared = true },
    },
    fire(timer) { timer.fired = true; timer.callback() },
  }
}
const dismiss = (frame: UserRaycastMessage): UserRaycastEvent => ({
  sessionId: frame.sessionId, revision: frame.revision, eventId: 'toast-dismiss', kind: 'toastDismiss', toastId: frame.toastId!, toastRevision: frame.toastRevision!,
})
async function stopped(f: Awaited<ReturnType<typeof commandOwnerFixture>>) {
  const end = performance.now() + 3000
  while (f.owner.liveCommandCount && performance.now() < end) await new Promise(resolve => setTimeout(resolve, 5))
  assert.equal(f.owner.liveCommandCount, 0)
}

test('manual dismissal retires a completed no-view Toast and clears its owned timers', { timeout: 15000 }, async t => {
  const clock = feedbackClock()
  const source = `exports.default=async()=>{await api.showToast({title:'Dismiss Me',primaryAction:{title:'Open',onAction:async()=>{}}})}`
  const f = await commandOwnerFixture(t, source, 'no-view', {}, 'toast-dismiss-idle', { feedbackClock: clock.clock })
  await f.open()
  const frame = await f.wait(message => message.type === 'toast' && message.feedbackKind === 'toast' && message.toastOperation === 'show')
  const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(run.feedbackPending, true)
  const interaction = clock.timers.find(timer => timer.delay === 30_000 && !timer.cleared)
  assert.ok(interaction)

  f.owner.send({ webContentsId: 61 }, dismiss(frame))
  const dismissed = await f.wait(message => message.type === 'toast-dismissed' && message.toastId === frame.toastId && message.toastRevision === frame.toastRevision)
  assert.equal(dismissed.disposition, 'dismissed')
  await f.waitRuntime(message => message.type === 'retired')
  await stopped(f)
  assert.equal(interaction!.cleared, true)
  assert.ok(clock.timers.every(timer => timer.cleared), 'dismissal and retirement clear every fake timer')
  assert.equal(f.runtimeMessages.filter(message => message.type === 'outcome' && message.eventId === 'run').length, 1)
  assert.equal(f.runtimeMessages.some(message => message.type === 'error'), false)
  assert.deepEqual(f.errors, [])
  assert.equal(f.nativeCalls(), 0)
})

test('an accepted Toast callback survives dismissal and the post-run expiry until its read completes', { timeout: 15000 }, async t => {
  const clock = feedbackClock(), read = Promise.withResolvers<unknown>(), started = Promise.withResolvers<void>()
  const source = `exports.default=async()=>{await api.showToast({title:'Dismiss While Running',primaryAction:{title:'Read Applications',onAction:async()=>{await api.getApplications();await api.updateCommandMetadata({subtitle:'Callback Completed'})}}})}`
  const f = await commandOwnerFixture(t, source, 'no-view', {}, 'toast-dismiss-running', { feedbackClock: clock.clock })
  f.holdApplications(() => { started.resolve(); return read.promise })
  await f.open()
  const frame = await f.wait(message => message.type === 'toast' && message.feedbackKind === 'toast' && message.toastOperation === 'show')
  const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(run.feedbackPending, true)
  f.owner.send({ webContentsId: 61 }, {
    sessionId: frame.sessionId, revision: frame.revision, kind: 'toastAction', eventId: frame.primaryAction!.eventId,
    toastId: frame.toastId!, toastRevision: frame.toastRevision!,
  })
  await started.promise
  const actionDeadline = clock.timers.find(timer => timer.delay === 60_000 && !timer.cleared)
  const interaction = clock.timers.find(timer => timer.delay === 30_000 && !timer.cleared)
  assert.ok(actionDeadline); assert.ok(interaction)

  f.owner.send({ webContentsId: 61 }, dismiss(frame))
  const dismissed = await f.wait(message => message.type === 'toast-dismissed' && message.toastId === frame.toastId && message.toastRevision === frame.toastRevision)
  assert.equal(dismissed.disposition, 'dismissed')
  assert.equal(clock.timers.find(timer => timer.delay === 10_000 && timer.cleared) !== undefined, true, 'the dismissal acknowledgement clears its deadline')
  assert.equal(f.runtimeMessages.some(message => message.type === 'retired'), false)

  clock.fire(interaction!)
  assert.equal(f.owner.liveCommandCount, 1, 'the accepted callback retains the command after the fixed interaction window expires')
  assert.equal(f.runtimeMessages.some(message => message.type === 'retired'), false)
  read.resolve([])
  const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === frame.primaryAction!.eventId)
  assert.equal(outcome.succeeded, true)
  await f.waitRuntime(message => message.type === 'retired')
  await stopped(f)
  assert.equal(actionDeadline!.cleared, true)
  assert.ok(clock.timers.every(timer => timer.cleared || timer.fired), 'callback completion and retirement leave no pending fake timers')
  assert.equal(f.runtimeMessages.filter(message => message.type === 'outcome' && message.eventId === 'run').length, 1)
  assert.equal(f.runtimeMessages.some(message => message.type === 'error'), false)
  assert.deepEqual(f.errors, [])
  assert.equal(f.nativeCalls(), 0)
})
