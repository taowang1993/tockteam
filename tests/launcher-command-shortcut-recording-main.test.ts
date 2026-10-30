import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import ts from 'typescript'
// @ts-expect-error First-party AST helper extracts production Main expressions without importing Electron Main.
import { rootSearchMainBindings } from '../scripts/user-raycast-root-search-proof.mjs'
import { createLauncherCommandShortcutRegistrations } from '../src/launcher-command-shortcut-registrations.ts'
import { createLauncherCommandShortcutRecording } from '../src/launcher-command-shortcut-recording.ts'
import { snapshotLauncherCommandShortcuts } from '../src/launcher-command-shortcuts.ts'
import { USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC } from '../src/user-raycast-command-shortcut-recording-contract.ts'

const digest = 'b'.repeat(64)
const request = Object.freeze({ requestId: 'a'.repeat(32), id: 'legacy', digest, command: 'run', previousAccelerator: 'Command+J' })
const owner = Object.freeze({ role: 'launcher' as const, webContentsId: 77 })

function evaluate(part: string, context: Record<string, unknown>): any {
  const source = `(${rootSearchMainBindings(part)})`
  const code = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS } }).outputText
  return runInNewContext(code, context)
}

function ownedContext() {
  const state = { destroyed: false, contentsDestroyed: false, visible: true, focused: true, role: 'launcher' as string,
    url: 'file:///tockteam/launcher.html', generation: 1, quitting: false, hideCalls: 0, sends: [] as unknown[] }
  const session = {}
  const frame = { get url() { return state.url } }
  const contents = {
    id: owner.webContentsId, session, mainFrame: frame,
    isDestroyed: () => state.contentsDestroyed,
    getURL: () => state.url,
    send: (...args: unknown[]) => { state.sends.push(args) },
  }
  const window = {
    webContents: contents, isDestroyed: () => state.destroyed, isVisible: () => state.visible, isFocused: () => state.focused,
  }
  const context: Record<string, unknown> = {
    BrowserWindow: { getAllWindows: () => [window] },
    launcherWindowRegistry: { roleOf: () => state.role },
    launcherSession: session,
    urlPolicy: { isAllowed: (role: string, url: string) => role === 'launcher' && url.startsWith('file:///tockteam/') },
    launcherOwnerGeneration: state.generation,
    quitting: state.quitting,
    nextController: { hideForOwner: (webContentsId: number) => { assert.equal(webContentsId, owner.webContentsId); state.hideCalls++; state.visible = false } },
    USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC,
  }
  return { context, state, session, frame, contents, window }
}

test('the captured recording owner separates live-document checks from physical visibility and hides only its window', () => {
  const f = ownedContext()
  const capture = evaluate('recording-owner', f.context) as (owner: { webContentsId: number }, current: () => boolean) => any
  const captured = capture({ webContentsId: owner.webContentsId }, () => true)
  assert.equal(captured.owner.role, owner.role)
  assert.equal(captured.owner.webContentsId, owner.webContentsId)
  assert.equal(captured.isCurrent(), true)
  f.state.url = 'file:///tockteam/replaced.html'
  assert.equal(captured.isCurrent(), false)
  assert.equal(captured.isVisible(), true)
  assert.equal(captured.isFocused(), true)
  captured.hide()
  assert.equal(f.state.hideCalls, 1)
  assert.equal(f.state.visible, false)
  assert.throws(() => captured.send({ type: 'stop' }), /document changed/u)
})

test('capture rejects non-launcher windows and invalidates changed frame, session, and owner generations', () => {
  const f = ownedContext()
  const capture = evaluate('recording-owner', f.context) as (owner: { webContentsId: number }, current: () => boolean) => any
  f.state.role = 'workbench'
  assert.throws(() => capture({ webContentsId: owner.webContentsId }, () => true), /unavailable/u)
  f.state.role = 'launcher'
  const byGeneration = capture({ webContentsId: owner.webContentsId }, () => true)
  f.context.launcherOwnerGeneration = 2
  assert.equal(byGeneration.isCurrent(), false)
  f.context.launcherOwnerGeneration = 1
  const bySession = capture({ webContentsId: owner.webContentsId }, () => true)
  f.contents.session = {}
  assert.equal(bySession.isCurrent(), false)
  f.contents.session = f.session
  const byFrame = capture({ webContentsId: owner.webContentsId }, () => true)
  f.contents.mainFrame = { url: 'file:///tockteam/other-frame.html' }
  assert.equal(byFrame.isCurrent(), false)
  assert.throws(() => capture({ webContentsId: owner.webContentsId }, () => false), /document is unavailable/u)
})

test('actual Main recording factory uses prepared selection proof, exact shortcut CAS, and pauses both owners', async () => {
  const f = ownedContext()
  const changes: string[] = []
  let stored: unknown = [{ installationId: 'legacy', command: 'run', accelerator: 'Command+J' }]
  let proofCalls = 0, availability = true
  const timers = new Map<number, () => void>(); let timerID = 0
  const registrationCallbacks: (() => void)[] = []
  const shortcutRegistrations = createLauncherCommandShortcutRegistrations({
    globalShortcut: {
      isRegistered: () => false,
      register: (_key, callback) => { registrationCallbacks.push(callback); return true },
      unregister: key => { changes.push(`unregister:${key}`) },
    },
    execute: async () => { changes.push('execute') },
  })
  shortcutRegistrations.synchronize(stored, () => availability)
  const context = {
    ...f.context,
    createLauncherCommandShortcutRecording,
    commandShortcutsAvailable: () => availability,
    commandShortcutRecordingIndexRevision: {},
    userRaycastSelection: { prepareCommandShortcutRecording: (_input: unknown, isPreparing: () => boolean) => {
      assert.equal(isPreparing(), true); proofCalls++; return () => true
    } },
    repository: { getSetting: (_key: string, fallback: unknown) => stored ?? fallback },
    snapshotLauncherCommandShortcuts,
    LAUNCHER_COMMAND_SHORTCUT_SETTING: 'searchEngine.commandShortcuts',
    nextController: { setShortcutPaused: (paused: boolean) => { changes.push(`root:${paused}`) } },
    commandShortcutRegistrations: shortcutRegistrations,
    randomBytes: () => Buffer.alloc(16, 0xcd),
    Date: { now: () => 10_000 },
    setTimeout: (callback: () => void) => { const id = ++timerID; timers.set(id, callback); return { unref() {} } },
    clearTimeout: (handle: { id?: number }) => { if (handle.id) timers.delete(handle.id) },
    appendLog: () => {},
  } as unknown as Record<string, unknown>
  // Give the timer fake an ID on its returned handle while retaining deterministic cancellation.
  context.setTimeout = (callback: () => void) => { const id = ++timerID; timers.set(id, callback); return Object.assign({ unref() {} }, { id }) }
  const recording = evaluate('recording-factory', context) as any
  const sentViews: unknown[] = []
  try {
    const recordingOwner = { owner, isCurrent: () => true, isVisible: () => true, isFocused: () => true, hide: () => {}, send: (view: unknown) => sentViews.push(view) }
    const lease = await recording.begin(recordingOwner, request)
    assert.equal(proofCalls, 1)
    assert.deepEqual(changes, ['root:true', 'unregister:Command+J'])
    registrationCallbacks[0]!()
    await new Promise(resolve => setImmediate(resolve))
    assert.equal(changes.includes('execute'), false)

    stored = [{ installationId: 'legacy', command: 'run', accelerator: 'Command+K' }]
    assert.throws(() => recording.end(owner, { type: 'complete', requestId: lease.requestId, nonce: lease.nonce, accelerator: 'Command+L' }), /changed/u)
    assert.ok(changes.includes('root:true'))
    recording.ack(owner, { requestId: lease.requestId, nonce: lease.nonce })
    assert.ok(changes.includes('root:false'))
    assert.equal(registrationCallbacks.length, 2)

    stored = [{ installationId: 'legacy', command: 'run', accelerator: 'Command+J' }]
    availability = true
    context.commandShortcutRecordingIndexRevision = {}
    const secondLease = await recording.begin(recordingOwner, request)
    context.commandShortcutRecordingIndexRevision = {}
    recording.revalidate()
    assert.equal((sentViews.at(-1) as { reason?: string }).reason, 'changed')
    recording.ack(owner, { requestId: secondLease.requestId, nonce: secondLease.nonce })
    assert.ok(changes.includes('root:false'))

    const thirdLease = await recording.begin(recordingOwner, request)
    availability = false
    recording.revalidate()
    assert.equal((sentViews.at(-1) as { reason?: string }).reason, 'changed')
    recording.ack(owner, { requestId: thirdLease.requestId, nonce: thirdLease.nonce })
    assert.equal(proofCalls, 3)
  } finally {
    await recording.close().catch(() => {})
    await shortcutRegistrations.close().catch(() => {})
  }
})

test('actual Main IPC callbacks use captured owner guards without rereading selection for end or acknowledgement', async () => {
  const f = ownedContext()
  const calls: string[] = []
  const recording = {
    begin: async (_captured: unknown, input: unknown) => { calls.push(`begin:${(input as typeof request).requestId}`); return { ...request, nonce: 'c'.repeat(32), expiresAt: 40_000 } },
    end: (actual: unknown, input: unknown) => { calls.push(`end:${(actual as typeof owner).webContentsId}:${(input as { type: string }).type}`) },
    ack: (actual: unknown, _input: unknown) => { calls.push(`ack:${(actual as typeof owner).webContentsId}`) },
    revalidate: () => { calls.push('revalidate') },
  }
  let live = true
  const shared = { ...f.context, captureCommandShortcutRecordingOwner: evaluate('recording-owner', f.context), commandShortcutRecording: recording,
    userRaycastSelection: { get state() { throw Error('selection read forbidden') } } } as unknown as Record<string, unknown>
  const begin = evaluate('recording-begin', shared) as (owner: { webContentsId: number }, request: unknown, current: () => boolean) => Promise<any>
  const end = evaluate('recording-end', shared) as (owner: { webContentsId: number }, request: unknown, current: () => boolean) => void
  const ack = evaluate('recording-ack', shared) as (owner: { webContentsId: number }, request: unknown, current: () => boolean) => void
  assert.equal((await begin(owner, request, () => live)).nonce, 'c'.repeat(32))
  end(owner, { type: 'cancel', requestId: request.requestId }, () => live)
  ack(owner, { requestId: request.requestId, nonce: 'c'.repeat(32) }, () => live)
  assert.deepEqual(calls, [`begin:${request.requestId}`, 'end:77:cancel', 'ack:77'])

  const gate = Promise.withResolvers<unknown>(), entered = Promise.withResolvers<void>()
  recording.begin = async () => { entered.resolve(); return await gate.promise as never }
  const pending = begin(owner, request, () => live)
  await entered.promise
  f.state.url = 'file:///tockteam/changed.html'
  gate.resolve({ ...request, nonce: 'd'.repeat(32), expiresAt: 40_000 })
  await assert.rejects(pending, /document changed/u)
  assert.equal(calls.at(-1), 'revalidate', 'stale begin revalidates only its owned recording slot')
})
