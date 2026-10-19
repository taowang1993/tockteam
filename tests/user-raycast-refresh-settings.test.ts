import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
import { isUserRaycastStatus } from '../src/user-raycast-contract.ts'

function fixture(t: TestContext, close: () => Promise<void> = async () => {}) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-refresh-settings-')), identity = lstatSync(root), source = join(root, 'source'), installRoot = join(root, 'legacy')
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'refresh-settings', title: 'Refresh Settings', author: 'Fixture', commands: [
    { name: 'primary', mode: 'view' }, { name: 'daily', mode: 'no-view', title: 'Daily Refresh', interval: '1m' },
    { name: 'required', mode: 'no-view', title: 'Needs Input', interval: '90s', arguments: [{ name: 'secret', type: 'password', required: true }] },
    { name: 'view', mode: 'view', interval: '1m' }, { name: 'unbuilt', mode: 'no-view', interval: '1m' },
    { name: 'nointerval', mode: 'no-view' }, { name: 'badinterval', mode: 'no-view', interval: 'soon' },
  ] }))
  for (const command of ['primary', 'daily', 'required', 'view', 'nointerval', 'badinterval']) writeFileSync(join(source, command + '.js'), 'throw Error("Settings must never import commands")')
  const install = new UserRaycastInstall(installRoot), candidate = install.prepare(source, 'primary')
  install.approve(candidate.digest); install.enable()
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: installRoot }), selection = new UserRaycastInstallSelection({ catalog, close, blocked: () => false })
  t.diagnostic('Owned refresh settings fixture: ' + JSON.stringify({ path: root, dev: identity.dev, ino: identity.ino }))
  t.after(() => { rmSync(root, { recursive: true, force: true }); assert.equal(existsSync(root), false); t.diagnostic('Removed refresh settings fixture: ' + root) })
  return { root, installRoot, install, candidate, catalog, selection, request: { id: 'legacy', digest: candidate.digest } }
}

test('selected refresh settings stay inert and expose only built interval no-view choices without private inputs', async t => {
  const f = fixture(t), state = await f.selection.state()
  assert.deepEqual(state.backgroundRefresh, [
    { command: 'daily', title: 'Daily Refresh', interval: 60_000, configured: false, enabled: false, requiresManualRun: false },
    { command: 'required', title: 'Needs Input', interval: 90_000, configured: false, enabled: false, requiresManualRun: true },
  ])
  assert.equal(isUserRaycastStatus(state), true); assert.equal(existsSync(join(f.installRoot, 'state')), false)
  const record = f.install.recordNoViewManualRun('required', f.candidate.digest, { arguments: { secret: 'Private Password 文' }, launchContext: { private: 'Secret Context' }, fallbackText: 'Private Fallback' }, 100_000)
  f.install.finishNoViewRefresh('required', f.candidate.digest, record.revision, true)
  f.install.disable()
  const disabled = await f.selection.state(), required = disabled.backgroundRefresh!.find(item => item.command === 'required')!
  assert.equal(disabled.enabled, false); assert.equal(required.enabled, true); assert.equal(required.requiresManualRun, false)
  assert.equal(required.configured, true)
  assert.equal(required.lastRun, 100_000); assert.equal(required.lastError, 'The background refresh failed. Try again later.')
  for (const privateValue of ['Private Password', 'Secret Context', 'Private Fallback', record.revision, f.root]) assert.equal(JSON.stringify(disabled).includes(privateValue), false)
  assert.equal(Object.isFrozen(disabled.backgroundRefresh), true); assert.equal(Object.isFrozen(required), true); assert.equal(isUserRaycastStatus(disabled), true)
})

test('selected command refresh choices use current identity, preserve explicit off and validate before closing', async t => {
  let closes = 0
  const f = fixture(t, async () => { closes++ })
  for (const command of ['view', 'nointerval', 'badinterval', 'unbuilt', 'missing', 'required']) {
    await assert.rejects(f.selection.mutate('enable-background-refresh', f.request, () => true, command))
    assert.equal(closes, 0, command + ' must be rejected before teardown')
  }
  const on = await f.selection.mutate('enable-background-refresh', f.request, () => true, 'daily')
  assert.equal(closes, 1); assert.equal(on.backgroundRefresh!.find(item => item.command === 'daily')!.enabled, true)
  assert.equal(on.backgroundRefresh!.find(item => item.command === 'daily')!.configured, true)
  const off = await f.selection.mutate('disable-background-refresh', f.request, () => true, 'daily')
  assert.equal(closes, 2); assert.equal(off.backgroundRefresh!.find(item => item.command === 'daily')!.enabled, false)
  assert.equal(off.backgroundRefresh!.find(item => item.command === 'daily')!.configured, true)
  f.install.recordNoViewManualRun('daily', f.candidate.digest, {}, 200_000)
  const manuallyRun = (await f.selection.state()).backgroundRefresh!.find(item => item.command === 'daily')!
  assert.equal(manuallyRun.enabled, false); assert.equal(manuallyRun.configured, true)
  f.install.disable()
  await f.selection.mutate('disable-background-refresh', f.request, () => true, 'required')
  assert.equal(closes, 3); assert.equal(f.install.noViewRefresh('required', f.candidate.digest).record!.enabled, false)
  assert.equal((await f.selection.state()).backgroundRefresh!.find(item => item.command === 'required')!.configured, true)
  await assert.rejects(f.selection.mutate('enable-background-refresh', f.request, () => true, 'daily'))
  assert.equal(closes, 3, 'A globally disabled installation cannot be enabled by a per-command choice')
})

test('a refresh choice waits for retirement and cannot commit after its caller goes away', async t => {
  const held = Promise.withResolvers<void>(), entered = Promise.withResolvers<void>()
  const f = fixture(t, async () => { entered.resolve(); await held.promise })
  const saved = f.install.setNoViewRefresh('daily', f.candidate.digest, true)
  let current = true
  const pending = f.selection.mutate('disable-background-refresh', f.request, () => current, 'daily')
  void pending.catch(() => {})
  try {
    await Promise.race([entered.promise, pending.then(() => { throw Error('The settings change did not wait for retirement') })])
    assert.deepEqual(f.install.noViewRefresh('daily', f.candidate.digest).record, saved)
    current = false; held.resolve()
    await assert.rejects(pending, /current|changed/i)
    assert.deepEqual(f.install.noViewRefresh('daily', f.candidate.digest).record, saved)
  } finally { held.resolve(); await pending.catch(() => {}) }
})

test('corrupt refresh settings stay preserved while installation management and manual launch details remain available', async t => {
  const f = fixture(t), saved = f.install.setNoViewRefresh('daily', f.candidate.digest, true)
  const path = f.install.statePath(f.candidate.extensionId) + '.command-refresh.v1.json', corrupt = '{corrupt optional settings'
  writeFileSync(path, corrupt)
  const state = await f.selection.state()
  assert.equal(state.installed, true); assert.equal(state.enabled, true); assert.equal(state.launch!.command, 'primary')
  assert.equal(state.backgroundRefresh, undefined); assert.match(state.backgroundRefreshError!, /could not be read/i)
  assert.equal(isUserRaycastStatus(state), true); assert.equal(readFileSync(path, 'utf8'), corrupt)
  await assert.rejects(f.selection.mutate('disable-background-refresh', f.request, () => true, saved.command))
  assert.equal(readFileSync(path, 'utf8'), corrupt)
})
