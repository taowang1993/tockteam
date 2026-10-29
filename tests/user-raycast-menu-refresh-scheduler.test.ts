import assert from 'node:assert/strict'
import { test } from 'node:test'
import { UserRaycastMenuRefreshScheduler } from '../src/user-raycast-menu-refresh-scheduler.ts'
import type { UserRaycastInstall } from '../src/user-raycast-install.ts'
import type { UserRaycastSavedMenu } from '../src/user-raycast-menu-state.ts'
import { UserRaycastCommandLaunchError } from '../src/user-raycast-launch.ts'

function fixture(interval: number | null = 10_000, refresh?: UserRaycastSavedMenu['refresh'], discoveryAdvance = 0) {
  let now = 100_000, enabled = true, invalidPeer = false, calls = 0, peakTimers = 0, started: (() => void) | undefined
  let saved: UserRaycastSavedMenu = { command: 'menu', digest: 'a'.repeat(64), launch: { launchType: 'userInitiated', arguments: {}, launchContext: { source: 'Explicit' } }, ...(refresh ? { refresh } : {}) }
  const timers = new Map<unknown, { at: number; run: () => void }>(), errors: unknown[] = []
  const install = { sameInstallation: (other: unknown) => other === install, menuRecords: () => enabled ? [saved] : [],
    prepareCommandLaunch: () => ({ candidate: { command: saved.command, digest: saved.digest, extensionId: 'fixture', mode: 'menu-bar' }, launch: saved.launch, interval: interval ?? undefined }),
    updateMenuRefresh: (_command: string, _digest: string, _launch: unknown, refresh: NonNullable<UserRaycastSavedMenu['refresh']>) => { saved = { ...saved, refresh } },
  } as unknown as UserRaycastInstall
  let outcome = Promise.withResolvers<void>(), signal: AbortSignal | undefined, blocked = false
  const runObserved = Promise.withResolvers<void>()
  const badInstall = { menuRecords: () => { throw Error('Unreadable Peer State') } } as unknown as UserRaycastInstall
  const scheduler = new UserRaycastMenuRefreshScheduler({ commands: only => {
    const commands = enabled ? [{ id: 'fixture', install, saved }, ...(invalidPeer ? [{ id: 'invalid', install: badInstall, saved }] : [])] : []
    if (!discoveryAdvance || only) return commands
    return (function* () { now += discoveryAdvance; yield commands })()
  }, blocked: () => blocked,
    now: () => now, setTimer: (run, ms) => { const key = {}; timers.set(key, { at: now + ms, run }); peakTimers = Math.max(peakTimers, timers.size); return key }, clearTimer: key => { timers.delete(key) },
    run: (_install, _saved, current, begin) => { calls++; runObserved.resolve(); signal = current; started = begin; return outcome.promise }, onError: error => errors.push(error),
  })
  const tick = async (milliseconds: number) => { now += milliseconds; for (const [key, timer] of [...timers]) if (timer.at <= now) { timers.delete(key); timer.run() }; await new Promise<void>(resolve => setImmediate(resolve)) }
  return { scheduler, tick, timers, errors, runObserved: runObserved.promise, calls: () => calls, saved: () => saved, peakTimers: () => peakTimers, begin: () => { assert.ok(started); started() },
    finish: async (error?: Error) => { if (error) outcome.reject(error); else outcome.resolve(); await new Promise<void>(resolve => setImmediate(resolve)); outcome = Promise.withResolvers<void>() },
    disable: () => { enabled = false }, invalidPeer: () => { invalidPeer = true }, signal: () => signal, block: (value: boolean) => { blocked = value }, manual: () => scheduler.recordRun({ install, command: saved.command, digest: saved.digest, launch: saved.launch }) }
}

test('only opted-in interval menus arm one timer and the run waits for its actual start and completion', async () => {
  const absent = fixture(null); absent.scheduler.sync(); assert.equal(absent.timers.size, 0); await absent.scheduler.stop()
  const f = fixture(); f.scheduler.sync(); f.scheduler.sync(); assert.equal(f.timers.size, 1)
  try {
    await f.tick(10_000); assert.equal(f.calls(), 0)
    await f.tick(1000); assert.equal(f.calls(), 1); assert.equal(f.saved().refresh, undefined, 'Queued work is not a run')
    f.begin(); assert.equal(f.saved().refresh!.lastRun, 111_000)
    await f.tick(500_000); assert.equal(f.calls(), 1); assert.equal(f.timers.size, 0)
    await f.finish(); assert.equal(f.saved().refresh!.failures, 0); assert.equal(f.timers.size, 1)
    await f.tick(1000); assert.equal(f.calls(), 1, 'No missed interval replay after a long run')
    assert.equal(f.peakTimers(), 1); assert.deepEqual(f.errors, [])
  } finally { await f.finish(); await f.scheduler.stop() }
})

test('failed refreshes keep their start time, back off, and clear failure state after a successful retry', async () => {
  const f = fixture(); f.scheduler.sync()
  try {
    await f.tick(11_000); f.begin(); await f.finish(Error('Private Diagnostic /do/not/expose'))
    assert.deepEqual(f.saved().refresh, { lastRun: 111_000, failures: 1, lastError: 'The menu refresh failed. Try again later.' })
    await f.tick(20_000); assert.equal(f.calls(), 1)
    await f.tick(1000); assert.equal(f.calls(), 2); f.begin(); await f.finish()
    assert.deepEqual(f.saved().refresh, { lastRun: 132_000, failures: 0 })
  } finally { await f.finish(); await f.scheduler.stop() }
})

test('disable cancels queued work, and stop cancels its only timer without replaying work', async () => {
  const f = fixture(); f.scheduler.sync(); await f.tick(11_000)
  f.disable(); f.scheduler.sync(); assert.equal(f.signal()!.aborted, true)
  const stopped = f.scheduler.stop(); await f.finish(); await stopped
  assert.equal(f.saved().refresh, undefined); assert.equal(f.timers.size, 0)
  await f.tick(1_000_000); assert.equal(f.calls(), 1)
})

test('blocked work waits without running or replacing the pending explicit context', async () => {
  const f = fixture(); f.block(true); f.scheduler.sync(); await f.tick(11_000)
  try {
    assert.equal(f.calls(), 0); assert.equal(f.timers.size, 1)
    f.block(false); await f.tick(1000); assert.equal(f.calls(), 1); f.begin()
    assert.deepEqual(f.saved().launch.launchContext, { source: 'Explicit' }); await f.finish()
  } finally { await f.finish(); await f.scheduler.stop() }
})

test('a real manual run consumes a refresh tick that was waiting in the owner lane', async () => {
  const f = fixture(); f.scheduler.sync(); await f.tick(11_000); assert.equal(f.calls(), 1)
  try {
    await f.tick(1000); const finishManual = f.manual(); assert.ok(finishManual)
    assert.throws(() => f.begin(), error => error instanceof UserRaycastCommandLaunchError && error.code === 'cancelled')
    finishManual(); await f.finish(new UserRaycastCommandLaunchError('cancelled'))
    assert.deepEqual(f.saved().refresh, { lastRun: 112_000, failures: 0 }); assert.deepEqual(f.errors, [])
    await f.tick(9000); assert.equal(f.calls(), 1)
  } finally { await f.finish(); await f.scheduler.stop() }
})

test('cold refresh history retains the last-run basis and failure delay', async () => {
  const f = fixture(10_000, { lastRun: 99_000, failures: 2, lastError: 'Previous Failure' }); f.scheduler.sync()
  try {
    await f.tick(39_000); assert.equal(f.calls(), 0)
    await f.tick(1000); assert.equal(f.calls(), 1); f.begin(); await f.finish()
    assert.deepEqual(f.saved().refresh, { lastRun: 140_000, failures: 0 })
  } finally { await f.finish(); await f.scheduler.stop() }
})

test('waking far past the deadline phases one run and never replays missed periods', async () => {
  const f = fixture(); f.scheduler.sync()
  try {
    await f.tick(1_000_000); assert.equal(f.calls(), 0); assert.equal(f.timers.size, 1)
    await f.tick(1000); assert.equal(f.calls(), 1); f.begin()
    await f.tick(1_000_000); assert.equal(f.calls(), 1); await f.finish()
    assert.equal(f.timers.size, 1); assert.equal(f.peakTimers(), 1)
  } finally { await f.finish(); await f.scheduler.stop() }
})

test('long declared periods use bounded timer chunks without an early refresh', async () => {
  const f = fixture(365 * 86_400_000); f.scheduler.sync()
  assert.equal([...f.timers.values()][0]!.at - 100_000, 2_147_483_647)
  await f.tick(2_147_483_647); assert.equal(f.calls(), 0); assert.equal(f.timers.size, 1)
  await f.scheduler.stop()
})

test('one unreadable installation cannot cancel a healthy menu refresh timer', async () => {
  const f = fixture(); f.invalidPeer(); f.scheduler.sync()
  try {
    assert.equal(f.timers.size, 1)
    await f.tick(11_000); assert.equal(f.calls(), 1); f.begin(); await f.finish()
    assert.equal(f.timers.size, 1); assert.ok(f.errors.length > 0)
  } finally { await f.finish(); await f.scheduler.stop() }
})

test('a due refresh still starts when its own discovery takes longer than the late-wake threshold', { timeout: 3000 }, async () => {
  const f = fixture(10_000, undefined, 2000)
  await f.scheduler.sync()
  let deadline: ReturnType<typeof setTimeout> | undefined
  try {
    await f.tick(11_000)
    await Promise.race([f.runObserved, new Promise((_, reject) => { deadline = setTimeout(() => reject(Error('Due refresh was deferred by its own discovery')), 1000) })])
    assert.equal(f.calls(), 1)
    f.begin(); assert.equal(f.saved().refresh?.lastRun, 115_000)
  } finally { clearTimeout(deadline); await f.finish(); await f.scheduler.stop() }
})
