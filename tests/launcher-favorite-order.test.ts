import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLauncherCoreSearch } from '../src/launcher-core-search.ts'
import type { LauncherActionRecord, LauncherInternalAction, LauncherInternalResultItem } from '../src/launcher-actions.ts'

const options = { fuzziness: 0.5, maxSearchResultItems: 20, searchEngineId: 'fuzzysort' as const }
const item = (id: string): LauncherInternalResultItem => ({
  id, name: id.toUpperCase(), description: 'Inert saved destination', sourceExtension: 'TockTeam',
  defaultAction: { argument: id, description: 'Open Destination', handlerKey: 'focus-workbench' },
})

function action(row: LauncherInternalResultItem | undefined, description: string): LauncherInternalAction {
  assert.ok(row, 'Result is visible')
  const found = row.additionalActions?.find(value => value.description === description)
  assert.ok(found, `${description} is available for ${row.id}`)
  return found
}

function record(value: LauncherInternalAction): LauncherActionRecord {
  return {
    ...value, actionId: 'launcher-action:move', expiresAt: 2_000,
    owner: { role: 'launcher', webContentsId: 1 }, resultSetId: 'launcher-results:1',
    sourceExtension: 'TockTeam', hideWindowAfterInvocation: value.hideWindowAfterInvocation === true,
    requiresConfirmation: value.requiresConfirmation === true,
  }
}

test('moving a favorite swaps visible neighbors and preserves hidden and unavailable saved slots', async () => {
  const saved: Array<Readonly<Record<string, unknown>>> = []
  const inventory = ['a', 'b', 'c', 'hidden'].map(item)
  const core = createLauncherCoreSearch({
    initialExcludedItemIds: ['hidden'], initialFavoriteItemIds: ['a', 'hidden', 'unavailable', 'b', 'c'],
    platform: 'macOS', loadIndexedItems: async () => inventory,
    persistSettings: async values => { saved.push(values) },
  })
  try {
    const opening = await core.search('', options)
    assert.deepEqual(opening.before.map(row => row.id), ['a', 'b', 'c'])
    assert.equal(opening.before[0]?.additionalActions?.some(value => value.description === 'Move Favorite Up'), false)
    assert.equal(opening.before[2]?.additionalActions?.some(value => value.description === 'Move Favorite Down'), false)
    assert.equal(action(opening.before[1], 'Move Favorite Up').keyboardShortcut, 'Alt+Cmd+ArrowUp')
    const down = action(opening.before[1], 'Move Favorite Down')
    assert.equal(down.keyboardShortcut, 'Alt+Cmd+ArrowDown')
    assert.equal(down.hideWindowAfterInvocation, false)
    assert.equal(await core.executeAction(record(down)), true)
    assert.deepEqual(saved, [{ favorites: ['a', 'hidden', 'unavailable', 'c', 'b'] }])
    assert.deepEqual((await core.search('', options)).before.map(row => row.id), ['a', 'c', 'b'])
    const reopened = createLauncherCoreSearch({
      initialExcludedItemIds: ['hidden'], initialFavoriteItemIds: saved[0]!.favorites as string[],
      loadIndexedItems: async () => inventory,
    })
    try { assert.deepEqual((await reopened.search('', options)).before.map(row => row.id), ['a', 'c', 'b']) }
    finally { await reopened.close() }
  } finally { await core.close() }
})

test('replacing saved order revokes a move from the preceding favorites screen', async () => {
  const saved: Array<Readonly<Record<string, unknown>>> = []
  const core = createLauncherCoreSearch({
    initialFavoriteItemIds: ['a', 'b', 'c'], loadIndexedItems: async () => ['a', 'b', 'c'].map(item),
    persistSettings: async values => { saved.push(values) },
  })
  try {
    const opening = await core.search('', options)
    const stale = record(action(opening.before[1], 'Move Favorite Up'))
    core.replacePersistentSettings({ excludedItemIds: [], favoriteItemIds: ['b', 'a', 'c'] })
    await assert.rejects(core.executeAction(stale), /no longer available/u)
    assert.deepEqual(saved, [])
    assert.deepEqual((await core.search('', options)).before.map(row => row.id), ['b', 'a', 'c'])
  } finally { await core.close() }
})

for (const searchEngineId of ['fuzzysort', 'Fuse.js'] as const) {
  test(`${searchEngineId} offers moves only between the favorites visible on the empty screen`, async () => {
    const core = createLauncherCoreSearch({ initialFavoriteItemIds: ['a', 'b', 'c'], loadIndexedItems: async () => ['a', 'b', 'c'].map(item) })
    try {
      const limited = await core.search('   ', { ...options, searchEngineId, maxSearchResultItems: 2 })
      assert.deepEqual(limited.before.map(row => row.id), ['a', 'b'])
      assert.equal(limited.before[1]?.additionalActions?.some(value => value.description === 'Move Favorite Down'), false)
      assert.equal(action(limited.before[1], 'Move Favorite Up').keyboardShortcut, 'Alt+Ctrl+ArrowUp')
      const previous = record(action(limited.before[1], 'Move Favorite Up'))
      const typed = await core.search('B', { ...options, searchEngineId })
      assert.ok(typed.before.length > 0)
      assert.equal(typed.before.some(row => row.additionalActions?.some(value => value.description.startsWith('Move Favorite'))), false)
      await assert.rejects(core.executeAction(previous), /no longer available/u)
    } finally { await core.close() }
  })
}

test('a failed favorite move retains the displayed order and a fresh retry can save', async () => {
  let fail = true
  const saved: Array<Readonly<Record<string, unknown>>> = []
  const core = createLauncherCoreSearch({
    initialFavoriteItemIds: ['a', 'b'], loadIndexedItems: async () => ['a', 'b'].map(item),
    persistSettings: async values => { if (fail) throw new Error('Storage unavailable'); saved.push(values) },
  })
  try {
    const opening = await core.search('', options)
    await assert.rejects(core.executeAction(record(action(opening.before[0], 'Move Favorite Down'))), /Storage unavailable/u)
    const unchanged = await core.search('', options)
    assert.deepEqual(unchanged.before.map(row => row.id), ['a', 'b'])
    assert.deepEqual(saved, [])
    fail = false
    await core.executeAction(record(action(unchanged.before[0], 'Move Favorite Down')))
    assert.deepEqual(saved, [{ favorites: ['b', 'a'] }])
    assert.deepEqual((await core.search('', options)).before.map(row => row.id), ['b', 'a'])
  } finally { await core.close() }
})

test('favorite moves wait for persistence and retire other moves from the preceding screen', async () => {
  let started!: () => void
  const writing = new Promise<void>(resolve => { started = resolve })
  let finish!: () => void
  const pending = new Promise<void>(resolve => { finish = resolve })
  const core = createLauncherCoreSearch({
    initialFavoriteItemIds: ['a', 'b', 'c'], loadIndexedItems: async () => ['a', 'b', 'c'].map(item),
    persistSettings: async () => { started(); await pending },
  })
  try {
    const opening = await core.search('', options)
    const first = core.executeAction(record(action(opening.before[0], 'Move Favorite Down')))
    const oldSecond = core.executeAction(record(action(opening.before[2], 'Move Favorite Up')))
    const secondOutcome = assert.rejects(oldSecond, /no longer available/u)
    await writing
    assert.deepEqual((await core.search('', options)).before.map(row => row.id), ['a', 'b', 'c'])
    finish()
    await Promise.all([first, secondOutcome])
    assert.deepEqual((await core.search('', options)).before.map(row => row.id), ['b', 'a', 'c'])
  } finally { finish(); await core.close() }
})

for (const retire of ['rescan', 'invalidate', 'visibility', 'close'] as const) {
  test(`${retire} retires a move without modifying saved favorites`, async () => {
    const saved: Array<Readonly<Record<string, unknown>>> = []
    const core = createLauncherCoreSearch({
      initialFavoriteItemIds: ['a', 'b'], loadIndexedItems: async () => ['a', 'b'].map(item),
      persistSettings: async values => { saved.push(values) },
    })
    try {
      const opening = await core.search('', options)
      const previous = record(action(opening.before[0], 'Move Favorite Down'))
      if (retire === 'rescan') await core.rescan()
      else if (retire === 'invalidate') core.invalidate()
      else if (retire === 'visibility') core.replacePersistentSettings({ excludedItemIds: ['b'], favoriteItemIds: ['a', 'b'] })
      else await core.close()
      await assert.rejects(core.executeAction(previous), /no longer available|closed/u)
      assert.deepEqual(saved, [])
    } finally { await core.close() }
  })
}

test('a favorite move cannot be retargeted by changing its direction or argument', async () => {
  const saved: Array<Readonly<Record<string, unknown>>> = []
  const core = createLauncherCoreSearch({
    initialFavoriteItemIds: ['a', 'b'], loadIndexedItems: async () => ['a', 'b'].map(item),
    persistSettings: async values => { saved.push(values) },
  })
  try {
    const opening = await core.search('', options)
    const previous = record(action(opening.before[0], 'Move Favorite Down'))
    const up = action(opening.before[1], 'Move Favorite Up')
    await assert.rejects(core.executeAction({ ...previous, handlerKey: up.handlerKey }), /no longer available/u)
    await assert.rejects(core.executeAction({ ...previous, argument: 'a' }), /no longer available/u)
    assert.deepEqual(saved, [])
  } finally { await core.close() }
})
