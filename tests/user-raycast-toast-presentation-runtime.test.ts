import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import { observeSpawnedChildren, type CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'
import { USER_RAYCAST_TOAST_PRESENTATION_MS } from '../src/user-raycast-toast-contract.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { join, resolve } from 'node:path'

function clock() {
  const timers: Array<{ callback: () => void; delay: number; cleared: boolean }> = []
  return { timers, setTimer(callback: () => void, delay: number): ReturnType<typeof setTimeout> { const timer = { callback, delay, cleared: false }; timers.push(timer); return timer as unknown as ReturnType<typeof setTimeout> }, clearTimer(timer: ReturnType<typeof setTimeout>) { (timer as unknown as { cleared: boolean }).cleared = true } }
}

test('a post-ready Toast promise waits for the owning renderer application receipt', { timeout: 15000 }, async t => {
  const nextTurn = Promise.withResolvers<void>()
  const f = await commandOwnerFixture(t,
    `exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Notification',actions:React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Show Toast',onAction:async()=>{const showing=api.showToast({title:'Awaiting Presentation'});setImmediate(()=>{void api.getApplications()});await showing;await api.updateCommandMetadata({subtitle:'Presentation Applied'})}}))}))`,
    'view', {}, 'toast-presentation-wait', { autoApplyToasts: false })
  f.holdApplications(async () => { nextTurn.resolve(); return [] })
  await f.open()
  await f.invoke('Show Toast')
  const frame = await f.waitRuntime(message => message.type === 'toast' && message.title === 'Awaiting Presentation')
  await nextTurn.promise
  await new Promise<void>(resolve => setImmediate(resolve))
  assert.equal(f.messages.some(message => message.type === 'metadata' && message.subtitle === 'Presentation Applied'), false, 'Host queue admission cannot finish a post-ready Toast operation')
  f.applyToast(frame)
  assert.equal((await f.wait(message => message.type === 'metadata' && message.subtitle === 'Presentation Applied')).subtitle, 'Presentation Applied')
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('crossed update and hide receipts settle in admission order without losing the original callback', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t,
    `exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Notification',actions:React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Show Toast',onAction:async()=>{const toast=await api.showToast({title:'First'});toast.title='Updated';await toast.hide();await api.updateCommandMetadata({subtitle:'Hide Applied'})}}))}))`,
    'view', {}, 'toast-presentation-crossed', { autoApplyToasts: false })
  await f.open(); await f.invoke('Show Toast')
  const shown = await f.waitRuntime(message => message.type === 'toast' && message.toastOperation === 'show')
  assert.throws(() => f.applyToast({ ...shown, toastOperation: 'hide' }), /stale|invalid/)
  f.applyToast(shown)
  const updated = await f.waitRuntime(message => message.type === 'toast' && message.toastOperation === 'update')
  const hidden = await f.waitRuntime(message => message.type === 'toast' && message.toastOperation === 'hide')
  f.applyToast(hidden); f.applyToast(updated)
  assert.equal((await f.wait(message => message.type === 'metadata' && message.subtitle === 'Hide Applied')).subtitle, 'Hide Applied')
  assert.equal((await f.waitRuntime(message => message.type === 'outcome')).succeeded, true)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('a pending hide receipt keeps an otherwise completed no-view run owned until removal is applied', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=async()=>{const toast=await api.showToast({title:'Ready'});void toast.hide()}`, 'no-view', {}, 'toast-presentation-retirement', { autoApplyToasts: false })
  await f.open()
  f.applyToast(await f.waitRuntime(message => message.type === 'toast' && message.toastOperation === 'show'))
  const hidden = await f.waitRuntime(message => message.type === 'toast' && message.toastOperation === 'hide')
  const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(run.succeeded, true); assert.equal(run.feedbackPending, true)
  assert.equal(f.owner.liveCommandCount, 1)
  f.applyToast(hidden)
  await f.waitRuntime(message => message.type === 'retired')
  await f.owner.close(); assert.equal(f.owner.liveCommandCount, 0)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('a receipt for a captured screen remains valid after the callback renders a later screen revision', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t,
    `exports.default=function Root(){const[version,setVersion]=React.useState(0);return React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Version '+version,actions:React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Show Toast',onAction:async()=>{const showing=api.showToast({title:'Captured Screen'});setVersion(1);await showing;await api.updateCommandMetadata({subtitle:'Captured Receipt Applied'})}}))}))}`,
    'view', {}, 'toast-presentation-revision', { autoApplyToasts: false })
  await f.open(); await f.invoke('Show Toast')
  const shown = await f.waitRuntime(message => message.type === 'toast')
  await f.waitRuntime(message => message.type === 'patch' && message.revision > shown.revision)
  f.applyToast(shown)
  await f.wait(message => message.type === 'metadata' && message.subtitle === 'Captured Receipt Applied')
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('a missing Toast application receipt reaches its fixed deadline and closing clears its timer', { timeout: 15000 }, async t => {
  const timers = clock()
  const f = await commandOwnerFixture(t,
    `exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Notification',actions:React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Show Toast',onAction:()=>api.showToast({title:'Pending'})}))}))`,
    'view', {}, 'toast-presentation-timeout', { autoApplyToasts: false, feedbackClock: timers })
  await f.open(); await f.invoke('Show Toast')
  const shown = await f.waitRuntime(message => message.type === 'toast')
  const deadline = timers.timers.find(timer => timer.delay === USER_RAYCAST_TOAST_PRESENTATION_MS && !timer.cleared)
  assert.ok(deadline); deadline.callback()
  await f.waitRuntime(message => message.type === 'error' && message.message === 'Toast presentation timed out')
  await f.owner.close()
  assert.ok(timers.timers.every(timer => timer.cleared))
  assert.throws(() => f.applyToast(shown), /stale/)
  deadline.callback()
  assert.equal(f.owner.liveCommandCount, 0)
  assert.equal(f.errors.length, 1); assert.match(f.errors[0]!, /Toast presentation timed out/)
  assert.equal(f.nativeCalls(), 0)
})

test('a rejected property-update presentation is reported and revokes the owned session', { timeout: 15000 }, async t => {
  const read = Promise.withResolvers<unknown>()
  const f = await commandOwnerFixture(t,
    `exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Notification',actions:React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Show Toast',onAction:async()=>{const toast=await api.showToast({title:'Ready'});toast.title='Updated';await api.getApplications()}}))}))`,
    'view', {}, 'toast-update-rejected', { autoApplyToasts: false })
  f.holdApplications(() => read.promise)
  await f.open(); await f.invoke('Show Toast')
  f.applyToast(await f.waitRuntime(message => message.type === 'toast' && message.toastOperation === 'show'))
  const updated = await f.waitRuntime(message => message.type === 'toast' && message.toastOperation === 'update')
  f.applyToast(updated, 'discarded')
  await f.waitRuntime(message => message.type === 'error' && message.message === 'Toast presentation was discarded')
  await f.owner.close(); read.resolve([])
  assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.errors.length, 1)
  assert.match(f.errors[0]!, /Toast presentation was discarded/)
  assert.equal(f.nativeCalls(), 0)
})

test('a headless owner receives policy suppression rather than waiting for a nonexistent renderer', { timeout: 15000 }, async t => {
  const children = observeSpawnedChildren(t)
  const timers = clock()
  const f = await commandOwnerFixture(t, `exports.default=async()=>{await api.showToast({title:'Headless',primaryAction:{title:'Unused',onAction:()=>{throw Error('Must remain unavailable')}}})}`, 'no-view', {}, 'toast-presentation-headless', { feedbackClock: timers })
  const messages: UserRaycastMessage[] = [], errors: Error[] = []
  const manager = new UserRaycastManager({ install: f.install, runtime: join(f.root, 'user-raycast'), nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'), feedbackClock: timers,
    onMessage: (_owner, message) => { messages.push(message) }, onError: (_owner, error) => { errors.push(error) } })
  let original: CapturedChildRetirement | undefined
  try {
    const opening = manager.start({ webContentsId: -1 })
    void opening.catch(() => {})
    original = children.capture(manager.childPid)
    await opening
    const until = performance.now() + 3000
    while (!messages.some(message => message.type === 'outcome') && !errors.length && performance.now() < until) await new Promise(resolve => setTimeout(resolve, 5))
    const run = messages.find(message => message.type === 'outcome' && message.eventId === 'run')
    assert.ok(run, 'a headless Toast must settle without a renderer')
    assert.equal(run.succeeded, true)
    assert.equal(messages.some(message => message.type === 'toast'), false)
    assert.equal(timers.timers.some(timer => timer.delay === USER_RAYCAST_TOAST_PRESENTATION_MS), false)
    assert.deepEqual(errors, []); assert.equal(f.nativeCalls(), 0)
  } finally {
    await manager.close()
    original?.assertRetired()
  }
})
