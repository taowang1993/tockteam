import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test, type TestContext } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { isUserRaycastStatus, type UserRaycastMutation, type UserRaycastStatus } from '../src/user-raycast-contract.ts'
import { createUserRaycastMediaQueries } from './fixtures/user-raycast-media-queries.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise<void>(resolve => setImmediate(resolve))
const digest = 'a'.repeat(64)
async function fixture(t: TestContext, overrides: Partial<UserRaycastStatus> = {}, presentation?: 'command' | 'feedback') {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let state: UserRaycastStatus = { digest, installed: true, enabled: true, hasPrevious: false, selectedId: 'legacy',
    installations: [{ id: 'legacy', digest, installed: true, enabled: true, hasPrevious: false, extension: { extensionId: 'refresh-ui', title: 'Refresh UI', command: 'primary', digest } }],
    launch: { digest, command: 'primary', title: 'Primary Command', arguments: [{ name: 'query', type: 'text', placeholder: 'Keep This Draft', required: false }] },
    backgroundRefresh: [
      { command: 'daily', title: 'Daily Summary 李', interval: 60_000, configured: false, enabled: false, requiresManualRun: false },
      { command: 'required', title: 'Needs Input', interval: 90_000, configured: false, enabled: false, requiresManualRun: true },
    ], ...overrides }
  if (state.backgroundRefreshError) { const { backgroundRefresh: _ignored, ...withoutRows } = state; state = withoutRows }
  state = { ...state, installations: state.installations!.map(entry => entry.id === state.selectedId ? { ...entry, enabled: state.enabled } : entry) }
  assert.equal(isUserRaycastStatus(state), true, 'The renderer fixture uses a valid public Host projection')
  let mutation = async () => {}, read = async () => {}, failReply = false, failRead = false, emit = (_message: UserRaycastMessage) => {}
  const mutations: unknown[] = [], opens: unknown[] = []
  const bridge = { userRaycastState: async () => { const result = state; await read(); if (failRead) throw Error('Details are temporarily unavailable.'); return result },
    userRaycastMutate: async (action: UserRaycastMutation, selection: unknown, command: string) => {
      mutations.push({ action, selection, command }); await mutation()
      state = { ...state, ...(state.backgroundRefresh ? { backgroundRefresh: state.backgroundRefresh.map(row => row.command === command ? { ...row, configured: true, enabled: action === 'enable-background-refresh' } : row) } : {}) }
      if (failReply) throw Error('The extension change could not be completed. Refresh the list and try again.')
      return state
    }, userRaycastOpen: async (value: unknown) => { opens.push(value) }, userRaycastClose: async () => {},
    onUserRaycastView: (listener: typeof emit) => { emit = listener; return () => { emit = () => {} } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}, presentation ? { presentation } : {}); document.body.append(view.element)
  const media = createUserRaycastMediaQueries(document); t.after(() => { view.dispose(); dom.window.close() }); await flush()
  const select = (command = 'daily') => document.querySelector<HTMLSelectElement>(`[data-user-raycast-refresh-command="${command}"]`)
  const change = (control: HTMLSelectElement, value: string) => { control.value = value; control.dispatchEvent(new dom.window.Event('change', { bubbles: true })) }
  return { dom, document, media, view, select, change, mutations, opens, mutate: (next: typeof mutation) => { mutation = next }, failedReply: () => { failReply = true },
    replace: (next: Partial<UserRaycastStatus>) => { state = { ...state, ...next }; assert.equal(isUserRaycastStatus(state), true, 'Updated state is an admitted public Host projection') }, failedRead: (failed = true) => { failRead = failed }, read: (next: typeof read) => { read = next }, emit: (message: UserRaycastMessage) => emit(message) }
}

test('Settings distinguishes the first-run default from a saved off choice, including required-input commands', async t => {
  const f = await fixture(t), daily = f.select(), required = f.select('required')
  assert.ok(daily, 'Background refresh has no visible per-command control'); assert.ok(required)
  assert.equal(daily.value, 'default'); assert.equal(daily.selectedOptions[0]!.textContent, 'Off Until the First Run')
  assert.equal(required.querySelector<HTMLOptionElement>('option[value="on"]')!.disabled, true)
  assert.equal(required.disabled, false, 'Off remains available before inputs exist')
  assert.match(f.view.element.textContent!, /Run this command once/)
  const draft = f.document.querySelector<HTMLInputElement>('input[aria-label="Keep This Draft"]')!; draft.value = 'Keep My Draft'
  f.change(required, 'off'); await flush()
  assert.deepEqual(f.mutations, [{ action: 'disable-background-refresh', selection: { id: 'legacy', digest }, command: 'required' }])
  assert.equal(f.select('required'), required); assert.equal(required.value, 'off'); assert.equal(draft.value, 'Keep My Draft'); assert.deepEqual(f.opens, [])
})

test('refresh choices are single-flight and retain the current control and keyboard focus', async t => {
  const f = await fixture(t), select = f.select(); assert.ok(select)
  const gate = Promise.withResolvers<void>(); f.mutate(() => gate.promise)
  select.focus(); f.change(select, 'on')
  assert.equal(f.select(), select); assert.equal(select.disabled, true); assert.equal(select.value, 'on')
  f.change(select, 'off'); assert.equal(f.mutations.length, 1)
  gate.resolve(); await flush()
  assert.equal(f.select(), select); assert.equal(select.disabled, false); assert.equal(select.value, 'on'); assert.equal(f.document.activeElement, select)
  f.change(select, 'off'); await flush()
  assert.equal(f.mutations.length, 2); assert.equal(select.value, 'off'); assert.deepEqual(f.opens, [])
})

test('a failed choice reconciles a published result and leaves a readable error without losing its draft', async t => {
  const f = await fixture(t), select = f.select(); assert.ok(select)
  const draft = f.document.querySelector<HTMLInputElement>('input[aria-label="Keep This Draft"]')!; draft.value = 'Retain Text'
  f.failedReply(); f.change(select, 'on'); await flush()
  assert.equal(f.select()!.value, 'on', 'A lost reply cannot paint an already published choice as off')
  assert.equal(draft.value, 'Retain Text')
  assert.ok([...f.document.querySelectorAll('[role="alert"]')].some(element => /could not be completed/.test(element.textContent!)))
})

test('refresh settings render bounded text, interval/history and errors, while disabled installs can still choose off', async t => {
  const f = await fixture(t, { enabled: false, backgroundRefresh: [{ command: 'daily', title: '<img src=x onerror=alert(1)>', interval: 90_000, configured: true, enabled: true, requiresManualRun: false, lastRun: 0, lastError: 'The background refresh failed. Try again later.' }] })
  const select = f.select(); assert.ok(select)
  assert.equal(select.value, 'on'); assert.equal(select.querySelector<HTMLOptionElement>('option[value="on"]')!.disabled, true)
  assert.equal(select.disabled, false); assert.equal(f.media.querySelector('img'), null)
  assert.match(f.view.element.textContent!, /90 Seconds/); assert.match(f.view.element.textContent!, /Last Refresh/)
  assert.equal(f.view.element.querySelector('time')!.getAttribute('datetime'), '1970-01-01T00:00:00.000Z')
  assert.match(f.view.element.textContent!, /background refresh failed/)
  f.change(select, 'off'); await flush(); assert.equal(f.mutations.length, 1)
})

test('optional metadata errors expose no controls and disposed or detached choices cannot mutate', async t => {
  const failed = await fixture(t, { backgroundRefreshError: 'Background refresh details could not be read. Review this installation.' })
  assert.equal(failed.select(), null); assert.match(failed.view.element.textContent!, /Background refresh details could not be read/)
  const f = await fixture(t), select = f.select(); assert.ok(select)
  select.remove(); f.change(select, 'on'); assert.deepEqual(f.mutations, [])
  f.view.element.append(select); f.view.dispose(); f.change(select, 'on'); assert.deepEqual(f.mutations, [])
})

test('Reload Details reads current history without starting a command or losing its draft and focus', async t => {
  const f = await fixture(t), select = f.select(); assert.ok(select)
  const draft = f.document.querySelector<HTMLInputElement>('input[aria-label="Keep This Draft"]')!; draft.value = 'Keep While Reloading'
  const reload = f.view.element.querySelector<HTMLButtonElement>('[aria-label="Background Refresh"] button')
  assert.ok(reload, 'Settings needs a way to read history that changed while it stayed open')
  f.replace({ backgroundRefresh: [{ command: 'daily', title: 'Daily Summary 李', interval: 60_000, configured: true, enabled: true, requiresManualRun: false, lastRun: 0, lastError: 'The background refresh failed. Try again later.' }] })
  reload.focus(); reload.click(); await flush()
  assert.equal(f.select(), select); assert.equal(select.value, 'on'); assert.equal(draft.value, 'Keep While Reloading')
  assert.equal(f.document.activeElement, reload)
  assert.equal(f.view.element.querySelector('time')!.getAttribute('datetime'), '1970-01-01T00:00:00.000Z')
  assert.match(f.view.element.textContent!, /background refresh failed/); assert.deepEqual(f.opens, []); assert.deepEqual(f.mutations, [])
  f.failedRead(); reload.click(); await flush()
  assert.equal(f.select(), null, 'Unreadable state cannot offer a stale mutation choice'); assert.equal(draft.value, 'Keep While Reloading')
  assert.ok([...f.document.querySelectorAll('[role="alert"]')].some(element => /temporarily unavailable/.test(element.textContent!)))
  f.change(select, 'off'); assert.deepEqual(f.mutations, [], 'A retired choice cannot bypass the uncertain state')
  f.failedRead(false); reload.click(); await flush(); assert.equal(f.select()!.value, 'on')
})

test('a rejected write with failed reconciliation withholds further changes until details can be read', async t => {
  const f = await fixture(t), select = f.select(); assert.ok(select)
  const draft = f.document.querySelector<HTMLInputElement>('input[aria-label="Keep This Draft"]')!; draft.value = 'Keep After Failure'
  select.focus()
  f.mutate(async () => { throw Error('Could not save this choice.') }); f.failedRead()
  f.change(select, 'on'); await flush()
  assert.equal(f.select(), null, 'The current choice is uncertain until a successful status read')
  assert.equal(f.document.activeElement?.textContent, 'Reload Details', 'The recovery control receives focus')
  assert.equal(draft.value, 'Keep After Failure'); assert.match(f.view.element.textContent!, /Could not save this choice/)
  f.view.element.append(select); f.change(select, 'off'); assert.equal(f.mutations.length, 1, 'Reinserted stale controls remain retired')
  f.failedRead(false); f.mutate(async () => {})
  const reload = f.view.element.querySelector<HTMLButtonElement>('[aria-label="Background Refresh"] button')!
  reload.click(); await flush()
  const current = f.select()!; assert.notEqual(current, select); assert.equal(current.value, 'default')
  f.change(current, 'off'); await flush(); assert.equal(current.value, 'off'); assert.equal(f.mutations.length, 2)
})

for (const operation of ['choice', 'reload'] as const) test(`a late Settings ${operation} reply cannot retire a newer command`, async t => {
  const f = await fixture(t), gate = Promise.withResolvers<void>()
  if (operation === 'choice') { f.mutate(() => gate.promise); f.change(f.select()!, 'on') }
  else { f.read(() => gate.promise); f.view.element.querySelector<HTMLButtonElement>('[aria-label="Background Refresh"] button')!.click() }
  const identity = { extensionId: 'refresh-ui', sessionId: 'new-session', revision: 0 }
  f.emit({ ...identity, type: 'launching', mode: 'view', launch: { digest, command: 'new-command', title: 'Newer Command', arguments: [] } })
  f.emit({ ...identity, type: 'ready', root: { type: 'root', props: {}, children: [{ type: 'raycast-list', props: {}, children: [{ type: 'raycast-list-item', props: { id: 'new-row', title: 'Newer Results' }, children: [] }] }] } })
  assert.equal(f.view.element.querySelector('h2')!.textContent, 'Newer Command'); assert.match(f.view.element.textContent!, /Newer Results/)
  gate.resolve(); await flush()
  assert.equal(f.view.element.querySelector('h2')!.textContent, 'Newer Command'); assert.match(f.view.element.textContent!, /Newer Results/)
})

test('closing Settings while a reload is pending ignores its late result', async t => {
  const f = await fixture(t), gate = Promise.withResolvers<void>(); f.read(() => gate.promise)
  const reload = f.view.element.querySelector<HTMLButtonElement>('[aria-label="Background Refresh"] button')!
  reload.click(); f.view.dispose(); const text = f.view.element.textContent
  gate.resolve(); await flush()
  assert.equal(f.view.element.textContent, text); assert.deepEqual(f.opens, []); assert.deepEqual(f.mutations, [])
})

for (const operation of ['choice', 'reload'] as const) test(`Settings ${operation} clears review consent when the next source changes`, async t => {
  const candidate = { extensionId: 'review-fixture', title: 'Reviewed Built Source', command: 'primary', digest: 'b'.repeat(64) }
  const sourceCandidate = { ...candidate, license: 'MIT' as const, revision: 'c'.repeat(40), tree: 'd'.repeat(40), files: 1, bytes: 100, mode: 'view' as const, source: `https://github.com/raycast/extensions/tree/${'c'.repeat(40)}/extensions/review-fixture` }
  const f = await fixture(t, { candidate, sourceCandidate })
  for (const selector of ['[data-user-raycast-built-review]', '[data-user-raycast-source-review]']) {
    const checkbox = f.document.querySelector<HTMLInputElement>(selector)!
    checkbox.checked = true; checkbox.dispatchEvent(new f.dom.window.Event('change', { bubbles: true }))
  }
  f.replace({ candidate: { ...candidate, digest: 'e'.repeat(64) }, sourceCandidate: { ...sourceCandidate, digest: 'f'.repeat(64) } })
  if (operation === 'choice') f.change(f.select()!, 'off')
  else f.view.element.querySelector<HTMLButtonElement>('[aria-label="Background Refresh"] button')!.click()
  await flush()
  for (const selector of ['[data-user-raycast-built-review]', '[data-user-raycast-source-review]']) assert.equal(f.document.querySelector<HTMLInputElement>(selector)!.checked, false, 'A different source requires a fresh review')
  for (const selector of ['[data-user-raycast-action="approve"]', '[data-user-raycast-action="source-build"]']) assert.equal(f.document.querySelector<HTMLButtonElement>(selector)!.disabled, true)
})

test('Reload Details clears removal confirmation when the selected installation changes', async t => {
  const f = await fixture(t), remove = () => f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="remove"]')!
  remove().click(); await flush(); assert.equal(remove().textContent, 'Confirm Remove')
  const nextDigest = 'c'.repeat(64), nextId = 'b'.repeat(64)
  f.replace({ selectedId: nextId, digest: nextDigest, launch: { digest: nextDigest, command: 'other', title: 'Other Command', arguments: [] },
    installations: [{ id: nextId, digest: nextDigest, installed: true, enabled: true, hasPrevious: false, extension: { digest: nextDigest, extensionId: 'other-fixture', command: 'other', title: 'Other Extension' } }] })
  const reload = f.view.element.querySelector<HTMLButtonElement>('[aria-label="Background Refresh"] button')!
  reload.click(); await flush()
  assert.equal(remove().textContent, 'Remove Extension'); assert.deepEqual(f.mutations, [])
})

for (const presentation of ['command', 'feedback'] as const) test(`${presentation} surfaces do not mount management refresh controls`, async t => {
  const f = await fixture(t, {}, presentation)
  assert.equal(f.select(), null)
})
