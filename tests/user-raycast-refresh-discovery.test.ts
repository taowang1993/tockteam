import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import ts from 'typescript'
import { UserRaycastMenuRefreshScheduler } from '../src/user-raycast-menu-refresh-scheduler.ts'
import { UserRaycastCommandLaunchError } from '../src/user-raycast-launch.ts'
import type { UserRaycastInstall } from '../src/user-raycast-install.ts'
import type { UserRaycastSavedMenu } from '../src/user-raycast-menu-state.ts'
// @ts-expect-error First-party production Main binding extractor.
import { argumentMainBindings } from '../scripts/user-raycast-argument-proof.mjs'

function fixture() {
  const reads: number[] = [], timers = new Map<unknown, { at: number; run: () => void }>(), errors: string[] = []
  const now = 100_000
  let invalid = -1, enabled = true
  const saved: UserRaycastSavedMenu[] = Array.from({ length: 3 }, (_, index) => ({ command: 'menu', digest: String(index).repeat(64), launch: { launchType: 'userInitiated', arguments: {} } }))
  const installs: UserRaycastInstall[] = saved.map((_, index) => ({
    sameInstallation: (other: unknown) => other === installs[index],
    menuRecords: () => enabled ? [saved[index]!] : [],
    mayHaveNoViewRefreshState: () => false,
    prepareCommandLaunch: () => ({ candidate: { mode: 'menu-bar', extensionId: 'fixture' }, interval: 10_000 }),
    updateMenuRefresh: (_command: string, _digest: string, _launch: unknown, refresh: object) => { Object.assign(saved[index]!, { refresh }) },
  } as unknown as UserRaycastInstall))
  const entry = (id: string) => {
    const index = Number(id); reads.push(index)
    if (index === invalid) throw Error('Installed namespace changed')
    return { id, inventory: { enabled, candidate: { extensionId: 'fixture' } } }
  }
  const context = {
    UserRaycastMenuRefreshScheduler: class extends UserRaycastMenuRefreshScheduler {
      constructor(options: ConstructorParameters<typeof UserRaycastMenuRefreshScheduler>[0]) {
        super({ ...options, now: () => now, setTimer: (run, delay) => { const key = {}; timers.set(key, { at: now + delay, run }); return key }, clearTimer: key => { timers.delete(key) } })
      }
    },
    UserRaycastCommandLaunchError,
    userRaycastCatalog: { iterateMenuEntries: function* () { for (let index = 0; index < installs.length; index++) yield entry(String(index)) },
      installation: (id: string) => installs[Number(id)], entry, idOf: (install: unknown) => String(installs.indexOf(install as typeof installs[number])) },
    userRaycastSelection: { busy: false }, quitting: false, userRaycastSourceBusy: false,
    userRaycast: { refreshSavedMenu: () => { throw Error('Discovery must not start command code') } },
    appendLog: (_channel: string, error: string) => errors.push(error),
  }
  const source = argumentMainBindings({ menuRefresh: true }).refreshSetup
  const scheduler = runInNewContext(ts.transpileModule(`(${source})`, { compilerOptions: { target: ts.ScriptTarget.ES2024 } }).outputText, context) as UserRaycastMenuRefreshScheduler
  return { scheduler, reads, timers, errors, saved, installs, context, invalidate: (index: number) => { invalid = index }, disable: () => { enabled = false } }
}

test('Main refresh discovery yields before reading installations and publishes one complete timer roster', async () => {
  const f = fixture()
  try {
    const pending = f.scheduler.sync()
    assert.deepEqual(f.reads, [], 'Discovery must return control before reading the roster')
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.deepEqual(f.reads, [0], 'One installation is read before the next turn')
    assert.equal(f.timers.size, 0, 'Partial discovery must not arm a timer')
    await pending
    assert.deepEqual(f.reads, [0, 1, 2]); assert.equal(f.timers.size, 1); assert.deepEqual(f.errors, [])
  } finally { await f.scheduler.stop() }
})

test('stopping during discovery prevents later reads and publication, then explicit sync works', async () => {
  const f = fixture()
  try {
    const pending = f.scheduler.sync()
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.deepEqual(f.reads, [0])
    await f.scheduler.stop()
    await pending
    assert.deepEqual(f.reads, [0], 'Stopping must prevent discovery from reading another installation')
    assert.equal(f.timers.size, 0, 'A stopped partial scan must not publish a timer')

    await f.scheduler.sync()
    assert.deepEqual(f.reads, [0, 0, 1, 2], 'A later explicit sync must perform a fresh full discovery')
    assert.equal(f.timers.size, 1)
  } finally { await f.scheduler.stop() }
})

test('a newer sync with no enabled installs cancels the pending roster', async () => {
  const f = fixture()
  try {
    const pending = f.scheduler.sync()
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.deepEqual(f.reads, [0])
    f.disable()
    await f.scheduler.sync()
    await pending
    assert.deepEqual(f.reads, [0, 0, 1, 2], 'Only the newer full scan must read the remaining installs')
    assert.equal(f.timers.size, 0, 'The disabled roster must leave no timer from the old scan')
  } finally { await f.scheduler.stop() }
})

test('a namespace failure in a later batch does not publish a partial timer roster', async () => {
  const f = fixture()
  f.invalidate(1)
  try {
    await f.scheduler.sync()
    assert.deepEqual(f.reads, [0, 1])
    assert.equal(f.timers.size, 0, 'A failed scan must not publish timers for earlier batches')
    assert.deepEqual(f.errors, ['An extension command could not refresh. Review the installed extension and try again.'])
  } finally { await f.scheduler.stop() }
})

test('a synchronous run authenticates and persists its target while full discovery restarts', async () => {
  const f = fixture()
  try {
    const pending = f.scheduler.sync()
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.deepEqual(f.reads, [0])

    const finish = f.scheduler.recordRun({ install: f.installs[2]!, command: 'menu', digest: '2'.repeat(64), launch: { launchType: 'userInitiated', arguments: {} } })
    assert.equal(typeof finish, 'function', 'The actual run receives its completion writer synchronously')
    assert.equal(f.saved[2]!.refresh?.lastRun, 100_000, 'The run start is persisted before recordRun returns')
    assert.equal(f.saved[0]!.refresh, undefined, 'Targeted authentication must not persist run history on another install')
    assert.deepEqual(f.reads, [0, 2, 2], 'Actual-start authentication must not rescan unrelated installations')
    finish?.()

    await pending
    const deadline = Date.now() + 1000
    while (f.timers.size === 0 && Date.now() < deadline) {
      await new Promise<void>(resolve => setImmediate(resolve))
    }
    assert.ok(f.reads.includes(1) && f.reads.includes(2), `The full discovery restarted after targeted reconciliation: ${f.reads}`)
    assert.equal(f.timers.size, 1, `The restarted full roster publishes as one timer: ${f.reads}`)
  } finally { await f.scheduler.stop() }
})

test('replacing the owner or quitting during a paused scan prevents late publication', async t => {
  for (const change of ['catalog replacement', 'command owner replacement', 'quit'] as const) {
    await t.test(change, async () => {
      const f = fixture()
      try {
        const pending = f.scheduler.sync()
        await new Promise<void>(resolve => setImmediate(resolve))
        assert.deepEqual(f.reads, [0])
        if (change === 'catalog replacement') f.context.userRaycastCatalog = { ...f.context.userRaycastCatalog }
        else if (change === 'command owner replacement') f.context.userRaycast = { ...f.context.userRaycast }
        else f.context.quitting = true
        await pending
        assert.deepEqual(f.reads, [0], 'The stale scan must not continue after its owner is no longer current')
        assert.equal(f.timers.size, 0, 'A stale scan must not publish its partial roster')
      } finally { await f.scheduler.stop() }
    })
  }
})
