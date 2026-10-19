import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { UserRaycastMenuRefreshScheduler } from '../src/user-raycast-menu-refresh-scheduler.ts'
import type { UserRaycastInstall } from '../src/user-raycast-install.ts'
import type { UserRaycastNoViewRefresh } from '../src/user-raycast-no-view-refresh.ts'
import type { UserRaycastSavedMenu } from '../src/user-raycast-menu-state.ts'
import { UserRaycastCommandLaunchError } from '../src/user-raycast-launch.ts'

function fixture(options: { menu?: boolean; opted?: boolean; failNotification?: boolean } = {}) {
  let now = 100_000, enabled = true, blocked = false, peak = 0
  let saved: UserRaycastNoViewRefresh = { command: 'daily', digest: 'a'.repeat(64), enabled: options.opted !== false, revision: randomUUID(), failures: 0,
    launch: { launchType: 'userInitiated', arguments: {}, launchContext: { source: 'Captured' } } }
  let menu: UserRaycastSavedMenu = { command: 'menu', digest: saved.digest, launch: { launchType: 'userInitiated', arguments: {} } }
  const timers = new Map<unknown, { at: number; run: () => void }>(), errors: unknown[] = [], changes: UserRaycastNoViewRefresh[] = []
  const calls: Array<{ kind: 'menu' | 'no-view'; signal: AbortSignal; started: () => void; outcome: ReturnType<typeof Promise.withResolvers<void>> }> = []
  const install = {
    sameInstallation: (other: unknown) => other === install,
    menuRecords: () => enabled && options.menu ? [menu] : [],
    noViewRefreshRecords: () => enabled && saved.enabled ? [{ record: saved, interval: 60_000 }] : [],
    noViewRefresh: () => ({ record: saved, interval: 60_000 }),
    prepareCommandLaunch: (command: string) => ({ candidate: { command, digest: saved.digest, extensionId: 'fixture', mode: command === 'menu' ? 'menu-bar' : 'no-view' }, launch: command === 'menu' ? menu.launch : saved.launch, interval: command === 'menu' ? 10_000 : 60_000 }),
    updateMenuRefresh: (_command: string, _digest: string, _launch: unknown, refresh: NonNullable<UserRaycastSavedMenu['refresh']>) => { menu = { ...menu, refresh } },
    beginNoViewRefresh: (_command: string, _digest: string, revision: string, lastRun: number) => {
      if (!enabled || !saved.enabled || saved.revision !== revision) throw new UserRaycastCommandLaunchError('cancelled')
      saved = { ...saved, revision: randomUUID(), lastRun }; return saved
    },
    recordNoViewManualRun: (_command: string, _digest: string, launch: NonNullable<UserRaycastNoViewRefresh['launch']>, lastRun: number) => { saved = { ...saved, revision: randomUUID(), lastRun, launch }; return saved },
    finishNoViewRefresh: (_command: string, _digest: string, revision: string, failed: boolean) => {
      if (!enabled || saved.revision !== revision) return false
      const { lastError: _lastError, ...retained } = saved
      saved = { ...retained, revision: randomUUID(), failures: failed ? Math.min(16, saved.failures + 1) : 0, ...(failed ? { lastError: 'The background refresh failed. Try again later.' } : {}) }; return true
    },
  } as unknown as UserRaycastInstall
  const run = (kind: 'menu' | 'no-view', signal: AbortSignal, started: () => void) => { const outcome = Promise.withResolvers<void>(); calls.push({ kind, signal, started, outcome }); return outcome.promise }
  const scheduler = new UserRaycastMenuRefreshScheduler({ commands: () => [...(options.menu ? [{ id: 'fixture', install, saved: menu }] : []), { id: 'fixture', install, saved, kind: 'no-view' }],
    run: (_install, _saved, signal, started) => run('menu', signal, started), runNoView: (_install, _saved, signal, started) => run('no-view', signal, started),
    blocked: () => blocked, now: () => now, setTimer: (run, ms) => { const key = {}; timers.set(key, { at: now + ms, run }); peak = Math.max(peak, timers.size); return key }, clearTimer: key => { timers.delete(key) }, onError: error => errors.push(error),
    onNoViewChange: () => { changes.push(saved); if (options.failNotification) throw Error('The status observer is unavailable') },
  })
  const flush = () => new Promise<void>(resolve => setImmediate(resolve))
  const tick = async (ms: number) => { now += ms; for (const [key, timer] of [...timers]) if (timer.at <= now) { timers.delete(key); timer.run() }; await flush() }
  const settle = async (index = calls.length - 1, error?: Error) => { if (index >= 0) { if (error) calls[index]!.outcome.reject(error); else calls[index]!.outcome.resolve() }; await flush() }
  return { scheduler, timers, calls, errors, changes, tick, settle, saved: () => saved, menu: () => menu, peak: () => peak, now: () => now, install,
    block: (value: boolean) => { blocked = value }, disable: () => { enabled = false }, choose: (value: boolean) => { saved = { ...saved, enabled: value, revision: randomUUID() } },
  }
}

test('refresh status observations follow persisted success and failure without firing for discovery', async () => {
  const f = fixture(); f.scheduler.sync(); assert.equal(f.changes.length, 0)
  try {
    await f.tick(61_000); f.calls[0]!.started(); assert.equal(f.changes.length, 0)
    await f.settle(0, Error('Private Failure'))
    assert.equal(f.changes.length, 1); assert.equal(f.changes[0]!.failures, 1); assert.match(f.changes[0]!.lastError!, /background refresh failed/)
    await f.tick(121_000); f.calls[1]!.started(); await f.settle(1)
    assert.equal(f.changes.length, 2); assert.equal(f.changes[1]!.failures, 0); assert.equal(f.changes[1]!.lastError, undefined)
    assert.equal(f.peak(), 1)
  } finally { await f.settle(); await f.scheduler.stop() }
})

test('manual opt-in and its one-shot outcome publish status even if the observer fails', async () => {
  const f = fixture({ failNotification: true }); f.scheduler.sync()
  try {
    const finish = f.scheduler.recordNoViewRun({ install: f.install, command: 'daily', digest: f.saved().digest, launch: f.saved().launch! })
    assert.equal(f.changes.length, 1); assert.equal(f.changes[0]!.lastRun, f.now())
    finish(Error('Private Failure')); finish()
    assert.equal(f.changes.length, 2); assert.equal(f.changes[1]!.failures, 1); assert.equal(f.timers.size, 1)
    assert.equal(f.calls.length, 0); assert.equal(f.errors.length, 2)
  } finally { await f.scheduler.stop() }
})

test('the existing timer admits an opted-in no-view command only at its deadline and records actual admission', async () => {
  const absent = fixture({ opted: false }); absent.scheduler.sync(); assert.equal(absent.timers.size, 0); await absent.scheduler.stop()
  const f = fixture(); f.scheduler.sync()
  try {
    assert.equal(f.timers.size, 1, 'The opted-in no-view command participates in the existing timer')
    await f.tick(60_000); assert.equal(f.calls.length, 0)
    await f.tick(1000); assert.equal(f.calls.length, 1); assert.equal(f.calls[0]!.kind, 'no-view'); assert.equal(f.saved().lastRun, undefined)
    f.calls[0]!.started(); assert.equal(f.saved().lastRun, 161_000)
    assert.equal(f.saved().launch!.launchType, 'userInitiated'); assert.deepEqual(f.saved().launch!.launchContext, { source: 'Captured' })
    await f.settle(); assert.equal(f.saved().failures, 0); assert.equal(f.timers.size, 1)
    await f.tick(1000); assert.equal(f.calls.length, 1); assert.equal(f.peak(), 1); assert.deepEqual(f.errors, [])
  } finally { await f.settle(); await f.scheduler.stop() }
})

test('menus and no-view commands share one timer and one flight through full retirement', async () => {
  const f = fixture({ menu: true }); f.scheduler.sync()
  try {
    await f.tick(11_000); assert.deepEqual(f.calls.map(call => call.kind), ['menu']); f.calls[0]!.started()
    await f.tick(50_000); assert.equal(f.calls.length, 1); assert.equal(f.timers.size, 0)
    await f.settle(0); await f.tick(1)
    assert.deepEqual(f.calls.map(call => call.kind), ['menu', 'no-view']); f.calls[1]!.started()
    assert.equal(f.timers.size, 1, 'The same timer now owns the no-view deadline')
    await f.tick(1000); assert.equal(f.calls.length, 2)
    await f.settle(1); assert.equal(f.peak(), 1); assert.deepEqual(f.errors, [])
  } finally { await f.settle(); await f.scheduler.stop() }
})

test('no-view failures back off and a successful retry clears the generic error', async () => {
  const f = fixture(); f.scheduler.sync()
  try {
    await f.tick(61_000); f.calls[0]!.started(); await f.settle(0, Error('Private Diagnostic /not/for/rows'))
    assert.equal(f.saved().lastRun, 161_000); assert.equal(f.saved().failures, 1)
    assert.equal(f.saved().lastError, 'The background refresh failed. Try again later.')
    await f.tick(120_000); assert.equal(f.calls.length, 1)
    await f.tick(1000); assert.equal(f.calls.length, 2); f.calls[1]!.started(); await f.settle(1)
    assert.equal(f.saved().failures, 0); assert.equal(f.saved().lastError, undefined); assert.equal(f.peak(), 1)
  } finally { await f.settle(); await f.scheduler.stop() }
})

test('a newer manual admission consumes a queued no-view tick and its one-shot history', async () => {
  const f = fixture(); f.scheduler.sync()
  try {
    await f.tick(61_000); const queued = f.calls[0]!
    const finish = f.scheduler.recordNoViewRun({ install: f.install, command: 'daily', digest: f.saved().digest, launch: f.saved().launch! })
    assert.equal(queued.signal.aborted, true)
    assert.throws(() => queued.started(), error => (error as { code?: string }).code === 'cancelled')
    finish(); const success = f.saved(); finish(Error('Replayed Outcome'))
    assert.deepEqual(f.saved(), success)
    await f.settle(0, new UserRaycastCommandLaunchError('cancelled'))
    assert.deepEqual(f.saved(), success); assert.equal(f.saved().lastRun, 161_000); assert.equal(f.saved().failures, 0)
  } finally { await f.settle(); await f.scheduler.stop() }
})

test('explicit off aborts a running no-view flight without rewriting its choice or replaying work', async () => {
  const f = fixture(); f.scheduler.sync()
  try {
    await f.tick(61_000); f.calls[0]!.started()
    f.choose(false); const off = f.saved(); f.scheduler.sync()
    assert.equal(f.calls[0]!.signal.aborted, true); assert.equal(f.timers.size, 0)
    await f.tick(1_000_000); assert.equal(f.calls.length, 1)
    await f.settle(0, new UserRaycastCommandLaunchError('cancelled'))
    assert.deepEqual(f.saved(), off); assert.equal(f.timers.size, 0); assert.deepEqual(f.errors, [])
  } finally { await f.settle(); await f.scheduler.stop() }
})

test('a no-view deadline aborts its run and counts a late successful return as timeout after cleanup', async () => {
  const f = fixture(); f.scheduler.sync()
  try {
    await f.tick(61_000); f.calls[0]!.started(); await f.tick(55_000)
    assert.equal(f.calls[0]!.signal.aborted, true); assert.equal(f.saved().failures, 0, 'Outcome waits for full retirement')
    assert.equal(f.timers.size, 0); await f.tick(1_000_000); assert.equal(f.calls.length, 1)
    await f.settle(0)
    assert.equal(f.saved().failures, 1, 'Deadline wins over a delayed successful completion')
    assert.match(f.saved().lastError!, /background refresh failed/i); assert.equal(f.errors.length, 1)
    await f.tick(1000); assert.equal(f.calls.length, 1, 'No catch-up run after held cleanup')
    assert.equal(f.peak(), 1)
  } finally { await f.settle(); await f.scheduler.stop() }
})

test('sleep coalesces missed no-view periods and shutdown waits for the only pending flight', async () => {
  const f = fixture(); f.scheduler.sync()
  await f.tick(1_000_000); assert.equal(f.calls.length, 0); await f.tick(1000); assert.equal(f.calls.length, 1)
  f.calls[0]!.started()
  let stopped = false
  const stopping = f.scheduler.stop().then(() => { stopped = true })
  try {
    assert.equal(f.calls[0]!.signal.aborted, true); assert.equal(stopped, false); assert.equal(f.timers.size, 0)
    await f.settle(0, new UserRaycastCommandLaunchError('cancelled')); await stopping
    assert.equal(stopped, true); await f.tick(1_000_000); assert.equal(f.calls.length, 1)
  } finally { await f.settle(); await stopping }
})

test('no-view inventory exceeds the menu count bound and authenticates each installation once per reconciliation', async () => {
  const records = Array.from({ length: 65 }, (_, index) => ({ record: { command: 'command' + index, digest: 'a'.repeat(64), enabled: true, revision: randomUUID(), failures: 0, launch: { launchType: 'userInitiated' as const, arguments: {} } }, interval: 60_000 }))
  let reads = 0
  const install = { noViewRefreshRecords: () => { reads++; return records }, sameInstallation: (other: unknown) => other === install } as unknown as UserRaycastInstall
  const timers = new Set<unknown>(), errors: unknown[] = []
  const scheduler = new UserRaycastMenuRefreshScheduler({ commands: () => records.map(({ record: saved }) => ({ id: 'many', install, saved, kind: 'no-view' })),
    blocked: () => false, run: async () => { throw Error('No menu command exists') }, runNoView: async () => { throw Error('Not due') }, now: () => 100_000,
    setTimer: () => { const key = {}; timers.add(key); return key }, clearTimer: key => { timers.delete(key) }, onError: error => errors.push(error),
  })
  try {
    scheduler.sync(); assert.equal(reads, 1); assert.equal(timers.size, 1); assert.deepEqual(errors, [])
    scheduler.sync(); assert.equal(reads, 2); assert.equal(timers.size, 1); assert.deepEqual(errors, [])
  } finally { await scheduler.stop(); assert.equal(timers.size, 0) }
})
