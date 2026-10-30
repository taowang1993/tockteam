import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import type { LauncherActionRecord } from '../src/launcher-actions.ts'
import { LauncherPersistenceRepository } from '../src/launcher-persistence.ts'
import { LAUNCHER_COMMAND_FALLBACK_SETTING } from '../src/launcher-command-fallbacks.ts'
import { createLauncherCommandFallbackStore } from '../src/launcher-command-fallback-store.ts'
import { createUserRaycastLauncherSearch, USER_RAYCAST_SEARCH_SOURCE } from '../src/user-raycast-launcher-search.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
// @ts-expect-error This proof deliberately extracts one production initializer without importing Main or Electron.
import { rootSearchMainBindings } from '../scripts/user-raycast-root-search-proof.mjs'

function catalogAt(root: string): UserRaycastInstallCatalog {
  return new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
}
function action(argument: string, handlerKey: string, resultItemId = 'fixture'): LauncherActionRecord {
  return {
    actionId: 'launcher-action:fallback-persistence', argument, expiresAt: Date.now() + 30_000,
    handlerKey, hideWindowAfterInvocation: false, isDefaultAction: false,
    owner: { role: 'launcher', webContentsId: 1 }, requiresConfirmation: false,
    resultItemId, resultSetId: 'launcher-results:1', sourceExtension: USER_RAYCAST_SEARCH_SOURCE,
  }
}

async function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-fallback-persistence-'))
  const userDataPath = join(root, 'user-data'), source = join(root, 'extension')
  mkdirSync(source)
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'fallback-fixture', author: 'Fixture Author', title: 'Fallback Fixture', version: '1', commands: [
    { name: 'alpha', mode: 'view' }, { name: 'beta', mode: 'view' },
  ] }))
  writeFileSync(join(source, 'alpha.js'), '// inert fixture; never imported')
  writeFileSync(join(source, 'beta.js'), '// inert fixture; never imported')
  let repository = await LauncherPersistenceRepository.open({ userDataPath, secureStorageAvailable: false })
  t.after(async () => { await repository.close(); rmSync(root, { recursive: true, force: true }) })
  const catalog = catalogAt(root)
  const prepared = await catalog.prepare(source, 'alpha')
  const approved = await catalog.approve(prepared.digest)
  approved.install.enable()
  const settingsOperations: Array<Readonly<{ mutation?: boolean }>> = []
  const mutationReasons: string[] = [], mutationOptions: Array<Readonly<{ invalidate?: boolean; rescan?: boolean }> | null> = [], signals: AbortSignal[] = []
  let beforeWrite = async () => {}
  const runLauncherSettingsOperation = async <T>(operation: () => Promise<T>, options: Readonly<{ mutation?: boolean }> = {}): Promise<T> => {
    settingsOperations.push(options)
    await beforeWrite()
    return await operation()
  }
  const runLauncherMutation = async <T>(reason: string, operation: (signal: AbortSignal) => Promise<T>, options?: Readonly<{ invalidate?: boolean; rescan?: boolean }>): Promise<T> => {
    mutationReasons.push(reason)
    mutationOptions.push(options ?? null)
    const controller = new AbortController(); signals.push(controller.signal)
    return await operation(controller.signal)
  }
  const assertLauncherSignal = (signal: AbortSignal): void => { if (signal.aborted) throw new Error('fixture mutation canceled') }
  const providerFor = (repository: LauncherPersistenceRepository, catalog: UserRaycastInstallCatalog) => {
    const commandFallbacks = runInNewContext(rootSearchMainBindings('fallback-store'), {
      createLauncherCommandFallbackStore, repository, runLauncherSettingsOperation, runLauncherMutation,
      launcherInvalidationController: { get signal() { return signals.at(-1) ?? new AbortController().signal } },
      launcherPersistentSetsSync: () => {},
    }) as ReturnType<typeof createLauncherCommandFallbackStore>
    return runInNewContext(rootSearchMainBindings('provider'), {
      createUserRaycastLauncherSearch, userRaycastCatalog: catalog, repository, commandFallbacks,
      userRaycastIconAssets: undefined,
      LAUNCHER_COMMAND_FALLBACK_SETTING, runLauncherSettingsOperation, runLauncherMutation, assertLauncherSignal,
    }) as ReturnType<typeof createUserRaycastLauncherSearch>
  }
  return { root, source, userDataPath, catalog, approved, settingsOperations, mutationReasons, mutationOptions, signals, providerFor, repository: () => repository, replaceRepository: (next: LauncherPersistenceRepository) => { repository = next }, beforeWrite: (next: typeof beforeWrite) => { beforeWrite = next } }
}

test('a queued Main search action cannot restore a saved text choice removed by a newer settings update', async t => {
  const f = await fixture(t), repository = f.repository(), provider = f.providerFor(repository, f.catalog)
  const original = [{ installationId: f.approved.id, command: 'alpha' }]
  await repository.updateSetting(LAUNCHER_COMMAND_FALLBACK_SETTING, original)
  const beta = (await provider.loadIndexedItems()).find(row => row.id === `user-raycast:${f.approved.id}:beta`)!
  const add = beta.additionalActions!.find(candidate => candidate.handlerKey === 'user-raycast-add-fallback')!
  const started = Promise.withResolvers<void>(), release = Promise.withResolvers<void>()
  f.beforeWrite(async () => { started.resolve(); await release.promise })
  const pending = provider.executeAction(action(add.argument, add.handlerKey, beta.id))
  const rejected = assert.rejects(pending, /changed|reload/i)
  try {
    await started.promise
    await repository.updateSetting(LAUNCHER_COMMAND_FALLBACK_SETTING, [])
    release.resolve()
    await rejected
    assert.deepEqual(repository.getSetting(LAUNCHER_COMMAND_FALLBACK_SETTING, []), [])
  } finally { release.resolve() }
})

test('the extracted Main provider persists ordered fallback choices across a cold reopen without saving query or changing command management state', async t => {
  const f = await fixture(t)
  const repository = f.repository(), catalog = f.catalog
  await repository.updateSettings({ favorites: ['unrelated-favorite'], 'searchEngine.excludedItems': ['unrelated-hidden'] })
  const beforeIdentity = catalog.installation(f.approved.id).installedIdentity()!
  const beforeSelection = catalog.selected().id
  const provider = f.providerFor(repository, catalog)
  const rows = await provider.loadIndexedItems()
  const alpha = rows.find(row => row.id === `user-raycast:${f.approved.id}:alpha`)!
  const beta = rows.find(row => row.id === `user-raycast:${f.approved.id}:beta`)!
  const addAlpha = alpha.additionalActions?.find(candidate => candidate.handlerKey === 'user-raycast-add-fallback')
  const addBeta = beta.additionalActions?.find(candidate => candidate.handlerKey === 'user-raycast-add-fallback')
  assert.ok(addAlpha); assert.ok(addBeta)

  const settingsPath = join(f.userDataPath, 'launcher', 'settings.json')
  const beforeInvalid = readFileSync(settingsPath)
  const alphaTarget = JSON.parse(addAlpha.argument) as Record<string, unknown>
  await assert.rejects(provider.executeAction(action(JSON.stringify({ ...alphaTarget, fallbackText: 'private search text' }), 'user-raycast-add-fallback', alpha.id)), /invalid/i)
  await assert.rejects(provider.executeAction(action(JSON.stringify({ ...alphaTarget, digest: 'z'.repeat(64) }), 'user-raycast-add-fallback', alpha.id)), /invalid/i)
  assert.deepEqual(readFileSync(settingsPath), beforeInvalid)
  assert.deepEqual(repository.getSetting(LAUNCHER_COMMAND_FALLBACK_SETTING, []), [])

  await provider.executeAction(action(addAlpha.argument, addAlpha.handlerKey, alpha.id))
  await provider.executeAction(action(addBeta.argument, addBeta.handlerKey, beta.id))
  const expected = [{ installationId: f.approved.id, command: 'alpha' }, { installationId: f.approved.id, command: 'beta' }]
  assert.deepEqual(repository.getSetting(LAUNCHER_COMMAND_FALLBACK_SETTING, []), expected)
  assert.deepEqual(repository.getSetting('favorites', []), ['unrelated-favorite'])
  assert.deepEqual(repository.getSetting('searchEngine.excludedItems', []), ['unrelated-hidden'])
  assert.deepEqual(f.settingsOperations.map(options => options.mutation), [true, true])
  assert.deepEqual(f.mutationReasons, ['launcher-command-fallback-mutation', 'launcher-command-fallback-mutation'])
  assert.deepEqual(f.mutationOptions, [null, null])
  assert.equal(f.signals.length, 2); assert.ok(f.signals.every(signal => !signal.aborted))
  assert.equal(catalog.selected().id, beforeSelection, 'Adding search fallbacks must not select a different command-management installation')
  assert.equal(catalog.installation(f.approved.id).installedIdentity()?.candidate.digest, beforeIdentity.candidate.digest)

  const privateQuery = 'private fallback query never persist'
  const fallbackRows = await provider.searchFallbacks(privateQuery)
  assert.deepEqual(fallbackRows.map(row => row.id), [
    `user-raycast-fallback:${f.approved.id}:alpha`, `user-raycast-fallback:${f.approved.id}:beta`,
  ])
  assert.ok(fallbackRows.every(row => row.commandInput === 'fallback'))
  assert.equal(JSON.stringify(fallbackRows).includes(privateQuery), false)
  assert.equal(readFileSync(settingsPath, 'utf8').includes(privateQuery), false)

  await repository.close()
  const reopenedRepository = await LauncherPersistenceRepository.open({ userDataPath: f.userDataPath, secureStorageAvailable: false })
  f.replaceRepository(reopenedRepository)
  const reopenedCatalog = catalogAt(f.root)
  const coldProvider = f.providerFor(reopenedRepository, reopenedCatalog)
  assert.deepEqual(reopenedRepository.getSetting(LAUNCHER_COMMAND_FALLBACK_SETTING, []), expected)
  assert.deepEqual((await coldProvider.searchFallbacks(privateQuery)).map(row => row.id), [
    `user-raycast-fallback:${f.approved.id}:alpha`, `user-raycast-fallback:${f.approved.id}:beta`,
  ])
  assert.equal(reopenedCatalog.selected().id, beforeSelection)
})
