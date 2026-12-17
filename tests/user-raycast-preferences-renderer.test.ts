import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test, type TestContext } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { createUserRaycastMediaQueries } from './fixtures/user-raycast-media-queries.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))
const digest = 'a'.repeat(64)
const otherDigest = 'b'.repeat(64)
const extension = { extensionId: 'prefs-fixture', command: 'run', title: 'Fixture', digest }
const otherExtension = { extensionId: 'other-fixture', command: 'run', title: 'Other Fixture', digest: otherDigest }
const selection = { id: 'legacy', digest, command: 'run' }
const definitions = [{ name: 'display-name', kind: 'textfield', required: false, options: [], title: 'Display Name', defaultValue: '' }]

function preferenceView(overrides: Record<string, unknown> = {}) {
  return { ...selection, revision: digest, definitions, values: {}, passwords: [], missingRequired: [], invalidSaved: [], ...overrides }
}

async function fixture(t: TestContext, options: { enabled?: boolean; launchArguments?: unknown[]; get?: () => unknown; update?: (request: any) => unknown; pick?: (request: any) => unknown } = {}) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  const state = {
    selectedId: 'legacy', digest, installed: true, enabled: options.enabled ?? false, hasPrevious: false,
    installations: [
      { id: 'legacy', digest, extension, installed: true, enabled: options.enabled ?? false, hasPrevious: false },
      { id: otherDigest, digest: otherDigest, extension: otherExtension, installed: true, enabled: false, hasPrevious: false },
    ],
    launch: { digest, command: 'run', title: 'Run', arguments: options.launchArguments ?? [] },
  }
  const gets: unknown[] = [], updates: unknown[] = [], selects: unknown[] = [], mutations: unknown[] = [], opens: unknown[] = [], picks: unknown[] = []
  let emit: (message: UserRaycastMessage) => void = () => {}
  const bridge = {
    userRaycastState: async () => state,
    userRaycastPreferencesGet: async (request: unknown) => { gets.push(request); return options.get ? await options.get() : preferenceView() },
    userRaycastPreferencesUpdate: async (request: unknown) => { updates.push(request); return options.update ? await options.update(request) : preferenceView({ revision: 'b'.repeat(64) }) },
    userRaycastPreferencesPick: async (request: any) => { picks.push(request); return options.pick ? await options.pick(request) : { ...request, path: null } },
    userRaycastSelect: async (request: any) => { selects.push(request); return { ...state, selectedId: otherDigest, digest: otherDigest, enabled: false, launch: { digest: otherDigest, command: 'run', title: 'Other Run', arguments: [] } } },
    userRaycastMutate: async (...args: unknown[]) => { mutations.push(args); return state },
    userRaycastOpen: async (request: unknown) => { opens.push(request) }, userRaycastClose: async () => {}, userRaycastEvent: async () => {},
    onUserRaycastView: (callback: typeof emit) => { emit = callback; return () => { emit = () => {} } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element); const media = createUserRaycastMediaQueries(document)
  t.after(() => { view.dispose(); dom.window.close() }); await flush()
  const action = (name: string) => document.querySelector<HTMLButtonElement>(`[data-user-raycast-action="${name}"]`)
  const preferences = () => document.querySelector<HTMLElement>('[data-user-raycast-preferences]')
  const fields = () => Array.from(document.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-preference-name]'))
  const field = (name: string) => fields().find(candidate => candidate.dataset.preferenceName === name)
  const edit = async () => { const button = action('preferences'); assert.ok(button); button.click(); await flush() }
  return { dom, document, media, view, state, gets, updates, selects, mutations, opens, picks, action, preferences, fields, field, edit, emit: (message: UserRaycastMessage) => emit(message) }
}

test('a preference chooser returns a draft that is saved only by Save Preferences', async t => {
  const defs = ['file', 'directory', 'appPicker'].map(kind => ({ name: kind, kind, required: false, options: [], title: kind }))
  const paths = { file: '/fixture/Note.md', directory: '/fixture/Folder', appPicker: '/Applications/Fixture.app' }
  const f = await fixture(t, { get: () => preferenceView({ definitions: defs }), pick: request => ({ ...request, path: paths[request.name as keyof typeof paths] }) })
  await f.edit()
  for (const name of Object.keys(paths)) {
    const choose = f.document.querySelector<HTMLButtonElement>(`[data-user-raycast-preference-pick="${name}"]`)
    assert.ok(choose, 'File, folder and application fields need an explicit chooser')
    choose.focus(); choose.click(); await flush()
    assert.equal(f.field(name)?.value, paths[name as keyof typeof paths]); assert.equal(f.document.activeElement, choose)
  }
  assert.deepEqual(f.picks, Object.keys(paths).map(name => ({ ...selection, revision: digest, name })))
  assert.deepEqual(f.updates, []); assert.deepEqual(f.opens, []); assert.deepEqual(f.mutations, [])
  f.document.querySelector<HTMLButtonElement>('[data-user-raycast-preference-action="save"]')!.click(); await flush()
  assert.deepEqual(f.updates, [{ ...selection, revision: digest, patch: paths }])
})

test('a pending preference dialog blocks editing and management, and cancel preserves every draft', async t => {
  const gate = Promise.withResolvers<unknown>(), defs = ['file', 'password'].map(kind => ({ name: kind, kind, required: false, options: [] }))
  const f = await fixture(t, { get: () => preferenceView({ definitions: defs }), pick: () => gate.promise })
  await f.edit()
  const file = f.field('file')!, secret = f.field('password')!
  file.value = '/fixture/Keep.md'; file.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  secret.value = 'private-draft'; secret.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  const choose = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-preference-pick="file"]')!
  try {
    choose.focus(); choose.click(); await flush()
    assert.equal(f.preferences()!.getAttribute('aria-busy'), 'true')
    for (const control of f.preferences()!.querySelectorAll<HTMLInputElement | HTMLButtonElement>('input,button')) assert.equal(control.disabled, true)
    assert.equal(f.action('enable')!.disabled, true)
    assert.equal(f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="select-installation"]')!.disabled, true)
    file.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    assert.equal(f.preferences()!.hidden, false)
    choose.click(); assert.equal(f.picks.length, 1)
    gate.resolve({ ...selection, revision: digest, name: 'file', path: null }); await flush()
    assert.equal(file.value, '/fixture/Keep.md'); assert.equal(secret.value, 'private-draft'); assert.equal(f.document.activeElement, choose)
    assert.match(f.preferences()!.textContent!, /Selection cancelled\. Your changes are still here\./)
    f.document.querySelector<HTMLButtonElement>('[data-user-raycast-preference-action="save"]')!.click(); await flush()
    assert.deepEqual(f.updates, [{ ...selection, revision: digest, patch: { file: '/fixture/Keep.md', password: 'private-draft' } }])
  } finally { gate.resolve({ ...selection, revision: digest, name: 'file', path: null }) }
})

test('a failed or retargeted preference choice keeps the current fields, drafts and focus', async t => {
  for (const failure of [Error('private native failure'), { name: 'other' }, { revision: otherDigest }]) {
    const defs = [{ name: 'file', kind: 'file', required: false, options: [] }]
    const f = await fixture(t, { get: () => preferenceView({ definitions: defs }), pick: request => {
      if (failure instanceof Error) throw failure
      return { ...request, path: '/fixture/Unexpected.md', ...failure }
    } })
    await f.edit()
    const file = f.field('file')!, choose = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-preference-pick="file"]')!
    file.value = '/fixture/Keep.md'; file.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    choose.focus(); choose.click(); await flush()
    assert.equal(f.field('file'), file); assert.equal(file.value, '/fixture/Keep.md'); assert.equal(f.document.activeElement, choose)
    assert.match(f.preferences()!.querySelector('[role="alert"]')!.textContent!, /Your changes are still here/)
    assert.deepEqual(f.updates, [])
  }
})

test('disposing preferences clears passwords and discards a late chooser result', async t => {
  const gate = Promise.withResolvers<unknown>(), defs = ['file', 'password'].map(kind => ({ name: kind, kind, required: false, options: [] }))
  const f = await fixture(t, { get: () => preferenceView({ definitions: defs }), pick: () => gate.promise })
  await f.edit()
  const secret = f.field('password')!; secret.value = 'private-draft'
  f.document.querySelector<HTMLButtonElement>('[data-user-raycast-preference-pick="file"]')!.click(); await flush()
  f.view.dispose(); assert.equal(secret.value, '')
  gate.resolve({ ...selection, revision: digest, name: 'file', path: '/fixture/Late.md' }); await flush()
  assert.equal(f.preferences()!.hidden, true); assert.equal(f.fields().length, 0); assert.deepEqual(f.updates, [])
})

test('an installed disabled extension exposes Edit Preferences without enabling, running or switching it', async t => {
  const f = await fixture(t)
  const button = Array.from(f.document.querySelectorAll<HTMLButtonElement>('button')).find(candidate => candidate.textContent?.trim() === 'Edit Preferences')
  assert.ok(button, 'Installed extensions need an explicit Edit Preferences button')
  assert.equal(button.disabled, false, 'Preferences remain editable while the extension is disabled')
  button.click(); await flush()
  assert.deepEqual(f.gets, [selection]); assert.deepEqual(f.selects, []); assert.deepEqual(f.mutations, []); assert.deepEqual(f.opens, [])
  assert.equal(f.preferences()?.hidden, false)
})

test('the editor renders all preference kinds as text and never reveals saved password contents', async t => {
  const hostile = '<img src=x onerror=alert(1)> 李'
  const defs = [
    { name: 'text', kind: 'textfield', required: true, options: [], title: hostile, label: 'Text Label', description: hostile, placeholder: hostile, defaultValue: 'safe' },
    { name: 'secret', kind: 'password', required: false, options: [], title: 'Secret', label: hostile, description: hostile, placeholder: hostile },
    { name: 'flag', kind: 'checkbox', required: false, options: [], title: 'Flag', label: hostile, description: hostile, defaultValue: true },
    { name: 'choice', kind: 'dropdown', required: false, options: [{ title: hostile, value: 'one' }], title: 'Choice', description: hostile, defaultValue: 'one' },
    ...(['file', 'directory', 'appPicker'] as const).map(kind => ({ name: kind, kind, required: false, options: [], title: hostile, description: hostile, placeholder: hostile, defaultValue: '/tmp/example' })),
  ]
  const f = await fixture(t, { get: () => preferenceView({ definitions: defs, values: { text: 'visible', flag: true, choice: 'one', file: '/tmp/example', directory: '/tmp/example', appPicker: '/Applications/Fixture.app' }, passwords: ['secret'] }) })
  await f.edit()
  assert.equal(f.fields().length, 7)
  assert.equal(f.field('text')?.getAttribute('aria-label'), hostile)
  assert.equal(f.field('secret')?.getAttribute('placeholder'), 'Saved Password')
  assert.equal((f.field('secret') as HTMLInputElement).value, '')
  assert.deepEqual(Array.from(f.media.querySelectorAll('img')), [])
  assert.match(f.preferences()!.textContent!, /Enter the full path or choose it\./)
  assert.doesNotMatch(f.preferences()!.textContent!, /actual-secret-value/)
})

test('saving sends only changed values with their exact types and keeps an untouched saved password', async t => {
  const defs = [
    { name: 'enabled', kind: 'checkbox', required: false, options: [], title: 'Enabled', defaultValue: true },
    { name: 'count', kind: 'textfield', required: false, options: [], title: 'Count' },
    { name: 'mode', kind: 'dropdown', required: false, options: [{ title: 'First', value: 'first' }], title: 'Mode' },
    { name: 'token', kind: 'password', required: false, options: [], title: 'Token' },
    { name: 'stored', kind: 'password', required: false, options: [], title: 'Stored' },
  ]
  const f = await fixture(t, { get: () => preferenceView({ revision: 'c'.repeat(64), definitions: defs, values: { enabled: true, count: 4, mode: 'first' }, passwords: ['token', 'stored'] }) })
  await f.edit()
  const enabled = f.field('enabled') as HTMLInputElement, count = f.field('count') as HTMLInputElement, mode = f.field('mode') as HTMLSelectElement, token = f.field('token') as HTMLInputElement
  enabled.checked = false; enabled.dispatchEvent(new f.dom.window.Event('change', { bubbles: true }))
  count.value = '0'; count.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  mode.value = ''; mode.dispatchEvent(new f.dom.window.Event('change', { bubbles: true }))
  token.value = 'replacement'; token.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  f.document.querySelector<HTMLButtonElement>('[data-user-raycast-preference-action="save"]')!.click(); await flush()
  assert.deepEqual(f.updates, [{ ...selection, revision: 'c'.repeat(64), patch: { enabled: false, count: '0', mode: '', token: 'replacement' } }])
  assert.equal(enabled.checked, false)
  assert.equal(token.value, '')
})

test('Reset to Default submits a null patch for that preference', async t => {
  const f = await fixture(t, { get: () => preferenceView({ values: { 'display-name': 'Saved' } }) })
  await f.edit()
  const field = f.field('display-name')!, row = field.parentElement!.parentElement!
  row.querySelector<HTMLButtonElement>('button')!.click()
  f.document.querySelector<HTMLButtonElement>('[data-user-raycast-preference-action="save"]')!.click(); await flush()
  assert.deepEqual(f.updates[0], { ...selection, revision: digest, patch: { 'display-name': null } })
})

test('a pending save blocks editor and management controls, then clears drafts after success', async t => {
  const defs = [{ name: 'secret', kind: 'password', required: false, options: [], title: 'Secret' }]
  const gate = Promise.withResolvers<unknown>()
  const f = await fixture(t, { get: () => preferenceView({ definitions: defs }), update: () => gate.promise })
  await f.edit()
  const secret = f.field('secret') as HTMLInputElement; secret.value = 'new-secret'; secret.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  const save = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-preference-action="save"]')!
  save.click()
  assert.equal(save.disabled, true); assert.equal(secret.disabled, true); assert.equal(f.action('enable')!.disabled, true)
  gate.resolve(preferenceView({ revision: 'b'.repeat(64), definitions: defs, passwords: ['secret'] })); await flush()
  assert.equal(secret.value, '', 'The old password node is cleared before it is retired')
  assert.equal(secret.isConnected, false)
  assert.match(f.preferences()!.textContent!, /Saved\. Open the command again/)
})

test('saving preferences retires the active view and clears its live password input', async t => {
  const defs = [{ name: 'display-name', kind: 'textfield', required: false, options: [], title: 'Display Name' }]
  const f = await fixture(t, { enabled: true, launchArguments: [{ name: 'runtime-secret', type: 'password', placeholder: 'Runtime Secret', required: false }], get: () => preferenceView({ definitions: defs }) })
  const launch = f.action('open'); assert.ok(launch); launch.click(); await flush()
  const runtimeSecret = f.document.querySelector<HTMLInputElement>('input[aria-label="Runtime Secret"]')
  assert.ok(runtimeSecret, 'The enabled command exposes its declared runtime input')
  runtimeSecret.value = 'runtime-private-draft'
  f.emit({ type: 'ready', extensionId: extension.extensionId, sessionId: 'active-session', revision: 0, root: { type: 'root', props: {}, children: [{ type: 'raycast-list', props: {}, children: [{ type: 'raycast-list-item', props: { title: 'Live Command Result' }, children: [] }] }] } })
  assert.match(f.view.element.textContent!, /Live Command Result/)
  await f.edit()
  const preferenceField = f.field('display-name')!; preferenceField.value = 'Changed'; preferenceField.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  f.document.querySelector<HTMLButtonElement>('[data-user-raycast-preference-action="save"]')!.click(); await flush()
  assert.equal(runtimeSecret.value, '')
  assert.doesNotMatch(f.view.element.textContent!, /Live Command Result/)
})

test('a failed save keeps the exact editor fields, values and focus for retry', async t => {
  const gate = Promise.withResolvers<unknown>()
  const f = await fixture(t, { update: () => gate.promise })
  await f.edit()
  const field = f.field('display-name')!; field.value = 'Keep This Draft'; field.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  const save = f.document.querySelector<HTMLButtonElement>('[data-user-raycast-preference-action="save"]')!
  save.focus(); save.click(); gate.reject(new Error('stale revision')); await flush()
  assert.equal(f.field('display-name'), field)
  assert.equal(field.value, 'Keep This Draft')
  assert.equal(f.document.activeElement, save)
  assert.ok(Array.from(f.preferences()!.querySelectorAll('[role="alert"]')).some(node => /changes are still here/.test(node.textContent!)))
})

test('closing preferences clears a password draft', async t => {
  const defs = [{ name: 'secret', kind: 'password', required: false, options: [], title: 'Secret' }]
  const f = await fixture(t, { get: () => preferenceView({ definitions: defs, passwords: ['secret'] }) })
  await f.edit()
  const close = Array.from(f.preferences()!.querySelectorAll<HTMLButtonElement>('button')).find(button => button.textContent === 'Close Preferences')
  assert.ok(close)
  const secret = f.field('secret') as HTMLInputElement; secret.value = 'private-draft'
  close.click(); await flush()
  assert.equal(f.preferences()!.hidden, true)
  assert.equal(secret.value, '')
  assert.equal(f.field('secret'), undefined)
  assert.deepEqual(f.gets, [selection])
})

test('disposal ignores a late preferences load', async t => {
  const gate = Promise.withResolvers<unknown>()
  const f = await fixture(t, { get: () => gate.promise })
  await f.edit()
  f.view.dispose()
  gate.resolve(preferenceView()); await flush()
  assert.equal(f.preferences()!.hidden, true)
  assert.equal(f.fields().length, 0)
})

test('disposal clears a password draft and ignores a late save response', async t => {
  const defs = [{ name: 'secret', kind: 'password', required: false, options: [], title: 'Secret' }]
  const gate = Promise.withResolvers<unknown>()
  const f = await fixture(t, { get: () => preferenceView({ definitions: defs }), update: () => gate.promise })
  await f.edit()
  const secret = f.field('secret') as HTMLInputElement; secret.value = 'private-draft'; secret.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  f.document.querySelector<HTMLButtonElement>('[data-user-raycast-preference-action="save"]')!.click(); await flush()
  f.view.dispose()
  assert.equal(secret.value, '')
  gate.resolve(preferenceView({ definitions: defs, passwords: ['secret'] })); await flush()
  assert.equal(f.fields().length, 0)
  assert.equal(f.preferences()!.hidden, true)
})

test('switching installations while preferences load ignores the old result', async t => {
  const gate = Promise.withResolvers<unknown>()
  const f = await fixture(t, { get: () => gate.promise })
  await f.edit()
  const picker = f.document.querySelector<HTMLSelectElement>('select[aria-label="Installed Extension"]')!
  picker.value = otherDigest; picker.dispatchEvent(new f.dom.window.Event('change', { bubbles: true }))
  f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="select-installation"]')!.click(); await flush()
  gate.resolve(preferenceView()); await flush()
  assert.equal(f.preferences()!.hidden, true)
  assert.equal(f.field('display-name'), undefined)
  assert.deepEqual(f.opens, []); assert.deepEqual(f.mutations, [])
})

test('application preferences use a chooser instead of typed paths and can be reset', async t => {
  const defs = [{ name: 'application', kind: 'appPicker', required: false, options: [], title: 'Application' }]
  const f = await fixture(t, { get: () => preferenceView({ definitions: defs, values: { application: '/Applications/Fixture.app' } }) })
  await f.edit()
  const field = f.field('application') as HTMLInputElement
  assert.equal(field.readOnly, true)
  field.value = '/Applications/Other.app'; field.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  assert.equal(f.document.querySelector<HTMLButtonElement>('[data-user-raycast-preference-action="save"]')!.disabled, true)
  assert.ok(f.document.querySelector('[data-user-raycast-preference-pick="application"]'))
  assert.match(f.preferences()!.textContent!, /Choose an application, then save preferences\./)
  f.document.querySelector<HTMLButtonElement>('[data-user-raycast-preference-reset="application"]')!.click()
  f.document.querySelector<HTMLButtonElement>('[data-user-raycast-preference-action="save"]')!.click(); await flush()
  assert.deepEqual(f.updates[0], { ...selection, revision: digest, patch: { application: null } })
})

test('an empty dropdown value keeps the declared option title', async t => {
  const defs = [{ name: 'choice', kind: 'dropdown', required: false, options: [{ title: 'Automatic', value: '' }, { title: 'Explicit', value: 'one' }], title: 'Choice' }]
  const f = await fixture(t, { get: () => preferenceView({ definitions: defs, values: { choice: '' } }) })
  await f.edit()
  const field = f.field('choice') as HTMLSelectElement
  assert.equal(field.selectedOptions[0]?.textContent, 'Automatic')
})

test('Escape closes preferences before clearing the hidden command search', async t => {
  const f = await fixture(t, { enabled: true })
  f.action('open')!.click(); await flush()
  f.emit({ type: 'ready', extensionId: extension.extensionId, sessionId: 'active-session', revision: 0, root: { type: 'root', props: { searchable: true }, children: [{ type: 'raycast-list', props: {}, children: [] }] } })
  const search = f.document.querySelector<HTMLInputElement>('input[aria-label="Search Extension"]')!
  search.value = 'Keep This Search'; search.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  await f.edit()
  f.field('display-name')!.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  assert.equal(f.preferences()!.hidden, true)
  assert.equal(search.value, 'Keep This Search')
})

async function draftSettings(t: TestContext) {
  const f = await fixture(t)
  await f.edit()
  const write = (text: string) => {
    const field = f.field('display-name')! as HTMLInputElement
    field.focus()
    field.value = text
    field.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    return field
  }
  const first = write('First Draft')
  const shortcut = (target: HTMLElement, init: KeyboardEventInit = {}, cancel = false) => {
    const event = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, ...init })
    if (cancel) event.preventDefault()
    target.dispatchEvent(event)
    return event
  }
  return { ...f, first, write, shortcut }
}

for (const mode of ['cancelled', 'repeat', 'keyCode 229', 'AltGraph', 'marked text'] as const) {
  test('preference submission preserves the draft for shortcut state ' + mode, async t => {
    const f = await draftSettings(t)
    if (mode === 'marked text') f.first.dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
    f.shortcut(f.first, {
      metaKey: true, repeat: mode === 'repeat', keyCode: mode === 'keyCode 229' ? 229 : 13,
      modifierAltGraph: mode === 'AltGraph',
    }, mode === 'cancelled')
    await flush()
    assert.equal(f.updates.length, 0)
    assert.equal(f.field('display-name'), f.first)
    assert.equal(f.first.value, 'First Draft')
    if (mode === 'marked text') f.first.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { bubbles: true }))
    const valid = f.shortcut(f.first, { ctrlKey: true })
    assert.equal(valid.defaultPrevented, true)
    await flush()
    assert.deepEqual(f.updates, [{ ...selection, revision: digest, patch: { 'display-name': 'First Draft' } }])
  })
}

for (const mode of ['cancelled', 'composing'] as const) {
  test('preference submission leaves edits untouched on submit when ' + mode, async t => {
    const f = await draftSettings(t)
    if (mode === 'composing') f.first.dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
    const event = new f.dom.window.Event('submit', { bubbles: true, cancelable: true })
    if (mode === 'cancelled') event.preventDefault()
    f.first.form!.dispatchEvent(event)
    assert.equal(event.defaultPrevented, true)
    await flush()
    assert.equal(f.updates.length, 0)
    f.first.blur()
    const next = f.write('Final Draft')
    f.shortcut(next, { metaKey: true })
    await flush()
    assert.deepEqual(f.updates, [{ ...selection, revision: digest, patch: { 'display-name': 'Final Draft' } }])
  })
}

for (const mode of ['submit', 'shortcut'] as const) {
  test('preference submission ignores the old ' + mode + ' handler after a successful save', async t => {
    const f = await draftSettings(t)
    const old = f.first.form!
    old.querySelector<HTMLButtonElement>('[data-user-raycast-preference-action="save"]')!.click()
    await flush()
    assert.equal(f.updates.length, 1)
    assert.equal(old.isConnected, false)
    const next = f.write('Replacement Draft')
    if (mode === 'submit') old.dispatchEvent(new f.dom.window.Event('submit', { bubbles: true, cancelable: true }))
    else f.shortcut(f.first, { metaKey: true })
    await flush()
    assert.equal(f.updates.length, 1)
    assert.equal(f.field('display-name'), next)
    next.form!.requestSubmit()
    await flush()
    assert.equal(f.updates.length, 2)
    assert.deepEqual(f.updates[1], { ...selection, revision: 'b'.repeat(64), patch: { 'display-name': 'Replacement Draft' } })
  })
}
