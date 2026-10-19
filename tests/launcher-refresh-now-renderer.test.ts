import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { buildSync } from 'esbuild'
import { LauncherActionStore } from '../src/launcher-actions.ts'
import { parseLauncherSearchResponse, parseLauncherSurfaceSettings } from '../src/launcher-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const renderer = buildSync({ entryPoints: [new URL('../src/launcher.ts', import.meta.url).pathname], bundle: true, format: 'iife', platform: 'browser', write: false }).outputFiles[0]!.text
const owner = { role: 'launcher' as const, webContentsId: 61 }
const row = { id: 'user-raycast:legacy:source', name: 'Refresh Fixture', description: 'Saved Inputs', sourceExtension: 'User Extensions',
  commandInput: 'command' as const, defaultAction: { argument: '{}', description: 'Open Command', handlerKey: 'user-raycast-command', acceptsCommandInput: true as const },
  additionalActions: [{ argument: '{}', description: 'Refresh Now', handlerKey: 'user-raycast-refresh-now', preserveUserInput: true as const, hideWindowAfterInvocation: false }],
}

test('the search-preservation action hint crosses the bounded public contract without execution authority', () => {
  const published = new LauncherActionStore({ execute: async () => undefined }).publish({ items: [row], owner })
  const response = { resultSetId: published.resultSetId, before: [], after: published.items, sections: [{ id: 'results', items: published.items }], status: { indexedItemCount: 1, rescanStatus: 'idle' } }
  const parsed = parseLauncherSearchResponse(response), action = parsed.after[0]!.additionalActions![0]!
  assert.equal((action as { preserveUserInput?: true }).preserveUserInput, true)
  assert.equal(action.hideWindowAfterInvocation, false)
  assert.equal(JSON.stringify(parsed).includes('handlerKey'), false); assert.equal(JSON.stringify(parsed).includes('argument'), false)
  for (const value of [false, 'true', 1, null, {}]) {
    const internal = { ...row, additionalActions: [{ ...row.additionalActions[0]!, preserveUserInput: value }] }
    assert.throws(() => new LauncherActionStore({ execute: async () => undefined }).publish({ items: [internal as unknown as typeof row], owner }), /policy|input/i)
    assert.throws(() => parseLauncherSearchResponse({ ...response, after: [{ ...parsed.after[0], additionalActions: [{ ...action, preserveUserInput: value }] }] }), /action/i)
  }
})

for (const outcome of ['success', 'failure'] as const) test(`Refresh Now keeps the search and argument drafts after ${outcome}`, async () => {
  const dom = new JSDOM(readFileSync(new URL('../src/launcher.html', import.meta.url), 'utf8'), { pretendToBeVisual: true, runScripts: 'outside-only' })
  const document = dom.window.document as Document, calls: Array<{ actionId: string; input: unknown }> = [], gate = Promise.withResolvers<{ ok: true }>()
  Object.defineProperty(dom.window.navigator, 'platform', { value: 'MacIntel' }); Object.defineProperty(dom.window, 'TextEncoder', { value: TextEncoder })
  const settings = parseLauncherSurfaceSettings({ fuzziness: 0.5, preserveUserInput: false, history: [], historyEnabled: false, historyLimit: 10, maxSearchResultItems: 50, searchEngineId: 'fuzzysort' })
  const info = { installationId: 'legacy', fallback: false, launch: { digest: 'a'.repeat(64), command: 'source', title: 'Refresh Fixture', arguments: [
    { name: 'query', type: 'text', placeholder: 'Query', required: true }, { name: 'password', type: 'password', placeholder: 'Password', required: false },
  ] } }
  let searches = 0
  dom.window.tockteamLauncher = {
    onTheme() {}, onLocale() {}, onTrustedRaycastView() {}, onUserRaycastView() { return () => {} }, onUserRaycastPreferencesView() { return () => {} },
    getTheme: async () => ({ mode: 'dark', skinId: null, revision: 0 }), getSurfaceSettings: async () => settings, recordSearch: async () => settings,
    search: async () => {
      const count = ++searches, item = { ...row, defaultAction: { actionId: 'launcher-action:open-' + count, description: 'Open Command' },
        additionalActions: [{ actionId: 'launcher-action:now-' + count, description: 'Refresh Now', preserveUserInput: true, hideWindowAfterInvocation: false }] }
      return { before: [], after: [item], sections: [{ id: 'results', items: [item] }], resultSetId: 'launcher-results:' + count, status: { indexedItemCount: 1, rescanStatus: 'idle' } }
    },
    commandInfo: async () => dom.window.JSON.parse(JSON.stringify(info)),
    invokeAction: async (actionId: string, input: unknown) => { calls.push({ actionId, input }); return gate.promise },
  }
  const drain = async () => { for (let i = 0; i < 20; i++) await new Promise(resolve => setImmediate(resolve)) }
  try {
    dom.window.eval(renderer); await drain()
    const search = document.querySelector<HTMLInputElement>('#launcher-search')!
    search.value = 'Keep My Search'; search.dispatchEvent(new dom.window.Event('input', { bubbles: true })); await drain()
    const query = document.querySelector<HTMLInputElement>('[name="query"]')!, password = document.querySelector<HTMLInputElement>('[name="password"]')!
    assert.ok(query && password)
    query.value = ''; query.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    password.value = 'Private Draft'; password.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    document.querySelector<HTMLButtonElement>('[aria-controls="launcher-actions-menu"]')!.click()
    const action = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')).find(button => button.textContent?.includes('Refresh Now'))!
    assert.ok(action); action.click(); await drain()
    assert.equal(calls.length, 1, 'a secondary action does not validate or send the unsaved required form')
    assert.match(calls[0]!.actionId, /^launcher-action:now-/); assert.equal(calls[0]!.input, undefined)
    assert.equal(search.value, 'Keep My Search'); assert.equal(search.disabled, false)
    assert.equal(document.querySelector('[data-user-raycast-view]'), null)
    assert.equal(password.value, 'Private Draft')
    if (outcome === 'success') gate.resolve({ ok: true }); else gate.reject(Error('Controlled admission refusal'))
    await drain()
    assert.equal(search.value, 'Keep My Search', 'this explicit action preserves search even when ordinary launch clearing is enabled')
    assert.equal(document.querySelector('[name="query"]'), query); assert.equal(document.querySelector('[name="password"]'), password)
    assert.equal(query.value, ''); assert.equal(password.value, 'Private Draft')
    assert.equal(document.activeElement, search)
    assert.equal(document.querySelector<HTMLElement>('#launcher-search-form')?.hidden, false)
    assert.equal(document.querySelector<HTMLElement>('#launcher-results')?.hidden, false)
    assert.equal(calls.length, 1)
  } finally { gate.resolve({ ok: true }); dom.window.close() }
})
