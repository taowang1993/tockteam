import assert from 'node:assert/strict'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import type { UserRaycastCommandLaunchOrigin } from '../src/user-raycast-manager.ts'
// @ts-expect-error First-party source extractor is JavaScript.
import { argumentMainBindings } from '../scripts/user-raycast-argument-proof.mjs'

test('Main wires a command-owned preferences opener into the Host', () => {
  let captured: Record<string, unknown> | undefined
  class FakeCommandOwner {
    constructor(options: Record<string, unknown>) { captured = options }
  }
  const binding = argumentMainBindings({ commandOwner: true }).owner as string
  const expression = ts.transpileModule(`(${binding})`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText
  runInNewContext(expression, { UserRaycastCommandOwner: FakeCommandOwner })
  assert.equal(typeof captured?.openPreferences, 'function', 'the Main Host supplies the command-owner settings provider')
})

test('Main binds the selection wait and renderer presentation to the live launcher owner', async t => {
  let options: Record<string, unknown> | undefined
  class FakeCommandOwner { constructor(value: Record<string, unknown>) { options = value } }
  const selectionArgs: unknown[][] = [], sent: Array<{ channel: string; value: unknown }> = []
  const pending = Promise.withResolvers<void>()
  t.after(() => pending.resolve())
  let holds = 0
  const launcher = { webContents: { id: 71, isDestroyed: () => false, send: (channel: string, value: unknown) => sent.push({ channel, value }) }, isDestroyed: () => false }
  const selection = { busy: false, preferencesOpen: false, openPreferences: (...args: unknown[]) => { selectionArgs.push(args); return pending.promise } }
  const context = {
    UserRaycastCommandOwner: FakeCommandOwner,
    syncCommandShortcuts: () => {},
    launcherController: { retainForDialog: (owner: number) => { assert.equal(owner, 71); holds++; let released = false; return () => { if (!released) { released = true; holds-- } } } },
    userRaycastSelection: selection,
    userRaycastSourceBusy: false, trustedRaycastDenyEffectsProofEnabled: false, quitting: false,
    BrowserWindow: { getAllWindows: () => [launcher] }, launcherWindowRegistry: { roleOf: () => 'launcher' },
    randomBytes: () => ({ toString: () => 'c'.repeat(32) }),
    USER_RAYCAST_PREFERENCE_IPC: { view: 'prefs:view' },
  }
  const binding = argumentMainBindings({ commandOwner: true }).owner as string
  runInNewContext(ts.transpileModule(`(${binding})`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText, context)
  const install = { id: 'source-install' }, origin = { command: 'run', digest: 'd'.repeat(64) }, controller = new AbortController(), signal = controller.signal
  const opener = options?.openPreferences as (owner: { webContentsId: number }, install: unknown, origin: { command: string; digest: string }, isCurrent: () => boolean, signal: AbortSignal) => Promise<void>
  const result = opener({ webContentsId: 71 }, install, origin, () => true, signal)
  assert.equal(selectionArgs.length, 1)
  assert.equal(holds, 1, 'The modal retains its launcher window while editing')
  const [actualInstall, command, digest, editorOptions] = selectionArgs[0] as [unknown, string, string, Record<string, unknown>]
  assert.equal(actualInstall, install); assert.equal(command, 'run'); assert.equal(digest, origin.digest)
  assert.equal(editorOptions.owner, 71); assert.equal(editorOptions.editorId, 'c'.repeat(32)); assert.equal(editorOptions.signal, signal)
  assert.equal((editorOptions.isCurrent as () => boolean)(), true)
  const view = Object.freeze({ type: 'open', editorId: 'c'.repeat(32) })
  ;(editorOptions.publish as (view: unknown) => void)(view)
  context.userRaycastSourceBusy = true
  assert.equal((editorOptions.isCurrent as () => boolean)(), false)
  context.userRaycastSourceBusy = false
  controller.abort()
  assert.equal((editorOptions.isCurrent as () => boolean)(), false)
  assert.throws(() => (editorOptions.publish as (view: unknown) => void)(view), /no longer current/)
  ;(editorOptions.close as (id: string) => void)('c'.repeat(32))
  assert.equal(holds, 0)
  assert.deepEqual(JSON.parse(JSON.stringify(sent)), [{ channel: 'prefs:view', value: { type: 'open', editorId: 'c'.repeat(32) } }, { channel: 'prefs:view', value: { type: 'close', editorId: 'c'.repeat(32) } }])
  pending.resolve(); await result
  selection.openPreferences = async () => { throw Error('Fixture editor refusal') }
  await assert.rejects(opener({ webContentsId: 71 }, install, origin, () => true, new AbortController().signal), /Fixture editor refusal/)
  assert.equal(holds, 0, 'A failed editor cannot keep the launcher retained')
})

test('Main refuses preference publication for stale source, denied native effects, or a non-launcher owner', async () => {
  for (const failure of ['stale', 'denied', 'source-busy', 'wrong-role'] as const) {
    let options: Record<string, unknown> | undefined
    class FakeCommandOwner { constructor(value: Record<string, unknown>) { options = value } }
    let calls = 0
    const window = { webContents: { id: 71, isDestroyed: () => false, send: () => {} }, isDestroyed: () => false }
    const context = {
      UserRaycastCommandOwner: FakeCommandOwner,
      userRaycastSelection: { busy: false, openPreferences: async () => { calls++ } },
      userRaycastSourceBusy: failure === 'source-busy', trustedRaycastDenyEffectsProofEnabled: failure === 'denied', quitting: false,
      launcherProofMode: {},
      BrowserWindow: { getAllWindows: () => [window] }, launcherWindowRegistry: { roleOf: () => failure === 'wrong-role' ? 'workspace' : 'launcher' },
      randomBytes: () => ({ toString: () => 'e'.repeat(32) }), USER_RAYCAST_PREFERENCE_IPC: { view: 'prefs:view' },
    }
    const binding = argumentMainBindings({ commandOwner: true }).owner as string
    runInNewContext(ts.transpileModule(`(${binding})`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText, context)
    const signal = new AbortController().signal
    const opener = options?.openPreferences as (owner: { webContentsId: number }, install: unknown, origin: { command: string; digest: string }, isCurrent: () => boolean, signal: AbortSignal) => Promise<void>
    await assert.rejects(opener({ webContentsId: 71 }, {}, { command: 'run', digest: 'd'.repeat(64) }, () => failure !== 'stale', signal), /no longer current/u)
    assert.equal(calls, 0, `${failure} must be rejected before selection publication`)
  }
})

for (const kind of ['extension', 'command'] as const) test(`inactive Main permits only the exact owned ${kind} preferences fixture to open its editor`, async () => {
  let options: Record<string, unknown> | undefined
  class FakeCommandOwner { constructor(value: Record<string, unknown>) { options = value } }
  const extensionFixture = { extensionId: 'owned-preferences-proof', command: 'open', digest: 'a'.repeat(64) }
  const commandFixture = { extensionId: 'owned-command-preferences-proof', command: 'open', digest: 'c'.repeat(64) }
  const fixture = kind === 'extension' ? extensionFixture : commandFixture
  const otherFixture = kind === 'extension' ? commandFixture : extensionFixture
  const origin: UserRaycastCommandLaunchOrigin = { ...fixture, sessionId: 'fixture-session', mode: 'no-view', launchType: 'userInitiated' }
  const launcher = { webContents: { id: 71, isDestroyed: () => false }, isDestroyed: () => false }
  const calls: unknown[][] = []
  const context = {
    UserRaycastCommandOwner: FakeCommandOwner,
    userRaycastSelection: { openPreferences: async (...args: unknown[]) => { calls.push(args.slice(0, 3)) } },
    launcherController: { retainForDialog: () => () => {} }, syncCommandShortcuts: () => {},
    userRaycastSourceBusy: false, trustedRaycastDenyEffectsProofEnabled: true, quitting: false,
    launcherProofMode: { installedFirstUse: true,
      ownedPreferences: extensionFixture as typeof fixture | undefined,
      ownedCommandPreferences: commandFixture as typeof fixture | undefined },
    BrowserWindow: { getAllWindows: () => [launcher] }, launcherWindowRegistry: { roleOf: () => 'launcher' },
    randomBytes: () => ({ toString: () => 'e'.repeat(32) }), USER_RAYCAST_PREFERENCE_IPC: { view: 'prefs:view' },
  }
  const binding = argumentMainBindings({ commandOwner: true }).owner as string
  runInNewContext(ts.transpileModule(`(${binding})`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText, context)
  const open = options?.openPreferences as (owner: { webContentsId: number }, install: unknown, origin: UserRaycastCommandLaunchOrigin, isCurrent: () => boolean, signal: AbortSignal) => Promise<void>
  const signal = new AbortController().signal, install = { id: 'source-install' }, owner = { webContentsId: 71 }
  await open(owner, install, origin, () => true, signal)
  for (const patch of [{ command: 'refuse' }, { digest: 'b'.repeat(64) }, { extensionId: 'other' },
    { extensionId: otherFixture.extensionId }, { digest: otherFixture.digest }, { mode: 'view' }, { launchType: 'background' }] as const) {
    await assert.rejects(open(owner, install, { ...origin, ...patch }, () => true, signal), /no longer current/u)
  }
  await assert.rejects(open(owner, install, origin, () => false, signal), /no longer current/u)
  context.launcherProofMode[kind === 'extension' ? 'ownedPreferences' : 'ownedCommandPreferences'] = undefined
  await assert.rejects(open(owner, install, origin, () => true, signal), /no longer current/u)
  assert.deepEqual(calls, [[install, 'open', fixture.digest]])
})


test('Main forwards the live opener guard to launcher show and rechecks after it waits', async () => {
  let options: Record<string, unknown> | undefined, showGuard: (() => boolean) | undefined
  class FakeCommandOwner { constructor(value: Record<string, unknown>) { options = value } }
  const gate = Promise.withResolvers<void>(), launcher = { webContents: { id: 71, isDestroyed: () => false }, isDestroyed: () => false }
  const context = {
    UserRaycastCommandOwner: FakeCommandOwner,
    userRaycastSelection: { preferencesOpen: false }, userRaycastSourceBusy: false,
    trustedRaycastDenyEffectsProofEnabled: false, quitting: false,
    launcherController: { show: async (current: () => boolean) => { showGuard = current; await gate.promise } },
    BrowserWindow: { getAllWindows: () => [launcher] }, launcherWindowRegistry: { roleOf: () => 'launcher' },
  }
  const binding = argumentMainBindings({ commandOwner: true }).owner as string
  runInNewContext(ts.transpileModule(`(${binding})`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText, context)
  let current = true
  const foreground = options?.foregroundOwner as (owner: { webContentsId: number }, isCurrent: () => boolean, signal: AbortSignal) => Promise<{ webContentsId: number }>
  const pending = foreground({ webContentsId: 4 }, () => current, new AbortController().signal)
  void pending.catch(() => {})
  try {
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(showGuard?.(), true)
    current = false
    assert.equal(showGuard?.(), false)
    gate.resolve()
    await assert.rejects(pending, /unavailable/)
  } finally { gate.resolve(); await pending.catch(() => {}) }
})
