import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test, type TestContext } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import { toastClock } from './fixtures/user-raycast-toast-clock.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))
const lifecycle = (message: UserRaycastMessage): boolean => message.type === 'toast' && message.feedbackKind === 'toast'
async function stopped(f: Awaited<ReturnType<typeof commandOwnerFixture>>) {
  const end = performance.now() + 3000
  while (f.owner.liveCommandCount && performance.now() < end) await new Promise(resolve => setTimeout(resolve, 5))
  assert.equal(f.owner.liveCommandCount, 0)
}

async function fixture(t: TestContext, source: string, extensionId: string) {
  const ownerFixture = await commandOwnerFixture(t, source, 'no-view', {}, extensionId, { autoApplyToasts: false })
  const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true })
  const time = toastClock(), window = dom.window as unknown as Window & typeof globalThis
  window.setTimeout = time.clock.setTimer as typeof window.setTimeout
  window.clearTimeout = time.clock.clearTimer as typeof window.clearTimeout
  Object.defineProperty(window.performance, 'now', { configurable: true, value: time.clock.now })
  const document = dom.window.document as Document
  let listener: ((message: UserRaycastMessage) => void) | undefined, cursor = 0
  const events: UserRaycastEvent[] = [], eventWaiters: Array<{ predicate: (event: UserRaycastEvent) => boolean; resolve: (event: UserRaycastEvent) => void }> = []
  const deliver = (): void => {
    const pending = ownerFixture.messages.slice(cursor); cursor = ownerFixture.messages.length
    for (const message of pending) listener?.(message)
  }
  const bridge = {
    userRaycastState: async () => {
      const status = ownerFixture.install.status(), launch = ownerFixture.install.launchInfo()
      assert.ok(launch)
      return { ...status, mode: 'no-view' as const, launch }
    },
    userRaycastOpen: async () => { await ownerFixture.open(); deliver() },
    userRaycastEvent: async (event: UserRaycastEvent) => {
      events.push(event)
      for (const waiter of eventWaiters) if (waiter.predicate(event)) waiter.resolve(event)
      ownerFixture.owner.send({ webContentsId: 61 }, event)
    },
    userRaycastClose: async () => ownerFixture.owner.closeOwner({ webContentsId: 61 }),
    onUserRaycastView: (callback: (message: UserRaycastMessage) => void) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element)
  t.after(async () => {
    try { await ownerFixture.owner.closeOwner({ webContentsId: 61 }) }
    finally { view.dispose(); dom.window.close(); assert.equal(ownerFixture.owner.liveCommandCount, 0); assert.equal(time.pending().length, 0) }
  })
  await flush()
  const waitEvent = (predicate: (event: UserRaycastEvent) => boolean): Promise<UserRaycastEvent> => {
    const found = events.find(predicate); if (found) return Promise.resolve(found)
    return new Promise(resolve => eventWaiters.push({ predicate, resolve }))
  }
  const open = async (): Promise<void> => {
    document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click()
    await ownerFixture.wait(message => message.type === 'ready')
    await flush(); deliver()
  }
  const waitHost = async (predicate: (message: UserRaycastMessage) => boolean): Promise<UserRaycastMessage> => {
    const message = await ownerFixture.wait(predicate)
    deliver()
    return message
  }
  return { ...ownerFixture, dom, document, view, time, events, deliver, open, waitEvent, waitHost }
}

test('a successful passive Toast expires after five seconds and retires its real no-view owner', { timeout: 15000 }, async t => {
  const f = await fixture(t, `exports.default=async()=>{await api.showToast({title:'Saved Successfully',message:'The work is complete'})}`, 'toast-expiry-passive')
  await f.open()
  await f.waitHost(message => lifecycle(message))
  const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(run.succeeded, true); assert.equal(run.feedbackPending, true)
  f.deliver()
  const receipt = await f.waitEvent(event => event.kind === 'toastApplied')
  assert.deepEqual(receipt, {
    sessionId: f.messages.find(lifecycle)!.sessionId,
    revision: f.messages.find(lifecycle)!.revision,
    eventId: 'toast-presentation', kind: 'toastApplied',
    toastId: f.messages.find(lifecycle)!.toastId, toastRevision: f.messages.find(lifecycle)!.toastRevision,
    toastOperation: 'show', disposition: 'applied',
  })
  f.deliver()
  assert.ok(f.document.querySelector('[data-toast-id]'))
  f.time.advance(4999); await flush()
  assert.equal(f.events.some(event => event.kind === 'toastDismiss'), false)
  f.time.advance(1); await flush()
  const dismissEvent = await f.waitEvent(event => event.kind === 'toastDismiss')
  const frame = f.messages.find(lifecycle)!
  assert.deepEqual(dismissEvent, { sessionId: frame.sessionId, revision: frame.revision, eventId: 'toast-dismiss', kind: 'toastDismiss', toastId: frame.toastId, toastRevision: frame.toastRevision })
  const confirmation = await f.waitHost(message => message.type === 'toast-dismissed' && message.toastId === frame.toastId && message.toastRevision === frame.toastRevision)
  assert.equal(confirmation.disposition, 'dismissed')
  await f.waitHost(message => message.type === 'retired')
  await stopped(f)
  assert.equal(f.document.querySelector('[data-toast-id]'), null)
  assert.equal(f.owner.liveCommandCount, 0)
  assert.equal(f.nativeCalls(), 0)
  assert.deepEqual(f.time.pending(), [])
})

test('an animated Toast stays while its no-view run waits, then gets a fresh five-second reading window', { timeout: 15000 }, async t => {
  const read = Promise.withResolvers<unknown>(), started = Promise.withResolvers<void>()
  const source = `exports.default=async()=>{const toast=await api.showToast({title:'Working on It',style:api.Toast.Style.Animated});await api.getApplications();toast.title='Finished Successfully';toast.style=api.Toast.Style.Success;await toast.show()}`
  const f = await fixture(t, source, 'toast-expiry-animated')
  f.holdApplications(() => { started.resolve(); return read.promise })
  await f.open()

  const initial = await f.waitHost(message => lifecycle(message) && message.toastOperation === 'show')
  const initialReceipt = await f.waitEvent(event => event.kind === 'toastApplied' && event.toastRevision === initial.toastRevision)
  assert.ok(initialReceipt.kind === 'toastApplied')
  assert.equal(initialReceipt.disposition, 'applied')
  await started.promise
  await flush()
  f.time.advance(60_000); await flush()
  const working = f.document.querySelector<HTMLElement>('[data-toast-id]')
  assert.ok(working); assert.match(working.textContent!, /Working on It/); assert.match(working.textContent!, /Working/)
  assert.equal(f.events.some(event => event.kind === 'toastDismiss'), false)
  assert.deepEqual(f.time.pending(), [], 'Animated feedback has no reading timer while the run remains active')

  read.resolve([])
  const titleUpdate = await f.waitHost(message => lifecycle(message) && message.toastOperation === 'update' && message.title === 'Finished Successfully' && message.style === 'animated')
  await f.waitEvent(event => event.kind === 'toastApplied' && event.toastRevision === titleUpdate.toastRevision)
  const titleRevision = titleUpdate.toastRevision
  assert.ok(typeof titleRevision === 'number')
  const successUpdate = await f.waitHost(message => lifecycle(message) && message.toastOperation === 'update' && message.title === 'Finished Successfully' && message.style === 'success' && typeof message.toastRevision === 'number' && message.toastRevision > titleRevision)
  await f.waitEvent(event => event.kind === 'toastApplied' && event.toastRevision === successUpdate.toastRevision)
  const successRevision = successUpdate.toastRevision
  assert.ok(typeof successRevision === 'number')
  const finalUpdate = await f.waitHost(message => lifecycle(message) && message.toastOperation === 'update' && message.title === 'Finished Successfully' && message.style === 'success' && typeof message.toastRevision === 'number' && message.toastRevision > successRevision)
  await f.waitEvent(event => event.kind === 'toastApplied' && event.toastRevision === finalUpdate.toastRevision)
  const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(run.succeeded, true); assert.equal(run.feedbackPending, true)
  f.deliver()
  const finalRow = f.document.querySelector<HTMLElement>('[data-toast-id]')
  assert.ok(finalRow); assert.match(finalRow.textContent!, /Finished Successfully/); assert.match(finalRow.textContent!, /Success/)
  assert.equal(finalRow.querySelector('[data-toast-working]'), null)

  f.time.advance(4999); await flush()
  assert.equal(f.events.some(event => event.kind === 'toastDismiss'), false)
  f.time.advance(1); await flush()
  const dismissedEvent = await f.waitEvent(event => event.kind === 'toastDismiss')
  assert.deepEqual(dismissedEvent, {
    sessionId: finalUpdate.sessionId, revision: finalUpdate.revision, eventId: 'toast-dismiss', kind: 'toastDismiss',
    toastId: finalUpdate.toastId, toastRevision: finalUpdate.toastRevision,
  })
  const dismissed = await f.waitHost(message => message.type === 'toast-dismissed' && message.toastId === finalUpdate.toastId && message.toastRevision === finalUpdate.toastRevision)
  assert.equal(dismissed.disposition, 'dismissed')
  await f.waitHost(message => message.type === 'retired')
  await stopped(f)
  assert.equal(f.document.querySelector('[data-toast-id]'), null)
  assert.equal(f.owner.liveCommandCount, 0)
  assert.deepEqual(f.time.pending(), [])
  assert.equal(f.nativeCalls(), 0)
})
