import assert from 'node:assert/strict'
import childProcess, { type ChildProcess } from 'node:child_process'
import { EventEmitter } from 'node:events'
import { mkdtempSync, rmSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import type { ProofProcessRow } from '../scripts/trusted-raycast-focus-proof-client.ts'
import { hasOwnedChildRetired, trackOwnedChild } from '../src/user-raycast-process.ts'

class FixtureChild extends EventEmitter {
  readonly pid = 45123
  exitCode: number | null = null
  signalCode: NodeJS.Signals | null = null
  readonly signals: Array<string | number> = []
  connected = true

  close(code = 1): void {
    this.exitCode = code
    this.connected = false
    this.emit('close', code, null)
  }

  kill(signal: string | number): boolean {
    this.signals.push(signal)
    this.close()
    return true
  }
}

test('guarded Mac startup failure retires the exact app without using its closed group number', {
  skip: process.platform !== 'darwin',
}, async t => {
  const temporary = mkdtempSync(join(tmpdir(), 'tockteam-guarded-launch-'))
  t.after(() => rmSync(temporary, { recursive: true, force: true }))
  const processSignals: Array<[number, string | number | undefined]> = []
  const queries: Array<[string, string[]]> = []
  const descendants = new Map<number, string>()
  let child = new FixtureChild()
  let scenario = ''
  const spawnMock = t.mock.method(childProcess, 'spawn', ((file, args, options) => {
    assert.equal(file, '/guarded-fixture/app')
    assert.ok(args?.includes('--use-mock-keychain'))
    assert.ok(options)
    assert.equal(options.detached, true)
    assert.deepEqual(options.stdio, ['ignore', 'pipe', 'pipe', 'ipc'])
    if (scenario === 'missing IPC') {
      child.connected = false
      queueMicrotask(() => child.close())
    }
    return child as unknown as ChildProcess
  }) as typeof childProcess.spawn)
  const execMock = t.mock.method(childProcess, 'execFile', ((file: string, args: string[], _options: unknown,
    callback: (error: Error | null, stdout: string, stderr: string) => void) => {
    queries.push([file, [...args]])
    const query = new EventEmitter()
    queueMicrotask(() => {
      if (file === '/usr/bin/pgrep') callback(Object.assign(new Error('fixture no match'), { code: 1, killed: false, signal: null }), '', '')
      else {
        assert.equal(file, '/bin/ps')
        assert.deepEqual(args, ['-A', '-o', 'pid=,ppid=,pgid=,uid=,lstart=,sess='])
        callback(null, [...descendants.values()].join('\n'), '')
      }
      query.emit('close', 0, null)
    })
    return query
  }) as unknown as typeof childProcess.execFile)
  const signalMock = t.mock.method(process, 'kill', ((pid, signal) => {
    processSignals.push([pid, signal])
    descendants.delete(pid)
    return true
  }) as typeof process.kill)
  syncBuiltinESMExports()
  t.after(() => {
    spawnMock.mock.restore()
    execMock.mock.restore()
    signalMock.mock.restore()
    syncBuiltinESMExports()
  })
  const { launchPackaged, stopPackagedChild } = await import('../scripts/launcher-packaged-smoke.mjs')
  const options = { authorization: 'user-approved-main-display', inactiveVisualProof: true, workbenchOnly: true, preserveHome: true } as const

  for (const failure of ['placement rejected after close', 'missing IPC']) {
    await t.test(failure, async () => {
      child = new FixtureChild()
      scenario = failure
      queries.length = 0
      processSignals.length = 0
      let placementCalled = false
      await assert.rejects(launchPackaged('/guarded-fixture/app', join(temporary, failure), 1234, [], {
        ...options,
        onSpawn(actual) {
          placementCalled = true
          assert.strictEqual(actual, child)
          child.close()
          throw new Error('Fixture placement refused')
        },
      }), scenario === 'missing IPC' ? /requires authenticated inherited IPC/u : /Fixture placement refused/u)
      assert.equal(placementCalled, scenario !== 'missing IPC')
      assert.deepEqual(processSignals, [])
      assert.deepEqual(child.signals, [])
      assert.equal(hasOwnedChildRetired(child as unknown as ChildProcess, { group: true }), true)
      assert.ok(queries.length > 0 && queries.every(([file]) => file === '/bin/ps'))
      const completedQueries = queries.length
      await stopPackagedChild(child)
      assert.equal(queries.length, completedQueries, 'repeat cleanup reuses the exact handle proof')
    })
  }

  // @ts-expect-error This is a proof-only process helper.
  const { observeOwnedChild, stopTrackedChild, watchTrackedChild } = await import('../scripts/trusted-raycast-process.mjs')
  const birth = 'Mon Nov 9 18:16:00 2026'
  const ownerUid = process.getuid!()
  const orphan = 45124
  await t.test('a proof worker retains an observed detached descendant after its own close', async () => {
    child = new FixtureChild()
    processSignals.length = 0
    const owned = trackOwnedChild(child as unknown as ChildProcess, { detached: true })
    descendants.set(child.pid, `${child.pid} ${process.pid} ${child.pid} ${ownerUid} ${birth} 10`)
    descendants.set(orphan, `${orphan} ${child.pid} ${orphan} ${ownerUid} ${birth} 11`)
    await observeOwnedChild(owned)
    child.close(0)
    descendants.delete(child.pid)
    descendants.set(orphan, `${orphan} 1 ${orphan} ${ownerUid} ${birth} 11`)
    await stopTrackedChild(owned)
    assert.deepEqual(processSignals, [[orphan, 'SIGTERM']])
    assert.deepEqual(child.signals, [])
    assert.equal(hasOwnedChildRetired(owned, { group: true }), true)
  })

  await t.test('a watched app retires a descendant observed between startup and normal close', async () => {
    child = new FixtureChild()
    processSignals.length = 0
    const owned = trackOwnedChild(child as unknown as ChildProcess, { detached: true })
    descendants.set(child.pid, [child.pid, process.pid, child.pid, ownerUid, birth, 10].join(' '))
    const retire = watchTrackedChild(owned)
    try {
      await new Promise<void>(resolve => setImmediate(resolve))
      const initialQueries = queries.length
      descendants.set(orphan, [orphan, child.pid, orphan, ownerUid, birth, 11].join(' '))
      const deadline = Date.now() + 2000
      while (queries.length === initialQueries && Date.now() < deadline) {
        await new Promise(resolve => setTimeout(resolve, 20))
      }
      assert.ok(queries.length > initialQueries, 'watch should sample the still-running app again')
      child.close(0)
      descendants.delete(child.pid)
      descendants.set(orphan, [orphan, 1, orphan, ownerUid, birth, 11].join(' '))
      await retire(0)
      assert.deepEqual(processSignals, [[orphan, 'SIGTERM']])
      assert.deepEqual(child.signals, [])
      assert.equal(hasOwnedChildRetired(owned, { group: true }), true)
      const completedQueries = queries.length
      await retire(0)
      assert.equal(queries.length, completedQueries, 'a second cleanup reuses the completed receipt')
    } finally { descendants.clear(); await retire(0) }
  })

  await t.test('a watched app refuses a replacement group and keeps the original owner for a retry', async () => {
    child = new FixtureChild()
    processSignals.length = 0
    const owned = trackOwnedChild(child as unknown as ChildProcess, { detached: true })
    const retire = watchTrackedChild(owned)
    try {
      await new Promise<void>(resolve => setImmediate(resolve))
      child.close(0)
      descendants.set(orphan, [orphan, 1, child.pid, ownerUid, birth, 12].join(' '))
      await assert.rejects(retire(0), /cleanup did not finish/u)
      assert.deepEqual(processSignals, [])
      assert.equal(hasOwnedChildRetired(owned, { group: true }), false)
      assert.equal(descendants.has(orphan), true)
    } finally {
      descendants.clear()
      await retire(0)
    }
    assert.equal(hasOwnedChildRetired(owned, { group: true }), true)
  })

  await t.test('a reused group or unregistered handle grants no authority to the verifier', async () => {
    child = new FixtureChild()
    processSignals.length = 0
    const owned = trackOwnedChild(child as unknown as ChildProcess, { detached: true })
    child.close()
    const lookalike = new FixtureChild()
    const completedQueries = queries.length
    await assert.rejects(() => stopTrackedChild(lookalike), /ownership was not registered/u)
    assert.equal(queries.length, completedQueries)
    assert.deepEqual(lookalike.signals, [])
    descendants.set(orphan, `${orphan} 1 ${child.pid} ${ownerUid} ${birth} 12`)
    try {
      await assert.rejects(() => stopTrackedChild(owned), /cleanup did not finish/u)
      assert.equal(hasOwnedChildRetired(owned, { group: true }), false)
      assert.deepEqual(processSignals, [])
      assert.equal(descendants.has(orphan), true)
    } finally {
      descendants.clear()
    }
  })

  // @ts-expect-error JavaScript harness helper is directly exercised here.
  const { createInstalledFirstUseProcessEvidence } = await import('../scripts/launcher-installed-smoke.mjs')
  const profile = '/fixture-profile'
  const foreign = 45125
  const rows = new Map<number, ProofProcessRow>()
  let snapshotReads = 0
  const snapshot = async () => { snapshotReads++; return [...rows.values()] }
  const app = `${profile}/TockTeam Desktop`
  const helper = `${profile}/command-child`

  function startInstalledChild() {
    child = new FixtureChild()
    processSignals.length = 0
    const owned = trackOwnedChild(child as unknown as ChildProcess, { detached: true })
    descendants.set(child.pid, `${child.pid} ${process.pid} ${child.pid} ${ownerUid} ${birth} 10`)
    descendants.set(orphan, `${orphan} ${child.pid} ${orphan} ${ownerUid} ${birth} 11`)
    rows.set(child.pid, { pid: child.pid, ppid: process.pid, pgid: child.pid, command: app })
    rows.set(orphan, { pid: orphan, ppid: child.pid, pgid: orphan, command: helper })
    return owned
  }

  await t.test('installed first-use reports reused and marker-only processes without signaling them', async () => {
    const owned = startInstalledChild()
    const evidence = await createInstalledFirstUseProcessEvidence(owned, [], [profile], snapshot)
    child.close(0)
    descendants.clear(); rows.clear()
    await stopTrackedChild(owned)
    const replacement = 'Mon Nov 9 18:16:01 2026'
    descendants.set(orphan, `${orphan} 1 ${orphan} ${ownerUid} ${replacement} 12`)
    descendants.set(foreign, `${foreign} 1 ${foreign} ${ownerUid} ${replacement} 13`)
    rows.set(orphan, { pid: orphan, ppid: 1, pgid: orphan, command: helper })
    rows.set(foreign, { pid: foreign, ppid: 1, pgid: foreign, command: `unrelated ${profile}` })
    try {
      await assert.rejects(evidence.cleanup(), (error: Error) => {
        assert.match(error.message, /owned installed processes remain/u)
        assert.doesNotMatch(error.message, /fixture-profile/u)
        return true
      })
      assert.deepEqual(processSignals, [])
      assert.deepEqual(child.signals, [])
    } finally { descendants.clear(); rows.clear() }
    const receipt = await evidence.cleanup()
    assert.deepEqual(receipt, { rootPid: child.pid, observedPids: [child.pid, orphan], residuePids: [] })
    const completedQueries = snapshotReads
    assert.strictEqual(await evidence.cleanup(), receipt)
    assert.equal(snapshotReads, completedQueries)
  })

  await t.test('installed first-use retains a detached descendant that survives the app exit', async () => {
    const owned = startInstalledChild()
    const evidence = await createInstalledFirstUseProcessEvidence(owned, [], [profile], snapshot)
    child.close(0)
    descendants.delete(child.pid); rows.delete(child.pid)
    descendants.set(orphan, `${orphan} 1 ${orphan} ${ownerUid} ${birth} 11`)
    rows.set(orphan, { pid: orphan, ppid: 1, pgid: orphan, command: helper })
    try {
      await stopTrackedChild(owned)
      if (!descendants.has(orphan)) rows.delete(orphan)
      await assert.doesNotReject(evidence.cleanup())
      assert.deepEqual(processSignals, [[orphan, 'SIGTERM']])
      assert.deepEqual(child.signals, [])
    } finally { descendants.clear(); rows.clear() }
  })

  await t.test('an empty final scan cannot substitute for verified first-use process retirement', async () => {
    const owned = startInstalledChild()
    const evidence = await createInstalledFirstUseProcessEvidence(owned, [], [profile], snapshot)
    child.close(0)
    descendants.clear(); rows.clear()
    const readsBeforeCleanup = snapshotReads
    await assert.rejects(evidence.cleanup(), /process retirement was not verified/u)
    assert.equal(snapshotReads, readsBeforeCleanup)
    assert.deepEqual(processSignals, [])
    await stopTrackedChild(owned)
    assert.deepEqual((await evidence.cleanup()).residuePids, [])
  })
})
