import assert from 'node:assert/strict'
import { test } from 'node:test'
import { actionSource, commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import { createUserRaycastSelectedTextReader, type UserRaycastSelectionTarget } from '../src/user-raycast-selected-text.ts'
import { pastePreparedUserRaycastClipboard, type UserRaycastPasteBridge } from '../src/user-raycast-paste.ts'

const original: UserRaycastSelectionTarget = { pid: 41, startedAt: 1700000000123456, bundleId: 'com.example.editor', path: '/Applications/Editor.app' }
const pasteAction = actionSource(`React.createElement(api.Action.Paste,{content:{text:'Before 李',html:'<p>Before 李</p>'},onPaste:()=>api.updateCommandMetadata({subtitle:'Paste Callback Completed'})})`)

function bridge(log: string[], options: { prepare?: () => Promise<void>; accept?: boolean } = {}): UserRaycastPasteBridge {
  return {
    pasteAbiVersion: 1,
    preparePasteTarget: wire => { log.push('target'); assert.deepEqual(JSON.parse(wire), original); return { target: true } },
    activatePasteTarget: () => { log.push('activate'); return true },
    pasteTargetReady: () => { log.push('ready'); return true },
    prepare: async wire => { log.push('prepare'); assert.deepEqual(JSON.parse(wire), { kind: 'copy', content: { text: 'Before 李', html: '<p>Before 李</p>' }, concealed: false }); await options.prepare?.(); return { content: true } },
    write: () => { log.push('write'); return options.accept !== false },
    commitPaste: (_target, current, write) => { if (!current() || !write()) return false; log.push('input'); return true },
    discard: () => { log.push('discard') },
    discardPasteTarget: () => { log.push('discard-target') },
  }
}

test('actual Main bindings keep the original external process and hide only after accepted Paste', { timeout: 30_000 }, async t => {
  const log: string[] = [], queries: unknown[] = []
  let front = original
  const reader = createUserRaycastSelectedTextReader({ helperPath: '/fixture/applications-helper', platform: 'darwin', ownProcessId: 7,
    query: async request => { queries.push(request); assert.equal(request.kind, 'selection-target'); return front },
  })
  t.after(() => reader.close())
  await reader.capture()
  const f = await commandOwnerFixture(t, pasteAction, 'view', {}, 'paste-main-owner', {
    pasteTargetForSession: reader.targetForSession,
    paste: (request, target, isCurrent, hide) => pastePreparedUserRaycastClipboard(request, target, { bridge: bridge(log), isCurrent, hide: () => { log.push('hide'); hide() } }),
  })
  await f.open()
  front = { ...original, pid: 42, startedAt: original.startedAt + 1, path: '/Applications/Other.app' }
  await f.invoke('Paste in Active App')
  const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
  assert.equal(outcome.succeeded, true, outcome.message)
  await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Paste Callback Completed')
  assert.deepEqual(queries, [{ kind: 'selection-target', excludeProcessId: 7 }])
  assert.deepEqual(log, ['target', 'prepare', 'activate', 'ready', 'write', 'input', 'hide', 'discard', 'discard-target'])
  assert.equal(f.windowVisible(), false)
  assert.deepEqual(f.clipboardWrites, []); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
})

for (const boundary of ['window', 'opening'] as const) test(`Main refuses Paste after ${boundary} loss during preparation without activation, write, input or hide`, { timeout: 30_000 }, async t => {
  const log: string[] = [], preparation = Promise.withResolvers<void>(), started = Promise.withResolvers<void>()
  const reader = createUserRaycastSelectedTextReader({ helperPath: '/fixture/applications-helper', platform: 'darwin', ownProcessId: 7, query: async () => original })
  t.after(() => reader.close())
  await reader.capture()
  const f = await commandOwnerFixture(t, pasteAction, 'view', {}, `paste-main-${boundary}`, {
    pasteTargetForSession: reader.targetForSession,
    paste: (request, target, isCurrent, hide) => pastePreparedUserRaycastClipboard(request, target, { bridge: bridge(log, { prepare: () => { started.resolve(); return preparation.promise } }), isCurrent, hide }),
  })
  try {
    await f.open(); await f.invoke('Paste in Active App'); await started.promise
    if (boundary === 'window') f.loseWindow(); else reader.clear()
    preparation.resolve()
    const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
    assert.equal(outcome.succeeded, false)
    assert.equal(f.runtimeMessages.some(message => message.type === 'metadata' && message.subtitle === 'Paste Callback Completed'), false)
    assert.deepEqual(log, ['target', 'prepare', 'discard', 'discard-target'])
    assert.equal(f.windowVisible(), true); assert.equal(f.nativeCalls(), 0)
  } finally { preparation.resolve(); await f.owner.close() }
})

test('Main rejects denied Paste before reaching the bridge and keeps the launcher visible', { timeout: 30_000 }, async t => {
  let calls = 0
  const f = await commandOwnerFixture(t, pasteAction, 'view', {}, 'paste-main-denied', { paste: async () => { calls++; throw Error('Must not reach this bridge') } })
  await f.open(); f.denyEffects(); await f.invoke('Paste in Active App')
  const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
  assert.equal(outcome.succeeded, false); assert.equal(calls, 0); assert.equal(f.windowVisible(), true)
  assert.equal(f.runtimeMessages.some(message => message.type === 'metadata' && message.subtitle === 'Paste Callback Completed'), false)
})

test('a refused clipboard publication cannot report Paste success or hide the launcher', { timeout: 30_000 }, async t => {
  const log: string[] = []
  const reader = createUserRaycastSelectedTextReader({ helperPath: '/fixture/applications-helper', platform: 'darwin', ownProcessId: 7, query: async () => original })
  t.after(() => reader.close()); await reader.capture()
  const f = await commandOwnerFixture(t, pasteAction, 'view', {}, 'paste-main-refused', {
    pasteTargetForSession: reader.targetForSession,
    paste: (request, target, isCurrent, hide) => pastePreparedUserRaycastClipboard(request, target, { bridge: bridge(log, { accept: false }), isCurrent, hide }),
  })
  await f.open(); await f.invoke('Paste in Active App')
  const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
  assert.equal(outcome.succeeded, false); assert.equal(f.windowVisible(), true)
  assert.equal(log.includes('input'), false)
  assert.deepEqual(log.slice(-2), ['discard', 'discard-target'])
})

test('a canceled Paste stops polling the captured application before the next native query', { timeout: 30_000 }, async t => {
  const log: string[] = []
  const reader = createUserRaycastSelectedTextReader({ helperPath: '/fixture/applications-helper', platform: 'darwin', ownProcessId: 7, query: async () => original })
  t.after(() => reader.close())
  await reader.capture()
  const waiting: UserRaycastPasteBridge = { ...bridge(log), pasteTargetReady: () => { log.push('ready'); return false } }
  const f = await commandOwnerFixture(t, pasteAction, 'view', {}, 'paste-main-poll', {
    pasteTargetForSession: reader.targetForSession,
    paste: (request, target, isCurrent, hide) => pastePreparedUserRaycastClipboard(request, target, {
      bridge: waiting, isCurrent, hide,
      wait: async () => { log.push('cancel'); reader.clear() },
    }),
  })
  await f.open()
  await f.invoke('Paste in Active App')
  const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'action-0')
  assert.equal(outcome.succeeded, false)
  assert.equal(f.runtimeMessages.some(message => message.type === 'metadata' && message.subtitle === 'Paste Callback Completed'), false)
  assert.equal(f.windowVisible(), true)
  assert.equal(f.nativeCalls(), 0)
  assert.deepEqual(log, ['target', 'prepare', 'activate', 'ready', 'cancel', 'discard', 'discard-target'])
})
