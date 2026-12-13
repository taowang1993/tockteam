import { proofCliOptions } from './fixtures/raycast-proof-cli.ts'
import assert from 'node:assert/strict'
import childProcess from 'node:child_process'
import { createHash } from 'node:crypto'
import { EventEmitter } from 'node:events'
import { mkdtempSync, mkdirSync, realpathSync, rmSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import test, { type TestContext } from 'node:test'
// @ts-expect-error First-party JavaScript proof module has no declaration file.
import * as confirmationScene from '../scripts/raycast-owned-finder-presentations-proof-scene.mjs'
// @ts-expect-error First-party JavaScript runner has no declaration file.
import * as packagedDesktopProof from '../scripts/raycast-packaged-desktop-proof.mjs'
import {
  LAUNCHER_OWNED_FINDER_PRESENTATIONS_FIXTURE,
  LAUNCHER_OWNED_FINDER_PRESENTATIONS_PROOF_FLAG,
} from '../src/launcher-proof-mode.ts'

const blockSubprocess = () => { throw new Error('Unexpected compiler or child process in fixture-only test') }
const childProcessEntrypoints = ['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork'] as const

function blockChildProcesses(t: TestContext) {
  for (const name of childProcessEntrypoints) t.mock.method(childProcess, name, blockSubprocess)
  syncBuiltinESMExports()
}

function privateRoots() {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'raycast-confirmation-primary-')))
  const fixture = join(root, 'fixture')
  const profile = join(root, 'profile')
  mkdirSync(fixture, { mode: 0o700 })
  mkdirSync(profile, { mode: 0o700 })
  return { root, fixture, profile }
}

test('confirmation primary fixture is prepared without compiling a native observer', async t => {
  blockChildProcesses(t)
  let root: string | undefined
  try {
    const prepare = (confirmationScene as Record<string, unknown>).prepareOwnedFinderConfirmationPrimaryProof as
      ((fixture: string, profile: string) => Promise<Record<string, unknown>> | Record<string, unknown>) | undefined
    assert.equal(typeof prepare, 'function', 'a confirmation-primary first-party fixture preparer is exported')

    const paths = privateRoots()
    root = paths.root
    const prepared = await prepare!(paths.fixture, paths.profile)
    const identity = prepared.identity as Record<string, unknown>
    assert.equal(identity.digest, LAUNCHER_OWNED_FINDER_PRESENTATIONS_FIXTURE.digest)
    assert.deepEqual(prepared.startupArgs, [LAUNCHER_OWNED_FINDER_PRESENTATIONS_PROOF_FLAG])
    assert.equal(prepared.confirmationPrimaryOnly, true)
    assert.equal(prepared.observer, undefined, 'confirmation-primary preparation does not build or return a native observer')
  } finally {
    t.mock.restoreAll()
    syncBuiltinESMExports()
    if (root) rmSync(root, { recursive: true, force: true })
  }
})

test('Finder confirmation primary mode requires its owned scene and disposable single install', () => {
  const assertMode = (packagedDesktopProof as Record<string, unknown>).assertFinderConfirmationPrimaryMode as
    ((options: Record<string, unknown>) => boolean) | undefined
  assert.equal(typeof assertMode, 'function', 'the packaged runner exports its confirmation-primary mode guard')

  assert.equal(assertMode!({ requested: false }), false)
  const admitted = {
    requested: true,
    scene: 'owned-finder-presentations',
    disposableInstalled: true,
    singleInstall: true,
  }
  assert.equal(assertMode!(admitted), true)
  for (const options of [
    { ...admitted, scene: 'commands' },
    { requested: true },
  ]) {
    assert.throws(() => assertMode!(options), /Confirmation primary requires --owned-finder-presentations-only/u)
  }
  for (const options of [
    { ...admitted, disposableInstalled: false },
    { ...admitted, singleInstall: false },
    { requested: true, scene: admitted.scene },
  ]) {
    assert.throws(() => assertMode!(options), /Confirmation primary requires --disposable-installed and --single-install/u)
  }
  assert.throws(() => assertMode!({ ...admitted, cancelRequested: true }), /exclusive|one confirmation/iu)
})

test('confirmation primary CLI refuses invalid modes before reading a package', () => {
  const runner = fileURLToPath(new URL('../scripts/raycast-packaged-desktop-proof.mjs', import.meta.url))
  const run = (flags: string[]) => childProcess.spawnSync(process.execPath, [runner,
    '--main-display-authorized', '--owned-finder-confirmation-primary-only', ...flags,
    '--package-proof=/absent/confirmation-primary-proof.json'], proofCliOptions)

  for (const flags of [[], ['--detail-only']]) {
    const result = run(flags)
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Confirmation primary requires --owned-finder-presentations-only/u)
    assert.doesNotMatch(result.stderr, /Unknown option|ENOENT/u)
  }

  for (const flags of [
    ['--owned-finder-presentations-only'],
    ['--owned-finder-presentations-only', '--disposable-installed'],
  ]) {
    const result = run(flags)
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Confirmation primary requires --disposable-installed and --single-install/u)
    assert.doesNotMatch(result.stderr, /Unknown option|ENOENT/u)
  }

  const bothConfirmationModes = run([
    '--owned-finder-presentations-only', '--disposable-installed', '--single-install',
    '--owned-finder-confirmation-cancel-only',
  ])
  assert.equal(bothConfirmationModes.status, 1)
  assert.match(bothConfirmationModes.stderr, /exclusive|one confirmation/iu)
  assert.doesNotMatch(bothConfirmationModes.stderr, /ENOENT|Require a private package proof/u)

  const admitted = run(['--owned-finder-presentations-only', '--disposable-installed', '--single-install'])
  assert.equal(admitted.status, 1)
  assert.match(admitted.stderr, /Require a private package proof/u)
  assert.doesNotMatch(admitted.stderr, /Confirmation primary requires|Unknown option/u)
})

test('confirmation readback passively retains fragmented owned action completion without changing the stream', () => {
  const inspectWindow = (confirmationScene as Record<string, unknown>).finderConfirmationWindow as (...args: unknown[]) => any
  const stdout = new EventEmitter(), consumed: string[] = []
  stdout.on('data', chunk => consumed.push(chunk))
  let writes = 0
  class FakeChildProcess {
    pid = 64031
    spawnargs = ['/private/tmp/tockteam-user-raycast-confirmed/child.mjs']
    stdin = { writable: true, write: () => { writes++; return true } }
    stdout = stdout
  }
  const child = new FakeChildProcess()
  const fakeProcess = {
    pid: 64030, execPath: '/owned/fake-node', argv: ['node', LAUNCHER_OWNED_FINDER_PRESENTATIONS_PROOF_FLAG],
    _getActiveHandles: () => [child],
    getBuiltinModule(name: string) {
      if (name === 'module') return { createRequire: () => () => ({ BrowserWindow: { getAllWindows: () => [] } }) }
      if (name === 'child_process') return { ChildProcess: FakeChildProcess }
      if (name === 'crypto') return { createHash }
      throw Error('Unexpected builtin ' + name)
    },
  }
  const inspect = new vm.Script(`(${inspectWindow.toString()})`).runInNewContext({ process: fakeProcess }, { timeout: 1000 })
  const result = inspect('Finder Artwork Confirmation', child.pid)
  const outcome = { type: 'outcome', extensionId: 'owned-finder-presentations-proof', sessionId: 'session-confirmed', revision: 2,
    eventId: 'action-confirmed', succeeded: true, message: '' }
  const line = JSON.stringify(outcome) + '\n'
  const chunks = [line.slice(0, 21), line.slice(21), JSON.stringify({ ...outcome, extensionId: 'foreign' }) + '\n', '{"type":"outcome","extensionId":"owned-finder-presentations-proof",invalid\n']
  for (const chunk of chunks) stdout.emit('data', chunk)
  assert.deepEqual(consumed, chunks, 'The original data listener receives every unchanged chunk')
  assert.equal(writes, 0, 'Observing completion sends no child command or reply')
  assert.deepEqual(structuredClone(result.outcomes), [{ sessionId: outcome.sessionId, revision: 2, eventId: outcome.eventId, succeeded: true, message: '' }])
})
