import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { test } from 'node:test'
import { captureTrustedRaycastPriorApp, type TrustedRaycastNativeDeps } from '../src/trusted-raycast-native.ts'

function fixture() {
  const events = new EventEmitter(), calls: string[] = []
  let shown = 0, url = 'http://localhost/workbench', windowDestroyed = false, contentsDestroyed = false
  let focused = true, pasteHandler = () => { calls.push('paste') }, showHandler = () => {}
  const contents = {
    isDestroyed: () => contentsDestroyed,
    getURL: () => url,
    insertText: async (_text: string) => { calls.push('insertText') },
    paste: () => pasteHandler(),
    on: events.on.bind(events),
  }
  const workbench = {
    isDestroyed: () => windowDestroyed,
    isFocused: () => focused,
    show: () => { shown++; calls.push('show'); showHandler() },
    webContents: contents,
  }
  const forbidden = (): never => { throw Error('Native and clipboard effects are prohibited in this fixture') }
  const native: TrustedRaycastNativeDeps = {
    execFile: forbidden, ownAppNames: ['TockTeam Desktop'], readClipboard: forbidden, readClipboardBuffer: forbidden,
    readClipboardFormats: forbidden, writeClipboard: forbidden, writeClipboardBuffer: forbidden,
  }
  return {
    calls, events, native, shown: () => shown,
    setURL(value: string) { url = value }, setFocused(value: boolean) { focused = value },
    destroyWindow() { windowDestroyed = true }, destroyContents() { contentsDestroyed = true },
    onPaste(callback: () => void) { pasteHandler = callback }, onShow(callback: () => void) { showHandler = callback },
    workbench,
  }
}

type Captured = NonNullable<Awaited<ReturnType<typeof captureTrustedRaycastPriorApp>>>
type PasteClipboardTarget = Captured & { pasteClipboard?: (write: () => boolean, current: () => boolean) => void }
async function capture(f: ReturnType<typeof fixture>): Promise<PasteClipboardTarget> {
  const target = await captureTrustedRaycastPriorApp(f.native, f.workbench)
  assert.ok(target)
  return target as PasteClipboardTarget
}
function paste(target: PasteClipboardTarget) {
  assert.equal(typeof target.pasteClipboard, 'function', 'captured workbench targets must expose rich Paste dispatch')
  return target.pasteClipboard!
}

test('a captured workbench target owns rich Paste and dispatches through its original contents', async () => {
  const f = fixture(), target = await capture(f), dispatch = paste(target)
  let writes = 0
  dispatch(() => { writes++; return true }, () => true)
  assert.equal(writes, 1)
  assert.deepEqual(f.calls, ['paste', 'show'])
  assert.equal(f.shown(), 1)
})

test('workbench Paste checks owner and document before publication and before dispatch', async () => {
  const f = fixture(), target = await capture(f), dispatch = paste(target)
  let current = true
  dispatch(() => { f.calls.push('write'); return true }, () => { f.calls.push('current'); return current })
  assert.equal(f.calls.indexOf('write') < f.calls.indexOf('paste'), true)
  assert.equal(f.calls.indexOf('paste') < f.calls.indexOf('show'), true)
  assert.equal(f.calls.filter(value => value === 'write').length, 1)
  assert.equal(f.shown(), 1)
})

test('workbench Paste refuses stale owner and failed publication without paste or show', async t => {
  await t.test('stale before write', async () => {
    const f = fixture(), dispatch = paste(await capture(f))
    let writes = 0
    assert.throws(() => dispatch(() => { writes++; return true }, () => false), /current|available/i)
    assert.equal(writes, 0); assert.deepEqual(f.calls, []); assert.equal(f.shown(), 0)
  })
  await t.test('clipboard preparation refuses', async () => {
    const f = fixture(), dispatch = paste(await capture(f))
    let writes = 0
    assert.throws(() => dispatch(() => { writes++; return false }, () => true), /accepted|Paste/i)
    assert.equal(writes, 1); assert.deepEqual(f.calls, []); assert.equal(f.shown(), 0)
  })
  await t.test('owner expires while write is held', async () => {
    const f = fixture(), dispatch = paste(await capture(f))
    let writes = 0, current = true
    assert.throws(() => dispatch(() => { writes++; current = false; return true }, () => current), /current|available/i)
    assert.equal(writes, 1); assert.deepEqual(f.calls, []); assert.equal(f.shown(), 0)
  })
})

test('same-URL reload, crash, destruction and URL replacement retire only the captured document', async t => {
  const invalidations: Array<[string, (f: ReturnType<typeof fixture>) => void]> = [
    ['same-URL main-frame reload', f => f.events.emit('did-start-navigation', {}, f.workbench.webContents.getURL(), false, true)],
    ['renderer crash', f => f.events.emit('render-process-gone', {}, { reason: 'crashed' })],
    ['window destroyed', f => f.destroyWindow()],
    ['contents destroyed', f => f.destroyContents()],
    ['URL changed', f => f.setURL('http://localhost/replacement')],
  ]
  for (const [name, invalidate] of invalidations) await t.test(name, async () => {
    const f = fixture(), old = paste(await capture(f)); invalidate(f)
    let writes = 0
    assert.throws(() => old(() => { writes++; return true }, () => true), /target.*unavailable/i)
    assert.equal(writes, 0); assert.deepEqual(f.calls, []); assert.equal(f.shown(), 0)
  })
})

test('subframe and same-document navigation preserve the captured workbench target', async () => {
  const f = fixture(), dispatch = paste(await capture(f)), url = f.workbench.webContents.getURL()
  f.events.emit('did-start-navigation', {}, url, false, false)
  f.events.emit('did-start-navigation', {}, url, true, true)
  dispatch(() => { f.calls.push('write'); return true }, () => true)
  assert.deepEqual(f.calls, ['write', 'paste', 'show']); assert.equal(f.shown(), 1)
})

test('a retired capture never retargets while a fresh capture owns a replacement document', async () => {
  const f = fixture(), old = paste(await capture(f))
  f.events.emit('did-start-navigation', {}, f.workbench.webContents.getURL(), false, true)
  f.setURL('http://localhost/replacement')
  const fresh = paste(await capture(f))
  let oldWrites = 0
  assert.throws(() => old(() => { oldWrites++; return true }, () => true), /target.*unavailable/i)
  fresh(() => { f.calls.push('write'); return true }, () => true)
  assert.equal(oldWrites, 0); assert.deepEqual(f.calls, ['write', 'paste', 'show'])
})

test('paste failures never show; accepted dispatch tolerates intentional show invalidation but detects destruction', async t => {
  await t.test('paste throws', async () => {
    const f = fixture(), dispatch = paste(await capture(f))
    f.onPaste(() => { f.calls.push('paste'); throw Error('Fixture paste failed') })
    assert.throws(() => dispatch(() => { f.calls.push('write'); return true }, () => true), /Fixture paste failed/)
    assert.deepEqual(f.calls, ['write', 'paste']); assert.equal(f.shown(), 0)
  })
  await t.test('accepted paste remains success if showing invalidates action focus', async () => {
    const f = fixture(), dispatch = paste(await capture(f))
    let current = true
    f.onShow(() => { current = false })
    assert.doesNotThrow(() => dispatch(() => { f.calls.push('write'); return true }, () => current))
    assert.deepEqual(f.calls, ['write', 'paste', 'show']); assert.equal(f.shown(), 1)
  })
  await t.test('document destruction during show is reported after accepted dispatch', async () => {
    const f = fixture(), dispatch = paste(await capture(f))
    f.onShow(() => f.destroyContents())
    assert.throws(() => dispatch(() => { f.calls.push('write'); return true }, () => true), /target.*unavailable/i)
    assert.deepEqual(f.calls, ['write', 'paste', 'show']); assert.equal(f.shown(), 1)
  })
})

test('missing rich paste method refuses before clipboard publication and shared observers stay bounded', async () => {
  const f = fixture()
  delete (f.workbench.webContents as { paste?: () => void }).paste
  const target = await capture(f), dispatch = paste(target)
  let writes = 0
  assert.throws(() => dispatch(() => { writes++; return true }, () => true), /paste.*unavailable|paste.*not available/i)
  assert.equal(writes, 0); assert.equal(f.shown(), 0)

  const shared = fixture()
  for (let index = 0; index < 20; index++) await capture(shared)
  assert.equal(shared.events.listenerCount('did-start-navigation'), 1)
  assert.equal(shared.events.listenerCount('render-process-gone'), 1)
})
