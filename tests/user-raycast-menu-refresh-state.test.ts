import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import type { UserRaycastLaunchInput } from '../src/user-raycast-launch.ts'
import { createUserRaycastMenuState } from '../src/user-raycast-menu-state.ts'

const tree = (props: Record<string, unknown> = {}) => ({ type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props, children: [] }] })

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-menu-refresh-')), source = join(root, 'source'), installPath = join(root, 'install')
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'refresh-fixture', title: 'Refresh Fixture', commands: [
    { name: 'menu', mode: 'menu-bar', interval: '5s', arguments: [{ name: 'query', type: 'text' }] },
    { name: 'menu-no-interval', mode: 'menu-bar' },
    { name: 'no-view', mode: 'no-view', interval: '30s' },
    { name: 'view', mode: 'view', interval: '5s' },
  ] }))
  for (const command of ['menu', 'menu-no-interval', 'no-view', 'view']) writeFileSync(join(source, `${command}.js`), "throw Error('Refresh metadata must never load command code')")
  writeFileSync(join(source, 'icon.png'), readFileSync('assets/icon.png'))
  const install = new UserRaycastInstall(installPath), candidate = install.prepare(source, 'menu')
  install.approve(candidate.digest); install.enable()
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const state = join(installPath, 'state', 'refresh-fixture.json.menu-commands.v1.json')
  const launch = { arguments: { query: 'Saved 李' } }
  const activate = (command = 'menu', input: UserRaycastLaunchInput = launch) => install.activateMenu(command, input, candidate.digest)
  const update = (refresh: unknown, command = 'menu', input: UserRaycastLaunchInput = launch, digest = candidate.digest) => (install as any).updateMenuRefresh(command, digest, input, refresh)
  return { root, source, installPath, install, candidate, state, launch, activate, update }
}

test('prepared refresh intervals come from authenticated command metadata without changing selection identity', t => {
  const f = fixture(t), menu = f.install.prepareCommandLaunch('menu', f.launch, f.candidate.digest), noView = f.install.prepareCommandLaunch('no-view', {}, f.candidate.digest), view = f.install.prepareCommandLaunch('view', {}, f.candidate.digest)
  assert.equal(menu.interval, 10_000)
  assert.equal(noView.interval, 60_000)
  assert.equal(view.interval, undefined)
  assert.equal(Object.hasOwn(f.candidate, 'interval'), false)
  assert.equal(f.install.status().digest, f.candidate.digest)
})

test('refresh state survives cold reads, button changes, loading/null projections, and identical activation', t => {
  const f = fixture(t), refresh = Object.freeze({ lastRun: 1_700_000_000_000, failures: 2, lastError: 'Temporary failure 李' })
  assert.throws(() => f.update(refresh), /activated/)
  f.activate(); f.update(refresh)
  const cold = new UserRaycastInstall(f.installPath).menuRecords()[0]!
  assert.deepEqual(cold.refresh, refresh); assert.ok(Object.isFrozen(cold.refresh))
  const before = readFileSync(f.state)
  f.install.updateMenuButton('refresh-fixture', 'menu', f.candidate.digest, f.launch, tree({ title: 'Ready' }))
  const settledButton = readFileSync(f.state)
  assert.notDeepEqual(settledButton, before)
  assert.deepEqual(new UserRaycastInstall(f.installPath).menuRecords()[0]!.refresh, refresh)
  f.install.updateMenuButton('refresh-fixture', 'menu', f.candidate.digest, f.launch, tree({ title: 'Loading', isLoading: true }))
  assert.deepEqual(readFileSync(f.state), settledButton, 'Loading does not publish a partial saved button or refresh state')
  f.install.updateMenuButton('refresh-fixture', 'menu', f.candidate.digest, f.launch, { type: 'root', props: {}, children: [] })
  assert.deepEqual(new UserRaycastInstall(f.installPath).menuRecords()[0]!.refresh, refresh)
  f.install.activateMenu('menu', f.launch, f.candidate.digest)
  assert.deepEqual(new UserRaycastInstall(f.installPath).menuRecords()[0]!.refresh, refresh)
})

test('changed launch inputs clear refresh, while disabled, stale, mismatched, and unsupported commands leave bytes intact', t => {
  const f = fixture(t), refresh = { lastRun: 10, failures: 1, lastError: 'Retry' }
  f.activate(); f.update(refresh)
  const assertUnchanged = (operation: () => unknown) => {
    const before = readFileSync(f.state)
    assert.throws(operation)
    assert.deepEqual(readFileSync(f.state), before)
  }
  assertUnchanged(() => f.update(refresh, 'menu', { arguments: { query: 'Other' } }))
  assertUnchanged(() => f.update(refresh, 'menu', f.launch, '0'.repeat(64)))
  f.activate('menu-no-interval', {})
  assertUnchanged(() => f.update(refresh, 'menu-no-interval', {}))
  assertUnchanged(() => f.update(refresh, 'no-view', {}))
  assertUnchanged(() => f.update(refresh, 'view', {}))
  assertUnchanged(() => f.install.activateMenu('view', {}, f.candidate.digest))
  f.install.disable(); assertUnchanged(() => f.update(refresh))
  f.install.enable()
  f.install.activateMenu('menu', { arguments: { query: 'Changed launch' } }, f.candidate.digest)
  assert.equal(new UserRaycastInstall(f.installPath).menuRecords()[0]!.refresh, undefined)
})

test('refresh bounds and strict snapshots reject invalid, unknown, and accessor fields without publication', t => {
  const f = fixture(t), valid = { lastRun: 8_640_000_000_000_000, failures: 16, lastError: 'x'.repeat(512) }
  f.activate(); f.update(valid)
  for (const invalid of [
    { lastRun: -1, failures: 1 }, { lastRun: 8_640_000_000_000_001, failures: 1 }, { lastRun: 1.5, failures: 1 },
    { lastRun: 1, failures: -1 }, { lastRun: 1, failures: 17 }, { lastRun: 1, failures: 1.5 },
    { lastRun: 1, failures: 0, lastError: 'forbidden' }, { lastRun: 1, failures: 1, lastError: '' },
    { lastRun: 1, failures: 1, lastError: 'x'.repeat(513) }, { lastRun: 1, failures: 1, lastError: 'bad\uD800' }, { lastRun: 1, failures: 1, extra: true },
  ]) {
    const before = readFileSync(f.state)
    assert.throws(() => f.update(invalid))
    assert.deepEqual(readFileSync(f.state), before)
  }
  let accessed = false
  const accessor = { lastRun: 1, lastError: 'bad', get failures() { accessed = true; return 1 } }
  const before = readFileSync(f.state)
  assert.throws(() => f.update(accessor))
  assert.equal(accessed, false)
  assert.deepEqual(readFileSync(f.state), before)
  assert.deepEqual(new UserRaycastInstall(f.installPath).menuRecords()[0]!.refresh, valid)
})

test('refresh publication detects a replaced state ancestry and preserves the original bytes', t => {
  const f = fixture(t), refresh = { lastRun: 20, failures: 1, lastError: 'Retry' }
  f.activate(); f.update(refresh)
  const store = createUserRaycastMenuState(f.state, 'refresh-fixture'), before = readFileSync(f.state)
  assert.throws(() => store.update(records => {
    renameSync(join(f.installPath, 'state'), join(f.installPath, 'held-state'))
    mkdirSync(join(f.installPath, 'state'))
    return records.map(record => ({ ...record, refresh: { lastRun: 21, failures: 2 } }))
  }), /state/i)
  assert.deepEqual(readFileSync(join(f.installPath, 'held-state', 'refresh-fixture.json.menu-commands.v1.json')), before)
})

test('pre-refresh saved records remain readable without acquiring refresh state', t => {
  const f = fixture(t)
  f.activate()
  const data = JSON.parse(readFileSync(f.state, 'utf8'))
  assert.equal(Object.hasOwn(data.records[0], 'refresh'), false)
  assert.deepEqual(new UserRaycastInstall(f.installPath).menuRecords()[0]!.refresh, undefined)
})
