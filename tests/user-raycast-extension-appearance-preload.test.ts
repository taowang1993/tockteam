import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import { isUserRaycastStatus, type UserRaycastStatus } from '../src/user-raycast-contract.ts'
import { USER_RAYCAST_EXTENSION_APPEARANCE_IPC, type UserRaycastExtensionAppearanceUpdate } from '../src/user-raycast-extension-appearance-contract.ts'
import { USER_RAYCAST_SYMBOL_PICKER_IPC, type UserRaycastSymbolCatalogPage, type UserRaycastSymbolCatalogRequest, type UserRaycastSymbolPreview } from '../src/user-raycast-symbol-picker-contract.ts'

const id = 'a'.repeat(64), digest = 'b'.repeat(64)
const appearance = { symbol: 'folder.fill', tint: 'blue' as const }
const url = 'data:image/png;base64,AAAA'
const request: UserRaycastSymbolCatalogRequest = { query: 'folder', category: 'all', offset: 0 }

function page(echo: UserRaycastSymbolCatalogRequest = request): UserRaycastSymbolCatalogPage {
  return { request: echo, source: 'suggested', categories: [{ id: 'all', title: 'All Symbols' }],
    symbols: [{ name: 'folder.fill', label: 'Folder Fill', categories: [] }], total: 1, hasMore: false }
}

function state(icon: typeof appearance | null = appearance, selected = id, selectedDigest = digest): UserRaycastStatus {
  return { digest: selectedDigest, selectedId: selected, installed: true, enabled: false, hasPrevious: false,
    installations: [{ id: selected, digest: selectedDigest, installed: true, enabled: false, hasPrevious: false,
      extension: { command: 'run', digest: selectedDigest, extensionId: 'fixture', title: 'Fixture' } }],
    extensionAppearance: icon,
  }
}

test('preload snapshots picker and appearance requests before asynchronous invoke and validates confirmations', async () => {
  const calls: Array<{ channel: string; input: unknown }> = []
  const bridge = createLauncherPreloadBridge({
    invoke: async (channel, input) => {
      calls.push({ channel, input })
      if (channel === USER_RAYCAST_SYMBOL_PICKER_IPC.catalog) return page(request)
      if (channel === USER_RAYCAST_SYMBOL_PICKER_IPC.preview) return { appearance, imageUrl: url }
      if (channel === USER_RAYCAST_EXTENSION_APPEARANCE_IPC) return state(appearance)
      throw Error('Unexpected IPC channel')
    },
  })

  const mutableRequest = { ...request }
  const catalogPromise = bridge.userRaycastSymbolCatalog(mutableRequest)
  mutableRequest.query = 'changed'
  const catalog = await catalogPromise
  assert.deepEqual(catalog.request, request)
  assert.equal(calls[0]?.channel, USER_RAYCAST_SYMBOL_PICKER_IPC.catalog)
  assert.deepEqual(calls[0]?.input, request)
  assert.ok(Object.isFrozen(calls[0]?.input))

  const mutableAppearance = { ...appearance }
  const previewPromise = bridge.userRaycastSymbolPreview(mutableAppearance)
  mutableAppearance.symbol = 'trash'
  const preview = await previewPromise
  assert.deepEqual(preview.appearance, appearance)
  assert.equal(calls[1]?.channel, USER_RAYCAST_SYMBOL_PICKER_IPC.preview)
  assert.deepEqual(calls[1]?.input, appearance)
  assert.ok(Object.isFrozen(calls[1]?.input))

  const mutableUpdate = { id, digest, appearance: { ...appearance }, previousAppearance: null } as unknown as UserRaycastExtensionAppearanceUpdate
  const updatePromise = bridge.userRaycastExtensionAppearanceUpdate(mutableUpdate)
  ;(mutableUpdate as unknown as { appearance: { symbol: string; tint: string } }).appearance.symbol = 'trash'
  const result = await updatePromise
  assert.ok(isUserRaycastStatus(result))
  assert.equal(result.extensionAppearance?.symbol, 'folder.fill')
  assert.equal(calls[2]?.channel, USER_RAYCAST_EXTENSION_APPEARANCE_IPC)
  assert.deepEqual(calls[2]?.input, { id, digest, appearance, previousAppearance: null })
  assert.ok(Object.isFrozen(calls[2]?.input))
})

test('preload rejects malformed requests and extra arguments before invoking IPC', async () => {
  let calls = 0
  const bridge = createLauncherPreloadBridge({ invoke: async () => { calls++; return page() } })
  const runtime = bridge as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>
  const method = (name: string) => runtime[name]!
  await assert.rejects(method('userRaycastSymbolCatalog')({ ...request, extra: true }), /Invalid|catalog/i)
  await assert.rejects(method('userRaycastSymbolCatalog')(request, 'extra'), /invalid|catalog/i)
  await assert.rejects(method('userRaycastSymbolPreview')({ ...appearance, tint: 'bad' }), /Invalid|appearance/i)
  await assert.rejects(method('userRaycastSymbolPreview')(appearance, 'extra'), /invalid|preview/i)
  await assert.rejects(method('userRaycastExtensionAppearanceUpdate')({ id, digest, appearance, previousAppearance: null, extra: true }), /Invalid|appearance/i)
  await assert.rejects(method('userRaycastExtensionAppearanceUpdate')({ id, digest, appearance, previousAppearance: null }, 'extra'), /invalid|icon|appearance/i)
  assert.equal(calls, 0)
})

test('preload rejects echoed request, preview appearance, and mutation identity or value mismatches', async () => {
  let reply: unknown = page({ ...request, query: 'other' })
  const bridge = createLauncherPreloadBridge({ invoke: async () => reply })
  await assert.rejects(bridge.userRaycastSymbolCatalog(request), /catalog|request|confirmation/i)
  reply = { appearance: { symbol: 'star', tint: 'blue' }, imageUrl: url } satisfies UserRaycastSymbolPreview
  await assert.rejects(bridge.userRaycastSymbolPreview(appearance), /preview|appearance|confirmation/i)

  reply = state(appearance, 'c'.repeat(64), digest)
  await assert.rejects(bridge.userRaycastExtensionAppearanceUpdate({ id, digest, appearance, previousAppearance: null }), /confirmation|selection|identity/i)
  reply = state({ symbol: 'star', tint: 'blue' })
  await assert.rejects(bridge.userRaycastExtensionAppearanceUpdate({ id, digest, appearance, previousAppearance: null }), /confirmation|appearance/i)
  reply = { digest, installed: true, enabled: false, hasPrevious: false, selectedId: id, extensionAppearance: undefined }
  await assert.rejects(bridge.userRaycastExtensionAppearanceUpdate({ id, digest, appearance, previousAppearance: null }), /confirmation|state/i)
})

test('preload does not leak private paths from preview transport errors', async () => {
  const bridge = createLauncherPreloadBridge({ invoke: async () => { throw Error('/private/render/worker.js') } })
  await assert.rejects(bridge.userRaycastSymbolPreview(appearance), error => {
    assert.ok(error instanceof Error)
    assert.doesNotMatch(error.message, /private|worker\.js/u)
    return true
  })
})
