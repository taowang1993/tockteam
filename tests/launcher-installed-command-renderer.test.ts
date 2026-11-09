import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { buildSync } from 'esbuild'
import { parseLauncherSurfaceSettings } from '../src/launcher-contract.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastEvent, UserRaycastRootCommandInfo, UserRaycastRootInput } from '../src/user-raycast-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const renderer = buildSync({ entryPoints: [new URL('../src/launcher.ts', import.meta.url).pathname], bundle: true, format: 'iife', platform: 'browser', write: false }).outputFiles[0]!.text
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
  let searches = 0
  const actions: Array<{ actionId: string; input?: UserRaycastRootInput }> = [], recorded: string[] = [], events: UserRaycastEvent[] = [], viewListeners = new Set<(message: UserRaycastMessage) => void>()
  let commandInfoCalls = 0
  dom.window.tockteamLauncher = {
    onTheme() {}, onLocale() {}, onTrustedRaycastView() {}, onUserRaycastPreferencesView() { return () => {} },
    onUserRaycastView(listener: (message: UserRaycastMessage) => void) { viewListeners.add(listener); return () => viewListeners.delete(listener) },
    getTheme: async () => ({ mode: 'dark', skinId: null, revision: 0 }), getSurfaceSettings: async () => ({ ...settings, historyEnabled: fallback }),
    recordSearch: async (query: string) => { recorded.push(query); return settings },
    search: async (query: string) => {
      searches++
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
  return { dom, document, search, actions, recorded, events, emit, get searches() { return searches }, get commandInfoCalls() { return commandInfoCalls } }
}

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
