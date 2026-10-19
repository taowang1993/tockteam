import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { test } from 'node:test'
import { actionSource, commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import { captureTrustedRaycastPriorApp, TrustedRaycastOrigin, type TrustedRaycastNativeDeps } from '../src/trusted-raycast-native.ts'

const action = actionSource(`React.createElement(api.Action.Paste,{content:{text:'Original 李',html:'<p>Original 李</p>'},onPaste:()=>api.updateCommandMetadata({subtitle:'Own Paste Completed'})})`)

async function originFixture() {
  const origin = new TrustedRaycastOrigin(), events = new EventEmitter(), log: string[] = []
  const deny = (): never => { throw Error('External effects prohibited') }
  const deps: TrustedRaycastNativeDeps = { ownAppNames: ['TockTeam Desktop'], execFile: deny, readClipboard: deny, writeClipboard: deny, readClipboardFormats: deny, readClipboardBuffer: deny, writeClipboardBuffer: deny }
  const workbench = { isDestroyed: () => false, isFocused: () => true, show: () => { log.push('show'); origin.clear() }, webContents: { isDestroyed: () => false, getURL: () => 'http://localhost/tocktutor', on: events.on.bind(events), insertText: async () => { throw Error('Text-only fallback prohibited') }, paste: () => { log.push('paste') } } }
  await origin.capture(() => captureTrustedRaycastPriorApp(deps, workbench))
  return { origin, events, log, workbench }
}

test('actual Main sends rich Paste to the original TockTeam browser document and then hides only the launcher', { timeout: 30_000 }, async t => {
  const f = await originFixture()
  const command = await commandOwnerFixture(t, action, 'view', {}, 'own-paste-main', {
    pasteOrigin: f.origin,
    paste: async () => { throw Error('Own Paste must not request an external process') },
    clipboardWrite: wire => { f.log.push('write'); assert.deepEqual(JSON.parse(wire), { kind: 'copy', concealed: false, content: { text: 'Original 李', html: '<p>Original 李</p>' } }); return true },
  })
  await command.open(); await command.invoke('Paste in Active App')
  const outcome = await command.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
  assert.equal(outcome.succeeded, true, outcome.message)
  await command.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Own Paste Completed')
  assert.deepEqual(f.log, ['write', 'paste', 'show'])
  assert.equal(command.windowVisible(), false)
  assert.equal(command.nativeCalls(), 0)
})

for (const boundary of ['origin', 'recapture', 'reload', 'crash', 'document', 'workbench', 'url', 'launcher', 'deny'] as const) test(`Main refuses own Paste after ${boundary} changes during preparation`, { timeout: 30_000 }, async t => {
  const f = await originFixture(), preparation = Promise.withResolvers<void>(), started = Promise.withResolvers<void>()
  const command = await commandOwnerFixture(t, action, 'view', {}, `own-paste-${boundary}`, {
    pasteOrigin: f.origin,
    paste: async () => { throw Error('No external fallback is permitted') },
    clipboardPrepare: async () => { f.log.push('prepare'); started.resolve(); await preparation.promise },
    clipboardWrite: () => { f.log.push('write'); return true },
    clipboardDiscard: () => { f.log.push('discard') },
  })
  try {
    await command.open(); await command.invoke('Paste in Active App'); await started.promise
    if (boundary === 'origin') f.origin.clear()
    else if (boundary === 'recapture') { const next = await originFixture(); await f.origin.capture(async () => next.origin.current) }
    else if (boundary === 'reload') f.events.emit('did-start-navigation', {}, f.workbench.webContents.getURL(), false, true)
    else if (boundary === 'crash') f.events.emit('render-process-gone')
    else if (boundary === 'document') f.workbench.webContents.isDestroyed = () => true
    else if (boundary === 'workbench') f.workbench.isDestroyed = () => true
    else if (boundary === 'url') f.workbench.webContents.getURL = () => 'http://localhost/replacement'
    else if (boundary === 'launcher') command.loseWindow()
    else command.denyEffects()
    preparation.resolve()
    const outcome = await command.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
    assert.equal(outcome.succeeded, false)
    assert.deepEqual(f.log, ['prepare', 'discard'])
    assert.deepEqual(command.clipboardWrites, [])
    assert.equal(command.windowVisible(), true)
    assert.equal(command.runtimeMessages.some(message => message.type === 'metadata' && message.subtitle === 'Own Paste Completed'), false)
    assert.equal(command.nativeCalls(), 0)
  } finally { preparation.resolve(); await command.owner.close() }
})

for (const failure of ['prepare', 'write', 'paste'] as const) test(`Main reports own ${failure} refusal without showing the workbench or publishing success`, { timeout: 30_000 }, async t => {
  const f = await originFixture()
  if (failure === 'paste') f.workbench.webContents.paste = () => { f.log.push('paste-refused'); throw Error('Fixture dispatch refused') }
  const command = await commandOwnerFixture(t, action, 'view', {}, `own-paste-refuse-${failure}`, {
    pasteOrigin: f.origin,
    clipboardPrepare: async () => { f.log.push('prepare'); if (failure === 'prepare') throw Error('Fixture preparation refused') },
    clipboardWrite: () => { f.log.push('write'); return failure !== 'write' },
    clipboardDiscard: () => { f.log.push('discard') },
  })
  await command.open(); await command.invoke('Paste in Active App')
  const outcome = await command.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
  assert.equal(outcome.succeeded, false)
  assert.deepEqual(f.log, failure === 'prepare' ? ['prepare'] : failure === 'write' ? ['prepare', 'write', 'discard'] : ['prepare', 'write', 'paste-refused', 'discard'])
  assert.equal(command.windowVisible(), true)
  assert.equal(command.runtimeMessages.some(message => message.type === 'metadata' && message.subtitle === 'Own Paste Completed'), false)
})

test('a foreground no-view command pastes a number into its original own window', { timeout: 30_000 }, async t => {
  const f = await originFixture()
  const command = await commandOwnerFixture(t, `exports.default=async()=>{await api.Clipboard.paste(42);await api.updateCommandMetadata({subtitle:'Number Pasted'})}`, 'no-view', {}, 'own-paste-number', { pasteOrigin: f.origin })
  await command.open()
  await command.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Number Pasted')
  assert.deepEqual(command.clipboardWrites, [{ kind: 'copy', concealed: false, content: { text: '42' } }])
  assert.deepEqual(f.log, ['paste', 'show'])
  assert.equal(command.windowVisible(), false)
})

test('own Paste retains file data through the real SDK and Main without a text-only fallback', { timeout: 30_000 }, async t => {
  const f = await originFixture()
  const code = actionSource(`React.createElement(api.Action.Paste,{content:{file:new URL('file:///fixture/Own%20File%20%E6%9D%8E.txt')},onPaste:()=>api.updateCommandMetadata({subtitle:'File Pasted'})})`)
  const command = await commandOwnerFixture(t, code, 'view', {}, 'own-paste-file', { pasteOrigin: f.origin })
  await command.open(); await command.invoke('Paste in Active App')
  const outcome = await command.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
  assert.equal(outcome.succeeded, true, outcome.message)
  await command.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'File Pasted')
  assert.deepEqual(command.clipboardWrites, [{ kind: 'copy', concealed: false, content: { file: '/fixture/Own File 李.txt' } }])
  assert.deepEqual(f.log, ['paste', 'show'])
})

test('an explicit menu action keeps the fresh external-target policy even when an own window was captured earlier', { timeout: 30_000 }, async t => {
  const f = await originFixture(), captures: unknown[] = []
  let external = 0
  const externalTarget = { pid: 42, startedAt: 1700000000000000, bundleId: 'com.example.editor', path: '/Applications/Editor.app' }
  const code = `exports.default=()=>React.createElement(api.MenuBarExtra,{title:'Own Paste Policy'},React.createElement(api.MenuBarExtra.Item,{title:'Paste',onAction:async()=>{await api.Clipboard.paste('Menu Text');await api.updateCommandMetadata({subtitle:'Menu Pasted'})}}))`
  const command = await commandOwnerFixture(t, code, 'menu-bar', {}, 'own-paste-menu', {
    pasteOrigin: f.origin,
    pasteTargetForSession: (mode, launchType) => { captures.push({ mode, launchType }); return async (isCurrent, signal) => ({ target: externalTarget, isCurrent, signal }) },
    paste: async (request, target, isCurrent) => {
      assert.equal(isCurrent(), true)
      assert.deepEqual((await target(isCurrent, new AbortController().signal)).target, externalTarget)
      assert.deepEqual(request, { kind: 'copy', concealed: false, content: { text: 'Menu Text' } })
      external++
    },
  })
  await command.open(); await command.ready()
  const menu = command.menuSnapshots.at(-1)!
  command.menuClick(menu.generation, menu.rows[0]!.eventId, 'left-click')
  await command.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Menu Pasted')
  assert.deepEqual(captures, [{ mode: 'menu-bar', launchType: 'userInitiated' }])
  assert.equal(external, 1)
  assert.deepEqual(f.log, [])
  assert.deepEqual(command.clipboardWrites, [])
})
