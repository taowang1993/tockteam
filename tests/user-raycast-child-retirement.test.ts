import assert from 'node:assert/strict'
import childProcess, { type ChildProcess } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { syncBuiltinESMExports } from 'node:module'
import { test } from 'node:test'
import { hasOwnedChildRetired, spawnOwnedChild, stopOwnedChild } from '../src/user-raycast-process.ts'
import { observeSpawnedChildren } from './fixtures/user-raycast-child-retirement.ts'

class FakeChild extends EventEmitter {
  exitCode: number | null = null
  signalCode: NodeJS.Signals | null = null
  readonly killSignals: (NodeJS.Signals | number)[] = []
  readonly pid: number | undefined

  constructor(pid: number | undefined) { super(); this.pid = pid }

  kill(signal: NodeJS.Signals | number = 'SIGTERM'): boolean {
    this.killSignals.push(signal)
    return true
  }

  close(code: number | null = 0, signal: NodeJS.Signals | null = null): void {
    this.exitCode = code
    this.signalCode = signal
    this.emit('close', code, signal)
  }
}

test('spawn retirement receipts require the exact observed child, actual close and requested stop proof', async t => {
  const rootOnly = new FakeChild(501)
  const exitCodeOnly = new FakeChild(502)
  const closedButUnstopped = new FakeChild(503)
  const duplicateA = new FakeChild(504)
  const duplicateB = new FakeChild(504)
  const failedSpawn = new FakeChild(undefined)
  const rawThreeArgument = new FakeChild(601)
  const rawTwoArgument = new FakeChild(602)
  const children = [rootOnly, exitCodeOnly, closedButUnstopped, duplicateA, duplicateB, failedSpawn, rawThreeArgument, rawTwoArgument]
  const spawnCalls: unknown[][] = []
  let execFileCalls = 0
  let numericSignalCalls = 0
  const spawnMock = t.mock.method(childProcess, 'spawn', ((...args: unknown[]) => {
    spawnCalls.push(args)
    const child = children.shift()
    assert.ok(child, 'only the fixed fake child queue may be used')
    return child as unknown as ChildProcess
  }) as unknown as typeof childProcess.spawn)
  const installedFakeSpawn = childProcess.spawn
  const execFileMock = t.mock.method(childProcess, 'execFile', (() => {
    execFileCalls++
    throw new Error('The child retirement fixture must not query process metadata')
  }) as unknown as typeof childProcess.execFile)
  const killMock = t.mock.method(process, 'kill', (() => {
    numericSignalCalls++
    throw new Error('The child retirement fixture must not signal process IDs')
  }) as unknown as typeof process.kill)
  syncBuiltinESMExports()
  t.after(() => {
    spawnMock.mock.restore()
    execFileMock.mock.restore()
    killMock.mock.restore()
    syncBuiltinESMExports()
  })

  await t.test('same-context observer reuse and synchronous retirement checks', async inner => {
    const observer = observeSpawnedChildren(inner)
    assert.strictEqual(observeSpawnedChildren(inner), observer)

    const overlapping = inner.test('a distinct overlapping context is refused', async nested => {
      assert.throws(() => observeSpawnedChildren(nested), /already active/u)
    })
    await overlapping

    const firstOptions = { detached: true, stdio: 'ignore' as const }
    const first = spawnOwnedChild('/fixture/root-only', ['one'], firstOptions)
    const firstReceipt = observer.capture(first.pid)
    assert.strictEqual(observer.capture(first.pid), firstReceipt, 'Repeated matching reuses the immutable proof')
    assert.ok(Object.isFrozen(firstReceipt))
    assert.deepEqual(Object.keys(firstReceipt).sort(), ['assertRetired', 'assertRunning', 'pid'])
    firstReceipt.assertRunning()
    assert.throws(() => observer.capture(undefined), /valid child PID/u)
    assert.throws(() => observer.capture(0), /valid child PID/u)
    assert.throws(() => observer.capture(Number.NaN), /valid child PID/u)
    assert.throws(() => observer.capture(999), /No observed child/u)

    exitCodeOnly.exitCode = 0
    const second = spawnOwnedChild('/fixture-exit-code-only', ['two'], firstOptions)
    const secondReceipt = observer.capture(second.pid)
    assert.throws(() => secondReceipt.assertRunning(), /has exited/u)
    assert.throws(() => secondReceipt.assertRetired({ group: false }), /not emitted close/u)

    const third = spawnOwnedChild('/fixture-close-without-stop', ['three'], firstOptions)
    closedButUnstopped.close()
    assert.throws(() => observer.capture(third.pid).assertRetired({ group: false }), /lacks the requested retirement proof/u)

    const fourth = spawnOwnedChild('/fixture-duplicate-a', ['a'], firstOptions)
    const fourthReceipt = observer.capture(fourth.pid)
    duplicateA.close()
    await stopOwnedChild(fourth, 0, false)
    fourthReceipt.assertRetired({ group: false })
    spawnOwnedChild('/fixture-duplicate-b', ['b'], firstOptions)
    duplicateB.close()
    assert.throws(() => observer.capture(504), /Multiple observed children/u)

    rootOnly.close()
    assert.throws(() => firstReceipt.assertRunning(), /has exited/u)
    await stopOwnedChild(first, 0, false)
    firstReceipt.assertRetired({ group: false })
    assert.throws(() => firstReceipt.assertRetired(), /lacks the requested retirement proof/u)
    assert.equal(rootOnly.killSignals.length, 0)

    const forged = new FakeChild(first.pid)
    forged.close()
    assert.equal(hasOwnedChildRetired(forged as unknown as ChildProcess, { group: false }), false)

    const failed = spawnOwnedChild('/fixture-failed-launch', ['failed'], firstOptions)
    failedSpawn.emit('error', new Error('synthetic spawn failure'))
    failedSpawn.close(-2)
    await stopOwnedChild(failed, 0, true)
    assert.equal(hasOwnedChildRetired(failed, { group: true }), true)
    assert.throws(() => observer.capture(undefined), /valid child PID/u)

    const rawArgs = ['raw-argument']
    const rawSettings = { detached: false, stdio: 'ignore' as const }
    const rawOne = childProcess.spawn('/fixture-raw-three', rawArgs, rawSettings)
    const rawTwoSettings = { detached: false, stdio: 'ignore' as const }
    const rawTwo = childProcess.spawn('/fixture-raw-two', rawTwoSettings)
    assert.strictEqual(rawOne, rawThreeArgument)
    assert.strictEqual(rawTwo, rawTwoArgument)
    assert.equal(spawnCalls.at(-2)?.length, 3)
    assert.strictEqual(spawnCalls.at(-2)?.[1], rawArgs)
    assert.strictEqual(spawnCalls.at(-2)?.[2], rawSettings)
    assert.equal(spawnCalls.at(-1)?.length, 2)
    assert.strictEqual(spawnCalls.at(-1)?.[1], rawTwoSettings)

    assert.equal(execFileCalls, 0)
    assert.equal(numericSignalCalls, 0)
  })

  assert.strictEqual(childProcess.spawn, installedFakeSpawn, 'the observer restores only its own spawn mock')
  assert.equal(execFileCalls, 0)
  assert.equal(numericSignalCalls, 0)
})
