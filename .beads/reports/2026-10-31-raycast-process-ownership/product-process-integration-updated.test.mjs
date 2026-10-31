import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { stripTypeScriptTypes } from 'node:module'
import { readFileSync } from 'node:fs'
import { SourceTextModule, SyntheticModule, createContext } from 'node:vm'
import { EventEmitter } from 'node:events'
import test from 'node:test'

const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const sourceConfig = {
  git: ['GIT', 'product-git-source-v4.ts', '391a14c01c768262ae7f2e78f13e31f73a6636f048fed55f4e07e086a54cc1cb'],
  applicationHelper: ['APPLICATION_HELPER', 'product-application-helper-v4.ts', '47a696be425bea2078fb234e51892d132b63190aad36c231379fff72cf8faf50'],
  applicationsBuild: ['APPLICATIONS_BUILD', 'product-applications-build-v4.mjs', '4c9b583f3fda2874cb767c4357e6e7cbf30200c2f9ea63f89e658fdc58d0d5a4'],
  clipboardBuild: ['CLIPBOARD_BUILD', 'product-clipboard-build-v4.mjs', 'dceb2d0df2f5d7aa060068040762bce4a97aa4f90191621c45486818dfc3e067'],
}
const selectedSources = Object.fromEntries(Object.entries(sourceConfig).map(([key, [selector, fallbackPath, fallbackSha]]) => {
  const file = process.env[`TOCKTEAM_PROCESS_INTEGRATION_${selector}_SOURCE`] || `${work}/${fallbackPath}`
  const expected = process.env[`TOCKTEAM_PROCESS_INTEGRATION_${selector}_SHA`] || fallbackSha
  const bytes = readFileSync(file)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), expected, `${file} must match its caller-pinned SHA`)
  return [key, { file, expected, bytes, text: bytes.toString('utf8') }]
}))
const source = Object.fromEntries(Object.entries(selectedSources).map(([key, value]) => [key, value.text]))
const helperSourcePath = process.env.TOCKTEAM_PROCESS_INTEGRATION_HELPER_SOURCE || `${work}/product-process-cleanup-v4.mjs`
const helperExpectedSha = process.env.TOCKTEAM_PROCESS_INTEGRATION_HELPER_SHA || '6119b28aa9f717002b2807117d79afaa9e70e2c7c23e43e3ca540f6bc81e5514'
const bridgeSourcePath = process.env.TOCKTEAM_PROCESS_INTEGRATION_BRIDGE_SOURCE || `${work}/product-process-bridge-v4.ts`
const bridgeExpectedSha = process.env.TOCKTEAM_PROCESS_INTEGRATION_BRIDGE_SHA || 'ce37d09ba054292a85ed0bf11e8af74236bc6b539aeca43eefdc39caed7d856e'
const temporarySourcePath = process.env.TOCKTEAM_PROCESS_INTEGRATION_TEMPORARY_SOURCE || `${work}/product-owned-temporary-v5.mjs`
const temporaryExpectedSha = process.env.TOCKTEAM_PROCESS_INTEGRATION_TEMPORARY_SHA || 'efecce3c716efab475d04e988cd4b08c77c0a4b20ae0c06a253906440fb8d2b1'
const helperSourceBytes = readFileSync(helperSourcePath)
const bridgeSourceBytes = readFileSync(bridgeSourcePath)
assert.equal(createHash('sha256').update(helperSourceBytes).digest('hex'), helperExpectedSha, 'Cleanup helper must match its caller-pinned SHA')
assert.equal(createHash('sha256').update(bridgeSourceBytes).digest('hex'), bridgeExpectedSha, 'Cleanup bridge must match its caller-pinned SHA')
const helperSource = helperSourceBytes.toString('utf8')
const bridgeSource = stripTypeScriptTypes(bridgeSourceBytes.toString('utf8'), { mode: 'strip', sourceUrl: 'file:///fake/repo/src/user-raycast-process.ts' })
const temporarySourceBytes = readFileSync(temporarySourcePath)
assert.equal(createHash('sha256').update(temporarySourceBytes).digest('hex'), temporaryExpectedSha, 'Owned temp root guard must match its caller-pinned SHA')
const temporarySource = temporarySourceBytes.toString('utf8')
const helperFileName = helperSourcePath.split('/').at(-1)
const bridgeFileName = bridgeSourcePath.split('/').at(-1)
const temporaryFileName = temporarySourcePath.split('/').at(-1)

class FakeSignal {
  aborted = false
  listeners = new Set()
  addEventListener(name, callback) { if (name === 'abort') this.listeners.add(callback) }
  removeEventListener(name, callback) { if (name === 'abort') this.listeners.delete(callback) }
  abort() { if (this.aborted) return; this.aborted = true; for (const callback of [...this.listeners]) callback() }
}
class FakeAbortController { constructor() { this.signal = new FakeSignal() } abort() { this.signal.abort() } }
class FakeAbortSignal {
  static timeout() { return new FakeSignal() }
  static any(signals) {
    const combined = new FakeSignal()
    for (const signal of signals) {
      if (signal.aborted) combined.abort()
      else signal.addEventListener('abort', () => combined.abort(), { once: true })
    }
    return combined
  }
}

class FakeChild extends EventEmitter {
  constructor(onFinish = () => {}, signalCalls = []) {
    super()
    this.stdout = new EventEmitter()
    this.stderr = new EventEmitter()
    this.stdin = Object.assign(new EventEmitter(), { end() {} })
    this.pid = 71101
    this.exitCode = null
    this.signalCode = null
    this.onFinish = onFinish
    this.signalCalls = signalCalls
  }
  finish(code = 1, signal = null) {
    if (this.exitCode !== null || this.signalCode !== null) return
    this.exitCode = code
    this.signalCode = signal
    this.onFinish()
    this.emit('close', code, signal)
  }
  kill(signal) { this.signalCalls.push({ pid: this.pid, signal }); this.finish(null, signal); return true }
}

async function evaluate(name, imports, globals = {}) {
  const spawned = globals.__spawned
  const vmGlobals = { ...globals }
  delete vmGlobals.__spawned
  const spawn = spawned.spawn
  const runtimeProcess = globals.process || { platform: 'darwin', execPath: '/fake/node', env: {}, getuid: () => 501, kill() { throw Error('process.kill is forbidden in this fixture') } }
  const helperIdentifier = `file:///fake/repo/scripts/${helperFileName}`
  const bridgeIdentifier = `file:///fake/repo/src/${bridgeFileName}`
  const temporaryIdentifier = `file:///fake/repo/scripts/${temporaryFileName}`
  const context = createContext({
    Buffer,
    URL,
    process: runtimeProcess,
    AbortController: FakeAbortController,
    AbortSignal: FakeAbortSignal,
    setTimeout: () => ({ fakeTimer: true }),
    clearTimeout() {},
    ...vmGlobals,
  })
  const modules = new Map()
  for (const [specifier, exports] of Object.entries(imports)) {
    modules.set(specifier, new SyntheticModule(Object.keys(exports), function() {
      for (const [key, value] of Object.entries(exports)) this.setExport(key, value)
    }, { context, identifier: `fake:${specifier}` }))
  }
  const childProcessModule = new SyntheticModule(['spawn', 'execFile'], function() {
    this.setExport('spawn', spawn)
    this.setExport('execFile', spawned.execFile)
  }, { context, identifier: 'fake:node:child_process' })
  const helperModule = new SourceTextModule(helperSource, {
    context, identifier: helperIdentifier,
    initializeImportMeta(meta, currentModule) { meta.url = currentModule.identifier },
  })
  const bridgeModule = new SourceTextModule(bridgeSource, {
    context, identifier: bridgeIdentifier,
    initializeImportMeta(meta, currentModule) { meta.url = currentModule.identifier },
  })
  const temporaryModule = new SourceTextModule(temporarySource, {
    context, identifier: temporaryIdentifier,
    initializeImportMeta(meta, currentModule) { meta.url = currentModule.identifier },
  })
  const loadFirstParty = async (specifier, referencingModule) => {
    if (specifier.startsWith('node:')) {
      if (specifier === 'node:child_process') return childProcessModule
      const mock = modules.get(specifier)
      if (mock) return mock
      throw Error(`Blocked builtin import: ${specifier}`)
    }
    if (specifier.endsWith('trusted-raycast-process.mjs')) return helperModule
    if (specifier.endsWith('user-raycast-process.ts')) return bridgeModule
    if (specifier.endsWith('user-raycast-owned-temporary.mjs')) return temporaryModule
    const mock = modules.get(specifier)
    if (mock) return mock
    throw Error(`Blocked file import: ${specifier} from ${referencingModule.identifier}`)
  }
  await helperModule.link(loadFirstParty)
  await bridgeModule.link(loadFirstParty)
  await temporaryModule.link(loadFirstParty)
  const filename = name === 'git' ? 'git-source.ts' : name === 'applicationHelper' ? 'application-helper.ts' : `${name}.mjs`
  const identifier = `file:///fake/src/${filename}`
  const module = new SourceTextModule(name === 'git' || name === 'applicationHelper' ? stripTypeScriptTypes(source[name], { mode: 'strip', sourceUrl: identifier }) : source[name], {
    context, identifier,
    initializeImportMeta(meta, currentModule) { meta.url = currentModule.identifier },
  })
  await module.link(loadFirstParty)
  await module.evaluate()
  return module.namespace
}

function fakeFs(timeline = []) {
  const roots = [], removed = [], mkdirs = [], identities = new Map(), canonicals = new Map()
  let next = 1
  return {
    roots, removed, mkdirs, identities, canonicals,
    existsSync: () => true,
    statSync: () => ({ isFile: () => true }),
    accessSync() {}, constants: { X_OK: 1 },
    mkdirSync: (...args) => mkdirs.push(args),
    mkdtempSync: prefix => {
      const root = `${prefix}FAKE${next++}`
      roots.push(root); identities.set(root, { dev: 1n, ino: BigInt(next), uid: 501n, mode: 0o40700n, birthtimeNs: BigInt(next), canonical: root })
      timeline.push(`mktemp:${root}`); return root
    },
    lstatSync: root => {
      const identity = identities.get(root)
      if (!identity) { const error = Error('Missing fake path'); error.code = 'ENOENT'; throw error }
      return { dev: identity.dev, ino: identity.ino, uid: identity.uid, mode: identity.mode, birthtimeNs: identity.birthtimeNs, isDirectory: () => true, isSymbolicLink: () => false }
    },
    realpathSync: root => canonicals.get(root) ?? identities.get(root)?.canonical ?? root,
    rmSync: (...args) => { removed.push(args); timeline.push(`rm:${args[0]}`); identities.delete(args[0]) },
    replaceIno: root => { const identity = identities.get(root); if (identity) identity.ino++ },
    replaceCanonical: (root, target = '/fake/replaced-target') => canonicals.set(root, target),
    chmodSync() {}, renameSync() {}, copyFileSync() {},
  }
}

function fakeSpawn({ code = 1, finish = true, timeline = [] } = {}) {
  const calls = [], children = [], signalCalls = [], rows = [], psCalls = []
  const spawn = (file, args, options) => {
    const child = new FakeChild(() => { const index = rows.findIndex(row => row.pid === child.pid); if (index >= 0) rows.splice(index, 1) }, signalCalls)
    calls.push({ file, args, options }); children.push(child); timeline.push(`spawn:${file}`)
    if (options?.detached) rows.push({ pid: child.pid, ppid: 41000, pgid: child.pid, uid: 501, birth: 'Fri Oct 31 18:00:00 2026', session: 'a1b2c3' })
    if (finish) queueMicrotask(() => child.finish(code))
    return child
  }
  const execFile = (file, args, options, callback) => {
    const done = typeof options === 'function' ? options : callback
    psCalls.push({ file, args, options }); timeline.push('ps:census')
    const query = new FakeChild(() => {}, signalCalls)
    if (spawnedState.psFailure) { queueMicrotask(() => { done(Error('Injected process census refusal'), '', ''); query.finish(1) }); return query }
    const text = rows.map(row => `${row.pid} ${row.ppid} ${row.pgid} ${row.uid} ${row.birth} ${row.session}`).join('\n')
    queueMicrotask(() => { done(null, text, ''); query.finish(0) })
    return query
  }
  const spawnedState = { psFailure: false }
  return { spawn, execFile, calls, children, signalCalls, rows, psCalls, state: spawnedState }
}

const fakePath = {
  dirname: value => value.slice(0, value.lastIndexOf('/')) || '/',
  isAbsolute: value => typeof value === 'string' && value.startsWith('/'),
  join: (...parts) => parts.join('/').replace(/\/+/g, '/'),
}
const fakeUrl = { fileURLToPath: () => '/fake/first-party-source.mm' }
const fakeToolchain = { userRaycastMacToolchain: () => ['/fake/clang', '/fake/sdk'] }
function fixture({ psFailure = false } = {}) {
  const timeline = [], fs = fakeFs(timeline), spawned = fakeSpawn({ timeline }), processSignals = []
  spawned.state.psFailure = psFailure
  const process = {
    platform: 'darwin', execPath: '/fake/node', env: {}, getuid: () => 501,
    kill(pid, signal) {
      processSignals.push({ pid, signal })
      if (!Number.isSafeInteger(pid) || pid <= 0) throw Error('Only positive fake descendant PIDs may be signaled')
      if (signal === 0) {
        if (spawned.rows.some(row => row.pid === pid)) return true
        const error = Error('No fake process exists'); error.code = 'ESRCH'; throw error
      }
      const index = spawned.rows.findIndex(row => row.pid === pid)
      if (index >= 0) spawned.rows.splice(index, 1)
      return true
    },
  }
  return { timeline, fs, spawned, process, processSignals }
}
function fsImports(fs) { return { 'node:fs': fs } }
function gitImports(fs) {
  return {
    ...fsImports(fs), 'node:crypto': { createHash: () => ({ update() { return this }, digest: () => '0'.repeat(40) }) },
    'node:os': { tmpdir: () => '/fake/tmp' }, 'node:path': fakePath,
    './user-raycast-file-modes.ts': { UserRaycastFiles: class {} },
    './user-raycast-source-limits.ts': { USER_RAYCAST_SOURCE_LIMITS: { bytes: 10, files: 10 } },
  }
}
function applicationsImports(fs) { return { ...fsImports(fs), 'node:path': fakePath, 'node:url': fakeUrl } }
function clipboardImports(fs) {
  return { ...fsImports(fs), 'node:path': fakePath, 'node:url': fakeUrl, './user-raycast-applications-build.mjs': fakeToolchain }
}

test('Git source retains its private temp root on stop failure, retries before new work, then cleans before allocating again', async () => {
  const f = fixture({ psFailure: true })
  const namespace = await evaluate('git', gitImports(f.fs), { process: f.process, __spawned: f.spawned })
  await assert.rejects(namespace.fetchUserRaycastGitSource('demo', { gitPath: '/fake/git' }))
  const firstRoot = f.fs.roots[0]
  assert.equal(f.fs.roots.length, 1)
  assert.equal(f.fs.removed.length, 0, 'the owned temp root must remain when process retirement is uncertain')
  assert.equal(f.spawned.calls.length, 1)
  await assert.rejects(namespace.fetchUserRaycastGitSource('demo', { gitPath: '/fake/git' }))
  assert.equal(f.fs.roots.length, 1, 'pending cleanup must be retried before any fresh root')
  assert.equal(f.spawned.calls.length, 1, 'pending cleanup must be retried before any fresh child')
  f.spawned.state.psFailure = false
  await assert.rejects(namespace.fetchUserRaycastGitSource('demo', { gitPath: '/fake/git' }), /Public Git source failed/)
  const retryRemove = f.timeline.indexOf(`rm:${firstRoot}`)
  const nextRoot = f.timeline.findIndex(event => event.startsWith('mktemp:') && event !== `mktemp:${firstRoot}`)
  assert.ok(retryRemove >= 0 && nextRoot > retryRemove, 'the retained root must be removed before a new root is allocated')
  assert.equal(f.fs.roots.length, 2)
  assert.equal(f.fs.removed.length, 2, 'both the retried root and completed failed-fetch root are retired')
  assert.equal(f.spawned.calls.length, 2)
  assert.deepEqual(f.processSignals, [], 'the fake process helper must not signal numeric PIDs for a naturally closed Git child')
})

for (const [label, moduleName, buildName, imports] of [
  ['Applications', 'applicationsBuild', 'buildUserRaycastApplications', applicationsImports],
  ['Clipboard', 'clipboardBuild', 'buildUserRaycastMacClipboard', clipboardImports],
]) {
  test(`${label} builder retains compiler temp after stop failure and retries cleanup before new work`, async () => {
    const f = fixture({ psFailure: true })
    const namespace = await evaluate(moduleName, imports(f.fs), { process: f.process, __spawned: f.spawned })
    const build = namespace[buildName]
    await assert.rejects(build('/fake/output'))
    const firstRoot = f.fs.roots[0]
    assert.equal(f.fs.roots.length, 1)
    assert.equal(f.fs.removed.length, 0, 'compiler temp must remain when process retirement is uncertain')
    assert.equal(f.spawned.calls.length, 1)
    await assert.rejects(build('/fake/output'))
    assert.equal(f.fs.roots.length, 1, 'retry must finish before creating a new compiler temp')
    assert.equal(f.spawned.calls.length, 1, 'retry must finish before launching another compiler')
    f.spawned.state.psFailure = false
    await assert.rejects(build('/fake/output'), /compiler failed/)
    const retryRemove = f.timeline.indexOf(`rm:${firstRoot}`)
    const nextRoot = f.timeline.findIndex(event => event.startsWith('mktemp:') && event !== `mktemp:${firstRoot}`)
    assert.ok(retryRemove >= 0 && nextRoot > retryRemove, 'the retained compiler temp must be removed before a new one is allocated')
    assert.equal(f.fs.roots.length, 2)
    assert.equal(f.fs.removed.length, 2)
    assert.equal(f.spawned.calls.length, 2)
    assert.deepEqual(f.processSignals, [], 'the fake process helper must not signal numeric PIDs for a naturally closed compiler')
  })
}

for (const mutation of ['ino', 'canonical']) {
  test(`a replaced ${mutation} temp root after failed retirement is preserved and fences later builds`, async () => {
    const f = fixture({ psFailure: true })
    const namespace = await evaluate('applicationsBuild', applicationsImports(f.fs), { process: f.process, __spawned: f.spawned })
    await assert.rejects(namespace.buildUserRaycastApplications('/fake/output'))
    const firstRoot = f.fs.roots[0]
    if (mutation === 'ino') f.fs.replaceIno(firstRoot)
    else f.fs.replaceCanonical(firstRoot)
    f.spawned.state.psFailure = false
    await assert.rejects(namespace.buildUserRaycastApplications('/fake/output'))
    assert.equal(f.fs.roots.length, 1, 'a replaced root must keep the cleanup gate closed')
    assert.equal(f.spawned.calls.length, 1, 'a replaced root must prevent a new compiler launch')
    assert.equal(f.fs.removed.length, 0, 'a replacement directory must not be removed as owned cleanup')
  })
}

test('application helper cancellation triggers owner retirement without passing a signal to spawn', async () => {
  const f = fixture()
  const spawned = fakeSpawn({ code: 0, finish: false, timeline: f.timeline })
  const namespace = await evaluate('applicationHelper', {
    'node:fs': f.fs,
    'node:path': { isAbsolute: fakePath.isAbsolute },
  }, { process: f.process, __spawned: spawned })
  const owner = new FakeAbortController()
  const helper = namespace.createUserRaycastApplicationHelper('/fake/helper')
  const query = helper.query({ kind: 'application' }, owner.signal)
  await Promise.resolve()
  assert.equal(spawned.calls.length, 1)
  owner.abort()
  await assert.rejects(query, /no longer current/)
  await helper.close()
  assert.equal(spawned.calls[0].options.signal, undefined, 'cancellation authority must stay with the owner')
  assert.deepEqual(spawned.signalCalls.map(x => x.signal), ['SIGTERM'], 'the owner must retire the live helper through its child handle')
  assert.deepEqual(f.processSignals, [], 'no numeric process identifier is needed to cancel the root helper')
})
