import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import type { LauncherActionRecord, LauncherInternalAction, LauncherInternalResultItem } from '../src/launcher-actions.ts'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { createUserRaycastLauncherSearch } from '../src/user-raycast-launcher-search.ts'

type FallbackSettings = readonly Readonly<{ installationId: string; command: string }>[]
type FallbackSearchApi = ReturnType<typeof createUserRaycastLauncherSearch>

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-fallback-search-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const catalog = new UserRaycastInstallCatalog({ root: join(root, 'catalog'), legacyRoot: join(root, 'legacy') })
  const marker = join(root, 'imported')
  const source = (slug: string, author: string) => {
    const folder = mkdtempSync(join(root, 'source-'))
    mkdirSync(folder, { recursive: true })
    writeFileSync(join(folder, 'package.json'), JSON.stringify({ name: slug, author, title: `${author} extension`, version: '1', commands: [{ name: 'run', mode: 'view' }, { name: 'quiet', mode: 'no-view' }, { name: 'menu', mode: 'menu-bar' }] }))
    for (const command of ['run', 'quiet', 'menu']) writeFileSync(join(folder, `${command}.js`), `require('node:fs').writeFileSync(${JSON.stringify(marker)}, 'imported')`)
    return folder
  }
  const admit = async (folder: string) => {
    const staged = await catalog.prepare(folder, 'run')
    const installed = await catalog.approve(staged.digest)
    installed.install.enable()
    return installed
  }
  const createSearch = (readFallbacks: () => FallbackSettings = () => [], writeFallbacks: (value: FallbackSettings) => void | Promise<void> = () => {}) => {
    return createUserRaycastLauncherSearch(() => catalog, { readFallbacks, writeFallbacks })
  }
  return { root, marker, catalog, source, admit, createSearch }
}

function actionRecord(item: LauncherInternalResultItem, action: LauncherInternalAction, isDefault = false): LauncherActionRecord {
  return {
    actionId: `launcher-action:${item.id.replace(/[^a-zA-Z0-9-]/gu, '-')}`,
    argument: action.argument,
    expiresAt: Date.now() + 60_000,
    handlerKey: action.handlerKey,
    hideWindowAfterInvocation: action.hideWindowAfterInvocation ?? false,
    isDefaultAction: isDefault,
    owner: { role: 'launcher', webContentsId: 1 },
    requiresConfirmation: action.requiresConfirmation ?? false,
    resultItemId: item.id,
    resultSetId: 'launcher-results:1',
    sourceExtension: item.sourceExtension,
    ...(action.acceptsCommandInput ? { acceptsCommandInput: true as const } : {}),
  }
}

function perform(search: FallbackSearchApi, item: LauncherInternalResultItem, handler: string): Promise<unknown> {
  const action = [item.defaultAction, ...(item.additionalActions ?? [])].find(candidate => candidate.handlerKey === handler)
  assert.ok(action, `expected action ${handler} on ${item.id}`)
  return search.executeAction(actionRecord(item, action, action === item.defaultAction))
}

test('ordinary installed commands offer an explicit Add to Fallbacks action without importing code', async t => {
  const f = fixture(t)
  const first = await f.admit(f.source('same-slug', 'First Author'))
  const second = await f.admit(f.source('same-slug', 'Second Author'))
  const search = f.createSearch()
  const rows = await search.loadIndexedItems()
  const firstRow = rows.find(row => row.id === `user-raycast:${first.id}:run`)!
  const secondRow = rows.find(row => row.id === `user-raycast:${second.id}:run`)!

  assert.deepEqual(firstRow.additionalActions?.map(action => action.description), ['Add to Fallbacks'])
  assert.deepEqual(secondRow.additionalActions?.map(action => action.description), ['Add to Fallbacks'])
  assert.equal(firstRow.additionalActions?.[0]?.handlerKey, 'user-raycast-add-fallback')
  assert.equal(firstRow.additionalActions?.[0]?.argument, JSON.stringify({ installationId: first.id, command: 'run', digest: first.install.status().digest }))
  assert.equal(secondRow.additionalActions?.[0]?.argument, JSON.stringify({ installationId: second.id, command: 'run', digest: second.install.status().digest }))
  assert.equal(existsSync(f.marker), false, 'Searching and displaying settings actions must not execute installed modules')
})

test('chosen fallbacks are ordered, searchable, removable and persisted independently of selected installation', async t => {
  const f = fixture(t)
  const first = await f.admit(f.source('shared-name', 'First Namespace'))
  const second = await f.admit(f.source('shared-name', 'Second Namespace'))
  const third = await f.admit(f.source('third-name', 'Third Namespace'))
  let saved: FallbackSettings = []
  const writes: FallbackSettings[] = []
  const write = async (next: FallbackSettings) => { writes.push(next); saved = structuredClone(next) }
  const search = f.createSearch(() => saved, write), selectedBefore = f.catalog.selected()?.id
  const rows = await search.loadIndexedItems()
  const rowFor = (id: string, command = 'run') => rows.find(item => item.id === `user-raycast:${id}:${command}`)!
  await perform(search, rowFor(first.id), 'user-raycast-add-fallback')
  await perform(search, rowFor(second.id), 'user-raycast-add-fallback')
  await perform(search, rowFor(third.id), 'user-raycast-add-fallback')
  assert.deepEqual(saved, [first, second, third].map(item => ({ installationId: item.id, command: 'run' })))
  assert.equal(JSON.stringify(saved).includes('query'), false)
  assert.deepEqual(await search.searchFallbacks('   '), [])
  assert.deepEqual((await search.searchFallbacks('run')).map(item => item.id), [first, second, third].map(item => `user-raycast-fallback:${item.id}:run`))

  const firstFallback = (await search.searchFallbacks('run'))[0]!
  assert.deepEqual(firstFallback.additionalActions?.map(item => item.description), ['Remove From Fallbacks', 'Move Fallback Down'])
  await perform(search, firstFallback, 'user-raycast-fallback-down')
  assert.deepEqual(saved, [second, first, third].map(item => ({ installationId: item.id, command: 'run' })))
  const reopened = f.createSearch(() => saved, write)
  assert.deepEqual((await reopened.searchFallbacks('run')).map(item => item.id), [second, first, third].map(item => `user-raycast-fallback:${item.id}:run`))
  const nowFirst = (await reopened.searchFallbacks('run'))[1]!
  await perform(reopened, nowFirst, 'user-raycast-remove-fallback')
  assert.deepEqual(saved, [second, third].map(item => ({ installationId: item.id, command: 'run' })))
  assert.ok(writes.length >= 5, 'each accepted setting change must be written before becoming visible')
  assert.equal(f.catalog.selected()?.id, selectedBefore)
  assert.equal(existsSync(f.marker), false)
})

test('fallback rows are only configured commands and unavailable selections can be removed without launching', async t => {
  const f = fixture(t), installed = await f.admit(f.source('available-extension', 'Available Owner'))
  let saved: FallbackSettings = [{ installationId: installed.id, command: 'run' }, { installationId: installed.id, command: 'quiet' }, { installationId: installed.id, command: 'menu' }]
  const search = f.createSearch(() => saved, next => { saved = structuredClone(next) })
  const rows = await search.searchFallbacks('available')
  assert.deepEqual(rows.map(item => item.id), ['run', 'quiet', 'menu'].map(command => `user-raycast-fallback:${installed.id}:${command}`))
  const menu = rows.find(item => item.id.endsWith(':menu'))!
  assert.equal(menu.commandInput, undefined, 'an imported menu choice is removable but cannot launch with search text')
  assert.equal(menu.defaultAction.handlerKey, 'user-raycast-remove-fallback')
  installed.install.disable()
  const unavailable = (await search.searchFallbacks('available'))[0]!
  assert.equal(unavailable.id, `user-raycast-fallback:${installed.id}:run`)
  assert.equal(unavailable.commandInput, undefined)
  assert.equal(unavailable.defaultAction.handlerKey, 'user-raycast-remove-fallback')
  await perform(search, unavailable, 'user-raycast-remove-fallback')
  assert.deepEqual(saved, [{ installationId: installed.id, command: 'quiet' }, { installationId: installed.id, command: 'menu' }])
  assert.equal(existsSync(f.marker), false, 'unavailable and menu-bar rows never import command modules')
})

test('fallback actions reject stale additions and failed persistence without showing a false change', async t => {
  const f = fixture(t), folder = f.source('mutable-extension', 'Mutable Owner'), installed = await f.admit(folder)
  let saved: FallbackSettings = []
  let failWrites = false
  const search = f.createSearch(() => saved, async next => {
    if (failWrites) throw Error('private settings path failure')
    saved = structuredClone(next)
  })
  const stale = (await search.loadIndexedItems()).find(item => item.id === `user-raycast:${installed.id}:run`)!
  writeFileSync(join(folder, 'run.js'), 'exports.default = () => {}')
  const update = await f.catalog.prepare(folder, 'run')
  const updated = await f.catalog.approve(update.digest)
  await assert.rejects(perform(search, stale, 'user-raycast-add-fallback'))
  assert.deepEqual(saved, [])

  updated.install.enable()
  const current = (await search.loadIndexedItems()).find(item => item.id === `user-raycast:${installed.id}:run`)!
  failWrites = true
  await assert.rejects(perform(search, current, 'user-raycast-add-fallback'))
  assert.deepEqual(saved, [], 'failed persistence must leave the fallback list unchanged')
  failWrites = false
  assert.deepEqual(await search.searchFallbacks('mutable'), [])
  assert.equal(existsSync(f.marker), false)
})

test('a full fallback list does not offer an Add action that cannot succeed', async t => {
  const f = fixture(t), installed = await f.admit(f.source('capacity-extension', 'Capacity Owner'))
  let saved: FallbackSettings = Array.from({ length: 32 }, (_, index) => ({ installationId: 'legacy', command: 'other' + index }))
  const search = f.createSearch(() => saved, next => { saved = next })
  const rows = await search.loadIndexedItems(), row = rows.find(item => item.id === `user-raycast:${installed.id}:run`)!
  assert.equal(row.additionalActions?.some(action => action.handlerKey === 'user-raycast-add-fallback') ?? false, false)
  saved = saved.slice(1)
  const refreshed = (await search.loadIndexedItems()).find(item => item.id === row.id)!
  assert.equal(refreshed.additionalActions?.[0]?.description, 'Add to Fallbacks')
  assert.equal(existsSync(f.marker), false)
})
