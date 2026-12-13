import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { buildSync } from 'esbuild'
import { parseLauncherSurfaceSettings } from '../src/launcher-contract.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const renderer = buildSync({ entryPoints: [fileURLToPath(new URL('../src/launcher.ts', import.meta.url))], bundle: true, format: 'iife', platform: 'browser', write: false }).outputFiles[0]!.text
const drain = async () => { for (let index = 0; index < 12; index++) await new Promise(resolve => setImmediate(resolve)) }
async function launcher() {
  const dom = new JSDOM(readFileSync(new URL('../src/launcher.html', import.meta.url), 'utf8'), { pretendToBeVisual: true, runScripts: 'outside-only' })
  const document = dom.window.document as Document
  Object.defineProperty(dom.window.navigator, 'platform', { value: 'MacIntel' })
  const settings = parseLauncherSurfaceSettings({ fuzziness: 0.5, history: [], historyEnabled: false, historyLimit: 10, maxSearchResultItems: 50, searchEngineId: 'fuzzysort' })
  const listeners = new Set<(message: UserRaycastMessage) => void>(), events: UserRaycastEvent[] = [], searches: string[] = []
  let closes = 0
  const launch = { digest: 'a'.repeat(64), command: 'show', title: 'HUD Fixture', arguments: [] }
  dom.window.tockteamLauncher = {
    onTheme() {}, onLocale() {}, onTrustedRaycastView() {},
    getTheme: async () => ({ mode: 'dark', skinId: null, revision: 0 }), getSurfaceSettings: async () => settings,
    search: async (query: string) => { searches.push(query); return { before: [], after: [], sections: [], resultSetId: `results-${searches.length}`, status: { indexedItemCount: 0, rescanStatus: 'idle' } } },
    userRaycastState: async () => ({ digest: launch.digest, launch, enabled: true, installed: true, hasPrevious: false }),
    onUserRaycastView: (listener: (message: UserRaycastMessage) => void) => { listeners.add(listener); return () => listeners.delete(listener) },
    onUserRaycastPreferencesView: () => () => {},
    userRaycastEvent: async (event: UserRaycastEvent) => { events.push(JSON.parse(JSON.stringify(event))) }, userRaycastClose: async () => { closes++ },
  }
  dom.window.eval(renderer); await drain()
  document.querySelector<HTMLButtonElement>('#launcher-local-extensions')!.click(); await drain()
  const emit = (message: UserRaycastMessage) => { const inert = dom.window.JSON.parse(JSON.stringify(message)); for (const listener of [...listeners]) listener(inert) }
  emit({ type: 'launching', extensionId: 'fixture', sessionId: 'hud-session', revision: 0, mode: 'view', launch })
  emit({ type: 'ready', extensionId: 'fixture', sessionId: 'hud-session', revision: 0, root: { type: 'root', props: {}, children: [] } })
  await drain()
  const search = document.querySelector<HTMLInputElement>('#launcher-search')!, results = document.querySelector<HTMLElement>('#launcher-results')!
  search.value = 'Keep This Query'; results.scrollTop = 93
  const view = document.querySelector<HTMLElement>('[data-user-raycast]')!
  const draft = document.createElement('input'); draft.value = 'Draft 李'; view.append(draft)
  const hud = (popToRootType: 'default' | 'immediate' | 'suspended', clearRootSearch = false, patch: Partial<UserRaycastMessage> = {}) => emit({ type: 'hud-close', extensionId: 'fixture', sessionId: 'hud-session', revision: 0, hudRequestId: 'hud-1', hudOptions: { clearRootSearch, popToRootType }, ...patch })
  return { dom, document, emit, hud, search, results, view, draft, events, searches, closes: () => closes }
}

for (const pop of ['default', 'immediate'] as const) test(`${pop} HUD root return detaches the screen without closing its accepted command`, async () => {
  const f = await launcher()
  try {
    f.hud(pop); await drain()
    assert.equal(f.view.isConnected, false)
    assert.equal(f.closes(), 0)
    assert.equal(f.search.value, 'Keep This Query'); assert.equal(f.results.scrollTop, 93)
    assert.equal(f.document.querySelector<HTMLElement>('#launcher-search-form')!.hidden, false)
    assert.deepEqual(f.events, [{ sessionId: 'hud-session', revision: 0, eventId: 'hud-close', kind: 'hudApplied', hudRequestId: 'hud-1', disposition: 'applied' }])
    f.document.dispatchEvent(new f.dom.window.Event('tockteam-launcher-focus-search')); await drain()
    assert.equal(f.closes(), 0)
  } finally { f.dom.window.close() }
})

test('Suspended preserves the mounted command and draft when the launcher reopens', async () => {
  const f = await launcher()
  try {
    f.hud('suspended', true); await drain()
    assert.equal(f.search.value, ''); assert.equal(f.results.scrollTop, 0)
    assert.equal(f.view.isConnected, true); assert.equal(f.draft.value, 'Draft 李')
    f.document.dispatchEvent(new f.dom.window.Event('tockteam-launcher-focus-search')); await drain()
    assert.equal(f.view.isConnected, true); assert.equal(f.draft.value, 'Draft 李'); assert.equal(f.closes(), 0)
    assert.equal(f.events.at(-1)?.kind, 'hudApplied')
  } finally { f.dom.window.close() }
})

test('clearRootSearch clears the outer query and scroll, including an already popped command', async () => {
  const f = await launcher()
  try {
    f.hud('immediate'); await drain()
    f.hud('immediate', true, { hudRequestId: 'hud-2' }); await drain()
    assert.equal(f.search.value, ''); assert.equal(f.results.scrollTop, 0); assert.equal(f.closes(), 0)
    assert.equal(f.events.filter(event => event.kind === 'hudApplied').length, 2)
    assert.equal(f.searches.at(-1), '')
  } finally { f.dom.window.close() }
})

test('foreign or future-screen HUD requests cannot clear or pop the displayed command', async () => {
  const f = await launcher()
  try {
    for (const patch of [{ sessionId: 'foreign' }, { extensionId: 'foreign' }, { revision: 1 }]) f.hud('immediate', true, patch)
    await drain()
    assert.equal(f.search.value, 'Keep This Query'); assert.equal(f.view.isConnected, true); assert.equal(f.closes(), 0)
    assert.deepEqual(f.events.map(event => event.kind === 'hudApplied' && event.disposition), ['discarded', 'discarded', 'discarded'])
  } finally { f.dom.window.close() }
})

test('a captured older revision remains owned while retirement clears Suspended reopening', async () => {
  const f = await launcher()
  try {
    f.emit({ type: 'patch', extensionId: 'fixture', sessionId: 'hud-session', revision: 1, root: { type: 'root', props: {}, children: [] } })
    f.hud('suspended'); await drain()
    const receipt = f.events.at(-1)
    assert.equal(receipt?.kind === 'hudApplied' && receipt.disposition, 'applied')
    f.emit({ type: 'retired', extensionId: 'fixture', sessionId: 'hud-session', revision: 1 })
    f.document.dispatchEvent(new f.dom.window.Event('tockteam-launcher-focus-search')); await drain()
    assert.equal(f.view.isConnected, false); assert.equal(f.closes(), 1)
  } finally { f.dom.window.close() }
})
