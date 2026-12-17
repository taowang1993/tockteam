import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseLauncherSearchResponse } from '../src/launcher-contract.ts'
import { createLauncherCoreSearch, LAUNCHER_CORE_ACTION_HANDLERS, type LauncherSearchOptions } from '../src/launcher-core-search.ts'
import type { LauncherInternalResultItem } from '../src/launcher-actions.ts'
import type { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { createUserRaycastLauncherSearch, USER_RAYCAST_FALLBACK_HANDLER } from '../src/user-raycast-launcher-search.ts'

function item(id: string, name: string, sourceExtension = 'TockTeam'): LauncherInternalResultItem {
  return {
    defaultAction: { argument: id, description: `Open ${name}`, handlerKey: 'focus-workbench' },
    description: `${name} destination`, id, name, sourceExtension,
  }
}
const searchOptions: LauncherSearchOptions = { fuzziness: 0.5, maxSearchResultItems: 10, searchEngineId: 'fuzzysort' }

test('nonblank searches append fallback rows in their own final section', async () => {
  const ordinary = item('ordinary', 'Target Query')
  const fallback = item('fallback', 'Fallback Result', 'ApplicationSearch')
  const queries: string[] = []
  const configured = {
    loadIndexedItems: async () => [ordinary],
    searchFallbacks: async (query: string) => { queries.push(query); return [ordinary, fallback, fallback] },
  }
  const core = createLauncherCoreSearch(configured)
  try {
    const result = await core.search('  target query  ', searchOptions)
    assert.deepEqual(queries, ['  target query  '])
    assert.deepEqual(result.after.map(row => row.id), ['ordinary', 'fallback'])
    assert.deepEqual(result.sections.map(section => section.id), ['results', 'fallbacks'])
    assert.deepEqual(result.sections.map(section => section.items.map(row => row.id)), [['ordinary'], ['fallback']])
  } finally { await core.close() }
})

test('blank searches skip fallback providers', async () => {
  let calls = 0
  const configured = {
    loadIndexedItems: async () => [item('ordinary', 'Ordinary Result')],
    searchFallbacks: async () => { calls++; return [item('fallback', 'Fallback Result')] },
  }
  const core = createLauncherCoreSearch(configured)
  try {
    const result = await core.search('   ', searchOptions)
    assert.equal(calls, 0)
    assert.deepEqual(result.sections.map(section => section.id), ['commands'])
    assert.equal(result.after.some(row => row.id === 'fallback'), false)
  } finally { await core.close() }
})

test('calculator and ordinary rows stay ahead of fallback rows, which keep only provider actions', async () => {
  const file = item('simple-file-search:fixture', 'Fixture File', 'SimpleFileSearch')
  const fallback = {
    ...item('fallback', 'Fixture Fallback', 'ApplicationSearch'),
    additionalActions: [{ argument: 'fallback', description: 'Open Provider Match', handlerKey: 'provider-open', hideWindowAfterInvocation: false, requiresConfirmation: false }],
  }
  const calculation = { ...item('calculator:instantResult', '42', 'Calculator') }
  const configured = {
    loadIndexedItems: async () => [file],
    searchInstant: async () => ({ before: [], after: [calculation] }),
    searchFallbacks: async () => [fallback],
  }
  const core = createLauncherCoreSearch(configured)
  try {
    const result = await core.search('fixture', searchOptions)
    assert.deepEqual(result.after.map(row => row.id), [calculation.id, file.id, fallback.id])
    assert.deepEqual(result.sections.map(section => section.id), ['results', 'fallbacks'])
    assert.ok(result.after.find(row => row.id === file.id)?.additionalActions?.some(action => action.handlerKey === 'launcher-add-favorite'))
    assert.deepEqual(result.after.find(row => row.id === fallback.id)?.additionalActions?.map(action => action.handlerKey), ['provider-open'])
    await assert.rejects(core.executeAction({
      actionId: 'launcher-action:fallback-mutation', argument: fallback.id, expiresAt: Date.now() + 30_000,
      handlerKey: LAUNCHER_CORE_ACTION_HANDLERS.addFavorite, hideWindowAfterInvocation: false,
      owner: { role: 'launcher', webContentsId: 1 }, requiresConfirmation: false,
      resultSetId: 'launcher-results:1', sourceExtension: 'ApplicationSearch',
    }), /unknown/u)
  } finally { await core.close() }
})

test('fallback rows are capped at 32 and never displace ordinary results under the 200-item cap', async () => {
  for (const ordinaryCount of [10, 190]) {
    const ordinary = Array.from({ length: ordinaryCount }, (_, index) => item(`ordinary-${index}`, `Fixture ordinary ${String(index).padStart(3, '0')}`))
    const fallbacks = Array.from({ length: 40 }, (_, index) => item(`fallback-${index}`, `Fixture fallback ${String(index).padStart(3, '0')}`, 'ApplicationSearch'))
    const configured = { loadIndexedItems: async () => ordinary, searchFallbacks: async () => fallbacks }
    const core = createLauncherCoreSearch(configured)
    try {
      const result = await core.search('fixture', { ...searchOptions, maxSearchResultItems: 200 })
      const resultIds = result.sections.find(section => section.id === 'results')?.items.map(row => row.id) ?? []
      const fallbackIds = result.sections.find(section => section.id === 'fallbacks')?.items.map(row => row.id) ?? []
      assert.equal(resultIds.length, ordinaryCount)
      assert.deepEqual(new Set(resultIds), new Set(ordinary.map(row => row.id)))
      assert.equal(fallbackIds.length, Math.min(32, 200 - ordinaryCount))
      assert.deepEqual(result.after.slice(0, ordinaryCount).map(row => row.id).toSorted(), ordinary.map(row => row.id).toSorted())
      assert.equal(result.after.length, Math.min(200, ordinaryCount + 32))
    } finally { await core.close() }
  }
})

test('an invalidated async fallback cannot publish stale results', async () => {
  let enter!: () => void, release!: () => void
  const entered = new Promise<void>(resolve => { enter = resolve })
  const held = new Promise<void>(resolve => { release = resolve })
  const configured = {
    loadIndexedItems: async () => [item('ordinary', 'Fixture Ordinary')],
    searchFallbacks: async () => { enter(); await held; return [item('late', 'Fixture Late', 'ApplicationSearch')] },
  }
  const core = createLauncherCoreSearch(configured)
  try {
    const pending = core.search('fixture', searchOptions)
    await entered
    core.invalidate('owner changed during fallback lookup')
    release()
    await assert.rejects(pending, /superseded|invalidated/u)
  } finally { release(); await core.close() }
})

test('a failed fallback lookup preserves ordinary matches with a generic status', async () => {
  const configured = {
    loadIndexedItems: async () => [item('ordinary', 'Fixture Ordinary')],
    searchFallbacks: async () => { throw new Error('/Users/private/Documents/search phrase') },
  }
  const core = createLauncherCoreSearch(configured)
  try {
    const result = await core.search('fixture', searchOptions)
    assert.deepEqual(result.after.map(row => row.id), ['ordinary'])
    assert.equal(result.status.lastError, 'TockLauncher provider failed')
    assert.equal(JSON.stringify(result).includes('/Users/private'), false)
    assert.deepEqual(result.sections.map(section => section.id), ['results'])
  } finally { await core.close() }
})

test('the public search codec accepts fallback-only and result-plus-fallback layouts but rejects opening mixes', () => {
  const row = (id: string) => ({
    defaultAction: { actionId: `launcher-action:${id}`, description: `Open ${id}` },
    description: `${id} destination`, id, name: id, sourceExtension: 'ApplicationSearch',
  })
  const status = { indexedItemCount: 0, rescanStatus: 'idle' }
  const fallback = row('fallback')
  const fallbackOnly = parseLauncherSearchResponse({
    after: [fallback], before: [], resultSetId: 'launcher-results:7',
    sections: [{ id: 'fallbacks', items: [fallback] }], status,
  })
  assert.deepEqual(fallbackOnly.sections.map(section => section.id), ['fallbacks'])
  const ordinary = row('ordinary')
  const combined = parseLauncherSearchResponse({
    after: [ordinary, fallback], before: [], resultSetId: 'launcher-results:8',
    sections: [{ id: 'results', items: [ordinary] }, { id: 'fallbacks', items: [fallback] }], status,
  })
  assert.deepEqual(combined.sections.map(section => section.id), ['results', 'fallbacks'])
  assert.throws(() => parseLauncherSearchResponse({
    after: [ordinary, fallback], before: [], resultSetId: 'launcher-results:9',
    sections: [{ id: 'commands', items: [ordinary] }, { id: 'fallbacks', items: [fallback] }], status,
  }), /mixed with opening sections/u)
})

for (const outcome of ['resolves', 'rejects']) test('a superseded instant search that ' + outcome + ' cannot cancel the newer installed fallback scan', async () => {
  const slow = Promise.withResolvers<void>(), scanning = Promise.withResolvers<void>(), resume = Promise.withResolvers<void>()
  const terms: string[] = [], digest = 'e'.repeat(64), choice = { installationId: 'legacy', command: 'lookup' }
  const command = { command: choice.command, mode: 'view', launch: { title: 'Lookup', digest }, launcherArtwork: { png: Buffer.from([1]) } }
  const catalog = { entry: () => ({ inventory: { enabled: true, candidate: { title: 'Fixture' }, commands: [command] } }) }
  const installed = createUserRaycastLauncherSearch(() => catalog as unknown as UserRaycastInstallCatalog, {
    readFallbacks: () => [choice], writeFallbacks: () => assert.fail('Search must not write settings'),
    createIconScan: () => ({ image: async () => {
      if (terms.length === 1) { scanning.resolve(); await resume.promise }
      return undefined
    } }),
  })
  const core = createLauncherCoreSearch({
    loadIndexedItems: async () => [item('ordinary', 'Current')],
    searchInstant: async term => {
      if (term === 'older') {
        await slow.promise
        if (outcome === 'rejects') throw Error('Old instant result failed')
      }
      return { before: [], after: [] }
    },
    searchFallbacks: term => { terms.push(term); return installed.searchFallbacks(term) },
  })
  try {
    await core.search('', searchOptions)
    const stale = assert.rejects(core.search('older', searchOptions), /superseded/u)
    const current = core.search('  current  ', searchOptions)
    await scanning.promise
    slow.resolve()
    await stale
    resume.resolve()
    const result = await current
    assert.deepEqual(result.after.map(row => row.id), ['ordinary', 'user-raycast-fallback:legacy:lookup'])
    assert.equal(result.status.lastError, undefined)
    assert.deepEqual(terms, ['  current  '])
    const action = result.sections.at(-1)!.items[0]!.defaultAction
    assert.equal(action.handlerKey, USER_RAYCAST_FALLBACK_HANDLER)
    assert.deepEqual(JSON.parse(action.argument), { ...choice, digest })
  } finally { slow.resolve(); resume.resolve(); await core.close() }
})

test('a superseded instant search does not start fallback discovery after the search field is cleared', async () => {
  const slow = Promise.withResolvers<void>(), terms: string[] = []
  const core = createLauncherCoreSearch({
    loadIndexedItems: async () => [item('ordinary', 'Current')],
    searchInstant: async () => { await slow.promise; return { before: [], after: [] } },
    searchFallbacks: term => { terms.push(term); return [] },
  })
  try {
    await core.search('', searchOptions)
    const stale = assert.rejects(core.search('older', searchOptions), /superseded/u)
    const opening = await core.search('   ', searchOptions)
    slow.resolve()
    await stale
    assert.deepEqual(terms, [])
    assert.deepEqual(opening.after.map(row => row.id), ['ordinary'])
  } finally { slow.resolve(); await core.close() }
})
