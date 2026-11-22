import assert from 'node:assert/strict'
import type { ChildProcess } from 'node:child_process'
import { existsSync } from 'node:fs'
import { createInterface } from 'node:readline'
import { mkdtemp, mkdir, readFile, realpath, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import ts from 'typescript'
// @ts-expect-error The proof runner is JavaScript and does not publish declarations.
import { createPackagedProofProgress } from '../scripts/raycast-packaged-desktop-proof.mjs'
// @ts-expect-error These helpers are intentionally available to proof tests without declarations.
import { hasOwnedChildRetired, spawnOwnedChild, watchTrackedChild } from '../scripts/trusted-raycast-process.mjs'

const repo = resolve(fileURLToPath(new URL('..', import.meta.url)))
const proofSourcePath = join(repo, 'scripts/raycast-packaged-desktop-proof.mjs')
const source = await readFile(proofSourcePath, 'utf8')

type ProgressEntry = { phase: string }
type WorkerReport = {
  checksPassed?: boolean
  operatorInterruption?: { signal: string, recordedAt: string }
  progress?: ProgressEntry[]
  failure?: string
  finalizeFailure?: string
  setupFailure?: string
}
type WorkerEvent =
  | { phase: 'ready' | 'cleanup-entered' | 'terminal' | 'starting-composed-private-app' }
  | { phase: 'fixture-result', report: WorkerReport, listenerCounts: Record<string, number>, afterCounts: Record<string, number>, cleanupStarted: boolean, cleanupElapsedMs: number }
type FixtureResult = Extract<WorkerEvent, { phase: 'fixture-result' }>
function isWorkerEvent(value: unknown): value is WorkerEvent {
  if (typeof value !== 'object' || value === null || !('phase' in value)) return false
  if (value.phase === 'ready' || value.phase === 'cleanup-entered' || value.phase === 'terminal'
    || value.phase === 'starting-composed-private-app') return true
  if (value.phase !== 'fixture-result' || !('report' in value) || !('listenerCounts' in value)
    || !('afterCounts' in value) || !('cleanupStarted' in value) || !('cleanupElapsedMs' in value)) return false
  return typeof value.report === 'object' && value.report !== null
    && typeof value.listenerCounts === 'object' && value.listenerCounts !== null
    && typeof value.afterCounts === 'object' && value.afterCounts !== null
    && typeof value.cleanupStarted === 'boolean' && typeof value.cleanupElapsedMs === 'number'
}

function actualRunnerSlices() {
  const runtimeStart = source.indexOf('  const appExits=new WeakMap()')
  const runtimeEnd = source.indexOf('  const stop=async()=>{', runtimeStart)
  assert.ok(runtimeStart >= 0 && runtimeEnd > runtimeStart, 'packaged proof runtime boundaries must remain identifiable')
  const runtime = source.slice(runtimeStart, runtimeEnd)

  const ast = ts.createSourceFile(proofSourcePath, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
  let main: ts.FunctionDeclaration | undefined
  const findMain = (node: ts.Node) => {
    if (ts.isFunctionDeclaration(node) && node.name?.text === 'main') main = node
    ts.forEachChild(node, findMain)
  }
  findMain(ast)
  const protectedTries: ts.TryStatement[] = []
  const findProtectedTry = (node: ts.Node): void => {
    if (ts.isFunctionLike(node)) return
    if (ts.isTryStatement(node) && node.finallyBlock?.getText(ast).includes('progress.finalize')) protectedTries.push(node)
    ts.forEachChild(node, findProtectedTry)
  }
  if (main?.body) findProtectedTry(main.body)
  assert.equal(protectedTries.length, 1, 'main() must have one actual progress.finalize finally block')
  const protectedTry = protectedTries[0]
  assert.ok(protectedTry)
  const finalizer = protectedTry.finallyBlock
  assert.ok(finalizer, 'main() must retain its actual progress.finalize finally block')
  assert.ok(protectedTry.tryBlock.getText(ast).includes('await superviseMainDisplayCapture'))
  const registration = protectedTry?.tryBlock.statements
    .find(statement => statement.getText(ast).includes('runtimeSignalHandlers') && statement.getText(ast).includes('process.on'))
    ?.getText(ast) ?? ''
  const launchBlock = protectedTry?.parent
  assert.ok(launchBlock && ts.isBlock(launchBlock), 'the launch notice and protected finalizer must share a block')
  const launchNotices = launchBlock.statements.filter((statement): statement is ts.ExpressionStatement => {
    if (!ts.isExpressionStatement(statement)) return false
    let phaseMatches = 0
    const findLaunchPhase = (node: ts.Node): void => {
      if (ts.isPropertyAssignment(node) && ts.isIdentifier(node.name) && node.name.text === 'phase'
        && ts.isStringLiteral(node.initializer) && node.initializer.text === 'starting-composed-private-app') phaseMatches++
      ts.forEachChild(node, findLaunchPhase)
    }
    findLaunchPhase(statement)
    return phaseMatches === 1
  })
  assert.equal(launchNotices.length, 1, 'main() must retain one composed-app launch announcement in the protected block')
  const prelaunchStart = launchNotices[0]!.getStart(ast)
  const prelaunchEnd = protectedTry?.getStart(ast) ?? -1
  assert.ok(prelaunchEnd > prelaunchStart, 'composed-app prelaunch ownership boundary must remain identifiable')
  return { runtime, registration, prelaunch: source.slice(prelaunchStart, prelaunchEnd), finalizer: finalizer.getText(ast) }
}

const slices = actualRunnerSlices()

function workerSource() {
  return `
import assert from 'node:assert/strict'
import { runInContext, createContext } from 'node:vm'
import { join } from 'node:path'
import { createPackagedProofProgress } from ${JSON.stringify(new URL('../scripts/raycast-packaged-desktop-proof.mjs', import.meta.url).href)}
const { runtime, registration, prelaunch, finalizer, root, holdCleanupMs, initialResult, mode, lateSuccess } = JSON.parse(process.argv[1])
const report = { checksPassed: true, cleanupPassed: false, changedProtectedFiles: [], ownedFilePicker: {}, ...initialResult }
const identity = row => String(row.pid ?? '')
const census = () => []
const collectInstalledProcesses = () => []
const observePackagedExtensionChildren = () => []
const existsSync = path => path === join(root, 'result.json') && Boolean(initialResult?.sentinel)
const read = () => ({})
const fileHash = () => 'fixture-hash'
const deadline = Date.now() + 5000
const imageOnly = false, signedCommandScene = false, reviewedInstalled = false, systemUrlPermissionOnly = false
const securityAgentAppeared = false, privateInstall = undefined
const asar = join(root, 'fixture.asar'), nativePath = join(root, 'fixture.node')
const sourceAsar = asar, sourceNative = nativePath, asarSha256 = 'fixture-hash', nativeSha256 = 'fixture-hash'
const pkg = { bundle: undefined }
const protectedFiles = []
let cleanupStarted = false
let cleanupElapsedMs = 0
const listenerCounts = Object.fromEntries(['SIGTERM','SIGINT','SIGHUP'].map(signal => [signal, process.listenerCount(signal)]))
const stop = async () => {
  cleanupStarted = true
  const cleanupStartedAt = Date.now()
  process.stdout.write(JSON.stringify({ phase: 'cleanup-entered' }) + '\\n')
  await new Promise(resolve => setTimeout(resolve, holdCleanupMs))
  if (lateSuccess) report.checksPassed = true
  cleanupElapsedMs = Date.now() - cleanupStartedAt
}
const originalOn = process.on
let processOnCalls = 0
if (mode === 'partial-registration') process.on = function(signal, handler) {
  processOnCalls++
  if (processOnCalls === 2) throw Error('fixture-second-process-on-failure')
  return originalOn.call(this, signal, handler)
}
const setupOwnership = {
  receiptPath: join(root, 'fixture-ownership.json'),
  transferToSupervisor() {
    if (mode === 'transfer-failure') throw Error('fixture-transfer-failure')
    return { transferred: true }
  },
}
const runtimeApp = join(root, 'fixture-app')
const ownedFilePickerOnly = true
let pendingOwnedFilePickerSetup = {}, pendingOwnedFilePickerProfileRoot = root
const sandbox = {
  assert, process, root, census, collectInstalledProcesses, observePackagedExtensionChildren,
  identity, existsSync, read, fileHash, deadline, imageOnly, signedCommandScene,
  reviewedInstalled, systemUrlPermissionOnly, securityAgentAppeared, privateInstall,
  asar, nativePath, sourceAsar, sourceNative, asarSha256, nativeSha256, pkg,
  protectedFiles, stop, report, createPackagedProofProgress, join, console, Date,
  setupOwnership, runtimeApp, ownedFilePickerOnly, preferencePickersOnly: false, keyboardSessionOnly: false,
  ownedApplicationOpenOnly: false, ownedViewer: undefined, keyboardSessionStageAndWait: false, scene: 'owned-file-picker',
  pendingOwnedFilePickerSetup, pendingOwnedFilePickerProfileRoot,
  AbortController, AbortSignal,
}
const context = createContext(sandbox)
const watchdog = setTimeout(() => {
  process.stderr.write('fixture child watchdog expired before finalization\\n')
  process.exit(2)
}, 7500)
let setupFailed = false
try {
  runInContext(runtime, context, { timeout: 1000 })
  runInContext(prelaunch, context, { timeout: 1000 })
  if (registration) runInContext(registration, context, { timeout: 1000 })
  if (mode === 'partial-registration' && processOnCalls < 2) throw Error('fixture-registration-not-observed')
} catch (error) {
  setupFailed = true
  clearTimeout(watchdog)
  process.on = originalOn
  report.checksPassed = false
  report.setupFailure = String(error?.message ?? error)
  if (mode === 'partial-registration') {
    try { await runInContext('(async () => ' + finalizer + ')()', context, { timeout: 1000 }) }
    catch (finalizeError) { report.finalizeFailure = String(finalizeError?.message ?? finalizeError) }
  }
  const afterCounts = Object.fromEntries(['SIGTERM','SIGINT','SIGHUP'].map(signal => [signal, process.listenerCount(signal)]))
  process.stdout.write(JSON.stringify({ phase: 'fixture-result', report, listenerCounts, afterCounts, cleanupStarted, cleanupElapsedMs }) + '\\n')
  process.exitCode = 1
}
if (!setupFailed) {
const poll = setInterval(() => {
  try { runInContext('inspect()', context, { timeout: 1000 }) }
  catch (error) {
    clearInterval(poll)
    report.failure = String(error?.message ?? error)
    if (lateSuccess) report.checksPassed = true
    void (async () => {
      try { await runInContext('(async () => ' + finalizer + ')()', context, { timeout: 1000 }) }
      catch (finalizeError) { report.finalizeFailure = String(finalizeError?.message ?? finalizeError) }
      clearTimeout(watchdog)
      const afterCounts = Object.fromEntries(['SIGTERM','SIGINT','SIGHUP'].map(signal => [signal, process.listenerCount(signal)]))
      process.stdout.write(JSON.stringify({ phase: 'fixture-result', report, listenerCounts, afterCounts, cleanupStarted, cleanupElapsedMs }) + '\\n')
      process.exitCode = 1
    })()
  }
}, 20)
process.stdout.write(JSON.stringify({ phase: 'ready' }) + '\\n')
}
`
}

for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP'] as const) {
  test(`packaged proof records ${signal} and runs its actual finalizer`, { skip: process.platform === 'win32' }, async () => {
    await runSignalCase({ signal })
  })
}

test('a repeated SIGTERM during cleanup remains handled until finalization settles', { skip: process.platform === 'win32' }, async () => {
  await runSignalCase({ signal: 'SIGTERM', repeatDuringCleanup: true })
})

test('signal handlers are removed when result.json already exists and finalization fails', { skip: process.platform === 'win32' }, async () => {
  await runSignalCase({ signal: 'SIGTERM', preexistingResult: true })
})

test('ownership transfer failure occurs before runtime signal handlers are installed', { skip: process.platform === 'win32' }, async () => {
  const event = await runSignalCase({ signal: 'SIGTERM', mode: 'transfer-failure' })
  assert.match(event.report.setupFailure ?? '', /fixture-transfer-failure/u)
  assert.deepEqual(event.afterCounts, event.listenerCounts)
  assert.equal(event.cleanupStarted, false)
})

test('a partial process.on registration failure is finalized and removes its first listener', { skip: process.platform === 'win32' }, async () => {
  const event = await runSignalCase({ signal: 'SIGTERM', mode: 'partial-registration' })
  assert.match(event.report.setupFailure ?? '', /fixture-second-process-on-failure/u)
  assert.deepEqual(event.afterCounts, event.listenerCounts)
})

test('the original owned child survives cleanup longer than one second under its supervisor grace', { skip: process.platform === 'win32' }, async () => {
  const event = await runSignalCase({ signal: 'SIGTERM', retireToStop: true, holdCleanupMs: 1500 })
  assert.ok(event.cleanupElapsedMs >= 1400, `cleanup held for ${event.cleanupElapsedMs}ms`)
  assert.equal(event.report.operatorInterruption?.signal, 'SIGTERM')
})

test('a late capture success cannot replace an interrupted failure in the persisted report', { skip: process.platform === 'win32' }, async () => {
  await runSignalCase({ signal: 'SIGTERM', lateSuccess: true })
})

async function runSignalCase({ signal, repeatDuringCleanup = false, preexistingResult = false, mode = 'interruption', retireToStop = false, holdCleanupMs, lateSuccess = false }: {
  signal: NodeJS.Signals, repeatDuringCleanup?: boolean, preexistingResult?: boolean,
  mode?: 'interruption' | 'transfer-failure' | 'partial-registration', retireToStop?: boolean, holdCleanupMs?: number,
  lateSuccess?: boolean,
}) {
  const root = await realpath(await mkdtemp(join(tmpdir(), 'raycast-proof-interruption-')))
  await mkdir(join(root, 'private'), { mode: 0o700 })
  const ownedRoot = join(root, 'private')
  const sentinel = JSON.stringify({ sentinel: 'keep-existing-result' })
  if (preexistingResult) await writeFile(join(ownedRoot, 'result.json'), sentinel, { mode: 0o600, flag: 'wx' })
  const args = JSON.stringify({
    ...slices,
    root: ownedRoot,
    mode,
    lateSuccess,
    holdCleanupMs: holdCleanupMs ?? (repeatDuringCleanup ? 500 : 180),
    initialResult: preexistingResult ? { sentinel: true } : undefined,
  })
  const child = spawnOwnedChild(process.execPath, ['--input-type=module', '-e', workerSource(), args], {
    cwd: repo, detached: true, stdio: ['ignore', 'pipe', 'pipe'],
  }) as ChildProcess
  const retire = watchTrackedChild(child)
  const lines = createInterface({ input: child.stdout! })
  const events: WorkerEvent[] = []
  let wakeReader: (() => void) | undefined
  lines.on('line', line => {
    const parsed: unknown = JSON.parse(String(line))
    assert.ok(isWorkerEvent(parsed), 'fixture stdout must contain a recognized protocol event')
    events.push(parsed)
    wakeReader?.()
    wakeReader = undefined
  })
  let stderr = ''
  child.stderr?.on('data', chunk => { stderr += String(chunk) })
  let childClosed = false
  const completion = new Promise<{ code: number | null, signal: NodeJS.Signals | null }>((resolve, reject) => {
    child.once('error', reject)
    child.once('close', (code, childSignal) => { childClosed = true; resolve({ code, signal: childSignal }) })
  })
  const waitForLine = async (phase: string, timeoutMs: number) => {
    const until = Date.now() + timeoutMs
    for (;;) {
      const index = events.findIndex(event => event.phase === phase)
      if (index >= 0) {
        const event = events.splice(index, 1)[0]
        if (event) return event
      }
      const remaining = until - Date.now()
      if (remaining <= 0) throw new Error(`timed out waiting for ${phase}; stderr: ${stderr || '(empty)'}`)
      let timer: NodeJS.Timeout | undefined
      try {
        await Promise.race([
          new Promise<void>(resolve => { wakeReader = resolve }),
          completion.then(() => { throw new Error(`fixture closed before ${phase}; stderr: ${stderr || '(empty)'}`) }),
          new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error(`timed out waiting for ${phase}`)), remaining) }),
        ])
      } finally { clearTimeout(timer) }
    }
  }
  let retirement: Promise<void> | undefined
  let result: FixtureResult | undefined
  try {
    if (mode === 'interruption') {
      await waitForLine('ready', 8000)
      if (retireToStop) retirement = retire(180000)
      else assert.equal(child.kill(signal), true, 'the original owned child must accept the requested signal')
      if (repeatDuringCleanup) {
        await waitForLine('cleanup-entered', 8000)
        assert.equal(child.kill('SIGTERM'), true, 'the original owned child must accept the repeated signal while cleanup is pending')
      }
    }
    const event = await waitForLine('fixture-result', 8000)
    if (event.phase !== 'fixture-result') throw new Error('fixture-result event was not received')
    result = event
    if (retirement) await retirement
    let closeTimer: NodeJS.Timeout | undefined
    let closed: { code: number | null, signal: NodeJS.Signals | null }
    try {
      closed = await Promise.race([
        completion,
        new Promise<never>((_, reject) => { closeTimer = setTimeout(() => reject(new Error('fixture child did not close')), 4000) }),
      ])
    } finally { clearTimeout(closeTimer) }
    assert.deepEqual(closed, { code: 1, signal: null }, stderr)
    assert.deepEqual(event.afterCounts, event.listenerCounts, 'runner signal listeners must be removed after finalization')
    if (mode === 'interruption') {
      assert.equal(event.report.operatorInterruption?.signal, signal)
      assert.equal(typeof event.report.operatorInterruption?.recordedAt, 'string')
      assert.ok(event.report.progress?.some(entry => entry.phase === 'operator-interrupted-' + signal))
      assert.ok(event.report.failure, 'the interrupted inspect should enter the real finally block')
      if (preexistingResult) {
        assert.match(event.report.finalizeFailure ?? '', /EEXIST/u)
        assert.equal(await readFile(join(ownedRoot, 'result.json'), 'utf8'), sentinel)
      } else {
        const finalReport = JSON.parse(await readFile(join(ownedRoot, 'result.json'), 'utf8'))
        assert.equal(finalReport.operatorInterruption.signal, signal)
        assert.equal(finalReport.checksPassed, false)
        assert.equal(event.report.finalizeFailure, undefined)
      }
    } else {
      assert.equal(event.report.checksPassed, false)
      assert.ok(event.report.setupFailure)
      if (mode === 'partial-registration') {
        assert.match(event.report.setupFailure, /fixture-second-process-on-failure/u)
        assert.equal(event.report.finalizeFailure, undefined)
        const finalReport = JSON.parse(await readFile(join(ownedRoot, 'result.json'), 'utf8'))
        assert.equal(finalReport.checksPassed, false)
      } else assert.match(event.report.setupFailure, /fixture-transfer-failure/u)
    }
  } finally {
    lines.close()
    if (!childClosed) {
      let closeTimer: NodeJS.Timeout | undefined
      try { await Promise.race([completion, new Promise(resolve => { closeTimer = setTimeout(resolve, 1000) })]) }
      finally { clearTimeout(closeTimer) }
    }
    if (retirement) await retirement
    else await retire(180000)
    assert.equal(hasOwnedChildRetired(child, { group: true }), true, 'the original detached fixture process group must retire before cleanup')
    if (existsSync(join(ownedRoot, 'result.json'))) await rm(root, { recursive: true })
  }
  return result!
}
