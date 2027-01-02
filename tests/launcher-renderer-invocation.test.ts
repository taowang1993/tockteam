import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import test from 'node:test'
import { buildSync } from 'esbuild'
import { LAUNCHER_COMPOSITION, parseLauncherSurfaceSettings, type LauncherSearchSection, type LauncherSurfaceSettings } from '../src/launcher-contract.ts'
import { trustedRaycastCatalog } from '../src/trusted-raycast-catalog.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const renderer = buildSync({ entryPoints: [fileURLToPath(new URL('../src/launcher.ts', import.meta.url))], bundle: true, format: 'iife', platform: 'browser', write: false }).outputFiles[0]!.text

async function delayedSearch(alerts?: Pick<LauncherSurfaceSettings, 'locale' | 'providerStatuses'>, platform = 'MacIntel') {
  const dom = new JSDOM(readFileSync(new URL('../src/launcher.html', import.meta.url), 'utf8'), { pretendToBeVisual: true, runScripts: 'outside-only' })
  const document = dom.window.document as Document
  Object.defineProperty(dom.window.navigator, 'platform', { value: platform })
  const search = document.querySelector<HTMLInputElement>('#launcher-search')!
  const settings = parseLauncherSurfaceSettings({ fuzziness: 0.5, history: [], historyEnabled: false, historyLimit: 10, maxSearchResultItems: 50, searchEngineId: 'fuzzysort', ...alerts })
  const actions: string[] = []
  const queries: string[] = []
  const reply = Promise.withResolvers<void>()
  const drain = () => new Promise<void>(resolve => setImmediate(resolve))
  let syncLocale: (locale: LauncherSurfaceSettings['locale']) => void
  dom.window.tockteamLauncher = {
    onTheme() {}, onLocale(listener: typeof syncLocale) { syncLocale = listener }, onTrustedRaycastView() {}, onUserRaycastView() {}, onUserRaycastPreferencesView() {},
    getTheme: async () => ({ mode: 'dark', skinId: null, revision: 0 }),
    getSurfaceSettings: async () => settings,
    recordSearch: async () => settings,
    search: async (query: string) => {
      queries.push(query)
      if (query) await reply.promise
      const name = query || 'Sample Notes'
      const item = { id: name, name, description: 'Test Result', sourceExtension: 'Applications',
        defaultAction: { actionId: name, description: 'Open' },
        additionalActions: [{ actionId: 'copy', description: 'Copy Path', keyboardShortcut: platform === 'MacIntel' ? 'Cmd+C' : 'Ctrl+C' }, { actionId: 'reveal', description: 'Show in Finder' }] }
      const sections = query === 'Empty' ? [] : [{ id: 'results', items: [item] }]
      return { sections, resultSetId: name, status: { indexedItemCount: sections.length } }
    },
    invokeAction: async (id: string) => { actions.push(id); return { ok: true } },
  }
  const type = (value: string) => {
    search.value = value
    search.dispatchEvent(new dom.window.InputEvent('input', { bubbles: true }))
  }
  const press = (key: string, metaKey = false) => document.activeElement!.dispatchEvent(
    new dom.window.KeyboardEvent('keydown', { key, metaKey, bubbles: true, cancelable: true }),
  )
  try {
    dom.window.eval(renderer)
    await drain()
    assert.equal(document.activeElement, search)
    assert.match(document.querySelector('[aria-selected="true"]')!.textContent!, /Sample Notes/)
    return { dom, document, search, type, press, actions, queries, reply, drain, syncLocale: syncLocale! }
  } catch (error) { dom.window.close(); throw error }
}

for (const [locale, expected] of [
  ['en-US', 'Browser Bookmarks is unavailable. Visual Studio Code is unsupported.'],
  ['zh-CN', '浏览器书签不可用。不支持 Visual Studio Code。'],
] as const) test(`provider alerts use the Settings labels in ${locale} and skip disabled and off-platform tools`, async () => {
  const f = await delayedSearch({
    locale,
    providerStatuses: LAUNCHER_COMPOSITION.extensionIds.map(extensionId => ({
      extensionId,
      state: extensionId === 'BrowserBookmarks' || extensionId === 'WindowsControlPanel' ? 'unavailable'
        : extensionId === 'VSCode' ? 'unsupported' : extensionId === 'Calculator' ? 'disabled' : 'ready',
    })),
  })
  try {
    const alert = f.document.getElementById('launcher-provider-statuses')!
    assert.equal(alert.hidden, false)
    assert.equal(alert.textContent, expected)
  } finally { f.dom.window.close() }
})

for (const key of ['Enter', '1']) test(`a changed query requires a fresh press of ${key} after its results arrive`, async () => {
  const f = await delayedSearch()
  try {
    f.type('Atlas')
    f.press(key, key === '1')
    await f.drain()
    assert.deepEqual(f.actions, [], 'the previous result must expire as soon as the query changes')
    f.reply.resolve()
    await f.drain()
    assert.deepEqual(f.actions, [], 'an early Return must not run the new result either')
    f.press(key, key === '1')
    await f.drain()
    assert.deepEqual(f.actions, ['Atlas'])
  } finally { f.dom.window.close() }
})

for (const platform of ['MacIntel', 'Win32', 'Linux x86_64']) test(`Copy prefers selected search text over Copy Path on ${platform}`, async () => {
  const f = await delayedSearch(undefined, platform)
  try {
    const copy = () => f.search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', {
      key: 'c', metaKey: platform === 'MacIntel', ctrlKey: platform !== 'MacIntel', bubbles: true, cancelable: true,
    }))
    f.type('Atlas')
    f.reply.resolve()
    await f.drain()
    f.search.setSelectionRange(1, 4)
    const nativeCopy = copy()
    await f.drain()
    assert.deepEqual(f.actions, [], 'copying a substring must not run the result action')
    assert.equal(nativeCopy, true)
    assert.equal(f.document.activeElement, f.search)
    f.search.setSelectionRange(3, 3)
    assert.equal(copy(), false, 'without a selection the result shortcut still works')
    await f.drain()
    assert.deepEqual(f.actions, ['copy'])
  } finally { f.dom.window.close() }
})

test('Actions filters only the current result, keeps focus and runs only the highlighted match', async () => {
  const f = await delayedSearch()
  try {
    f.press('k', true)
    const panel = f.document.querySelector<HTMLElement>('#launcher-actions-menu')!
    const field = panel.querySelector<HTMLInputElement>('[role="combobox"]')!
    assert.ok(field, 'Actions needs a filter')
    assert.equal(f.document.activeElement, field)
    assert.equal(field.getAttribute('aria-label'), 'Search Actions')
    const choices = () => [...panel.querySelectorAll<HTMLButtonElement>('[role="option"]')]
    const selected = () => panel.querySelector<HTMLButtonElement>('[aria-selected="true"]')
    const input = (value: string) => {
      field.value = value
      field.dispatchEvent(new f.dom.window.InputEvent('input', { bubbles: true }))
    }
    assert.ok(field.compareDocumentPosition(choices()[0]!) & f.dom.window.Node.DOCUMENT_POSITION_FOLLOWING)
    assert.equal(selected(), choices()[0])
    f.press('End')
    assert.equal(selected(), choices().at(-1))
    f.press('ArrowDown')
    assert.equal(selected(), choices()[0])
    f.press('ArrowUp')
    assert.equal(selected(), choices().at(-1))
    f.press('Home')
    assert.equal(selected(), choices()[0])
    const retired = choices()[0]!
    input('zzz')
    assert.equal(choices().length, 0)
    assert.equal(field.hasAttribute('aria-activedescendant'), false)
    f.press('ArrowDown')
    f.press('Enter')
    retired.click()
    assert.deepEqual(f.actions, [])
    f.press('Escape')
    assert.equal(field.value, '')
    assert.ok(choices().length >= 3)
    field.dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
    input('cpY')
    f.press('Enter')
    assert.deepEqual(f.actions, [])
    field.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { bubbles: true }))
    assert.equal(choices().length, 1)
    assert.match(selected()!.textContent!, /Copy Path/)
    assert.equal(field.getAttribute('aria-activedescendant'), selected()!.id)
    assert.equal(f.document.activeElement, field)
    field.select()
    assert.equal(f.press('c', true), true, 'Cmd+C must copy the filter text instead of invoking Copy Path')
    await f.drain()
    assert.deepEqual(f.actions, [])
    assert.deepEqual(f.queries, [''])
    f.press('Enter')
    await f.drain()
    assert.deepEqual(f.actions, ['copy'])
  } finally { f.dom.window.close() }
})

test('opening Actions by pointer resets its local filter and restores the selected result on close', async () => {
  const f = await delayedSearch()
  try {
    const result = f.search.getAttribute('aria-activedescendant')
    const open = () => f.document.querySelector<HTMLButtonElement>('[aria-controls="launcher-actions-menu"]')!.click()
    open()
    const filter = f.document.activeElement as HTMLInputElement
    assert.equal(filter.getAttribute('aria-label'), 'Search Actions')
    filter.value = 'copy'
    filter.dispatchEvent(new f.dom.window.InputEvent('input', { bubbles: true }))
    f.press('Escape')
    assert.equal(filter.value, '')
    f.press('Escape')
    assert.equal(f.document.activeElement, f.search)
    assert.equal(f.search.getAttribute('aria-activedescendant'), result)
    open()
    assert.equal((f.document.activeElement as HTMLInputElement).value, '')
    f.press('Tab')
    assert.equal(f.document.activeElement, f.search)
    assert.deepEqual(f.actions, [])
  } finally { f.dom.window.close() }
})

test('a click from the old search cannot open or run an action after a new query', async () => {
  const f = await delayedSearch()
  try {
    const row = f.document.querySelector<HTMLButtonElement>('[role="option"]')!
    f.press('k', true)
    const primary = f.document.querySelector<HTMLButtonElement>('#launcher-details button')!
    const action = f.document.querySelector<HTMLButtonElement>('#launcher-actions-menu [role="option"]')!
    const toggle = f.document.querySelector<HTMLButtonElement>('[aria-controls="launcher-actions-menu"]')!
    f.type('Atlas')
    primary.click()
    action.click()
    row.dispatchEvent(new f.dom.window.MouseEvent('dblclick', { bubbles: true }))
    await f.drain()
    assert.deepEqual(f.actions, [])
    f.reply.resolve()
    await f.drain()
    toggle.click()
    assert.equal(f.document.querySelector('#launcher-actions-menu'), null)
    row.click()
    assert.match(f.document.querySelector('[aria-selected="true"]')!.textContent!, /Atlas/)
    f.document.querySelector<HTMLButtonElement>('#launcher-details button')!.click()
    await f.drain()
    assert.deepEqual(f.actions, ['Atlas'])
  } finally { f.dom.window.close() }
})

for (const locale of ['en-US', 'zh-CN'] as const) test(`a language update to ${locale} keeps the filtered action as the Return target`, async () => {
  const f = await delayedSearch()
  try {
    f.press('k', true)
    const field = f.document.activeElement as HTMLInputElement
    field.value = 'copy'
    field.dispatchEvent(new f.dom.window.InputEvent('input', { bubbles: true }))
    f.syncLocale(locale)
    const retained = f.document.activeElement === field && field.value === 'copy'
    f.press('Enter')
    await f.drain()
    assert.deepEqual(f.actions, ['copy'], 'Return must never switch from Copy Path to Open')
    assert.equal(retained, true)
    assert.equal(f.document.documentElement.lang, locale)
  } finally { f.dom.window.close() }
})

test('a language change preserves the current highlight and localizes the next Actions menu', async () => {
  const f = await delayedSearch()
  try {
    f.press('k', true)
    f.press('ArrowDown')
    const input = f.document.activeElement
    const option = () => f.document.querySelector('#launcher-actions-menu [aria-selected="true"]')
    const highlighted = option()
    assert.match(highlighted!.textContent!, /Copy Path/)
    f.syncLocale('zh-CN')
    assert.equal(f.document.activeElement, input)
    assert.equal(option(), highlighted)
    assert.equal(f.document.getElementById('launcher-group-results')!.textContent, '结果')
    f.press('Escape')
    assert.equal(f.document.activeElement, f.search)
    f.press('k', true)
    assert.equal(f.document.activeElement!.getAttribute('aria-label'), '搜索操作')
    assert.deepEqual(f.actions, [])
  } finally { f.dom.window.close() }
})

test('replacing settled text with itself keeps the current action menu and focus', async () => {
  const f = await delayedSearch()
  try {
    f.type('Atlas')
    f.reply.resolve()
    await f.drain()
    f.type('Atlas')
    f.press('k', true)
    const active = f.document.activeElement
    assert.equal(active?.getAttribute('role'), 'combobox')
    await f.drain()
    assert.equal(f.document.activeElement, active)
    assert.deepEqual(f.queries, ['', 'Atlas', 'Atlas'], 'ordinary same-value input still refreshes')
    f.press('Escape')
    await f.drain()
    assert.equal(f.document.querySelector('#launcher-actions-menu'), null)
    assert.equal(f.document.activeElement, f.search)
    assert.deepEqual(f.actions, [])
  } finally { f.dom.window.close() }
})

test('replacing an empty search result with the same query can try again', async () => {
  const f = await delayedSearch()
  try {
    f.type('Empty')
    f.reply.resolve()
    await f.drain()
    f.type('Empty')
    await f.drain()
    assert.deepEqual(f.queries, ['', 'Empty', 'Empty'])
    assert.equal(f.document.activeElement, f.search)
  } finally { f.dom.window.close() }
})

for (const outcome of ['Atlas', 'Empty', 'Failure']) test(`Actions cannot retarget or lose focus when search returns ${outcome}`, async () => {
  const f = await delayedSearch()
  try {
    f.press('k', true)
    assert.equal(f.document.activeElement?.getAttribute('role'), 'combobox')
    f.type(outcome)
    assert.equal(f.document.activeElement, f.search, 'focus must leave the invalid menu before its controls disappear')
    assert.equal(f.search.getAttribute('aria-expanded'), 'false')
    assert.equal(f.search.hasAttribute('aria-activedescendant'), false)
    f.press('k', true)
    assert.equal(f.document.querySelector('#launcher-actions-menu'), null)
    assert.equal(f.document.querySelector('#launcher-details button'), null)
    if (outcome === 'Failure') f.reply.reject(new Error('Test search unavailable'))
    else f.reply.resolve()
    await f.drain()
    assert.equal(f.document.activeElement, f.search)
    assert.equal(f.document.querySelector('#launcher-actions-menu'), null)
    assert.deepEqual(f.actions, [])
    if (outcome === 'Atlas') {
      f.press('k', true)
      assert.match(f.document.querySelector('#launcher-actions-menu')!.getAttribute('aria-label')!, /Atlas/)
      f.press('Escape')
      assert.equal(f.document.activeElement, f.search)
      assert.equal(f.document.querySelector('#launcher-actions-menu'), null)
    }
  } finally { f.dom.window.close() }
})

for (const outcome of ['success', 'failure', 'cancel'] as const) {
  test(`workflow ${outcome} refreshes consumed actions before allowing another invocation`, async () => {
    const dom = new JSDOM(readFileSync(new URL('../src/launcher.html', import.meta.url), 'utf8'), { pretendToBeVisual: true, runScripts: 'outside-only' })
    const document = dom.window.document as Document
    const settings = parseLauncherSurfaceSettings({ fuzziness: 0.5, history: [], historyEnabled: false, historyLimit: 10, maxSearchResultItems: 50, searchEngineId: 'fuzzysort' })
    let searches = 0
    let invocations = 0
    let settle!: () => void
    dom.window.tockteamLauncher = {
      onTheme() {}, onLocale() {}, onTrustedRaycastView() {}, onUserRaycastView() { return () => {} }, onUserRaycastPreferencesView() { return () => {} },
      getTheme: async () => ({ mode: 'dark', skinId: null, revision: 0 }),
      getSurfaceSettings: async () => settings,
      recordSearch: async () => settings,
      search: async () => {
        searches++
        const item = { id: 'workflow:test', name: 'Test Workflow', description: 'Inert test workflow', sourceExtension: 'Workflow', defaultAction: { actionId: `launcher-action:${searches}`, description: 'Run Workflow' } }
        return { before: [], after: [item], sections: [{ id: 'results', items: [item] }], resultSetId: `launcher-results:${searches}`, status: { indexedItemCount: 1, rescanStatus: 'idle' } }
      },
      invokeAction: async () => {
        invocations++
        await new Promise<void>((resolve, reject) => { settle = outcome === 'success' ? resolve : () => reject(new Error('Workflow stopped')) })
        return { ok: true }
      },
      cancelAction: async () => { settle(); return { ok: true } },
    }
    const drain = async () => { for (let i = 0; i < 20; i++) await new Promise(resolve => setImmediate(resolve)) }
    try {
      dom.window.eval(renderer)
      await drain()
      assert.equal(document.documentElement.dataset.launcherReady, 'true')
      const search = document.querySelector<HTMLInputElement>('#launcher-search')!
      search.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
      await drain()
      assert.equal(invocations, 1)
      assert.equal(search.disabled, true)
      if (outcome === 'cancel') document.querySelector<HTMLButtonElement>('[data-testid="tocklauncher-cancel-workflow"]')!.click()
      else settle()
      await drain()
      assert.equal(search.disabled, false)
      assert.equal(searches, 2, 'settlement must replace the consumed result set')
      assert.equal(document.querySelector<HTMLButtonElement>('[role="option"]')!.disabled, false)
      if (outcome !== 'success') assert.match(document.querySelector('#launcher-status')!.textContent!, outcome === 'cancel' ? /canceled/i : /could not be completed/i)
    } finally { dom.window.close() }
  })
}

test('bundled command footer shows the setup action only when setup is required', async () => {
  const installed = { digest: 'd'.repeat(64), digestApproved: true, installed: true, enabled: true }
  const disabled = { ...installed, enabled: false }
  const rows = trustedRaycastCatalog(true, installed, disabled, disabled).map((item, index) => ({
    id: item.id, name: item.name, description: item.description, sourceExtension: item.sourceExtension,
    defaultAction: { actionId: `launcher-action:${index}`, description: item.defaultAction.description },
  }))
  await assertFooterLabels([{ id: 'commands', items: rows }], [
    'Open Command', 'Set Up Kaomoji Search', 'Set Up Can I Use', 'Open Command',
  ])
})

test('launcher footer distinguishes calculator answers, command inputs and fallback actions', async () => {
  await assertFooterLabels([
    { id: 'results', items: [
      { id: 'calculator:instantResult', name: '42', sourceExtension: 'Calculator', description: 'Calculation Result',
        defaultAction: { actionId: 'launcher-action:copy', description: 'Copy result to clipboard' } },
      { id: 'user-raycast:example:run', name: 'Example', sourceExtension: 'User Extensions', description: 'Installed Command', commandInput: 'command',
        defaultAction: { actionId: 'launcher-action:run', description: 'Run Example' } },
    ] },
    { id: 'fallbacks', items: [
      { id: 'fallback:unavailable', name: 'Unavailable', sourceExtension: 'User Extensions', description: 'Unavailable Fallback',
        defaultAction: { actionId: 'launcher-action:remove', description: 'Remove From Fallbacks' } },
    ] },
  ], ['Copy Answer', 'Run Example', 'Remove From Fallbacks'])
})

async function assertFooterLabels(sections: readonly LauncherSearchSection[], expected: readonly string[]): Promise<void> {
  const rows = sections.flatMap(section => section.items)
  assert.equal(rows.length, expected.length)
  const dom = new JSDOM(readFileSync(new URL('../src/launcher.html', import.meta.url), 'utf8'), { pretendToBeVisual: true, runScripts: 'outside-only' })
  const document = dom.window.document as Document
  dom.window.tockteamLauncher = {
    onTheme() {}, onLocale() {}, onTrustedRaycastView() {}, onUserRaycastView() { return () => {} }, onUserRaycastPreferencesView() { return () => {} },
    getTheme: async () => ({ mode: 'dark', skinId: null, revision: 0 }),
    getSurfaceSettings: async () => parseLauncherSurfaceSettings({}),
    commandInfo: async () => undefined,
    search: async () => ({
      before: [], after: rows, sections, resultSetId: 'launcher-results:1',
      status: { indexedItemCount: rows.length, rescanStatus: 'idle' },
    }),
  }
  try {
    dom.window.eval(renderer)
    for (let i = 0; i < 20; i++) await new Promise(resolve => setImmediate(resolve))
    const search = document.querySelector<HTMLInputElement>('#launcher-search')!
    for (const [index, item] of rows.entries()) {
      if (index > 0) search.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
      const primary = document.querySelector<HTMLButtonElement>('#launcher-details button[aria-keyshortcuts="Enter"]')!
      assert.equal(primary.getAttribute('aria-label'), item.defaultAction.description, item.id)
      assert.equal(primary.firstElementChild?.textContent, expected[index], item.id)
    }
  } finally { dom.window.close() }
}
