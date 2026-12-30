import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { buildSync } from 'esbuild'
import { LauncherActionExpiredError, LauncherActionStore } from '../src/launcher-actions.ts'
import { createUserRaycastPkceRequest } from '../src/user-raycast-oauth.ts'
import { parseLauncherSurfaceSettings } from '../src/launcher-contract.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastEvent, UserRaycastRootCommandInfo, UserRaycastRootInput } from '../src/user-raycast-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const renderer = buildSync({ entryPoints: [fileURLToPath(new URL('../src/launcher.ts', import.meta.url))], bundle: true, format: 'iife', platform: 'browser', write: false }).outputFiles[0]!.text
const drain = async () => { for (let index = 0; index < 20; index++) await new Promise(resolve => setImmediate(resolve)) }
const settings = parseLauncherSurfaceSettings({ fuzziness: 0.5, history: [], historyEnabled: false, historyLimit: 10, maxSearchResultItems: 50, searchEngineId: 'fuzzysort' })
const info: UserRaycastRootCommandInfo = Object.freeze({
  installationId: 'a'.repeat(64), fallback: false,
  launch: Object.freeze({ digest: 'b'.repeat(64), command: 'run', title: 'Installed Command', arguments: Object.freeze([
    Object.freeze({ name: 'query', type: 'text' as const, placeholder: 'Search Query', required: true }),
    Object.freeze({ name: 'secret', type: 'password' as const, placeholder: 'Secret', required: false }),
    Object.freeze({ name: 'category', type: 'dropdown' as const, placeholder: 'Category', required: false,
      data: Object.freeze([{ title: 'One', value: 'one' }, { title: 'Two', value: 'two' }]) }),
  ]) }),
})

async function launcher(onInvoke: (actionId: string, input?: UserRaycastRootInput) => Promise<unknown> = async () => ({ ok: true }), fallback = false, unavailable = false) {
  const dom = new JSDOM(readFileSync(new URL('../src/launcher.html', import.meta.url), 'utf8'), { pretendToBeVisual: true, runScripts: 'outside-only' })
  const document = dom.window.document as Document
  Object.defineProperty(dom.window.navigator, 'platform', { value: 'MacIntel' })
  Object.defineProperty(dom.window, 'TextEncoder', { value: TextEncoder })
  const searchTerms: string[] = []
  const refreshListeners = new Set<() => void>()
  const actions: Array<{ actionId: string; input?: UserRaycastRootInput }> = [], recorded: string[] = [], events: UserRaycastEvent[] = [], viewListeners = new Set<(message: UserRaycastMessage) => void>()
  let commandInfoCalls = 0
  dom.window.tockteamLauncher = {
    onTheme() {}, onLocale() {}, onTrustedRaycastView() {}, onUserRaycastPreferencesView() { return () => {} },
    onUserRaycastView(listener: (message: UserRaycastMessage) => void) { viewListeners.add(listener); return () => viewListeners.delete(listener) },
    onRefreshSearch(listener: () => void) { refreshListeners.add(listener); return () => refreshListeners.delete(listener) },
    getTheme: async () => ({ mode: 'dark', skinId: null, revision: 0 }), getSurfaceSettings: async () => ({ ...settings, historyEnabled: fallback }),
    recordSearch: async (query: string) => { recorded.push(query); return settings },
    search: async (query: string) => {
      const searches = searchTerms.push(query)
      const item = { ...(unavailable ? {} : { commandInput: fallback ? 'fallback' : 'command' }), id: (fallback ? 'user-raycast-fallback:' : 'user-raycast:') + 'a'.repeat(64) + ':run', name: 'Installed Command', description: 'Safe Summary', sourceExtension: 'User Extensions', defaultAction: { actionId: `launcher-action:${searches}`, description: unavailable ? 'Remove From Fallbacks' : 'Open Command' } }
      const rows = fallback && !query.trim() ? [] : [item]
      return { before: [], after: rows, sections: rows.length ? [{ id: fallback ? 'fallbacks' : 'results', items: rows }] : [], resultSetId: `launcher-results:${searches}`, status: { indexedItemCount: 1, rescanStatus: 'idle' } }
    },
    commandInfo: async () => { commandInfoCalls++; return dom.window.JSON.parse(JSON.stringify({ ...info, fallback })) },
    invokeAction: async (actionId: string, input?: UserRaycastRootInput) => { actions.push({ actionId, ...(input === undefined ? {} : { input }) }); return onInvoke(actionId, input) },
    cancelAction: async () => ({ ok: true }),
    userRaycastEvent: async (event: UserRaycastEvent) => { events.push(JSON.parse(JSON.stringify(event))) }, userRaycastClose: async () => {},
    userRaycastState: async () => ({ digest: info.launch.digest, launch: info.launch, enabled: true, installed: true, hasPrevious: false }),
  }
  dom.window.eval(renderer)
  await drain()
  const search = document.querySelector<HTMLInputElement>('#launcher-search')!
  const emit = (message: UserRaycastMessage) => {
    const projected = dom.window.JSON.parse(JSON.stringify(message)) as UserRaycastMessage
    for (const listener of [...viewListeners]) listener(projected)
  }
  const editSearch = (value: string, isComposing = false): void => {
    search.value = value
    search.dispatchEvent(new dom.window.InputEvent('input', {
      bubbles: true, isComposing, inputType: isComposing ? 'insertCompositionText' : 'insertText',
    }))
  }
  const compose = (type: 'compositionstart' | 'compositionend', data = ''): void => {
    search.dispatchEvent(new dom.window.CompositionEvent(type, { bubbles: true, data }))
  }
  const refresh = (): void => { for (const listener of refreshListeners) listener() }
  return { dom, document, search, actions, recorded, events, emit, searchTerms, editSearch, compose, refresh, get commandInfoCalls() { return commandInfoCalls } }
}

async function startForegroundNoView(f: Awaited<ReturnType<typeof launcher>>): Promise<void> {
  f.search.value = 'Run'; f.search.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  await drain()
  f.search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
  await drain()
  const argument = f.document.querySelector<HTMLInputElement>('[data-launcher-command-panel] [name="query"]')!
  argument.value = 'Foreground'; argument.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  argument.focus()
  argument.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  assert.equal(f.actions.length, 1, 'The normal foreground search row invokes the installed command')
}

async function invokeForegroundNoView(f: Awaited<ReturnType<typeof launcher>>, sessionId: string, outcome?: Readonly<{ succeeded: boolean; message: string }>, feedbackPending = false): Promise<void> {
  await startForegroundNoView(f)
  f.emit({ type: 'launching', extensionId: 'fixture', sessionId, revision: 0, mode: 'no-view', launch: info.launch })
  f.emit({ type: 'ready', extensionId: 'fixture', sessionId, revision: 0, root: { type: 'root', props: {}, children: [] } })
  if (outcome) f.emit({ type: 'outcome', extensionId: 'fixture', sessionId, revision: 0, eventId: 'run', ...outcome, ...(feedbackPending ? { feedbackPending: true as const } : {}) })
  await drain()
}

function openLocalExtensions(f: Awaited<ReturnType<typeof launcher>>): HTMLButtonElement {
  const button = f.document.querySelector<HTMLButtonElement>('#launcher-local-extensions')!
  assert.ok(button && !button.hidden, 'The real Local Extensions control is available in the launcher')
  button.click()
  return button
}

test('the launcher capture boundary preserves IME defaults before root and nested tool handlers', async () => {
  const f = await launcher()
  try {
    const root = f.document.getElementById('launcher-root')!
    const field = f.document.createElement('input')
    root.append(field)
    const seen: string[] = []
    root.addEventListener('keydown', () => seen.push('capture'), { capture: true })
    field.addEventListener('keydown', () => seen.push('field'))
    f.search.addEventListener('keydown', () => seen.push('search'))
    const press = (target: HTMLElement, flags: KeyboardEventInit = {}) => {
      const key = new f.dom.window.KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true, ...flags })
      target.dispatchEvent(key)
      assert.equal(key.defaultPrevented, false)
      return seen.splice(0)
    }
    for (const target of [f.search, field]) {
      assert.deepEqual(press(target, { isComposing: true }), [])
      assert.deepEqual(press(target, { keyCode: 229 }), [])
    }
    f.compose('compositionstart')
    assert.deepEqual(press(f.search), [], 'some input methods omit both keyboard flags')
    assert.deepEqual(press(field), ['capture', 'field'], 'search composition stays local to search')
    f.compose('compositionend')
    assert.deepEqual(press(f.search), ['capture', 'search'])
  } finally { f.dom.window.close() }
})

test('installed fallbacks search once after the input method commits the query', async t => {
  for (const order of ['final input before compositionend', 'final input after compositionend']) {
    await t.test(order, async () => {
      const f = await launcher(undefined, true)
      try {
        const start = f.searchTerms.length
        f.compose('compositionstart')
        f.editSearch('n', true)
        f.editSearch('ni')
        const accept = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', keyCode: 229, bubbles: true, cancelable: true })
        f.search.dispatchEvent(accept)
        await drain()
        assert.deepEqual(f.searchTerms.slice(start), [])
        assert.deepEqual(f.actions, [])
        assert.equal(accept.defaultPrevented, false)
        assert.doesNotMatch(f.document.querySelector('#launcher-results')!.textContent!, /Use Search Text With/)

        f.search.value = '你'
        if (order === 'final input before compositionend') f.editSearch('你', true)
        f.compose('compositionend', '你')
        if (order === 'final input after compositionend') f.editSearch('你')
        await drain()
        assert.deepEqual(f.searchTerms.slice(start), ['你'])
        assert.match(f.document.querySelector('#launcher-results')!.textContent!, /Use Search Text With/)
        assert.equal(f.document.activeElement, f.search)
        assert.deepEqual(f.recorded, [])
        f.editSearch('你好')
        await drain()
        assert.deepEqual(f.searchTerms.slice(start), ['你', '你好'])
        f.editSearch('你好')
        await drain()
        assert.deepEqual(f.searchTerms.slice(start), ['你', '你好', '你好'], 'An ordinary same-value input requests a fresh result')
      } finally { f.dom.window.close() }
    })
  }
})

test('the next same-value edit still refreshes after an input method sends no trailing event', async () => {
  const f = await launcher()
  try {
    const start = f.searchTerms.length
    f.compose('compositionstart')
    f.editSearch('你', true)
    f.compose('compositionend', '你')
    await new Promise<void>(resolve => f.dom.window.setTimeout(resolve, 0))
    f.editSearch('你')
    await drain()
    assert.deepEqual(f.searchTerms.slice(start), ['你', '你'])
  } finally { f.dom.window.close() }
})

test('root search coalesces a pending refresh with the end of composition', async t => {
  const previous = 'Original Search'
  for (const { name, refresh, finalValue, expected } of [
    { name: 'cancel without a refresh', refresh: false, finalValue: previous, expected: [] },
    { name: 'cancel with a refresh', refresh: true, finalValue: previous, expected: [previous] },
    { name: 'commit with a refresh', refresh: true, finalValue: '你', expected: ['你'] },
  ]) {
    await t.test(name, async () => {
      const f = await launcher()
      try {
        f.editSearch(previous)
        await drain()
        const start = f.searchTerms.length
        f.compose('compositionstart')
        f.editSearch('ni', true)
        if (refresh) f.refresh()
        await drain()
        assert.deepEqual(f.searchTerms.slice(start), [])
        f.editSearch(finalValue, true)
        f.compose('compositionend', finalValue === previous ? '' : finalValue)
        f.editSearch(finalValue)
        await drain()
        assert.deepEqual(f.searchTerms.slice(start), expected)
      } finally { f.dom.window.close() }
    })
  }
})

test('a visible fallback receives only the committed query when clicked during composition', async () => {
  const f = await launcher(undefined, true)
  try {
    const committed = '  Search 李  '
    f.editSearch(committed)
    await drain()
    const argument = f.document.querySelector<HTMLInputElement>('[data-launcher-command-panel] [name="query"]')!
    argument.value = 'Separate Argument'
    argument.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    const button = f.document.querySelector<HTMLButtonElement>('#launcher-footer button[aria-label="Open Command"]')!
    f.search.focus()
    f.compose('compositionstart')
    f.editSearch('Uncommitted Draft', true)
    button.click()
    await drain()
    assert.equal(f.actions.length, 1)
    assert.equal(f.actions[0]?.input?.fallbackText, committed)
    assert.equal(f.actions[0]?.input?.arguments.query, 'Separate Argument')
    assert.equal(f.searchTerms.includes('Uncommitted Draft'), false)
    assert.deepEqual(f.recorded, [])
  } finally { f.dom.window.close() }
})

test('the primary pointer keeps a composing search from replacing its visible action', async t => {
  for (const fallback of [false, true]) {
    await t.test(fallback ? 'saved fallback' : 'ordinary command', async () => {
      const f = await launcher(undefined, fallback)
      try {
        const committed = '  Search 李  '
        f.editSearch(committed)
        await drain()
        const argument = f.document.querySelector<HTMLInputElement>('[data-launcher-command-panel] [name="query"]')!
        argument.value = 'Separate Argument'
        argument.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
        const button = f.document.querySelector<HTMLButtonElement>('#launcher-footer button[aria-label="Open Command"]')!
        const pointerDefault = (which: number) => button.dispatchEvent(new f.dom.window.MouseEvent('pointerdown', {
          bubbles: true, cancelable: true, button: which,
        }))
        f.search.focus()
        assert.equal(pointerDefault(0), true, 'ordinary clicks retain their default focus behavior')
        f.compose('compositionstart')
        f.editSearch(committed + 'ni', true)
        assert.equal(pointerDefault(2), true, 'a secondary click keeps its default behavior')
        if (pointerDefault(0)) {
          // Chromium finalizes marked text on pointer focus transfer. JSDOM requires explicit events.
          f.compose('compositionend', 'ni')
          button.focus()
          await drain()
        }
        assert.equal(button.isConnected, true, 'the pressed action must survive until click')
        assert.equal(f.document.activeElement, f.search)
        assert.equal(f.actions.length, 0)
        button.click()
        // Launching can finalize the active input method as the search field loses focus.
        f.compose('compositionend', 'ni')
        await drain()
        assert.equal(f.actions.length, 1)
        assert.equal(f.actions[0]?.input?.arguments.query, 'Separate Argument')
        assert.equal(f.actions[0]?.input?.fallbackText, fallback ? committed : undefined)
        assert.equal(f.searchTerms.includes(committed + 'ni'), false)
        if (fallback) assert.deepEqual(f.recorded, [])
      } finally { f.dom.window.close() }
    })
  }
})

test('an expired installed command reloads its inputs without running the selected action', async () => {
  const f = await launcher()
  try {
    const bridge = f.dom.window.tockteamLauncher
    const original = bridge.commandInfo
    const start = f.searchTerms.length
    let attempts = 0
    bridge.commandInfo = async () => {
      if (++attempts === 1) throw new Error('Operation failed')
      const command = await original()
      return f.dom.window.JSON.parse(JSON.stringify({ ...command, launch: { ...command.launch, arguments: [] } }))
    }
    f.search.focus()
    const term = 'Check Test Finder Selection'
    f.editSearch(term)
    await drain()
    const panel = f.document.querySelector<HTMLElement>('[data-launcher-command-inputs]')!
    assert.doesNotMatch(panel.textContent!, /Command inputs could not be loaded/)
    assert.ok(panel.hidden)
    assert.deepEqual(f.searchTerms.slice(start), [term, term])
    assert.equal(f.search.value, term)
    assert.equal(f.document.activeElement, f.search)
    assert.equal(f.actions.length, 0)
    f.search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await drain()
    assert.equal(f.actions.length, 1)
    assert.equal(f.actions[0]?.actionId, `launcher-action:${start + 2}`)
    assert.equal(f.actions[0]?.input?.fallbackText, undefined)
  } finally { f.dom.window.close() }
})

test('an expired fallback reloads its form once and waits for a separate user submission', async () => {
  const f = await launcher(undefined, true)
  try {
    const owner = { role: 'launcher' as const, webContentsId: 5 }
    let now = 0, expired = 0
    const store = new LauncherActionStore({ now: () => now, execute: async () => assert.fail('Metadata never invokes a command') })
    const bridge = f.dom.window.tockteamLauncher
    const terms: string[] = []
    const main = '  Fallback Café 資料  '
    bridge.search = async (term: string) => {
      terms.push(term)
      const { items, resultSetId } = store.publish({ owner, items: ['peer', 'run'].map(command => ({
        id: 'user-raycast-fallback:' + info.installationId + ':' + command,
        name: command === 'peer' ? 'Packaged Fallback Peer' : 'Packaged Fallback View',
        description: 'Test', sourceExtension: 'User Extensions', commandInput: 'fallback' as const,
        defaultAction: { handlerKey: 'test', description: 'Use Search Text', acceptsCommandInput: true as const, argument: command },
      })) })
      return { before: [], after: items, sections: [{ id: 'fallbacks', items }], resultSetId,
        status: { indexedItemCount: 2, rescanStatus: 'idle' } }
    }
    bridge.commandInfo = async (actionId: string, resultSetId: string) => {
      try {
        const { argument } = store.inspect({ actionId, owner, resultSetId })
        const args = argument === 'peer' ? [] : [{ name: 'note', type: 'text', placeholder: 'Proof Note', required: true }]
        return f.dom.window.JSON.parse(JSON.stringify({ ...info, fallback: true, launch: { ...info.launch, command: argument, arguments: args } }))
      } catch (error) {
        assert.ok(error instanceof LauncherActionExpiredError)
        expired++
        throw new Error('Operation failed')
      }
    }
    f.search.focus()
    f.editSearch(main)
    await drain()
    now += 31_000
    f.search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }))
    await drain()
    assert.equal(expired, 1)
    assert.deepEqual(terms, [main, main])
    assert.equal(f.search.value, main)
    assert.equal(f.document.activeElement, f.search)
    assert.match(f.document.querySelector('[aria-selected="true"]')!.textContent!, /Packaged Fallback View/)
    assert.equal(f.actions.length, 0)
    f.search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }))
    const note = f.document.querySelector<HTMLInputElement>('[placeholder="Proof Note"]')
    assert.ok(note)
    assert.equal(f.document.activeElement, note)
    note.value = 'Separate Fixture Note'
    note.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await drain()
    assert.equal(f.actions.length, 1)
    assert.equal(f.actions[0]?.input?.fallbackText, main)
    assert.equal(f.actions[0]?.input?.arguments.note, 'Separate Fixture Note')
    assert.deepEqual(f.recorded, [])
  } finally { f.dom.window.close() }
})

for (const fallback of [false, true]) test(`persistent ${fallback ? 'fallback' : 'command'} errors stop after one refresh and keep the command inactive`, async () => {
  const f = await launcher(undefined, fallback)
  try {
    const start = f.searchTerms.length
    let calls = 0
    f.dom.window.tockteamLauncher.commandInfo = async () => {
      // Make a runaway retry fail quickly instead of starving the test runner.
      if (++calls > 3) return undefined
      throw new Error('private metadata error')
    }
    f.editSearch('Fallback query')
    await drain()
    assert.equal(calls, 2)
    assert.deepEqual(f.searchTerms.slice(start), ['Fallback query', 'Fallback query'])
    const panel = f.document.querySelector('[data-launcher-command-inputs]')!
    assert.match(panel.textContent!, /Command inputs could not be loaded/)
    assert.doesNotMatch(panel.textContent!, /private metadata error/)
    f.search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await drain()
    assert.equal(f.actions.length, 0)
    assert.deepEqual(f.recorded, [])
  } finally { f.dom.window.close() }
})

test('a retry cannot keep searching when the top result changes on every refresh', async () => {
  const f = await launcher()
  try {
    const bridge = f.dom.window.tockteamLauncher
    const search = bridge.search
    const start = f.searchTerms.length
    bridge.search = async (query: string) => {
      const reply = await search(query)
      const row = { ...reply.after[0]!, id: `command-${f.searchTerms.length}` }
      return { ...reply, after: [row], sections: [{ id: 'results', items: [row] }] }
    }
    const original = bridge.commandInfo
    let calls = 0
    bridge.commandInfo = async (actionId: string, resultSetId: string) => {
      if (++calls < 4) throw new Error('temporarily unavailable')
      return original(actionId, resultSetId)
    }
    f.editSearch('Find')
    await drain()
    assert.deepEqual(f.searchTerms.slice(start), ['Find', 'Find'])
    assert.equal(calls, 2)
    assert.ok(f.document.querySelector('[data-launcher-command-inputs] button'))
    assert.deepEqual(f.actions, [])
  } finally { f.dom.window.close() }
})

test('a new query gets its own retry even when the same result is still selected', async () => {
  const f = await launcher()
  try {
    const bridge = f.dom.window.tockteamLauncher
    const start = f.searchTerms.length
    bridge.commandInfo = async () => { throw new Error('temporarily unavailable') }
    f.editSearch('Find')
    await drain()
    f.editSearch('Finder')
    await drain()
    assert.deepEqual(f.searchTerms.slice(start), ['Find', 'Find', 'Finder', 'Finder'])
    assert.deepEqual(f.actions, [])
  } finally { f.dom.window.close() }
})

for (const fallback of [false, true]) test(`one ${fallback ? 'fallback' : 'command'} result offers a focusable retry that only reloads inputs`, async () => {
  const f = await launcher(undefined, fallback)
  try {
    const bridge = f.dom.window.tockteamLauncher
    const commandInfo = bridge.commandInfo
    const term = 'Café 資料'
    bridge.commandInfo = async () => { throw new Error('private lookup details') }
    f.editSearch(term)
    await drain()
    const panel = f.document.querySelector('[data-launcher-command-inputs]')!
    const button = panel.querySelector<HTMLButtonElement>('button')
    assert.ok(button && !button.hidden, 'Retry must be visible when there is only one row')
    assert.equal(button.textContent, 'Try Again')
    const tab = () => f.search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }))
    tab()
    assert.equal(f.document.activeElement, button)
    const start = f.searchTerms.length
    button.click()
    button.click()
    await drain()
    assert.deepEqual(f.searchTerms.slice(start), [term], 'Only one deliberate retry until the next result arrives')
    assert.equal(f.document.activeElement, f.search)
    assert.equal(f.search.value, term)
    assert.doesNotMatch(panel.textContent!, /private lookup details/)
    bridge.commandInfo = commandInfo
    tab()
    assert.equal(f.document.activeElement?.textContent, 'Try Again')
    ;(f.document.activeElement as HTMLButtonElement).click()
    await drain()
    assert.deepEqual(f.searchTerms.slice(start), [term, term])
    assert.equal(f.document.activeElement, f.search)
    assert.doesNotMatch(panel.textContent!, /could not be loaded|Try Again/)
    tab()
    assert.equal(f.document.activeElement, panel.querySelector('[name="query"]'))
    button.click()
    await drain()
    assert.equal(f.searchTerms.length, start + 2, 'The previous retry is no longer active')
    assert.deepEqual(f.actions, [])
    assert.deepEqual(f.recorded, [])
  } finally { f.dom.window.close() }
})

for (const fallback of [false, true]) test(`a failed ${fallback ? 'fallback' : 'command'} lookup cannot refresh over a newer query or uncommitted composition`, async () => {
  for (const composing of [false, true]) {
    const f = await launcher(undefined, fallback)
    try {
      const bridge = f.dom.window.tockteamLauncher
      const original = bridge.commandInfo
      const pending = Promise.withResolvers<never>()
      const start = f.searchTerms.length
      bridge.commandInfo = () => pending.promise
      f.editSearch('Old query')
      await drain()
      bridge.commandInfo = original
      if (composing) f.compose('compositionstart')
      f.editSearch('新的', composing)
      await drain()
      pending.reject(new Error('Expired'))
      await drain()
      assert.deepEqual(f.searchTerms.slice(start), composing ? ['Old query'] : ['Old query', '新的'])
      assert.equal(f.search.value, '新的')
      assert.equal(f.actions.length, 0)
      if (!composing) assert.ok(f.document.querySelector('[placeholder="Search Query"]'))
    } finally { f.dom.window.close() }
  }
})

test('a fallback sends the original search text transiently without adding it to enabled history', async () => {
  const f = await launcher(undefined, true)
  try {
    const original = '  Original 李 🙂  '
    f.search.value = original; f.search.dispatchEvent(new f.dom.window.Event('input', { bubbles: true })); await drain()
    f.document.querySelector<HTMLInputElement>('[name="query"]')!.value = 'Separate Argument'
    f.search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await drain()
    assert.equal(f.actions[0]?.input?.fallbackText, original)
    assert.equal(f.actions[0]?.input?.arguments.query, 'Separate Argument')
    assert.deepEqual(f.recorded, [], 'Fallback text is command input and must not be persisted as a search-history entry')
    f.search.value = original; f.search.dispatchEvent(new f.dom.window.Event('input', { bubbles: true })); await drain()
    assert.match(f.document.querySelector('#launcher-results')!.textContent!, /Use Search Text With/)
  } finally { f.dom.window.close() }
})

test('removing an unavailable fallback also keeps its query out of search history', async () => {
  const f = await launcher(undefined, true, true)
  try {
    f.search.value = 'Private Fallback Text'; f.search.dispatchEvent(new f.dom.window.Event('input', { bubbles: true })); await drain()
    assert.equal(f.commandInfoCalls, 0)
    const primary = f.document.querySelector<HTMLButtonElement>('#launcher-footer button[aria-label="Remove From Fallbacks"]')!
    assert.equal(primary.querySelector('span')!.textContent, 'Remove From Fallbacks')
    f.search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await drain()
    assert.equal(f.actions.length, 1); assert.equal(f.actions[0]!.input, undefined)
    assert.deepEqual(f.recorded, [])
  } finally { f.dom.window.close() }
})

test('an installed command reveals bounded fields and Enter focuses a missing required value', async () => {
  const f = await launcher()
  try {
    f.search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await drain()
    const panel = f.document.querySelector<HTMLElement>('[data-launcher-command-panel]')!
    assert.ok(panel, 'Selecting the installed command should reveal its input panel')
    assert.ok(panel.querySelector('[data-user-raycast-arguments]'))
    assert.equal(f.commandInfoCalls, 1)
    const query = panel.querySelector<HTMLInputElement>('[name="query"]')!
    const secret = panel.querySelector<HTMLInputElement>('[name="secret"]')!
    const category = panel.querySelector<HTMLSelectElement>('[name="category"]')!
    assert.ok(query, panel.innerHTML)
    assert.equal(query.getAttribute('aria-label'), 'Search Query'); assert.equal(secret.getAttribute('aria-label'), 'Secret'); assert.equal(category.getAttribute('aria-label'), 'Category')
    assert.equal(query.required, true); assert.equal(secret.type, 'password'); assert.equal(category.tagName, 'SELECT')
    query.focus()
    query.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await drain()
    assert.equal(f.actions.length, 0, 'Required input must be checked before action invocation')
    assert.equal((f.document.activeElement as HTMLElement).getAttribute('name'), 'query')

    query.value = 'Find This'; query.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    query.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }))
    assert.equal((f.document.activeElement as HTMLElement).getAttribute('name'), 'secret')
    secret.value = 'Private Value'; secret.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    category.value = 'two'; category.dispatchEvent(new f.dom.window.Event('change', { bubbles: true }))
    f.search.focus()
    f.search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Tab', shiftKey: true, bubbles: true, cancelable: true }))
    assert.equal(f.document.activeElement, category, 'Reverse Tab from search reaches the last command argument')
    f.search.dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
    f.search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, isComposing: true }))
    f.search.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { bubbles: true }))
    await drain()
    assert.equal(f.actions.length, 0, 'Field navigation and IME keys must not invoke the selected launcher result')
    query.focus()
    query.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await drain()
    assert.equal(JSON.stringify(f.actions[0]?.input), JSON.stringify({ arguments: { query: 'Find This', secret: 'Private Value', category: 'two' } }))
    assert.equal(f.recorded.some(value => value.includes('Private Value')), false)
  } finally { f.dom.window.close() }
})

test('Linear actions never suggest adding a read-only registration', async () => {
  const f = await launcher(async () => ({ ok: false, reason: 'linear-action-registration-required' }))
  try {
    f.dom.window.tockteamLauncher.commandInfo = async () => f.dom.window.JSON.parse(JSON.stringify({
      ...info, launch: { ...info.launch, arguments: [] },
    }))
    for (const [locale, expected] of [['en-US', /separate registration for Linear actions/], ['zh-CN', /单独配置 Linear 操作/]] as const) {
      f.dom.window.tockteamLauncher.recordSearch = async () => ({ ...settings, locale })
      f.editSearch('Create Issue')
      await drain()
      f.search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      await drain()
      assert.match(f.document.querySelector('#launcher-status')?.textContent ?? '', expected)
      assert.equal(f.document.activeElement, f.search)
    }
  } finally { f.dom.window.close() }
})

test('missing Linear registration explains setup in the current language and keeps search usable', async () => {
  const f = await launcher(async () => ({ ok: false, reason: 'linear-registration-required' }))
  try {
    f.dom.window.tockteamLauncher.commandInfo = async () => f.dom.window.JSON.parse(JSON.stringify({
      ...info, launch: { ...info.launch, arguments: [] },
    }))
    for (const [locale, expected] of [
      ['en-US', 'Linear sign-in isn’t set up for this installation. Add a read-only registration, then restart TockTeam Desktop.'],
      ['zh-CN', '此安装尚未配置 Linear 登录。请添加只读应用注册信息，然后重启 TockTeam Desktop。'],
    ] as const) {
      f.dom.window.tockteamLauncher.recordSearch = async () => ({ ...settings, locale })
      f.editSearch('Search Projects')
      await drain()
      f.search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
      await drain()
      assert.equal(f.document.querySelector('#launcher-status')?.textContent, expected)
      assert.equal(f.search.value, 'Search Projects')
      assert.equal(f.search.disabled, false)
      assert.equal(f.document.activeElement, f.search)
    }
    assert.equal(f.actions.length, 2)
    assert.notEqual(f.actions[0]?.actionId, f.actions[1]?.actionId)
  } finally { f.dom.window.close() }
})

test('failed invocation keeps draft values and password for a fresh retry, then success clears the password', async () => {
  let fail = true
  const f = await launcher(async () => { if (fail) throw new Error('Fixture failure'); return { ok: true } })
  try {
    f.search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await drain()
    const query = f.document.querySelector<HTMLInputElement>('[name="query"]')!
    const secret = f.document.querySelector<HTMLInputElement>('[name="secret"]')!
    const category = f.document.querySelector<HTMLSelectElement>('[name="category"]')!
    query.value = 'Preserve Me'; query.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    secret.value = 'Keep Secret'; secret.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    category.value = 'one'; category.dispatchEvent(new f.dom.window.Event('change', { bubbles: true }))
    query.focus(); query.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await drain()
    assert.equal(f.actions.length, 1)
    assert.equal(query.value, 'Preserve Me'); assert.equal(secret.value, 'Keep Secret'); assert.equal(category.value, 'one')
    assert.equal(f.document.querySelector('#launcher-status')?.textContent, 'Open Command could not be completed.')
    assert.equal(f.search.disabled, false)
    fail = false
    query.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await drain()
    assert.equal(f.actions.length, 2)
    assert.notEqual(f.actions[0]?.actionId, f.actions[1]?.actionId, 'Retry must use the freshly searched action lease')
    assert.equal(f.actions[1]?.input?.arguments.secret, 'Keep Secret')
    assert.equal(secret.value, '', 'A successful launch clears the password control')
  } finally { f.dom.window.close() }
})

test('returning from Linear restores only the sign-in that hid the launcher', async () => {
  for (const step of ['pending', 'ready', 'visible', 'retired', 'different-session']) {
    const f = await launcher()
    try {
      const owner = { extensionId: 'linear', sessionId: 'linear-view', revision: 0 }
      const launch = { ...info.launch, command: 'search-issues', title: 'Search Issues', arguments: [] }
      const show = () => f.document.dispatchEvent(new f.dom.window.Event('tockteam-launcher-focus-search'))
      const search = () => f.document.querySelector<HTMLInputElement>('input[aria-label="Search Extension"]')
      f.emit({ ...owner, type: 'launching', mode: 'view', launch })
      const url = createUserRaycastPkceRequest({
        endpoint: 'https://linear.app/oauth/authorize', clientId: 'a'.repeat(32),
        redirectURI: 'http://127.0.0.1:38437/linear/callback', scope: 'read', extraParameters: { actor: 'user' },
      }).toURL()
      f.emit({ ...owner, type: 'auth-url', url })
      assert.ok(f.document.querySelector('[aria-label="Linear Sign-In Link"]'))
      let hidden = step !== 'visible'
      Object.defineProperty(f.document, 'hidden', { get: () => hidden })
      if (step === 'pending') {
        hidden = false
        show()
        assert.ok(f.document.querySelector('[aria-label="Linear Sign-In Link"]'), 'Reopening before the callback must keep the listener alive')
        hidden = true
      }
      const root = { type: 'root', props: { searchable: true, searchText: '' }, children: [
        { type: 'raycast-list', props: { filtering: false }, children: [] },
      ] }
      f.emit({ ...owner, type: 'ready', root })
      f.emit({ ...owner, type: 'patch', revision: 1, root })
      assert.ok(search())
      if (step === 'retired') f.emit({ ...owner, type: 'retired', revision: 1 })
      if (step === 'different-session') f.emit({ ...owner, type: 'launching', sessionId: 'new-view', mode: 'view', launch })
      hidden = false
      show()
      if (step === 'pending' || step === 'ready') {
        assert.ok(search(), 'The first return should keep the same command')
        assert.equal(f.document.activeElement, search())
        show()
      }
      assert.equal(f.document.querySelector('[data-user-raycast]'), null, step)
    } finally { await drain(); f.dom.window.close() }
  }
})

test('view launch opens the existing extension view and repeated submits are single-flight', async () => {
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  const f = await launcher(async () => {
    f.emit({ type: 'launching', extensionId: 'fixture', sessionId: 'session-view', revision: 0, mode: 'view', launch: info.launch })
    await gate
    return { ok: true }
  })
  try {
    f.search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await drain()
    const query = f.document.querySelector<HTMLInputElement>('[name="query"]')!
    query.value = 'View'; query.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    query.focus()
    query.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await drain()
    assert.ok(f.document.querySelector('[data-user-raycast]'))
    assert.equal(f.document.querySelector('[data-user-raycast] [aria-label="Public Extension"]'), null, 'A search command opens its view without installation management controls')
    query.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await drain()
    assert.equal(f.actions.length, 1)
    const back = f.document.querySelector<HTMLButtonElement>('[data-user-raycast] button')!
    assert.equal(back.textContent, 'Back to Search')
    back.blur()
    assert.equal(f.document.activeElement, f.document.body)
    release(); await drain()
    assert.equal(f.document.activeElement, back, 'A view without focus still receives the fallback focus after launch')
  } finally { release(); await drain(); f.dom.window.close() }
})

test('an installed Form keeps its entry focus when the launch reply arrives', async () => {
  const launchReply = Promise.withResolvers<void>()
  const identity = { extensionId: 'fixture', sessionId: 'session-form', revision: 0 }
  const f = await launcher(async () => {
    f.emit({ type: 'launching', ...identity, mode: 'view', launch: info.launch })
    await launchReply.promise
    return { ok: true }
  })
  try {
    f.document.querySelector<HTMLInputElement>('[name="query"]')!.value = 'Form'
    f.search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await drain()
    assert.equal(f.actions.length, 1)
    f.emit({ type: 'ready', ...identity, root: {
      type: 'root', props: {}, children: [{ type: 'raycast-form', props: { formId: 'form' }, children: [
        { type: 'raycast-text-field', props: { id: 'draft', title: 'Draft', fieldKind: 'text', fieldEventId: 'field-draft', value: 'Original Draft' }, children: [] },
      ] }],
    } })
    await drain()
    const draft = f.document.querySelector<HTMLInputElement>('input[aria-label="Draft"]')!
    assert.ok(draft)
    assert.equal(f.document.activeElement, draft, 'The Form must choose its first field before the launch reply')
    draft.setSelectionRange(4, 4)

    launchReply.resolve(); await drain()
    const focused = f.document.activeElement!
    assert.equal(focused.getAttribute('aria-label') ?? focused.textContent, 'Draft', 'The successful reply must preserve entry focus')
    assert.equal(focused, draft)
    assert.equal(draft.selectionStart, 4)
  } finally { launchReply.resolve(); await drain(); f.dom.window.close() }
})

test('the launcher waits for compositionend before accepting Enter on a visible command', async () => {
  const f = await launcher()
  try {
    f.document.querySelector<HTMLInputElement>('[name="query"]')!.value = 'Draft'
    const enter = () => f.search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', {
      key: 'Enter', bubbles: true, cancelable: true,
    }))
    f.search.focus()
    f.compose('compositionstart')
    assert.equal(enter(), true)
    assert.equal(f.actions.length, 0)
    f.compose('compositionend')
    enter()
    assert.equal(f.actions.length, 1)
  } finally { await drain(); f.dom.window.close() }
})

test('Escape from a composing extension field cannot close the containing launcher view', async () => {
  const identity = { extensionId: 'fixture', sessionId: 'session-compose', revision: 0 }
  const f = await launcher(async () => {
    f.emit({ type: 'launching', ...identity, mode: 'view', launch: info.launch })
    return { ok: true }
  })
  try {
    f.document.querySelector<HTMLInputElement>('[name="query"]')!.value = 'Form'
    f.search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await drain()
    f.emit({ type: 'ready', ...identity, root: {
      type: 'root', props: {}, children: [{ type: 'raycast-form', props: { formId: 'form' }, children: [
        { type: 'raycast-text-field', props: { id: 'draft', title: 'Draft', fieldKind: 'text', fieldEventId: 'field-draft', value: '' }, children: [] },
      ] }],
    } })
    await drain()
    const field = f.document.querySelector<HTMLInputElement>('input[aria-label="Draft"]')!
    const escape = () => field.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', {
      key: 'Escape', bubbles: true, cancelable: true,
    }))
    field.focus()
    field.dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
    assert.equal(escape(), true, 'the native input method owns Escape')
    await drain()
    assert.equal(f.document.activeElement, field)
    field.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { bubbles: true }))
    escape()
    await drain()
    assert.equal(field.isConnected, false)
    assert.equal(f.document.activeElement, f.search)
  } finally { f.dom.window.close() }
})

test('holding Escape after closing the date calendar leaves the installed Form open', async () => {
  const identity = { extensionId: 'fixture', sessionId: 'session-numeric-date', revision: 0 }
  const f = await launcher(async () => {
    f.emit({ type: 'launching', ...identity, mode: 'view', launch: info.launch })
    return { ok: true }
  })
  try {
    f.document.querySelector<HTMLInputElement>('[name="query"]')!.value = 'Dates'
    f.search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await drain()
    assert.equal(f.actions.length, 1)
    f.emit({ type: 'ready', ...identity, root: {
      type: 'root', props: {}, children: [{ type: 'raycast-form', props: { formId: 'date-proof' }, children: [
        { type: 'raycast-text-field', props: { id: 'when', title: 'When', fieldKind: 'date', dateType: 'date_time',
          fieldEventId: 'date-field', value: '2026-10-22T12:34:56.789Z' }, children: [] },
      ] }],
    } })
    await drain()
    const expression = f.document.querySelector<HTMLInputElement>('input[aria-label="When Date Expression"]')!
    const numeric = f.document.querySelector<HTMLInputElement>('input[aria-label="When"]')!
    const toggle = f.document.querySelector<HTMLButtonElement>('[aria-label="Show Calendar for When"]')!
    const escape = (target: HTMLElement, repeat = false) => target.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', {
      key: 'Escape', bubbles: true, cancelable: true, repeat,
    }))
    toggle.click()
    numeric.focus()
    assert.equal(f.document.activeElement, numeric)
    escape(numeric)
    assert.equal(toggle.getAttribute('aria-expanded'), 'false')
    assert.equal(f.document.activeElement, expression)

    escape(expression, true)
    await drain()
    assert.equal(expression.isConnected, true, 'auto-repeat should keep the Form open')
    assert.equal(f.document.activeElement, expression)

    escape(expression)
    await drain()
    assert.equal(expression.isConnected, false)
    assert.equal(f.document.activeElement, f.search)
  } finally { f.dom.window.close() }
})

test('no-view launch keeps the launcher root visible and blocks a second invocation while pending', async () => {
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  const f = await launcher(async () => {
    f.emit({ type: 'launching', extensionId: 'fixture', sessionId: 'session-no-view', revision: 0, mode: 'no-view', launch: info.launch })
    await gate
    return { ok: true }
  })
  try {
    f.search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
    await drain()
    const query = f.document.querySelector<HTMLInputElement>('[name="query"]')!
    query.value = 'Background'; query.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    query.focus(); query.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await drain()
    assert.equal(f.actions.length, 1)
    assert.equal(f.document.querySelector('[data-user-raycast]'), null)
    assert.equal(f.document.querySelector<HTMLElement>('#launcher-search-form')!.hidden, false)
    query.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await drain()
    assert.equal(f.actions.length, 1)
  } finally { release(); await drain(); f.dom.window.close() }
})

test('a no-view search command presents its toast and acknowledges it while root search stays visible', async () => {
  const gate = Promise.withResolvers<void>()
  const f = await launcher(async () => {
    f.emit({ type: 'launching', extensionId: 'fixture', sessionId: 'feedback', revision: 0, mode: 'no-view', launch: info.launch })
    f.emit({ type: 'ready', extensionId: 'fixture', sessionId: 'feedback', revision: 0, root: { type: 'root', props: {}, children: [] } })
    await gate.promise
    return { ok: true }
  })
  try {
    f.document.querySelector<HTMLInputElement>('[name="query"]')!.value = 'Run'
    f.search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await drain()
    f.emit({ type: 'toast', extensionId: 'fixture', sessionId: 'feedback', revision: 0, feedbackKind: 'toast', toastId: 'toast-1', toastRevision: 1, toastOperation: 'show', title: 'Saved From Search', message: 'Complete', style: 'success' })
    await drain()
    assert.match(f.document.body.textContent!, /Saved From Search/)
    assert.ok(f.events.some(event => event.kind === 'toastApplied' && event.toastId === 'toast-1' && event.disposition === 'applied'))
    assert.equal(f.document.querySelector<HTMLElement>('#launcher-search-form')!.hidden, false)
    assert.equal(f.document.querySelector('[data-user-raycast]'), null)
  } finally { gate.resolve(); await drain(); f.dom.window.close() }
})

test('terminal no-view outcomes stay on Search, then Local Extensions clears passive feedback without losing the draft', async () => {
  const stalePanels: string[] = []
  for (const outcome of [
    { succeeded: true, message: '' },
    { succeeded: false, message: 'Run Failed' },
  ] as const) {
    const invocation = Promise.withResolvers<unknown>()
    const f = await launcher(() => invocation.promise)
    try {
      await invokeForegroundNoView(f, outcome.succeeded ? 'terminal-success' : 'terminal-failure', outcome)
      invocation.resolve({ ok: true }); await drain()
      const feedback = f.document.querySelector<HTMLElement>('[data-user-raycast-feedback]')
      assert.ok(feedback, 'A terminal foreground result is visible on Search before opening Settings')
      assert.match(feedback.textContent!, outcome.succeeded ? /Command Complete/ : /Run Failed/)
      assert.equal(f.search.value, 'Run')

      openLocalExtensions(f)
      assert.ok(f.document.querySelector('[data-user-raycast]'), 'The real Local Extensions click opens its settings panel')
      assert.ok(f.document.querySelector('[data-user-raycast] button'), 'The real Settings panel retains its Back control')
      if (f.document.querySelector('[data-user-raycast-feedback]')) stalePanels.push('feedback remained while Settings was open')
      f.document.querySelector<HTMLButtonElement>('[data-user-raycast] button')!.click()
      await drain()
      assert.equal(f.document.querySelector('[data-user-raycast]'), null, 'Back returns from the actual settings panel')
      if (f.document.querySelector('[data-user-raycast-feedback]')) stalePanels.push('feedback remained after Back')
      assert.equal(f.search.value, 'Run', 'Navigation preserves the search draft')
      assert.equal(f.document.activeElement, f.search, 'Back restores search focus')
    } finally { invocation.resolve({ ok: true }); await drain(); f.dom.window.close() }
  }
  assert.deepEqual(stalePanels, [], 'Passive run feedback is removed on Settings navigation and does not return on Back')
})

test('a live no-view run finishing after Local Extensions opens does not restore its passive panel', async () => {
  const invocation = Promise.withResolvers<unknown>()
  const f = await launcher(() => invocation.promise)
  let staleAfterOutcome = false
  try {
    await startForegroundNoView(f)
    f.emit({ type: 'launching', extensionId: 'fixture', sessionId: 'settings-open-run', revision: 0, mode: 'no-view', launch: info.launch })
    f.emit({ type: 'ready', extensionId: 'fixture', sessionId: 'settings-open-run', revision: 0, root: { type: 'root', props: {}, children: [] } })
    invocation.resolve({ ok: true })
    await drain()
    openLocalExtensions(f)
    assert.ok(f.document.querySelector('[data-user-raycast]'), 'Settings is open while the run remains live')
    f.emit({ type: 'outcome', extensionId: 'fixture', sessionId: 'settings-open-run', revision: 0, eventId: 'run', succeeded: true, message: '' })
    invocation.resolve({ ok: true })
    await drain()
    assert.ok(f.document.querySelector('[data-user-raycast]'), 'The live outcome does not close Settings')
    assert.ok(f.document.querySelector('[data-user-raycast] button'), 'Settings remains navigable after the run outcome')
    staleAfterOutcome = f.document.querySelector('[data-user-raycast-feedback]') !== null
  } finally { invocation.resolve({ ok: true }); await drain(); f.dom.window.close() }
  assert.equal(staleAfterOutcome, false, 'A late run outcome cannot remount the passive feedback panel')
})

test('a no-view startup error stays owned and ignores a foreign same-session error', async () => {
  const invocation = Promise.withResolvers<unknown>()
  const f = await launcher(() => invocation.promise)
  try {
    await startForegroundNoView(f)
    const identity = { extensionId: 'fixture', sessionId: 'startup-error', revision: 0 }
    f.emit({ type: 'launching', ...identity, mode: 'no-view', launch: info.launch })
    f.emit({ type: 'error', ...identity, extensionId: 'other-extension', message: 'Foreign Error' })
    await drain()
    const feedback = f.document.querySelector<HTMLElement>('[data-user-raycast-feedback]')
    assert.ok(feedback, 'A foreign same-session error does not retire the owned startup feedback')
    assert.doesNotMatch(feedback.textContent!, /Foreign Error/)
    f.emit({ type: 'error', ...identity, message: 'Startup Failed' })
    await drain()
    assert.match(feedback.textContent!, /Startup Failed/, 'An owned startup error at revision zero updates its feedback')
  } finally { invocation.resolve({ ok: true }); await drain(); f.dom.window.close() }
})

test('owned live Toast actions survive Settings navigation and only matching retirement clears feedback', async () => {
  const invocation = Promise.withResolvers<unknown>()
  const f = await launcher(() => invocation.promise)
  let staleAfterRetirement = false
  try {
    await startForegroundNoView(f)
    const identity = { extensionId: 'fixture', sessionId: 'toast-owner', revision: 0 }
    f.emit({ type: 'launching', ...identity, mode: 'no-view', launch: info.launch })
    f.emit({ type: 'ready', ...identity, root: { type: 'root', props: {}, children: [] } })
    f.emit({ type: 'outcome', ...identity, eventId: 'run', succeeded: true, message: '', feedbackPending: true })
    f.emit({ type: 'toast', ...identity, feedbackKind: 'toast', toastId: 'toast-1', toastRevision: 1, toastOperation: 'show', title: 'Saved From Search', message: 'Complete', style: 'success', primaryAction: { title: 'Open Result', eventId: 'toast-action-1' } })
    await drain()
    invocation.resolve({ ok: true }); await drain()
    assert.ok(f.events.some(event => event.kind === 'toastApplied' && event.toastId === 'toast-1' && event.disposition === 'applied'))

    openLocalExtensions(f)
    assert.ok(f.document.querySelector('[data-user-raycast]'), 'Settings opens through the mounted launcher')
    const liveToast = f.document.querySelector<HTMLElement>('[data-toast-id="toast-1"]')
    assert.ok(liveToast, 'The owned actionable Toast remains available during navigation')
    const actionButton = liveToast.querySelector<HTMLButtonElement>('[data-toast-action]')!
    actionButton.click()
    await drain()
    assert.deepEqual(f.events.find(event => event.kind === 'toastAction'), {
      sessionId: 'toast-owner', revision: 0, eventId: 'toast-action-1', kind: 'toastAction', toastId: 'toast-1', toastRevision: 1,
    }, 'The Toast invokes the exact accepted host event with its owner identity')
    assert.equal(actionButton.disabled, true, 'The Toast action stays disabled until its callback settles')

    f.emit({ type: 'retired', extensionId: 'other-extension', sessionId: 'toast-owner', revision: 0 })
    await drain()
    assert.ok(f.document.querySelector('[data-user-raycast-feedback]'), 'A foreign retirement cannot clear the owned passive feedback panel')
    assert.ok(f.document.querySelector('[data-toast-id="toast-1"]'), 'A foreign retirement leaves the owned Toast mounted')
    f.emit({ type: 'retired', extensionId: 'fixture', sessionId: 'stale-session', revision: 0 })
    await drain()
    assert.ok(f.document.querySelector('[data-toast-id="toast-1"]'), 'A stale retirement leaves the owned Toast mounted')
    f.emit({ type: 'outcome', ...identity, eventId: 'toast-action-1', succeeded: true, message: '' })
    await drain()
    assert.equal(actionButton.disabled, false, 'The exact callback outcome settles the accepted Toast action')
    f.emit({ type: 'retired', ...identity })
    await drain()
    staleAfterRetirement = f.document.querySelector('[data-user-raycast-feedback]') !== null
  } finally { invocation.resolve({ ok: true }); await drain(); f.dom.window.close() }
  assert.equal(staleAfterRetirement, false, 'Exact owner retirement clears passive feedback')
})
