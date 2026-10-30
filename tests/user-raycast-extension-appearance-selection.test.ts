import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import type { TestContext } from 'node:test'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { createLauncherExtensionAppearanceStore } from '../src/launcher-extension-appearance-store.ts'
import { createLauncherCommandSettingsRetirement } from '../src/launcher-command-settings-retirement.ts'
import { LAUNCHER_EXTENSION_APPEARANCES_SETTING } from '../src/launcher-extension-appearances.ts'
import { isUserRaycastStatus } from '../src/user-raycast-contract.ts'

async function fixture(t: TestContext, options: Readonly<{ installed?: boolean; retirement?: boolean; run?: (operation: () => Promise<void>) => Promise<void> }> = {}) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-extension-appearance-selection-extra-'))
  const source = join(root, 'source'), marker = join(root, 'executed')
  mkdirSync(source)
  if (options.installed !== false) {
    writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'appearance-extra-fixture', title: 'Appearance Extra Fixture', commands: [{ name: 'run', mode: 'view' }] }))
    writeFileSync(join(source, 'run.js'), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'unexpected')`)
  }
  const repository = await LauncherPersistenceRepository.open({ userDataPath: join(root, 'data'), secureStorageAvailable: false })
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const prepared = options.installed === false ? undefined : await catalog.prepare(source, 'run')
  const installed = prepared ? await catalog.approve(prepared.digest) : undefined
  let settingWrites = 0
  const updateSetting = repository.updateSetting.bind(repository)
  repository.updateSetting = (async (key: string, value: unknown, signal?: AbortSignal) => {
    settingWrites++
    return updateSetting(key, value, signal)
  }) as typeof repository.updateSetting
  const store = createLauncherExtensionAppearanceStore(repository, {
    run: options.run ?? (async operation => await operation()), signal: () => new AbortController().signal, changed: () => {},
  })
  const retirement = options.retirement ? createLauncherCommandSettingsRetirement(repository, {
    run: options.run ?? (async operation => await operation()), signal: () => new AbortController().signal, changed: () => {},
  }) : undefined
  let closes = 0
  const selection = new UserRaycastInstallSelection({ catalog, extensionAppearance: store, ...(retirement ? { retireCommandSettings: retirement } : {}), blocked: () => false, close: async () => { closes++ } })
  t.after(async () => { try { await repository.close() } finally { rmSync(root, { recursive: true, force: true }) } })
  return { root, marker, repository, catalog, prepared, installed, store, selection, closes: () => closes, settingWrites: () => settingWrites }
}

test('disabled extensions retain one inherited icon choice and can reset to original without running', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-extension-appearance-selection-')), source = join(root, 'source'), marker = join(root, 'executed')
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'appearance-fixture', title: 'Appearance Fixture', commands: [{ name: 'run', mode: 'view' }] }))
  writeFileSync(join(source, 'run.js'), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'unexpected')`)
  const repository = await LauncherPersistenceRepository.open({ userDataPath: join(root, 'data'), secureStorageAvailable: false })
  t.after(async () => { try { await repository.close() } finally { rmSync(root, { recursive: true, force: true }) } })
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const prepared = await catalog.prepare(source, 'run'), installed = await catalog.approve(prepared.digest)
  const store = createLauncherExtensionAppearanceStore(repository, { run: async operation => await operation(), signal: () => new AbortController().signal, changed: () => {} })
  let closes = 0
  const selection = new UserRaycastInstallSelection({ catalog, extensionAppearance: store, blocked: () => false, close: async () => { closes++ } })
  const before = await selection.state()
  assert.equal(before.extensionAppearance, null, 'An installed extension must expose its original appearance choice')
  const request = { id: installed.id, digest: prepared.digest, appearance: { symbol: 'shippingbox', tint: 'blue' as const }, previousAppearance: null }
  const changed = await selection.updateExtensionAppearance(request, () => true)
  assert.deepEqual(changed.extensionAppearance, request.appearance)
  assert.equal(changed.enabled, false)
  const reset = await selection.updateExtensionAppearance({ ...request, appearance: null, previousAppearance: request.appearance }, () => true)
  assert.equal(reset.extensionAppearance, null)
  assert.deepEqual(store.read(), [])
  assert.equal(catalog.selected().id, installed.id)
  assert.equal(installed.install.status().enabled, false)
  assert.equal(closes, 0)
  assert.equal(existsSync(marker), false)
})

test('appearance metadata is validated for an installed selection and omitted when nothing is installed', async t => {
  const installed = await fixture(t)
  const before = await installed.selection.state()
  assert.ok(isUserRaycastStatus(before))
  assert.equal(before.extensionAppearance, null)
  const empty = await fixture(t, { installed: false })
  const noInstall = await empty.selection.state()
  assert.ok(isUserRaycastStatus(noInstall))
  assert.equal(noInstall.extensionAppearance, undefined)
  assert.equal(noInstall.extensionAppearanceError, undefined)
  assert.equal(noInstall.installed, false)
  assert.equal(installed.settingWrites(), 0)
  assert.equal(empty.settingWrites(), 0)
})

test('malformed appearance storage produces a fixed metadata error while other state remains available', async t => {
  const f = await fixture(t)
  const getSetting = f.repository.getSetting.bind(f.repository)
  f.repository.getSetting = ((key: string, fallback: unknown) => key === LAUNCHER_EXTENSION_APPEARANCES_SETTING
    ? [{ installationId: '../private/path', symbol: 'bad', tint: 'blue' }]
    : getSetting(key, fallback)) as typeof f.repository.getSetting
  const state = await f.selection.state()
  assert.ok(isUserRaycastStatus(state))
  assert.equal(state.extensionAppearance, undefined)
  assert.match(state.extensionAppearanceError!, /could not be read/i)
  assert.doesNotMatch(state.extensionAppearanceError!, /private|path/u)
  assert.equal(state.installed, true)
  assert.equal(state.selectedId, f.installed!.id)
  assert.equal(state.launch?.command, 'run')
  assert.equal(f.settingWrites(), 0)
})

test('stale prior appearance, wrong identity or digest, and retired owner reject without settings writes', async t => {
  const f = await fixture(t), id = f.installed!.id, digest = f.prepared!.digest
  const current = { symbol: 'star', tint: 'slate' as const }
  await f.repository.updateSetting(LAUNCHER_EXTENSION_APPEARANCES_SETTING, [{ installationId: id, ...current }])
  const beforeWrites = f.settingWrites()
  const request = { id, digest, appearance: { symbol: 'heart', tint: 'pink' as const }, previousAppearance: null }
  await assert.rejects(f.selection.updateExtensionAppearance(request, () => true), /changed|reload/i)
  await assert.rejects(f.selection.updateExtensionAppearance({ ...request, id: 'b'.repeat(64) }, () => true), /selection|installed|unknown/i)
  await assert.rejects(f.selection.updateExtensionAppearance({ ...request, digest: 'c'.repeat(64) }, () => true), /selection|digest|changed/i)
  await assert.rejects(f.selection.updateExtensionAppearance({ ...request, previousAppearance: current }, () => false), /current|changed/i)
  assert.deepEqual(f.store.read(), [{ installationId: id, ...current }])
  assert.equal(f.settingWrites(), beforeWrites)
  assert.equal(f.closes(), 0)
  assert.equal(existsSync(f.marker), false)
})

test('queued appearance update rejects after selection changes before store admission', async t => {
  const runEntered = Promise.withResolvers<void>(), gate = Promise.withResolvers<void>()
  const f = await fixture(t, { run: async operation => { runEntered.resolve(); await gate.promise; await operation() } })
  const id = f.installed!.id, digest = f.prepared!.digest
  const otherSource = join(f.root, 'other-source')
  mkdirSync(otherSource)
  writeFileSync(join(otherSource, 'package.json'), JSON.stringify({ name: 'appearance-other-fixture', title: 'Other Fixture', commands: [{ name: 'run', mode: 'view' }] }))
  writeFileSync(join(otherSource, 'run.js'), 'throw new Error("must not import")')
  const otherPrepared = await f.catalog.prepare(otherSource, 'run'), other = await f.catalog.approve(otherPrepared.digest)
  await f.catalog.select(id, digest)
  const previous = [{ installationId: id, symbol: 'star', tint: 'slate' as const }]
  await f.repository.updateSetting(LAUNCHER_EXTENSION_APPEARANCES_SETTING, previous)
  const writes = f.settingWrites()
  const request = { id, digest, appearance: { symbol: 'heart', tint: 'pink' as const }, previousAppearance: { symbol: 'star', tint: 'slate' as const } }
  const pending = f.selection.updateExtensionAppearance(request, () => true)
  try {
    await runEntered.promise
    await f.catalog.select(other.id, otherPrepared.digest)
    gate.resolve()
    await assert.rejects(pending, /selection|changed|current/i)
    assert.equal(f.catalog.selected().id, other.id)
    assert.deepEqual(f.store.read(), previous)
    assert.equal(f.settingWrites(), writes)
    assert.equal(f.closes(), 0)
    assert.equal(existsSync(f.marker), false)
  } finally { gate.resolve() }
})

test('explicit removal retires only its appearance row and refuses without the cleanup coordinator', async t => {
  const f = await fixture(t, { retirement: true }), id = f.installed!.id, digest = f.prepared!.digest
  const other = { installationId: 'b'.repeat(64), symbol: 'globe', tint: 'blue' as const }
  await f.repository.updateSetting(LAUNCHER_EXTENSION_APPEARANCES_SETTING, [
    { installationId: id, symbol: 'star', tint: 'slate' }, other,
  ])
  await f.selection.mutate('remove', { id, digest }, () => true)
  assert.deepEqual(f.store.read(), [other])
  assert.equal(f.closes(), 1)
  assert.equal(existsSync(f.marker), false)

  const uncoordinated = await fixture(t)
  const ownId = uncoordinated.installed!.id, ownDigest = uncoordinated.prepared!.digest
  const saved = [{ installationId: ownId, symbol: 'star', tint: 'slate' as const }]
  await uncoordinated.repository.updateSetting(LAUNCHER_EXTENSION_APPEARANCES_SETTING, saved)
  await assert.rejects(uncoordinated.selection.mutate('remove', { id: ownId, digest: ownDigest }, () => true), /cleanup is unavailable/i)
  assert.deepEqual(uncoordinated.store.read(), saved)
  assert.equal(uncoordinated.catalog.installation(ownId).status().installed, true)
  assert.equal(existsSync(uncoordinated.marker), false)
})
