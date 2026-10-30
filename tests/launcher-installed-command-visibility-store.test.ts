import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING } from '../src/launcher-installed-command-visibility.ts'
import { createLauncherInstalledCommandVisibilityStore } from '../src/launcher-installed-command-visibility-store.ts'
import type { UserRaycastLauncherVisibilityUpdate } from '../src/user-raycast-launcher-visibility-contract.ts'

test('global command visibility defaults to true and accepts only a stored boolean', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-installed-visibility-default-'))
  const repository = await LauncherPersistenceRepository.open({ userDataPath: root, secureStorageAvailable: false })
  t.after(async () => { try { await repository.close() } finally { rmSync(root, { recursive: true, force: true }) } })
  const store = createLauncherInstalledCommandVisibilityStore(repository, { run: async operation => await operation(), signal: () => new AbortController().signal, changed: () => {} })
  assert.equal(store.read(), true)
  await repository.updateSetting(LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING, false)
  assert.equal(store.read(), false)
  const getSetting = repository.getSetting.bind(repository)
  repository.getSetting = ((key: string, fallback: unknown) => key === LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING ? 'false' : getSetting(key, fallback)) as typeof repository.getSetting
  assert.throws(() => store.read(), /visibility|boolean|read/i)
})

test('queued writes snapshot caller data and reject an imported change without overwriting it', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-installed-visibility-queue-'))
  const repository = await LauncherPersistenceRepository.open({ userDataPath: root, secureStorageAvailable: false })
  t.after(async () => { try { await repository.close() } finally { rmSync(root, { recursive: true, force: true }) } })
  await repository.updateSettings({ [LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING]: false, favorites: ['destination:keep'] })
  let release!: () => void
  const waiting = new Promise<void>(resolve => { release = resolve })
  const store = createLauncherInstalledCommandVisibilityStore(repository, { run: async operation => { await waiting; await operation() }, signal: () => new AbortController().signal, changed: () => {} })
  const draft = { visible: true, previousVisible: false }
  const pending = store.write(draft, () => true)
  draft.visible = false
  release()
  await pending
  assert.equal(store.read(), true, 'The queued write uses the request snapshot')
  assert.deepEqual(repository.getSetting('favorites', []), ['destination:keep'])

  let unblock!: () => void
  const gate = new Promise<void>(resolve => { unblock = resolve })
  const imported = createLauncherInstalledCommandVisibilityStore(repository, { run: async operation => { await gate; await operation() }, signal: () => new AbortController().signal, changed: () => {} })
  const stale: UserRaycastLauncherVisibilityUpdate = { visible: false, previousVisible: true }
  const staleWrite = imported.write(stale, () => true)
  await repository.updateSetting(LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING, false)
  const rejected = assert.rejects(staleWrite, /changed|reload/i)
  unblock()
  await rejected
  assert.equal(imported.read(), false)
})

test('retired and aborted owners cannot write the global setting', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-installed-visibility-owner-'))
  const repository = await LauncherPersistenceRepository.open({ userDataPath: root, secureStorageAvailable: false })
  t.after(async () => { try { await repository.close() } finally { rmSync(root, { recursive: true, force: true }) } })
  let writes = 0, changes = 0
  const updateSetting = repository.updateSetting.bind(repository)
  repository.updateSetting = async (key, value, signal) => { writes++; await updateSetting(key, value, signal) }
  const controller = new AbortController()
  const store = createLauncherInstalledCommandVisibilityStore(repository, { run: async operation => await operation(), signal: () => controller.signal, changed: () => { changes++ } })
  await assert.rejects(store.write({ visible: false, previousVisible: true }, () => false), /current|owner|editor changed/i)
  controller.abort()
  await assert.rejects(store.write({ visible: false, previousVisible: true }, () => true), /abort|cancel|owner|editor changed/i)
  assert.equal(writes, 0)
  assert.equal(changes, 0)
  assert.equal(store.read(), true)
})

test('failed persistence and lost post-write confirmation still publish the persisted value', async t => {
  let failedChanges = 0
  const failing = createLauncherInstalledCommandVisibilityStore({
    getSetting: <T>(_key: string, fallback: T) => fallback,
    updateSetting: async () => { throw Error('Storage unavailable') },
  }, { run: async operation => await operation(), signal: () => new AbortController().signal, changed: () => { failedChanges++ } })
  await assert.rejects(failing.write({ visible: false, previousVisible: true }, () => true), /storage unavailable/i)
  assert.equal(failedChanges, 1)

  const root = mkdtempSync(join(tmpdir(), 'tockteam-installed-visibility-confirm-'))
  const repository = await LauncherPersistenceRepository.open({ userDataPath: root, secureStorageAvailable: false })
  t.after(async () => { try { await repository.close() } finally { rmSync(root, { recursive: true, force: true }) } })
  let current = true
  const publications: boolean[] = []
  const store = createLauncherInstalledCommandVisibilityStore(repository, {
    run: async operation => await operation(), signal: () => new AbortController().signal,
    changed: () => { publications.push(repository.getSetting(LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING, true)) },
  })
  const updateSetting = repository.updateSetting.bind(repository)
  repository.updateSetting = async (key, value, signal) => { await updateSetting(key, value, signal); current = false }
  await assert.rejects(store.write({ visible: false, previousVisible: true }, () => current), /current|owner|confirm|editor changed/i)
  assert.deepEqual(publications, [false])
  assert.equal(store.read(), false)
})

test('global visibility survives a cold repository reopen and preserves unrelated settings', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-installed-visibility-reopen-'))
  let repository = await LauncherPersistenceRepository.open({ userDataPath: root, secureStorageAvailable: false })
  try {
    await repository.updateSettings({ [LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING]: false, favorites: ['destination:keep'], 'searchEngine.excludedItems': ['other-provider:hidden'] })
    const store = createLauncherInstalledCommandVisibilityStore(repository, { run: async operation => await operation(), signal: () => new AbortController().signal, changed: () => {} })
    await store.write({ visible: true, previousVisible: false }, () => true)
    await repository.close()
    repository = await LauncherPersistenceRepository.open({ userDataPath: root, secureStorageAvailable: false })
    const reopened = createLauncherInstalledCommandVisibilityStore(repository, { run: async operation => await operation(), signal: () => new AbortController().signal, changed: () => {} })
    assert.equal(reopened.read(), true)
    assert.deepEqual(repository.getSetting('favorites', []), ['destination:keep'])
    assert.deepEqual(repository.getSetting('searchEngine.excludedItems', []), ['other-provider:hidden'])
  } finally { try { await repository.close() } finally { rmSync(root, { recursive: true, force: true }) } }
})
