import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { LAUNCHER_EXTENSION_APPEARANCES_SETTING, type LauncherExtensionAppearance, type LauncherExtensionAppearanceSetting } from '../src/launcher-extension-appearances.ts'
import { createLauncherExtensionAppearanceStore } from '../src/launcher-extension-appearance-store.ts'
import type { UserRaycastExtensionAppearanceUpdate } from '../src/user-raycast-extension-appearance-contract.ts'

const firstId = 'a'.repeat(64), secondId = 'b'.repeat(64)
const original = { installationId: firstId, symbol: 'sparkles', tint: 'blue' as const }
const other = { installationId: secondId, symbol: 'gear', tint: 'red' as const }
const replacement = { symbol: 'bolt.fill', tint: 'violet' as const }

async function repositoryFixture(t: TestContext, name: string) {
  const root = mkdtempSync(join(tmpdir(), `tockteam-extension-appearance-${name}-`))
  const repository = await LauncherPersistenceRepository.open({ userDataPath: root, secureStorageAvailable: false })
  t.after(async () => { try { await repository.close() } finally { rmSync(root, { recursive: true, force: true }) } })
  return { root, repository }
}

const storeFor = (repository: Pick<LauncherPersistenceRepository, 'getSetting' | 'updateSetting'>, options: {
  run?: (operation: () => Promise<void>) => Promise<void>
  signal?: () => AbortSignal
  changed?: () => void
  prepare?: (appearance: LauncherExtensionAppearance, isCurrent: () => boolean) => Promise<void>
} = {}) => createLauncherExtensionAppearanceStore(repository, {
  run: options.run ?? (async operation => await operation()),
  signal: options.signal ?? (() => new AbortController().signal),
  changed: options.changed ?? (() => {}),
  ...(options.prepare ? { prepare: options.prepare } : {}),
})

test('appearance choices default empty, update and reset one installation, and survive cold reopen', async t => {
  const { root, repository: initialRepository } = await repositoryFixture(t, 'persist')
  let repository = initialRepository
  assert.deepEqual(storeFor(repository).read(), [])
  await repository.updateSettings({ [LAUNCHER_EXTENSION_APPEARANCES_SETTING]: [original, other], favorites: ['destination:keep'], 'searchEngine.commandAliases': [{ installationId: firstId, command: 'run', alias: 'Keep Nickname' }] })
  const store = storeFor(repository)
  const savedRows = store.read()
  const update: UserRaycastExtensionAppearanceUpdate = { id: firstId, digest: firstId, appearance: replacement, previousAppearance: { symbol: original.symbol, tint: original.tint } }
  await store.write(update, () => true, savedRows)
  assert.deepEqual(store.read(), [{ installationId: firstId, ...replacement }, other])
  assert.deepEqual(repository.getSetting('favorites', []), ['destination:keep'])
  assert.deepEqual(repository.getSetting('searchEngine.commandAliases', []), [{ installationId: firstId, command: 'run', alias: 'Keep Nickname' }])
  await store.write({ ...update, appearance: null, previousAppearance: replacement }, () => true, store.read())
  assert.deepEqual(store.read(), [other])
  await repository.close()
  repository = await LauncherPersistenceRepository.open({ userDataPath: root, secureStorageAvailable: false })
  try {
    assert.deepEqual(storeFor(repository).read(), [other])
    assert.deepEqual(repository.getSetting('favorites', []), ['destination:keep'])
  } finally { await repository.close() }
})

test('a full appearance roster can update and reset existing choices before admitting another installation', async t => {
  const { repository } = await repositoryFixture(t, 'capacity')
  const full = Array.from({ length: 128 }, (_, index) => ({ installationId: index.toString(16).padStart(64, '0'), symbol: 'shippingbox', tint: 'blue' as const }))
  await repository.updateSetting(LAUNCHER_EXTENSION_APPEARANCES_SETTING, full)
  const store = storeFor(repository)
  const add = { id: 'legacy', digest: firstId, appearance: replacement, previousAppearance: null }
  await assert.rejects(store.write(add, () => true, store.read()), /too many/i)
  assert.deepEqual(store.read(), full)
  const first = full[0]!, request = { id: first.installationId, digest: firstId, appearance: replacement, previousAppearance: { symbol: first.symbol, tint: first.tint } }
  await store.write(request, () => true, store.read())
  assert.equal(store.read().length, 128)
  assert.deepEqual(store.read()[0], { installationId: first.installationId, ...replacement })
  await store.write({ ...request, appearance: null, previousAppearance: replacement }, () => true, store.read())
  await store.write(add, () => true, store.read())
  assert.equal(store.read().length, 128)
  assert.deepEqual(store.read().at(-1), { installationId: 'legacy', ...replacement })
})

test('queued appearance writes snapshot caller data and reject full-roster or prior-value conflicts', async t => {
  const { repository } = await repositoryFixture(t, 'queued')
  await repository.updateSetting(LAUNCHER_EXTENSION_APPEARANCES_SETTING, [original, other])
  let release!: () => void
  let waiting = new Promise<void>(resolve => { release = resolve })
  const store = storeFor(repository, { run: async operation => { await waiting; await operation() } })
  const rawRequest = { id: firstId, digest: firstId, appearance: { ...replacement }, previousAppearance: { symbol: original.symbol, tint: original.tint } }
  const request = rawRequest as unknown as UserRaycastExtensionAppearanceUpdate
  const expected: LauncherExtensionAppearanceSetting[] = [{ ...original }, { ...other }]
  const pending = store.write(request, () => true, expected)
  rawRequest.appearance.symbol = 'changed-after-submit'
  ;(expected[0] as { symbol: string }).symbol = 'changed-after-submit'
  release(); await pending
  assert.deepEqual(store.read(), [{ installationId: firstId, ...replacement }, other])

  const newer = [other, { installationId: firstId, symbol: 'leaf.fill', tint: 'green' as const }]
  waiting = new Promise<void>(resolve => { release = resolve })
  const stale = store.write({ id: firstId, digest: firstId, appearance: null, previousAppearance: replacement }, () => true, store.read())
  await repository.updateSetting(LAUNCHER_EXTENSION_APPEARANCES_SETTING, newer)
  const rejected = assert.rejects(stale, /changed|reload/i)
  release(); await rejected
  assert.deepEqual(store.read(), newer)

  await assert.rejects(store.write({ id: firstId, digest: firstId, appearance: replacement, previousAppearance: null }, () => true, store.read()), /changed|reload/i)
  assert.deepEqual(store.read(), newer)
})

test('stale and aborted owners prevent appearance persistence', async t => {
  const { repository } = await repositoryFixture(t, 'owner')
  await repository.updateSetting(LAUNCHER_EXTENSION_APPEARANCES_SETTING, [original])
  let writes = 0
  const updateSetting = repository.updateSetting.bind(repository)
  repository.updateSetting = async (key, value, signal) => { writes++; await updateSetting(key, value, signal) }
  const controller = new AbortController()
  const store = storeFor(repository, { signal: () => controller.signal })
  const request = { id: firstId, digest: firstId, appearance: replacement, previousAppearance: { symbol: original.symbol, tint: original.tint } }
  await assert.rejects(store.write(request, () => false, [original]), /editor changed/i)
  controller.abort()
  await assert.rejects(store.write(request, () => true, [original]), /editor changed/i)
  assert.equal(writes, 0)
  assert.deepEqual(store.read(), [original])
})

test('prepare receives an immutable snapshot, then rechecks owner and complete settings state', async t => {
  const { repository } = await repositoryFixture(t, 'prepare')
  await repository.updateSetting(LAUNCHER_EXTENSION_APPEARANCES_SETTING, [original, other])
  let entered!: () => void, release!: () => void
  const preparing = new Promise<void>(resolve => { entered = resolve }), gate = new Promise<void>(resolve => { release = resolve })
  let current = true, writes = 0, prepared: unknown
  const updateSetting = repository.updateSetting.bind(repository)
  repository.updateSetting = async (key, value, signal) => { writes++; await updateSetting(key, value, signal) }
  const store = storeFor(repository, { prepare: async (appearance, isCurrent) => {
    prepared = appearance
    assert.equal(Object.isFrozen(appearance), true)
    entered()
    await gate
    assert.equal(isCurrent(), false)
  } })
  const request = { id: firstId, digest: firstId, appearance: replacement, previousAppearance: { symbol: original.symbol, tint: original.tint } }
  const pending = store.write(request, () => current, [original, other])
  await preparing
  current = false
  release()
  await assert.rejects(pending, /editor changed/i)
  assert.deepEqual(prepared, replacement)
  assert.equal(writes, 0)
  assert.deepEqual(store.read(), [original, other])

  let preparedResets = 0
  const reset = storeFor(repository, { prepare: async () => { preparedResets++ } })
  await reset.write({ id: firstId, digest: firstId, appearance: null, previousAppearance: { symbol: original.symbol, tint: original.tint } }, () => true, [original, other])
  assert.equal(preparedResets, 0, 'resetting to the shipped appearance has no asset preparation')
  assert.deepEqual(reset.read(), [other])
})

test('a preparation result is discarded if the complete saved roster changed before persistence', async t => {
  const { repository } = await repositoryFixture(t, 'prepare-conflict')
  await repository.updateSetting(LAUNCHER_EXTENSION_APPEARANCES_SETTING, [original, other])
  let entered!: () => void, release!: () => void
  const preparing = new Promise<void>(resolve => { entered = resolve }), gate = new Promise<void>(resolve => { release = resolve })
  let writes = 0
  const updateSetting = repository.updateSetting.bind(repository)
  repository.updateSetting = async (key, value, signal) => { writes++; await updateSetting(key, value, signal) }
  const store = storeFor(repository, { prepare: async () => { entered(); await gate } })
  const request = { id: firstId, digest: firstId, appearance: replacement, previousAppearance: { symbol: original.symbol, tint: original.tint } }
  const pending = store.write(request, () => true, [original, other])
  await preparing
  const imported = [{ installationId: secondId, symbol: 'heart.fill', tint: 'pink' as const }, original]
  await updateSetting(LAUNCHER_EXTENSION_APPEARANCES_SETTING, imported)
  const rejected = assert.rejects(pending, /changed|reload/i)
  release(); await rejected
  assert.equal(writes, 0)
  assert.deepEqual(store.read(), imported)
})

test('failed storage and lost post-write confirmation notify the actual appearance state', async t => {
  let failedChanges = 0
  const failed = storeFor({ getSetting: <T>(_key: string, fallback: T) => fallback, updateSetting: async () => { throw Error('Appearance storage unavailable') } }, { changed: () => { failedChanges++ } })
  await assert.rejects(failed.write({ id: firstId, digest: firstId, appearance: { ...replacement }, previousAppearance: null }, () => true, []), /storage unavailable/i)
  assert.equal(failedChanges, 1)
  assert.deepEqual(failed.read(), [])

  const { repository } = await repositoryFixture(t, 'lost-confirmation')
  let current = true
  const observed: Array<readonly LauncherExtensionAppearanceSetting[]> = []
  const updateSetting = repository.updateSetting.bind(repository)
  repository.updateSetting = async (key, value, signal) => { await updateSetting(key, value, signal); current = false }
  const store = storeFor(repository, { changed: () => { observed.push(repository.getSetting(LAUNCHER_EXTENSION_APPEARANCES_SETTING, [])) } })
  await assert.rejects(store.write({ id: firstId, digest: firstId, appearance: { ...replacement }, previousAppearance: null }, () => current, []), /editor changed/i)
  assert.deepEqual(observed, [[{ installationId: firstId, ...replacement }]])
  assert.deepEqual(store.read(), [{ installationId: firstId, ...replacement }])
})
