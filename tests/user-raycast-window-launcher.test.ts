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
async function waitFor(promise: Promise<void>): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined
  try { await Promise.race([promise, new Promise<never>((_resolve, reject) => { timer = setTimeout(() => reject(Error('Timed out waiting for launcher search')), 1_000) })]) }
  finally { if (timer) clearTimeout(timer) }
}
async function launcher(initialRoot: unknown = { type: 'root', props: {}, children: [] }, onUserRaycastEvent?: (event: UserRaycastEvent) => void | Promise<void>) {
  const dom = new JSDOM(readFileSync(new URL('../src/launcher.html', import.meta.url), 'utf8'), { pretendToBeVisual: true, runScripts: 'outside-only' })
  const document = dom.window.document as Document
  Object.defineProperty(dom.window.navigator, 'platform', { value: 'MacIntel' })
  const settings = parseLauncherSurfaceSettings({ fuzziness: 0.5, history: [], historyEnabled: false, historyLimit: 10, maxSearchResultItems: 50, searchEngineId: 'fuzzysort' })
  const listeners = new Set<(message: UserRaycastMessage) => void>(), events: UserRaycastEvent[] = [], searches: string[] = []
  let closes = 0, held: { started: () => void; gate: Promise<void>; reject?: boolean } | undefined
  const launch = { digest: 'a'.repeat(64), command: 'show', title: 'Window Fixture', arguments: [] }
  dom.window.tockteamLauncher = {
    onTheme() {}, onLocale() {}, onTrustedRaycastView() {},
    getTheme: async () => ({ mode: 'dark', skinId: null, revision: 0 }), getSurfaceSettings: async () => settings,
    search: async (query: string) => {
      searches.push(query)
      if (query === '' && held) { const active = held; active.started(); await active.gate; if (active.reject) throw Error('Fixture search failed') }
      return { before: [], after: [], sections: [], resultSetId: `results-${searches.length}`, status: { indexedItemCount: 0, rescanStatus: 'idle' } }
    },
    userRaycastState: async () => ({ digest: launch.digest, launch, enabled: true, installed: true, hasPrevious: false }),
    onUserRaycastView: (listener: (message: UserRaycastMessage) => void) => { listeners.add(listener); return () => listeners.delete(listener) },
    onUserRaycastPreferencesView: () => () => {},
    userRaycastEvent: async (event: UserRaycastEvent) => { events.push(JSON.parse(JSON.stringify(event))); await onUserRaycastEvent?.(event) }, userRaycastClose: async () => { closes++ },
  }
  dom.window.eval(renderer); await drain()
  document.querySelector<HTMLButtonElement>('#launcher-local-extensions')!.click(); await drain()
  const emit = (message: UserRaycastMessage) => { const inert = dom.window.JSON.parse(JSON.stringify(message)); for (const listener of [...listeners]) listener(inert) }
  const launchSession = (sessionId: string, root: unknown = initialRoot) => {
    emit({ type: 'launching', extensionId: 'fixture', sessionId, revision: 0, mode: 'view', launch })
    emit({ type: 'ready', extensionId: 'fixture', sessionId, revision: 0, root })
  }
  launchSession('window-session-a'); await drain()
  const search = document.querySelector<HTMLInputElement>('#launcher-search')!, results = document.querySelector<HTMLElement>('#launcher-results')!
  search.value = 'Keep This Query'; results.scrollTop = 93
  const view = document.querySelector<HTMLElement>('[data-user-raycast]')!
  const draft = document.createElement('input'); draft.value = 'Draft 李'; view.append(draft)
  const close = (popToRootType: 'default' | 'immediate' | 'suspended', clearRootSearch = false, patch: Partial<UserRaycastMessage> = {}) => emit({
    type: 'window-close', extensionId: 'fixture', sessionId: 'window-session-a', revision: 0, windowRequestId: 'window-1', windowOptions: { clearRootSearch, popToRootType }, ...patch,
  })
  return { dom, document, emit, launchSession, close, search, results, view, draft, events, searches, closes: () => closes,
    holdEmptySearch: (started: () => void, gate: Promise<void>, reject = false) => { held = { started, gate, reject } },
    releaseEmptySearch: () => { held = undefined } }
}

for (const behavior of ['default', 'immediate'] as const) test(`${behavior} window close detaches the screen while its command remains alive`, async () => {
  const f = await launcher()
  try {
    f.close(behavior); await drain()
    assert.equal(f.view.isConnected, false); assert.equal(f.closes(), 0)
    assert.equal(f.search.value, 'Keep This Query'); assert.equal(f.results.scrollTop, 93)
    assert.deepEqual(f.events, [{ sessionId: 'window-session-a', revision: 0, eventId: 'window-close', kind: 'windowApplied', windowRequestId: 'window-1', disposition: 'applied' }])
  } finally { f.dom.window.close() }
})

test('suspended preserves the mounted command and its draft when the launcher reopens', async () => {
  const f = await launcher()
  try {
    f.draft.focus()
    f.draft.setSelectionRange(2, 7)
    f.close('suspended', true); await drain()
    assert.equal(f.search.value, ''); assert.equal(f.results.scrollTop, 0)
    assert.equal(f.view.isConnected, true); assert.equal(f.draft.value, 'Draft 李'); assert.equal(f.closes(), 0)
    f.document.dispatchEvent(new f.dom.window.Event('tockteam-launcher-focus-search')); await drain()
    assert.equal(f.view.isConnected, true); assert.equal(f.draft.value, 'Draft 李')
    assert.equal(f.document.activeElement, f.draft)
    assert.deepEqual([f.draft.selectionStart, f.draft.selectionEnd], [2, 7])
    f.draft.blur()
    f.document.dispatchEvent(new f.dom.window.Event('tockteam-launcher-focus-search')); await drain()
    assert.equal(f.view.contains(f.document.activeElement), true)
    assert.equal(f.document.activeElement?.textContent, 'Back to Search')
    assert.equal(f.events.at(-1)?.kind, 'windowApplied')
  } finally { f.dom.window.close() }
})

test('clearRootSearch clears query and scroll and waits until search rendering completes before applied receipt', async () => {
  const f = await launcher(), started = Promise.withResolvers<void>(), gate = Promise.withResolvers<void>()
  f.holdEmptySearch(() => started.resolve(), gate.promise)
  try {
    f.close('immediate', true)
    await waitFor(started.promise)
    assert.equal(f.search.value, ''); assert.equal(f.results.scrollTop, 0)
    assert.equal(f.events.some(event => event.kind === 'windowApplied'), false)
    gate.resolve(); await drain()
    assert.equal(f.events.at(-1)?.kind, 'windowApplied')
    assert.equal(f.searches.at(-1), '')
  } finally { gate.resolve(); f.releaseEmptySearch(); f.dom.window.close() }
})

test('foreign and future window-close requests are discarded without changing the current command', async () => {
  const f = await launcher()
  try {
    for (const patch of [{ sessionId: 'foreign' }, { extensionId: 'foreign' }, { revision: 1 }]) f.close('immediate', true, patch)
    await drain()
    assert.equal(f.search.value, 'Keep This Query'); assert.equal(f.results.scrollTop, 93)
    assert.equal(f.view.isConnected, true); assert.equal(f.closes(), 0)
    assert.deepEqual(f.events.map(event => event.kind === 'windowApplied' && event.disposition), ['discarded', 'discarded', 'discarded'])
  } finally { f.dom.window.close() }
})

test('a source replacement during clear search discards the old receipt and failed search is never applied', async () => {
  const f = await launcher(), started = Promise.withResolvers<void>(), gate = Promise.withResolvers<void>()
  f.holdEmptySearch(() => started.resolve(), gate.promise)
  try {
    f.close('immediate', true); await waitFor(started.promise)
    f.launchSession('window-session-b'); await drain()
    gate.resolve(); await drain()
    assert.equal(f.events.some(event => event.kind === 'windowApplied' && event.sessionId === 'window-session-a' && event.disposition === 'applied'), false)
    assert.equal(f.view.isConnected, true); assert.equal(f.closes(), 0)
  } finally { gate.resolve(); f.releaseEmptySearch(); f.dom.window.close() }

  const g = await launcher(), failed = Promise.withResolvers<void>(), rejected = Promise.withResolvers<void>()
  g.holdEmptySearch(() => failed.resolve(), rejected.promise, true)
  try {
    g.close('immediate', true); await waitFor(failed.promise); rejected.resolve(); await drain()
    assert.equal(g.events.some(event => event.kind === 'windowApplied' && event.disposition === 'applied'), false)
  } finally { rejected.resolve(); g.releaseEmptySearch(); g.dom.window.close() }
})


test('suspended Form window return restores the same edited field through the launcher focus event', async () => {
  const root = { type: 'root', props: { searchable: false }, children: [{ type: 'raycast-form', props: { formId: 'window-form' }, children: [
    { type: 'raycast-text-field', props: { id: 'window-password', title: 'Password', fieldKind: 'password', value: 'Original secret', fieldEventId: 'window-password-field', focusRequest: 0 }, children: [] },
  ] }] }
  let f!: Awaited<ReturnType<typeof launcher>>
  f = await launcher(root, event => {
    if (event.kind !== 'fieldChanged' || event.eventId !== 'window-password-field') return
    const acknowledged = JSON.parse(JSON.stringify(root)) as { children: Array<{ children: Array<{ props: Record<string, unknown> }> }> }
    acknowledged.children[0]!.children[0]!.props.value = event.value
    f.emit({ type: 'patch', extensionId: 'fixture', sessionId: event.sessionId, revision: event.revision + 1, root: acknowledged })
  })
  try {
    const password = f.document.querySelector<HTMLInputElement>('input[aria-label="Password"]')
    assert.ok(password)
    password.value = 'Edited secret'
    password.setSelectionRange(2, 6)
    password.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    await drain()
    assert.equal(f.events.find(event => event.kind === 'fieldChanged' && event.eventId === 'window-password-field')?.value, 'Edited secret', 'The edit travels through the owned field event')
    assert.equal(password.value, 'Edited secret', 'The matching patch acknowledges the controlled draft')
    assert.equal(f.document.activeElement, password)

    f.close('suspended', true, { revision: 1 })
    await drain()
    assert.equal(f.view.isConnected, true, 'Suspension retains the mounted command view')
    const outside = f.document.createElement('button')
    outside.textContent = 'Launcher-owned focus target'
    const launcherRoot = f.document.querySelector<HTMLElement>('#launcher-root')
    assert.ok(launcherRoot)
    launcherRoot.append(outside)
    outside.focus()
    assert.equal(f.document.activeElement, outside)

    f.document.dispatchEvent(new f.dom.window.Event('tockteam-launcher-focus-search'))
    await drain()

    assert.equal(f.document.querySelector('input[aria-label="Password"]'), password, 'The same Form field remains in the retained session')
    assert.equal(f.document.activeElement, password, 'The actual launcher focus event restores the Form field')
    assert.equal(password.value, 'Edited secret')
    assert.deepEqual([password.selectionStart, password.selectionEnd], [2, 6], 'The edited selection survives window suspension and return')
    assert.equal(f.closes(), 0, 'Returning focus does not close the retained command')
    assert.equal(f.events.some(event => event.kind === 'windowApplied' && event.sessionId === 'window-session-a' && event.revision === 1), true, 'The same command session applied the suspended window request')
  } finally { f.dom.window.close() }
})
