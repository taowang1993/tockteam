import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = async () => { await Promise.resolve(); await new Promise(resolve => setImmediate(resolve)); await Promise.resolve() }
const ID = 'b'.repeat(64), DIGEST = 'a'.repeat(64)
const initialStatus = (): UserRaycastStatus => ({ digest: DIGEST, selectedId: ID, installed: true, enabled: true, hasPrevious: false,
  launch: { digest: DIGEST, command: 'run', title: 'Run', arguments: [{ name: 'token', type: 'password', placeholder: 'Token', required: false }] },
  commandAliases: [{ command: 'run', title: 'Run', alias: 'old nickname' }],
  savedTextActions: [{ installationId: ID, command: 'run', title: 'Run', extensionTitle: 'Fixture Extension', available: true }],
  commandVisibility: [{ command: 'run', title: 'Run', visible: true }], launcherCommandsVisible: true })
const field = () => ({ type: 'raycast-text-field', props: { id: 'password', title: 'Password', fieldKind: 'password', value: 'initial-password', fieldEventId: 'field-password', focusRequest: 0 }, children: [] })
const formRoot = (password = 'initial-password') => ({ type: 'root', props: { searchable: false }, children: [{ type: 'raycast-form', props: { formId: 'form-1' }, children: [
  { ...field(), props: { ...field().props, value: password } },
  { type: 'raycast-action-panel', props: {}, children: [{ type: 'raycast-action', props: { title: 'Submit Form', actionEventId: 'action-submit' }, children: [] }] },
] }] })

type Mutation = Readonly<{ name: string; apply(ui: Awaited<ReturnType<typeof setup>>): Promise<void> }>
async function setup(aliasEnabledAfterSave = true, storageGate?: Promise<void>) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let current = initialStatus(), listener: ((message: UserRaycastMessage) => void) | undefined
  let opens = 0, closes = 0
  const events: any[] = [], requests: Array<{ method: string; request: unknown }> = [], fieldGate = Promise.withResolvers<void>()
  const bridge = {
    userRaycastState: async () => current,
    userRaycastOpen: async () => { opens++; listener?.({ type: 'ready', extensionId: 'fixture', sessionId: 'session', revision: 0, root: formRoot() }) },
    userRaycastClose: async () => { closes++ },
    userRaycastEvent: async (event: any) => { events.push(event); if (event.kind === 'fieldChanged') await fieldGate.promise },
    userRaycastCommandAliasUpdate: async (request: any) => {
      requests.push({ method: 'alias', request }); current = { ...current, enabled: aliasEnabledAfterSave, commandAliases: [{ command: 'run', title: 'Run', alias: request.alias }] }; return current
    },
    userRaycastCommandVisibilityUpdate: async (request: any) => {
      requests.push({ method: 'command-visibility', request }); current = { ...current, commandVisibility: [{ command: 'run', title: 'Run', visible: request.visible }] }; return current
    },
    userRaycastLauncherVisibilityUpdate: async (request: any) => {
      requests.push({ method: 'launcher-visibility', request }); current = { ...current, launcherCommandsVisible: request.visible }; return current
    },
    userRaycastExtensionVisibilityUpdate: async (request: any) => {
      requests.push({ method: 'extension-visibility', request }); current = { ...current, commandVisibility: current.commandVisibility!.map(row => ({ ...row, visible: request.visible })) }; return current
    },
    userRaycastSavedTextActionRemove: async (request: any) => {
      requests.push({ method: 'saved-text-action-remove', request }); current = { ...current, savedTextActions: [] }; return current
    },
    userRaycastBuildStorageList: async (request: unknown) => {
      requests.push({ method: 'storage-list', request }); await storageGate
      return { state: 'available', entries: [{ id: 'c'.repeat(32), state: 'known', title: 'Fixture Build', command: 'run', createdAt: 1, activity: 'released' }], unknownEntries: 0, truncated: false }
    },
    userRaycastBuildStorageMeasure: async (request: unknown) => {
      requests.push({ method: 'storage-measure', request }); return [{ id: 'c'.repeat(32), state: 'measured', bytes: 1, files: 1, directories: 1 }]
    },
    userRaycastBuildStorageRemove: async (request: unknown) => {
      requests.push({ method: 'storage-remove', request }); return { id: 'c'.repeat(32), state: 'removed' }
    },
    onUserRaycastView: (callback: (message: UserRaycastMessage) => void) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element); await flush()
  const prelaunchPassword = document.querySelector<HTMLInputElement>('[aria-label="Token"]')!
  prelaunchPassword.value = 'prelaunch-draft'; prelaunchPassword.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
  document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="open"]')!.click(); await flush()
  return { dom, document, view, events, requests, prelaunchPassword, get current() { return current }, set current(value: UserRaycastStatus) { current = value },
    get opens() { return opens }, get closes() { return closes }, releaseField: () => fieldGate.resolve(),
    patch: (revision: number, password = 'initial-password') => listener?.({ type: 'patch', extensionId: 'fixture', sessionId: 'session', revision, root: formRoot(password) }),
    close: () => { fieldGate.resolve(); view.dispose(); dom.window.close() } }
}

const cases: readonly Mutation[] = [
  { name: 'nickname', apply: async ui => {
    const input = ui.document.querySelector<HTMLInputElement>('[aria-label="Nickname for Run"]')!
    input.value = 'new nickname'; input.dispatchEvent(new ui.dom.window.Event('input', { bubbles: true }))
    input.closest('form')!.querySelector<HTMLButtonElement>('button[type="submit"]')!.click(); await flush()
    assert.deepEqual(ui.requests[0], { method: 'alias', request: { id: ID, digest: DIGEST, command: 'run', alias: 'new nickname', previousAlias: 'old nickname' } })
    assert.deepEqual(ui.current.commandAliases, [{ command: 'run', title: 'Run', alias: 'new nickname' }])
  } },
  { name: 'command visibility', apply: async ui => {
    const checkbox = ui.document.querySelector<HTMLInputElement>('[aria-label="Show Run in Launcher"]')!
    checkbox.click(); await flush()
    assert.deepEqual(ui.requests[0], { method: 'command-visibility', request: { id: ID, digest: DIGEST, command: 'run', visible: false, previousVisible: true } })
    assert.equal(ui.current.commandVisibility?.[0]?.visible, false)
  } },
  { name: 'launcher visibility', apply: async ui => {
    const checkbox = ui.document.querySelector<HTMLInputElement>('[aria-label="Show Installed Extension Commands"]')!
    checkbox.click(); await flush()
    assert.deepEqual(ui.requests[0], { method: 'launcher-visibility', request: { visible: false, previousVisible: true } })
    assert.equal(ui.current.launcherCommandsVisible, false)
  } },
  { name: 'extension visibility', apply: async ui => {
    const checkbox = ui.document.querySelector<HTMLInputElement>('[aria-label="Show Extension in Launcher"]')!
    checkbox.click(); await flush()
    assert.deepEqual(ui.requests[0], { method: 'extension-visibility', request: { id: ID, digest: DIGEST, visible: false, previousVisibility: [{ command: 'run', visible: true }] } })
    assert.equal(ui.current.commandVisibility?.[0]?.visible, false)
  } },
  { name: 'saved text action removal', apply: async ui => {
    const remove = ui.document.querySelector<HTMLButtonElement>('[aria-label="Remove Run"]')!
    remove.click(); await flush()
    assert.deepEqual(ui.requests[0], { method: 'saved-text-action-remove', request: { installationId: ID, command: 'run', previousChoices: [{ installationId: ID, command: 'run' }] } })
    assert.deepEqual(ui.current.savedTextActions, [])
    assert.match(ui.document.querySelector('[aria-label="Saved Text Actions"]')?.textContent ?? '', /No text actions have been saved/)
  } },
  ...(['check', 'measure', 'remove'] as const).map(kind => ({ name: `build storage ${kind}`, apply: async (ui: Awaited<ReturnType<typeof setup>>) => {
    const storage = ui.document.querySelector('[aria-label="Build Storage"]')!
    storage.querySelector<HTMLButtonElement>('[data-build-storage-action="check"]')!.click(); await flush()
    if (kind !== 'check') { storage.querySelector<HTMLButtonElement>('[data-build-storage-action="measure"]')!.click(); await flush() }
    if (kind === 'remove') {
      storage.querySelector<HTMLButtonElement>('[data-build-storage-action="remove"]')!.click()
      storage.querySelector<HTMLButtonElement>('[data-build-storage-action="confirm"]')!.click(); await flush()
    }
    assert.deepEqual(ui.requests, [{ method: 'storage-list', request: {} },
      ...(kind !== 'check' ? [{ method: 'storage-measure', request: { ids: ['c'.repeat(32)] } }] : []),
      ...(kind === 'remove' ? [{ method: 'storage-remove', request: { id: 'c'.repeat(32) } }] : [])])
  } })),
]

for (const mutation of cases) test(`same-installation ${mutation.name} save preserves the active SDK Form and later patches`, async () => {
  const ui = await setup()
  try {
    assert.equal(ui.opens, 1)
    const originalForm = ui.document.querySelector('[aria-label="Extension Form"]')
    const password = ui.document.querySelector<HTMLInputElement>('[aria-label="Password"]')!
    assert.ok(password)
    // Launch clears the submitted secret; prepare a fresh next-run draft while the SDK Form is active.
    ui.prelaunchPassword.value = 'prelaunch-draft'; ui.prelaunchPassword.dispatchEvent(new ui.dom.window.Event('input', { bubbles: true }))
    password.focus(); password.value = 'draft-password'; password.dispatchEvent(new ui.dom.window.Event('input', { bubbles: true })); await flush()
    await mutation.apply(ui)
    assert.equal(ui.opens, 1, 'A settings update must not relaunch the command')
    assert.equal(ui.closes, 0, 'A settings update must not close the command')
    assert.equal(ui.document.querySelector('[aria-label="Extension Form"]'), originalForm, 'Keep the live Form DOM node')
    assert.equal(ui.document.querySelector<HTMLInputElement>('[aria-label="Token"]'), ui.prelaunchPassword)
    assert.equal(ui.prelaunchPassword.value, 'prelaunch-draft', 'A same-installation save must retain the prelaunch secret draft')
    assert.equal(ui.document.querySelector<HTMLInputElement>('[aria-label="Password"]'), password)
    assert.equal(password.value, 'draft-password')
    ui.patch(1, 'initial-password'); await flush()
    assert.equal(ui.document.querySelector<HTMLInputElement>('[aria-label="Password"]'), password, 'The existing SDK session must still accept patches')
    assert.equal(password.value, 'draft-password', 'A server patch must not replace a pending password draft')
    assert.ok(ui.events.some(event => event.kind === 'fieldChanged' && event.value === 'draft-password'))
    ui.patch(2, 'draft-password'); ui.releaseField(); await flush(); await flush()
  } finally { ui.close() }
})

test('an actual enablement change still retires the active Form', async () => {
  const ui = await setup(false)
  try {
    const password = ui.document.querySelector<HTMLInputElement>('[aria-label="Password"]')!
    assert.ok(password)
    const alias = ui.document.querySelector<HTMLInputElement>('[aria-label="Nickname for Run"]')!
    alias.value = 'new nickname'; alias.dispatchEvent(new ui.dom.window.Event('input', { bubbles: true }))
    alias.closest('form')!.querySelector<HTMLButtonElement>('button[type="submit"]')!.click(); await flush()
    assert.equal(ui.current.enabled, false)
    assert.equal(ui.document.querySelector('[aria-label="Password"]'), null)
    assert.equal(ui.opens, 1)
    assert.equal(ui.closes, 0)
  } finally { ui.close() }
})

test('a held storage request blocks adjacent controls without replacing the live Form or its drafts', async () => {
  const gate = Promise.withResolvers<void>(), ui = await setup(true, gate.promise)
  try {
    const form = ui.document.querySelector<HTMLElement>('[aria-label="Extension Form"]')!, password = ui.document.querySelector<HTMLInputElement>('[aria-label="Password"]')!
    password.value = 'retained-password'; password.dispatchEvent(new ui.dom.window.Event('input', { bubbles: true }))
    const storage = ui.document.querySelector<HTMLElement>('[aria-label="Build Storage"]')!
    storage.querySelector<HTMLButtonElement>('[data-build-storage-action="check"]')!.click(); await flush()
    assert.equal(storage.getAttribute('aria-busy'), 'true')
    assert.equal(ui.document.querySelector<HTMLInputElement>('[aria-label="Nickname for Run"]')!.disabled, true)
    assert.equal(ui.prelaunchPassword.matches(':disabled'), true)
    const ancestors: HTMLElement[] = []
    for (let node: HTMLElement | null = form; node; node = node.parentElement) ancestors.push(node)
    assert.ok(ancestors.some(node => node.inert), 'SDK content must not accept user interaction during storage work')
    assert.equal(ui.document.querySelector('[aria-label="Extension Form"]'), form)
    ui.patch(1); await flush()
    assert.equal(ui.document.querySelector('[aria-label="Extension Form"]'), form)
    assert.equal(password.value, 'retained-password')
    gate.resolve(); await flush(); await flush()
    assert.equal(storage.getAttribute('aria-busy'), 'false')
    assert.equal(ui.prelaunchPassword.matches(':disabled'), false)
    assert.equal(ui.document.querySelector('[aria-label="Extension Form"]'), form)
    assert.equal(password.value, 'retained-password')
  } finally { gate.resolve(); ui.close() }
})
