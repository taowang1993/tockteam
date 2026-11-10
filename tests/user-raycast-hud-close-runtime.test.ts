import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture, sourceAction } from './fixtures/user-raycast-command-owner.ts'
import type { CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'
import type { UserRaycastHudPresentation, UserRaycastHudPresenter } from '../src/user-raycast-hud-contract.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'

type HudCall = {
  request: Parameters<UserRaycastHudPresenter>[1]
  current: () => boolean
  signal: AbortSignal
  applying: Promise<void>
  shown: ReturnType<typeof Promise.withResolvers<void>>
  closed: ReturnType<typeof Promise.withResolvers<void>>
  presentation: UserRaycastHudPresentation
  closeCalls: () => number
}

function controlledPresenter() {
  const calls: HudCall[] = []
  const presentHud: UserRaycastHudPresenter = async (_owner, request, current, signal, applyCloseOptions) => {
    const shown = Promise.withResolvers<void>(), closed = Promise.withResolvers<void>()
    let closes = 0
    const presentation: UserRaycastHudPresentation = {
      shown: shown.promise,
      closed: closed.promise,
      close: () => { closes++; closed.resolve() },
    }
    const applying = Promise.resolve().then(applyCloseOptions)
    void applying.catch(error => shown.reject(error))
    calls.push({ request, current, signal, applying, shown, closed, presentation, closeCalls: () => closes })
    return presentation
  }
  return { presentHud, calls }
}

function closeReceipt(frame: UserRaycastMessage, overrides: Record<string, unknown> = {}) {
  assert.equal(frame.type, 'hud-close')
  assert.ok(frame.hudRequestId)
  return {
    sessionId: frame.sessionId,
    revision: frame.revision,
    eventId: 'hud-close',
    kind: 'hudApplied',
    hudRequestId: frame.hudRequestId,
    disposition: 'applied',
    ...overrides,
  } as const
}

async function stopAndCheck(f: Awaited<ReturnType<typeof commandOwnerFixture>>, child: CapturedChildRetirement) {
  await f.owner.close()
  assert.doesNotThrow(() => child.assertRetired(), 'the real offline child process group must stop')
}

test('HUD options require the captured receipt identity and accept their captured older screen revision', { timeout: 15000 }, async t => {
  const hud = controlledPresenter()
  const f = await commandOwnerFixture(t,
    `exports.default=()=>{const[text,setText]=React.useState('Before HUD');return React.createElement(api.List,{onSearchTextChange:()=>{}},React.createElement(api.List.Item,{title:text,actions:React.createElement(api.ActionPanel,null,${sourceAction('Show HUD', `setTimeout(()=>setText('Newer Screen'),20);await api.showHUD('Receipt',{popToRootType:'suspended'});await api.updateCommandMetadata({subtitle:'After Receipt'})`)})}))}`,
    'view', {}, 'hud-close-receipt-runtime', { hud: hud.presentHud })
  try {
    await f.open()
    const child = f.captureChild(f.managers[0]!)
    assert.ok(child.pid)
    void f.invoke('Show HUD').catch(() => {})
    const frame = await f.waitRuntime(message => message.type === 'hud-close')
    const call = hud.calls[0]!
    assert.equal(call.request.title, 'Receipt')
    assert.equal(call.request.options.popToRootType, 'suspended')
    assert.equal(call.current(), true)

    assert.throws(() => f.owner.send({ webContentsId: 61 }, closeReceipt(frame, { sessionId: 'wrong-session' })), /stale/u)
    assert.throws(() => f.owner.send({ webContentsId: 61 }, closeReceipt(frame, { revision: frame.revision + 1 })), /stale or invalid/u)
    assert.throws(() => f.owner.send({ webContentsId: 61 }, closeReceipt(frame, { hudRequestId: 'hud-999' })), /stale or invalid/u)

    const newer = await f.waitRuntime(message => message.type === 'patch' && message.revision > frame.revision)
    assert.ok(newer.revision > frame.revision, 'the renderer advanced while the HUD options receipt was pending')
    assert.equal(f.messages.some(message => message.type === 'metadata' && message.subtitle === 'After Receipt'), false)
    assert.equal(f.runtimeMessages.some(message => message.type === 'outcome' && message.succeeded), false)

    f.owner.send({ webContentsId: 61 }, closeReceipt(frame))
    await call.applying
    assert.equal(f.messages.some(message => message.type === 'metadata' && message.subtitle === 'After Receipt'), false, 'options receipt alone does not finish showHUD')
    call.shown.resolve()
    await f.wait(message => message.type === 'metadata' && message.subtitle === 'After Receipt')
    const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
    assert.equal(outcome.succeeded, true)
    call.closed.resolve()
    await stopAndCheck(f, child)
    assert.equal(f.nativeCalls(), 0)
  } finally { for (const call of hud.calls) { call.shown.resolve(); call.closed.resolve() }; await f.owner.close() }
})

for (const popToRootType of ['default', 'immediate'] as const) test(`${popToRootType} HUD pop waits for both shown lifetime and the accepted action outcome`, { timeout: 15000 }, async t => {
  const hud = controlledPresenter(), lookupStarted = Promise.withResolvers<void>(), applications = Promise.withResolvers<unknown>()
  const f = await commandOwnerFixture(t,
    `exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Source',actions:React.createElement(api.ActionPanel,null,${sourceAction('Show HUD', `await api.showHUD('Saved',{popToRootType:${JSON.stringify(popToRootType)}});await api.getApplications();await api.updateCommandMetadata({subtitle:'Original Action Finished'})`)})}))`,
    'view', {}, `hud-close-${popToRootType}`, { hud: hud.presentHud })
  f.holdApplications(() => { lookupStarted.resolve(); return applications.promise })
  try {
    await f.open()
    const child = f.captureChild(f.managers[0]!)
    assert.ok(child.pid)
    void f.invoke('Show HUD').catch(() => {})
    const frame = await f.waitRuntime(message => message.type === 'hud-close')
    const call = hud.calls[0]!
    f.owner.send({ webContentsId: 61 }, closeReceipt(frame))
    await call.applying
    call.shown.resolve()
    await lookupStarted.promise
    call.closed.resolve()
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(f.runtimeMessages.some(message => message.type === 'retired'), false, 'the root return cannot retire a child while its accepted action is still running')
    assert.doesNotThrow(() => child.assertRunning(), 'the native window closing must leave the accepted action child alive')
    assert.equal(f.messages.some(message => message.type === 'metadata' && message.subtitle === 'Original Action Finished'), false)

    applications.resolve([])
    const metadata = await f.wait(message => message.type === 'metadata' && message.subtitle === 'Original Action Finished')
    const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
    const retired = await f.waitRuntime(message => message.type === 'retired')
    assert.equal(metadata.subtitle, 'Original Action Finished')
    assert.equal(outcome.succeeded, true)
    assert.ok(metadata.revision <= outcome.revision && outcome.revision <= retired.revision)
    await stopAndCheck(f, child)
    assert.equal(f.nativeCalls(), 0)
  } finally { applications.resolve([]); for (const call of hud.calls) { call.shown.resolve(); call.closed.resolve() }; await f.owner.close() }
})

test('Suspended keeps the same view child alive after the HUD closes and its action completes', { timeout: 15000 }, async t => {
  const hud = controlledPresenter()
  const f = await commandOwnerFixture(t,
    `exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Source',actions:React.createElement(api.ActionPanel,null,${sourceAction('Show HUD', `await api.showHUD('Suspended',{popToRootType:'suspended'});await api.updateCommandMetadata({subtitle:'HUD Action Finished'})`)},${sourceAction('Another Action', `await api.updateCommandMetadata({subtitle:'Another Owned Action'})`)})}))`,
    'view', {}, 'hud-close-suspended', { hud: hud.presentHud })
  try {
    await f.open()
    const child = f.captureChild(f.managers[0]!)
    assert.ok(child.pid)
    void f.invoke('Show HUD').catch(() => {})
    const frame = await f.waitRuntime(message => message.type === 'hud-close')
    const call = hud.calls[0]!
    f.owner.send({ webContentsId: 61 }, closeReceipt(frame))
    await call.applying
    call.shown.resolve()
    await f.wait(message => message.type === 'metadata' && message.subtitle === 'HUD Action Finished')
    const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
    assert.equal(outcome.succeeded, true)
    call.closed.resolve()
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(f.runtimeMessages.some(message => message.type === 'retired'), false)
    assert.doesNotThrow(() => child.assertRunning(), 'Suspended keeps the original view child available')

    void f.invoke('Another Action').catch(() => {})
    await f.wait(message => message.type === 'metadata' && message.subtitle === 'Another Owned Action')
    const nextOutcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-1')
    assert.equal(nextOutcome.succeeded, true)
    assert.equal(f.managers.length, 1)
    await stopAndCheck(f, child)
    assert.equal(f.nativeCalls(), 0)
  } finally { for (const call of hud.calls) { call.shown.resolve(); call.closed.resolve() }; await f.owner.close() }
})

test('a discarded options receipt rejects showHUD, remains catchable, and confirms cleanup without native effects', { timeout: 15000 }, async t => {
  const hud = controlledPresenter()
  const f = await commandOwnerFixture(t,
    `exports.default=async()=>{let caught=false;try{await api.showHUD('Discarded')}catch{caught=true}if(!caught)throw Error('HUD refusal was not catchable');await api.updateCommandMetadata({subtitle:'Caught HUD Refusal'})}`,
    'no-view', {}, 'hud-close-discarded', { hud: hud.presentHud })
  try {
    await f.open()
    const child = f.captureChild(f.managers[0]!)
    assert.ok(child.pid)
    const frame = await f.waitRuntime(message => message.type === 'hud-close').catch(error => { t.diagnostic(JSON.stringify({ messages: f.messages, runtimeMessages: f.runtimeMessages, errors: f.errors })); throw error })
    const call = hud.calls[0]!
    f.owner.send({ webContentsId: 61 }, closeReceipt(frame, { disposition: 'discarded' }))
    await assert.rejects(call.applying, /discarded/u)
    await f.wait(message => message.type === 'metadata' && message.subtitle === 'Caught HUD Refusal')
    const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
    assert.equal(outcome.succeeded, true)
    assert.equal(call.closeCalls(), 1, 'the refused native presentation is cleaned through its owned handle')
    await call.closed.promise
    assert.equal(f.messages.some(message => message.type === 'metadata' && message.subtitle === 'Must Not Run'), false)
    await stopAndCheck(f, child)
    assert.equal(f.nativeCalls(), 0)
    assert.deepEqual(f.errors, [])
  } finally { for (const call of hud.calls) { call.shown.resolve(); call.closed.resolve() }; await f.owner.close() }
})

test('a Default HUD root pop discards passive Toasts from the detached screen and suppresses later Toasts', { timeout: 15000 }, async t => {
  const hud = controlledPresenter()
  const f = await commandOwnerFixture(t,
    `exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Source',actions:React.createElement(api.ActionPanel,null,${sourceAction('Show HUD', `await api.showToast({title:'Before HUD'});await api.showHUD('Saved',{popToRootType:'immediate'});await api.showToast({title:'After HUD'});await api.updateCommandMetadata({subtitle:'Action Finished'})`)})}))`,
    'view', {}, 'hud-close-toast-retirement', { hud: hud.presentHud })
  try {
    await f.open()
    const child = f.captureChild(f.managers[0]!)
    assert.ok(child.pid)
    void f.invoke('Show HUD').catch(() => {})
    const beforeToast = await f.wait(message => message.type === 'toast' && message.feedbackKind === 'toast' && message.title === 'Before HUD')
    assert.equal(beforeToast.title, 'Before HUD')
    const frame = await f.waitRuntime(message => message.type === 'hud-close')
    const call = hud.calls[0]!
    f.owner.send({ webContentsId: 61 }, closeReceipt(frame))
    await call.applying
    call.shown.resolve()
    await f.wait(message => message.type === 'metadata' && message.subtitle === 'Action Finished')
    const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
    assert.equal(outcome.succeeded, true)
    call.closed.resolve()
    await new Promise<void>(resolve => setTimeout(resolve, 100))
    const visibleToasts = f.messages.filter(message => message.type === 'toast' && message.feedbackKind === 'toast')
    assert.deepEqual(visibleToasts.map(message => message.title), ['Before HUD'], 'the popped screen must not retain its passive Toast or show later Toasts')
    assert.ok(f.runtimeMessages.some(message => message.type === 'retired'), 'clearing detached-screen Toast state must allow Host retirement')
    await stopAndCheck(f, child)
    assert.equal(f.nativeCalls(), 0)
  } finally { for (const call of hud.calls) { call.shown.resolve(); call.closed.resolve() }; await f.owner.close() }
})

test('closing during an options receipt cancels the presenter, stops the child, and rejects a late receipt', { timeout: 15000 }, async t => {
  const hud = controlledPresenter()
  const f = await commandOwnerFixture(t,
    `exports.default=async()=>{await api.showHUD('Awaiting Options');await api.updateCommandMetadata({subtitle:'Must Not Run'})}`,
    'no-view', {}, 'hud-close-cancel', { hud: hud.presentHud })
  try {
    await f.open()
    const child = f.captureChild(f.managers[0]!)
    assert.ok(child.pid)
    const frame = await f.waitRuntime(message => message.type === 'hud-close')
    const call = hud.calls[0]!
    const aborted = Promise.withResolvers<void>()
    call.signal.addEventListener('abort', () => aborted.resolve(), { once: true })
    await f.owner.close()
    await aborted.promise
    assert.equal(call.closeCalls(), 1)
    assert.throws(() => f.owner.send({ webContentsId: 61 }, closeReceipt(frame)), /stale/u)
    assert.doesNotThrow(() => child.assertRetired())
    assert.equal(f.messages.some(message => message.type === 'metadata' && message.subtitle === 'Must Not Run'), false)
    assert.equal(f.nativeCalls(), 0)
  } finally { for (const call of hud.calls) { call.shown.resolve(); call.closed.resolve() }; await f.owner.close() }
})

test('40 sequential Toasts after an Immediate HUD pop stay suppressed and let the action retire', { timeout: 15000 }, async t => {
  const hud = controlledPresenter()
  const f = await commandOwnerFixture(t,
    `exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Source',actions:React.createElement(api.ActionPanel,null,${sourceAction('Show HUD', `await api.showToast({title:'Before HUD'});await api.showHUD('Saved',{popToRootType:'immediate'});for(let i=0;i<40;i++)await api.showToast({title:'Suppressed '+i});await api.updateCommandMetadata({subtitle:'Forty Suppressed'})`)})}))`,
    'view', {}, 'hud-close-toast-map-pruning', { hud: hud.presentHud })
  try {
    await f.open()
    const child = f.captureChild(f.managers[0]!)
    assert.ok(child.pid)
    void f.invoke('Show HUD').catch(() => {})
    await f.wait(message => message.type === 'toast' && message.feedbackKind === 'toast' && message.title === 'Before HUD')
    const frame = await f.waitRuntime(message => message.type === 'hud-close')
    const call = hud.calls[0]!
    f.owner.send({ webContentsId: 61 }, closeReceipt(frame))
    await call.applying
    call.shown.resolve()
    const metadata = await f.wait(message => message.type === 'metadata' && message.subtitle === 'Forty Suppressed').catch(error => { t.diagnostic(JSON.stringify({ messages: f.messages, runtimeMessages: f.runtimeMessages, errors: f.errors })); throw error })
    const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
    assert.equal(outcome.succeeded, true)
    assert.equal(metadata.subtitle, 'Forty Suppressed')
    const visibleToasts = f.messages.filter(message => message.type === 'toast' && message.feedbackKind === 'toast')
    assert.deepEqual(visibleToasts.map(message => message.title), ['Before HUD'])
    call.closed.resolve()
    await f.waitRuntime(message => message.type === 'retired')
    await stopAndCheck(f, child)
    assert.deepEqual(f.errors, [])
    assert.equal(f.nativeCalls(), 0)
  } finally { for (const call of hud.calls) { call.shown.resolve(); call.closed.resolve() }; await f.owner.close() }
})

test('an accepted Toast callback remains owned while the main action pops to root', { timeout: 15000 }, async t => {
  const hud = controlledPresenter(), lookupStarted = Promise.withResolvers<void>(), applications = Promise.withResolvers<unknown>(), copied: string[] = []
  const f = await commandOwnerFixture(t,
    `exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Source',actions:React.createElement(api.ActionPanel,null,${sourceAction('Create Toast', `await api.showToast({title:'Waiting',primaryAction:{title:'Continue',onAction:async toast=>{await toast.hide();await api.updateCommandMetadata({subtitle:'Callback Started'});await api.getApplications();await api.Clipboard.copy('Callback Owned Effect');await api.updateCommandMetadata({subtitle:'Callback Finished'})}}})`)},${sourceAction('Show HUD', `await api.showHUD('Pop',{popToRootType:'immediate'});await api.updateCommandMetadata({subtitle:'HUD Action Finished'})`)})}))`,
    'view', {}, 'hud-close-owned-toast-action', { hud: hud.presentHud, native: { copyText: async (_owner, text) => { copied.push(text) } } })
  f.holdApplications(() => { lookupStarted.resolve(); return applications.promise })
  try {
    await f.open()
    const child = f.captureChild(f.managers[0]!)
    assert.ok(child.pid)
    void f.invoke('Create Toast').catch(() => {})
    const toast = await f.waitRuntime(message => message.type === 'toast' && Boolean(message.primaryAction))
    f.owner.send({ webContentsId: 61 }, {
      sessionId: toast.sessionId,
      revision: toast.revision,
      eventId: toast.primaryAction!.eventId,
      kind: 'toastAction',
      toastId: toast.toastId!,
      toastRevision: toast.toastRevision!,
    })
    await lookupStarted.promise
    await f.wait(message => message.type === 'metadata' && message.subtitle === 'Callback Started')

    void f.invoke('Show HUD').catch(() => {})
    const frame = await f.waitRuntime(message => message.type === 'hud-close')
    const call = hud.calls[0]!
    f.owner.send({ webContentsId: 61 }, closeReceipt(frame))
    await call.applying
    call.shown.resolve()
    await f.wait(message => message.type === 'metadata' && message.subtitle === 'HUD Action Finished')
    const mainOutcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-1')
    assert.equal(mainOutcome.succeeded, true)
    call.closed.resolve()
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(f.runtimeMessages.some(message => message.type === 'retired'), false, 'root pop must preserve the accepted Toast callback')
    assert.doesNotThrow(() => child.assertRunning(), 'the callback still owns the view child')

    applications.resolve([])
    await f.wait(message => message.type === 'metadata' && message.subtitle === 'Callback Finished')
    const callbackOutcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === toast.primaryAction!.eventId)
    assert.equal(callbackOutcome.succeeded, true)
    assert.deepEqual(copied, ['Callback Owned Effect'])
    await f.waitRuntime(message => message.type === 'retired')
    await stopAndCheck(f, child)
    assert.deepEqual(f.errors, [])
  } finally { applications.resolve([]); for (const call of hud.calls) { call.shown.resolve(); call.closed.resolve() }; await f.owner.close() }
})
