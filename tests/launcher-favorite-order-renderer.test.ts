import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { buildSync } from 'esbuild'
import { LauncherActionStore } from '../src/launcher-actions.ts'
import { createLauncherCoreSearch, type LauncherSearchOptions } from '../src/launcher-core-search.ts'
import { parseLauncherSurfaceSettings, type LauncherInvokeResult } from '../src/launcher-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const renderer = buildSync({ entryPoints: [fileURLToPath(new URL('../src/launcher.ts', import.meta.url))], bundle: true, format: 'iife', platform: 'browser', write: false }).outputFiles[0]!.text

test('favorite moves dispatch through published actions and retain the selected result', async () => {
  const dom = new JSDOM(readFileSync(new URL('../src/launcher.html', import.meta.url), 'utf8'), { pretendToBeVisual: true, runScripts: 'outside-only' })
  const document = dom.window.document as Document
  Object.defineProperty(dom.window.navigator, 'platform', { configurable: true, value: 'MacIntel' })
  const settings = parseLauncherSurfaceSettings({ fuzziness: 0.5, history: [], historyEnabled: false, historyLimit: 10, maxSearchResultItems: 50, searchEngineId: 'fuzzysort' })
  const owner = { role: 'launcher' as const, webContentsId: 41 }
  const persisted: Readonly<Record<string, unknown>>[] = []
  const dispatchedActionIds: string[] = []
  let defaultEffects = 0
  let coreActions = 0
  const core = createLauncherCoreSearch({
    initialFavoriteItemIds: ['a', 'b', 'c'],
    loadIndexedItems: async () => ['a', 'b', 'c'].map(id => ({
      defaultAction: { argument: id, description: 'Open Destination', handlerKey: 'focus-workbench' },
      description: 'Inert saved destination', id, name: id.toUpperCase(), sourceExtension: 'TockTeam',
    })),
    persistSettings: async values => { persisted.push(values) },
    platform: 'macOS',
  })
  const actions = new LauncherActionStore({
    createId: (() => { let next = 0; return () => `favorite-renderer-${next++}` })(),
    execute: async record => {
      dispatchedActionIds.push(record.actionId)
      if (record.handlerKey.startsWith('launcher-move-favorite-')) coreActions++
      else defaultEffects++
      assert.equal(await core.executeAction(record), true)
    },
  })
  let lastPublished: ReturnType<typeof actions.publish> | undefined
  const drain = async () => { for (let i = 0; i < 20; i++) await new Promise(resolve => setImmediate(resolve)) }
  const waitForResult = async (previousRevision = '') => {
    const deadline = Date.now() + 2_000
    while (Date.now() < deadline) {
      await drain()
      const ready = document.documentElement.dataset.launcherReady === 'true'
      const revision = document.documentElement.dataset.launcherResultRevision ?? ''
      if (ready && revision !== '' && revision !== previousRevision && document.querySelector('#launcher-status')?.getAttribute('data-tone') === 'ready') return revision
    }
    assert.fail('Launcher did not publish a ready result within 2 seconds')
  }
  const visibleIds = () => [...document.querySelectorAll<HTMLElement>('[role="option"]')].map(row => row.dataset.resultId)
  const selectedId = () => document.querySelector<HTMLElement>('[role="option"][aria-selected="true"]')?.dataset.resultId

  dom.window.tockteamLauncher = {
    onTheme() {}, onLocale() {}, onTrustedRaycastView() {}, onUserRaycastView() { return () => {} }, onUserRaycastPreferencesView() { return () => {} },
    getTheme: async () => ({ mode: 'dark', skinId: null, revision: 0 }),
    getSurfaceSettings: async () => settings,
    getLocalExtensionSettings: async () => ({}),
    getTrustedRaycastTrust: async () => ({ digest: '', digestApproved: false, enabled: false, installed: false }),
    userRaycastState: async () => ({ installations: [], status: 'idle' }),
    search: async (term: string, options: LauncherSearchOptions) => {
      const result = await core.search(term, options)
      const published = actions.publish({ items: [...result.before, ...result.after], owner })
      lastPublished = published
      const byId = new Map(published.items.map(item => [item.id, item]))
      return {
        ...result,
        sections: result.sections.map(section => ({ ...section, items: section.items.map(item => byId.get(item.id)!) })),
        resultSetId: published.resultSetId,
        status: { ...result.status, indexedItemCount: 3 },
      }
    },
    invokeAction: async (actionId: string): Promise<LauncherInvokeResult> => { await actions.invoke({ actionId, owner }); return { ok: true } },
    cancelAction: async () => ({ ok: true }),
    recordSearch: async () => settings,
    dismiss: async () => {}, openSettings: async () => {}, trustedRaycastClose: async () => ({ ok: true }),
    userRaycastClose: async () => {}, userRaycastEvent: async () => {},
  }

  try {
    dom.window.eval(renderer)
    let revision = await waitForResult()
    assert.deepEqual(visibleIds(), ['a', 'b', 'c'])
    assert.equal(document.querySelector<HTMLInputElement>('#launcher-search')!.value, '')
    assert.equal(selectedId(), 'a')

    const search = document.querySelector<HTMLInputElement>('#launcher-search')!
    search.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    assert.equal(selectedId(), 'b')
    document.querySelector<HTMLButtonElement>('#launcher-details [aria-haspopup="menu"]')!.click()
    const moveUp = [...document.querySelectorAll<HTMLButtonElement>('#launcher-actions-menu [role="menuitem"]')]
      .find(button => button.title === 'Move Favorite Up')
    assert.ok(moveUp, 'Move Favorite Up is offered in the actual action menu')
    assert.match(moveUp.getAttribute('aria-label') ?? '', /Move Favorite Up.*Alt\+Cmd\+ArrowUp/u)
    const moveUpAction = lastPublished?.items.find(item => item.id === 'b')?.additionalActions?.find(action => action.description === 'Move Favorite Up')
    assert.ok(moveUpAction, 'the action menu item has a corresponding opaque published action')
    const actionRecord = actions.inspect({ actionId: moveUpAction.actionId, owner, resultSetId: lastPublished!.resultSetId })
    assert.equal(actionRecord.handlerKey, 'launcher-move-favorite-up')
    moveUp.click()
    revision = await waitForResult(revision)
    assert.deepEqual(visibleIds(), ['b', 'a', 'c'])
    assert.equal(selectedId(), 'b', 'selection follows the moved result ID after refresh')
    assert.equal(search.value, '')

    const moveDownAction = lastPublished?.items.find(item => item.id === 'b')?.additionalActions?.find(action => action.description === 'Move Favorite Down')
    assert.ok(moveDownAction)
    assert.equal(actions.inspect({ actionId: moveDownAction.actionId, owner, resultSetId: lastPublished!.resultSetId }).handlerKey, 'launcher-move-favorite-down')
    search.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, metaKey: true, bubbles: true }))
    revision = await waitForResult(revision)
    assert.deepEqual(visibleIds(), ['a', 'b', 'c'])
    assert.equal(selectedId(), 'b')
    assert.equal(search.value, '')

    const beforeInvalidChord = revision
    search.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, metaKey: true, shiftKey: true, bubbles: true }))
    await drain()
    assert.equal(document.documentElement.dataset.launcherResultRevision, beforeInvalidChord)
    assert.deepEqual(visibleIds(), ['a', 'b', 'c'], 'an extra modifier must not dispatch a favorite move')
    assert.equal(coreActions, 2)
    assert.deepEqual(dispatchedActionIds, [moveUpAction.actionId, moveDownAction.actionId], 'menu and shortcut invoke the exact opaque actions published for the selected result')
    assert.equal(defaultEffects, 0, 'the default command action must never run')
    assert.deepEqual(persisted, [{ favorites: ['b', 'a', 'c'] }, { favorites: ['a', 'b', 'c'] }])
  } finally {
    try {
      actions.clearOwner(owner)
      await core.close()
    } finally { dom.window.close() }
  }
})
