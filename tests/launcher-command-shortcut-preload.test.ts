import assert from 'node:assert/strict'
import test from 'node:test'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { LAUNCHER_COMMAND_SHORTCUT_IPC } from '../src/launcher-command-shortcut-contract.ts'

const intentId = `launcher-shortcut:${'a'.repeat(32)}`
const item = {
  id: 'user-raycast:legacy:translate', name: 'My Nickname', description: 'Translate', sourceExtension: 'User Extensions', commandInput: 'command',
  defaultAction: { actionId: 'launcher-action:open-1', description: 'Open Command' },
}
const info = {
  installationId: 'legacy', fallback: false,
  launch: { digest: 'a'.repeat(64), command: 'translate', title: 'Translate Official', arguments: [] },
}
const open = (resultSetId = 'launcher-results:2', activation: 'review' | 'automatic' = 'review') => ({
  type: 'open', intentId, resultSetId, item, info, activation,
})
const makeBridge = (invoke: (channel: string, args?: unknown) => unknown | Promise<unknown> = () => ({ ok: true })) => {
  const listeners = new Map<string, (...args: unknown[]) => void>()
  const calls: Array<{ channel: string; args: unknown[] }> = []
  const bridge = createLauncherPreloadBridge({
    invoke: async (channel, ...args) => { calls.push({ channel, args }); return invoke(channel, args[0]) },
    on: (channel, listener) => { listeners.set(channel, listener) },
  })
  return { bridge, listeners, calls }
}

test('refresh and dismiss use exact channels, validate snapshots, and require a new review frame', async () => {
  const { bridge, calls } = makeBridge(channel => channel === LAUNCHER_COMMAND_SHORTCUT_IPC.refresh ? open() : { ok: true })
  const request = { intentId, resultSetId: 'launcher-results:1' }
  const result = await (bridge as any).commandShortcutRefresh(request)
  assert.deepEqual(result, open())
  assert.ok(Object.isFrozen(result) && Object.isFrozen(result.info.launch))
  await (bridge as any).commandShortcutDismiss(request)
  assert.deepEqual(calls, [
    { channel: LAUNCHER_COMMAND_SHORTCUT_IPC.refresh, args: [request] },
    { channel: LAUNCHER_COMMAND_SHORTCUT_IPC.dismiss, args: [request] },
  ])
  await assert.rejects(() => (bridge as any).commandShortcutRefresh({ ...request, extra: true }))
  await assert.rejects(() => (bridge as any).commandShortcutRefresh(request, 'extra'))
  await assert.rejects(() => (bridge as any).commandShortcutDismiss(request, 'extra'))
})

test('refresh rejects stale identity, reused result set, automatic activation, and malformed dismissal acknowledgements', async () => {
  const request = { intentId, resultSetId: 'launcher-results:1' }
  for (const response of [
    open('launcher-results:1'),
    open('launcher-results:2', 'automatic'),
    { ...open(), intentId: `launcher-shortcut:${'b'.repeat(32)}` },
    { ...open(), item: { ...item, id: 'user-raycast:legacy:other' } },
  ]) {
    const { bridge } = makeBridge(() => response)
    await assert.rejects(() => (bridge as any).commandShortcutRefresh(request))
  }
  const { bridge } = makeBridge(() => ({ ok: true, extra: true }))
  await assert.rejects(() => (bridge as any).commandShortcutDismiss(request))
})

test('view events are validated, frozen, isolated per subscriber, and can replay the latest open', () => {
  const { bridge, listeners } = makeBridge()
  const receive = listeners.get(LAUNCHER_COMMAND_SHORTCUT_IPC.view)
  assert.ok(receive)
  receive({}, open())
  const seen: unknown[] = []
  const removeThrower = (bridge as any).onCommandShortcutView(() => { throw Error('subscriber') })
  const unsubscribe = (bridge as any).onCommandShortcutView((event: unknown) => seen.push(event))
  assert.equal(seen.length, 1)
  const received = seen[0] as any
  assert.equal(received.type, 'open')
  assert.ok(Object.isFrozen(received) && Object.isFrozen(received.item) && Object.isFrozen(received.info.launch))
  unsubscribe()
  removeThrower()
  receive({}, { type: 'close', intentId })
  const afterClose: unknown[] = []
  ;(bridge as any).onCommandShortcutView((event: unknown) => afterClose.push(event))
  assert.deepEqual(afterClose, [])
})

test('stale closes do not erase newer buffered opens and matching close suppresses replay', () => {
  const { bridge, listeners } = makeBridge()
  const receive = listeners.get(LAUNCHER_COMMAND_SHORTCUT_IPC.view)
  assert.ok(receive)
  const newerIntent = `launcher-shortcut:${'b'.repeat(32)}`
  receive({}, open('launcher-results:2'))
  receive({}, { type: 'close', intentId: `launcher-shortcut:${'c'.repeat(32)}` })
  const seen: unknown[] = []
  ;(bridge as any).onCommandShortcutView((event: unknown) => seen.push(event))
  assert.equal((seen[0] as any).intentId, intentId)
  receive({}, { type: 'close', intentId })
  receive({}, open('launcher-results:3'))
  receive({}, { type: 'close', intentId: newerIntent })
  const later: unknown[] = []
  ;(bridge as any).onCommandShortcutView((event: unknown) => later.push(event))
  assert.equal((later[0] as any).intentId, intentId)
})

test('refresh advances late replay only for its still-current cached frame and cannot revive a closed or replaced intent', async () => {
  for (const race of ['current', 'close', 'replace'] as const) {
    const gate = Promise.withResolvers<unknown>(), { bridge, listeners } = makeBridge(() => gate.promise)
    const receive = listeners.get(LAUNCHER_COMMAND_SHORTCUT_IPC.view)!
    receive({}, open('launcher-results:1'))
    const seen: unknown[] = []; bridge.onCommandShortcutView(event => { seen.push(event) })
    const pending = bridge.commandShortcutRefresh({ intentId, resultSetId: 'launcher-results:1' })
    const newerIntent = `launcher-shortcut:${'b'.repeat(32)}`
    if (race === 'close') receive({}, { type: 'close', intentId })
    if (race === 'replace') receive({}, { ...open('launcher-results:3'), intentId: newerIntent })
    gate.resolve(open('launcher-results:2'))
    await pending
    const replay: any[] = []; bridge.onCommandShortcutView(event => { replay.push(event) })
    if (race === 'close') assert.deepEqual(replay, [])
    else {
      assert.equal(replay[0].resultSetId, race === 'current' ? 'launcher-results:2' : 'launcher-results:3')
      assert.equal(replay[0].intentId, race === 'current' ? intentId : newerIntent)
    }
    if (race === 'current') assert.equal(seen.length, 1, 'refresh returns its frame only to the requesting view')
  }
})

test('malformed and extra-argument view events are ignored without getter execution', () => {
  const { bridge, listeners } = makeBridge()
  const receive = listeners.get(LAUNCHER_COMMAND_SHORTCUT_IPC.view)
  assert.ok(receive)
  let getterCalls = 0
  const hostile = Object.defineProperty({ ...open() }, 'intentId', { enumerable: true, get() { getterCalls++; return intentId } })
  const seen: unknown[] = []
  ;(bridge as any).onCommandShortcutView((event: unknown) => seen.push(event))
  receive({}, hostile)
  receive({}, open(), 'extra')
  receive({}, { ...open(), info: { ...info, launch: { ...info.launch, arguments: new Array(1) } } })
  receive({}, { ...open(), item: { ...item, details: 'x'.repeat(262_145) } })
  assert.equal(getterCalls, 0)
  assert.deepEqual(seen, [])
})
