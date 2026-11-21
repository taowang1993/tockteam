import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs, { appendFileSync, lstatSync, mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { join } from 'node:path'
import { EventEmitter } from 'node:events'
import { test } from 'node:test'
import { runInNewContext } from 'node:vm'
// @ts-expect-error First-party JavaScript runtime helper is intentionally absent for RED.
import * as runtime from '../scripts/raycast-owned-application-open-runtime.mjs'
// @ts-expect-error First-party bundle sealing helper.
import { fingerprintMacBundle } from '../scripts/raycast-private-bundle.mjs'

const hash = (bytes: Buffer | string) => createHash('sha256').update(bytes).digest('hex')
const directoryIdentity = (path: string) => { const s = lstatSync(path); return { path, dev: s.dev, ino: s.ino, uid: s.uid, mode: s.mode & 0o777 } }

test('chooser and explicit-open preparations cannot be interchanged', t => {
  const root = realpathSync(mkdtempSync('/tmp/raycast-packaged-desktop.noindex-'))
  const evidence = realpathSync(mkdtempSync('/tmp/owned-open-with-receipts-'))
  t.after(() => { rmSync(root, { recursive: true, force: true }); rmSync(evidence, { recursive: true, force: true }) })
  const app = join(root, 'owned-viewer', 'TockLauncher File Check.app'), executable = join(app, 'Contents', 'MacOS', 'Electron')
  mkdirSync(join(app, 'Contents', 'MacOS'), { recursive: true, mode: 0o700 })
  writeFileSync(executable, 'Unit fixture, never launched.\n', { mode: 0o700 })
  const base = { schema: 'owned-application-open-preparation/v1', home: process.env.HOME, appLaunched: false, nativeAcceptance: false,
    root: directoryIdentity(root), viewer: { app, executable, identity: directoryIdentity(app), bundle: fingerprintMacBundle(app), signatureVerified: true } }
  const receipt = (variant?: string) => {
    const bytes = JSON.stringify({ ...base, ...(variant === undefined ? {} : { variant }) }) + '\n'
    const path = join(evidence, variant ?? 'explicit')
    writeFileSync(path, bytes, { mode: 0o600, flag: 'wx' }); return { path, sha256: hash(bytes) }
  }
  const explicit = receipt(), chooser = receipt('open-with'), foreign = receipt('foreign')
  assert.throws(() => runtime.readOwnedApplicationOpenPreparation(explicit.path, explicit.sha256, { variant: 'open-with' }), /variant/u)
  assert.throws(() => runtime.readOwnedApplicationOpenPreparation(chooser.path, chooser.sha256), /variant/u)
  assert.throws(() => runtime.readOwnedApplicationOpenPreparation(foreign.path, foreign.sha256, { variant: 'foreign' }), /variant/u)
  assert.equal(runtime.readOwnedApplicationOpenPreparation(chooser.path, chooser.sha256, { variant: 'open-with' }).variant, 'open-with')
  assert.equal(runtime.readOwnedApplicationOpenPreparation(explicit.path, explicit.sha256).variant, undefined)
})

test('the Applications location admits only the original sealed Open With viewer', t => {
  const root = realpathSync(mkdtempSync('/tmp/raycast-packaged-desktop.noindex-'))
  const home = realpathSync(mkdtempSync('/tmp/owned-open-with-home-'))
  t.after(() => { rmSync(root, { recursive: true, force: true }); rmSync(home, { recursive: true, force: true }) })
  const previousHome = process.env.HOME
  process.env.HOME = home
  t.after(() => { if (previousHome === undefined) delete process.env.HOME; else process.env.HOME = previousHome })
  const app = join(root, 'owned-viewer', 'TockLauncher File Check.app')
  const executable = join(app, 'Contents', 'MacOS', 'Electron')
  const applications = join(home, 'Applications')
  const relocated = join(applications, 'TockLauncher File Check.app')
  mkdirSync(join(app, 'Contents', 'MacOS'), { recursive: true, mode: 0o700 })
  mkdirSync(applications, { mode: 0o700 })
  writeFileSync(executable, 'Unit fixture, never launched.\n', { mode: 0o700 })
  const receipt = join(home, 'preparation.json')
  const prepared = { schema: 'owned-application-open-preparation/v1', home, variant: 'open-with',
    appLaunched: false, nativeAcceptance: false, root: directoryIdentity(root),
    viewer: { app, executable, identity: directoryIdentity(app), bundle: fingerprintMacBundle(app), signatureVerified: true } }
  const bytes = JSON.stringify(prepared) + '\n'
  writeFileSync(receipt, bytes, { flag: 'wx', mode: 0o600 })
  const readActive = () => runtime.readOwnedApplicationOpenPreparation(receipt, hash(bytes), { variant: 'open-with', atApplications: true })
  assert.throws(readActive)
  renameSync(app, relocated)
  const active = readActive()
  assert.equal(active.root.path, root)
  assert.equal(active.viewer.app, relocated)
  assert.equal(active.viewer.executable, join(relocated, 'Contents', 'MacOS', 'Electron'))
  assert.equal(active.viewer.identity.ino, prepared.viewer.identity.ino)
  assert.doesNotThrow(() => runtime.assertOwnedApplicationViewerCurrent(active))
  assert.throws(() => runtime.readOwnedApplicationOpenPreparation(receipt, hash(bytes), { variant: 'open-with' }))
  renameSync(relocated, relocated + '.held')
  mkdirSync(join(relocated, 'Contents', 'MacOS'), { recursive: true, mode: 0o700 })
  writeFileSync(join(relocated, 'Contents', 'MacOS', 'Electron'), 'Unit fixture, never launched.\n', { mode: 0o700 })
  assert.throws(readActive, /identity/u)
})

test('a prepared native viewer is admitted only with its original private root, sealed bundle and pinned receipt', t => {
  const root = realpathSync(mkdtempSync('/tmp/raycast-packaged-desktop.noindex-'))
  const evidence = realpathSync(mkdtempSync('/tmp/owned-application-open-receipts-'))
  t.after(() => { rmSync(root, { recursive: true, force: true }); rmSync(evidence, { recursive: true, force: true }) })
  const app = join(root, 'owned-viewer', 'TockLauncher File Check.app'), executable = join(app, 'Contents', 'MacOS', 'Electron')
  mkdirSync(join(app, 'Contents', 'MacOS'), { recursive: true, mode: 0o700 })
  writeFileSync(executable, 'Unit fixture, never executable as an application.\n', { mode: 0o700 })
  const proof = { schema: 'owned-application-open-preparation/v1', home: process.env.HOME, appLaunched: false,
    nativeAcceptance: false, root: directoryIdentity(root),
    viewer: { app, executable, identity: directoryIdentity(app), bundle: fingerprintMacBundle(app), signatureVerified: true } }
  let sequence = 0
  const receipt = (value: unknown) => {
    const path = join(evidence, 'prepared-' + ++sequence + '.json'), bytes = JSON.stringify(value) + '\n'
    writeFileSync(path, bytes, { mode: 0o600, flag: 'wx' }); return { path, sha256: hash(bytes) }
  }
  const pinned = receipt(proof)
  const admitted = runtime.readOwnedApplicationOpenPreparation(pinned.path, pinned.sha256)
  assert.equal(admitted.root.path, root); assert.equal(admitted.viewer.executable, executable)
  const originalBytes = fs.readFileSync(pinned.path), receiptInode = String(lstatSync(pinned.path).ino)
  const originalStat = fs.fstatSync, originalRead = fs.readSync, originalReadAll = fs.readFileSync
  const descriptors = new Set<number>(); let grew = false, readBytes = 0
  t.mock.method(fs, 'fstatSync', (...args: Parameters<typeof fs.fstatSync>) => {
    const stat = Reflect.apply(originalStat, fs, args) as ReturnType<typeof fs.fstatSync>
    if (String(stat.ino) === receiptInode) {
      descriptors.add(args[0])
      if (!grew) { grew = true; appendFileSync(pinned.path, Buffer.alloc(256 * 1024)) }
    }
    return stat
  })
  t.mock.method(fs, 'readSync', (...args: Parameters<typeof fs.readSync>) => {
    const count = Reflect.apply(originalRead, fs, args) as number
    if (descriptors.has(args[0])) readBytes += count
    return count
  })
  t.mock.method(fs, 'readFileSync', (...args: Parameters<typeof fs.readFileSync>) => {
    const bytes = Reflect.apply(originalReadAll, fs, args) as Buffer | string
    if (typeof args[0] === 'number' && descriptors.has(args[0])) readBytes += Buffer.byteLength(bytes)
    return bytes
  })
  syncBuiltinESMExports()
  try {
    assert.throws(() => runtime.readOwnedApplicationOpenPreparation(pinned.path, pinned.sha256))
    assert.equal(grew, true)
    assert.ok(readBytes <= 128 * 1024 + 1, `A growing receipt exceeded its read cap: ${readBytes}`)
  } finally {
    t.mock.restoreAll(); syncBuiltinESMExports(); writeFileSync(pinned.path, originalBytes)
  }
  assert.throws(() => runtime.readOwnedApplicationOpenPreparation(pinned.path, 'f'.repeat(64)), /changed|digest/u)
  for (const patch of [{ appLaunched: true }, { nativeAcceptance: true }, { root: { ...proof.root, ino: proof.root.ino + 1 } },
    { viewer: { ...proof.viewer, app: app + '-foreign.app' } }, { viewer: { ...proof.viewer, signatureVerified: false } }]) {
    const other = receipt({ ...proof, ...patch })
    assert.throws(() => runtime.readOwnedApplicationOpenPreparation(other.path, other.sha256))
  }
  const linked = join(evidence, 'linked.json'); symlinkSync(pinned.path, linked)
  assert.throws(() => runtime.readOwnedApplicationOpenPreparation(linked, pinned.sha256))
  writeFileSync(join(root, 'unexpected.txt'), 'Owned test intrusion')
  assert.throws(() => runtime.readOwnedApplicationOpenPreparation(pinned.path, pinned.sha256), /root|contents|prepared/u)
  rmSync(join(root, 'unexpected.txt'))
  writeFileSync(executable, 'Changed unit fixture')
  assert.throws(() => runtime.readOwnedApplicationOpenPreparation(pinned.path, pinned.sha256), /bundle|changed/u)
})

test('the passive native observer preserves the original pipe return, arguments and bounded frame order', () => {
  const writes: unknown[][] = [], receivers: unknown[] = []
  class OriginalChild {
    pid = 471
    spawnargs = ['/owned/tockteam-user-raycast-Unit1/child.mjs']
    stdout = new EventEmitter()
    stdin = { writable: true, write: function (this: unknown, ...args: unknown[]) { receivers.push(this); writes.push(args); return false } }
  }
  const child = new OriginalChild()
  const owner = { pid: 900, execPath: '/owned/TockTeam Desktop', argv: ['electron', '--tockteam-launcher-owned-application-open-proof'],
    getBuiltinModule: () => ({ ChildProcess: OriginalChild }), _getActiveHandles: () => [child] }
  const observe = (pid?: number) => runInNewContext('(' + runtime.observeOwnedApplicationOpen.toString() + ')(' + (pid ?? '') + ')', { process: owner }) as
    { requests: Array<{ requestId: string }>; replies: Array<{ succeeded: boolean }>; outcomes: Array<{ succeeded: boolean }> }
  observe(child.pid)
  const frame = { type: 'native', extensionId: 'owned-application-open-proof', sessionId: 'session-a', revision: 0, eventId: 'action-0', requestId: 'native-1',
    kind: 'openApplication', target: '/owned/document.txt', application: { kind: 'path', value: '/owned/Viewer.app' } }
  const request = JSON.stringify(frame) + '\n'
  child.stdout.emit('data', request.slice(0, 17)); child.stdout.emit('data', request.slice(17))
  const reply = JSON.stringify({ type: 'native-result', revision: 0, eventId: 'action-0', requestId: 'native-1', succeeded: true }) + '\n'
  const callback = () => {}
  assert.equal(child.stdin.write(reply, callback), false)
  assert.deepEqual(writes, [[reply, callback]]); assert.equal(receivers[0], child.stdin)
  child.stdout.emit('data', JSON.stringify({ type: 'outcome', extensionId: frame.extensionId, sessionId: 'session-a', revision: 0, eventId: 'action-0', succeeded: true, message: '' }) + '\n')
  let state = observe()
  assert.equal(state.requests[0]!.requestId, 'native-1'); assert.equal(state.replies[0]!.succeeded, true); assert.equal(state.outcomes[0]!.succeeded, true)
  for (let index = 0; index < 20; index++) child.stdout.emit('data', request)
  state = observe(); assert.equal(state.requests.length, 6)
  assert.throws(() => observe(child.pid), /Invalid application-open observer owner/u)
})

test('the chooser observer records only its fixed child lookup and native replies without changing the pipe', () => {
  const writes: unknown[][] = []
  class Child {
    pid = 472
    spawnargs = ['/owned/tockteam-user-raycast-Chooser1/child.mjs']
    stdout = new EventEmitter()
    stdin = { writable: true, write: (...args: unknown[]) => { writes.push(args); return false } }
  }
  const child = new Child(), owner = { pid: 900, execPath: '/owned/TockTeam Desktop', argv: ['electron', '--tockteam-launcher-owned-application-open-proof'],
    getBuiltinModule: () => ({ ChildProcess: Child }), _getActiveHandles: () => [child] }
  const observe = (pid?: number) => runInNewContext('(' + runtime.observeOwnedApplicationOpen.toString() + ')(' + (pid ?? 'undefined') + ',"open-with")', { process: owner }) as
    { lookups: Array<{ request: { kind: string; path: string } }>; lookupReplies: Array<{ succeeded: boolean; result: unknown }>; requests: unknown[] }
  observe(child.pid)
  const identity = { extensionId: 'owned-open-with-proof', sessionId: 'session-a', revision: 1 }
  const request = { type: 'application-lookup', ...identity, requestId: 'application-1', request: { kind: 'suitable', path: '/owned/document.tockteam-open-proof' } }
  child.stdout.emit('data', JSON.stringify({ ...request, extensionId: 'foreign' }) + '\n')
  child.stdout.emit('data', JSON.stringify(request) + '\n')
  const result = [{ name: 'TockLauncher File Check', path: '/owned/TockLauncher File Check.app', bundleId: 'dev.tockteam.owned-open-with-viewer' }]
  const reply = JSON.stringify({ type: 'application-result', ...identity, requestId: 'application-1', succeeded: true, result }) + '\n'
  const callback = () => {}
  assert.equal(child.stdin.write(reply, callback), false)
  assert.deepEqual(writes, [[reply, callback]])
  const observed = observe()
  assert.equal(observed.lookups.length, 1)
  assert.equal(observed.lookups[0]!.request.path, request.request.path)
  assert.equal(observed.lookupReplies[0]!.succeeded, true)
  assert.deepEqual(JSON.parse(JSON.stringify(observed.lookupReplies[0]!.result)), result)
  assert.equal(observed.requests.length, 0)
})

test('the native observer refuses an absent original child, a non-proof process and an unapproved viewer start', async () => {
  const owner = { pid: 900, execPath: '/owned/TockTeam Desktop', argv: ['electron'], getBuiltinModule: () => ({ ChildProcess: class {} }), _getActiveHandles: () => [] }
  const arm = () => runInNewContext('(' + runtime.observeOwnedApplicationOpen.toString() + ')(471)', { process: owner })
  assert.throws(arm, /Invalid application-open observer owner/u)
  owner.argv.push('--tockteam-launcher-owned-application-open-proof')
  assert.throws(arm, /Original application-open child is unavailable/u)
  await assert.rejects(runtime.startOwnedApplicationViewer({ approved: false }), /explicit effect approval/u)
})

test('temporary viewer registration refuses missing approval before touching an app or starting a process', async () => {
  assert.equal(typeof runtime.runOwnedApplicationViewerRegistration, 'function', 'Temporary registration needs an owned and approved native boundary')
  await assert.rejects(runtime.runOwnedApplicationViewerRegistration({ approved: false }), /explicit effect approval/u)
})

function viewerStartupFixture({ timeOutObserver = false } = {}) {
  const executable = '/owned/Contents/MacOS/Electron'
  const prepared = { variant: 'open-with', home: '/owned-home', root: { path: '/owned-profile' },
    viewer: { executable, app: '/owned' } }
  class Stream extends EventEmitter { setEncoding() {} }
  const child = Object.assign(new EventEmitter(), { pid: 472, stdout: new Stream(), stderr: new Stream() })
  let stopped = 0
  let elapsed = 0
  let observedTimeout: number | undefined
  const frame = (fields: Record<string, unknown>) => child.stdout.emit('data',
    JSON.stringify({ type: 'owned-application-viewer', pid: child.pid, executable, ...fields }) + '\n')
  const invoke = runInNewContext('(' + runtime.startOwnedApplicationViewer.toString() + ')', {
    assert, join, Buffer, Error, performance: { now: () => elapsed },
    setTimeout: (callback: () => void, timeout: number) => setTimeout(callback, timeOutObserver ? 0 : timeout),
    clearTimeout,
    process: { env: { HOME: prepared.home } },
    assertOwnedApplicationViewerCurrent: () => {},
    prepareSmokeEnvironmentRoots: async () => {},
    smokeEnvironment: () => ({}),
    spawnOwnedChild: () => child,
    watchTrackedChild: () => async () => { stopped++ },
    waitFor: async (read: () => unknown, predicate: (value: unknown) => boolean, timeout: number) => {
      observedTimeout = timeout
      if (!predicate(read())) throw Error('Mock startup deadline')
    },
  }) as (options: Record<string, unknown>) => Promise<{ evidence: () => { startupStages: Array<{ stage: string }>; receipts: Array<{ status: string }> } }>
  const run = (onSpawn: () => void | Promise<void>, startupTimeoutMs?: number) => invoke({ prepared, approved: true, onSpawn,
    signal: new AbortController().signal, startupTimeoutMs })
  return {
    run,
    stage: (stage: string) => frame({ status: 'startup-stage', stage }),
    ready: () => frame({ status: 'ready', visible: false, focused: false }),
    advance: (time: number) => { elapsed += time },
    stopped: () => stopped,
    observedTimeout: () => observedTimeout,
  }
}

test('the viewer controller retains bounded startup stages separately from the ready receipt', async () => {
  const f = viewerStartupFixture()
  const viewer = await f.run(() => {
    f.advance(125)
    f.stage('main-entered')
    f.stage('electron-ready')
    f.stage('window-created')
    f.ready()
  }, 45000)
  const evidence = viewer.evidence()
  assert.deepEqual(Array.from(evidence.startupStages, value => value.stage), ['main-entered', 'electron-ready', 'window-created'])
  assert.deepEqual(Array.from(evidence.receipts, value => value.status), ['ready'])
  assert.equal(f.observedTimeout(), 44875)
  assert.equal(f.stopped(), 0)
})

test('the viewer controller captures the last valid startup stage and retires a failed start', async () => {
  const f = viewerStartupFixture()
  await assert.rejects(f.run(() => {
    f.stage('main-entered')
    f.stage('window-created')
  }), (error: Error & { viewerEvidence?: { startupStages: Array<{ stage: string }> } }) => {
    assert.match(error.message, /startup stage/u)
    assert.deepEqual(Array.from(error.viewerEvidence?.startupStages ?? [], value => value.stage), ['main-entered'])
    return true
  })
  assert.equal(f.observedTimeout(), 10000)
  assert.equal(f.stopped(), 1)
})

test('the viewer startup deadline includes original-process observation', async () => {
  const late = viewerStartupFixture()
  await assert.rejects(late.run(() => {
    late.advance(10001)
    late.ready()
  }), /startup deadline/u)
  assert.equal(late.observedTimeout(), undefined)
  assert.equal(late.stopped(), 1)

  const stuck = viewerStartupFixture({ timeOutObserver: true })
  await assert.rejects(stuck.run(() => new Promise(() => {})), /startup deadline/u)
  assert.equal(stuck.observedTimeout(), undefined)
  assert.equal(stuck.stopped(), 1)
})

function registrationFixture(t: import('node:test').TestContext, scenario = 'success') {
  const root = realpathSync(mkdtempSync('/tmp/raycast-packaged-desktop.noindex-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const app = join(root, 'owned-viewer', 'TockLauncher File Check.app'), executable = join(app, 'Contents', 'MacOS', 'Electron')
  mkdirSync(join(app, 'Contents', 'MacOS'), { recursive: true, mode: 0o700 })
  writeFileSync(executable, 'Inert registration unit fixture.\n', { mode: 0o700 })
  const prepared = { variant: 'open-with', home: process.env.HOME, root: directoryIdentity(root),
    viewer: { app, executable, identity: directoryIdentity(app), bundle: fingerprintMacBundle(app), signatureVerified: true } }
  const controller = new AbortController(), calls: Array<{ executable: string; args: string[]; options: Record<string, unknown> }> = []
  let retired = false, cleanupCalls = 0, spawned = 0
  class Stream extends EventEmitter { setEncoding() {} }
  class Child extends EventEmitter {
    pid = 472
    stdout = new Stream()
    stderr = new Stream()
    exitCode: number | null = null
    signalCode: string | null = null
  }
  const child = new Child()
  const close = (code: number | null, signal: string | null = null) => { child.exitCode = code; child.signalCode = signal; child.emit('close', code, signal) }
  const invoke = runInNewContext('(' + runtime.runOwnedApplicationViewerRegistration.toString() + ')', {
    assert, join, mkdirSync, lstatSync, realpathSync, Buffer,
    process: { platform: 'darwin', env: { HOME: process.env.HOME }, getuid: process.getuid },
    assertOwnedApplicationViewerCurrent: runtime.assertOwnedApplicationViewerCurrent,
    spawnOwnedChild: (executable: string, args: string[], options: Record<string, unknown>) => {
      calls.push({ executable, args, options })
      queueMicrotask(() => {
        if (scenario === 'timeout') return
        if (scenario === 'abort') controller.abort()
        if (scenario === 'viewer-changed') writeFileSync(prepared.viewer.executable, 'Changed bundle')
        child.stdout.emit('data', scenario === 'overflow' ? 'x'.repeat(32769) : '')
        close(scenario === 'exit-seven' ? 7 : 0)
      })
      return child
    },
    watchTrackedChild: (actual: Child) => {
      assert.equal(actual, child)
      return async () => {
        cleanupCalls++
        if (scenario === 'cleanup-failed') throw Error('Cleanup is uncertain')
        if (child.exitCode === null && child.signalCode === null) close(null, 'SIGTERM')
        retired = true
      }
    },
    hasOwnedChildRetired: (actual: Child, options: { group: boolean }) => { assert.equal(actual, child); assert.equal(options.group, true); return retired },
    setTimeout: (callback: () => void, milliseconds: number) => setTimeout(callback, scenario === 'timeout' ? 1 : milliseconds), clearTimeout,
  }) as (options: Record<string, unknown>) => Promise<Record<string, unknown>>
  const run = (operation = 'register') => invoke({ prepared, approved: true, operation, signal: controller.signal,
    onSpawn: (actual: Child) => { assert.equal(actual, child); spawned++; if (scenario === 'observer-failed') throw Error('Observer refused'); if (scenario === 'observer-undefined') throw undefined } })
  return { prepared, run, calls, child, controller, cleanupCalls: () => cleanupCalls, spawned: () => spawned }
}

test('temporary registration uses only the fixed system tool, exact owned app and preserved HOME', async t => {
  for (const operation of ['register', 'unregister']) {
    const f = registrationFixture(t), evidence = await f.run(operation)
    assert.equal(f.calls.length, 1)
    assert.equal(f.calls[0]!.executable, '/System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister')
    assert.deepEqual([...f.calls[0]!.args], [operation === 'register' ? '-f' : '-u', f.prepared.viewer.app])
    assert.equal(f.calls[0]!.options.shell, false); assert.equal(f.calls[0]!.options.detached, true)
    const env = f.calls[0]!.options.env as Record<string, string>
    assert.equal(env.HOME, process.env.HOME); assert.equal(env.TMPDIR, join(f.prepared.root.path, 'registration-tmp'))
    assert.equal(env.NODE_OPTIONS, undefined)
    assert.equal(evidence.succeeded, true); assert.equal(evidence.operation, operation)
    assert.deepEqual(JSON.parse(JSON.stringify(evidence.exit)), { code: 0, signal: null })
    assert.equal(evidence.originalHandleRetired, true); assert.equal(evidence.viewerUnchanged, true)
    assert.equal(evidence.viewerApp, f.prepared.viewer.app)
    assert.equal(f.spawned(), 1); assert.equal(f.cleanupCalls(), 1)
  }
})

test('registration failures retain the original failure and retire the same helper without replay', async t => {
  for (const scenario of ['exit-seven', 'overflow', 'abort', 'timeout', 'observer-failed', 'observer-undefined', 'cleanup-failed', 'viewer-changed']) {
    const f = registrationFixture(t, scenario)
    await assert.rejects(f.run(), (error: Error & { registrationEvidence?: Record<string, unknown> }) => {
      assert.equal(error.registrationEvidence?.succeeded, false)
      assert.equal(error.registrationEvidence?.viewerApp, f.prepared.viewer.app)
      if (scenario === 'cleanup-failed') assert.equal(error.registrationEvidence?.originalHandleRetired, false)
      if (scenario === 'viewer-changed') assert.equal(error.registrationEvidence?.viewerUnchanged, false)
      return true
    }, scenario)
    assert.equal(f.calls.length, 1, 'Cleanup cannot repeat registration')
    assert.equal(f.cleanupCalls(), 1)
  }
  const invalid = registrationFixture(t)
  await assert.rejects(invalid.run('reset'), /Invalid temporary viewer registration operation/u)
  assert.deepEqual(invalid.calls, [])
})

test('chooser delivery proof binds the lookup, accepted open and receiver to one original target', () => {
  assert.equal(typeof runtime.verifyOwnedApplicationOpenStep, 'function', 'Each chooser delivery needs a correlated finite proof')
  const userData = '/private/tmp/raycast-packaged-desktop.noindex-Chooser1/user-data', viewerPath = '/private/tmp/raycast-packaged-desktop.noindex-Chooser1/owned-viewer/TockLauncher File Check.app'
  const target = userData + '/tmp/tockteam-user-raycast-Run1/source/assets/owned-document.tockteam-open-proof'
  const app = { path: viewerPath, name: 'TockLauncher File Check', localizedName: 'TockLauncher File Check', bundleId: 'dev.tockteam.owned-open-with-viewer' }
  const request = { sessionId: 'session-1', revision: 2, eventId: 'action-0', requestId: 'native-1', target, application: { kind: 'path', value: viewerPath } }
  const reply = { revision: 2, eventId: request.eventId, requestId: request.requestId, succeeded: true }
  const outcome = { sessionId: request.sessionId, revision: 2, eventId: request.eventId, succeeded: true, message: '' }
  const lookup = { sessionId: request.sessionId, revision: 1, requestId: 'application-1', request: { kind: 'suitable', path: target } }
  const lookupReply = { sessionId: request.sessionId, revision: 1, requestId: lookup.requestId, succeeded: true, result: [app] }
  const bytes = Buffer.byteLength('Owned application open proof document #1.\nSynthetic first-party fixture.\n')
  const input = { variant: 'open-with', index: 1, fixtures: { userData, viewerPath },
    observation: { requests: [request], replies: [reply], outcomes: [outcome], lookups: [lookup], lookupReplies: [lookupReply] },
    delivery: { received: [{ target, bytes, sha256: 'd33e7fd4826334997a56fb59eed5a94308a4986692be42eec6fb91f7b00f2754', sequence: 1, visible: true, focused: true }] } }
  const verify = (data = input) => runtime.verifyOwnedApplicationOpenStep(data)
  assert.equal(verify().request.requestId, request.requestId)
  for (const mutate of [
    (value: typeof input) => { value.observation.replies[0]!.requestId = 'native-foreign' },
    (value: typeof input) => { value.observation.outcomes[0]!.succeeded = false },
    (value: typeof input) => { value.observation.outcomes.push({ ...outcome }) },
    (value: typeof input) => { value.observation.lookupReplies[0]!.requestId = 'application-foreign' },
    (value: typeof input) => { value.observation.lookupReplies[0]!.result[0]!.path += '-foreign.app' },
    (value: typeof input) => { value.observation.lookups[0]!.request.kind = 'default' },
    (value: typeof input) => { value.observation.requests[0]!.target += '/..' },
    (value: typeof input) => { value.delivery.received[0]!.sha256 = 'f'.repeat(64) },
    (value: typeof input) => { value.delivery.received[0]!.target += '.foreign' },
  ]) { const wrong = structuredClone(input); mutate(wrong); assert.throws(() => verify(wrong)) }
})


test('a settled empty chooser lookup is recorded before the test can select any application', async () => {
  const userData = '/private/tmp/raycast-packaged-desktop.noindex-Chooser1/user-data'
  const viewerPath = '/private/tmp/raycast-packaged-desktop.noindex-Chooser1/owned-viewer/TockLauncher File Check.app'
  const target = userData + '/tmp/tockteam-user-raycast-Run1/source/assets/owned-document.tockteam-open-proof'
  const lookup = { sessionId: 'session-1', revision: 1, requestId: 'application-1', request: { kind: 'suitable', path: target } }
  const { sessionId, revision, requestId } = lookup
  const unavailable = [{
    lookupReplies: [{ sessionId, revision, requestId, succeeded: true, result: [] }],
    error: /Owned Open With lookup did not return the temporary viewer/u,
  }, {
    lookupReplies: [{ sessionId, revision, requestId, succeeded: false, message: 'private failure text' }],
    error: /Owned Open With lookup was rejected/u,
  }]
  for (const { lookupReplies, error } of unavailable) {
    let clicked = 0
    const observations: unknown[] = []
    const row = { waitFor: async () => {}, click: async () => { clicked++ } }
    const button = { click: async () => {} }, search = { fill: async () => {}, press: async () => { started = true } }
    let started = false
    const page = {
      locator: (selector: string) => selector === '#launcher-search' ? search : row,
      getByRole: (role: string) => role === 'dialog' ? { getByRole: () => row } : button,
      getByText: (title: string) => {
        assert.notEqual(title, 'TockLauncher File Check', 'A settled empty or rejected reply must fail before waiting for a viewer row')
        return row
      },
    }
    await assert.rejects(runtime.runOwnedApplicationOpenProof(page, {
      variant: 'open-with', fixtures: { userData, viewerPath }, phase: () => {}, shot: async () => {},
      activeChildren: () => started ? ['472:owned-test-birth'] : [],
      evaluateMain: async (_observer: unknown, args: unknown[]) => args.length ? undefined
        : { lookups: [lookup], lookupReplies, requests: [], replies: [], outcomes: [] },
      viewer: { inspect: () => {} }, signal: new AbortController().signal,
      onLookup: (value: unknown) => observations.push(value),
    }), error)
    assert.deepEqual(observations, [{ index: 1, requestId, sessionId, revision, target,
      succeeded: lookupReplies[0]!.succeeded, returnedCount: lookupReplies[0]!.succeeded ? 0 : null }])
    assert.equal(clicked, 1, 'Only the chooser-opening action was clicked')
  }
})

test('the native discovery summary distinguishes an empty list, an owned path alias and unrelated apps', () => {
  const viewerPath = '/private/tmp/raycast-packaged-desktop.noindex-Chooser1/owned-viewer/TockLauncher File Check.app'
  const viewer = { path: viewerPath, name: 'TockLauncher File Check', localizedName: 'TockLauncher File Check',
    bundleId: 'dev.tockteam.owned-open-with-viewer' }
  assert.equal(typeof runtime.summarizeOwnedOpenWithDiscovery, 'function', 'The proof must classify raw native discovery before Main filters it')
  const summarize = (rows: unknown[]) => runtime.summarizeOwnedOpenWithDiscovery(rows, viewerPath)
  const empty = { returnedCount: 0, viewerBundleCount: 0, exactViewerPathCount: 0, tmpAliasViewerPathCount: 0,
    matchingViewerDisplayCount: 0, admittedViewerCount: 0 }
  assert.deepEqual(summarize([]), empty)
  const other = { path: '/Applications/Private Unrelated.app', name: 'Private Unrelated', bundleId: 'dev.unrelated.hidden' }
  const alias = { ...viewer, path: viewer.path.replace('/private/tmp/', '/tmp/') }
  assert.deepEqual(summarize([other, alias]), { ...empty, returnedCount: 2, viewerBundleCount: 1,
    tmpAliasViewerPathCount: 1, matchingViewerDisplayCount: 1 })
  assert.deepEqual(summarize([other, { ...viewer, localizedName: 'Different Display Name' }]),
    { ...empty, returnedCount: 2, viewerBundleCount: 1, exactViewerPathCount: 1 })
  assert.deepEqual(summarize([other, viewer]), { ...empty, returnedCount: 2, viewerBundleCount: 1,
    exactViewerPathCount: 1, matchingViewerDisplayCount: 1, admittedViewerCount: 1 })
  assert.throws(() => summarize([{}, other]), /invalid metadata/u)
})
