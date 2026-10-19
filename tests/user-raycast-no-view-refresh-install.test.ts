import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-no-view-refresh-')), source = join(root, 'source'), installPath = join(root, 'install'), install = new UserRaycastInstall(installPath)
  const identity = lstatSync(root)
  t.diagnostic('Owned no-view refresh fixture: ' + JSON.stringify({ path: root, dev: identity.dev, ino: identity.ino }))
  t.after(() => { rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false); t.diagnostic('Removed no-view refresh fixture: ' + root) })
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'no-view-refresh-fixture', title: 'Refresh Fixture', commands: [
    { name: 'daily', mode: 'no-view', interval: '1m', subtitle: 'Declared Subtitle' },
    { name: 'other', mode: 'no-view', interval: '12h' },
    { name: 'required', mode: 'no-view', interval: '90s', arguments: [{ name: 'query', type: 'text', required: true }] },
    { name: 'view', mode: 'view', interval: '1m' },
    { name: 'nointerval', mode: 'no-view' },
  ] }))
  for (const command of ['daily', 'other', 'required', 'view', 'nointerval']) writeFileSync(join(source, command + '.js'), 'throw new Error("Inert fixture must never execute")')
  const selected = install.prepare(source, 'daily'); install.approve(selected.digest); install.enable()
  return { root, source, install, installPath, selected }
}

test('a cold no-view refresh read stays inert and the first explicit manual run opts in with a private snapshot', t => {
  const f = fixture(t)
  assert.equal(existsSync(join(f.installPath, 'state')), false)
  assert.deepEqual(f.install.noViewRefresh('daily', f.selected.digest), { interval: 60000 })
  assert.equal(existsSync(join(f.installPath, 'state')), false, 'reading metadata creates no state')
  const input = { launchContext: { value: 'Keep' } }, now = Date.parse('2026-10-19T12:00:00.000Z')
  f.install.recordNoViewManualRun('daily', f.selected.digest, input, now)
  const saved = f.install.noViewRefresh('daily', f.selected.digest).record
  assert.ok(saved, 'a manual run saves the command refresh choice')
  assert.equal(saved.enabled, true); assert.equal(saved.command, 'daily'); assert.equal(saved.digest, f.selected.digest)
  assert.equal(saved.lastRun, now); assert.equal(saved.failures, 0)
  assert.deepEqual(saved.launch, { launchType: 'userInitiated', arguments: {}, launchContext: { value: 'Keep' } })
  input.launchContext.value = 'Changed'
  assert.equal(saved.launch!.launchContext!.value, 'Keep')
  assert.equal(Object.isFrozen(saved), true); assert.equal(Object.isFrozen(saved.launch), true)
  assert.deepEqual(new UserRaycastInstall(f.installPath).noViewRefresh('daily', f.selected.digest).record, saved)
  assert.equal(f.install.noViewRefresh('other', f.selected.digest).record, undefined)
})

test('explicit off persists before the first required-input run and future manual runs do not turn it on', t => {
  const f = fixture(t), now = Date.parse('2026-10-19T12:00:00.000Z')
  f.install.setNoViewRefresh('required', f.selected.digest, false)
  const off = f.install.noViewRefresh('required', f.selected.digest).record
  assert.ok(off); assert.equal(off.enabled, false); assert.equal(off.launch, undefined)
  assert.throws(() => f.install.setNoViewRefresh('required', f.selected.digest, true), /argument|input/i)
  assert.equal(f.install.noViewRefresh('required', f.selected.digest).record!.revision, off.revision)
  const manual = f.install.recordNoViewManualRun('required', f.selected.digest, { arguments: { query: 'Owned Input' } }, now)
  assert.equal(manual.enabled, false); assert.deepEqual(manual.launch!.arguments, { query: 'Owned Input' })
  const enabled = f.install.setNoViewRefresh('required', f.selected.digest, true)
  assert.ok(enabled); assert.equal(enabled.enabled, true); assert.notEqual(enabled.revision, manual.revision)
  assert.deepEqual(enabled.launch, manual.launch)
  f.install.disable()
  assert.equal(f.install.noViewRefresh('required', f.selected.digest).record!.enabled, true, 'disabled installation remains manageable')
  assert.throws(() => f.install.setNoViewRefresh('required', f.selected.digest, true), /disabled/i)
  assert.throws(() => f.install.recordNoViewManualRun('required', f.selected.digest, { arguments: { query: 'No' } }, now + 1), /disabled/i)
  const disabled = f.install.setNoViewRefresh('required', f.selected.digest, false)
  assert.ok(disabled); assert.equal(disabled.enabled, false)
  f.install.enable()
  assert.equal(new UserRaycastInstall(f.installPath).noViewRefresh('required', f.selected.digest).record!.enabled, false)
  assert.equal(f.install.noViewRefresh('daily', f.selected.digest).record, undefined)
})

test('run history is one-shot and revision-owned even when two runs start in the same millisecond', t => {
  const f = fixture(t), now = Date.parse('2026-10-19T12:00:00.000Z')
  const initial = f.install.setNoViewRefresh('daily', f.selected.digest, true)
  const first = f.install.beginNoViewRefresh('daily', f.selected.digest, initial.revision, now)
  assert.ok(first); assert.equal(first.lastRun, now); assert.notEqual(first.revision, initial.revision)
  assert.throws(() => f.install.beginNoViewRefresh('daily', f.selected.digest, initial.revision, now), /changed|receipt|state/i)
  assert.equal(f.install.finishNoViewRefresh('daily', f.selected.digest, first.revision, true), true)
  const failure = f.install.noViewRefresh('daily', f.selected.digest).record!
  assert.equal(failure.failures, 1); assert.match(failure.lastError!, /background refresh failed/i)
  assert.notEqual(failure.revision, first.revision)
  assert.equal(f.install.finishNoViewRefresh('daily', f.selected.digest, first.revision, false), false)
  assert.deepEqual(f.install.noViewRefresh('daily', f.selected.digest).record, failure)

  const second = f.install.beginNoViewRefresh('daily', f.selected.digest, failure.revision, now)!
  const manual = f.install.recordNoViewManualRun('daily', f.selected.digest, {}, now)
  assert.notEqual(manual.revision, second.revision)
  assert.equal(f.install.finishNoViewRefresh('daily', f.selected.digest, second.revision, false), false)
  assert.equal(f.install.finishNoViewRefresh('daily', f.selected.digest, manual.revision, false), true)
  const success = f.install.noViewRefresh('daily', f.selected.digest).record!
  assert.equal(success.lastRun, now); assert.equal(success.failures, 0); assert.equal(success.lastError, undefined)
  const third = f.install.beginNoViewRefresh('daily', f.selected.digest, success.revision, now)!
  const off = f.install.setNoViewRefresh('daily', f.selected.digest, false)
  assert.equal(f.install.finishNoViewRefresh('daily', f.selected.digest, third.revision, true), false)
  assert.deepEqual(f.install.noViewRefresh('daily', f.selected.digest).record, off)
  assert.throws(() => f.install.beginNoViewRefresh('daily', f.selected.digest, off.revision, now), /refresh|enabled|off|active/i)
  assert.equal(f.install.finishNoViewRefresh('other', f.selected.digest, off.revision, false), false)
})

test('cold refresh inventory exposes only current opted-in no-view records without creating or executing anything', t => {
  const f = fixture(t), now = Date.parse('2026-10-19T12:00:00.000Z')
  assert.deepEqual(f.install.noViewRefreshRecords(), [])
  assert.equal(existsSync(join(f.installPath, 'state')), false)
  const daily = f.install.setNoViewRefresh('daily', f.selected.digest, true)
  const required = f.install.recordNoViewManualRun('required', f.selected.digest, { arguments: { query: 'Saved Input' } }, now)
  f.install.setNoViewRefresh('other', f.selected.digest, false)
  const records = f.install.noViewRefreshRecords()
  assert.deepEqual(records, [{ record: daily, interval: 60000 }, { record: required, interval: 90000 }])
  assert.equal(Object.isFrozen(records), true); assert.equal(Object.isFrozen(records[0]), true)
  assert.deepEqual(new UserRaycastInstall(f.installPath).noViewRefreshRecords(), records)
  f.install.disable(); assert.deepEqual(f.install.noViewRefreshRecords(), [])
})
