import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test, type TestContext } from 'node:test'
import { createUserRaycastCommandShortcuts } from '../src/launcher-user-raycast-command-shortcuts.ts'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'
import type { UserRaycastCommandShortcutRecordingLease, UserRaycastCommandShortcutRecordingStart, UserRaycastCommandShortcutRecordingView } from '../src/user-raycast-command-shortcut-recording-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const id = 'b'.repeat(64), digest = 'a'.repeat(64)
const tick = async () => { await Promise.resolve(); await new Promise<void>(resolve => setImmediate(resolve)); await Promise.resolve() }
const status = (patch: Partial<UserRaycastStatus> = {}): UserRaycastStatus => ({ digest, selectedId: id, enabled: false, installed: true, hasPrevious: false,
  commandShortcuts: [{ command: 'open', title: 'Open', accelerator: 'Command+J', canAssign: true, status: 'inactive' }], ...patch })

function fixture(t: TestContext, controlledTimers = false) {
  const dom = new JSDOM('<!doctype html><body></body>', { pretendToBeVisual: true })
  const { document } = dom.window
  const begins: UserRaycastCommandShortcutRecordingStart[] = [], ends: unknown[] = [], acks: unknown[] = [], saves: unknown[] = [], busy: boolean[] = []
  const timers = new Map<number, { delay: number; run: () => void }>()
  let timerId = 0, onAck: (() => void) | undefined
  if (controlledTimers) {
    Object.defineProperty(dom.window, 'setTimeout', { configurable: true, value: (run: () => void, delay: number) => { const id = ++timerId; timers.set(id, { delay, run }); return id } })
    Object.defineProperty(dom.window, 'clearTimeout', { configurable: true, value: (id: number) => { timers.delete(id) } })
  }
  const begin = Promise.withResolvers<UserRaycastCommandShortcutRecordingLease>()
  const beginQueue = [begin]
  const end = Promise.withResolvers<void>()
  let listener: ((view: UserRaycastCommandShortcutRecordingView) => void) | undefined
  const recording = {
    userRaycastCommandShortcutRecordingBegin: async (request: UserRaycastCommandShortcutRecordingStart) => {
      begins.push(request)
      const gate = beginQueue.shift()
      return gate ? await gate.promise : Object.freeze({ ...request, nonce: 'c'.repeat(32), expiresAt: Date.now() + 30_000 })
    },
    userRaycastCommandShortcutRecordingEnd: async (request: unknown) => { ends.push(request); await end.promise },
    userRaycastCommandShortcutRecordingAck: async (request: unknown) => { acks.push(request); onAck?.() },
    onUserRaycastCommandShortcutRecordingView: (next: typeof listener) => { listener = next; return () => { listener = undefined } },
  }
  const editor = createUserRaycastCommandShortcuts(document, async request => { saves.push(request) }, () => {}, {
    recording, onRecordingChange: value => busy.push(value),
  })
  document.body.append(editor.element)
  editor.update(status(), false)
  const button = (text: string) => [...document.querySelectorAll('button')].find(node => node.textContent === text) as HTMLButtonElement | undefined
  const input = document.querySelector('input') as HTMLInputElement
  const key = (type: 'keydown' | 'keyup', keyName: string, code: string, modifiers: Record<string, boolean> = {}, altGraph = false) => {
    const event = new dom.window.KeyboardEvent(type, { key: keyName, code, bubbles: true, cancelable: true, ...modifiers })
    if (altGraph) Object.defineProperty(event, 'getModifierState', { value: (name: string) => name === 'AltGraph' })
    document.activeElement!.dispatchEvent(event)
    return event
  }
  const lease = (request = begins.at(-1)!) => Object.freeze({ ...request, nonce: 'c'.repeat(32), expiresAt: Date.now() + 30_000 })
  const nextBegin = () => { const gate = Promise.withResolvers<UserRaycastCommandShortcutRecordingLease>(); beginQueue.push(gate); return gate }
  const fireNextTimer = () => {
    const next = [...timers.entries()].sort((left, right) => left[0] - right[0])[0]
    assert.ok(next, 'a bounded local recording deadline is scheduled')
    timers.delete(next[0]); next[1].run()
    return next[1].delay
  }
  const start = async () => {
    const record = button('Record Shortcut') ?? button('Cancel Recording')
    assert.ok(record)
    record.focus(); record.click(); await tick()
    assert.equal(begins.length > 0, true)
  }
  t.after(() => { editor.dispose(); dom.window.close() })
  return { dom, document, editor, button, input, key, begin, nextBegin, end, begins, ends, acks, saves, busy, lease, start,
    timers, fireNextTimer, onAck: (callback: () => void) => { onAck = callback },
    emitView: (view: UserRaycastCommandShortcutRecordingView) => listener?.(view) }
}

test('canceling a pending begin withdraws it and a late valid lease is nonce-canceled without changing the draft', async t => {
  const f = fixture(t)
  f.input.value = 'Command+Alt+D'; f.input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  await f.start()
  f.button('Cancel Recording')!.click(); await tick()
  assert.deepEqual(f.ends[0], { type: 'cancel', requestId: f.begins[0]!.requestId })
  assert.equal(f.busy.at(-1), false)
  f.begin.resolve(f.lease()); await tick()
  assert.deepEqual(f.ends[1], { type: 'cancel', requestId: f.begins[0]!.requestId, nonce: 'c'.repeat(32) })
  assert.equal(f.input.value, 'Command+Alt+D')
  assert.equal(f.saves.length, 0)
})

test('repeat, IME, AltGraph, modifiers and reserved keys are ignored until the first valid candidate is fully released', async t => {
  const f = fixture(t)
  await f.start(); f.begin.resolve(f.lease()); await tick()
  const typePair = (key: string, code: string, modifiers: Record<string, boolean> = {}, flags: { repeat?: boolean; composing?: boolean; altGraph?: boolean } = {}) => {
    const down = f.key('keydown', key, code, { ...modifiers, ...(flags.repeat ? { repeat: true } : {}), ...(flags.composing ? { isComposing: true } : {}) }, flags.altGraph)
    f.key('keyup', key, code, modifiers)
    return down
  }
  assert.equal(typePair('k', 'KeyK', { metaKey: true }, { repeat: true }).defaultPrevented, true)
  typePair('k', 'KeyK', { metaKey: true }, { composing: true })
  typePair('k', 'KeyK', { altKey: true }, { altGraph: true })
  typePair('Shift', 'ShiftLeft')
  typePair(' ', 'Space', { altKey: true })
  assert.equal(f.ends.length, 0)

  f.key('keydown', 'k', 'KeyK', { metaKey: true, shiftKey: true })
  f.key('keyup', 'k', 'KeyK', { metaKey: true, shiftKey: true })
  assert.equal(f.ends.length, 0, 'held modifiers prevent premature completion')
  f.key('keyup', 'Shift', 'ShiftLeft', { metaKey: true })
  assert.equal(f.ends.length, 0)
  f.key('keyup', 'Meta', 'MetaLeft')
  await tick()
  assert.deepEqual(f.ends[0], { type: 'complete', requestId: f.begins[0]!.requestId, nonce: 'c'.repeat(32), accelerator: 'Command+Shift+K' })
  assert.equal(f.input.value, 'Command+J', 'the draft waits for Host confirmation')
  f.end.resolve(); await tick()
  assert.equal(f.input.value, 'Command+Shift+K')
  assert.equal(f.saves.length, 0)
})

test('matching Host stop is acknowledged even after the editor DOM is detached; wrong identity and nonce are ignored', async t => {
  const f = fixture(t)
  await f.start(); const lease = f.lease(); f.begin.resolve(lease); await tick()
  f.emitView({ type: 'stop', requestId: 'd'.repeat(32), nonce: lease.nonce, reason: 'changed' })
  f.emitView({ type: 'stop', requestId: lease.requestId, nonce: 'e'.repeat(32), reason: 'changed' })
  assert.equal(f.acks.length, 0)
  f.editor.element.remove()
  f.emitView({ type: 'stop', requestId: lease.requestId, nonce: lease.nonce, reason: 'changed' })
  assert.deepEqual(f.acks, [{ requestId: lease.requestId, nonce: lease.nonce }])
  assert.equal(f.busy.at(-1), false)
})

test('Host stop disarms capture before a synchronous ACK callback dispatches another key', async t => {
  const f = fixture(t)
  await f.start(); const lease = f.lease(); f.begin.resolve(lease); await tick()
  const tab = f.key('keydown', 'Tab', 'Tab')
  assert.equal(tab.defaultPrevented, false)
  f.key('keyup', 'Tab', 'Tab')
  const shiftTab = f.key('keydown', 'Tab', 'Tab', { shiftKey: true })
  assert.equal(shiftTab.defaultPrevented, false, 'Shift+Tab remains available to the browser during recording')
  f.key('keyup', 'Tab', 'Tab', { shiftKey: true })

  let reentrantKey: KeyboardEvent | undefined
  f.onAck(() => {
    reentrantKey = f.key('keydown', 'l', 'KeyL', { metaKey: true })
    f.key('keyup', 'l', 'KeyL', { metaKey: true })
    f.key('keyup', 'Meta', 'MetaLeft')
  })
  f.emitView({ type: 'stop', requestId: lease.requestId, nonce: lease.nonce, reason: 'changed' })
  await tick()
  assert.equal(reentrantKey?.defaultPrevented, false, 'ACK runs only after document key capture is disarmed')
  assert.equal(f.ends.length, 0, 'the reentrant key cannot complete another accelerator')
  assert.deepEqual(f.acks, [{ requestId: lease.requestId, nonce: lease.nonce }])
  assert.equal(f.busy.at(-1), false)
})

test('Enter on the focused Cancel Recording button cancels the lease accessibly', async t => {
  const f = fixture(t)
  await f.start(); const lease = f.lease(); f.begin.resolve(lease); await tick()
  const cancel = f.button('Cancel Recording')!
  cancel.focus()
  const enter = f.key('keydown', 'Enter', 'Enter')
  assert.equal(enter.defaultPrevented, true)
  assert.deepEqual(f.ends[0], { type: 'cancel', requestId: lease.requestId, nonce: lease.nonce })
  assert.equal(f.busy.at(-1), false)
})

test('local 30-second deadlines cancel pending and active capture and ignore late keys', async t => {
  const f = fixture(t, true)
  f.input.value = 'Command+Alt+D'; f.input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  await f.start()
  assert.equal(f.fireNextTimer(), 30_000)
  assert.deepEqual(f.ends[0], { type: 'cancel', requestId: f.begins[0]!.requestId })
  assert.equal(f.busy.at(-1), false)
  f.begin.resolve(f.lease()); await tick()
  assert.deepEqual(f.ends[1], { type: 'cancel', requestId: f.begins[0]!.requestId, nonce: 'c'.repeat(32) })
  assert.equal(f.input.value, 'Command+Alt+D')

  const next = f.nextBegin()
  await f.start(); const lease = f.lease(); next.resolve(lease); await tick()
  assert.ok(f.timers.size > 0, 'the confirmed lease retains its bounded local expiry')
  assert.ok(f.fireNextTimer() <= 30_000)
  assert.deepEqual(f.ends[2], { type: 'cancel', requestId: lease.requestId, nonce: lease.nonce })
  assert.equal(f.busy.at(-1), false)
  f.key('keydown', 'k', 'KeyK', { metaKey: true }); f.key('keyup', 'k', 'KeyK', { metaKey: true }); f.key('keyup', 'Meta', 'MetaLeft')
  assert.equal(f.ends.length, 3, 'expired capture no longer consumes shortcut keys')
  assert.equal(f.input.value, 'Command+Alt+D')
})

test('hiding then showing never resumes capture; blur, pagehide and dispose withdraw active leases', async t => {
  const cases: Array<'hidden' | 'blur' | 'pagehide' | 'dispose'> = ['hidden', 'blur', 'pagehide', 'dispose']
  for (const action of cases) {
    const f = fixture(t)
    await f.start(); const lease = f.lease(); f.begin.resolve(lease); await tick()
    if (action === 'hidden') {
      Object.defineProperty(f.document, 'hidden', { configurable: true, value: true })
      f.document.dispatchEvent(new f.dom.window.Event('visibilitychange'))
      Object.defineProperty(f.document, 'hidden', { configurable: true, value: false })
      f.document.dispatchEvent(new f.dom.window.Event('visibilitychange'))
      f.key('keydown', 'k', 'KeyK', { metaKey: true }); f.key('keyup', 'k', 'KeyK', { metaKey: true }); f.key('keyup', 'Meta', 'MetaLeft')
      assert.equal(f.begins.length, 1, 'showing the document does not silently reacquire a lease')
    } else if (action === 'blur') f.dom.window.dispatchEvent(new f.dom.window.Event('blur'))
    else if (action === 'pagehide') f.dom.window.dispatchEvent(new f.dom.window.Event('pagehide'))
    else f.editor.dispose()
    assert.deepEqual(f.ends[0], { type: 'cancel', requestId: lease.requestId, nonce: lease.nonce }, `${action} cancels this exact lease`)
    assert.equal(f.busy.at(-1), false)
    f.dom.window.dispatchEvent(new f.dom.window.Event('pagehide'))
    assert.equal(f.ends.length, 1, 'lifecycle listeners detach or remain inert after cancellation')
  }
})

test('a changed disabled-command row cancels capture but preserves the users typed draft', async t => {
  const f = fixture(t)
  f.input.value = 'Command+Alt+D'; f.input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  await f.start(); const lease = f.lease(); f.begin.resolve(lease); await tick()
  f.editor.update(status({ commandShortcuts: [{ command: 'open', title: 'Open', accelerator: 'Command+J', canAssign: false, status: 'unavailable' }] }), false)
  await tick()
  assert.deepEqual(f.ends[0], { type: 'cancel', requestId: lease.requestId, nonce: lease.nonce })
  assert.equal(f.input.value, 'Command+Alt+D')
  assert.equal(f.saves.length, 0)
})

test('begin and end failures leave the typed draft intact and clear pending recording state', async t => {
  const f = fixture(t)
  f.input.value = 'Command+Alt+D'; f.input.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  await f.start(); f.begin.reject(Error('private host diagnostic')); await tick()
  assert.equal(f.input.value, 'Command+Alt+D')
  assert.equal(f.busy.at(-1), false)
  assert.equal(f.saves.length, 0)

  const next = f.nextBegin()
  await f.start(); const lease = f.lease(); next.resolve(lease); await tick()
  f.key('keydown', 'k', 'KeyK', { metaKey: true }); f.key('keyup', 'k', 'KeyK', { metaKey: true }); f.key('keyup', 'Meta', 'MetaLeft'); await tick()
  assert.equal(f.input.value, 'Command+Alt+D')
  f.end.reject(Error('private Host path')); await tick()
  assert.equal(f.input.value, 'Command+Alt+D')
  assert.equal(f.busy.at(-1), false)
  assert.equal(f.saves.length, 0)
  const alerts = Array.from(f.document.querySelectorAll('[role="alert"]')) as HTMLElement[]
  const alert = alerts.find(node => !node.hidden)
  assert.match(alert?.textContent ?? '', /could not be confirmed/u)
  assert.doesNotMatch(alert?.textContent ?? '', /private|Host path/u)
})
