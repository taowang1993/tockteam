import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { stripTypeScriptTypes } from 'node:module'
import { readFileSync } from 'node:fs'
import { SourceTextModule, SyntheticModule, createContext } from 'node:vm'
import { EventEmitter } from 'node:events'
import test from 'node:test'

const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const pins = {
  git: ['product-git-source-original.ts', '3c522f559308bccc7cabdd6e5c21389012f83a612282c547a8f46a9c16090e63'],
  applicationHelper: ['product-application-helper-original.ts', '4433bb7e44c38efa265324110bf37a644f0f4136152608b30e2e10ed272ec961'],
  applicationsBuild: ['product-applications-build-original.mjs', '67f9c8f8700ab878444672401584b393e97facbc9510dea2737c0009893e5a20'],
  clipboardBuild: ['product-clipboard-build-original.mjs', '5b7da06180883c50eb8cfb47ff69d6c0e48bd40e9afd383f087410640039f398'],
}
const source = Object.fromEntries(Object.entries(pins).map(([key, [file, expected]]) => {
  const bytes = readFileSync(`${work}/${file}`)
  assert.equal(createHash('sha256').update(bytes).digest('hex'), expected, `${file} must match its pinned original SHA`)
  return [key, bytes.toString('utf8')]
}))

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
  constructor() {
    super()
    this.stdout = new EventEmitter()
    this.stderr = new EventEmitter()
    this.stdin = Object.assign(new EventEmitter(), { end() {} })
    this.pid = 71101
    this.exitCode = null
    this.signalCode = null
  }
  finish(code = 1, signal = null) {
    if (this.exitCode !== null || this.signalCode !== null) return
    this.exitCode = code
    this.signalCode = signal
    this.emit('close', code, signal)
  }
}

async function evaluate(name, imports, globals = {}) {
  const context = createContext({
    Buffer,
    URL,
    process: { platform: 'darwin', execPath: '/fake/node', env: {} },
    AbortController: FakeAbortController,
    AbortSignal: FakeAbortSignal,
    setTimeout: () => ({ fakeTimer: true }),
    clearTimeout() {},
    ...globals,
  })
  const modules = new Map()
  for (const [specifier, exports] of Object.entries(imports)) {
    modules.set(specifier, new SyntheticModule(Object.keys(exports), function() {
      for (const [key, value] of Object.entries(exports)) this.setExport(key, value)
    }, { context, identifier: `fake:${specifier}` }))
  }
  const filename = name === 'git' ? 'git-source.ts' : name === 'applicationHelper' ? 'application-helper.ts' : `${name}.mjs`
  const identifier = `file:///fake/src/${filename}`
  const module = new SourceTextModule(name === 'git' || name === 'applicationHelper' ? stripTypeScriptTypes(source[name], { mode: 'strip', sourceUrl: identifier }) : source[name], {
    context, identifier,
    initializeImportMeta(meta, currentModule) { meta.url = currentModule.identifier },
  })
  await module.link(specifier => {
    const found = modules.get(specifier)
    if (!found) throw Error(`Blocked static import: ${specifier}`)
    return found
  })
  await module.evaluate()
  return module.namespace
}

function fakeFs() {
  const roots = [], removed = [], mkdirs = []
  let next = 1
  return {
    roots, removed, mkdirs,
    existsSync: () => true,
    statSync: () => ({ isFile: () => true }),
    accessSync() {}, constants: { X_OK: 1 },
    mkdirSync: (...args) => mkdirs.push(args),
    mkdtempSync: prefix => { const root = `${prefix}FAKE${next++}`; roots.push(root); return root },
    rmSync: (...args) => removed.push(args),
    chmodSync() {}, renameSync() {}, copyFileSync() {},
  }
}

function fakeSpawn({ code = 1, finish = true } = {}) {
  const calls = [], children = []
  const spawn = (file, args, options) => {
    const child = new FakeChild()
    calls.push({ file, args, options }); children.push(child)
    if (finish) queueMicrotask(() => child.finish(code))
    return child
  }
  return { spawn, calls, children }
}

const fakePath = {
  dirname: value => value.slice(0, value.lastIndexOf('/')) || '/',
  isAbsolute: value => typeof value === 'string' && value.startsWith('/'),
  join: (...parts) => parts.join('/').replace(/\/+/g, '/'),
}
const fakeUrl = { fileURLToPath: () => '/fake/first-party-source.mm' }
const fakeToolchain = { userRaycastMacToolchain: () => ['/fake/clang', '/fake/sdk'] }
const stopRejects = async () => { throw Error('Injected cleanup refusal') }

test('Git source retains its private temp root when process retirement rejects', async () => {
  const fs = fakeFs(), spawned = fakeSpawn()
  const namespace = await evaluate('git', {
    'node:child_process': { spawn: spawned.spawn },
    'node:crypto': { createHash: () => ({ update() { return this }, digest: () => '0'.repeat(40) }) },
    'node:fs': fs,
    'node:os': { tmpdir: () => '/fake/tmp' },
    'node:path': fakePath,
    './user-raycast-file-modes.ts': { UserRaycastFiles: class {} },
    './user-raycast-source-limits.ts': { USER_RAYCAST_SOURCE_LIMITS: { bytes: 10, files: 10 } },
    '../scripts/trusted-raycast-process.mjs': { stopOwnedChild: stopRejects },
  }, { process: { platform: 'darwin', execPath: '/fake/node', env: {}, kill() { throw Error('process.kill is forbidden in this fixture') } } })
  await assert.rejects(namespace.fetchUserRaycastGitSource('demo', { gitPath: '/fake/git' }), /Injected cleanup refusal/)
  assert.equal(fs.roots.length, 1)
  assert.deepEqual(fs.removed, [], 'the temp root must remain available for safe cleanup retry')
  assert.equal(spawned.calls.length, 1)
})

test('Git source retries retained cleanup before creating another temp root or child', async () => {
  const fs = fakeFs(), spawned = fakeSpawn()
  let stopAttempts = 0
  const namespace = await evaluate('git', {
    'node:child_process': { spawn: spawned.spawn },
    'node:crypto': { createHash: () => ({ update() { return this }, digest: () => '0'.repeat(40) }) },
    'node:fs': fs,
    'node:os': { tmpdir: () => '/fake/tmp' },
    'node:path': fakePath,
    './user-raycast-file-modes.ts': { UserRaycastFiles: class {} },
    './user-raycast-source-limits.ts': { USER_RAYCAST_SOURCE_LIMITS: { bytes: 10, files: 10 } },
    '../scripts/trusted-raycast-process.mjs': { stopOwnedChild: async () => { stopAttempts++; throw Error('Injected persistent cleanup refusal') } },
  }, { process: { platform: 'darwin', execPath: '/fake/node', env: {}, kill() { throw Error('process.kill is forbidden in this fixture') } } })
  await assert.rejects(namespace.fetchUserRaycastGitSource('demo', { gitPath: '/fake/git' }))
  await assert.rejects(namespace.fetchUserRaycastGitSource('demo', { gitPath: '/fake/git' }))
  assert.equal(stopAttempts, 2, 'the next call must retry retirement of the retained child')
  assert.equal(fs.roots.length, 1, 'a fresh temp root must not be created while cleanup is still pending')
  assert.equal(spawned.calls.length, 1, 'a fresh Git child must not be launched while cleanup is still pending')
})

test('macOS Applications build retains its private temp root when process retirement rejects', async () => {
  const fs = fakeFs(), spawned = fakeSpawn()
  const namespace = await evaluate('applicationsBuild', {
    'node:child_process': { spawn: spawned.spawn },
    'node:fs': fs,
    'node:path': fakePath,
    'node:url': fakeUrl,
    './trusted-raycast-process.mjs': { stopOwnedChild: stopRejects },
  }, { process: { platform: 'darwin', execPath: '/fake/node', env: {}, kill() { throw Error('process.kill is forbidden in this fixture') } } })
  await assert.rejects(namespace.buildUserRaycastApplications('/fake/output'), /Injected cleanup refusal/)
  assert.equal(fs.roots.length, 1)
  assert.deepEqual(fs.removed, [], 'the compiler temp root must remain available for safe cleanup retry')
  assert.equal(spawned.calls.length, 1)
})

test('macOS Clipboard build retains its private temp root when process retirement rejects', async () => {
  const fs = fakeFs(), spawned = fakeSpawn()
  const namespace = await evaluate('clipboardBuild', {
    'node:child_process': { spawn: spawned.spawn },
    'node:fs': fs,
    'node:path': fakePath,
    'node:url': fakeUrl,
    './user-raycast-applications-build.mjs': fakeToolchain,
    './trusted-raycast-process.mjs': { stopOwnedChild: stopRejects },
  }, { process: { platform: 'darwin', execPath: '/fake/node', env: {}, kill() { throw Error('process.kill is forbidden in this fixture') } } })
  await assert.rejects(namespace.buildUserRaycastMacClipboard('/fake/output'), /Injected cleanup refusal/)
  assert.equal(fs.roots.length, 1)
  assert.deepEqual(fs.removed, [], 'the compiler temp root must remain available for safe cleanup retry')
  assert.equal(spawned.calls.length, 1)
})

test('application helper cancellation is retired by its owner rather than passed to spawn', async () => {
  const spawned = fakeSpawn({ code: 0, finish: false }), stopped = []
  const namespace = await evaluate('applicationHelper', {
    'node:child_process': { spawn: spawned.spawn },
    'node:path': { isAbsolute: fakePath.isAbsolute },
    '../scripts/trusted-raycast-process.mjs': { stopOwnedChild: async child => { stopped.push(child) } },
  })
  const owner = new FakeAbortController()
  const helper = namespace.createUserRaycastApplicationHelper('/fake/helper')
  const query = helper.query({ kind: 'application' }, owner.signal)
  await Promise.resolve()
  assert.equal(spawned.calls.length, 1)
  owner.abort()
  spawned.children[0].finish(0)
  await assert.rejects(query, /no longer current/)
  await helper.close()
  assert.equal(spawned.calls[0].options.signal, undefined, 'Node spawn must not receive cancellation authority')
  assert.deepEqual(stopped, spawned.children, 'owner retirement must stop the actual child after cancellation')
})
