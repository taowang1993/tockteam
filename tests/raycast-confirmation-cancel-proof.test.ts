import { proofCliOptions } from './fixtures/raycast-proof-cli.ts'
import assert from 'node:assert/strict'
import childProcess from 'node:child_process'
import { mkdtempSync, mkdirSync, realpathSync, rmSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import test, { type TestContext } from 'node:test'
import { createHash } from 'node:crypto'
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
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'raycast-confirmation-cancel-')))
  const fixture = join(root, 'fixture')
  const profile = join(root, 'profile')
  mkdirSync(fixture, { mode: 0o700 })
  mkdirSync(profile, { mode: 0o700 })
  return { root, fixture, profile }
}

test('confirmation cancel fixture is prepared without compiling its native observer', async t => {
  blockChildProcesses(t)
  let root: string | undefined
  try {
    const prepare = (confirmationScene as Record<string, unknown>).prepareOwnedFinderConfirmationCancelProof as
      ((fixture: string, profile: string) => Promise<Record<string, unknown>> | Record<string, unknown>) | undefined
    assert.equal(typeof prepare, 'function', 'a cancel-only first-party fixture preparer is exported')

    const paths = privateRoots()
    root = paths.root
    const prepared = await prepare!(paths.fixture, paths.profile)
    const identity = prepared.identity as Record<string, unknown>
    assert.equal(identity.digest, LAUNCHER_OWNED_FINDER_PRESENTATIONS_FIXTURE.digest)
    assert.deepEqual(prepared.startupArgs, [LAUNCHER_OWNED_FINDER_PRESENTATIONS_PROOF_FLAG])
    assert.equal(prepared.confirmationCancelOnly, true)
    assert.equal(prepared.observer, undefined, 'cancel-only preparation does not build or return a native observer')
  } finally {
    t.mock.restoreAll()
    syncBuiltinESMExports()
    if (root) rmSync(root, { recursive: true, force: true })
  }
})

test('Finder confirmation readback preserves alert result identity and original child-pipe writes', () => {
  const finderConfirmationWindow = (confirmationScene as Record<string, unknown>).finderConfirmationWindow as
    ((title: string, childPid?: number) => { replies: unknown[] }) | undefined
  assert.equal(typeof finderConfirmationWindow, 'function', 'the bounded Finder confirmation readback is exported')

  const writes: unknown[][] = []
  const writeResult = false
  const callback = () => {}
  const originalWrite = function (this: unknown, ...args: unknown[]) {
    assert.equal(this, stdin)
    writes.push(args)
    return writeResult
  }
  const stdin: { writable: boolean; write: (...args: unknown[]) => unknown } = {
    writable: true,
    write: originalWrite,
  }
  class FakeChildProcess {
    readonly pid = 64021
    readonly spawnargs = ['/private/tmp/tockteam-user-raycast-owned/child.mjs']
    readonly stdin = stdin
  }
  const child = new FakeChildProcess()
  const fakeElectron = { BrowserWindow: { getAllWindows: () => [] } }
  const fakeRequire = (specifier: string) => {
    assert.equal(specifier, 'electron')
    return fakeElectron
  }
  const fakeProcess = {
    pid: 64020,
    execPath: '/owned/fake-node',
    argv: ['node', LAUNCHER_OWNED_FINDER_PRESENTATIONS_PROOF_FLAG],
    getBuiltinModule(name: string) {
      if (name === 'module') return { createRequire: () => fakeRequire }
      if (name === 'child_process') return { ChildProcess: FakeChildProcess }
      if (name === 'crypto') return { createHash }
      throw new Error(`Unexpected builtin requested by readback: ${name}`)
    },
    _getActiveHandles: () => [child],
  }
  const inspect = new vm.Script(`(${finderConfirmationWindow!.toString()})`, {
    filename: 'owned-finder-confirmation-readback.js',
  }).runInNewContext({ process: fakeProcess }, { timeout: 1000 }) as typeof finderConfirmationWindow

  const receipt = inspect!('Finder Artwork Confirmation', child.pid)
  const result = {
    type: 'alert-result',
    extensionId: 'owned-finder-presentations-proof',
    sessionId: 'session-cancel-7',
    revision: 12,
    requestId: 'alert-cancel-4',
    succeeded: true,
    result: false,
  }
  const frame = JSON.stringify(result)
  const originalArgs = [frame, 'utf8', callback]
  assert.equal(child.stdin.write(...originalArgs), writeResult, 'instrumentation returns the original pipe result')
  assert.equal(writes.length, 1)
  assert.equal(writes[0]?.[0], frame)
  assert.equal(writes[0]?.[1], 'utf8')
  assert.equal(writes[0]?.[2], callback)
  assert.deepEqual(structuredClone(receipt.replies), [{
    sessionId: result.sessionId,
    revision: result.revision,
    requestId: result.requestId,
    succeeded: true,
    result: false,
  }])
})

test('confirmation cancel mode requires its owned scene and disposable single install', () => {
  const assertMode = (packagedDesktopProof as Record<string, unknown>).assertFinderConfirmationCancelMode as
    ((options: Record<string, unknown>) => boolean) | undefined
  assert.equal(typeof assertMode, 'function', 'the packaged runner exports its cancel-mode guard')

  assert.equal(assertMode!({ requested: false }), false)
  const admitted = {
    requested: true,
    scene: 'owned-finder-presentations',
    disposableInstalled: true,
    singleInstall: true,
  }
  assert.equal(assertMode!(admitted), true)
  assert.throws(() => assertMode!({ ...admitted, scene: 'commands' }), /scene|exclusive|owned/iu)
  assert.throws(() => assertMode!({ ...admitted, disposableInstalled: false }), /installed|disposable|single/iu)
  assert.throws(() => assertMode!({ ...admitted, singleInstall: false }), /single|install|disposable/iu)
  assert.throws(() => assertMode!({ requested: true, scene: admitted.scene }), /installed|disposable|single/iu)
})

test('confirmation cancel CLI refuses invalid modes before reading a package', () => {
  const runner = fileURLToPath(new URL('../scripts/raycast-packaged-desktop-proof.mjs', import.meta.url))
  const run = (flags: string[]) => childProcess.spawnSync(process.execPath, [runner,
    '--main-display-authorized', '--owned-finder-confirmation-cancel-only', ...flags,
    '--package-proof=/absent/confirmation-cancel-proof.json'], proofCliOptions)
  for (const flags of [[], ['--detail-only']]) {
    const result = run(flags)
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Confirmation cancel requires --owned-finder-presentations-only/u)
    assert.doesNotMatch(result.stderr, /Unknown option|ENOENT/u)
  }
  for (const flags of [[], ['--disposable-installed']]) {
    const result = run(['--owned-finder-presentations-only', ...flags])
    assert.equal(result.status, 1)
    assert.match(result.stderr, /Confirmation cancel requires --disposable-installed and --single-install/u)
    assert.doesNotMatch(result.stderr, /Unknown option|ENOENT/u)
  }
  const admitted = run(['--owned-finder-presentations-only', '--disposable-installed', '--single-install'])
  assert.equal(admitted.status, 1)
  assert.match(admitted.stderr, /Require a private package proof/u)
  assert.doesNotMatch(admitted.stderr, /Confirmation cancel requires|Unknown option/u)
})
