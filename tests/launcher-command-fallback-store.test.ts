import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { LAUNCHER_COMMAND_FALLBACK_SETTING, type LauncherCommandFallback } from '../src/launcher-command-fallbacks.ts'
import { createLauncherCommandFallbackStore } from '../src/launcher-command-fallback-store.ts'

const first: LauncherCommandFallback = { installationId: 'legacy', command: 'translate' }
const second: LauncherCommandFallback = { installationId: 'a'.repeat(64), command: 'open' }
const third: LauncherCommandFallback = { installationId: 'b'.repeat(64), command: 'run' }

async function openRepository(t: TestContext, name: string) {
  const root = mkdtempSync(join(tmpdir(), `tockteam-fallback-${name}-`))
  const repository = await LauncherPersistenceRepository.open({ userDataPath: root, secureStorageAvailable: false })
  t.after(async () => { try { await repository.close() } finally { rmSync(root, { recursive: true, force: true }) } })
  return { root, repository }
}

const storeFor = (repository: Pick<LauncherPersistenceRepository, 'getSetting' | 'updateSetting'>, overrides: { run?: (operation: () => Promise<void>) => Promise<void>; signal?: () => AbortSignal; changed?: () => void } = {}) =>
  createLauncherCommandFallbackStore(repository, {
    run: overrides.run ?? (async operation => await operation()),
    signal: overrides.signal ?? (() => new AbortController().signal),
    changed: overrides.changed ?? (() => {}),
  })

test('empty defaults, malformed reads and invalid removals stay closed to writes', async t => {
  const { repository } = await openRepository(t, 'validation')
  const store = storeFor(repository)
  assert.deepEqual(store.read(), [])
  await repository.updateSetting(LAUNCHER_COMMAND_FALLBACK_SETTING, [first, second])
  const getSetting = repository.getSetting.bind(repository)
  repository.getSetting = ((key: string, fallback: unknown) => key === LAUNCHER_COMMAND_FALLBACK_SETTING ? [{ installationId: 'legacy', command: '../bad' }] : getSetting(key, fallback)) as typeof repository.getSetting
  assert.throws(() => store.read(), /could not be read/i)
  repository.getSetting = getSetting as typeof repository.getSetting

  let writes = 0
  const updateSetting = repository.updateSetting.bind(repository)
  repository.updateSetting = async (key, value, signal) => { writes++; await updateSetting(key, value, signal) }
  await assert.rejects(store.remove({ installationId: 'legacy', command: 'missing', previousChoices: [first, second] }, () => true), /invalid/i)
  assert.equal(writes, 0)
  assert.deepEqual(store.read(), [first, second])
})

test('removing an uninstalled selector preserves ordered unrelated choices and survives cold reopen', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-fallback-remove-reopen-'))
  let repository = await LauncherPersistenceRepository.open({ userDataPath: root, secureStorageAvailable: false })
  t.after(async () => { try { await repository.close() } finally { rmSync(root, { recursive: true, force: true }) } })
  await repository.updateSettings({
    [LAUNCHER_COMMAND_FALLBACK_SETTING]: [first, second, third],
    favorites: ['destination:keep'], 'searchEngine.excludedItems': ['other-provider:hidden'],
  })
  const store = storeFor(repository)
  await store.remove({ installationId: second.installationId, command: second.command, previousChoices: store.read() }, () => true)
  assert.deepEqual(store.read(), [first, third])
  assert.deepEqual(repository.getSetting('favorites', []), ['destination:keep'])
  assert.deepEqual(repository.getSetting('searchEngine.excludedItems', []), ['other-provider:hidden'])
  await repository.close()
  repository = await LauncherPersistenceRepository.open({ userDataPath: root, secureStorageAvailable: false })
  const reopened = storeFor(repository)
  assert.deepEqual(reopened.read(), [first, third])
  assert.deepEqual(repository.getSetting('favorites', []), ['destination:keep'])
  assert.deepEqual(repository.getSetting('searchEngine.excludedItems', []), ['other-provider:hidden'])
})

test('queued writes snapshot next and previous choices and preserve a newer imported value', async t => {
  const { repository } = await openRepository(t, 'queue-snapshot')
  await repository.updateSetting(LAUNCHER_COMMAND_FALLBACK_SETTING, [first, second])
  let release!: () => void
  let waiting = new Promise<void>(resolve => { release = resolve })
  const store = storeFor(repository, { run: async operation => { await waiting; await operation() } })
  const next = [second, third], previous = [first, second]
  const queued = store.write(next, previous, () => true)
  next[0] = first
  previous[0] = third
  release()
  await queued
  assert.deepEqual(store.read(), [second, third])

  const imported = [first, third]
  let unblock!: () => void
  waiting = new Promise<void>(resolve => { unblock = resolve })
  const pending = store.write([], [second, third], () => true)
  await repository.updateSetting(LAUNCHER_COMMAND_FALLBACK_SETTING, imported)
  const rejected = assert.rejects(pending, /changed|reload/i)
  unblock()
  await rejected
  assert.deepEqual(store.read(), imported)
})

test('a stale owner or aborted settings signal cannot write', async t => {
  const { repository } = await openRepository(t, 'owner')
  let writes = 0
  const updateSetting = repository.updateSetting.bind(repository)
  repository.updateSetting = async (key, value, signal) => { writes++; await updateSetting(key, value, signal) }
  const controller = new AbortController()
  const store = storeFor(repository, { signal: () => controller.signal })
  await assert.rejects(store.write([first], [], () => false), /owner changed|editor changed/i)
  controller.abort()
  await assert.rejects(store.write([first], [], () => true), /owner changed|editor changed/i)
  assert.equal(writes, 0)
  assert.deepEqual(store.read(), [])
})

test('failed persistence and lost post-write confirmation call changed and retain the real value', async () => {
  let failedChanges = 0
  const failing = storeFor({ getSetting: <T>(_key: string, fallback: T) => fallback, updateSetting: async () => { throw Error('Storage unavailable') } }, { changed: () => { failedChanges++ } })
  await assert.rejects(failing.write([first], [], () => true), /storage unavailable/i)
  assert.equal(failedChanges, 1)
  assert.deepEqual(failing.read(), [])

  let saved: readonly LauncherCommandFallback[] = [], current = true
  const published: Array<readonly LauncherCommandFallback[]> = []
  const repository = {
    getSetting: <T>(_key: string, fallback: T) => (saved ?? fallback) as T,
    updateSetting: async (_key: string, value: unknown) => { saved = value as readonly LauncherCommandFallback[]; current = false },
  }
  const store = createLauncherCommandFallbackStore(repository, { run: async operation => await operation(), signal: () => new AbortController().signal, changed: () => { published.push([...saved]) } })
  await assert.rejects(store.write([first], [], () => current), /owner changed|editor changed/i)
  assert.deepEqual(published, [[first]])
  assert.deepEqual(store.read(), [first])
})
