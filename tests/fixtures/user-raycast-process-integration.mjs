import assert from 'node:assert/strict'
import { stripTypeScriptTypes } from 'node:module'
import { readFileSync } from 'node:fs'
import { SourceTextModule, SyntheticModule, createContext } from 'node:vm'
import { EventEmitter } from 'node:events'
import test from 'node:test'

const repo = new URL('../../', import.meta.url)
const sourceConfig = {
  git: 'src/user-raycast-git-source.ts',
  applicationHelper: 'src/user-raycast-application-helper.ts',
  applicationsBuild: 'scripts/user-raycast-applications-build.mjs',
  clipboardBuild: 'scripts/user-raycast-clipboard-build.mjs',
}
const source = Object.fromEntries(Object.entries(sourceConfig).map(([key, path]) => [key, readFileSync(new URL(path, repo), 'utf8')]))
const helperSource = readFileSync(new URL('scripts/trusted-raycast-process.mjs', repo), 'utf8')
const bridgeSource = stripTypeScriptTypes(readFileSync(new URL('src/user-raycast-process.ts', repo), 'utf8'), { mode: 'strip', sourceUrl: 'file:///fake/repo/src/user-raycast-process.ts' })
const selectionSource = stripTypeScriptTypes(readFileSync(new URL('src/user-raycast-selection-helper.ts', repo), 'utf8'), { mode: 'strip', sourceUrl: 'file:///fake/repo/src/user-raycast-selection-helper.ts' })
const temporarySource = readFileSync(new URL('scripts/user-raycast-owned-temporary.mjs', repo), 'utf8')
const helperFileName = 'trusted-raycast-process.mjs', bridgeFileName = 'user-raycast-process.ts', temporaryFileName = 'user-raycast-owned-temporary.mjs'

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
  const childProcessModule = new SyntheticModule(['spawn', 'execFile', 'execFileSync'], function() {
    this.setExport('spawn', spawn)
    this.setExport('execFile', spawned.execFile)
    this.setExport('execFileSync', spawned.execFileSync)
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
  // Exercise the same compiler lifecycle as the real Clipboard build. All
  // filesystem, child-process and timer operations still use this VM's fakes.
  if (name === 'clipboardBuild') {
    modules.set('./user-raycast-applications-build.mjs', new SourceTextModule(source.applicationsBuild, {
      context, identifier: 'file:///fake/repo/scripts/user-raycast-applications-build.mjs',
      initializeImportMeta(meta, currentModule) { meta.url = currentModule.identifier },
    }))
  }
  const selectionModule = new SourceTextModule(selectionSource, {
    context, identifier: 'file:///fake/repo/src/user-raycast-selection-helper.ts',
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
    if (specifier.endsWith('user-raycast-selection-helper.ts')) return selectionModule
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
  const syncCalls = []
  const execFileSync = (file, args) => { syncCalls.push({ file, args }) }
  const spawnedState = { psFailure: false }
  return { spawn, execFile, execFileSync, syncCalls, calls, children, signalCalls, rows, psCalls, state: spawnedState }
}

const fakePath = {
  dirname: value => value.slice(0, value.lastIndexOf('/')) || '/',
  isAbsolute: value => typeof value === 'string' && value.startsWith('/'),
  join: (...parts) => parts.join('/').replace(/\/+/g, '/'),
}
const fakeUrl = { fileURLToPath: () => '/fake/first-party-source.mm' }
function fixture({ psFailure = false, code = 1 } = {}) {
  const timeline = [], fs = fakeFs(timeline), spawned = fakeSpawn({ timeline, code }), processSignals = []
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
  ['Clipboard', 'clipboardBuild', 'buildUserRaycastMacClipboard', applicationsImports],
]) {
  test(`${label} builder discards the candidate without publishing when signing fails`, async () => {
    const f = fixture({ code: 0 })
    const published = []
    f.fs.renameSync = f.fs.copyFileSync = (_, target) => published.push(target)
    f.spawned.execFileSync = (file, args) => {
      assert.equal(file, '/usr/bin/codesign')
      assert.equal(f.spawned.rows.length, 0)
      const candidate = f.spawned.calls[0].args.at(-1)
      assert.ok(candidate.startsWith(f.fs.roots[0] + '/'))
      assert.deepEqual([...args], ['--force', '--sign', '-', '--timestamp=none', candidate])
      throw Error('Injected signing failure')
    }
    const namespace = await evaluate(moduleName, imports(f.fs), { process: f.process, __spawned: f.spawned })
    await assert.rejects(namespace[buildName]('/fake/output'), /Injected signing failure/)
    assert.deepEqual(published, [])
    assert.deepEqual(f.fs.removed.map(([root]) => root), f.fs.roots)
  })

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
    assert.deepEqual(f.spawned.syncCalls, [], 'failed compilations must never reach code signing')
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
