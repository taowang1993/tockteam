import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))
const digest = 'a'.repeat(64)
const launch = { digest, command: 'show', title: 'Search Fixture', arguments: [
  { name: 'query', type: 'text', placeholder: 'Search Query', required: true },
  { name: 'secret', type: 'password', placeholder: 'Password', required: false },
  { name: 'category', type: 'dropdown', placeholder: 'Category', required: false, data: [{ title: 'Code', value: 'code' }, { title: 'Programming', value: 'code' }] },
] }

test('a selected command collects declared inputs, blocks missing values and submits exact digest-owned arguments', async t => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  const requests: unknown[] = []
  const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest, hasPrevious: false, launch }), userRaycastOpen: async (request: unknown) => { requests.push(request) }, onUserRaycastView: () => () => {} } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element)
  t.after(() => { view.dispose(); dom.window.close() }); await flush()
  const query = document.querySelector<HTMLInputElement>('input[aria-label="Search Query"]')
  assert.ok(query, 'Declared command arguments need a visible labeled input before launch')
  const password = document.querySelector<HTMLInputElement>('input[aria-label="Password"]')!, category = document.querySelector<HTMLSelectElement>('select[aria-label="Category"]')!
  assert.equal(password.type, 'password'); assert.equal(password.autocomplete, 'off'); assert.equal(category.value, '')
  const open = () => document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!
  open().click(); await flush()
  assert.deepEqual(requests, []); assert.equal(query.getAttribute('aria-invalid'), 'true'); assert.equal(document.activeElement, query)
  query.value = '  Étude 李 🙂  '; query.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  category.value = 'code'; category.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  query.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await flush()
  assert.deepEqual(requests, [{ digest, arguments: { query: '  Étude 李 🙂  ', secret: '', category: 'code' } }])
  assert.equal(document.querySelector('input[aria-label="Search Query"]'), query, 'Busy and acknowledgement must not replace draft controls')
})

test('failed launches retain drafts; acceptance, disablement and disposal clear passwords without saving them', async t => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let state = { installed: true, enabled: true, digest, hasPrevious: false, launch }, reject = true, calls = 0
  const bridge = { userRaycastState: async () => state, userRaycastOpen: async () => { calls++; if (reject) throw Error("Error invoking remote method 'user-raycast:open': Error: Fixture Launch Refused") }, userRaycastClose: async () => {}, userRaycastMutate: async () => { state = { ...state, enabled: !state.enabled }; return state }, onUserRaycastView: () => () => {} } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element); t.after(() => { view.dispose(); dom.window.close() }); await flush()
  const query = document.querySelector<HTMLInputElement>('input[aria-label="Search Query"]')!, password = document.querySelector<HTMLInputElement>('input[aria-label="Password"]')!
  query.value = 'Keep My Draft'; password.value = 'Private Fixture'; query.focus()
  const open = () => document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!
  open().click(); await flush(); assert.match(view.element.textContent!, /Could not open this command\. Your inputs are still here\./); assert.doesNotMatch(view.element.textContent!, /user-raycast:open|Fixture Launch Refused/); assert.equal(password.value, 'Private Fixture'); assert.equal(query.value, 'Keep My Draft')
  reject = false; open().click(); await flush(); assert.equal(password.value, ''); assert.equal(query.value, 'Keep My Draft'); assert.equal(calls, 2)
  password.value = 'Discard on Disable'; document.querySelector<HTMLButtonElement>('[data-user-raycast-action="disable"]')!.click(); await flush()
  assert.equal(password.value, '', 'Disabled commands do not retain password drafts'); assert.equal(query.value, 'Keep My Draft')
  document.querySelector<HTMLButtonElement>('[data-user-raycast-action="enable"]')!.click(); await flush(); password.value = 'Discard on Close'
  view.dispose(); assert.equal(password.value, ''); assert.equal(query.value, ''); assert.equal(document.querySelectorAll('[data-user-raycast-arguments] input').length, 0)
})

test('busy launches cannot duplicate submission and a stale digest replaces rather than borrows old drafts', async t => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let state = { installed: true, enabled: true, digest, hasPrevious: false, launch }, release: (() => void) | undefined, calls = 0
  const bridge = { userRaycastState: async () => state, userRaycastOpen: async () => { calls++; await new Promise<void>(resolve => { release = resolve }); throw Error('The installed command changed. Review its inputs again.') }, onUserRaycastView: () => () => {} } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element); t.after(() => { view.dispose(); dom.window.close() }); await flush()
  const query = document.querySelector<HTMLInputElement>('input[aria-label="Search Query"]')!; query.value = 'Old Command Only'
  document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  const busy = document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!; assert.equal(busy.disabled, true); busy.click()
  query.dispatchEvent(new dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); await flush(); assert.equal(calls, 1)
  const newer = 'b'.repeat(64); state = { ...state, digest: newer, launch: { ...launch, digest: newer } }; release!(); await flush()
  assert.equal(query.value, ''); assert.equal(query.isConnected, false); assert.equal(document.querySelector<HTMLInputElement>('input[aria-label="Search Query"]')!.value, '')
  assert.match(view.element.textContent!, /installed command changed/)
})

test('argument caret, native editing and composition keys stay with their controls', async t => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let submits = 0
  const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest, hasPrevious: false, launch }), userRaycastOpen: async () => { submits++ }, onUserRaycastView: () => () => {} } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element); t.after(() => { view.dispose(); dom.window.close() }); await flush()
  const query = document.querySelector<HTMLInputElement>('input[aria-label="Search Query"]')!, password = document.querySelector<HTMLInputElement>('input[aria-label="Password"]')!
  const press = (key: string, flags = {}) => { const event = new dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...flags }); document.activeElement!.dispatchEvent(event); return event.defaultPrevented }
  query.value = 'Editable'; query.focus(); query.setSelectionRange(2, 2); assert.equal(press('ArrowRight'), false); assert.equal(document.activeElement, query)
  query.setSelectionRange(query.value.length, query.value.length); assert.equal(press('ArrowRight'), true); assert.equal(document.activeElement, password)
  password.setSelectionRange(0, 0); assert.equal(press('ArrowLeft'), true); assert.equal(document.activeElement, query)
  for (const [key, flags] of [['Enter', { isComposing: true }], ['ArrowRight', { isComposing: true }], ['Tab', {}], ['c', { metaKey: true }], ['v', { metaKey: true }], ['+', { metaKey: true }]] as const) assert.equal(press(key, flags), false)
  await flush(); assert.equal(submits, 0)
})

test('active command filter shortcuts never capture keys from pre-launch argument drafts', async t => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let listener: (message: UserRaycastMessage) => void = () => {}
  const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest, hasPrevious: false, launch }), userRaycastEvent: async () => {}, onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => {} } } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element); t.after(() => { view.dispose(); dom.window.close() }); await flush()
  listener({ type: 'ready', extensionId: 'argument-fixture', sessionId: 'running', revision: 0, root: { type: 'root', props: { searchable: true }, children: [{ type: 'raycast-list', props: {}, children: [
    { type: 'raycast-dropdown', props: { fieldKind: 'dropdown', fieldEventId: 'filter-1', focusRequest: 0, value: 'notes', tooltip: 'Active Category', seedSelection: false, filtering: true }, children: [{ type: 'raycast-dropdown-item', props: { value: 'notes', title: 'Notes' }, children: [] }] },
    { type: 'raycast-list-item', props: { id: 'kept', title: 'Running Command' }, children: [] },
  ] }] } }); await flush()
  const input = document.querySelector<HTMLInputElement>('input[aria-label="Search Query"]')!, trigger = document.querySelector<HTMLButtonElement>('button[aria-label="Active Category"]')!
  assert.ok(trigger)
  input.value = 'Keep Native Editing'; input.focus()
  for (const modifier of [{ ctrlKey: true }, { metaKey: true }]) {
    const event = new dom.window.KeyboardEvent('keydown', { key: 'p', bubbles: true, cancelable: true, ...modifier }); input.dispatchEvent(event)
    assert.equal(event.defaultPrevented, false, 'An active command cannot borrow a pre-launch argument key')
    assert.equal(document.activeElement, input); assert.equal(trigger.getAttribute('aria-expanded'), 'false')
  }
  const search = document.querySelector<HTMLInputElement>('input[aria-label="Search Extension"]')!; search.focus()
  const command = new dom.window.KeyboardEvent('keydown', { key: 'p', ctrlKey: true, bubbles: true, cancelable: true }); search.dispatchEvent(command)
  assert.equal(command.defaultPrevented, true); assert.equal(trigger.getAttribute('aria-expanded'), 'true', 'The active command still owns its own filter shortcut')
})

test('unsupported metadata is visibly unavailable and cannot fall back to a misleading argument-free launch', async t => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let calls = 0
  const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest, hasPrevious: false, launchError: 'This command declares unsupported argument metadata.' }), userRaycastOpen: async () => { calls++ }, onUserRaycastView: () => () => {} } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element); t.after(() => { view.dispose(); dom.window.close() }); await flush()
  assert.match(document.querySelector('[data-user-raycast-arguments]')!.textContent!, /unsupported argument metadata/)
  const button = document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!; assert.equal(button.disabled, true); button.click(); await flush(); assert.equal(calls, 0)
})

test('oversized and malformed argument values fail locally without echoing or submitting the drafts', async t => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let calls = 0
  const wide = { ...launch, arguments: ['first', 'second', 'third'].map(name => ({ name, type: 'text', placeholder: name, required: false })) }
  const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest, hasPrevious: false, launch: wide }), userRaycastOpen: async () => { calls++ }, onUserRaycastView: () => () => {} } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element); t.after(() => { view.dispose(); dom.window.close() }); await flush()
  const inputs = [...document.querySelectorAll<HTMLInputElement>('[data-user-raycast-arguments] input')], open = () => document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!
  for (const invalid of ['\ud800', '🙂'.repeat(4097)]) { inputs[0]!.value = invalid; open().click(); await flush(); assert.equal(inputs[0]!.getAttribute('aria-invalid'), 'true'); assert.match(view.element.textContent!, /Use valid text/); assert.equal(calls, 0) }
  for (const input of inputs) input.value = '\0'.repeat(16384)
  open().click(); await flush(); assert.match(view.element.textContent!, /combined command inputs are too long/); assert.equal(calls, 0)
})

test('retired installed-command controls cannot reopen a command after management repaint', async t => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let opens = 0
  const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest, hasPrevious: false }), userRaycastOpen: async () => { opens++ }, userRaycastChoose: async () => undefined, onUserRaycastView: () => () => {} } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element); t.after(() => { view.dispose(); dom.window.close() }); await flush()
  const old = document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!
  document.querySelector<HTMLButtonElement>('[data-user-raycast-action="choose"]')!.click(); await flush()
  assert.equal(old.isConnected, false); old.click(); await flush()
  assert.equal(opens, 0, 'A detached management control must not borrow the current installation')
})

test('a refused replacement launch leaves the existing command view intact', async t => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let listener: (message: UserRaycastMessage) => void = () => {}, opens = 0
  const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest, hasPrevious: false }), userRaycastOpen: async () => {
    if (++opens > 1) throw Error('Fixture launch refused')
    listener({ type: 'ready', extensionId: 'argument-fixture', sessionId: 'original', revision: 0, root: { type: 'root', props: {}, children: [{ type: 'raycast-list', props: {}, children: [{ type: 'raycast-list-item', props: { id: 'kept', title: 'Kept View' }, children: [] }] }] } })
  }, onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => {} } } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element); t.after(() => { view.dispose(); dom.window.close() }); await flush()
  const open = () => document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!
  open().click(); await flush(); assert.match(view.element.textContent!, /Kept View/)
  open().click(); await flush(); assert.match(view.element.textContent!, /Could not open this command/)
  assert.match(view.element.textContent!, /Kept View/, 'A rejected launch must not erase the active screen')
})
