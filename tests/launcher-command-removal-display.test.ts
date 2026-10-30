import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstallSelection } from '../src/user-raycast-install-selection.ts'
import { createLauncherCommandAliasStore } from '../src/launcher-command-alias-store.ts'
import { createLauncherCommandVisibilityStore } from '../src/launcher-command-visibility-store.ts'
import { createLauncherCommandSettingsRetirement } from '../src/launcher-command-settings-retirement.ts'

test('explicit removal retires all owned display choices while retaining other installation slots', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-display-removal-')), source = join(root, 'source'), marker = join(root, 'executed')
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'display-removal', title: 'Display Removal', author: 'First Party', commands: [{ name: 'run', title: 'Run Command', mode: 'view' }] }))
  writeFileSync(join(source, 'run.js'), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'unexpected')`)
  const repository = await LauncherPersistenceRepository.open({ userDataPath: join(root, 'data'), secureStorageAvailable: false })
  t.after(async () => { try { await repository.close() } finally { rmSync(root, { recursive: true, force: true }) } })
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const prepared = await catalog.prepare(source, 'run'), installed = await catalog.approve(prepared.digest)
  await catalog.select(installed.id, prepared.digest)
  const own = `user-raycast:${installed.id}:run`, other = `user-raycast:${'b'.repeat(64)}:run`, lookalike = `user-raycast:${installed.id}-other:run`
  const options = { run: async (operation: () => Promise<void>) => await operation(), signal: () => new AbortController().signal, changed: () => {} }
  const aliases = createLauncherCommandAliasStore(repository, options), visibility = createLauncherCommandVisibilityStore(repository, options)
  let stopped = false
  const selection = new UserRaycastInstallSelection({ catalog, commandAliases: aliases, commandVisibility: visibility, retireCommandSettings: createLauncherCommandSettingsRetirement(repository, options), blocked: () => false, close: async () => { stopped = true } })
  await repository.updateSettings({
    favorites: [other, own, 'unavailable:kept'], 'searchEngine.excludedItems': [own, other, lookalike],
    'searchEngine.commandAliases': [{ installationId: installed.id, command: 'run', alias: 'Remove This' }, { installationId: 'b'.repeat(64), command: 'run', alias: 'Keep This' }],
    'searchEngine.commandShortcuts': [{ installationId: installed.id, command: 'run', accelerator: 'Command+Alt+R' }, { installationId: 'b'.repeat(64), command: 'run', accelerator: 'Command+Alt+K' }],
  })
  await selection.mutate('remove', { id: installed.id, digest: prepared.digest }, () => true)
  assert.deepEqual(repository.getSetting('favorites', []), [other, 'unavailable:kept'])
  assert.deepEqual(repository.getSetting('searchEngine.excludedItems', []), [other, lookalike])
  assert.deepEqual(repository.getSetting('searchEngine.commandAliases', []), [{ installationId: 'b'.repeat(64), command: 'run', alias: 'Keep This' }])
  assert.deepEqual(repository.getSetting('searchEngine.commandShortcuts', []), [{ installationId: 'b'.repeat(64), command: 'run', accelerator: 'Command+Alt+K' }])
  assert.equal(stopped, true)
  assert.equal(installed.install.status().installed, false)
  assert.equal(existsSync(marker), false)
})

test('queued removal revalidates selected installation before publishing display-choice cleanup', async () => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-display-removal-owner-'))
  const source = join(root, 'source'), otherSource = join(root, 'other-source')
  const marker = join(root, 'executed'), otherMarker = join(root, 'other-executed')
  mkdirSync(source); mkdirSync(otherSource)
  const writeFixture = (directory: string, name: string, title: string, command: string, markerPath: string) => {
    writeFileSync(join(directory, 'package.json'), JSON.stringify({ name, title, author: 'First Party', commands: [{ name: command, title, mode: 'view' }] }))
    writeFileSync(join(directory, `${command}.js`), `require('node:fs').writeFileSync(${JSON.stringify(markerPath)}, 'unexpected')`)
  }
  writeFixture(source, 'display-removal-first', 'First Fixture', 'run', marker)
  writeFixture(otherSource, 'display-removal-second', 'Second Fixture', 'start', otherMarker)

  let repository: LauncherPersistenceRepository | undefined
  let release!: () => void, entered!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  const queued = new Promise<void>(resolve => { entered = resolve })
  let released = false
  try {
    repository = await LauncherPersistenceRepository.open({ userDataPath: join(root, 'data'), secureStorageAvailable: false })
    const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
    const prepared = await catalog.prepare(source, 'run'), installed = await catalog.approve(prepared.digest)
    await catalog.select(installed.id, prepared.digest)
    const otherPrepared = await catalog.prepare(otherSource, 'start'), other = await catalog.approve(otherPrepared.digest)
    await catalog.select(installed.id, prepared.digest)
    const own = `user-raycast:${installed.id}:run`, otherId = `user-raycast:${'b'.repeat(64)}:run`
    const initial = {
      favorites: [own, otherId],
      'searchEngine.excludedItems': [own, otherId],
      'searchEngine.commandAliases': [{ installationId: installed.id, command: 'run', alias: 'Remove This' }, { installationId: 'b'.repeat(64), command: 'run', alias: 'Keep This' }],
    }
    await repository.updateSettings(initial)
    const snapshots: Array<Readonly<Record<string, unknown>>> = []
    const snapshot = () => ({
      favorites: repository!.getSetting('favorites', []),
      'searchEngine.excludedItems': repository!.getSetting('searchEngine.excludedItems', []),
      'searchEngine.commandAliases': repository!.getSetting('searchEngine.commandAliases', []),
    })
    const options = {
      run: async (operation: () => Promise<void>) => { entered(); await gate; await operation() },
      signal: () => new AbortController().signal,
      changed: () => { snapshots.push(snapshot()) },
    }
    const selection = new UserRaycastInstallSelection({
      catalog,
      commandAliases: createLauncherCommandAliasStore(repository, options),
      commandVisibility: createLauncherCommandVisibilityStore(repository, options),
      retireCommandSettings: createLauncherCommandSettingsRetirement(repository, options),
      blocked: () => false,
      close: async () => {},
    })
    const removal = selection.mutate('remove', { id: installed.id, digest: prepared.digest }, () => true)
    await queued
    await catalog.select(other.id, otherPrepared.digest)
    release(); released = true
    await assert.rejects(removal, /changed|selection/i)
    assert.deepEqual(snapshots, [], 'A stale queued removal must not publish cleanup or recovery settings changes')
    assert.deepEqual(snapshot(), initial)
    assert.equal(installed.install.status().installed, true)
    assert.equal(other.install.status().installed, true)
    assert.equal(existsSync(marker), false)
    assert.equal(existsSync(otherMarker), false)
  } finally {
    if (!released) release()
    try { await repository?.close() } finally { rmSync(root, { recursive: true, force: true }) }
  }
})
