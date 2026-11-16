import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { constants } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { runInNewContext } from 'node:vm'
import test from 'node:test'
import { LAUNCHER_INSTALLED_FIRST_USE_FLAG, LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG } from '../src/launcher-proof-mode.ts'
import { USER_RAYCAST_IPC, type UserRaycastStatus } from '../src/user-raycast-contract.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
// @ts-expect-error The scene is a first-party JavaScript proof module; namespace import keeps absent exports observable.
import * as filePickerScene from '../scripts/raycast-owned-file-picker-proof-scene.mjs'

test('owned FilePicker lifecycle observer export is available', () => {
  assert.equal(typeof filePickerScene.observeOwnedFilePickerSheet, 'function')
})

const userData = '/private/tmp/raycast-packaged-desktop.noindex-Fixture/user-data'
const observerPath = '/private/tmp/file-picker-observer.noindex-Fixture/native-menu-observer.node'
const observerBytes = Buffer.from('inert pinned file-dialog observer fixture')
const observerSha256 = createHash('sha256').update(observerBytes).digest('hex')
const observerProof = { path: observerPath, bytes: observerBytes.length, sha256: observerSha256 }
const baseline = () => ({
  observationId: 7, panelObserved: false, parentListedInAppWindows: true, parentVisible: true, parentKey: true,
  parentSheetCount: 0, panelVisible: false, panelAttached: false, panelListedByParent: false,
  panelHasParent: false, panelIsAttachedSheet: false, panelKey: false, differentSheetPresent: false, flags: null,
})
const observed = () => ({
  observationId: 7, panelObserved: true, parentListedInAppWindows: true, parentVisible: true, parentKey: true,
  parentSheetCount: 1, panelVisible: true, panelAttached: true, panelListedByParent: true,
  panelHasParent: true, panelIsAttachedSheet: true, panelKey: false, differentSheetPresent: false,
  flags: { allowsMultipleSelection: true, canChooseDirectories: true, canChooseFiles: true, showsHiddenFiles: true },
})
const snapshotJson = (value: Record<string, unknown>) => JSON.stringify(value)
const ownerFixture = (id: number) => {
  const state = { destroyed: false, visible: true, focused: true, focusable: true, handleReads: 0, url: 'file:///owned/app/dist/launcher.html' }
  const frame = {}
  const contents = {
    id: id + 100, isDestroyed: () => false, getURL: () => state.url, mainFrame: frame,
  }
  const window = {
    id, webContents: contents,
    isDestroyed: () => state.destroyed, isVisible: () => state.visible,
    isFocused: () => state.focused, isFocusable: () => state.focusable,
    show: () => { state.visible = true },
    focus: () => { state.focused = true },
    close: () => { state.destroyed = true },
    getNativeWindowHandle: () => { state.handleReads++; return Buffer.from([1, 2, 3]) },
  }
  return { state, frame, contents, window }
}

function fixture(options: {
  windows?: ReturnType<typeof ownerFixture>['window'][]
  begin?: () => string
  inspect?: () => string
  release?: () => string
  forbidUnboundedRead?: boolean
} = {}) {
  const first = ownerFixture(41)
  let windows = options.windows ?? [first.window]
  let beginCalls = 0, inspectCalls = 0, releaseCalls = 0, observerLoads = 0
  let readOffset = 0
  let fileIdentity = { dev: 2n, ino: 3n, uid: 501n, mode: 0o100600n, nlink: 1n,
    size: BigInt(observerBytes.length), mtimeNs: 5n, ctimeNs: 6n }
  const stat = () => ({ ...fileIdentity, isFile: () => true, isSymbolicLink: () => false })
  const app = {
    isPackaged: true, isReady: () => true,
    focus: (options: unknown) => assert.deepEqual(JSON.parse(JSON.stringify(options)), { steal: true }),
    getPath: (name: string) => { assert.equal(name, 'userData'); return userData },
    getAppPath: () => '/owned/app',
  }
  const observer = {
    beginFileDialogObservation: (handle: Buffer) => {
      beginCalls++; assert.deepEqual(handle, Buffer.from([1, 2, 3]));
      return options.begin?.() ?? snapshotJson(baseline())
    },
    inspectFileDialogObservation: (id: number) => {
      inspectCalls++; assert.equal(id, 7);
      return options.inspect?.() ?? snapshotJson(observed())
    },
    releaseFileDialogObservation: (id: number) => {
      releaseCalls++; assert.equal(id, 7);
      return options.release?.() ?? snapshotJson({ ...observed(), released: true })
    },
  }
  const fsMock = {
    constants,
    lstatSync: (value: string, opts: { bigint?: boolean }) => { assert.equal(value, observerPath); assert.equal(opts.bigint, true); return stat() },
    realpathSync: (value: string) => { assert.equal(value, observerPath); return observerPath },
    openSync: (value: string, flags: number) => { assert.equal(value, observerPath); assert.ok(flags & constants.O_NOFOLLOW); readOffset = 0; return 9 },
    fstatSync: (fd: number, opts: { bigint?: boolean }) => { assert.equal(fd, 9); assert.equal(opts.bigint, true); return stat() },
    readFileSync: (fd: number) => { assert.equal(fd, 9); if (options.forbidUnboundedRead) throw Error('Unbounded observer read attempted'); return observerBytes },
    readSync: (fd: number, buffer: Buffer, offset: number, length: number, position: number | null) => {
      assert.equal(fd, 9)
      assert.ok(length <= buffer.length - offset, 'Observer read exceeded remaining bounded buffer capacity')
      if (position !== null) assert.equal(position, readOffset)
      const count = Math.min(length, observerBytes.length - readOffset)
      observerBytes.copy(buffer, offset, readOffset, readOffset + count)
      readOffset += count
      return count
    },
    closeSync: (fd: number) => assert.equal(fd, 9),
  }
  const processMock: Record<string, unknown> = {
    platform: 'darwin', type: 'browser', connected: true, pid: 123, execPath: '/owned/electron',
    argv: ['electron', '--use-mock-keychain', LAUNCHER_INSTALLED_FIRST_USE_FLAG,
      LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG, '--inspect=127.0.0.1:0', '--remote-debugging-address=127.0.0.1',
      '--remote-debugging-port=43210', '--user-data-dir=' + userData, '--tockteam-launcher-installed-smoke'],
    env: {
      TOCKTEAM_INSTALLED_SMOKE: '1',
      TOCKTEAM_LAUNCHER_FILE_PICKER_FOREGROUND_APPROVED: '1',
      TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF: '1',
      TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE: 'a'.repeat(64),
      TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF: '0',
      TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF: '0',
    },
    getuid: () => 501,
    getBuiltinModule: (name: string) => {
      if (name === 'fs') return fsMock
      if (name === 'path') return path
      if (name === 'crypto') return { createHash }
      if (name === 'module') return { createRequire: (executable: string) => {
        assert.equal(executable, '/owned/electron')
        return (specifier: string) => {
          if (specifier === 'electron') return { app, BrowserWindow: { getAllWindows: () => windows } }
          if (specifier === observerPath) { observerLoads++; return observer }
          throw Error('Unexpected require: ' + specifier)
        }
      } }
      if (name === 'url') return { pathToFileURL }
      throw Error('Unexpected builtin: ' + name)
    },
  }
  const context = { process: processMock, Buffer, Date: { now: () => Date.now() }, setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms) }
  const observe = runInNewContext('(' + filePickerScene.observeOwnedFilePickerSheet.toString() + ')', context) as
    (profile: string, proof: typeof observerProof, operation: 'arm' | 'read' | 'release') => Record<string, unknown>
  const counters = () => ({ beginCalls, inspectCalls, releaseCalls, observerLoads })
  const activate = () => {
    assert.equal(typeof filePickerScene.activateOwnedFilePickerWindow, 'function', 'The owned window activation export must be available')
    return runInNewContext('(' + filePickerScene.activateOwnedFilePickerWindow.toString() + ')', context)(userData)
  }
  return { observe, activate, app, first, context, state: () => ({ windows, setWindows: (next: typeof windows) => { windows = next }, fileIdentity, setFileIdentity: (next: typeof fileIdentity) => { fileIdentity = next } }), processMock, counters }
}

const observationKey = Symbol.for('tockteam.owned-file-picker-sheet-observation')

const interruptionFixture = () => fixture({ inspect: () => snapshotJson({ ...observed(),
  flags: { canChooseFiles: true, canChooseDirectories: false, showsHiddenFiles: false, allowsMultipleSelection: false } }) })
const interruptOwner = (f: ReturnType<typeof fixture>, kind: string, windowId = 41) => {
  assert.equal(typeof filePickerScene.requestOwnedFilePickerInterruption, 'function')
  return runInNewContext('(' + filePickerScene.requestOwnedFilePickerInterruption.toString() + ')', f.context)(userData, kind, windowId)
}

test('owned FilePicker interruption closes only its attested owner and permits normal quit after release', async () => {
  const f = interruptionFixture()
  ;(f.processMock.env as Record<string, string>).TOCKTEAM_LAUNCHER_FILE_PICKER_INTERRUPTION = 'owner-close'
  f.observe(userData, observerProof, 'arm')
  const result = await interruptOwner(f, 'owner-close')
  assert.equal(result.succeeded, true); assert.equal(result.kind, 'owner-close')
  assert.equal(result.windowId, 41); assert.equal(result.webContentsId, 141)
  assert.equal(result.interruptionRequested, true); assert.equal(f.first.state.destroyed, true)
  f.observe(userData, observerProof, 'release')
  let timers = 0
  f.context.setTimeout = (_fn, ms) => { assert.equal(ms, 2000); timers++; return 0 as unknown as NodeJS.Timeout }
  const quit = runInNewContext('(' + filePickerScene.requestOwnedFilePickerQuit.toString() + ')', f.context)
  assert.equal(quit(userData, 41).normalQuitRequested, true)
  assert.equal(timers, 1)
})

test('owned FilePicker closed-owner quit refuses a newly opened launcher window', async () => {
  const f = interruptionFixture()
  ;(f.processMock.env as Record<string, string>).TOCKTEAM_LAUNCHER_FILE_PICKER_INTERRUPTION = 'owner-close'
  f.observe(userData, observerProof, 'arm')
  await interruptOwner(f, 'owner-close')
  f.observe(userData, observerProof, 'release')
  f.state().setWindows([ownerFixture(42).window])
  let timers = 0
  f.context.setTimeout = () => { timers++; return 0 as unknown as NodeJS.Timeout }
  const quit = runInNewContext('(' + filePickerScene.requestOwnedFilePickerQuit.toString() + ')', f.context)
  assert.throws(() => quit(userData, 41), /owner changed/u)
  assert.equal(timers, 0)
})

test('owned FilePicker replacement restarts only the fixed approved test through its existing bridge', async () => {
  const f = interruptionFixture(), scripts: string[] = []
  ;(f.processMock.env as Record<string, string>).TOCKTEAM_LAUNCHER_FILE_PICKER_INTERRUPTION = 'replacement'
  Object.assign(f.first.contents, { executeJavaScript: async (script: string) => { scripts.push(script); return { opened: true } } })
  f.observe(userData, observerProof, 'arm')
  const result = await interruptOwner(f, 'replacement')
  assert.equal(result.interruptionRequested, true); assert.equal(result.kind, 'replacement')
  assert.equal(f.first.state.destroyed, false); assert.equal(scripts.length, 1)
  assert.match(scripts[0]!, /userRaycastOpen/u)
  assert.ok(scripts[0]!.includes(filePickerScene.OWNED_FILE_PICKER_DIGEST))
  await assert.rejects(interruptOwner(f, 'replacement'), /already/u)
  f.observe(userData, observerProof, 'release')
})

test('owned FilePicker replacement includes its fixed installation identity through the real open IPC handler', async () => {
  for (const selectedId of ['legacy', 'a'.repeat(64)]) {
    const f = interruptionFixture(), digest = filePickerScene.OWNED_FILE_PICKER_DIGEST as string
    const extension = { command: 'check-files', digest, extensionId: 'owned-file-picker-proof', title: 'Check File Picker' }
    const state: UserRaycastStatus = { digest, installed: true, enabled: true, hasPrevious: false, selectedId,
      installations: [{ id: selectedId, digest, installed: true, enabled: true, hasPrevious: false, extension }] }
    const sender = f.first.contents, event = { sender }
    const handlers = new Map<string, (...args: unknown[]) => unknown>()
    let bridgeRequests = 0, opened = 0
    type IpcArgs = Parameters<typeof registerUserRaycastIpcHandlers>[0]
    const dispose = registerUserRaycastIpcHandlers({
      guard: { assert: (raw: unknown) => { assert.equal((raw as typeof event).sender, sender); return { role: 'launcher', webContentsId: sender.id } } } as unknown as IpcArgs['guard'],
      ipcMain: { handle: (name: string, handler: (...args: unknown[]) => unknown) => { handlers.set(name, handler) },
        removeHandler: (name: string) => { handlers.delete(name) } } as IpcArgs['ipcMain'],
      getState: () => state, choose: async () => extension,
      sourcePrepare: async () => { throw Error('Source preparation is outside this check') },
      sourceBuild: async () => state, approve: async () => state, mutate: () => state,
      open: async (owner, request) => {
        assert.equal(owner.webContentsId, sender.id)
        assert.deepEqual(request, { digest, arguments: {}, installationId: 'legacy' })
        opened++
      }, send: () => {}, close: async () => {},
    })
    const bridge = { userRaycastState: async () => state, userRaycastOpen: async (request: unknown) => {
      bridgeRequests++
      // Electron IPC delivers a cloned request to Main, outside the renderer realm.
      return handlers.get(USER_RAYCAST_IPC.open)!(event, structuredClone(request))
    } }
    Object.assign(f.first.contents, { executeJavaScript: async (script: string) =>
      await runInNewContext(script, { window: { tockteamLauncher: bridge } }) })
    ;(f.processMock.env as Record<string, string>).TOCKTEAM_LAUNCHER_FILE_PICKER_INTERRUPTION = 'replacement'
    f.observe(userData, observerProof, 'arm')
    try {
      if (selectedId === 'legacy') {
        assert.equal((await interruptOwner(f, 'replacement')).interruptionRequested, true)
        assert.equal(bridgeRequests, 1); assert.equal(opened, 1)
      } else {
        await assert.rejects(interruptOwner(f, 'replacement'), /fixture changed/u)
        assert.equal(bridgeRequests, 0); assert.equal(opened, 0)
      }
    } finally { f.observe(userData, observerProof, 'release'); dispose() }
    assert.equal(handlers.size, 0)
  }
})

test('owned FilePicker interruption refuses unapproved modes, changed owners and a missing pending sheet', async () => {
  for (const mutate of [
    (_f: ReturnType<typeof fixture>) => {},
    (f: ReturnType<typeof fixture>) => { (f.processMock.env as Record<string, string>).TOCKTEAM_LAUNCHER_FILE_PICKER_INTERRUPTION = 'replacement' },
    (f: ReturnType<typeof fixture>) => { (f.processMock.env as Record<string, string>).TOCKTEAM_LAUNCHER_FILE_PICKER_INTERRUPTION = 'owner-close'; f.first.state.url = 'file:///changed' },
  ]) {
    const f = interruptionFixture(); f.observe(userData, observerProof, 'arm'); mutate(f)
    await assert.rejects(interruptOwner(f, 'owner-close'))
    assert.equal(f.first.state.destroyed, false)
  }
  const f = fixture({ inspect: () => snapshotJson(baseline()) })
  ;(f.processMock.env as Record<string, string>).TOCKTEAM_LAUNCHER_FILE_PICKER_INTERRUPTION = 'owner-close'
  f.observe(userData, observerProof, 'arm')
  await assert.rejects(interruptOwner(f, 'owner-close'), /pending/u)
  assert.equal(f.first.state.destroyed, false)
})

test('owned FilePicker activation waits for its original window without reopening the command', async () => {
  const f = fixture(), calls: string[] = []
  f.first.state.visible = false; f.first.state.focused = false
  f.app.focus = options => { assert.deepEqual(JSON.parse(JSON.stringify(options)), { steal: true }); calls.push('app.focus') }
  f.first.window.show = () => { calls.push('window.show'); f.first.state.visible = true }
  f.first.window.focus = () => { calls.push('window.focus') }
  f.context.setTimeout = fn => { calls.push('wait'); f.first.state.focused = true; fn(); return 0 as unknown as NodeJS.Timeout }
  const result = JSON.parse(JSON.stringify(await f.activate()))
  assert.deepEqual(calls, ['app.focus', 'window.show', 'window.focus', 'wait'])
  assert.deepEqual(result.before, { visible: false, focused: false, focusable: true })
  assert.deepEqual(result.after, { visible: true, focused: true, focusable: true })
  assert.equal(result.ready, true); assert.equal(result.activationRequested, true)
  assert.equal(result.windowId, 41); assert.equal(result.webContentsId, 141)
  assert.equal(result.defaultFocusBehaviorTested, false)
  assert.equal(f.counters().observerLoads, 0)
  await assert.rejects(f.activate(), /already/u)
})

test('owned FilePicker activation records a nonfocusable owner without changing it', async () => {
  const f = fixture(); f.first.state.focusable = false
  f.app.focus = () => { throw Error('Must not activate a nonfocusable window') }
  f.first.window.show = f.first.window.focus = () => { throw Error('Must not mutate a nonfocusable window') }
  const result = JSON.parse(JSON.stringify(await f.activate()))
  assert.equal(result.ready, false); assert.equal(result.activationRequested, false)
  assert.deepEqual(result.before, { visible: true, focused: true, focusable: false })
  assert.deepEqual(result.after, result.before)
  assert.equal(f.counters().observerLoads, 0)
})

test('owned FilePicker activation times out with real state and keeps observer arming strict', async () => {
  const f = fixture(); f.first.state.focused = false
  let elapsed = 0
  f.first.window.focus = () => {}
  f.context.Date.now = () => elapsed
  f.context.setTimeout = (fn, ms) => { elapsed += ms; fn(); return 0 as unknown as NodeJS.Timeout }
  const result = JSON.parse(JSON.stringify(await f.activate()))
  assert.equal(result.ready, false); assert.equal(result.activationRequested, true)
  assert.ok(elapsed > 0 && elapsed <= 5000)
  assert.deepEqual(result.after, { visible: true, focused: false, focusable: true })
  assert.throws(() => f.observe(userData, observerProof, 'arm'), /visible and focused/u)
  assert.equal(f.counters().observerLoads, 0)
})

test('owned FilePicker activation refuses changed owners while waiting', async () => {
  const f = fixture(); f.first.state.focused = false
  f.first.window.focus = () => {}
  const replacement = ownerFixture(42)
  f.context.setTimeout = fn => { f.state().setWindows([replacement.window]); fn(); return 0 as unknown as NodeJS.Timeout }
  await assert.rejects(f.activate(), /owner changed/u)
  assert.equal(replacement.state.focused, true)
  assert.equal(f.counters().observerLoads, 0)
})

test('owned FilePicker activation refuses foreign, unapproved or already observing sessions before effects', async () => {
  for (const mutate of [
    (f: ReturnType<typeof fixture>) => { f.processMock.platform = 'linux' },
    (f: ReturnType<typeof fixture>) => { f.processMock.connected = false },
    (f: ReturnType<typeof fixture>) => { f.processMock.argv = (f.processMock.argv as string[]).filter(x => x !== LAUNCHER_INSTALLED_FIRST_USE_FLAG) },
    (f: ReturnType<typeof fixture>) => { f.processMock.argv = (f.processMock.argv as string[]).filter(x => x !== LAUNCHER_OWNED_FILE_PICKER_PROOF_FLAG) },
    (f: ReturnType<typeof fixture>) => { (f.processMock.env as Record<string, string>).TOCKTEAM_LAUNCHER_FILE_PICKER_FOREGROUND_APPROVED = '0' },
    (f: ReturnType<typeof fixture>) => { (f.processMock.env as Record<string, string>).TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF = '1' },
    (f: ReturnType<typeof fixture>) => { (f.processMock.env as Record<string, string>).TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF = '1' },
    (f: ReturnType<typeof fixture>) => { f.first.state.url = 'file:///foreign/launcher.html' },
    (f: ReturnType<typeof fixture>) => { f.state().setWindows([f.first.window, ownerFixture(42).window]) },
    (f: ReturnType<typeof fixture>) => { Object.defineProperty(f.app, observationKey, { value: {} }) },
  ]) {
    const f = fixture(); mutate(f)
    f.app.focus = () => { throw Error('Forbidden activation effect') }
    await assert.rejects(f.activate(), error => !String(error).includes('Forbidden activation effect'))
    assert.equal(f.counters().observerLoads, 0)
  }
})

test('owned FilePicker observer binds arm, read, and release to the original window', () => {
  const f = fixture()
  const armed = f.observe(userData, observerProof, 'arm')
  assert.equal(armed.succeeded, true)
  assert.equal(armed.pid, 123)
  assert.equal(armed.executable, '/owned/electron')
  assert.equal(armed.windowId, 41)
  assert.equal(armed.webContentsId, 141)
  assert.equal((armed.snapshot as Record<string, unknown>).panelObserved, false)
  assert.equal(f.first.state.handleReads, 1)
  assert.equal(f.counters().beginCalls, 1)

  f.first.state.destroyed = true
  const replacement = ownerFixture(99)
  f.state().setWindows([replacement.window])
  const read = f.observe(userData, observerProof, 'read')
  assert.equal(read.windowId, 41)
  assert.equal(read.webContentsId, 141)
  assert.equal(read.ownerDestroyed, true)
  assert.equal((read.snapshot as Record<string, unknown>).panelObserved, true)
  assert.deepEqual(JSON.parse(JSON.stringify((read.snapshot as Record<string, unknown>).flags)), {
    allowsMultipleSelection: true, canChooseDirectories: true, canChooseFiles: true, showsHiddenFiles: true,
  })
  const released = f.observe(userData, observerProof, 'release')
  for (const result of [read, released]) {
    assert.equal(result.succeeded, true)
    assert.equal(result.pid, 123)
    assert.equal(result.executable, '/owned/electron')
  }
  assert.equal(released.windowId, 41)
  assert.equal(released.ownerDestroyed, true)
  assert.equal((released.snapshot as Record<string, unknown>).released, true)
  assert.equal(replacement.state.handleReads, 0)
  assert.equal(f.counters().inspectCalls, 1)
  assert.equal(f.counters().releaseCalls, 1)
  assert.equal((f.app as Record<PropertyKey, unknown>)[observationKey], undefined)
})

test('owned FilePicker observer rejects invalid process, app, profile, and mode before native load', () => {
  for (const patch of [
    { platform: 'linux' }, { type: 'renderer' }, { connected: false },
  ]) {
    const f = fixture(); Object.assign(f.processMock, patch)
    assert.throws(() => f.observe(userData, observerProof, 'arm'))
    assert.equal(f.counters().observerLoads, 0)
  }
  for (const patch of [
    { isPackaged: false }, { isReady: () => false },
  ]) {
    const f = fixture(); Object.assign(f.app, patch)
    assert.throws(() => f.observe(userData, observerProof, 'arm'))
    assert.equal(f.counters().observerLoads, 0)
  }
  for (const badUserData of [
    '/tmp/profile/user-data', userData + '-other',
    '/private/tmp/raycast-packaged-desktop.noindex-Other/user-data',
  ]) {
    const f = fixture()
    assert.throws(() => f.observe(badUserData, observerProof, 'arm'))
    assert.equal(f.counters().observerLoads, 0)
  }
  for (const mutate of [
    (f: ReturnType<typeof fixture>) => { f.processMock.argv = ['electron', '--use-mock-keychain', LAUNCHER_INSTALLED_FIRST_USE_FLAG, '--user-data-dir=' + userData] },
    (f: ReturnType<typeof fixture>) => { f.processMock.argv = (f.processMock.argv as string[]).filter(value => value !== LAUNCHER_INSTALLED_FIRST_USE_FLAG) },
    (f: ReturnType<typeof fixture>) => { (f.processMock.env as Record<string, string>).TOCKTEAM_LAUNCHER_FILE_PICKER_FOREGROUND_APPROVED = '0' },
    (f: ReturnType<typeof fixture>) => { (f.processMock.env as Record<string, string>).TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE = 'bad' },
    (f: ReturnType<typeof fixture>) => { (f.processMock.env as Record<string, string>).TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF = '1' },
    (f: ReturnType<typeof fixture>) => { (f.processMock.env as Record<string, string>).TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF = '1' },
  ]) {
    const f = fixture(); mutate(f)
    assert.throws(() => f.observe(userData, observerProof, 'arm'))
    assert.equal(f.counters().observerLoads, 0)
  }
})

test('owned FilePicker observer requires exactly one focused, visible owner and a valid pinned observer before loading', () => {
  for (const windows of [[], [ownerFixture(1).window, ownerFixture(2).window]]) {
    const f = fixture({ windows })
    assert.throws(() => f.observe(userData, observerProof, 'arm'))
    assert.equal(f.counters().observerLoads, 0)
  }
  for (const key of ['visible', 'focused', 'focusable'] as const) {
    const f = fixture(); f.first.state[key] = false
    assert.throws(() => f.observe(userData, observerProof, 'arm'))
    assert.equal(f.counters().observerLoads, 0)
  }
  for (const proof of [
    { ...observerProof, path: 'relative/native-menu-observer.node' },
    { ...observerProof, path: observerPath.replace('native-menu-observer.node', 'other.node') },
    { ...observerProof, bytes: 8 * 1024 * 1024 + 1 },
    { ...observerProof, sha256: 'invalid' },
    { ...observerProof, extra: true },
    { ...observerProof, sha256: 'f'.repeat(64) },
  ]) {
    const f = fixture()
    assert.throws(() => f.observe(userData, proof, 'arm'))
    assert.equal(f.counters().observerLoads, 0, 'Invalid observer proof must fail before requiring the native observer')
  }
})

test('owned FilePicker observer refuses duplicate arm and read or release before arm', () => {
  const unarmed = fixture()
  assert.throws(() => unarmed.observe(userData, observerProof, 'read'))
  assert.throws(() => unarmed.observe(userData, observerProof, 'release'))
  assert.equal(unarmed.counters().observerLoads, 0)
  const armed = fixture()
  armed.observe(userData, observerProof, 'arm')
  assert.throws(() => armed.observe(userData, observerProof, 'arm'))
  assert.equal(armed.counters().beginCalls, 1)
  armed.observe(userData, observerProof, 'release')
})

test('owned FilePicker observer records each real window precondition before refusing native access', () => {
  for (const key of ['visible', 'focused', 'focusable'] as const) {
    const f = fixture(); f.first.state[key] = false
    assert.throws(() => f.observe(userData, observerProof, 'arm'), (error: unknown) => {
      const message = String((error as Error).message), start = message.indexOf('{')
      assert.ok(start >= 0, 'The refused window must retain all three boolean observations')
      assert.deepEqual(JSON.parse(message.slice(start)), { visible: key !== 'visible', focused: key !== 'focused', focusable: key !== 'focusable' })
      return true
    })
    assert.equal(f.counters().observerLoads, 0)
  }
})

test('owned FilePicker observer retains a failed read lease for release and rejects observer identity drift', () => {
  const f = fixture()
  f.observe(userData, observerProof, 'arm')
  const oldIdentity = f.state().fileIdentity
  f.state().setFileIdentity({ ...oldIdentity, ctimeNs: oldIdentity.ctimeNs + 1n })
  assert.throws(() => f.observe(userData, observerProof, 'read'), /observer changed/u)
  assert.ok((f.app as Record<PropertyKey, unknown>)[observationKey])
  assert.equal(f.counters().inspectCalls, 0)
  f.state().setFileIdentity(oldIdentity)
  f.observe(userData, observerProof, 'release')
  assert.equal((f.app as Record<PropertyKey, unknown>)[observationKey], undefined)
})

test('owned FilePicker observer uses a bounded read instead of reading the observer file to EOF', () => {
  const f = fixture({ forbidUnboundedRead: true })
  const armed = f.observe(userData, observerProof, 'arm')
  assert.equal(armed.succeeded, true)
  const released = f.observe(userData, observerProof, 'release')
  assert.equal((released.snapshot as Record<string, unknown>).released, true)
  assert.equal(f.counters().beginCalls, 1)
  assert.equal(f.counters().releaseCalls, 1)
})

test('owned FilePicker observer refuses live owner frame or URL replacement and preserves the original witness', () => {
  for (const change of [
    (f: ReturnType<typeof fixture>) => { f.first.contents.mainFrame = {} },
    (f: ReturnType<typeof fixture>) => { f.first.state.url = 'file:///owned/app/dist/replacement.html' },
  ]) {
    const f = fixture()
    f.observe(userData, observerProof, 'arm')
    change(f)
    assert.throws(() => f.observe(userData, observerProof, 'read'), /owner changed/u)
    assert.equal(f.counters().inspectCalls, 0)
    assert.ok((f.app as Record<PropertyKey, unknown>)[observationKey])
    f.first.contents.mainFrame = f.first.frame
    f.first.state.url = 'file:///owned/app/dist/launcher.html'
    const released = f.observe(userData, observerProof, 'release')
    assert.equal((released.snapshot as Record<string, unknown>).released, true)
    assert.equal((f.app as Record<PropertyKey, unknown>)[observationKey], undefined)
  }
})

test('owned FilePicker observer releases a malformed arm baseline only when its lease id is recoverable', () => {
  const recoverable = fixture({ begin: () => JSON.stringify({ ...baseline(), unexpected: true }) })
  assert.throws(() => recoverable.observe(userData, observerProof, 'arm'), /Invalid native file sheet snapshot/u)
  assert.equal(recoverable.counters().releaseCalls, 1)
  assert.equal((recoverable.app as Record<PropertyKey, unknown>)[observationKey], undefined)

  const unparseable = fixture({ begin: () => '{broken' })
  assert.throws(() => unparseable.observe(userData, observerProof, 'arm'))
  assert.ok((unparseable.app as Record<PropertyKey, unknown>)[observationKey], 'Unparseable baseline stays fenced without guessing a native id')
  assert.throws(() => unparseable.observe(userData, observerProof, 'release'), /identity is unavailable/u)
  assert.ok((unparseable.app as Record<PropertyKey, unknown>)[observationKey])
})

test('owned FilePicker observer retains malformed or oversized read evidence until native release', () => {
  for (const malformed of ['{broken', 'x'.repeat(16_385), JSON.stringify({ ...observed(), parentSheetCount: 17 })]) {
    const f = fixture({ inspect: () => malformed })
    f.observe(userData, observerProof, 'arm')
    assert.throws(() => f.observe(userData, observerProof, 'read'))
    assert.ok((f.app as Record<PropertyKey, unknown>)[observationKey], 'Failed read must retain the original observation witness')
    assert.equal(f.counters().releaseCalls, 0)
    const released = f.observe(userData, observerProof, 'release')
    assert.equal((released.snapshot as Record<string, unknown>).released, true)
    assert.equal((f.app as Record<PropertyKey, unknown>)[observationKey], undefined)
  }
})

test('owned FilePicker observer does not adopt a different lease id while releasing a failed arm', () => {
  const f = fixture({ begin: () => JSON.stringify({ ...baseline(), unexpected: true }),
    release: () => JSON.stringify({ ...observed(), observationId: 8, released: true }) })
  assert.throws(() => f.observe(userData, observerProof, 'arm'), (error: unknown) => {
    assert.equal((error as Error).name, 'AggregateError')
    assert.match(String((error as AggregateError).errors[1]), /identity changed during release/u)
    return true
  })
  assert.equal(f.counters().releaseCalls, 1)
  assert.equal((f.app as Record<PropertyKey, unknown>)[observationKey], undefined)
})

test('owned FilePicker observer clears the app lease after native release even if its receipt is malformed', () => {
  for (const malformed of ['{broken', 'x'.repeat(16_385), JSON.stringify({ ...observed(), released: false })]) {
    const f = fixture({ release: () => malformed })
    f.observe(userData, observerProof, 'arm')
    assert.throws(() => f.observe(userData, observerProof, 'release'))
    assert.equal(f.counters().releaseCalls, 1)
    assert.equal((f.app as Record<PropertyKey, unknown>)[observationKey], undefined)
  }
})

test('owned FilePicker normal quit requires its original private owner and a released observer', () => {
  const f = fixture(), timers: (() => void)[] = []
  let quits = 0
  Object.assign(f.app, { quit: () => { quits++ } })
  const requestQuit = runInNewContext('(' + filePickerScene.requestOwnedFilePickerQuit.toString() + ')', {
    ...f.context, setTimeout: (callback: () => void, delay: number) => { assert.equal(delay, 2000); timers.push(callback) },
  }) as (profile: string, windowId: number) => Record<string, unknown>
  assert.throws(() => requestQuit('/private/tmp/foreign/user-data', 41), /private packaged app/u)
  assert.throws(() => requestQuit(userData, 99), /owner changed/u)
  f.observe(userData, observerProof, 'arm')
  assert.throws(() => requestQuit(userData, 41), /released observer/u)
  assert.equal(timers.length, 0)
  f.observe(userData, observerProof, 'release')
  const result = requestQuit(userData, 41)
  assert.equal(result.succeeded, true)
  assert.equal(result.normalQuitRequested, true)
  assert.equal(result.windowId, 41)
  assert.equal(quits, 0, 'The owned inspector must finish before app quit')
  assert.equal(timers.length, 1)
  assert.throws(() => requestQuit(userData, 41), /already requested/u)
  timers[0]!()
  assert.equal(quits, 1)
})
