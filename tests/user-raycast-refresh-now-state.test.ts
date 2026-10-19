import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-refresh-now-state-'))
  const identity = lstatSync(root)
  const source = join(root, 'source'), installPath = join(root, 'install')
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'refresh-now-fixture', title: 'Refresh Now Fixture', commands: [
    { name: 'daily', mode: 'no-view', interval: '1m' },
    { name: 'other', mode: 'no-view', interval: '12h' },
    { name: 'required', mode: 'no-view', interval: '90s', arguments: [{ name: 'query', type: 'text', required: true }] },
    { name: 'view', mode: 'view', interval: '1m' },
    { name: 'nointerval', mode: 'no-view' },
  ] }))
  for (const command of ['daily', 'other', 'required', 'view', 'nointerval']) writeFileSync(join(source, `${command}.js`), 'throw new Error("Refresh state fixtures stay inert")')
  const install = new UserRaycastInstall(installPath)
  const selected = install.prepare(source, 'daily')
  install.approve(selected.digest)
  install.enable()
  t.diagnostic(`Owned refresh-now fixture: ${JSON.stringify({ path: root, dev: identity.dev, ino: identity.ino })}`)
  t.after(() => {
    const current = lstatSync(root)
    assert.equal(current.dev, identity.dev)
    assert.equal(current.ino, identity.ino)
    rmSync(root, { recursive: true, force: true })
    assert.equal(existsSync(root), false)
    t.diagnostic(`Removed refresh-now fixture: ${root}`)
  })
  return { root, source, installPath, install, selected }
}

const now = Date.parse('2026-10-19T12:00:00.000Z')
const recordPath = (f: ReturnType<typeof fixture>) => f.install.statePath('refresh-now-fixture') + '.command-refresh.v1.json'

test('a cold one-shot refresh preparation returns an immutable default launch without writing state', t => {
  const f = fixture(t)
  assert.equal(existsSync(join(f.installPath, 'state')), false)

  const prepared = f.install.prepareNoViewRefreshNow('daily', f.selected.digest)

  assert.deepEqual(prepared, {
    command: 'daily', digest: f.selected.digest, interval: 60_000,
    launch: { launchType: 'userInitiated', arguments: {} },
  })
  assert.equal(Object.isFrozen(prepared), true)
  assert.equal(Object.isFrozen(prepared.launch), true)
  assert.equal(Object.isFrozen(prepared.launch.arguments), true)
  assert.equal(existsSync(join(f.installPath, 'state')), false, 'preparation is inert')
})

test('a cold one-shot preserves its default choice through failure and success, then manual admission opts in', t => {
  const f = fixture(t), install = f.install
  const target = install.prepareNoViewRefreshNow('daily', f.selected.digest)
  assert.equal(existsSync(join(f.installPath, 'state')), false)

  const first = install.beginNoViewRefreshNow(target, now)
  assert.equal(first.enabled, false)
  assert.equal(first.defaultChoice, true)
  assert.equal(first.lastRun, now)
  assert.deepEqual(first.launch, { launchType: 'userInitiated', arguments: {} })
  assert.equal(f.install.finishNoViewRefresh('daily', f.selected.digest, first.revision, true), true)
  const failed = f.install.noViewRefresh('daily', f.selected.digest).record!
  assert.equal(failed.defaultChoice, true)
  assert.equal(failed.enabled, false)
  assert.equal(failed.failures, 1)
  assert.equal(f.install.noViewRefreshSettings(f.selected.digest).find(item => item.command === 'daily')?.configured, false)
  assert.equal(JSON.stringify(f.install.noViewRefreshSettings(f.selected.digest)).includes('defaultChoice'), false)

  const secondTarget = install.prepareNoViewRefreshNow('daily', f.selected.digest)
  const second = install.beginNoViewRefreshNow(secondTarget, now + 60_000)
  assert.equal(second.enabled, false)
  assert.equal(second.defaultChoice, true)
  assert.equal(f.install.finishNoViewRefresh('daily', f.selected.digest, second.revision, false), true)
  const succeeded = f.install.noViewRefresh('daily', f.selected.digest).record!
  assert.equal(succeeded.defaultChoice, true)
  assert.equal(succeeded.enabled, false)
  assert.equal(succeeded.failures, 0)
  assert.equal(succeeded.lastError, undefined)

  const manual = f.install.recordNoViewManualRun('daily', f.selected.digest, {}, now + 120_000)
  assert.equal(manual.enabled, true)
  assert.equal(Object.hasOwn(manual, 'defaultChoice'), false)
  assert.equal(manual.lastRun, now + 120_000)
})

test('explicit Off survives a one-shot and remains Off after the next manual run', t => {
  const f = fixture(t), install = f.install
  f.install.setNoViewRefresh('daily', f.selected.digest, false)
  const explicitOff = f.install.noViewRefresh('daily', f.selected.digest).record!
  assert.equal(explicitOff.enabled, false)
  assert.equal(Object.hasOwn(explicitOff, 'defaultChoice'), false)

  const target = install.prepareNoViewRefreshNow('daily', f.selected.digest)
  const oneShot = install.beginNoViewRefreshNow(target, now)
  assert.equal(oneShot.enabled, false)
  assert.equal(Object.hasOwn(oneShot, 'defaultChoice'), false)
  assert.equal(f.install.finishNoViewRefresh('daily', f.selected.digest, oneShot.revision, true), true)
  const manual = f.install.recordNoViewManualRun('daily', f.selected.digest, {}, now + 60_000)
  assert.equal(manual.enabled, false)
  assert.equal(Object.hasOwn(manual, 'defaultChoice'), false)

  // Choosing Off explicitly also clears the one-shot default marker if it was already recorded.
  const cold = fixture(t), coldInstall = cold.install
  const coldRun = coldInstall.beginNoViewRefreshNow(coldInstall.prepareNoViewRefreshNow('daily', cold.selected.digest), now)
  assert.equal(coldRun.defaultChoice, true)
  const off = cold.install.setNoViewRefresh('daily', cold.selected.digest, false)
  assert.equal(off.enabled, false)
  assert.equal(Object.hasOwn(off, 'defaultChoice'), false)
  const laterManual = cold.install.recordNoViewManualRun('daily', cold.selected.digest, {}, now + 60_000)
  assert.equal(laterManual.enabled, false)
  assert.equal(Object.hasOwn(laterManual, 'defaultChoice'), false)
})

test('an existing On choice stays On through one-shot and manual runs without a default marker', t => {
  const f = fixture(t), install = f.install
  const on = f.install.setNoViewRefresh('daily', f.selected.digest, true)
  assert.equal(on.enabled, true)
  assert.equal(Object.hasOwn(on, 'defaultChoice'), false)
  const target = install.prepareNoViewRefreshNow('daily', f.selected.digest)
  const run = install.beginNoViewRefreshNow(target, now)
  assert.equal(run.enabled, true)
  assert.equal(Object.hasOwn(run, 'defaultChoice'), false)
  assert.equal(f.install.finishNoViewRefresh('daily', f.selected.digest, run.revision, false), true)
  const manual = f.install.recordNoViewManualRun('daily', f.selected.digest, {}, now + 60_000)
  assert.equal(manual.enabled, true)
  assert.equal(Object.hasOwn(manual, 'defaultChoice'), false)
  assert.equal(f.install.inventory()?.commands.find(command => command.command === 'daily')?.backgroundRefresh?.state, 'on')
  assert.equal(JSON.stringify(f.install.inventory()).includes('defaultChoice'), false)
})

test('stale, disabled, wrong-digest and missing-input requests do not change saved state', t => {
  const f = fixture(t), install = f.install
  assert.equal(existsSync(join(f.installPath, 'state')), false)
  assert.throws(() => install.prepareNoViewRefreshNow('required', f.selected.digest), /argument|input|invalid/i)
  assert.throws(() => install.prepareNoViewRefreshNow('daily', '0'.repeat(64)), /changed|approved|identity/i)
  assert.throws(() => install.prepareNoViewRefreshNow('view', f.selected.digest), /background|interval|command/i)
  assert.throws(() => install.prepareNoViewRefreshNow('nointerval', f.selected.digest), /background|interval|command/i)
  assert.equal(existsSync(join(f.installPath, 'state')), false, 'invalid preparations do not create storage')

  f.install.recordNoViewManualRun('required', f.selected.digest, { arguments: { query: 'first' } }, now)
  const stale = install.prepareNoViewRefreshNow('required', f.selected.digest)
  const latest = f.install.recordNoViewManualRun('required', f.selected.digest, { arguments: { query: 'latest' } }, now + 1)
  const path = recordPath(f), before = readFileSync(path)
  assert.throws(() => install.beginNoViewRefreshNow(stale, now + 2), /changed|refresh/i)
  assert.deepEqual(readFileSync(path), before)
  assert.equal(f.install.noViewRefresh('required', f.selected.digest).record?.launch?.arguments.query, 'latest')
  assert.notEqual(latest.revision, stale.revision)

  const daily = install.prepareNoViewRefreshNow('daily', f.selected.digest)
  const dailyPath = recordPath(f), dailyBefore = readFileSync(dailyPath)
  f.install.disable()
  assert.throws(() => install.beginNoViewRefreshNow(daily, now + 3), /disabled|changed|approved/i)
  assert.deepEqual(readFileSync(dailyPath), dailyBefore)
})

test('the persisted default marker accepts only disabled actual-start records and invalid bytes stay untouched', t => {
  for (const mutate of [
    (entry: Record<string, unknown>) => { entry.defaultChoice = false },
    (entry: Record<string, unknown>) => { entry.defaultChoice = 'yes' },
    (entry: Record<string, unknown>) => { entry.enabled = true },
    (entry: Record<string, unknown>) => { delete entry.launch },
    (entry: Record<string, unknown>) => { delete entry.lastRun },
  ]) {
    const f = fixture(t), install = f.install
    const started = install.beginNoViewRefreshNow(install.prepareNoViewRefreshNow('daily', f.selected.digest), now)
    assert.equal(started.defaultChoice, true)
    const path = recordPath(f)
    const envelope = JSON.parse(readFileSync(path, 'utf8')) as { records: Record<string, unknown>[] }
    mutate(envelope.records[0]!)
    const bytes = Buffer.from(JSON.stringify(envelope))
    writeFileSync(path, bytes)
    assert.throws(() => f.install.noViewRefresh('daily', f.selected.digest), /invalid|refresh|saved/i)
    assert.deepEqual(readFileSync(path), bytes)
  }
})

test('legacy explicit Off and On records keep their prior semantics without a marker', t => {
  const f = fixture(t)
  const off = f.install.setNoViewRefresh('daily', f.selected.digest, false)
  const on = f.install.setNoViewRefresh('other', f.selected.digest, true)
  assert.equal(Object.hasOwn(off, 'defaultChoice'), false)
  assert.equal(Object.hasOwn(on, 'defaultChoice'), false)
  assert.equal(f.install.noViewRefreshSettings(f.selected.digest).find(item => item.command === 'daily')?.configured, true)
  assert.equal(f.install.noViewRefreshSettings(f.selected.digest).find(item => item.command === 'daily')?.enabled, false)
  assert.equal(f.install.noViewRefreshSettings(f.selected.digest).find(item => item.command === 'other')?.enabled, true)
  assert.equal(f.install.noViewRefreshRecords().some(item => item.record.command === 'other'), true)
  assert.equal(JSON.stringify(f.install.inventory()).includes('defaultChoice'), false)
})
