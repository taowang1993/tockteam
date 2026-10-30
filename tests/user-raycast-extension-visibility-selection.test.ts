import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { LAUNCHER_COMMAND_ALIAS_SETTING } from '../src/launcher-command-aliases.ts'
import { LAUNCHER_COMMAND_VISIBILITY_SETTING, createLauncherCommandVisibilityStore } from '../src/launcher-command-visibility-store.ts'
import { createLauncherCommandAliasStore } from '../src/launcher-command-alias-store.ts'
import { type UserRaycastExtensionVisibilityUpdate } from '../src/user-raycast-extension-visibility-contract.ts'

type Run = (operation: () => Promise<void>) => Promise<void>
type Fixture = Awaited<ReturnType<typeof fixture>>

async function fixture(t: TestContext, run: Run = async operation => await operation(), changed: () => void = () => {}) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-extension-visibility-'))
  const source = join(root, 'source'), marker = join(root, 'executed')
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'extension-visibility-fixture', author: 'Fixture Author', title: 'Extension Visibility Fixture', commands: [
    { name: 'alpha', title: 'First Command', mode: 'view' }, { name: 'beta', title: 'Second Command', mode: 'view' },
  ] }))
  for (const name of ['alpha', 'beta']) writeFileSync(join(source, `${name}.js`), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'unexpected import')`)
  const repository = await LauncherPersistenceRepository.open({ userDataPath: join(root, 'data'), secureStorageAvailable: false })
  t.after(async () => { try { await repository.close() } finally { rmSync(root, { recursive: true, force: true }) } })
  const settingWrites: Array<Readonly<{ key: string; value: unknown }>> = []
  const updateSetting = repository.updateSetting.bind(repository)
  repository.updateSetting = async (key, value, signal) => {
    settingWrites.push({ key, value: structuredClone(value) })
    await updateSetting(key, value, signal)
  }
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const prepared = await catalog.prepare(source, 'alpha'), installed = await catalog.approve(prepared.digest)
  await catalog.select(installed.id, prepared.digest)
  const options = { run, signal: () => new AbortController().signal, changed }
  const commandVisibility = createLauncherCommandVisibilityStore(repository, options)
  const commandAliases = createLauncherCommandAliasStore(repository, options)
  const selection = new UserRaycastInstallSelection({ catalog, close: async () => {}, blocked: () => false, commandVisibility, commandAliases })
  return { root, source, marker, repository, catalog, prepared, installed, selection, commandVisibility, settingWrites }
}

const excludedId = (id: string, command: string) => `user-raycast:${id}:${command}`
const visibilityRequest = (state: Awaited<ReturnType<Fixture['selection']['state']>>, visible: boolean): UserRaycastExtensionVisibilityUpdate => ({
  id: state.selectedId!, digest: state.digest, visible,
  previousVisibility: state.commandVisibility!.map(({ command, visible: previous }) => ({ command, visible: previous })),
})

test('hide and show apply a complete disabled extension roster in one excluded-items update each', async t => {
  const writes: Array<Readonly<Record<string, unknown>>> = []
  const f = await fixture(t, async operation => await operation(), () => {
    writes.push({
      [LAUNCHER_COMMAND_VISIBILITY_SETTING]: f.repository.getSetting(LAUNCHER_COMMAND_VISIBILITY_SETTING, []),
      favorites: f.repository.getSetting('favorites', []),
      [LAUNCHER_COMMAND_ALIAS_SETTING]: f.repository.getSetting(LAUNCHER_COMMAND_ALIAS_SETTING, []),
    })
  })
  const alphaId = excludedId(f.installed.id, 'alpha'), betaId = excludedId(f.installed.id, 'beta')
  const otherExcluded = 'other-provider:hidden'
  const nickname = { installationId: f.installed.id, command: 'alpha', alias: 'First Nickname' }
  await f.repository.updateSettings({
    [LAUNCHER_COMMAND_VISIBILITY_SETTING]: [betaId, otherExcluded],
    favorites: [alphaId, 'destination:keep'],
    [LAUNCHER_COMMAND_ALIAS_SETTING]: [nickname],
  })
  await f.repository.recordUsage(alphaId, 20_000)
  const ranking = f.repository.readRanking()
  const state = await f.selection.state()
  assert.deepEqual(state.commandVisibility, [
    { command: 'alpha', title: 'First Command', visible: true },
    { command: 'beta', title: 'Second Command', visible: false },
  ])
  assert.equal(state.enabled, false)

  const hidden = await f.selection.updateExtensionVisibility(visibilityRequest(state, false), () => true)
  assert.deepEqual(hidden.commandVisibility?.map(row => [row.command, row.visible]), [['alpha', false], ['beta', false]])
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_VISIBILITY_SETTING, []), [betaId, otherExcluded, alphaId])
  assert.deepEqual(f.settingWrites, [{ key: LAUNCHER_COMMAND_VISIBILITY_SETTING, value: [betaId, otherExcluded, alphaId] }])
  assert.deepEqual(writes, [{
    [LAUNCHER_COMMAND_VISIBILITY_SETTING]: [betaId, otherExcluded, alphaId],
    favorites: [alphaId, 'destination:keep'], [LAUNCHER_COMMAND_ALIAS_SETTING]: [nickname],
  }])

  const shown = await f.selection.updateExtensionVisibility(visibilityRequest(hidden, true), () => true)
  assert.deepEqual(shown.commandVisibility?.map(row => [row.command, row.visible]), [['alpha', true], ['beta', true]])
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_VISIBILITY_SETTING, []), [otherExcluded])
  assert.deepEqual(f.settingWrites, [
    { key: LAUNCHER_COMMAND_VISIBILITY_SETTING, value: [betaId, otherExcluded, alphaId] },
    { key: LAUNCHER_COMMAND_VISIBILITY_SETTING, value: [otherExcluded] },
  ])
  assert.deepEqual(writes, [
    {
      [LAUNCHER_COMMAND_VISIBILITY_SETTING]: [betaId, otherExcluded, alphaId],
      favorites: [alphaId, 'destination:keep'], [LAUNCHER_COMMAND_ALIAS_SETTING]: [nickname],
    },
    {
      [LAUNCHER_COMMAND_VISIBILITY_SETTING]: [otherExcluded],
      favorites: [alphaId, 'destination:keep'], [LAUNCHER_COMMAND_ALIAS_SETTING]: [nickname],
    },
  ])
  assert.deepEqual(f.repository.getSetting('favorites', []), [alphaId, 'destination:keep'])
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_ALIAS_SETTING, []), [nickname])
  assert.deepEqual(f.repository.readRanking(), ranking)
  assert.equal(f.catalog.selected().id, f.installed.id)
  assert.equal(f.installed.install.status().enabled, false)
  assert.equal(existsSync(f.marker), false)
})

test('extension visibility requires the exact ordered current roster and exact prior saved visibility', async t => {
  let writes = 0
  const f = await fixture(t, async operation => await operation(), () => { writes++ })
  const state = await f.selection.state(), request = visibilityRequest(state, false)
  const rows = request.previousVisibility
  const failures: Array<UserRaycastExtensionVisibilityUpdate> = [
    { ...request, digest: 'b'.repeat(64) },
    { ...request, previousVisibility: rows.map(row => ({ ...row, command: 'not-built' })) },
    { ...request, previousVisibility: rows.slice(0, 1) },
    { ...request, previousVisibility: [...rows, { command: 'extra', visible: true }] },
    { ...request, previousVisibility: [...rows].reverse() },
    { ...request, previousVisibility: rows.map(row => ({ ...row, visible: !row.visible })) },
  ]
  await assert.rejects(f.selection.updateExtensionVisibility(request, () => false), /current|owner/i)
  for (const invalid of failures) await assert.rejects(f.selection.updateExtensionVisibility(invalid, () => true), /changed|roster|command|visibility|digest|selection/i)
  assert.equal(writes, 0)
  assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_VISIBILITY_SETTING, []), [])
  assert.equal(f.installed.install.status().enabled, false)
  assert.equal(existsSync(f.marker), false)
})

test('a selection change while extension visibility is queued rejects before any settings publication', async t => {
  let release!: () => void, entered!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  const queued = new Promise<void>(resolve => { entered = resolve })
  let released = false
  const snapshots: Array<Readonly<Record<string, unknown>>> = []
  let f: Fixture | undefined
  try {
    f = await fixture(t, async operation => { entered(); await gate; await operation() }, () => {
      snapshots.push({ [LAUNCHER_COMMAND_VISIBILITY_SETTING]: f!.repository.getSetting(LAUNCHER_COMMAND_VISIBILITY_SETTING, []) })
    })
    const otherSource = join(f.root, 'other-source')
    mkdirSync(otherSource)
    const otherMarker = join(f.root, 'other-executed')
    writeFileSync(join(otherSource, 'package.json'), JSON.stringify({ name: 'other-extension-visibility-fixture', author: 'Fixture Author', title: 'Other Visibility Fixture', commands: [
      { name: 'start', title: 'Other Command', mode: 'view' },
    ] }))
    writeFileSync(join(otherSource, 'start.js'), `require('node:fs').writeFileSync(${JSON.stringify(otherMarker)}, 'unexpected import')`)
    const otherPrepared = await f.catalog.prepare(otherSource, 'start'), other = await f.catalog.approve(otherPrepared.digest)
    await f.catalog.select(f.installed.id, f.prepared.digest)
    const before = f.repository.getSetting(LAUNCHER_COMMAND_VISIBILITY_SETTING, [])
    const state = await f.selection.state(), request = visibilityRequest(state, false)
    const pending = f.selection.updateExtensionVisibility(request, () => true)
    await queued
    await f.catalog.select(other.id, otherPrepared.digest)
    release(); released = true
    await assert.rejects(pending, /current|selection|changed|roster/i)
    assert.deepEqual(snapshots, [], 'The current roster must be revalidated while entering the settings queue')
    assert.deepEqual(f.repository.getSetting(LAUNCHER_COMMAND_VISIBILITY_SETTING, []), before)
    assert.equal(f.installed.install.status().enabled, false)
    assert.equal(other.install.status().installed, true)
    assert.equal(existsSync(f.marker), false)
    assert.equal(existsSync(otherMarker), false)
  } finally {
    if (!released) release()
  }
})
