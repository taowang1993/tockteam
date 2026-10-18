import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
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
const lifecycle = (message: UserRaycastMessage): message is UserRaycastMessage & { type: 'toast'; toastId: string; toastRevision: number; toastOperation: 'show' | 'update' | 'hide' } =>
  message.type === 'toast' && message.feedbackKind === 'toast' && typeof message.toastId === 'string' && Number.isSafeInteger(message.toastRevision)
    && (message.toastOperation === 'show' || message.toastOperation === 'update' || message.toastOperation === 'hide')
async function stopped(f: Awaited<ReturnType<typeof commandOwnerFixture>>) {
  const end = performance.now() + 3000
  while (f.owner.liveCommandCount && performance.now() < end) await new Promise(resolve => setTimeout(resolve, 5))
  assert.equal(f.owner.liveCommandCount, 0)
}

test('the presentation cap follows unacknowledged operations, and reverse receipts drain in order', { timeout: 20000 }, async t => {
  const clock = feedbackClock()
  const source = `exports.default=async()=>{await api.getApplications();for(let i=0;i<16;i++){const toast=new api.Toast({title:'Toast '+i});void toast.show();void toast.hide()}try{await new api.Toast({title:'Overflow'}).show()}catch{await api.updateCommandMetadata({subtitle:'Overflow Rejected'})}}`
  const f = await commandOwnerFixture(t, source, 'no-view', {}, 'toast-presentation-cap', { autoApplyToasts: false, feedbackClock: clock.clock })
  await f.open()

  const frames: UserRaycastMessage[] = []
  for (let i = 0; i < 32; i++) frames.push(await f.wait(message => lifecycle(message) && message.toastRevision === i + 1))
  await f.wait(message => message.type === 'metadata' && message.subtitle === 'Overflow Rejected')
  const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(run.feedbackPending, true, 'pending presentation receipts retain the completed run')
  assert.equal(f.messages.filter(lifecycle).length, 32)
  assert.equal(clock.timers.filter(timer => timer.delay === 10_000 && !timer.cleared).length, 32)

  for (const frame of [...frames].reverse()) f.applyToast(frame, 'applied')
  await f.waitRuntime(message => message.type === 'retired')
  await stopped(f)
  assert.ok(clock.timers.every(timer => timer.cleared), 'retirement clears presentation and post-run deadlines')
  assert.equal(f.runtimeMessages.some(message => message.type === 'error'), false)
  assert.deepEqual(f.errors, [])
  assert.equal(f.nativeCalls(), 0)
})

test('closed-session presentation receipts and timers cannot affect a reopened view session', { timeout: 15000 }, async t => {
  const clock = feedbackClock()
  const source = `exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{id:'show',title:'Show Toast',actions:React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Show Toast',onAction:async()=>{await api.showToast({title:'Owned Toast'})}}))}))`
  const f = await commandOwnerFixture(t, source, 'view', {}, 'toast-presentation-reopen', { autoApplyToasts: false, feedbackClock: clock.clock })
  await f.open()
  const oldReady = await f.ready()
  const oldAction = f.actions(oldReady).get('Show Toast')
  assert.ok(oldAction)
  f.owner.send({ webContentsId: 61 }, { sessionId: oldReady.sessionId, revision: oldReady.revision, eventId: oldAction!, kind: 'action' })
  const oldFrame = await f.wait(message => lifecycle(message) && message.sessionId === oldReady.sessionId)
  const oldTimer = clock.timers.find(timer => timer.delay === 10_000 && !timer.cleared)
  assert.ok(oldTimer)

  await f.owner.closeOwner({ webContentsId: 61 }); await stopped(f)
  assert.equal(oldTimer!.cleared, true)
  await f.open()
  const newReady = await f.wait(message => message.type === 'ready' && message.sessionId !== oldReady.sessionId)
  const newAction = f.actions(newReady).get('Show Toast')
  assert.ok(newAction)
  f.owner.send({ webContentsId: 61 }, { sessionId: newReady.sessionId, revision: newReady.revision, eventId: newAction!, kind: 'action' })
  const newFrame = await f.wait(message => lifecycle(message) && message.sessionId === newReady.sessionId)
  const newTimer = clock.timers.find(timer => timer.delay === 10_000 && !timer.cleared)
  assert.ok(newTimer)

  clock.fire(oldTimer!)
  assert.equal(f.owner.liveCommandCount, 1)
  assert.equal(newTimer!.cleared, false)
  assert.throws(() => f.applyToast(oldFrame), /owner is stale|stale or invalid/i)
  assert.equal(newTimer!.cleared, false, 'an old receipt cannot acknowledge the replacement session')

  f.applyToast(newFrame)
  const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.sessionId === newReady.sessionId && message.eventId === newAction)
  assert.equal(outcome.succeeded, true)
  await f.owner.closeOwner({ webContentsId: 61 }); await stopped(f)
  assert.ok(clock.timers.every(timer => timer.cleared), 'closing the replacement clears its pending receipt timer')
  assert.deepEqual(f.errors, [])
  assert.equal(f.runtimeMessages.some(message => message.type === 'error'), false)
  assert.equal(f.nativeCalls(), 0)
})
