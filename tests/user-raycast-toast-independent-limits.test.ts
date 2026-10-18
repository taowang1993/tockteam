import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'
import type { UserRaycastFeedbackClock } from '../src/user-raycast-toast-contract.ts'

type TimerId = ReturnType<typeof setTimeout>
type RecordedTimer = { callback: () => void; delay: number; cleared: boolean; fired: boolean }
function feedbackClock(): { timers: RecordedTimer[]; clock: UserRaycastFeedbackClock; fire(timer: RecordedTimer): void } {
  const timers: RecordedTimer[] = []
  return {
    timers,
    clock: {
      setTimer(callback, delay) {
        const timer = { callback, delay, cleared: false, fired: false }
        timers.push(timer); return timer as unknown as TimerId
      },
      clearTimer(id) { (id as unknown as RecordedTimer).cleared = true },
    },
    fire(timer) { timer.fired = true; timer.callback() },
  }
}
function deferred<T = unknown>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>(yes => { resolve = yes })
  return { promise, resolve }
}
const eventFor = (frame: UserRaycastMessage): UserRaycastEvent => ({
  sessionId: frame.sessionId, revision: frame.revision, kind: 'toastAction', eventId: frame.primaryAction!.eventId, toastId: frame.toastId!, toastRevision: frame.toastRevision!,
})
async function stopped(f: Awaited<ReturnType<typeof commandOwnerFixture>>) {
  const end = performance.now() + 3000
  while (f.owner.liveCommandCount && performance.now() < end) await new Promise(resolve => setTimeout(resolve, 5))
  assert.equal(f.owner.liveCommandCount, 0)
}

test('thirty-two independent callbacks fill only the callback limit and a released slot admits a replacement once', { timeout: 30000 }, async t => {
  const clock = feedbackClock()
  const code = `const held=[];const wait=()=>new Promise(resolve=>held.push(resolve));const show=(name,after)=>api.showToast({title:name,primaryAction:{title:'Hold '+name,onAction:async toast=>{await toast.hide();const pending=wait();await api.updateCommandMetadata({subtitle:'Holding '+name});if(after)await api.showToast({title:'Replacement Toast',primaryAction:{title:'Hold Replacement',onAction:async replacement=>{await replacement.hide();const next=wait();await api.updateCommandMetadata({subtitle:'Holding Replacement'});await next}}});await pending}}});exports.default=function Root(){React.useEffect(()=>{for(let i=1;i<=32;i++)void show('Toast '+i,i===32)},[]);return React.createElement(api.List,null,React.createElement(api.List.Item,{id:'release',title:'Release',actions:React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Release One Callback',onAction:()=>held.shift()?.()}))}))}`
  const f = await commandOwnerFixture(t, code, 'view', {}, 'toast-independent-capacity', { feedbackClock: clock.clock })
  await f.open()
  const frames: UserRaycastMessage[] = []
  for (let i = 1; i <= 32; i++) frames.push(await f.waitRuntime(message => message.type === 'toast' && message.toastOperation === 'show' && message.title === `Toast ${i}`))
  for (let i = 1; i <= 32; i++) {
    f.owner.send({ webContentsId: 61 }, eventFor(frames[i - 1]!))
    await f.wait(message => message.type === 'metadata' && message.subtitle === `Holding Toast ${i}`)
  }
  const replacement = await f.waitRuntime(message => message.type === 'toast' && message.toastOperation === 'show' && message.title === 'Replacement Toast')
  assert.equal(clock.timers.filter(timer => timer.delay === 60_000 && !timer.cleared).length, 32)
  const replacementEvent = eventFor(replacement)
  assert.throws(() => f.owner.send({ webContentsId: 61 }, replacementEvent), /busy/i, 'the replacement waits while all callback slots are occupied')

  const releaseAction = await f.ready(), releaseEventId = f.actions(releaseAction).get('Release One Callback')
  assert.ok(releaseEventId)
  f.owner.send({ webContentsId: 61 }, { sessionId: releaseAction.sessionId, revision: releaseAction.revision, eventId: releaseEventId!, kind: 'action' })
  const firstOutcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === frames[0]!.primaryAction!.eventId)
  assert.equal(firstOutcome.succeeded, true)
  f.owner.send({ webContentsId: 61 }, replacementEvent)
  await f.wait(message => message.type === 'metadata' && message.subtitle === 'Holding Replacement')
  assert.throws(() => f.owner.send({ webContentsId: 61 }, replacementEvent), /busy|stale|invalid/i, 'a Toast cannot start a duplicate callback')

  const oldTimer = clock.timers.find(timer => timer.delay === 60_000 && timer.cleared)
  assert.ok(oldTimer, 'the completed callback clears its owned timer')
  clock.fire(oldTimer!)
  assert.equal(f.owner.liveCommandCount, 1, 'a stale cleared timer cannot close the live replacement callback')
  assert.equal(f.runtimeMessages.some(message => message.type === 'error'), false)
  await f.owner.closeOwner({ webContentsId: 61 }); await stopped(f)
  assert.ok(clock.timers.every(timer => timer.cleared), 'closing clears every accepted callback deadline')
  assert.deepEqual(f.errors, [])
  assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.nativeCalls(), 0)
})

test('run expiry waits for every accepted callback even after both Toasts are hidden', { timeout: 20000 }, async t => {
  const clock = feedbackClock(), reads = [deferred<unknown>(), deferred<unknown>()], started = [deferred<void>(), deferred<void>()]
  let readCount = 0
  const code = `exports.default=async()=>{for(const name of ['First','Second'])await api.showToast({title:name,primaryAction:{title:'Wait '+name,onAction:async toast=>{await toast.hide();await api.getApplications()}}});await api.updateCommandMetadata({subtitle:'Run Finished'})}`
  const f = await commandOwnerFixture(t, code, 'no-view', {}, 'toast-independent-expiry', { feedbackClock: clock.clock })
  f.holdApplications(() => { const index = readCount++; started[index]?.resolve(); return reads[index]?.promise ?? Promise.resolve([]) })
  void f.open().catch(() => {})
  const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(run.feedbackPending, true)
  const first = await f.waitRuntime(message => message.type === 'toast' && message.toastOperation === 'show' && message.title === 'First')
  const second = await f.waitRuntime(message => message.type === 'toast' && message.toastOperation === 'show' && message.title === 'Second')
  f.owner.send({ webContentsId: 61 }, eventFor(first)); await started[0]!.promise
  f.owner.send({ webContentsId: 61 }, eventFor(second)); await started[1]!.promise
  const expiry = clock.timers.find(timer => timer.delay === 30_000 && !timer.cleared)
  assert.ok(expiry)
  assert.equal(clock.timers.filter(timer => timer.delay === 60_000 && !timer.cleared).length, 2)
  clock.fire(expiry!)
  assert.equal(f.owner.liveCommandCount, 1)
  assert.equal(f.runtimeMessages.some(message => message.type === 'retired'), false)

  reads[0]!.resolve([])
  const firstOutcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === first.primaryAction!.eventId)
  assert.equal(firstOutcome.succeeded, true)
  assert.equal(f.owner.liveCommandCount, 1, 'one remaining accepted callback keeps the expired run owned')
  assert.equal(f.runtimeMessages.some(message => message.type === 'retired'), false)
  const staleActionTimer = clock.timers.find(timer => timer.delay === 60_000 && timer.cleared)
  assert.ok(staleActionTimer)
  clock.fire(staleActionTimer!)
  assert.equal(f.owner.liveCommandCount, 1, 'a stale completion timer cannot retire the remaining callback')

  reads[1]!.resolve([])
  const secondOutcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === second.primaryAction!.eventId)
  assert.equal(secondOutcome.succeeded, true)
  await f.waitRuntime(message => message.type === 'retired'); await stopped(f)
  assert.ok(clock.timers.every(timer => timer.cleared || timer.fired), 'retirement leaves no live feedback timer')
  assert.equal(f.runtimeMessages.filter(message => message.type === 'outcome' && message.eventId === 'run').length, 1)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})
