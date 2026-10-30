import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { createLauncherCommandShortcutStore } from '../src/launcher-command-shortcut-store.ts'
import { LAUNCHER_COMMAND_SHORTCUT_SETTING } from '../src/launcher-command-shortcuts.ts'
import { isUserRaycastStatus } from '../src/user-raycast-contract.ts'
import type { UserRaycastCommandShortcutRecordingStart } from '../src/user-raycast-command-shortcut-recording-contract.ts'

async function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-shortcut-recording-selection-')), source = join(root, 'source'), marker = join(root, 'executed')
  let repository: LauncherPersistenceRepository | undefined, blocked = false, onBusy = () => {}
  t.after(async () => { try { await repository?.close() } finally { rmSync(root, { recursive: true, force: true }) } })
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'recording-selection-fixture', title: 'Recording Fixture', commands: [
    { name: 'run', mode: 'view', title: 'Run' }, { name: 'later', mode: 'no-view', title: 'Later' }, { name: 'unsupported', mode: 'unknown' },
  ] }))
  for (const command of ['run', 'later', 'unsupported']) writeFileSync(join(source, `${command}.js`), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'must not execute')`)
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const candidate = await catalog.prepare(source, 'run'), installed = await catalog.approve(candidate.digest)
  await catalog.select(installed.id, candidate.digest)
  repository = await LauncherPersistenceRepository.open({ userDataPath: join(root, 'data'), secureStorageAvailable: false })
  let changes = 0, closes = 0
  const commandShortcuts = { ...createLauncherCommandShortcutStore(repository, { run: async operation => operation(), signal: () => new AbortController().signal, changed: () => { changes++ } }) }
  const options = { catalog, close: async () => { closes++ }, blocked: () => blocked, commandShortcuts, onBusy: () => onBusy() }
  const selection = new UserRaycastInstallSelection(options)
  return { root, marker, repository, catalog, candidate, installed, selection, commandShortcuts, changes: () => changes, closes: () => closes,
    block: (value: boolean) => { blocked = value }, onBusy: (callback: () => void) => { onBusy = callback } }
}

const startValue = (f: Awaited<ReturnType<typeof fixture>>, patch: Partial<UserRaycastCommandShortcutRecordingStart> = {}): UserRaycastCommandShortcutRecordingStart => ({
  requestId: 'c'.repeat(32), id: f.installed.id, digest: f.candidate.digest, command: 'run', previousAccelerator: '', ...patch,
})

function prepare(f: Awaited<ReturnType<typeof fixture>>, request: UserRaycastCommandShortcutRecordingStart, isPreparing: () => boolean = () => true): () => boolean {
  return f.selection.prepareCommandShortcutRecording(request, isPreparing)
}

function update(f: Awaited<ReturnType<typeof fixture>>, accelerator: string, previousAccelerator: string): Promise<unknown> {
  return f.selection.updateCommandShortcut({ id: f.installed.id, digest: f.candidate.digest, command: 'run', accelerator, previousAccelerator }, () => true)
}

test('a valid selected disabled command yields a read-only proof that survives leaving prepare phase', async t => {
  const f = await fixture(t), before = f.repository.getSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, [])
  f.installed.install.disable()
  let preparing = true
  const proof = prepare(f, startValue(f), () => preparing)
  assert.equal(proof(), true)
  preparing = false
  const state = await f.selection.state()
  assert.ok(isUserRaycastStatus(state))
  assert.equal(state.selectedId, f.installed.id)
  assert.equal(state.enabled, false)
  assert.equal(proof(), true, 'The lease predicate remains valid after preparation transitions to active recording')
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, []), before)
  assert.equal(f.changes(), 0); assert.equal(f.closes(), 0); assert.equal(existsSync(f.marker), false)
})

test('stale selectors, mismatched prior binding, unknown commands and malformed current inventory never prove', async t => {
  const f = await fixture(t)
  await f.repository.updateSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, [
    { installationId: f.installed.id, command: 'run', accelerator: 'Command+K' },
    { installationId: f.installed.id, command: 'removed', accelerator: 'Command+L' },
  ])
  const requests = [
    startValue(f, { id: 'b'.repeat(64) }), startValue(f, { digest: 'd'.repeat(64) }),
    startValue(f, { previousAccelerator: '' }), startValue(f, { command: 'missing', previousAccelerator: '' }),
    startValue(f, { command: 'unsupported', previousAccelerator: '' }), startValue(f, { command: 'removed', previousAccelerator: 'Command+L' }),
    startValue(f, { command: 'run', previousAccelerator: 'Command+L' }),
  ]
  for (const request of requests) assert.throws(() => prepare(f, request))
  assert.throws(() => prepare(f, startValue(f, { requestId: 'not-a-request-id' } as Partial<UserRaycastCommandShortcutRecordingStart>)))
  assert.throws(() => prepare(f, startValue(f, { previousAccelerator: 'ctrl+k' })))
  f.commandShortcuts.read = () => 'malformed shortcut settings'
  assert.throws(() => prepare(f, startValue(f, { previousAccelerator: 'Command+K' })))
  assert.equal(f.changes(), 0); assert.equal(f.closes(), 0); assert.equal(existsSync(f.marker), false)
})

test('a proof is bound to an active prepare phase and a later phase change cannot revive a rejected proof', async t => {
  const f = await fixture(t)
  let preparing = false
  assert.throws(() => prepare(f, startValue(f), () => preparing))
  preparing = true
  assert.equal(prepare(f, startValue(f), () => preparing)(), true)
})

test('a real settings change invalidates the proof before the busy callback and block toggles cannot revive it', async t => {
  const f = await fixture(t)
  const proof = prepare(f, startValue(f))
  assert.equal(proof(), true)
  let observedInBusyCallback: boolean | undefined
  f.onBusy(() => { observedInBusyCallback = proof() })
  await update(f, 'Command+Alt+R', '')
  assert.equal(observedInBusyCallback, false, 'Invalidation must happen before owner busy notification')
  assert.equal(proof(), false)
  f.block(true); f.block(false)
  assert.equal(proof(), false, 'A later unblock does not restore the captured proof')
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_SHORTCUT_SETTING, []), [{ installationId: f.installed.id, command: 'run', accelerator: 'Command+Alt+R' }])
  assert.equal(f.changes(), 1); assert.equal(f.closes(), 0); assert.equal(existsSync(f.marker), false)
})

test('failed or no-op shortcut mutations invalidate proof before notifying busy state', async t => {
  const f = await fixture(t)
  const originalUpdateSetting = f.repository.updateSetting.bind(f.repository)
  const failedProof = prepare(f, startValue(f))
  let failedCallbackProof: boolean | undefined
  f.onBusy(() => { failedCallbackProof = failedProof() })
  f.repository.updateSetting = async () => { throw Error('injected settings failure') }
  await assert.rejects(update(f, 'Command+Alt+R', ''))
  assert.equal(failedCallbackProof, false)
  assert.equal(failedProof(), false)
  f.repository.updateSetting = originalUpdateSetting

  const noOpProof = prepare(f, startValue(f, { previousAccelerator: '' }))
  let noOpCallbackProof: boolean | undefined
  f.onBusy(() => { noOpCallbackProof = noOpProof() })
  await update(f, '', '')
  assert.equal(noOpCallbackProof, false)
  assert.equal(noOpProof(), false)
  assert.equal(f.closes(), 0); assert.equal(existsSync(f.marker), false)
})
