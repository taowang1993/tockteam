import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync, fsyncSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
assert.equal(process.argv.length, 2)
assert.equal(process.argv[1], join(work, 'launcher-table-child-build-driver-05.mjs'))
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.deepEqual(process.execArgv, [])
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const full = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const helperName = 'saved-menu-snapshot-custody-prepare.mjs'
const helperPath = join(work, helperName)
const helperSha = 'ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b'
const folderIdentity = () => {
  assert.equal(realpathSync(work), work)
  const stat = lstatSync(work, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (Number(stat.mode) & 0o022) === 0)
  return Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(stat[key])]))
}
const bootstrapFolder = folderIdentity()
function bootstrapHelper() {
  assert.deepEqual(folderIdentity(), bootstrapFolder)
  assert.equal(realpathSync(helperPath), helperPath)
  const before = lstatSync(helperPath, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === BigInt(process.getuid()) && (Number(before.mode) & 0o022) === 0)
  assert.equal(before.size, 12476n)
  const identity = full(before), fd = openSync(helperPath, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  const errors = []
  try {
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    const buffer = Buffer.alloc(12477)
    let total = 0
    while (total < buffer.length) {
      const count = readSync(fd, buffer, total, buffer.length - total, null)
      if (count === 0) break
      total += count
    }
    assert.equal(total, 12476); assert.equal(hash(buffer.subarray(0, total)), helperSha)
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    assert.deepEqual(full(lstatSync(helperPath, { bigint: true })), identity)
    assert.deepEqual(folderIdentity(), bootstrapFolder)
  } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Helper preflight and close failed', { cause: errors[0] })
  return identity
}
const helperIdentity = bootstrapHelper()
const { checkedFile, directoryPin } = await import(pathToFileURL(helperPath).href)
assert.deepEqual(bootstrapHelper(), helperIdentity)


import childProcess from 'node:child_process'
import { mkdirSync, opendirSync, rmdirSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { performance } from 'node:perf_hooks'

// This caller compiles static source. It never imports any generated child.
const configPin = {"name":"launcher-table-child-build-config-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-config-02.json","bytes":15233,"sha256":"50550cffc6b95f594600a593cb295198685c6c5fe45f8d5721d571fc0215b910","identity":{"dev":"16777234","ino":"521756992","uid":"501","mode":"33152","size":"15233","mtimeNs":"1793575254685899835","ctimeNs":"1793575254685899835"}}
const nativeExec = childProcess.execFileSync
const nativeSpawn = childProcess.spawn
const nativeSpawnSync = childProcess.spawnSync
const configFile = checkedFile(configPin.path, 65536)
assert.equal(configFile.sha256, configPin.sha256)
assert.deepEqual(configFile.identity, configPin.identity)
const config = JSON.parse(configFile.content.toString('utf8'))
assert.equal(config.head, '3f86e399a1162ba5dc47edd4674ef63a8b1db9cb')
assert.equal(config.limits.attempts, 1)
assert.equal(config.limits.builds, 3)
assert.equal(config.root, join(work, 'launcher-table-child-build-02.noindex'))
const envExpected = {
 HOME: '/Users/taowang', PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C',
 NODE_DISABLE_COMPILE_CACHE: '1', ESBUILD_WORKER_THREADS: '0',
 ESBUILD_MAX_BUFFER: '65536', TMPDIR: join(config.root, 'tmp'),
 __CF_USER_TEXT_ENCODING: '0x1F5:0x0:0x52',
}
assert.deepEqual(envExpected, config.environment)
const actualEnvironmentKeys = Object.keys(process.env).sort(), expectedEnvironmentKeys = Object.keys(envExpected).sort()
assert.ok(actualEnvironmentKeys.length === expectedEnvironmentKeys.length &&
 actualEnvironmentKeys.every((key, index) => key === expectedEnvironmentKeys[index]), 'Unexpected environment key set')
for (const key of expectedEnvironmentKeys) assert.ok(process.env[key] === envExpected[key], 'Environment value changed: ' + key)
assert.equal(process.cwd(), repo)
const privateTmp = envExpected.TMPDIR, outputs = join(config.root, 'packages')
const deadlineAt = performance.now() + config.limits.deadlineMs
let rootPin = null, tmpPin = null, outputPin = null, closedTimer = null
let buildTrustedRaycast, esbuildStop, pendingBuild = null, activeArchive = null
let actor = null, stopped = false, aborted = null
let rejectAbort
const abortPromise = new Promise((_, reject) => { rejectAbort = reject })
abortPromise.catch(() => {})
const failures = [], checks = [], bundles = [], tarCalls = []
const lifecycle = { compilerSpawnCalls: 0, nativeAddonAttempts: 0, compilerClosed: false, compilerStreamsClosed: false,
 groupEmptyBeforeRetirement: false, compilerRetired: false, pendingBuildSettled: true,
 temporaryDirectoryRemoved: false, wrappersRestored: false, signalListenersRemoved: false }
let describeFailure
const failureModule = checkedFile(config.failureHelper.path, 65536)
assert.equal(failureModule.sha256, config.failureHelper.sha256)
assert.deepEqual(failureModule.identity, config.failureHelper.identity)
;({ describeFullSetupFailure: describeFailure } = await import(pathToFileURL(config.failureHelper.path).href))
assert.equal(typeof describeFailure, 'function')

function recordFailure(stage, error) {
 if (failures.length < 8) failures.push({ stage, diagnostic: describeFailure(error) })
}
function absent(path) { assert.throws(() => lstatSync(path), { code: 'ENOENT' }) }
function ownedRoot() {
 assert.ok(rootPin)
 assert.deepEqual(directoryPin(config.root, true), rootPin)
 assert.deepEqual(folderIdentity(), bootstrapFolder)
}
function forwardGuard() {
 ownedRoot()
 if (aborted) throw aborted
 assert.ok(performance.now() < deadlineAt, 'Static build deadline exceeded')
}
function metadata(pin) {
 const f = checkedFile(pin.path, 65536)
 assert.equal(f.bytes, pin.bytes); assert.equal(f.sha256, pin.sha256)
 assert.deepEqual(f.identity, pin.identity)
 return JSON.parse(f.content.toString('utf8'))
}
function boundedNames(path, maximum) {
 const directory = opendirSync(path, { bufferSize: 1 }), names = [], errors = []
 try {
  for (;;) {
   const entry = directory.readSync()
   if (entry === null) break
   assert.ok(names.length < maximum, 'Directory entry limit exceeded')
   assert.ok(!entry.isSymbolicLink(), 'Unexpected directory symlink')
   names.push(entry.name)
  }
 } catch (error) { errors.push(error) }
 try { directory.closeSync() } catch (error) { errors.push(error) }
 if (errors.length === 1) throw errors[0]
 if (errors.length > 1) throw new AggregateError(errors, 'Directory read and close failed', { cause: errors[0] })
 return names.sort()
}
function verifyPin(pin, maximum = pin.bytes) {
 const f = checkedFile(pin.path, maximum, false)
 assert.equal(f.bytes, pin.bytes); assert.equal(f.sha256, pin.sha256)
 assert.deepEqual(f.identity, pin.identity)
 return f
}
const registry = metadata(config.registry)
assert.deepEqual(directoryPin(config.registryRoot.path, true), config.registryRoot)
assert.deepEqual(registry.root, config.registryRoot)
assert.equal(registry.head, config.head)
assert.equal(registry.source.count, 793)
assert.ok(registry.source.parts.length <= 64)
const sources = []
for (const part of registry.source.parts) {
 const rows = metadata(part)
 assert.equal(rows.head, config.head); assert.equal(rows.firstIndex, sources.length)
 assert.ok(rows.rows.length > 0 && rows.rows.length <= 32)
 sources.push(...rows.rows)
}
assert.equal(sources.length, registry.source.count)
assert.equal(new Set(sources.map(row => row.path)).size, sources.length)
assert.equal(sources.reduce((sum, row) => sum + row.bytes, 0), registry.source.bytes)
for (const row of sources) {
 assert.equal(row.path, join(repo, row.relativePath))
 assert.ok(row.bytes <= 2 * 1024 * 1024 && !row.relativePath.split('/').includes('..'))
}
assert.deepEqual(registry.artifacts.map(row => row.id), config.baseline.map(row => row.id))
assert.equal(registry.esbuild.version, '0.25.12')
const compiler = registry.esbuild.toolchain.find(row => row.role === 'platform-binary')
const esbuildMain = registry.esbuild.toolchain.find(row => row.role === 'main-module')
assert.ok(compiler && esbuildMain)
const inputs = [...sources, ...registry.artifacts, registry.runtime, ...registry.esbuild.toolchain]
function git(args) {
 return nativeExec('/usr/bin/git', args, { cwd: repo, maxBuffer: 65536, timeout: 10000 })
}
function verifyInputs(phase) {
 assert.equal(git(['rev-parse', 'HEAD']).toString('utf8').trim(), config.head)
 assert.equal(git(['status', '--porcelain=v1', '--untracked-files=all']).length, 0)
 verifyPin(configPin, 65536); verifyPin(config.registry, 65536)
 assert.deepEqual(directoryPin(config.registryRoot.path, true), config.registryRoot)
 for (const part of registry.source.parts) verifyPin(part, 65536)
 for (const pin of inputs) verifyPin(pin)
 verifyPin(config.failureHelper, 65536)
 assert.equal(git(['status', '--porcelain=v1', '--untracked-files=all']).length, 0)
 checks.push({ phase, sourceFiles: sources.length, sourceBytes: registry.source.bytes,
  sourceAndArtifactAndRuntimeAndCompilerPinsMatched: true })
}
function verifyBaseline(phase) {
 verifyPin(config.baselineSummary, 65536)
 for (const bundle of config.baseline) {
  assert.deepEqual(directoryPin(bundle.path), bundle.pin)
  assert.deepEqual(boundedNames(bundle.path, 5), bundle.files.map(row => row.name).sort())
  for (const pin of bundle.files) verifyPin(pin)
 }
 checks.push({ phase, unchangedBaselinePackages: 3, unchangedBaselineFiles: 15 })
}
function save(name, value, plain = false) {
 ownedRoot()
 assert.match(name, /^[a-z0-9][a-z0-9.-]*$/u)
 const bytes = Buffer.from(plain ? value : JSON.stringify(value, null, 2) + '\n')
 assert.ok(bytes.length <= 65536)
 const path = join(config.root, name)
 absent(path)
 const fd = openSync(path, 'wx', 0o600), errors = []
 let identity
 try { writeFileSync(fd, bytes); fsyncSync(fd); identity = full(fstatSync(fd, { bigint: true })) }
 catch (error) { errors.push(error) }
 try { closeSync(fd) } catch (error) { errors.push(error) }
 if (errors.length === 1) throw errors[0]
 if (errors.length > 1) throw new AggregateError(errors, 'Result write and close failed', { cause: errors[0] })
 const readback = checkedFile(path, 65536)
 assert.ok(readback.content.equals(bytes)); assert.deepEqual(readback.identity, identity)
 ownedRoot()
 return { name, path, bytes: readback.bytes, sha256: readback.sha256, identity }
}
// Scan emitted code as data with a fixed-size buffer; no large retained code string.
const tableNames = ['SHIFTED_KEYS', 'BASE_KEYS', 'SPECIAL_KEYS', 'tintRows', 'LAUNCHER_EXTENSION_TINTS', 'tintIds']
const settingPairs = [
 ['LAUNCHER_COMMAND_SHORTCUT_SETTING', 'searchEngine.commandShortcuts'],
 ['LAUNCHER_EXTENSION_APPEARANCES_SETTING', 'searchEngine.extensionAppearances'],
 ['LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING', 'searchEngine.showInstalledCommands'],
]
function scanChild(pin) {
 verifyPin(pin)
 const fd = openSync(pin.path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
 const errors = [], foundTables = new Set(), foundSettings = new Set()
 const buffer = Buffer.alloc(32768), digest = createHash('sha256')
 let total = 0, carry = ''
 try {
  assert.deepEqual(full(fstatSync(fd, { bigint: true })), pin.identity)
  for (;;) {
   const count = readSync(fd, buffer, 0, Math.min(buffer.length, config.limits.childBytes + 1 - total), null)
   if (count === 0) break
   total += count
   assert.ok(total <= config.limits.childBytes, 'Emitted child byte limit exceeded')
   digest.update(buffer.subarray(0, count))
   const text = carry + buffer.subarray(0, count).toString('latin1')
   for (const name of tableNames) {
    if (new RegExp('(?:^|\\n)[ \\t]*var ' + name + '[0-9]* =').test(text)) foundTables.add(name)
   }
   for (const [name, setting] of settingPairs) {
    const declaration = 'var ' + name + ' = "' + setting + '";'
    if (text.includes(declaration)) foundSettings.add(name)
   }
   carry = text.slice(-192)
  }
  assert.equal(total, pin.bytes); assert.equal(digest.digest('hex'), pin.sha256)
  assert.deepEqual(full(fstatSync(fd, { bigint: true })), pin.identity)
  assert.deepEqual(full(lstatSync(pin.path, { bigint: true })), pin.identity)
 } catch (error) { errors.push(error) }
 try { closeSync(fd) } catch (error) { errors.push(error) }
 if (errors.length === 1) throw errors[0]
 if (errors.length > 1) throw new AggregateError(errors, 'Child scan and close failed', { cause: errors[0] })
 return { tables: [...foundTables].sort(), settingDeclarations: [...foundSettings].sort(), bytes: total }
}
function currentActor() {
 assert.ok(actor && !actor.retired, 'Compiler actor is retired')
 const result = nativeSpawnSync('/bin/ps', ['-p', String(actor.child.pid), '-o', 'pid=,ppid=,pgid=,uid=,lstart=,command='],
  { cwd: repo, encoding: 'utf8', timeout: 5000, maxBuffer: 65536 })
 assert.equal(result.error, undefined)
 assert.equal(result.status, 0, 'Compiler identity row unavailable')
 assert.equal(result.signal, null)
 const lines = result.stdout.trim().split('\n')
 assert.equal(lines.length, 1)
 const match = /^\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+([A-Za-z]{3}\s+[A-Za-z]{3}\s+\d+\s+\d\d:\d\d:\d\d\s+\d{4})\s+(.+)$/u.exec(lines[0])
 assert.ok(match, 'Compiler identity row malformed')
 return { pid: Number(match[1]), ppid: Number(match[2]), pgid: Number(match[3]), uid: Number(match[4]),
  birth: match[5].replace(/\s+/gu, ' '), command: match[6] }
}
function verifyActor() {
 const row = currentActor()
 assert.deepEqual(row, actor.identity)
 return row
}
function signalActor(signal) {
 if (!actor || actor.closed || actor.retired) return false
 verifyActor()
 const accepted = actor.child.kill(signal)
 actor.signals.push({ signal, accepted, freshIdentityMatched: true })
 return accepted
}
function requestAbort(error) {
 if (aborted) return
 aborted = error
 rejectAbort(error)
 try { if (actor?.identity) signalActor('SIGTERM') } catch (cleanupError) { recordFailure('abort-signal', cleanupError) }
}
function onSigint() { requestAbort(new Error('Static build interrupted by SIGINT')) }
function onSigterm() { requestAbort(new Error('Static build interrupted by SIGTERM')) }
function addonRefusal() {
 lifecycle.nativeAddonAttempts++
 throw new Error('Native addon loading is outside this static build profile')
}
const spawnDescriptor = Object.getOwnPropertyDescriptor(childProcess, 'spawn')
const execDescriptor = Object.getOwnPropertyDescriptor(childProcess, 'execFileSync')
const dlopenDescriptor = Object.getOwnPropertyDescriptor(process, 'dlopen')
let wrappersInstalled = false
function wrappedSpawn(command, args, options) {
 forwardGuard()
 assert.equal(lifecycle.compilerSpawnCalls, 0, 'Only one compiler service is allowed')
 assert.equal(realpathSync(command), compiler.path)
 assert.deepEqual(args, ['--service=0.25.12', '--ping'])
 assert.deepEqual(options, { windowsHide: true, stdio: ['pipe', 'pipe', 'inherit'], cwd: repo })
 verifyPin(compiler)
 lifecycle.compilerSpawnCalls++
 const child = nativeSpawn(command, args, { ...options, stdio: ['pipe', 'pipe', 'pipe'],
  detached: true, env: { ...envExpected } })
 let closeResolve
 const closed = new Promise(resolve => { closeResolve = resolve })
 actor = { child, closed: false, retired: false, identity: null, closedPromise: closed,
  signals: [], stdoutBytes: 0, stderrBytes: 0, stderrChunks: [], exit: null, close: null, errors: [],
  preRelease: true, streamsClosed: { stdin: false, stdout: false, stderr: false }, streamsSettled: null }
 const owned = actor
 child.once('error', error => {
  if (owned.errors.length < 2) owned.errors.push(describeFailure(error))
  requestAbort(new Error('Compiler service emitted an error'))
 })
 child.once('exit', (code, signal) => { owned.exit = { code, signal } })
 child.once('close', (code, signal) => {
  owned.closed = true; owned.close = { code, signal }; lifecycle.compilerClosed = true; closeResolve()
 })
 try {
 const streamClosures = ['stdin', 'stdout', 'stderr'].map(name => {
  const stream = child[name]
  assert.ok(stream && typeof stream.once === 'function' && typeof stream.on === 'function',
   'Expected compiler stdio pipe is missing')
  let resolveClose
  const closed = new Promise(resolve => { resolveClose = resolve })
  stream.once('close', () => { owned.streamsClosed[name] = true; resolveClose() })
  stream.on('error', error => {
   if (owned.errors.length < 2) owned.errors.push({ stream: name, diagnostic: describeFailure(error) })
   requestAbort(new Error('Compiler ' + name + ' stream emitted an error'))
  })
  return closed
 })
 owned.streamsSettled = Promise.all(streamClosures)
 child.stdout.on('data', bytes => {
  owned.stdoutBytes += bytes.length
  if (owned.stdoutBytes > config.limits.compilerProtocolBytes) requestAbort(new Error('Compiler protocol byte limit exceeded'))
 })
 child.stderr.on('data', bytes => {
  const remaining = Math.max(0, config.limits.compilerStderrBytes - owned.stderrBytes)
  if (remaining > 0) owned.stderrChunks.push(Buffer.from(bytes.subarray(0, remaining)))
  owned.stderrBytes += bytes.length
  if (owned.stderrBytes > config.limits.compilerStderrBytes) requestAbort(new Error('Compiler stderr byte limit exceeded'))
 })
  assert.ok(Number.isSafeInteger(child.pid) && child.pid > 0)
  actor.identity = currentActor()
  assert.equal(actor.identity.pid, child.pid); assert.equal(actor.identity.ppid, process.pid)
  assert.equal(actor.identity.pgid, child.pid); assert.equal(actor.identity.uid, process.getuid())
  assert.equal(actor.identity.command, command + ' ' + args.join(' '))
 } catch (error) {
  requestAbort(error)
  // The child has never been returned to esbuild or sent a protocol request.
  // If no initial identity was captured, stop only this just-created native handle.
  if (!owned.identity && owned.preRelease && !owned.closed) {
   try {
    const accepted = child.kill('SIGKILL')
    owned.signals.push({ signal: 'SIGKILL', accepted, freshIdentityMatched: false,
     mechanism: 'just-created-held-handle-before-release', identityCaptureFailed: true })
   } catch (stopError) { recordFailure('unreleased-compiler-stop', stopError) }
  }
  for (const name of ['stdin', 'stdout', 'stderr']) {
   try { child[name]?.destroy() } catch (streamError) { recordFailure('unreleased-compiler-stream-stop', streamError) }
  }
  owned.preRelease = false
  throw error
 }
 owned.preRelease = false
 return child
}
function wrappedExec(command, args, options) {
 forwardGuard()
 assert.equal(command, '/usr/bin/tar')
 assert.ok(activeArchive && tarCalls.length < 3)
 const scratch = join(privateTmp, 'tockteam-raycast-build-work-' + process.pid)
 assert.deepEqual(args, ['xf', '-', '-C', scratch])
 assert.deepEqual(Object.keys(options).sort(), ['input', 'timeout'])
 assert.equal(options.timeout, 15000)
 assert.ok(Buffer.isBuffer(options.input)); assert.equal(options.input.length, activeArchive.bytes)
 assert.equal(hash(options.input), activeArchive.sha256)
 assert.deepEqual(directoryPin(privateTmp, true), tmpPin)
 const scratchPin = directoryPin(scratch, true)
 assert.deepEqual(boundedNames(scratch, 1), [])
 const row = { id: activeArchive.id, command, args, archiveSha256: activeArchive.sha256,
  inputBytes: options.input.length, timeoutMs: 15000, processIdNotExposedBySynchronousAPI: true }
 tarCalls.push(row)
 try {
  const result = nativeExec(command, args, { ...options, maxBuffer: 65536, killSignal: 'SIGKILL' })
  assert.deepEqual(directoryPin(scratch, true), scratchPin)
  row.synchronousCompletion = true; row.stdoutBytes = result.length
  return result
 } catch (error) { row.synchronousCompletion = false; row.failure = describeFailure(error); throw error }
}
function installWrappers() {
 assert.ok(!wrappersInstalled)
 Object.defineProperty(childProcess, 'spawn', { ...spawnDescriptor, value: wrappedSpawn })
 Object.defineProperty(childProcess, 'execFileSync', { ...execDescriptor, value: wrappedExec })
 Object.defineProperty(process, 'dlopen', { ...dlopenDescriptor, value: addonRefusal })
 syncBuiltinESMExports()
 wrappersInstalled = true
}
function restoreWrappers() {
 if (!wrappersInstalled) return
 let restored = true
 for (const [object, key, wrapper, descriptor] of [
  [childProcess, 'spawn', wrappedSpawn, spawnDescriptor],
  [childProcess, 'execFileSync', wrappedExec, execDescriptor],
  [process, 'dlopen', addonRefusal, dlopenDescriptor],
 ]) {
  if (Object.getOwnPropertyDescriptor(object, key)?.value !== wrapper) {
   restored = false; recordFailure('restore-wrapper', new Error('Wrapper ownership changed: ' + key))
  } else Object.defineProperty(object, key, descriptor)
 }
 syncBuiltinESMExports()
 lifecycle.wrappersRestored = restored
}
async function waitFor(promise, milliseconds, label) {
 let timer
 try {
  return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(label)), milliseconds) })])
 } finally { clearTimeout(timer) }
}
async function stopOwnedCompiler() {
 if (stopped) return
 stopped = true
 if (esbuildStop) {
  try { if (actor && !actor.closed) verifyActor(); esbuildStop() }
  catch (error) { recordFailure('compiler-stop', error) }
 }
 if (actor && !actor.closed) {
  try { await waitFor(actor.closedPromise, config.limits.closeWaitMs, 'Compiler close deadline exceeded') }
  catch (error) {
   recordFailure('compiler-close-wait', error)
   try { signalActor('SIGKILL') } catch (signalError) { recordFailure('compiler-kill', signalError) }
   try { await waitFor(actor.closedPromise, config.limits.closeWaitMs, 'Compiler final close deadline exceeded') }
   catch (closeError) { recordFailure('compiler-final-close', closeError) }
  }
 }
 if (actor && actor.closed) {
  try {
   await waitFor(actor.streamsSettled, config.limits.closeWaitMs, 'Compiler streams did not close')
   assert.ok(Object.values(actor.streamsClosed).every(Boolean))
   lifecycle.compilerStreamsClosed = true
  } catch (error) { recordFailure('compiler-stream-close', error) }
 }
 if (pendingBuild) {
  try { await waitFor(pendingBuild.catch(() => {}), config.limits.closeWaitMs, 'Build promise did not settle after compiler stop') }
  catch (error) { lifecycle.pendingBuildSettled = false; recordFailure('build-settlement', error) }
 }
 if (actor && actor.closed) {
  try {
   assert.deepEqual(actor.exit, actor.close)
   try { process.kill(-(actor.identity?.pgid ?? actor.child.pid), 0); throw new Error('Compiler process group remains occupied') }
   catch (error) { assert.equal(Object.getOwnPropertyDescriptor(error, 'code')?.value, 'ESRCH') }
   lifecycle.groupEmptyBeforeRetirement = true
   actor.retired = true; lifecycle.compilerRetired = true
  } catch (error) { recordFailure('compiler-group-retirement', error) }
 }
}
const originalUmask = process.umask(0o077)
let resultPin
try {
 absent(config.root)
 verifyInputs('before-root')
 verifyBaseline('before-root')
 const oldScans = config.baseline.map(bundle => ({
  id: bundle.id, ...scanChild(bundle.files.find(row => row.name === 'child.mjs')),
 }))
 for (const row of oldScans) assert.deepEqual(row.tables, [...tableNames].sort())
 for (const row of oldScans.filter(row => row.id !== 'can-i-use')) {
  assert.deepEqual(row.settingDeclarations, settingPairs.map(row => row[0]).sort())
 }
 absent(config.root); assert.deepEqual(folderIdentity(), bootstrapFolder)
 mkdirSync(config.root, { mode: 0o700 }); rootPin = directoryPin(config.root, true)
 mkdirSync(privateTmp, { mode: 0o700 }); tmpPin = directoryPin(privateTmp, true)
 mkdirSync(outputs, { mode: 0o700 }); outputPin = directoryPin(outputs, true)
 process.on('SIGINT', onSigint); process.on('SIGTERM', onSigterm)
 closedTimer = setTimeout(() => requestAbort(new Error('Static build deadline exceeded')), Math.max(1, deadlineAt - performance.now()))
 installWrappers()
 const esbuild = await import(pathToFileURL(esbuildMain.path).href)
 esbuildStop = esbuild.stop ?? esbuild.default?.stop
 assert.equal(typeof esbuildStop, 'function')
 ;({ buildTrustedRaycast } = await import(pathToFileURL(join(repo, 'scripts/trusted-raycast-build.mjs')).href))
 const { getTrustedRaycastRuntimeDescriptor } = await import(pathToFileURL(join(repo, 'src/trusted-raycast-descriptors.ts')).href)
 const { readTrustedRaycastBuildIdentity } = await import(pathToFileURL(join(repo, 'src/trusted-raycast-artifact-admission.ts')).href)
 for (const old of config.baseline) {
  forwardGuard()
  verifyInputs('before-' + old.id)
  verifyBaseline('before-' + old.id)
  const scratch = join(privateTmp, 'tockteam-raycast-build-work-' + process.pid)
  absent(scratch); absent(join(outputs, old.directory))
  assert.deepEqual(directoryPin(outputs, true), outputPin)
  activeArchive = registry.artifacts.find(row => row.id === old.id)
  pendingBuild = buildTrustedRaycast(outputs, activeArchive.path, old.id)
  pendingBuild.catch(() => {})
  await Promise.race([pendingBuild, abortPromise])
  pendingBuild = null; activeArchive = null
  forwardGuard(); absent(scratch)
  const path = join(outputs, old.directory), directory = directoryPin(path, true)
  assert.deepEqual(boundedNames(path, 5), old.files.map(row => row.name).sort())
  const files = old.files.map(before => {
   const current = checkedFile(join(path, before.name), config.limits.outputArtifactBytes, false)
   return { name: before.name, path: join(path, before.name), bytes: current.bytes,
    sha256: current.sha256, identity: current.identity }
  })
  const descriptor = getTrustedRaycastRuntimeDescriptor(old.id)
  assert.ok(descriptor)
  const identity = readTrustedRaycastBuildIdentity(path, descriptor)
  const invariantKeys = Object.keys(old.identity).filter(key => key !== 'childSha256' && key !== 'metadataSha256')
  for (const key of invariantKeys) assert.equal(identity[key], old.identity[key])
  assert.notEqual(identity.childSha256, old.identity.childSha256)
  assert.notEqual(identity.metadataSha256, old.identity.metadataSha256)
  for (const before of old.files.filter(row => row.name !== 'child.mjs' && row.name !== 'build.json')) {
   const after = files.find(row => row.name === before.name)
   assert.equal(after.bytes, before.bytes); assert.equal(after.sha256, before.sha256)
  }
  const child = files.find(row => row.name === 'child.mjs'), before = old.files.find(row => row.name === 'child.mjs')
  assert.equal(identity.childSha256, child.sha256); assert.ok(child.bytes < before.bytes)
  const scan = scanChild(child)
  assert.deepEqual(scan.tables, [])
  if (old.id !== 'can-i-use') assert.deepEqual(scan.settingDeclarations, settingPairs.map(row => row[0]).sort())
  for (const file of files) verifyPin(file)
  assert.deepEqual(directoryPin(path, true), directory)
  const row = { id: old.id, path, directory, files, identity, admissionPassed: true,
   beforeChildBytes: before.bytes, afterChildBytes: child.bytes, savedBytes: before.bytes - child.bytes, scan }
  bundles.push(row)
  save('build-' + old.id + '.json', row)
  console.log(JSON.stringify({ phase: 'built', id: old.id, beforeBytes: before.bytes, afterBytes: child.bytes, savedBytes: row.savedBytes }))
 }
 assert.equal(bundles.length, 3); assert.equal(tarCalls.length, 3)
 assert.ok(tarCalls.every(row => row.synchronousCompletion))
 await stopOwnedCompiler()
 assert.ok(lifecycle.compilerClosed && lifecycle.compilerStreamsClosed && lifecycle.compilerRetired && lifecycle.pendingBuildSettled)
 assert.equal(lifecycle.compilerSpawnCalls, 1)
 assert.equal(lifecycle.nativeAddonAttempts, 0)
 verifyInputs('after-build')
 verifyBaseline('after-build')
 for (const bundle of bundles) {
  forwardGuard()
  assert.deepEqual(directoryPin(bundle.path, true), bundle.directory)
  for (const file of bundle.files) verifyPin(file)
  const old = config.baseline.find(row => row.id === bundle.id)
  const difference = nativeSpawnSync('/usr/bin/diff', ['-u', '-L', 'Baseline/' + bundle.id, '-L', 'Rebuilt/' + bundle.id,
   old.files.find(row => row.name === 'child.mjs').path, bundle.files.find(row => row.name === 'child.mjs').path],
   { cwd: repo, timeout: 5000, maxBuffer: 65536 })
  assert.equal(difference.error, undefined); assert.equal(difference.signal, null)
  assert.equal(difference.status, 1); assert.equal(difference.stderr.length, 0)
  assert.ok(difference.stdout.length > 0 && difference.stdout.length <= 65536)
  bundle.diff = save(bundle.id + '.diff', difference.stdout, true)
 }
 verifyInputs('after-diff')
 verifyBaseline('after-diff')
 for (const bundle of bundles) {
  assert.deepEqual(directoryPin(bundle.path, true), bundle.directory)
  for (const file of bundle.files) verifyPin(file)
 }
 forwardGuard()
} catch (error) {
 recordFailure('forward-work', error)
} finally {
 clearTimeout(closedTimer)
 try { await stopOwnedCompiler() } catch (error) { recordFailure('cleanup-compiler', error) }
 try { restoreWrappers() } catch (error) { recordFailure('cleanup-wrappers', error) }
 process.removeListener('SIGINT', onSigint); process.removeListener('SIGTERM', onSigterm)
 lifecycle.signalListenersRemoved = !process.listeners('SIGINT').includes(onSigint) && !process.listeners('SIGTERM').includes(onSigterm)
 if (rootPin && tmpPin && lifecycle.pendingBuildSettled && (!actor || lifecycle.compilerRetired)) {
  try {
   ownedRoot(); assert.deepEqual(directoryPin(privateTmp, true), tmpPin)
   assert.deepEqual(boundedNames(privateTmp, 1), [])
   rmdirSync(privateTmp); absent(privateTmp)
   lifecycle.temporaryDirectoryRemoved = true
  } catch (error) { recordFailure('cleanup-empty-temporary-directory', error) }
 }
 process.umask(originalUmask)
}
const complete = failures.length === 0 && !aborted && bundles.length === 3 &&
 tarCalls.length === 3 && lifecycle.compilerSpawnCalls === 1 && lifecycle.nativeAddonAttempts === 0 &&
 lifecycle.compilerClosed && lifecycle.compilerStreamsClosed && lifecycle.compilerRetired && lifecycle.groupEmptyBeforeRetirement &&
 lifecycle.pendingBuildSettled && lifecycle.temporaryDirectoryRemoved &&
 lifecycle.wrappersRestored && lifecycle.signalListenersRemoved
const actorRecord = actor ? {
 identity: actor.identity, exit: actor.exit, close: actor.close, closed: actor.closed,
 retired: actor.retired, signals: actor.signals, protocolBytes: actor.stdoutBytes,
 stderrBytes: actor.stderrBytes, stderrPrefixBase64: Buffer.concat(actor.stderrChunks).toString('base64'),
 errors: actor.errors, streamsClosed: actor.streamsClosed,
} : null
const result = { schemaVersion: 1, kind: config.kind, head: config.head, complete,
 configPin, registryPin: config.registry, root: rootPin, outputs: outputPin,
 bundles, tarCalls, checks, actor: actorRecord, lifecycle, failures,
 limits: config.limits,
 scope: { compiledPackagesIntentionallyRetained: true, partialOutputsPreservedOnFailure: true,
  helperRemovesOnlyItsFreshPerProcessExtractionWorkspace: true, outerRemovesOnlyItsPinnedEmptyTemporaryDirectory: true,
  synchronousTarCompletionDoesNotExposeItsPid: true, compilerExecutableIsNativeGo: true,
  systemToolsFixedPaths: ['/usr/bin/git', '/usr/bin/tar', '/bin/ps', '/usr/bin/diff'],
  cooperativeDeadlineDuringSynchronousIO: true, compilerProtocolByteLimitAppliesToStdout: true,
  initialIdentityCaptureFailureCannotPassThisProfile: true,
  sourceRegistryIsNotACompleteDynamicDependencyClosure: true, packageOriginAuthenticated: false,
  rootDistOrStageWritten: false, generatedExtensionExecuted: false, appOrGuiLaunched: false,
  nativeDigestAddonLoaded: false, latencyMeasured: false, fullGoalComplete: false } }
if (rootPin) {
 try { resultPin = save('result.json', result) }
 catch (error) { recordFailure('final-result-save', error) }
}
console.log(JSON.stringify({ complete: complete && !!resultPin, result: resultPin ?? null,
 bundles: bundles.map(row => ({ id: row.id, before: row.beforeChildBytes, after: row.afterChildBytes, saved: row.savedBytes })),
 lifecycle, failures, profileRootCreated: !!rootPin }))
process.exitCode = complete && resultPin ? 0 : 1
