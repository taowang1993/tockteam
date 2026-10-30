import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isUserRaycastStatus, type UserRaycastStatus } from '../src/user-raycast-contract.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import type { UserRaycastOwner } from '../src/user-raycast-manager.ts'
import type { LauncherExtensionAppearance } from '../src/launcher-extension-appearances.ts'
import {
  USER_RAYCAST_SYMBOL_PICKER_IPC,
  type UserRaycastSymbolCatalogPage,
  type UserRaycastSymbolCatalogRequest,
  type UserRaycastSymbolPreview,
} from '../src/user-raycast-symbol-picker-contract.ts'
import { USER_RAYCAST_EXTENSION_APPEARANCE_IPC, type UserRaycastExtensionAppearanceUpdate } from '../src/user-raycast-extension-appearance-contract.ts'

const id = 'a'.repeat(64), digest = 'b'.repeat(64)
const chosen = { symbol: 'folder.fill', tint: 'blue' as const }
const original = { symbol: 'shippingbox', tint: 'slate' as const }
const previewURL = 'data:image/png;base64,AAAA'
const catalogRequest: UserRaycastSymbolCatalogRequest = { query: '', category: 'all', offset: 0 }
const update: UserRaycastExtensionAppearanceUpdate = { id, digest, appearance: chosen, previousAppearance: original }

function state(options: Readonly<{ installed?: boolean; selectedId?: string; digest?: string; appearance?: LauncherExtensionAppearance | null; omitAppearance?: boolean; enabled?: boolean }> = {}): UserRaycastStatus {
  const installed = options.installed ?? true, selectedId = options.selectedId ?? id, selectedDigest = options.digest ?? digest
  return {
    digest: installed ? selectedDigest : '', installed, enabled: installed && (options.enabled ?? false), hasPrevious: false,
    ...(installed ? {
      selectedId,
      installations: [{ id: selectedId, digest: selectedDigest, installed: true, enabled: options.enabled ?? false, hasPrevious: false,
        extension: { command: 'run', digest: selectedDigest, extensionId: 'fixture', title: 'Fixture' } }],
      ...(options.omitAppearance ? {} : { extensionAppearance: options.appearance === undefined ? original : options.appearance }),
    } : {}),
  }
}

function page(request: UserRaycastSymbolCatalogRequest = catalogRequest): UserRaycastSymbolCatalogPage {
  return { request, source: 'suggested', categories: [{ id: 'all', title: 'All Symbols' }, { id: 'suggested', title: 'Suggested' }],
    symbols: [{ name: 'folder.fill', label: 'Folder Fill', categories: ['suggested'] }], total: 1, hasMore: false }
}

function fixture() {
  const handlers = new Map<string, (...args: any[]) => unknown>()
  const sender = { id: 73 }, event = { sender }
  let active = true, currentState: UserRaycastStatus = state()
  let catalog: (owner: unknown, request: UserRaycastSymbolCatalogRequest, isCurrent: () => boolean) => Promise<unknown> = async (_owner, request) => page(request)
  let preview: (owner: unknown, appearance: LauncherExtensionAppearance, isCurrent: () => boolean) => Promise<unknown> = async (_owner, appearance) => ({ appearance, imageUrl: previewURL })
  let appearanceUpdate: (owner: unknown, request: UserRaycastExtensionAppearanceUpdate, isCurrent: () => boolean) => Promise<UserRaycastStatus> = async (_owner, request) => state({ appearance: request.appearance })
  let catalogCalls = 0, previewCalls = 0, updateCalls = 0
  const dispose = registerUserRaycastIpcHandlers({
    guard: { assert(raw: unknown) { if (!active || (raw as typeof event).sender !== sender) throw Error('Owner denied'); return { role: 'launcher', webContentsId: sender.id } } } as any,
    ipcMain: { handle: (name: string, handler: (...args: any[]) => unknown) => { handlers.set(name, handler) }, removeHandler: (name: string) => { handlers.delete(name) } } as any,
    getState: async () => currentState,
    choose: async () => undefined, sourcePrepare: async () => { throw Error('Unexpected source preparation') },
    sourceBuild: async () => currentState, approve: async () => currentState, mutate: () => currentState,
    open: async () => {}, send: () => {}, close: async () => {},
    symbolCatalog: async (owner: UserRaycastOwner, request: UserRaycastSymbolCatalogRequest, isCurrent: () => boolean) => { catalogCalls++; return catalog(owner, request, isCurrent) },
    symbolPreview: async (owner: UserRaycastOwner, appearance: LauncherExtensionAppearance, isCurrent: () => boolean) => { previewCalls++; return preview(owner, appearance, isCurrent) },
    extensionAppearanceUpdate: async (owner: UserRaycastOwner, request: UserRaycastExtensionAppearanceUpdate, isCurrent: () => boolean) => { updateCalls++; return appearanceUpdate(owner, request, isCurrent) },
  } as any)
  return {
    handlers, event, dispose,
    call: (channel: string, ...args: unknown[]) => handlers.get(channel)!(event, ...args),
    retire: () => { active = false },
    setState: (next: UserRaycastStatus) => { currentState = next },
    setCatalog: (next: typeof catalog) => { catalog = next },
    setPreview: (next: typeof preview) => { preview = next },
    setAppearanceUpdate: (next: typeof appearanceUpdate) => { appearanceUpdate = next },
    calls: () => ({ catalogCalls, previewCalls, updateCalls }),
  }
}

test('catalog and preview are readonly owner-bound operations without requiring an installed extension', async () => {
  const f = fixture()
  f.setState(state({ installed: false }))
  try {
    await assert.rejects(async () => f.handlers.get(USER_RAYCAST_SYMBOL_PICKER_IPC.catalog)!({ sender: { id: 9 } }, catalogRequest), /owner/i)
    await assert.rejects(async () => f.handlers.get(USER_RAYCAST_SYMBOL_PICKER_IPC.preview)!({ sender: { id: 9 } }, chosen), /owner/i)
    assert.deepEqual(f.calls(), { catalogCalls: 0, previewCalls: 0, updateCalls: 0 })
    const result = await f.call(USER_RAYCAST_SYMBOL_PICKER_IPC.catalog, catalogRequest) as UserRaycastSymbolCatalogPage
    assert.deepEqual(result.request, catalogRequest)
    assert.equal(result.symbols[0]?.name, 'folder.fill')
    assert.ok(Object.isFrozen(result) && Object.isFrozen(result.symbols) && Object.isFrozen(result.symbols[0]))
    const previewResult = await f.call(USER_RAYCAST_SYMBOL_PICKER_IPC.preview, chosen) as UserRaycastSymbolPreview
    assert.deepEqual(previewResult.appearance, chosen)
    assert.equal(previewResult.imageUrl, previewURL)
    assert.ok(Object.isFrozen(previewResult) && Object.isFrozen(previewResult.appearance))
    assert.deepEqual(f.calls(), { catalogCalls: 1, previewCalls: 1, updateCalls: 0 })
  } finally { f.dispose() }
  assert.equal(f.handlers.has(USER_RAYCAST_SYMBOL_PICKER_IPC.catalog), false)
  assert.equal(f.handlers.has(USER_RAYCAST_SYMBOL_PICKER_IPC.preview), false)
})

test('catalog and preview reject invalid or mismatched replies and mask callback failures', async () => {
  const f = fixture()
  try {
    await assert.rejects(async () => f.call(USER_RAYCAST_SYMBOL_PICKER_IPC.catalog, { ...catalogRequest, extra: true }), /Invalid/u)
    await assert.rejects(async () => f.call(USER_RAYCAST_SYMBOL_PICKER_IPC.preview, { ...chosen, tint: 'not-a-tint' }), /Invalid/u)
    f.setCatalog(async (_owner, request) => page({ ...request, query: 'different' }))
    await assert.rejects(async () => f.call(USER_RAYCAST_SYMBOL_PICKER_IPC.catalog, catalogRequest), /request|catalog|confirmation/i)
    f.setCatalog(async (_owner, request) => ({ ...page(request), symbols: [] }))
    await assert.rejects(async () => f.call(USER_RAYCAST_SYMBOL_PICKER_IPC.catalog, catalogRequest), /choices|confirmation/i)
    f.setCatalog(async () => { throw Error('/private/catalog/path') })
    await assert.rejects(async () => f.call(USER_RAYCAST_SYMBOL_PICKER_IPC.catalog, catalogRequest), error => {
      assert.ok(error instanceof Error)
      assert.doesNotMatch(error.message, /private|catalog\/path/u)
      return true
    })
    f.setPreview(async (_owner, appearance) => ({ appearance: original, imageUrl: previewURL }))
    await assert.rejects(async () => f.call(USER_RAYCAST_SYMBOL_PICKER_IPC.preview, chosen), /appearance|preview|confirmation/i)
    f.setPreview(async () => { throw Error('/private/render/path') })
    await assert.rejects(async () => f.call(USER_RAYCAST_SYMBOL_PICKER_IPC.preview, chosen), error => {
      assert.ok(error instanceof Error)
      assert.doesNotMatch(error.message, /private|render\/path/u)
      return true
    })
  } finally { f.dispose() }
})

test('appearance saves are allowed while disabled, confirm exact state, and support reset to null', async () => {
  const f = fixture()
  f.setState(state({ enabled: false, appearance: original }))
  let received: UserRaycastExtensionAppearanceUpdate | undefined
  f.setAppearanceUpdate(async (_owner, request) => { received = request; return state({ enabled: false, appearance: request.appearance }) })
  try {
    const saved = await f.call(USER_RAYCAST_EXTENSION_APPEARANCE_IPC, update) as UserRaycastStatus
    assert.ok(isUserRaycastStatus(saved))
    assert.equal(saved.enabled, false)
    assert.deepEqual(saved.extensionAppearance, chosen)
    assert.deepEqual(received, update)
    const reset = { id, digest, appearance: null, previousAppearance: chosen } as UserRaycastExtensionAppearanceUpdate
    f.setState(state({ enabled: false, appearance: chosen }))
    const resetResult = await f.call(USER_RAYCAST_EXTENSION_APPEARANCE_IPC, reset) as UserRaycastStatus
    assert.equal(resetResult.extensionAppearance, null)
    assert.equal(resetResult.enabled, false)
  } finally { f.dispose() }
})

test('appearance updates reject stale prior data, wrong identity or digest, no install, and uncertain metadata before callback', async () => {
  const f = fixture()
  const initial = f.calls().updateCalls
  try {
    f.setState(state({ appearance: null }))
    await assert.rejects(async () => f.call(USER_RAYCAST_EXTENSION_APPEARANCE_IPC, update), /changed|reload/i)
    f.setState(state())
    await assert.rejects(async () => f.call(USER_RAYCAST_EXTENSION_APPEARANCE_IPC, { ...update, id: 'c'.repeat(64) }), /changed|reload|installed|selection|identity/i)
    await assert.rejects(async () => f.call(USER_RAYCAST_EXTENSION_APPEARANCE_IPC, { ...update, digest: 'c'.repeat(64) }), /changed|reload|installed|selection|digest/i)
    f.setState(state({ installed: false }))
    await assert.rejects(async () => f.call(USER_RAYCAST_EXTENSION_APPEARANCE_IPC, update), /installed|selection|extension/i)
    f.setState(state({ omitAppearance: true }))
    await assert.rejects(async () => f.call(USER_RAYCAST_EXTENSION_APPEARANCE_IPC, update), /appearance|icon|reload|extension/i)
    assert.equal(f.calls().updateCalls, initial)
  } finally { f.dispose() }
})

test('appearance mutation requires an exact saved confirmation and masks uncertain callback failures', async () => {
  const f = fixture()
  try {
    for (const reply of [state({ appearance: original }), state({ selectedId: 'c'.repeat(64), appearance: chosen }), state({ digest: 'c'.repeat(64), appearance: chosen }), state({ omitAppearance: true })]) {
      f.setAppearanceUpdate(async () => reply)
      await assert.rejects(async () => f.call(USER_RAYCAST_EXTENSION_APPEARANCE_IPC, update), /changed|confirmation/i)
    }
    f.setAppearanceUpdate(async () => { throw Error('/private/settings/path') })
    await assert.rejects(async () => f.call(USER_RAYCAST_EXTENSION_APPEARANCE_IPC, update), error => {
      assert.match(String(error), /could not be confirmed|reload/i)
      assert.doesNotMatch(String(error), /private|settings\/path/u)
      return true
    })
  } finally { f.dispose() }
})

test('deferred catalog, preview, and appearance callbacks cannot publish after owner retirement', async () => {
  const catalogFixture = fixture(), catalogGate = Promise.withResolvers<unknown>()
  let catalogCurrent = () => true
  catalogFixture.setCatalog(async (_owner, request, current) => { catalogCurrent = current; return catalogGate.promise.then(() => page(request)) })
  try {
    const pending = catalogFixture.call(USER_RAYCAST_SYMBOL_PICKER_IPC.catalog, catalogRequest)
    await new Promise<void>(resolve => setImmediate(resolve))
    catalogFixture.retire()
    assert.equal(catalogCurrent(), false)
    catalogGate.resolve(undefined)
    await assert.rejects(async () => pending, /owner|current/i)
  } finally { catalogGate.resolve(undefined); catalogFixture.dispose() }

  const previewFixture = fixture(), previewGate = Promise.withResolvers<unknown>()
  let previewCurrent = () => true
  previewFixture.setPreview(async (_owner, appearance, current) => { previewCurrent = current; return previewGate.promise.then(() => ({ appearance, imageUrl: previewURL })) })
  try {
    const pending = previewFixture.call(USER_RAYCAST_SYMBOL_PICKER_IPC.preview, chosen)
    await new Promise<void>(resolve => setImmediate(resolve))
    previewFixture.retire()
    assert.equal(previewCurrent(), false)
    previewGate.resolve(undefined)
    await assert.rejects(async () => pending, /owner|current/i)
  } finally { previewGate.resolve(undefined); previewFixture.dispose() }

  const updateFixture = fixture(), updateGate = Promise.withResolvers<UserRaycastStatus>()
  let updateCurrent = () => true
  updateFixture.setAppearanceUpdate(async (_owner, _request, current) => { updateCurrent = current; return updateGate.promise })
  try {
    const pending = updateFixture.call(USER_RAYCAST_EXTENSION_APPEARANCE_IPC, update)
    await new Promise<void>(resolve => setImmediate(resolve))
    updateFixture.retire()
    assert.equal(updateCurrent(), false)
    updateGate.resolve(state({ appearance: chosen }))
    await assert.rejects(async () => pending, /owner|current/i)
  } finally { updateGate.resolve(state({ appearance: chosen })); updateFixture.dispose() }
})
