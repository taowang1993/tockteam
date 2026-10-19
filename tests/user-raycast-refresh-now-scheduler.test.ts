import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import type { UserRaycastNoViewRefreshTarget } from '../src/user-raycast-no-view-refresh.ts'
import { UserRaycastMenuRefreshScheduler } from '../src/user-raycast-menu-refresh-scheduler.ts'
import { UserRaycastCommandLaunchError } from '../src/user-raycast-launch.ts'

type RunCall = {
  kind: 'scheduled' | 'once'
  signal: AbortSignal
  started: () => void
  target?: UserRaycastNoViewRefreshTarget
  completion: ReturnType<typeof Promise.withResolvers<void>>
  returned: boolean
}

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-refresh-now-scheduler-'))
  const identity = lstatSync(root)
  const source = join(root, 'source'), installPath = join(root, 'install')
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'refresh-now-scheduler-fixture', title: 'Refresh Now Scheduler Fixture', commands: [
    { name: 'daily', mode: 'no-view', interval: '1m' },
  ] }))
  writeFileSync(join(source, 'daily.js'), 'throw new Error("Refresh scheduler fixture command stays inert")')
  const install = new UserRaycastInstall(installPath)
  const selected = install.prepare(source, 'daily')
  install.approve(selected.digest)
  install.enable()
  t.diagnostic(`Owned refresh-now scheduler fixture: ${JSON.stringify({ path: root, dev: identity.dev, ino: identity.ino })}`)
  t.after(() => {
    const current = lstatSync(root)
    assert.equal(current.dev, identity.dev)
    assert.equal(current.ino, identity.ino)
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false)
    t.diagnostic(`Removed refresh-now scheduler fixture: ${root}`)
  })
  return { root, source, installPath, install, selected }
}

function schedulerFixture(t: TestContext, f: ReturnType<typeof fixture>, options: { autoStart?: boolean; blocked?: boolean } = {}) {
  let now = 100_000, blocked = options.blocked ?? false
  const timers = new Map<unknown, { at: number; run: () => void }>(), calls: RunCall[] = [], errors: unknown[] = []
  const flush = async (): Promise<void> => { await new Promise<void>(resolve => setImmediate(resolve)) }
  const run = (kind: RunCall['kind'], signal: AbortSignal, started: () => void, target?: UserRaycastNoViewRefreshTarget): Promise<void> => {
    const completion = Promise.withResolvers<void>()
    const call: RunCall = { kind, signal, started, ...(target ? { target } : {}), completion, returned: false }
    calls.push(call)
    if (options.autoStart !== false) started()
    return completion.promise.finally(() => { call.returned = true })
  }
  const scheduler = new UserRaycastMenuRefreshScheduler({
    commands: () => f.install.noViewRefreshRecords().map(({ record }) => ({ id: 'fixture', install: f.install, saved: record, kind: 'no-view' as const })),
    blocked: () => blocked,
    run: async () => { throw Error('No menu command exists in this fixture') },
    runNoView: (_install, _saved, signal, started) => run('scheduled', signal, started),
    runNoViewOnce: (_install, target, signal, started) => run('once', signal, started, target),
    now: () => now,
    setTimer: (callback, delay) => { const key = {}; timers.set(key, { at: now + delay, run: callback }); return key },
    clearTimer: key => { timers.delete(key) },
    onError: error => errors.push(error),
  })
  t.after(async () => { calls.forEach(call => call.completion.resolve()); await scheduler.stop() })
  const callAt = async (index: number): Promise<RunCall> => {
    const deadline = Date.now() + 5000
    while (!calls[index]) { if (Date.now() >= deadline) throw Error(`Timed out waiting for runner call ${index}`); await flush() }
    return calls[index]!
  }
  const settle = async (call: RunCall, error?: Error): Promise<void> => {
    if (error) call.completion.reject(error); else call.completion.resolve()
    await flush(); await flush()
  }
  const advance = async (milliseconds: number): Promise<void> => {
    now += milliseconds
    for (const [key, timer] of [...timers]) if (timer.at <= now) { timers.delete(key); timer.run() }
    await flush()
  }
  const advanceToNextTimer = async (): Promise<number> => {
    const at = Math.min(...[...timers.values()].map(timer => timer.at))
    assert.ok(Number.isFinite(at), 'The scheduler has an owned timer')
    await advance(at - now)
    return at
  }
  return { scheduler, timers, calls, errors, now: () => now, blocked: (value: boolean) => { blocked = value }, flush, callAt, settle, advance, advanceToNextTimer }
}

test('refreshNow writes history only at actual one-shot start and resolves while the runner is still retiring', { timeout: 15000 }, async t => {
  const f = fixture(t)
  const h = schedulerFixture(t, f, { autoStart: false })
  const scheduler = h.scheduler

  try {
    scheduler.sync()
    const refresh = scheduler.refreshNow('fixture', f.install, 'daily', f.selected.digest, () => true)
    const call = await h.callAt(0)
    assert.equal(call.kind, 'once')
    assert.deepEqual(f.install.noViewRefresh('daily', f.selected.digest), { interval: 60_000 }, 'queueing is not a start')
    assert.ok(call.target)
    call.started()
    await refresh
    const runner = call
    const saved = f.install.noViewRefresh('daily', f.selected.digest).record
    assert.ok(saved)
    assert.equal(saved.lastRun, h.now(), 'the one-shot records its actual admission time')
    assert.equal(saved.enabled, false, 'a cold one-shot does not opt in')
    assert.equal(saved.defaultChoice, true)
    assert.equal(runner.returned, false, 'the promise resolves at start while the runner remains pending')
    assert.equal(runner.signal.aborted, false)
    assert.equal(h.timers.size, 1, 'Only the active-flight deadline is armed')
    scheduler.sync()
    assert.equal(runner.signal.aborted, false, 'reconciling an Off one-shot does not cancel it')
    await assert.rejects(scheduler.refreshNow('fixture', f.install, 'daily', f.selected.digest, () => true), /busy/i)
    assert.equal(h.calls.length, 1, 'A second one-shot cannot overlap the first')
    await h.settle(call)
    await scheduler.stop()
    assert.equal(h.timers.size, 0, 'A cold one-shot does not leave an interval timer')
    assert.equal(f.install.noViewRefresh('daily', f.selected.digest).record?.failures, 0)
  } finally {
    h.calls.forEach(call => call.completion.resolve())
    await scheduler.stop()
  }
})

test('cold and explicit Off one-shots retain their choice through either outcome without recurring work', { timeout: 15000 }, async t => {
  for (const choice of ['cold', 'off'] as const) for (const failed of [false, true]) {
    const f = fixture(t)
    if (choice === 'off') f.install.setNoViewRefresh('daily', f.selected.digest, false)
    const h = schedulerFixture(t, f)
    try {
      h.scheduler.sync()
      assert.equal(h.timers.size, 0)
      const request = h.scheduler.refreshNow('fixture', f.install, 'daily', f.selected.digest, () => true)
      const call = await h.callAt(0)
      assert.equal(call.kind, 'once')
      await request
      const first = f.install.noViewRefresh('daily', f.selected.digest).record!
      assert.equal(first.enabled, false)
      assert.equal(first.lastRun, h.now())
      assert.equal(first.defaultChoice, choice === 'cold' ? true : undefined)
      await h.settle(call, failed ? Error('Private one-shot diagnostic') : undefined)
      await h.scheduler.stop()
      const final = f.install.noViewRefresh('daily', f.selected.digest).record!
      assert.equal(final.enabled, false)
      assert.equal(final.defaultChoice, choice === 'cold' ? true : undefined)
      assert.equal(final.failures, failed ? 1 : 0)
      assert.equal(final.lastError, failed ? 'The background refresh failed. Try again later.' : undefined)
      assert.equal(h.timers.size, 0)
      assert.deepEqual(h.errors.length, failed ? 1 : 0)
    } finally {
      h.calls.forEach(call => call.completion.resolve())
      await h.scheduler.stop()
    }
  }
})

test('an existing On choice schedules again from actual one-shot start and scheduled work blocks refreshNow', { timeout: 15000 }, async t => {
  const f = fixture(t)
  f.install.setNoViewRefresh('daily', f.selected.digest, true)
  const h = schedulerFixture(t, f)
  try {
    h.scheduler.sync()
    assert.equal(h.timers.size, 1)
    await h.advanceToNextTimer()
    const scheduled = await h.callAt(0)
    assert.equal(scheduled.kind, 'scheduled')
    assert.equal(f.install.noViewRefresh('daily', f.selected.digest).record?.lastRun, h.now(), 'the admitted scheduled callback records actual start')
    await assert.rejects(h.scheduler.refreshNow('fixture', f.install, 'daily', f.selected.digest, () => true), /busy/i)
    await h.settle(scheduled)
    await h.scheduler.stop()
    const finished = f.install.noViewRefresh('daily', f.selected.digest).record!
    assert.equal(finished.enabled, true)
    assert.equal(finished.defaultChoice, undefined)
    assert.ok(finished.lastRun && finished.lastRun > 100_000)
    assert.equal(h.timers.size, 0)
  } finally {
    h.calls.forEach(call => call.completion.resolve())
    await h.scheduler.stop()
  }
})

test('a blocked, inactive, or unavailable runner refuses before creating run history', async t => {
  const f = fixture(t)
  const h = schedulerFixture(t, f, { blocked: true })
  try {
    await assert.rejects(h.scheduler.refreshNow('fixture', f.install, 'daily', f.selected.digest, () => true), /busy/i)
    h.scheduler.sync()
    await assert.rejects(h.scheduler.refreshNow('fixture', f.install, 'daily', f.selected.digest, () => true), /busy/i)
    assert.equal(h.calls.length, 0)
    assert.deepEqual(f.install.noViewRefresh('daily', f.selected.digest), { interval: 60_000 })
    assert.equal(h.timers.size, 0)
  } finally { await h.scheduler.stop() }

  const unavailable = fixture(t)
  const noRunner = new UserRaycastMenuRefreshScheduler({ commands: () => [], blocked: () => false, run: async () => {} })
  noRunner.sync()
  try {
    await assert.rejects(noRunner.refreshNow('fixture', unavailable.install, 'daily', unavailable.selected.digest, () => true), /busy/i)
    assert.equal(existsSync(join(unavailable.installPath, 'state')), false)
  } finally { await noRunner.stop() }
})

test('currentness lost before the started callback rejects without writing one-shot history', { timeout: 15000 }, async t => {
  const f = fixture(t), h = schedulerFixture(t, f, { autoStart: false })
  let current = true
  try {
    h.scheduler.sync()
    const request = h.scheduler.refreshNow('fixture', f.install, 'daily', f.selected.digest, () => current)
    void request.catch(() => {})
    const call = await h.callAt(0)
    current = false
    assert.throws(call.started, error => error instanceof UserRaycastCommandLaunchError && error.code === 'cancelled')
    await h.settle(call)
    await assert.rejects(request, error => error instanceof UserRaycastCommandLaunchError && error.code === 'cancelled')
    await h.scheduler.stop()
    assert.equal(existsSync(join(f.installPath, 'state')), false)
    assert.deepEqual(h.errors, [])
  } finally {
    h.calls.forEach(call => call.completion.resolve())
    await h.scheduler.stop()
  }
})

test('owner checks refuse stale admission, deferred start and reentrant loss before acknowledgement', async t => {
  for (const stage of ['admission', 'deferred', 'acknowledgement'] as const) {
    const f = fixture(t)
    let current = stage !== 'admission', imports = 0
    const scheduler = new UserRaycastMenuRefreshScheduler({ commands: () => [], blocked: () => false, run: async () => {},
      runNoViewOnce: async (_install, _target, _signal, started) => { started(); imports++ },
      onNoViewChange: () => { if (stage === 'acknowledgement') current = false },
    })
    try {
      scheduler.sync()
      const request = scheduler.refreshNow('fixture', f.install, 'daily', f.selected.digest, () => current)
      if (stage === 'deferred') current = false
      await assert.rejects(request, error => error instanceof UserRaycastCommandLaunchError && error.code === 'cancelled')
      await scheduler.stop()
      assert.equal(imports, 0, `${stage} owner loss must precede command import`)
      const record = f.install.noViewRefresh('daily', f.selected.digest).record
      if (stage === 'acknowledgement') {
        assert.equal(record?.defaultChoice, true, 'the Owner claimed its slot before acknowledgement was revoked')
        assert.equal(record?.failures, 0, 'cancellation is not a refresh failure')
      } else assert.equal(record, undefined, 'an unstarted request cannot write history')
    } finally { await scheduler.stop() }
  }
})

test('a foreground manual admission cancels a pending one-shot without overwriting its newer record', { timeout: 15000 }, async t => {
  const f = fixture(t), h = schedulerFixture(t, f)
  try {
    h.scheduler.sync()
    const request = h.scheduler.refreshNow('fixture', f.install, 'daily', f.selected.digest, () => true)
    const call = await h.callAt(0)
    await request
    const target = call.target!
    const finishManual = h.scheduler.recordNoViewRun({ install: f.install, command: target.command, digest: target.digest, launch: target.launch })
    assert.equal(call.signal.aborted, true)
    finishManual()
    const manual = f.install.noViewRefresh('daily', f.selected.digest).record!
    assert.equal(manual.enabled, true, 'the foreground manual run consumes the cold default choice')
    assert.equal(manual.defaultChoice, undefined)
    await h.settle(call, new UserRaycastCommandLaunchError('cancelled'))
    await h.scheduler.stop()
    assert.deepEqual(f.install.noViewRefresh('daily', f.selected.digest).record, manual)
  } finally {
    h.calls.forEach(call => call.completion.reject(new UserRaycastCommandLaunchError('cancelled')))
    await h.scheduler.stop()
  }
})

test('a deadline aborts the runner but records failure only after full retirement', { timeout: 15000 }, async t => {
  const f = fixture(t), h = schedulerFixture(t, f)
  try {
    h.scheduler.sync()
    const request = h.scheduler.refreshNow('fixture', f.install, 'daily', f.selected.digest, () => true)
    const call = await h.callAt(0)
    await request
    assert.equal(f.install.noViewRefresh('daily', f.selected.digest).record?.failures, 0)
    await h.advance(55_000)
    assert.equal(call.signal.aborted, true)
    assert.equal(f.install.noViewRefresh('daily', f.selected.digest).record?.failures, 0)
    await h.settle(call)
    await h.scheduler.stop()
    const failed = f.install.noViewRefresh('daily', f.selected.digest).record!
    assert.equal(failed.failures, 1)
    assert.equal(failed.lastError, 'The background refresh failed. Try again later.')
    assert.equal(failed.enabled, false)
    assert.equal(failed.defaultChoice, true)
  } finally {
    h.calls.forEach(call => call.completion.resolve())
    await h.scheduler.stop()
  }
})

test('stop aborts but waits for full runner retirement and does not replay cancelled work', { timeout: 15000 }, async t => {
  const f = fixture(t), h = schedulerFixture(t, f)
  try {
    h.scheduler.sync()
    const request = h.scheduler.refreshNow('fixture', f.install, 'daily', f.selected.digest, () => true)
    const call = await h.callAt(0)
    await request
    let stopped = false
    const stopping = h.scheduler.stop().then(() => { stopped = true })
    await h.flush()
    assert.equal(call.signal.aborted, true)
    assert.equal(stopped, false, 'stop retains cleanup custody until the runner returns')
    assert.equal(f.install.noViewRefresh('daily', f.selected.digest).record?.failures, 0)
    await h.settle(call, new UserRaycastCommandLaunchError('cancelled'))
    await stopping
    assert.equal(stopped, true)
    assert.equal(h.timers.size, 0)
    assert.equal(f.install.noViewRefresh('daily', f.selected.digest).record?.failures, 0)
  } finally {
    h.calls.forEach(call => call.completion.reject(new UserRaycastCommandLaunchError('cancelled')))
    await h.scheduler.stop()
  }
})

test('settings and digest changes abort stale one-shots without overwriting newer state', { timeout: 15000 }, async t => {
  for (const change of ['settings', 'digest', 'disabled'] as const) {
    const f = fixture(t), h = schedulerFixture(t, f)
    try {
      h.scheduler.sync()
      const request = h.scheduler.refreshNow('fixture', f.install, 'daily', f.selected.digest, () => true)
      const call = await h.callAt(0)
      await request
      if (change === 'settings') f.install.setNoViewRefresh('daily', f.selected.digest, false)
      else if (change === 'disabled') f.install.disable()
      else {
        const pkgPath = join(f.root, 'source', 'package.json')
        const pkg = JSON.parse(readFileSync(pkgPath, 'utf8')) as { version?: string }
        pkg.version = '2.0.0'
        writeFileSync(pkgPath, JSON.stringify(pkg))
        const updated = f.install.prepare(join(f.root, 'source'), 'daily')
        f.install.approve(updated.digest)
        f.install.enable()
      }
      const path = f.install.statePath(f.selected.extensionId) + '.command-refresh.v1.json'
      const afterMutation = readFileSync(path)
      h.scheduler.sync()
      assert.equal(call.signal.aborted, true, `${change} change retires the captured request`)
      await h.settle(call, new UserRaycastCommandLaunchError('cancelled'))
      await h.scheduler.stop()
      assert.deepEqual(readFileSync(path), afterMutation, `${change} bytes remain owned by the newer state`)
    } finally {
      h.calls.forEach(call => call.completion.reject(new UserRaycastCommandLaunchError('cancelled')))
      await h.scheduler.stop()
    }
  }
})
