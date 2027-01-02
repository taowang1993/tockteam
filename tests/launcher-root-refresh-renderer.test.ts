import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { buildSync } from 'esbuild'
import { parseLauncherSurfaceSettings } from '../src/launcher-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const renderer = buildSync({ entryPoints: [fileURLToPath(new URL('../src/launcher.ts', import.meta.url))], bundle: true, format: 'iife', platform: 'browser', write: false }).outputFiles[0]!.text

const refreshRows = [
  { id: 'refresh:on', name: 'Refresh On', description: 'Enabled row', details: 'Owner · extension', sourceExtension: 'UserRaycast', defaultAction: { actionId: 'launcher-action:refresh-on', description: 'Run Refresh On' }, additionalActions: [{ actionId: 'launcher-action:disable-refresh', description: 'Disable Background Refresh' }], backgroundRefresh: { state: 'on' } },
  { id: 'refresh:off', name: 'Refresh Off', description: 'Disabled row', sourceExtension: 'UserRaycast', defaultAction: { actionId: 'launcher-action:refresh-off', description: 'Run Refresh Off' }, additionalActions: [{ actionId: 'launcher-action:enable-refresh', description: 'Enable Background Refresh' }], backgroundRefresh: { state: 'off' } },
  { id: 'refresh:error', name: 'Refresh Error', description: 'Error row', sourceExtension: 'UserRaycast', defaultAction: { actionId: 'launcher-action:refresh-error', description: 'Run Refresh Error' }, backgroundRefresh: { state: 'on', error: '<img src=x onerror=alert(1)>' } },
  { id: 'refresh:unavailable', name: 'Refresh Unavailable', description: 'Unavailable row', sourceExtension: 'UserRaycast', defaultAction: { actionId: 'launcher-action:refresh-unavailable', description: 'Run Refresh Unavailable' }, backgroundRefresh: { state: 'unavailable', error: 'Settings could not be read' } },
  { id: 'refresh:ordinary', name: 'Ordinary Row', description: 'No refresh status', sourceExtension: 'Calculator', defaultAction: { actionId: 'launcher-action:refresh-ordinary', description: 'Run Ordinary Row' } },
]

async function render(layout: 'compact' | 'detailed') {
  const dom = new JSDOM(readFileSync(new URL('../src/launcher.html', import.meta.url), 'utf8'), { pretendToBeVisual: true, runScripts: 'outside-only' })
  const document = dom.window.document as Document
  const settings = parseLauncherSurfaceSettings({ fuzziness: 0.5, history: [], historyEnabled: false, historyLimit: 10, maxSearchResultItems: 50, searchEngineId: 'fuzzysort', searchResultLayout: layout })
  let invocations = 0, lastAction: string | undefined
  dom.window.tockteamLauncher = {
    onTheme() {}, onLocale() {}, onTrustedRaycastView() {}, onUserRaycastView() { return () => {} }, onUserRaycastPreferencesView() { return () => {} },
    getTheme: async () => ({ mode: 'dark', skinId: null, revision: 0 }),
    getSurfaceSettings: async () => settings,
    recordSearch: async () => settings,
    search: async () => ({
      before: [], after: refreshRows,
      sections: [{ id: 'results', items: refreshRows }],
      resultSetId: 'launcher-results:1',
      status: { indexedItemCount: refreshRows.length, rescanStatus: 'idle' },
    }),
    invokeAction: async (actionId: string) => { invocations++; lastAction = actionId; return { ok: true } },
  }
  const drain = async () => { for (let i = 0; i < 20; i++) await new Promise(resolve => setImmediate(resolve)) }
  try {
    dom.window.eval(renderer)
    await drain()
    assert.equal(document.documentElement.dataset.launcherReady, 'true')
    return { dom, document, drain, getInvocations: () => invocations, getLastAction: () => lastAction }
  } catch (error) {
    dom.window.close()
    throw error
  }
}

for (const layout of ['compact', 'detailed'] as const) {
  test(`root rows show safe refresh status in ${layout} layout without changing selection or actions`, async () => {
    const fixture = await render(layout)
    const { dom, document, drain } = fixture
    try {
      const row = (id: string) => document.querySelector<HTMLButtonElement>(`[data-result-id="${id}"]`)!
      assert.ok(row('refresh:on'), document.body.innerHTML)
      const indicator = (id: string) => row(id)?.querySelector<HTMLElement>('[data-user-raycast-refresh-state]') ?? null

      assert.equal(indicator('refresh:on')?.dataset.userRaycastRefreshState, 'on')
      assert.equal(indicator('refresh:off')?.dataset.userRaycastRefreshState, 'off')
      assert.equal(indicator('refresh:error')?.dataset.userRaycastRefreshState, 'on')
      assert.equal(indicator('refresh:unavailable')?.dataset.userRaycastRefreshState, 'unavailable')
      assert.equal(indicator('refresh:ordinary'), null)
      assert.match(indicator('refresh:on')!.getAttribute('aria-label')!, /on/i)
      assert.match(indicator('refresh:off')!.getAttribute('aria-label')!, /off/i)
      assert.match(indicator('refresh:unavailable')!.getAttribute('aria-label')!, /unavailable/i)
      assert.match(indicator('refresh:error')!.getAttribute('aria-label')!, /<img src=x onerror=alert\(1\)>/)
      assert.equal(indicator('refresh:error')!.getAttribute('title'), 'Background Refresh On: <img src=x onerror=alert(1)>', 'the error must remain a native tooltip after the shared hint policy runs')
      assert.equal(indicator('refresh:unavailable')!.getAttribute('title'), 'Background Refresh Unavailable: Settings could not be read')
      assert.equal(indicator('refresh:on')!.getAttribute('title'), '', 'ordinary state labels follow the no-button-hints preference')
      assert.equal(indicator('refresh:error')!.querySelector('img'), null, 'provider text must stay inert')
      assert.ok(indicator('refresh:error')!.querySelector('svg'))
      assert.ok(indicator('refresh:unavailable')!.querySelector('svg'))
      assert.equal(indicator('refresh:on')!.querySelector('svg'), null)
      assert.equal(indicator('refresh:off')!.querySelectorAll('span').length, 1, 'Off is the dimmed version of the same single dot')
      assert.equal(row('refresh:on').querySelector('strong')!.textContent, 'Refresh On')
      assert.match(row('refresh:on').textContent!, /Enabled row/u)
      if (layout === 'detailed') assert.match(row('refresh:on').textContent!, /Owner · extension/u)
      assert.equal(row('refresh:on').querySelectorAll('[data-user-raycast-refresh-state]').length, 1)

      row('refresh:off').click()
      await drain()
      assert.equal(row('refresh:off').getAttribute('aria-selected'), 'true')
      document.querySelector<HTMLButtonElement>('.launcher-command-footer-action')!.click()
      await drain()
      assert.equal(fixture.getInvocations(), 1, 'the status indicator must not intercept the row action')
      for (const [id, label, actionId] of [
        ['refresh:off', 'Enable Background Refresh', 'launcher-action:enable-refresh'],
        ['refresh:on', 'Disable Background Refresh', 'launcher-action:disable-refresh'],
      ]) {
        row(id!).click()
        document.querySelector<HTMLButtonElement>('[aria-controls="launcher-actions-menu"]')!.click()
        const action = Array.from(document.querySelectorAll<HTMLButtonElement>('#launcher-actions-menu [role="option"]')).find(button => button.textContent?.includes(label!))
        assert.ok(action, 'the existing action menu exposes ' + label)
        action.click(); await drain()
        assert.equal(fixture.getLastAction(), actionId, 'only the opaque chosen action ID reaches the bridge')
      }
    } finally { dom.window.close() }
  })
}
