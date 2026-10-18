import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'

const action = (toast: UserRaycastMessage): UserRaycastEvent => ({ sessionId: toast.sessionId, revision: toast.revision, eventId: toast.primaryAction!.eventId, kind: 'toastAction', toastId: toast.toastId!, toastRevision: toast.toastRevision! })
async function stopped(f: Awaited<ReturnType<typeof commandOwnerFixture>>) {
  const end = performance.now() + 3000
  while (f.owner.liveCommandCount && performance.now() < end) await delay(5)
  assert.equal(f.owner.liveCommandCount, 0)
}

test('a no-view command waiting for its Toast callback can receive that callback before its run finishes', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t, `let release;const clicked=new Promise(resolve=>release=resolve);exports.default=async()=>{await api.showToast({title:'Waiting for Choice',primaryAction:{title:'Continue',onAction:async toast=>{await toast.hide();await api.updateCommandMetadata({subtitle:'Choice Received'});release()}}});await clicked;await api.updateCommandMetadata({subtitle:'Run Finished'})}`, 'no-view')
  await f.open(); const toast = await f.waitRuntime(message => message.type === 'toast')
  assert.equal(f.runtimeMessages.some(message => message.type === 'outcome' && message.eventId === 'run'), false)
  assert.doesNotThrow(() => f.owner.send({ webContentsId: 61 }, action(toast)))
  await f.wait(message => message.type === 'metadata' && message.subtitle === 'Choice Received')
  const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(run.succeeded, true)
  await f.waitRuntime(message => message.type === 'outcome' && message.eventId === toast.primaryAction!.eventId)
  await stopped(f)
  assert.equal(f.runtimeMessages.filter(message => message.type === 'outcome' && message.eventId === 'run').length, 1)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

for (const failure of [false, true]) test(`a ${failure ? 'failed' : 'successful'} run finishing during a callback does not retire its hidden Toast action or clear its deadline`, { timeout: 15000 }, async t => {
  const read = Promise.withResolvers<unknown>(), began = Promise.withResolvers<void>(), timers: Array<{ callback: () => void; delay: number; cleared: boolean }> = []
  const feedbackClock = { setTimer(callback: () => void, delay: number) { const timer = { callback, delay, cleared: false }; timers.push(timer); return timer as unknown as ReturnType<typeof setTimeout> }, clearTimer(timer: ReturnType<typeof setTimeout>) { (timer as unknown as typeof timers[number]).cleared = true } }
  const f = await commandOwnerFixture(t, `let release;const clicked=new Promise(resolve=>release=resolve);exports.default=async()=>{await api.showToast({title:'Waiting',primaryAction:{title:'Continue',onAction:async toast=>{await toast.hide();release();await api.getApplications();await api.updateCommandMetadata({subtitle:'Callback Finished'})}}});await clicked;${failure ? "throw Error('Original Run Failure')" : ''}}`, 'no-view', {}, 'toast-running', { feedbackClock })
  f.holdApplications(() => { began.resolve(); return read.promise })
  await f.open(); const toast = await f.waitRuntime(message => message.type === 'toast')
  assert.doesNotThrow(() => f.owner.send({ webContentsId: 61 }, action(toast)))
  await began.promise
  const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(run.succeeded, !failure); if (failure) assert.match(run.message!, /Original Run Failure/)
  assert.equal(run.feedbackPending, true, 'Accepted work survives even after its Toast is hidden')
  const deadline = timers.find(timer => timer.delay === 60_000)
  assert.ok(deadline); assert.equal(deadline.cleared, false)
  assert.equal(f.owner.liveCommandCount, 1)
  assert.throws(() => f.owner.send({ webContentsId: 61 }, action(toast)), /busy|stale/)
  read.resolve([])
  await f.wait(message => message.type === 'metadata' && message.subtitle === 'Callback Finished')
  await f.waitRuntime(message => message.type === 'retired'); await stopped(f)
  assert.equal(deadline.cleared, true)
  assert.ok(timers.every(timer => timer.cleared))
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('a failed Toast callback does not finish or replace a still-pending command run', { timeout: 15000 }, async t => {
  const read = Promise.withResolvers<unknown>(), began = Promise.withResolvers<void>()
  const f = await commandOwnerFixture(t, `exports.default=async()=>{await api.showToast({title:'Running',primaryAction:{title:'Try',onAction:async toast=>{await toast.hide();throw Error('Callback Failure')}}});await api.getApplications();await api.updateCommandMetadata({subtitle:'Original Run Finished'})}`, 'no-view')
  f.holdApplications(() => { began.resolve(); return read.promise })
  await f.open(); await began.promise
  const toast = await f.waitRuntime(message => message.type === 'toast')
  f.owner.send({ webContentsId: 61 }, action(toast))
  const callback = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === toast.primaryAction!.eventId)
  assert.equal(callback.succeeded, false); assert.match(callback.message!, /Callback Failure/)
  assert.equal(f.runtimeMessages.some(message => message.type === 'outcome' && message.eventId === 'run'), false)
  assert.equal(f.owner.liveCommandCount, 1)
  read.resolve([])
  const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(run.succeeded, true); assert.equal(run.feedbackPending, undefined)
  await stopped(f); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('the accepted Toast deadline applies before the default run completes', { timeout: 15000 }, async t => {
  let callback: (() => void) | undefined, deadline: number | undefined, cleared = false
  const timer = {} as ReturnType<typeof setTimeout>, feedbackClock = { setTimer(run: () => void, delay: number) { callback = run; deadline = delay; cleared = false; return timer }, clearTimer(value: ReturnType<typeof setTimeout>) { assert.equal(value, timer); cleared = true } }
  const read = Promise.withResolvers<unknown>(), began = Promise.withResolvers<void>()
  const f = await commandOwnerFixture(t, `exports.default=async()=>{await api.showToast({title:'Running',primaryAction:{title:'Wait',onAction:async()=>api.getApplications()}});await new Promise(()=>{})}`, 'no-view', {}, 'toast-before-run-deadline', { feedbackClock })
  f.holdApplications(() => { began.resolve(); return read.promise })
  await f.open(); const toast = await f.waitRuntime(message => message.type === 'toast')
  f.owner.send({ webContentsId: 61 }, action(toast)); await began.promise
  assert.equal(deadline, 60_000); assert.ok(callback); assert.equal(cleared, false)
  callback()
  const error = await f.waitRuntime(message => message.type === 'error')
  assert.equal(error.message, 'Toast action timed out'); await stopped(f)
  assert.equal(f.runtimeMessages.some(message => message.type === 'outcome' && message.eventId === 'run'), false)
  read.resolve([]); assert.equal(f.nativeCalls(), 0)
})

test('a running background command cannot grant a callback through its suppressed Toast', { timeout: 15000 }, async t => {
  const read = Promise.withResolvers<unknown>(), began = Promise.withResolvers<void>()
  const f = await commandOwnerFixture(t, `exports.default=async()=>{await api.showToast({title:'Suppressed',primaryAction:{title:'Hidden',onAction:()=>api.updateCommandMetadata({subtitle:'Forbidden Callback'})}});await api.getApplications()}`, 'no-view')
  f.holdApplications(() => { began.resolve(); return read.promise })
  await f.owner.start({ webContentsId: 61 }, { launchType: 'background' }); await began.promise
  const ready = await f.waitRuntime(message => message.type === 'ready')
  assert.equal(f.runtimeMessages.some(message => message.type === 'toast'), false)
  assert.throws(() => f.owner.send({ webContentsId: 61 }, { sessionId: ready.sessionId, revision: ready.revision, eventId: 'toast-action-1', kind: 'toastAction', toastId: 'toast-1', toastRevision: 1 }), /stale|invalid/)
  read.resolve([]); await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run'); await stopped(f)
  assert.equal(f.messages.some(message => message.subtitle === 'Forbidden Callback'), false)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})
