import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { lstat, readFile, readdir, realpath, stat, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { spawnOwnedChild, watchTrackedChild, hasOwnedChildRetired } from '/Users/taowang/projects/tockteam/scripts/trusted-raycast-process.mjs'

const repo = '/Users/taowang/projects/tockteam'
const stage = '/Users/taowang/Documents/Codex/2026-10-31/read/work/application-lookup-current-revalidation.noindex-WpzsMD'
const tmp = join(stage, 'tmp')
const node = join(repo, '.stage/node-runtime/bin/node')
const rgDir = '/Users/taowang/Applications/ChatGPT.app/Contents/Resources/codex-cli/codex-path'
const pathValue = `${rgDir}:/usr/bin:/bin`
const maxStreamBytes = 1024 * 1024
const testFiles = [
  'tests/user-raycast-applications.test.ts',
  'tests/user-raycast-application-lookup-contract.test.ts',
  'tests/user-raycast-application-lookup-child.test.ts',
  'tests/user-raycast-application-lookup-manager.test.ts',
  'tests/user-raycast-application-lookup-runtime.test.ts',
  'tests/user-raycast-open-with-api.test.ts',
  'tests/user-raycast-native-applications-main.test.ts',
]
const pins = [
  ...testFiles,
  'src/trusted-raycast-compat-api.ts',
  'src/user-raycast-applications.ts',
  'src/user-raycast-application-lookup.ts',
  'src/user-raycast-contract.ts',
  'src/user-raycast-child.ts',
  'src/user-raycast-manager.ts',
  'src/user-raycast-install.ts',
  'src/user-raycast-process.ts',
  'src/trusted-raycast-artifact-admission.ts',
  'src/main.ts',
  'scripts/user-raycast-build.mjs',
  'scripts/trusted-raycast-process.mjs',
  'plugins/trusted-raycast/vendor/google-translate.tar',
  'assets/raycast/builtin-image-provenance.json',
  'package.json',
  'tsconfig.json',
]
const nodeInputs = [
  node,
  join(repo, 'node_modules/typescript/package.json'),
  join(repo, 'node_modules/typescript/bin/tsc'),
  join(repo, 'node_modules/esbuild/package.json'),
]
const ownerUid = typeof process.getuid === 'function' ? process.getuid() : -1
const rootPin = async path => {
  const info = await lstat(path)
  assert.equal(info.isSymbolicLink(), false, `${path} must not be a symlink`)
  assert.equal(info.isDirectory(), true, `${path} must be a directory`)
  assert.equal(info.uid, ownerUid, `${path} must be owned by this user`)
  assert.equal(info.mode & 0o777, 0o700, `${path} must have mode 0700`)
  return { path: await realpath(path), dev: info.dev, ino: info.ino, uid: info.uid, mode: info.mode & 0o777 }
}
const hashFile = async path => {
  const hash = createHash('sha256')
  for await (const chunk of createReadStream(path)) hash.update(chunk)
  return hash.digest('hex')
}
const git = args => execFileSync('/usr/bin/git', args, {
  cwd: repo,
  encoding: 'utf8',
  maxBuffer: 16 * 1024 * 1024,
  env: { HOME: process.env.HOME, PATH: pathValue, GIT_OPTIONAL_LOCKS: '0', LC_ALL: 'C', LANG: 'C' },
}).trimEnd()
const gitState = async () => {
  const indexPath = git(['rev-parse', '--path-format=absolute', '--git-path', 'index'])
  const index = await stat(indexPath)
  return {
    head: git(['rev-parse', 'HEAD']),
    status: git(['status', '--porcelain=v1', '--untracked-files=all']),
    index: { path: indexPath, bytes: index.size, sha256: await hashFile(indexPath) },
  }
}
const filePins = async () => Promise.all(pins.map(async path => {
  const full = join(repo, path)
  const info = await stat(full)
  const indexLine = git(['ls-files', '-s', '--', path])
  const match = indexLine.match(/^\d+\s+([0-9a-f]{40,64})\s+\d\t/)
  assert.ok(match, `Expected tracked Git path: ${path}`)
  return { path, bytes: info.size, sha256: await hashFile(full), gitBlob: match[1] }
}))
const executablePins = async () => Promise.all(nodeInputs.map(async path => {
  const info = await stat(path)
  return { path, realpath: await realpath(path), bytes: info.size, sha256: await hashFile(path) }
}))
const appendBounded = (state, chunk) => {
  const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
  state.total += buffer.length
  const remaining = maxStreamBytes - state.saved
  if (remaining > 0) {
    const kept = buffer.subarray(0, remaining)
    state.parts.push(kept)
    state.saved += kept.length
  }
  if (buffer.length > remaining) state.overflow = true
}
const waitForClose = child => new Promise(resolve => child.once('close', (code, signal) => resolve({ code, signal })))

const stageIdentity = await rootPin(stage)
const tmpIdentity = await rootPin(tmp)
assert.deepEqual(await readdir(tmp), [], 'Private subprocess TMPDIR must start empty')
assert.equal((await stat(node)).isFile(), true)
assert.equal((await stat(join(repo, 'node_modules/typescript/bin/tsc'))).isFile(), true)
const initialGit = await gitState()
assert.equal(initialGit.status, '', 'Repository must be clean before the run')
const initialPins = await filePins()
const toolPins = await executablePins()
const nodeVersion = process.version
assert.equal(resolve(process.execPath), resolve(node), 'Supervisor must run under the pinned Node runtime')
assert.equal(nodeVersion, 'v24.20.0')

const commonEnv = {
  HOME: process.env.HOME,
  TMPDIR: tmp,
  PATH: pathValue,
  NODE_DISABLE_COMPILE_CACHE: '1',
  LC_ALL: 'C',
  LANG: 'C',
}

async function runOwned(name, argv, extraEnv = {}) {
  const startedAt = new Date().toISOString()
  const stdout = { parts: [], total: 0, saved: 0, overflow: false }
  const stderr = { parts: [], total: 0, saved: 0, overflow: false }
  const stdoutPath = join(stage, `${name}.stdout.log`)
  const stderrPath = join(stage, `${name}.stderr.log`)
  const child = spawnOwnedChild(node, argv, {
    cwd: repo,
    detached: true,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...commonEnv, ...extraEnv },
  })
  const stopWatching = watchTrackedChild(child)
  child.stdout.on('data', chunk => appendBounded(stdout, chunk))
  child.stderr.on('data', chunk => appendBounded(stderr, chunk))
  const closed = waitForClose(child)
  let timer
  const timed = await Promise.race([
    closed.then(value => ({ type: 'closed', value })),
    new Promise(resolve => { timer = setTimeout(() => resolve({ type: 'timeout' }), 90_000) }),
  ])
  clearTimeout(timer)
  let closeResult = timed.type === 'closed' ? timed.value : undefined
  let timedOut = timed.type === 'timeout'
  let cleanupError
  try { await stopWatching(500) }
  catch (error) { cleanupError = String(error) }
  if (!closeResult) {
    closeResult = await Promise.race([
      closed,
      new Promise(resolve => setTimeout(() => resolve(undefined), 5_000)),
    ])
  }
  const retired = hasOwnedChildRetired(child, { group: true })
  const out = Buffer.concat(stdout.parts)
  const err = Buffer.concat(stderr.parts)
  await writeFile(stdoutPath, out, { mode: 0o600, flag: 'wx' })
  await writeFile(stderrPath, err, { mode: 0o600, flag: 'wx' })
  const record = {
    name,
    executable: node,
    argv,
    cwd: repo,
    envPolicy: { HOME: 'preserved from supervisor', TMPDIR: tmp, PATH: pathValue, NODE_DISABLE_COMPILE_CACHE: '1', LC_ALL: 'C', LANG: 'C' },
    startedAt,
    finishedAt: new Date().toISOString(),
    exitCode: closeResult?.code ?? null,
    signal: closeResult?.signal ?? null,
    timedOut,
    stdout: { path: stdoutPath, bytes: stdout.total, savedBytes: out.length, truncated: stdout.overflow, sha256: createHash('sha256').update(out).digest('hex') },
    stderr: { path: stderrPath, bytes: stderr.total, savedBytes: err.length, truncated: stderr.overflow, sha256: createHash('sha256').update(err).digest('hex') },
    ownedGroupRetired: retired,
    cleanupError,
  }
  return record
}

const testArgv = [
  '--experimental-strip-types', '--test', '--test-concurrency=2', '--test-reporter=tap',
  ...testFiles,
]
const commands = []
const tests = await runOwned('application-lookup-tests', testArgv, {
  TOCKTEAM_LOOKUP_PROCESS_LOG: join(tmp, 'application-lookup-runtime-processes.jsonl'),
})
commands.push(tests)
let types
if (tests.ownedGroupRetired && tests.exitCode !== null && !tests.timedOut && !tests.cleanupError) {
  types = await runOwned('full-nonincremental-types', [
    'node_modules/typescript/bin/tsc', '--noEmit', '--incremental', 'false', '--pretty', 'false',
  ])
  commands.push(types)
}

const finalGit = await gitState()
const finalPins = await filePins()
assert.deepEqual(finalGit, initialGit, 'Repository HEAD/index/worktree must remain unchanged')
assert.deepEqual(finalPins, initialPins, 'Pinned current source/test/tool inputs must remain unchanged')
const runtimeJournalPath = join(tmp, 'application-lookup-runtime-processes.jsonl')
let runtimeJournal = ''
let runtimeJournalMissing = false
try { runtimeJournal = await readFile(runtimeJournalPath, 'utf8') }
catch (error) { if (error.code === 'ENOENT') runtimeJournalMissing = true; else throw error }
const result = {
  schema: 'application-lookup-current-revalidation-v1',
  issue: 'tockteam-qwzg.8.9.25',
  sourceOnlyScope: true,
  scope: 'Seven current application-lookup API/contract/child/manager/runtime/Open With/Main-binding selectors plus separate full non-incremental TypeScript no-emit check. No Electron, native helper, app, real application query, chooser, or system-effect execution.',
  stageIdentity,
  tmpIdentity,
  pinnedNodeVersion: nodeVersion,
  homePreserved: true,
  runtimeTmpRoot: tmp,
  cleanBefore: initialGit,
  cleanAfter: finalGit,
  trackedPins: initialPins,
  executablePins: toolPins,
  commands,
  runtimeProcessJournal: { path: runtimeJournalPath, missing: runtimeJournalMissing, bytes: Buffer.byteLength(runtimeJournal), sha256: createHash('sha256').update(runtimeJournal).digest('hex') },
  resultComplete: tests.exitCode === 0 && types?.exitCode === 0 && tests.ownedGroupRetired && types?.ownedGroupRetired
    && !tests.timedOut && !types?.timedOut && !tests.cleanupError && !types?.cleanupError && !runtimeJournalMissing,
}
await writeFile(join(stage, 'result.json'), `${JSON.stringify(result, null, 2)}\n`, { mode: 0o600, flag: 'wx' })
console.log(JSON.stringify({ resultComplete: result.resultComplete, stage, commands: result.commands.map(({ name, exitCode, signal, timedOut, ownedGroupRetired, stdout, stderr, cleanupError }) => ({ name, exitCode, signal, timedOut, ownedGroupRetired, stdout, stderr, cleanupError })), skippedTypecheckBecauseCleanupFailed: !types, cleanAfter: finalGit }))
if (!result.resultComplete) process.exitCode = 1
