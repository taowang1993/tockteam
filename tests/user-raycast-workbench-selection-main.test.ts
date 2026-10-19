import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { test } from 'node:test'
import { actionSource, commandOwnerFixture, sourceAction } from './fixtures/user-raycast-command-owner.ts'
import { captureTrustedRaycastPriorApp, TrustedRaycastOrigin, type TrustedRaycastNativeDeps } from '../src/trusted-raycast-native.ts'

const selected = '  Original 李\n\n'
const action = actionSource(sourceAction('Read Selection', `const text=await api.getSelectedText();await api.updateCommandMetadata({subtitle:'Selected:'+text})`))

async function originFixture(read: () => Promise<unknown> = async () => selected) {
  const origin = new TrustedRaycastOrigin(), events = new EventEmitter(), calls: string[] = []
  const deny = (): never => { throw Error('Native, clipboard and mutation effects prohibited') }
  const deps: TrustedRaycastNativeDeps = { ownAppNames: ['TockTeam Desktop'], execFile: deny, readClipboard: deny, writeClipboard: deny, readClipboardFormats: deny, readClipboardBuffer: deny, writeClipboardBuffer: deny }
  const workbench = { isDestroyed: () => false, isFocused: () => true, show: deny, webContents: {
    isDestroyed: () => false, getURL: () => 'http://localhost/tocktutor', on: events.on.bind(events), insertText: deny, paste: deny,
    executeJavaScriptInIsolatedWorld: async (world: number, scripts: Array<{code: string}>, userGesture: boolean) => {
      assert.equal(world, 1004); assert.equal(scripts.length, 1); assert.equal(userGesture, false)
      assert.equal(typeof scripts[0]!.code, 'string'); calls.push('read'); return read()
    },
  } }
  await origin.capture(() => captureTrustedRaycastPriorApp(deps, workbench))
  return { origin, events, calls, workbench }
}

test('actual Main reads exact selected text from the original own TockTeam document without clipboard or focus effects', { timeout: 30_000 }, async t => {
  const f = await originFixture()
  const command = await commandOwnerFixture(t, action, 'view', {}, 'own-selected-main', {
    pasteOrigin: f.origin,
    selectionRead: () => { throw Error('Own selection must not read an external process') },
  })
  await command.open(); await command.invoke('Read Selection')
  const outcome = await command.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
  assert.equal(outcome.succeeded, true, outcome.message)
  await command.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Selected:'+selected)
  assert.deepEqual(f.calls, ['read'])
  assert.equal(command.windowVisible(), true)
  assert.equal(command.nativeCalls(), 0)
  assert.deepEqual(command.clipboardWrites, [])
})

for (const boundary of ['origin', 'document'] as const) test(`Main rechecks the own ${boundary} before publishing a completed asynchronous read`, { timeout: 30_000 }, async t => {
  const f = await originFixture(), original = f.origin.current!
  await f.origin.capture(async () => Object.freeze({ ...original, readSelectedText: (current: () => boolean, signal: AbortSignal) => original.readSelectedText!(current, signal).then(value => {
    queueMicrotask(() => { if (boundary === 'origin') f.origin.clear(); else f.events.emit('render-process-gone') })
    return value
  }) }))
  const command = await commandOwnerFixture(t, action, 'view', {}, `own-selected-publish-${boundary}`, { pasteOrigin: f.origin })
  await command.open(); await command.invoke('Read Selection')
  const outcome = await command.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
  assert.equal(outcome.succeeded, false, 'A completed read cannot publish into a retired origin or document')
  assert.equal(command.runtimeMessages.some(message => message.type === 'metadata' && message.subtitle === 'Selected:'+selected), false)
  assert.deepEqual(command.clipboardWrites, [])
})

for (const boundary of ['origin', 'recapture', 'reload', 'crash', 'document', 'workbench', 'url', 'launcher', 'deny'] as const) test(`Main rejects own selected text after ${boundary} changes during the read`, { timeout: 30_000 }, async t => {
  const pending = Promise.withResolvers<unknown>(), started = Promise.withResolvers<void>()
  const f = await originFixture(() => { started.resolve(); return pending.promise })
  const command = await commandOwnerFixture(t, action, 'view', {}, `own-selected-${boundary}`, {
    pasteOrigin: f.origin,
    selectionRead: () => { throw Error('No external fallback is permitted') },
  })
  try {
    await command.open(); await command.invoke('Read Selection'); await started.promise
    if (boundary === 'origin') f.origin.clear()
    else if (boundary === 'recapture') { const next = await originFixture(); await f.origin.capture(async () => next.origin.current) }
    else if (boundary === 'reload') f.events.emit('did-start-navigation', {}, f.workbench.webContents.getURL(), false, true)
    else if (boundary === 'crash') f.events.emit('render-process-gone')
    else if (boundary === 'document') f.workbench.webContents.isDestroyed = () => true
    else if (boundary === 'workbench') f.workbench.isDestroyed = () => true
    else if (boundary === 'url') f.workbench.webContents.getURL = () => 'http://localhost/replacement'
    else if (boundary === 'launcher') command.loseWindow()
    else command.denyEffects()
    pending.resolve(selected)
    const outcome = await command.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
    assert.equal(outcome.succeeded, false)
    assert.equal(command.runtimeMessages.some(message => message.type === 'metadata' && message.subtitle === 'Selected:'+selected), false)
    assert.deepEqual(f.calls, ['read'])
    assert.equal(command.windowVisible(), true)
    assert.equal(command.nativeCalls(), 0)
    assert.deepEqual(command.clipboardWrites, [])
  } finally { pending.resolve(selected); await command.owner.close() }
})

for (const failure of ['empty', 'malformed', 'oversized', 'reader'] as const) test(`Main reports an own ${failure} selection without publishing text or reading the clipboard`, { timeout: 30_000 }, async t => {
  const f = await originFixture(async () => {
    if (failure === 'reader') throw Error('Fixture reader refused')
    return failure === 'empty' ? '' : failure === 'oversized' ? '李'.repeat(32768) : { text: selected }
  })
  const command = await commandOwnerFixture(t, action, 'view', {}, `own-selected-invalid-${failure}`, { pasteOrigin: f.origin })
  await command.open(); await command.invoke('Read Selection')
  const outcome = await command.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
  assert.equal(outcome.succeeded, false)
  assert.equal(command.runtimeMessages.some(message => message.type === 'metadata'), false)
  assert.deepEqual(command.clipboardWrites, [])
  assert.equal(command.nativeCalls(), 0)
})

test('a foreground no-view command reads its captured own selection during startup', { timeout: 30_000 }, async t => {
  const f = await originFixture()
  const command = await commandOwnerFixture(t, `exports.default=async()=>{const text=await api.getSelectedText();await api.updateCommandMetadata({subtitle:'Startup:'+text})}`, 'no-view', {}, 'own-selected-startup', { pasteOrigin: f.origin })
  await command.open()
  await command.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Startup:'+selected)
  assert.deepEqual(f.calls, ['read'])
  assert.equal(command.windowVisible(), true)
  assert.deepEqual(command.clipboardWrites, [])
})

test('an explicit menu read uses its external target instead of a previously captured own document', { timeout: 30_000 }, async t => {
  const f = await originFixture(), requests: unknown[] = []
  const code = `exports.default=()=>React.createElement(api.MenuBarExtra,{title:'Selection Policy'},React.createElement(api.MenuBarExtra.Item,{title:'Read',onAction:async()=>{const text=await api.getSelectedText();await api.updateCommandMetadata({subtitle:'Menu:'+text})}}))`
  const command = await commandOwnerFixture(t, code, 'menu-bar', {}, 'own-selected-menu', {
    pasteOrigin: f.origin,
    selectionRead: (current, signal, request) => { assert.equal(current(), true); assert.equal(signal.aborted, false); requests.push(request); return 'External Menu Text' },
  })
  await command.open(); await command.ready()
  const menu = command.menuSnapshots.at(-1)!
  command.menuClick(menu.generation, menu.rows[0]!.eventId, 'left-click')
  await command.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Menu:External Menu Text')
  assert.deepEqual(f.calls, [])
  assert.deepEqual(requests, [{ kind: 'text' }])
  assert.deepEqual(command.clipboardWrites, [])
})

test('an own window capture does not replace the separate Finder-selection reader', { timeout: 30_000 }, async t => {
  const f = await originFixture(), requests: unknown[] = []
  const code = actionSource(sourceAction('Read Finder', `const items=await api.getSelectedFinderItems();await api.updateCommandMetadata({subtitle:'Finder:'+JSON.stringify(items)})`))
  const command = await commandOwnerFixture(t, code, 'view', {}, 'own-selected-finder', {
    pasteOrigin: f.origin,
    selectionRead: (_current, _signal, request) => { requests.push(request); return [] },
  })
  await command.open(); await command.invoke('Read Finder')
  await command.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Finder:[]')
  assert.deepEqual(f.calls, [])
  assert.deepEqual(requests, [{ kind: 'finder' }])
  assert.deepEqual(command.clipboardWrites, [])
})
