import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'

type TimerId = ReturnType<typeof setTimeout>
type FakeTimer = { callback: () => void; delay: number; cleared: boolean; fired: boolean }
function feedbackClock() {
  const timers: FakeTimer[] = []
  return {
    timers,
    setTimer(callback: () => void, delay: number): TimerId {
      const timer = { callback, delay, cleared: false, fired: false }
      timers.push(timer)
      return timer as unknown as TimerId
    },
    clearTimer(id: TimerId) { (id as unknown as FakeTimer).cleared = true },
    fire(timer: FakeTimer, stale = false) {
      assert.ok(stale || !timer.cleared, 'only deliberately fired timers may be stale')
      timer.fired = true
      timer.callback()
    },
    active() { return timers.filter(timer => !timer.cleared && !timer.fired) },
  }
}
function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(yes => { resolve = yes })
  return { promise, resolve }
}
const toastSource = (body = 'await toast.hide()') => `exports.default=async()=>{await api.showToast({title:'Ready',message:'Finished',primaryAction:{title:'Open',onAction:async toast=>{${body}}}})}`
const actionEvent = (message: UserRaycastMessage, action: 'primaryAction' | 'secondaryAction' = 'primaryAction'): UserRaycastEvent => ({
  sessionId: message.sessionId, revision: message.revision, kind: 'toastAction', eventId: message[action]!.eventId, toastId: message.toastId!, toastRevision: message.toastRevision!,
})
async function stopped(f: Awaited<ReturnType<typeof commandOwnerFixture>>) {
  const end = performance.now() + 3000
  while (f.owner.liveCommandCount && performance.now() < end) await new Promise(resolve => setTimeout(resolve, 5))
  assert.equal(f.owner.liveCommandCount, 0)
}

test('an idle actionable no-view Toast retires at the fixed thirty-second post-run deadline', { timeout: 15000 }, async t => {
  const clock = feedbackClock(), f = await commandOwnerFixture(t, toastSource(), 'no-view', {}, 'toast-deadline', { feedbackClock: clock })
  void f.open().catch(() => {})
  const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(run.feedbackPending, true)
  const [deadline] = clock.active()
  assert.ok(deadline); assert.equal(deadline.delay, 30_000)
  clock.fire(deadline!)
  assert.deepEqual(f.runtimeMessages.find(message => message.type === 'feedback-expired'), { type: 'feedback-expired', extensionId: run.extensionId, sessionId: run.sessionId, revision: run.revision })
  await f.waitRuntime(message => message.type === 'retired')
  await stopped(f)
  assert.equal(f.runtimeMessages.filter(message => message.type === 'outcome' && message.eventId === 'run').length, 1)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('an accepted action survives a stale interaction deadline, blocks another action, then retires after read and hide', { timeout: 15000 }, async t => {
  const clock = feedbackClock(), read = deferred<unknown>(), began = deferred<void>()
  const f = await commandOwnerFixture(t, toastSource('await api.getApplications(); await toast.hide()'), 'no-view', {}, 'toast-action-deadline', { feedbackClock: clock })
  f.holdApplications(() => { began.resolve(); return read.promise })
  void f.open().catch(() => {})
  await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  const toast = await f.waitRuntime(message => message.type === 'toast')
  const interaction = clock.active().find(timer => timer.delay === 30_000)
  assert.ok(interaction)
  f.owner.send({ webContentsId: 61 }, actionEvent(toast))
  await began.promise
  const actionDeadline = clock.active().find(timer => timer.delay === 60_000)
  assert.ok(actionDeadline)
  clock.fire(interaction!, true)
  assert.equal(f.owner.liveCommandCount, 1, 'a stale interaction timer cannot revoke an accepted callback')
  assert.throws(() => f.owner.send({ webContentsId: 61 }, actionEvent(toast)), /busy|stale/i)
  read.resolve([])
  await f.waitRuntime(message => message.type === 'retired')
  await stopped(f)
  assert.equal(actionDeadline!.cleared, true)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('a hung accepted callback is ended at sixty seconds without replaying the run result', { timeout: 15000 }, async t => {
  const clock = feedbackClock(), read = deferred<unknown>(), began = deferred<void>()
  const f = await commandOwnerFixture(t, toastSource('await api.getApplications()'), 'no-view', {}, 'toast-hung-action', { feedbackClock: clock })
  f.holdApplications(() => { began.resolve(); return read.promise })
  void f.open().catch(() => {})
  await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  const toast = await f.waitRuntime(message => message.type === 'toast')
  f.owner.send({ webContentsId: 61 }, actionEvent(toast)); await began.promise
  const deadline = clock.active().find(timer => timer.delay === 60_000)
  assert.ok(deadline); assert.equal(deadline.delay, 60_000)
  clock.fire(deadline!)
  await f.waitRuntime(message => message.type === 'error' && message.message === 'Toast action timed out')
  await stopped(f)
  assert.equal(f.runtimeMessages.filter(message => message.type === 'outcome' && message.eventId === 'run').length, 1)
  assert.equal(f.errors.length, 1); assert.match(f.errors[0]!, /Toast action timed out/); assert.equal(f.nativeCalls(), 0)
  read.resolve([])
})

test('closing clears both deadlines and a deliberately fired stale callback cannot affect a replacement session', { timeout: 20000 }, async t => {
  const clock = feedbackClock(), read = deferred<unknown>(), began = deferred<void>()
  const f = await commandOwnerFixture(t, toastSource('await api.getApplications()'), 'no-view', {}, 'toast-close-deadline', { feedbackClock: clock })
  f.holdApplications(() => { began.resolve(); return read.promise })
  void f.open().catch(() => {})
  await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  const toast = await f.waitRuntime(message => message.type === 'toast')
  const interaction = clock.active().find(timer => timer.delay === 30_000)!
  f.owner.send({ webContentsId: 61 }, actionEvent(toast)); await began.promise
  const action = clock.active().find(timer => timer.delay === 60_000)!
  await f.owner.closeOwner({ webContentsId: 61 })
  assert.equal(interaction.cleared, true); assert.equal(action.cleared, true)
  await stopped(f)
  read.resolve([])

  // Reuse the owner for a fresh invocation, then exercise both old callbacks after cleanup.
  void f.open().catch(() => {})
  const replacement = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run' && message.sessionId !== toast.sessionId)
  assert.equal(replacement.feedbackPending, true)
  clock.fire(interaction, true); clock.fire(action, true)
  assert.equal(f.owner.liveCommandCount, 1)
  assert.equal(f.runtimeMessages.filter(message => message.type === 'retired' && message.sessionId === replacement.sessionId).length, 0)
  await f.owner.closeOwner({ webContentsId: 61 }); await stopped(f)
  assert.equal(f.nativeCalls(), 0)
})

test('hiding clears the action timer; background stays silent and passive feedback keeps its fixed window', { timeout: 20000 }, async t => {
  const clock = feedbackClock(), f = await commandOwnerFixture(t, toastSource(), 'no-view', {}, 'toast-hide-deadline', { feedbackClock: clock })
  void f.open().catch(() => {})
  await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  const toast = await f.waitRuntime(message => message.type === 'toast')
  f.owner.send({ webContentsId: 61 }, actionEvent(toast))
  const actionTimer = clock.active().find(timer => timer.delay === 60_000)
  assert.ok(actionTimer)
  await f.waitRuntime(message => message.type === 'retired')
  assert.equal(actionTimer!.cleared, true)
  await stopped(f)

  const backgroundClock = feedbackClock(), background = await commandOwnerFixture(t, toastSource(), 'no-view', {}, 'toast-background-deadline', { feedbackClock: backgroundClock })
  await background.owner.start({ webContentsId: 61 }, { launchType: 'background', arguments: {} })
  await background.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  await stopped(background)
  assert.deepEqual(backgroundClock.active(), [])

  const noActionsClock = feedbackClock(), noActions = await commandOwnerFixture(t, `exports.default=async()=>{await api.showToast({title:'Done'})}`, 'no-view', {}, 'toast-no-action-deadline', { feedbackClock: noActionsClock })
  void noActions.open().catch(() => {})
  const ordinary = await noActions.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(ordinary.feedbackPending, true)
  const [passiveDeadline] = noActionsClock.active()
  assert.ok(passiveDeadline); assert.equal(passiveDeadline.delay, 30_000)
  noActionsClock.fire(passiveDeadline)
  await noActions.waitRuntime(message => message.type === 'retired')
  await stopped(noActions)
  assert.deepEqual(noActionsClock.active(), [])
})

test('a stale cleared action timer cannot erase custody of the next accepted action deadline', { timeout: 15000 }, async t => {
  const clock = feedbackClock(), read = deferred<unknown>(), began = deferred<void>()
  const source = `exports.default=async()=>{await api.showToast({title:'Ready',primaryAction:{title:'Record',onAction:async()=>api.updateCommandMetadata({subtitle:'First Action Finished'})},secondaryAction:{title:'Wait',onAction:async()=>api.getApplications()}})}`
  const f = await commandOwnerFixture(t, source, 'no-view', {}, 'toast-action-replacement', { feedbackClock: clock })
  f.holdApplications(() => { began.resolve(); return read.promise })
  void f.open().catch(() => {})
  await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  const toast = await f.waitRuntime(message => message.type === 'toast')
  f.owner.send({ webContentsId: 61 }, actionEvent(toast, 'primaryAction'))
  await f.wait(message => message.type === 'metadata' && message.subtitle === 'First Action Finished')
  await f.waitRuntime(message => message.type === 'outcome' && message.eventId === toast.primaryAction!.eventId)
  const firstDeadline = clock.timers.find(timer => timer.delay === 60_000)
  assert.ok(firstDeadline); assert.equal(firstDeadline!.cleared, true)
  f.owner.send({ webContentsId: 61 }, actionEvent(toast, 'secondaryAction'))
  await began.promise
  const secondDeadline = clock.active().find(timer => timer.delay === 60_000)
  assert.ok(secondDeadline)
  clock.fire(firstDeadline!, true)
  await f.owner.closeOwner({ webContentsId: 61 })
  assert.equal(secondDeadline!.cleared, true, 'closing must still clear the current action deadline')
  await stopped(f); read.resolve([])
  assert.equal(f.runtimeMessages.filter(message => message.type === 'outcome' && message.eventId === 'run').length, 1)
  assert.equal(f.nativeCalls(), 0)
})

test('Toast updates and completed callbacks do not renew the post-run interaction window', { timeout: 15000 }, async t => {
  const clock = feedbackClock()
  const source = `let calls=0;exports.default=async()=>{await api.showToast({title:'Ready',primaryAction:{title:'Update',onAction:async toast=>{toast.title='Updated '+(++calls);await api.updateCommandMetadata({subtitle:'Call '+calls})}}})}`
  const f = await commandOwnerFixture(t, source, 'no-view', {}, 'toast-fixed-window', { feedbackClock: clock })
  await f.open(); await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  let toast = await f.waitRuntime(message => message.type === 'toast')
  const interaction = clock.active().find(timer => timer.delay === 30_000)!
  assert.ok(interaction)
  for (let call = 1; call <= 2; call++) {
    f.owner.send({ webContentsId: 61 }, actionEvent(toast))
    await f.waitRuntime(message => message.type === 'outcome' && message.eventId === toast.primaryAction!.eventId)
    toast = await f.waitRuntime(message => message.type === 'toast' && message.title === `Updated ${call}`)
    assert.equal(clock.timers.filter(timer => timer.delay === 30_000).length, 1)
    assert.deepEqual(clock.active(), [interaction])
  }
  clock.fire(interaction); await f.waitRuntime(message => message.type === 'retired'); await stopped(f)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('removing the final callback keeps its visible Toast dismissible until confirmed removal', { timeout: 15000 }, async t => {
  const clock = feedbackClock(), f = await commandOwnerFixture(t, toastSource('toast.primaryAction=undefined'), 'no-view', {}, 'toast-remove-action', { feedbackClock: clock })
  await f.open(); await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  const toast = await f.waitRuntime(message => message.type === 'toast'), interaction = clock.active().find(timer => timer.delay === 30_000)!
  f.owner.send({ webContentsId: 61 }, actionEvent(toast))
  const update = await f.waitRuntime(message => message.type === 'toast' && message.toastOperation === 'update')
  assert.equal(update.primaryAction, undefined)
  await f.waitRuntime(message => message.type === 'outcome' && message.eventId === toast.primaryAction!.eventId)
  assert.equal(f.runtimeMessages.some(message => message.type === 'retired'), false)
  assert.deepEqual(clock.active(), [interaction])
  f.owner.send({ webContentsId: 61 }, { sessionId: update.sessionId, revision: update.revision, eventId: 'toast-dismiss', kind: 'toastDismiss', toastId: update.toastId!, toastRevision: update.toastRevision! })
  await f.waitRuntime(message => message.type === 'toast-dismissed' && message.disposition === 'dismissed')
  await f.waitRuntime(message => message.type === 'retired'); await stopped(f)
  assert.equal(interaction.cleared, true); assert.deepEqual(clock.active(), [])
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})
