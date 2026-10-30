import assert from 'node:assert/strict'
import { crc32, deflateSync } from 'node:zlib'
import { test } from 'node:test'
import { LauncherActionStore, type LauncherInternalResultItem } from '../src/launcher-actions.ts'
import { createLauncherCoreSearch, LAUNCHER_CORE_ACTION_HANDLERS, type LauncherSearchOptions } from '../src/launcher-core-search.ts'

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type), data]), result = Buffer.alloc(data.length + 12)
  result.writeUInt32BE(data.length, 0); body.copy(result, 4); result.writeUInt32BE(crc32(body), data.length + 8)
  return result
}
function image(seed: number): string {
  const header = Buffer.alloc(13); header.writeUInt32BE(80, 0); header.writeUInt32BE(80, 4); header[8] = 8; header[9] = 6
  const pixels = Buffer.alloc(80 * (80 * 4 + 1))
  for (let y = 0; y < 80; y++) for (let x = 0; x < 80; x++) {
    const offset = y * 321 + 1 + x * 4
    pixels[offset] = seed; pixels[offset + 1] = 255 - seed; pixels[offset + 2] = seed ^ 0x80; pixels[offset + 3] = 255
  }
  const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', header), chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))])
  return `data:image/png;base64,${png.toString('base64')}`
}

const installedId = 'a'.repeat(64)
const chosen = image(40), updated = image(90), original = image(140)
const inherited = (id: string, name = 'Paint', options: Partial<LauncherInternalResultItem> = {}): LauncherInternalResultItem => ({
  id, name, description: 'Inert extension command', sourceExtension: 'User Extensions', inheritsExtensionIcon: true,
  imageUrl: original,
  defaultAction: { argument: 'inert-command', handlerKey: 'user-raycast-open', description: 'Open Command' },
  ...options,
})
const searchOptions = (searchEngineId: LauncherSearchOptions['searchEngineId']): LauncherSearchOptions => ({ fuzziness: 0.5, maxSearchResultItems: 40, searchEngineId })
const ids = (rows: readonly LauncherInternalResultItem[]) => rows.map(row => row.id)
const rowById = (rows: readonly LauncherInternalResultItem[], id: string) => rows.find(row => row.id === id)

test('both engines overlay only exact inheriting extension command IDs in indexed and opening-screen results', async () => {
  for (const searchEngineId of ['fuzzysort', 'Fuse.js'] as const) {
    const markerAbsent = inherited('user-raycast:legacy:marker-absent', 'No marker')
    const { inheritsExtensionIcon: _privateFlag, ...withoutMarker } = markerAbsent
    const rows: LauncherInternalResultItem[] = [
      inherited('user-raycast:legacy:pinned', 'Pinned'),
      inherited(`user-raycast:${installedId}:recent`, 'Recent'),
      inherited(`user-raycast:${installedId}:indexed`, 'Indexed'),
      inherited(`user-raycast-fallback:${installedId}:fallback`, 'Fallback'),
      inherited('user-raycast:legacy:own', 'Own icon', { inheritsExtensionIcon: false }),
      withoutMarker,
      inherited('user-raycast:legacy:bad:part', 'Malformed ID'),
      inherited('user-raycast:legacy:foreign', 'Other provider', { sourceExtension: 'TockTeam' }),
    ]
    const instantBefore = inherited(`user-raycast:${installedId}:instant-before`, 'Instant Before')
    const instantAfter = inherited(`user-raycast-fallback:${installedId}:instant-after`, 'Instant After')
    const core = createLauncherCoreSearch({
      initialExtensionIcons: [{ installationId: 'legacy', imageUrl: chosen }, { installationId: installedId, imageUrl: updated }],
      initialFavoriteItemIds: ['user-raycast:legacy:pinned'],
      initialRanking: [{ id: `user-raycast:${installedId}:recent`, lastUsedAt: Date.now(), score: 1, useCount: 1 }],
      initialIndexedItems: rows,
      loadIndexedItems: async () => rows,
      searchInstant: async () => ({ before: [instantBefore], after: [instantAfter] }),
      searchFallbacks: async () => [rows[3]!],
    })
    try {
      const empty = await core.search('', searchOptions(searchEngineId))
      assert.equal(rowById(empty.before, 'user-raycast:legacy:pinned')?.imageUrl, chosen)
      assert.equal(rowById(empty.sections.find(s => s.id === 'recent')?.items ?? [], `user-raycast:${installedId}:recent`)?.imageUrl, updated)
      assert.equal(rowById(empty.sections.find(s => s.id === 'commands')?.items ?? [], `user-raycast:${installedId}:indexed`)?.imageUrl, updated)
      assert.equal(rowById(empty.sections.flatMap(section => section.items), 'user-raycast:legacy:own')?.imageUrl, original)
      assert.equal(rowById(empty.sections.flatMap(section => section.items), 'user-raycast:legacy:marker-absent')?.imageUrl, original)
      assert.equal(rowById(empty.sections.flatMap(section => section.items), 'user-raycast:legacy:bad:part')?.imageUrl, original)
      assert.equal(rowById(empty.sections.flatMap(section => section.items), 'user-raycast:legacy:foreign')?.imageUrl, original)
      assert.equal(rows[0]!.imageUrl, original, 'source index rows retain their admitted images')

      const queried = await core.search('instant-token', searchOptions(searchEngineId))
      assert.equal(rowById(queried.after, instantBefore.id)?.imageUrl, updated)
      assert.equal(rowById(queried.after, instantAfter.id)?.imageUrl, updated)
      assert.equal(rowById(queried.sections.find(s => s.id === 'results')?.items ?? [], instantAfter.id)?.imageUrl, updated)
      const fallbackId = 'user-raycast-fallback:' + installedId + ':fallback'
      assert.equal(rowById(queried.after, fallbackId)?.imageUrl, updated)
      assert.equal(rowById(queried.sections.find(s => s.id === 'fallbacks')?.items ?? [], fallbackId)?.imageUrl, updated)
    } finally { await core.close() }
  }
})

test('replacing or resetting choices changes only display images and never rescans or aborts inventory', async () => {
  let scans = 0, lastSignal: AbortSignal | undefined
  const row = inherited('user-raycast:legacy:paint')
  const core = createLauncherCoreSearch({
    initialExtensionIcons: [{ installationId: 'legacy', imageUrl: chosen }],
    loadIndexedItems: async signal => { scans++; lastSignal = signal; return [row] },
  })
  try {
    const options = searchOptions('fuzzysort')
    const before = await core.search('', options)
    assert.equal(before.sections[0]!.items[0]!.imageUrl, chosen)
    core.replaceExtensionIcons([{ installationId: 'legacy', imageUrl: updated }])
    const changed = await core.search('', options)
    assert.equal(changed.sections[0]!.items[0]!.imageUrl, updated)
    assert.equal(changed.sections[0]!.items[0]!.name, row.name)
    assert.equal(changed.sections[0]!.items[0]!.defaultAction, row.defaultAction)
    assert.equal(row.imageUrl, original)
    core.replaceExtensionIcons([])
    assert.equal((await core.search('', options)).sections[0]!.items[0]!.imageUrl, original)
    assert.equal(scans, 1)
    assert.equal(lastSignal?.aborted, false)
  } finally { await core.close() }
})

test('already-returned rows can refresh and reset their images without another query or new actions', async () => {
  let scans = 0
  const withOriginal = inherited('user-raycast:legacy:paint')
  const { imageUrl: _original, ...generic } = inherited('user-raycast:legacy:generic', 'Generic', { imageKey: 'ueli-command' })
  const own = inherited('user-raycast:legacy:own', 'Own', { inheritsExtensionIcon: false })
  const core = createLauncherCoreSearch({ loadIndexedItems: async () => { scans++; return [withOriginal, generic, own] } })
  try {
    const result = await core.search('', searchOptions('fuzzysort'))
    const displayed = result.sections.flatMap(section => section.items)
    // Before the refresh API existed, the displayed frozen rows stayed unchanged.
    const refresh = () => (core as typeof core & {
      projectExtensionResultImages?: (items: readonly LauncherInternalResultItem[]) => readonly LauncherInternalResultItem[]
    }).projectExtensionResultImages?.(displayed) ?? displayed
    core.replaceExtensionIcons([{ installationId: 'legacy', imageUrl: chosen }])
    const changed = refresh()
    assert.equal(rowById(changed, withOriginal.id)?.imageUrl, chosen)
    assert.equal(rowById(changed, generic.id)?.imageUrl, chosen)
    assert.equal(rowById(changed, own.id)?.imageUrl, original)
    for (const row of changed) {
      const previous = rowById(displayed, row.id)!
      assert.equal(row.defaultAction, previous.defaultAction)
      assert.equal(row.additionalActions, previous.additionalActions)
    }
    const chosenRows = changed
    core.replaceExtensionIcons([])
    const reset = (core as typeof core & {
      projectExtensionResultImages?: (items: readonly LauncherInternalResultItem[]) => readonly LauncherInternalResultItem[]
    }).projectExtensionResultImages?.(chosenRows) ?? chosenRows
    assert.equal(rowById(reset, withOriginal.id)?.imageUrl, original)
    assert.equal(rowById(reset, generic.id)?.imageUrl, undefined)
    assert.equal(rowById(reset, generic.id)?.imageKey, 'ueli-command')
    assert.equal(scans, 1)
    assert.equal(rowById(displayed, withOriginal.id)?.imageUrl, original, 'returned snapshots remain immutable')
  } finally { await core.close() }
})

test('a changed icon map updates pending scan and fallback searches without aborting inventory', async () => {
  let releaseScan!: (rows: readonly LauncherInternalResultItem[]) => void
  let releaseFallback!: (rows: readonly LauncherInternalResultItem[]) => void
  let signal: AbortSignal | undefined
  const scanGate = new Promise<readonly LauncherInternalResultItem[]>(resolve => { releaseScan = resolve })
  const fallbackGate = new Promise<readonly LauncherInternalResultItem[]>(resolve => { releaseFallback = resolve })
  const scanStarted = Promise.withResolvers<void>(), fallbackStarted = Promise.withResolvers<void>()
  const row = inherited('user-raycast:legacy:paint')
  const core = createLauncherCoreSearch({
    initialExtensionIcons: [{ installationId: 'legacy', imageUrl: chosen }],
    loadIndexedItems: async current => { signal = current; scanStarted.resolve(); return await scanGate },
    searchFallbacks: async () => { fallbackStarted.resolve(); return await fallbackGate },
  })
  const options = searchOptions('fuzzysort')
  const scanning = core.search('', options)
  try {
    await scanStarted.promise
    assert.ok(signal)
    core.replaceExtensionIcons([{ installationId: 'legacy', imageUrl: updated }])
    assert.equal(signal.aborted, false, 'icon changes do not cancel provider indexing')
    releaseScan([row])
    assert.equal((await scanning).sections[0]!.items[0]!.imageUrl, updated)

    const pendingFallback = core.search('fallback query', options)
    await fallbackStarted.promise
    core.replaceExtensionIcons([{ installationId: 'legacy', imageUrl: chosen }])
    core.replaceExtensionIcons([])
    releaseFallback([inherited('user-raycast:legacy:fallback', 'Fallback')])
    assert.equal((await pendingFallback).sections.find(section => section.id === 'fallbacks')!.items[0]!.imageUrl, original)
  } finally { releaseScan([row]); releaseFallback([]); await core.close() }
})

test('an unchanged map keeps an in-flight query current and the completed result uses the current icon', async () => {
  let release!: (rows: readonly LauncherInternalResultItem[]) => void, started!: () => void
  const gate = new Promise<readonly LauncherInternalResultItem[]>(resolve => { release = resolve })
  const didStart = new Promise<void>(resolve => { started = resolve })
  const row = inherited('user-raycast:legacy:fallback', 'Fallback')
  const core = createLauncherCoreSearch({
    initialExtensionIcons: [{ installationId: 'legacy', imageUrl: chosen }],
    initialIndexedItems: [], loadIndexedItems: async () => [],
    searchFallbacks: async () => { started(); return await gate },
  })
  try {
    const pending = core.search('fallback query', searchOptions('Fuse.js'))
    await didStart
    assert.throws(() => core.replaceExtensionIcons([{ installationId: 'legacy', imageUrl: 'file:///private/invalid.png' }]), /Extension icons are invalid/u)
    core.replaceExtensionIcons([{ installationId: 'legacy', imageUrl: chosen }])
    release([row])
    const result = await pending
    assert.equal(result.sections.find(section => section.id === 'fallbacks')?.items[0]?.imageUrl, chosen)
  } finally { release([]); await core.close() }
})

test('visibility filters hidden commands while icon changes preserve valid core actions', async () => {
  const hidden = inherited('user-raycast:legacy:hidden')
  const favorite = inherited('user-raycast:legacy:favorite')
  const core = createLauncherCoreSearch({
    initialExtensionIcons: [{ installationId: 'legacy', imageUrl: chosen }],
    initialInstalledCommandsVisible: false,
    initialFavoriteItemIds: [favorite.id],
    initialExcludedItemIds: [hidden.id],
    initialIndexedItems: [favorite, hidden], loadIndexedItems: async () => [favorite, hidden],
  })
  try {
    const empty = await core.search('', searchOptions('fuzzysort'))
    assert.deepEqual(empty.sections.flatMap(section => section.items), [])
    core.replacePersistentSettings({ excludedItemIds: [], favoriteItemIds: [favorite.id], installedCommandsVisible: true })
    const visible = await core.search('', searchOptions('fuzzysort'))
    const item = visible.before[0]!
    assert.equal(item.imageUrl, chosen)
    const action = item.additionalActions!.find(candidate => candidate.handlerKey === LAUNCHER_CORE_ACTION_HANDLERS.removeFavorite)!
    core.replaceExtensionIcons([{ installationId: 'legacy', imageUrl: updated }])
    assert.equal(await core.executeAction({
      actionId: 'launcher-action:stale', argument: action.argument, expiresAt: Date.now() + 1000,
      handlerKey: action.handlerKey, hideWindowAfterInvocation: false, owner: { role: 'launcher', webContentsId: 1 },
      requiresConfirmation: false, resultSetId: 'launcher-results:1', sourceExtension: 'TockTeam',
    }), true)
    const after = await core.search('', searchOptions('fuzzysort'))
    assert.equal(after.before.length, 0, 'the still-valid favorite action completed')
    assert.equal(after.sections.flatMap(section => section.items).find(row => row.id === favorite.id)!.imageUrl, updated)
  } finally { await core.close() }
})

test('public action snapshots omit the private inheritance marker and preserve icon and action authority', async () => {
  const row = inherited(`user-raycast:${installedId}:paint`)
  const owner = { role: 'launcher' as const, webContentsId: 41 }
  const store = new LauncherActionStore({ execute: async () => undefined })
  const core = createLauncherCoreSearch({
    initialExtensionIcons: [{ installationId: installedId, imageUrl: chosen }], loadIndexedItems: async () => [row],
  })
  try {
    const result = await core.search('', searchOptions('fuzzysort'))
    const displayed = result.sections.flatMap(section => section.items).find(item => item.id === row.id)!
    assert.equal(displayed.inheritsExtensionIcon, true)
    const published = store.publish({ items: [displayed], owner })
    const visible = published.items[0]!
    assert.equal(visible.imageUrl, chosen)
    assert.equal(Object.hasOwn(visible, 'inheritsExtensionIcon'), false)
    assert.equal(visible.defaultAction.description, row.defaultAction.description)
    assert.ok(visible.defaultAction.actionId.startsWith('launcher-action:'))
  } finally { await core.close() }
})
