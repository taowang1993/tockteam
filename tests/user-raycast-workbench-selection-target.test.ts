import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { test } from 'node:test'
import { captureTrustedRaycastPriorApp, type TrustedRaycastNativeDeps } from '../src/trusted-raycast-native.ts'

const selected = '  exact selection 李\nwith whitespace  '

function fixture(options: { execute?: () => Promise<unknown>; available?: boolean } = {}) {
  const events = new EventEmitter(), calls: unknown[][] = []
  let url = 'http://localhost/workbench', windowDestroyed = false, contentsDestroyed = false, focused = true
  const contents = {
    isDestroyed: () => contentsDestroyed,
    getURL: () => url,
    insertText: async () => { throw Error('Workbench mutation is prohibited in this fixture') },
    paste: () => { throw Error('Workbench paste is prohibited in this fixture') },
    on: events.on.bind(events),
    ...(options.available === false ? {} : { executeJavaScriptInIsolatedWorld: async (...args: unknown[]) => { calls.push(args); return options.execute ? options.execute() : selected } }),
  }
  const workbench = {
    isDestroyed: () => windowDestroyed,
    isFocused: () => focused,
    show: () => { throw Error('Workbench focus and show effects are prohibited in this fixture') },
    webContents: contents,
  }
  const forbidden = (): never => { throw Error('Native, clipboard and external-app effects are prohibited in this fixture') }
  const native: TrustedRaycastNativeDeps = {
    execFile: forbidden, ownAppNames: ['TockTeam Desktop'], readClipboard: forbidden, readClipboardBuffer: forbidden,
    readClipboardFormats: forbidden, writeClipboard: forbidden, writeClipboardBuffer: forbidden,
  }
  return {
    calls, events, native, workbench,
    setURL(value: string) { url = value },
    destroyWindow() { windowDestroyed = true },
    destroyContents() { contentsDestroyed = true },
    setFocused(value: boolean) { focused = value },
  }
}

async function capture(f: ReturnType<typeof fixture>) {
  const prior = await captureTrustedRaycastPriorApp(f.native, f.workbench)
  assert.ok(prior)
  assert.equal(typeof prior.readSelectedText, 'function')
  return prior
}

test('captured workbench selection reads preserve exact text through the fixed isolated world', async () => {
  const f = fixture(), prior = await capture(f), controller = new AbortController()
  assert.equal(await prior.readSelectedText!(() => true, controller.signal), selected)
  assert.equal(f.calls.length, 1)
  assert.equal(f.calls[0]![0], 1004)
  assert.equal(Array.isArray(f.calls[0]![1]), true)
  assert.deepEqual(Object.keys((f.calls[0]![1] as Array<Record<string, unknown>>)[0]!), ['code'])
  assert.equal(f.calls[0]![2], false)
})

test('currentness and abort are checked before and after a pending workbench read', async t => {
  await t.test('already stale owner does not query the document', async () => {
    const f = fixture(), prior = await capture(f)
    await assert.rejects(prior.readSelectedText!(() => false, new AbortController().signal), /captured selection is no longer current/)
    assert.equal(f.calls.length, 0)
  })
  await t.test('already aborted request does not query the document', async () => {
    const f = fixture(), prior = await capture(f), controller = new AbortController(); controller.abort()
    await assert.rejects(prior.readSelectedText!(() => true, controller.signal), /captured selection is no longer current/)
    assert.equal(f.calls.length, 0)
  })
  await t.test('owner becomes stale while JavaScript is pending', async () => {
    let release!: (value: unknown) => void, started!: () => void, live = true
    const began = new Promise<void>(resolve => { started = resolve })
    const f = fixture({ execute: () => { started(); return new Promise(resolve => { release = resolve }) } }), prior = await capture(f)
    const pending = prior.readSelectedText!(() => live, new AbortController().signal)
    await began; live = false; release(selected)
    await assert.rejects(pending, /captured selection is no longer current/)
    assert.equal(f.calls.length, 1)
  })
  await t.test('request is aborted while JavaScript is pending', async () => {
    let release!: (value: unknown) => void, started!: () => void
    const began = new Promise<void>(resolve => { started = resolve })
    const f = fixture({ execute: () => { started(); return new Promise(resolve => { release = resolve }) } }), prior = await capture(f)
    const controller = new AbortController(), pending = prior.readSelectedText!(() => true, controller.signal)
    await began; controller.abort(); release(selected)
    await assert.rejects(pending, /captured selection is no longer current/)
    assert.equal(f.calls.length, 1)
  })
})

test('document lifecycle changes before a read retire the captured document without retargeting', async t => {
  const invalidations: Array<[string, (f: ReturnType<typeof fixture>) => void]> = [
    ['same-address main-frame reload', f => f.events.emit('did-start-navigation', {}, f.workbench.webContents.getURL(), false, true)],
    ['renderer crash', f => f.events.emit('render-process-gone', {}, { reason: 'crashed' })],
    ['window destruction', f => f.destroyWindow()],
    ['contents destruction', f => f.destroyContents()],
    ['URL replacement', f => f.setURL('http://localhost/replacement')],
  ]
  for (const [label, invalidate] of invalidations) await t.test(label, async () => {
    const f = fixture(), prior = await capture(f); invalidate(f)
    await assert.rejects(prior.readSelectedText!(() => true, new AbortController().signal), /captured paste target is unavailable/)
    assert.equal(f.calls.length, 0)
  })
})

test('document lifecycle changes while a read is pending cannot retarget its result', async t => {
  const invalidations: Array<[string, (f: ReturnType<typeof fixture>) => void]> = [
    ['same-address main-frame reload', f => f.events.emit('did-start-navigation', {}, f.workbench.webContents.getURL(), false, true)],
    ['renderer crash', f => f.events.emit('render-process-gone', {}, { reason: 'crashed' })],
    ['window destruction', f => f.destroyWindow()],
    ['contents destruction', f => f.destroyContents()],
    ['URL replacement', f => f.setURL('http://localhost/replacement')],
  ]
  for (const [label, invalidate] of invalidations) await t.test(label, async () => {
    let release!: (value: unknown) => void, started!: () => void
    const began = new Promise<void>(resolve => { started = resolve })
    const f = fixture({ execute: () => { started(); return new Promise(resolve => { release = resolve }) } }), prior = await capture(f)
    const pending = prior.readSelectedText!(() => true, new AbortController().signal)
    await began; invalidate(f); release(selected)
    await assert.rejects(pending, /captured paste target is unavailable/)
    assert.equal(f.calls.length, 1)
  })
})

test('subframe and same-document navigation preserve the captured target', async () => {
  const f = fixture(), prior = await capture(f), url = f.workbench.webContents.getURL()
  f.events.emit('did-start-navigation', {}, url, false, false)
  f.events.emit('did-start-navigation', {}, url, true, true)
  assert.equal(await prior.readSelectedText!(() => true, new AbortController().signal), selected)
  assert.equal(f.calls.length, 1)
})

test('a fresh capture can read a replacement document while the retired capture stays revoked', async () => {
  const f = fixture(), old = await capture(f)
  f.events.emit('did-start-navigation', {}, f.workbench.webContents.getURL(), false, true)
  f.setURL('http://localhost/replacement')
  const fresh = await capture(f)
  await assert.rejects(old.readSelectedText!(() => true, new AbortController().signal), /captured paste target is unavailable/)
  assert.equal(await fresh.readSelectedText!(() => true, new AbortController().signal), selected)
  assert.equal(f.calls.length, 1)
  assert.equal(f.events.listenerCount('did-start-navigation'), 1)
  assert.equal(f.events.listenerCount('render-process-gone'), 1)
})

test('unavailable and malformed workbench selections fail without using another source', async t => {
  await t.test('missing isolated-world capability', async () => {
    const f = fixture({ available: false }), prior = await capture(f)
    await assert.rejects(prior.readSelectedText!(() => true, new AbortController().signal), /Selected text is unavailable/)
    assert.equal(f.calls.length, 0)
  })
  for (const [label, value] of [['empty', ''], ['missing selection', null], ['oversized', 'x'.repeat(65537)], ['ill-formed Unicode', '\ud800']] as const) await t.test(label, async () => {
    const f = fixture({ execute: async () => value }), prior = await capture(f)
    await assert.rejects(prior.readSelectedText!(() => true, new AbortController().signal), /No valid selected text/)
    assert.equal(f.calls.length, 1)
  })
})
