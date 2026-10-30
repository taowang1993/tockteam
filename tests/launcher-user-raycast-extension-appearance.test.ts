import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
import { createUserRaycastExtensionAppearance } from '../src/launcher-user-raycast-extension-appearance.ts'
import type { UserRaycastStatus } from '../src/user-raycast-contract.ts'
import type { UserRaycastExtensionAppearanceUpdate } from '../src/user-raycast-extension-appearance-contract.ts'
import type { LauncherExtensionAppearance } from '../src/launcher-extension-appearances.ts'
import type { UserRaycastSymbolCatalogPage, UserRaycastSymbolCatalogRequest, UserRaycastSymbolPreview } from '../src/user-raycast-symbol-picker-contract.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const id = 'legacy', digest = 'a'.repeat(64), imageUrl = 'data:image/png;base64,AAAA'
const appearance = { symbol: 'star', tint: 'blue' as const }
const flush = async () => { for (let i = 0; i < 8; i++) await new Promise<void>(resolve => setImmediate(resolve)) }
function status(extensionAppearance: LauncherExtensionAppearance | null | undefined = null, extra: Record<string, unknown> = {}): UserRaycastStatus {
  return { digest, installed: true, enabled: false, hasPrevious: false, selectedId: id,
    ...(extensionAppearance === undefined ? {} : { extensionAppearance }), ...extra } as UserRaycastStatus
}
function page(request: UserRaycastSymbolCatalogRequest): UserRaycastSymbolCatalogPage {
  return { request, source: 'suggested', categories: [{ id: 'all', title: 'All Symbols' }, { id: 'suggested', title: 'Suggested' }],
    symbols: [{ name: 'star', label: 'Star', categories: ['suggested'] }, { name: 'sparkles', label: 'Sparkles', categories: ['suggested'] }], total: 2, hasMore: false }
}
type FixtureOptions = Readonly<{
  initial?: UserRaycastStatus
  catalog?: (request: UserRaycastSymbolCatalogRequest) => Promise<UserRaycastSymbolCatalogPage>
  preview?: (value: LauncherExtensionAppearance) => Promise<UserRaycastSymbolPreview>
  save?: (request: UserRaycastExtensionAppearanceUpdate) => Promise<UserRaycastStatus>
  reload?: () => Promise<UserRaycastStatus>
}>
function fixture(t: import('node:test').TestContext, options: FixtureOptions = {}) {
  const dom = new JSDOM('<!doctype html><html><body><button id="outside">Outside</button></body></html>'), document = dom.window.document as Document
  const catalogs: UserRaycastSymbolCatalogRequest[] = [], previews: LauncherExtensionAppearance[] = [], saves: UserRaycastExtensionAppearanceUpdate[] = []
  let current = options.initial ?? status()
  const editor = createUserRaycastExtensionAppearance(document, {
    catalog: async request => { catalogs.push(request); return await (options.catalog?.(request) ?? Promise.resolve(page(request))) },
    preview: async value => { previews.push(value); return await (options.preview?.(value) ?? Promise.resolve({ appearance: value, imageUrl })) },
    save: async request => { saves.push(request); current = await (options.save?.(request) ?? Promise.resolve(status(request.appearance))); return current },
    reload: async () => await (options.reload?.() ?? Promise.resolve(current)),
  })
  document.body.append(editor.element)
  editor.update(current, false)
  t.after(() => { editor.dispose(); dom.window.close() })
  const button = (text: string) => [...editor.element.querySelectorAll<HTMLButtonElement>('button')].find(node => node.textContent === text)!
  return { dom, document, editor, catalogs, previews, saves, button, current: () => current }
}

test('disabled installations can browse, preview and save a confirmed icon choice', async t => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  const catalogs: UserRaycastSymbolCatalogRequest[] = [], previews: unknown[] = [], saves: UserRaycastExtensionAppearanceUpdate[] = []
  let confirmed = status()
  const editor = createUserRaycastExtensionAppearance(document, {
    catalog: async request => { catalogs.push(request); return page(request) },
    preview: async value => { previews.push(value); return { appearance: value, imageUrl } },
    save: async request => { saves.push(request); confirmed = status(request.appearance); return confirmed },
    reload: async () => confirmed,
  })
  document.body.append(editor.element)
  t.after(() => { editor.dispose(); dom.window.close() })
  editor.update(status(), false)
  await flush()
  assert.equal(editor.element.hidden, false, 'the disabled installed extension keeps its editor available')
  assert.equal(editor.element.getAttribute('aria-label'), 'Extension Icon')
  assert.ok(editor.element.querySelector<HTMLInputElement>('input[aria-label="Symbol"]'))
  assert.equal(editor.element.querySelectorAll<HTMLButtonElement>('[data-tint]').length, 18)
  assert.ok([...editor.element.querySelectorAll<HTMLButtonElement>('button')].some(button => button.textContent === 'Save Icon'))
  assert.ok(catalogs.length > 0)
  assert.equal(catalogs[0]?.query, '')
  assert.equal(editor.element.querySelectorAll('img').length, 1, 'the widget previews only the selected icon')
  const star = editor.element.querySelector<HTMLButtonElement>('button[data-symbol="star"]')!
  assert.ok(star, editor.element.innerHTML)
  star.click(); await flush()
  assert.deepEqual(previews, [{ symbol: 'star', tint: 'blue' }])
  assert.equal(editor.element.querySelector<HTMLImageElement>('img')?.src, imageUrl)
  const save = [...editor.element.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent === 'Save Icon')!
  assert.equal(save.disabled, false)
  save.focus(); save.click(); await flush()
  assert.deepEqual(saves, [{ id, digest, appearance, previousAppearance: null }])
  assert.equal(editor.element.querySelector<HTMLButtonElement>('button[data-symbol="star"]')?.getAttribute('aria-pressed'), 'true')
})

test('an external appearance change blocks a stale save while retaining the local draft', async t => {
  const remote = { symbol: 'sparkles', tint: 'green' as const }
  const f = fixture(t, { reload: async () => status(remote) })
  await flush()
  f.editor.element.querySelector<HTMLButtonElement>('[data-symbol="star"]')!.click(); await flush()
  f.editor.update(status(remote), false)
  assert.equal(f.button('Save Icon').disabled, true, 'a changed confirmed baseline requires a fresh reload')
  assert.equal(f.editor.element.querySelector('[data-symbol="star"]')?.getAttribute('aria-pressed'), 'true')
  assert.equal(f.button('Reload Details').hidden, false)
  f.button('Reload Details').click(); await flush()
  assert.equal(f.button('Save Icon').disabled, false)
  f.button('Save Icon').click(); await flush()
  assert.deepEqual(f.saves[0]?.previousAppearance, remote)
  assert.deepEqual(f.saves[0]?.appearance, appearance)
})

test('disconnected controls cannot start new catalog or preview requests', async t => {
  const f = fixture(t)
  await flush()
  const count = f.catalogs.length
  f.editor.element.remove()
  const search = f.editor.element.querySelector<HTMLInputElement>('input[aria-label="Symbol"]')!
  search.value = 'star'; search.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  await new Promise(resolve => setTimeout(resolve, 180)); await flush()
  assert.equal(f.catalogs.length, count)
  f.editor.element.querySelector<HTMLButtonElement>('[data-symbol="star"]')!.click(); await flush()
  assert.deepEqual(f.previews, [])
})

test('a blocked editor starts no new preview or catalog work until it becomes available', async t => {
  const f = fixture(t)
  await flush()
  const count = f.catalogs.length
  f.editor.update(status(), true)
  f.editor.element.querySelector<HTMLButtonElement>('[data-symbol="star"]')!.click()
  const search = f.editor.element.querySelector<HTMLInputElement>('input[aria-label="Symbol"]')!
  search.value = 'star'; search.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  await new Promise(resolve => setTimeout(resolve, 180)); await flush()
  assert.deepEqual(f.previews, [])
  assert.equal(f.catalogs.length, count)
  f.editor.update(status(), false)
  f.editor.element.querySelector<HTMLButtonElement>('[data-symbol="star"]')!.click(); await flush()
  assert.equal(f.previews.length, 1)
})

test('a new identity defers its initial catalog and saved preview until the manager unblocks', async t => {
  let managerBusy = false
  const f = fixture(t, { catalog: async request => { if (managerBusy) throw Error('Manager is busy'); return page(request) } })
  await flush()
  const catalogCount = f.catalogs.length, previewCount = f.previews.length
  const next = status(appearance, { selectedId: 'b'.repeat(64), digest: 'c'.repeat(64) })
  managerBusy = true; f.editor.update(next, true); await flush()
  assert.equal(f.catalogs.length, catalogCount)
  assert.equal(f.previews.length, previewCount)
  managerBusy = false; f.editor.update(next, false); await flush()
  assert.equal(f.catalogs.length, catalogCount + 1)
  assert.equal(f.previews.length, previewCount + 1)
  assert.ok(f.editor.element.querySelector('[data-symbol="star"]'))
})

test('an empty catalog page has an understandable result label', async t => {
  const f = fixture(t, { catalog: async request => ({ ...page(request), symbols: [], total: 0 }) })
  await flush()
  assert.match(f.editor.element.textContent ?? '', /No Symbols Found/u)
  assert.doesNotMatch(f.editor.element.textContent ?? '', /1–0/u)
})

test('a query change retires the old catalog response before the debounce delay ends', async t => {
  const first = Promise.withResolvers<UserRaycastSymbolCatalogPage>()
  const f = fixture(t, { catalog: request => request.query === '' ? first.promise : Promise.resolve(page(request)) })
  await flush()
  const search = f.editor.element.querySelector<HTMLInputElement>('input[aria-label="Symbol"]')!
  search.value = 'star'; search.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  first.resolve(page({ query: '', category: 'suggested', offset: 0 })); await flush()
  assert.equal(f.editor.element.querySelectorAll('[data-symbol]').length, 0, 'the old query cannot repopulate the list during debounce')
  await new Promise(resolve => setTimeout(resolve, 180)); await flush()
  assert.equal(f.catalogs.at(-1)?.query, 'star')
  assert.ok(f.editor.element.querySelector('[data-symbol="star"]'))
})

test('an unavailable preview is retried only for an explicit choice rather than unrelated state repaints', async t => {
  const f = fixture(t, { preview: async () => { throw Error('Unavailable') } })
  await flush()
  f.editor.element.querySelector<HTMLButtonElement>('[data-symbol="star"]')!.click(); await flush()
  assert.equal(f.previews.length, 1)
  f.editor.update(status(), false); await flush()
  f.editor.update(status(), false); await flush()
  assert.equal(f.previews.length, 1)
  f.editor.element.querySelector<HTMLButtonElement>('[data-symbol="star"]')!.click(); await flush()
  assert.equal(f.previews.length, 2, 'an explicit user choice can retry the failed preview')
})

test('queued save and reload operations do not dispatch after their editor is detached or hidden', async t => {
  const saving = fixture(t)
  await flush()
  saving.editor.element.querySelector<HTMLButtonElement>('[data-symbol="star"]')!.click(); await flush()
  saving.button('Save Icon').click()
  saving.editor.element.remove()
  await flush()
  assert.deepEqual(saving.saves, [])

  let reloads = 0
  const unavailable: Record<string, unknown> = { ...status(), extensionAppearanceError: 'Details are unavailable.' }
  delete unavailable.extensionAppearance
  const reloading = fixture(t, { initial: unavailable as UserRaycastStatus, reload: async () => { reloads++; return status() } })
  reloading.button('Reload Details').click()
  const hidden = reloading.document.createElement('div')
  hidden.hidden = true; reloading.document.body.append(hidden); hidden.append(reloading.editor.element)
  await flush()
  assert.equal(reloads, 0)
})

test('Use Original skips preview and saves an exact reset, while a new unsaved draft can cancel locally', async t => {
  const saved = { symbol: 'sparkles', tint: 'green' as const }
  const f = fixture(t, { initial: status(saved) })
  await flush()
  const previewsBeforeReset = f.previews.length
  const original = f.button('Use Original')
  assert.equal(original.disabled, false)
  original.click(); await flush()
  assert.deepEqual(f.saves, [{ id, digest, appearance: null, previousAppearance: saved }])
  assert.equal(f.previews.length, previewsBeforeReset, 'reset does not request a generated preview')

  const cancelDraft = fixture(t)
  await flush()
  cancelDraft.editor.element.querySelector<HTMLButtonElement>('button[data-symbol="star"]')!.click(); await flush()
  const before = cancelDraft.previews.length
  cancelDraft.button('Use Original').click(); await flush()
  assert.deepEqual(cancelDraft.saves, [], 'an unsaved draft over the original state cancels locally')
  assert.equal(cancelDraft.previews.length, before)
  assert.equal(cancelDraft.button('Save Icon').disabled, true)
})

test('a newer color preview wins while older preview work is pending', async t => {
  const gates = new Map<string, ReturnType<typeof Promise.withResolvers<UserRaycastSymbolPreview>>>()
  const f = fixture(t, { preview: value => {
    const gate = Promise.withResolvers<UserRaycastSymbolPreview>(); gates.set(value.tint, gate); return gate.promise
  } })
  await flush()
  f.editor.element.querySelector<HTMLButtonElement>('button[data-symbol="star"]')!.click()
  await flush()
  const pink = f.editor.element.querySelector<HTMLButtonElement>('button[data-tint="pink"]')!
  pink.click(); await flush()
  assert.deepEqual(f.previews.map(value => value.tint), ['blue', 'pink'])
  gates.get('blue')!.resolve({ appearance: { symbol: 'star', tint: 'blue' }, imageUrl })
  await flush()
  assert.equal(f.button('Save Icon').disabled, true, 'a stale preview cannot enable the current draft')
  gates.get('pink')!.resolve({ appearance: { symbol: 'star', tint: 'pink' }, imageUrl })
  await flush()
  assert.equal(f.button('Save Icon').disabled, false)
  assert.equal(f.editor.element.querySelector<HTMLImageElement>('img')?.src, imageUrl)
})

test('search debounce and bounded catalog pages retain the requested category and offset', async t => {
  const requests: UserRaycastSymbolCatalogRequest[] = []
  const f = fixture(t, { catalog: async request => {
    requests.push(request)
    const total = 40, count = Math.min(32, total - request.offset)
    const symbols = Array.from({ length: count }, (_, index) => ({ name: `symbol${request.offset + index}`, label: `Symbol ${request.offset + index}`, categories: ['all'] }))
    return { request, source: 'suggested', categories: [{ id: 'all', title: 'All Symbols' }, { id: 'suggested', title: 'Suggested' }], symbols, total, hasMore: request.offset + count < total }
  } })
  await flush()
  assert.equal(f.editor.element.querySelectorAll('li').length, 32)
  f.button('Next Symbols').click(); await flush()
  assert.equal(requests.at(-1)?.offset, 32)
  assert.equal(f.editor.element.querySelectorAll('li').length, 8)
  assert.equal(f.button('Previous Symbols').disabled, false)

  const search = f.editor.element.querySelector<HTMLInputElement>('input[aria-label="Symbol"]')!
  const countBefore = requests.length
  search.value = 'sta'; search.dispatchEvent(new f.dom.window.Event('input'))
  search.value = 'star'; search.dispatchEvent(new f.dom.window.Event('input'))
  await new Promise(resolve => setTimeout(resolve, 180)); await flush()
  assert.equal(requests.length, countBefore + 1)
  assert.deepEqual(requests.at(-1), { query: 'star', category: 'suggested', offset: 0 })
})

test('identity changes retire a late catalog reply and initialize a clean draft for the new digest', async t => {
  const first = Promise.withResolvers<UserRaycastSymbolCatalogPage>()
  let calls = 0
  const f = fixture(t, { catalog: request => { if (calls++ === 0) return first.promise; return Promise.resolve({ ...page(request), symbols: [{ name: 'sparkles', label: 'Sparkles', categories: ['suggested'] }], total: 1 }) } })
  await flush()
  const nextId = 'b'.repeat(64), nextDigest = 'c'.repeat(64)
  f.editor.update({ ...status(null), selectedId: nextId, digest: nextDigest }, false)
  await flush()
  first.resolve(page({ query: '', category: 'suggested', offset: 0 })); await flush()
  const symbols = [...f.editor.element.querySelectorAll<HTMLButtonElement>('button[data-symbol]')]
  assert.deepEqual(symbols.map(button => button.dataset.symbol), ['sparkles'])
  assert.equal(f.saves.length, 0)
})

test('temporary metadata loss preserves the draft and requires an explicit confirmed reload before save', async t => {
  let reloadCalls = 0
  const f = fixture(t, { reload: async () => { reloadCalls++; return status(null) } })
  await flush()
  f.editor.element.querySelector<HTMLButtonElement>('button[data-symbol="star"]')!.click(); await flush()
  f.editor.update(status(undefined, { extensionAppearanceError: 'Extension icon choices could not be read.' }), false)
  assert.equal(f.button('Save Icon').disabled, true)
  assert.ok([...f.editor.element.querySelectorAll<HTMLButtonElement>('button')].some(button => button.textContent === 'Reload Details' && !button.hidden))
  assert.equal(f.editor.element.querySelector<HTMLButtonElement>('button[data-symbol="star"]')?.getAttribute('aria-pressed'), 'true')
  f.button('Reload Details').click(); await flush()
  assert.equal(reloadCalls, 1)
  assert.equal(f.button('Save Icon').disabled, false, 'successful exact reload retains the draft and fresh CAS baseline')
  f.button('Save Icon').click(); await flush()
  assert.equal(f.saves[0]?.previousAppearance, null)
})

test('uncertain save cannot retry until an explicit reload confirms metadata', async t => {
  let reloadCalls = 0
  const f = fixture(t, { save: async () => { throw Error('/private/worker/path') }, reload: async () => { reloadCalls++; return status(null) } })
  await flush()
  f.editor.element.querySelector<HTMLButtonElement>('button[data-symbol="star"]')!.click(); await flush()
  f.button('Save Icon').click(); await flush()
  assert.equal(f.saves.length, 1)
  assert.equal(f.button('Save Icon').disabled, true)
  f.editor.update(status(), false)
  assert.equal(f.button('Save Icon').disabled, true, 'a later state object is not proof of a successful reload')
  assert.match(f.editor.element.textContent ?? '', /Reload details before trying again/u)
  f.button('Reload Details').click(); await flush()
  assert.equal(reloadCalls, 1)
  assert.equal(f.button('Save Icon').disabled, false)
})

test('blocked updates retain controls and values, and completion does not steal newer focus', async t => {
  const gate = Promise.withResolvers<UserRaycastStatus>()
  const f = fixture(t, { save: async () => await gate.promise })
  await flush()
  const search = f.editor.element.querySelector<HTMLInputElement>('input[aria-label="Symbol"]')!
  const swatch = f.editor.element.querySelector<HTMLButtonElement>('button[data-tint="blue"]')!
  f.editor.element.querySelector<HTMLButtonElement>('button[data-symbol="star"]')!.click(); await flush()
  const save = f.button('Save Icon'), symbolList = f.editor.element.querySelector('ul')!
  save.focus(); save.click(); await flush()
  f.editor.update(status(), true)
  assert.equal(f.editor.element.querySelector('ul'), symbolList)
  assert.equal(f.editor.element.querySelector('input[aria-label="Symbol"]'), search)
  assert.equal(f.editor.element.querySelector('button[data-tint="blue"]'), swatch)
  assert.equal(save.disabled, true)
  const outside = f.document.querySelector<HTMLButtonElement>('#outside')!
  outside.focus()
  gate.resolve(status(appearance)); await flush()
  assert.equal(f.document.activeElement, outside)
})

test('same-identity refreshes do not replace a dirty draft, and disposed editors ignore late callbacks', async t => {
  const gate = Promise.withResolvers<UserRaycastSymbolPreview>()
  const f = fixture(t, { preview: async () => await gate.promise })
  await flush()
  f.editor.element.querySelector<HTMLButtonElement>('button[data-symbol="star"]')!.click()
  await flush()
  const originalDraft = f.editor.element.querySelector<HTMLButtonElement>('button[data-symbol="star"]')!
  f.editor.update(status({ symbol: 'sparkles', tint: 'pink' }), false)
  assert.equal(f.editor.element.querySelector('button[data-symbol="star"]'), originalDraft)
  assert.equal(originalDraft.getAttribute('aria-pressed'), 'true')
  const button = f.button('Save Icon')
  f.editor.dispose()
  gate.resolve({ appearance: { symbol: 'star', tint: 'blue' }, imageUrl }); await flush()
  assert.equal(f.previews.length, 1)
  assert.equal(f.saves.length, 0)
  assert.equal(f.document.body.contains(button), false)
})

test('older finite states hide an unsupported editor until metadata is explicitly reported', async t => {
  const legacyStatus: Record<string, unknown> = { ...status() }
  delete legacyStatus.extensionAppearance
  const unsupported = fixture(t, { initial: legacyStatus as UserRaycastStatus })
  assert.equal(unsupported.editor.element.hidden, true)
  assert.equal(unsupported.catalogs.length, 0)
  unsupported.editor.update(status(undefined, { extensionAppearanceError: 'Appearance metadata could not be read.' }), false)
  assert.equal(unsupported.editor.element.hidden, false)
  assert.equal(unsupported.button('Reload Details').hidden, false)
})

test('unconfirmed save and failed reload remain uncertain until exact identity metadata is returned', async t => {
  const otherId = 'b'.repeat(64)
  let reloadCalls = 0
  const f = fixture(t, {
    save: async () => status({ symbol: 'sparkles', tint: 'pink' }),
    reload: async () => { reloadCalls++; return { ...status(null), selectedId: otherId } },
  })
  await flush()
  f.editor.element.querySelector<HTMLButtonElement>('button[data-symbol="star"]')!.click(); await flush()
  f.button('Save Icon').click(); await flush()
  assert.equal(f.button('Save Icon').disabled, true, 'mismatched appearance confirmation is uncertain')
  f.button('Reload Details').click(); await flush()
  assert.equal(reloadCalls, 1)
  assert.equal(f.button('Save Icon').disabled, true, 'a mismatched reload cannot clear uncertainty')
  assert.match(f.editor.element.textContent ?? '', /could not be confirmed/u)
})

test('an identity change before save dispatch retires the queued callback', async t => {
  const f = fixture(t)
  await flush()
  f.editor.element.querySelector<HTMLButtonElement>('button[data-symbol="star"]')!.click(); await flush()
  f.button('Save Icon').click()
  f.editor.update({ ...status(null), selectedId: 'c'.repeat(64), digest: 'd'.repeat(64) }, false)
  await flush()
  assert.deepEqual(f.saves, [])
  assert.equal(f.button('Save Icon').disabled, true)
})

test('focused own mutation restores focus after a blur but does not override a newer focus target', async t => {
  const gate = Promise.withResolvers<UserRaycastStatus>()
  const f = fixture(t, { save: async () => await gate.promise })
  await flush()
  f.editor.element.querySelector<HTMLButtonElement>('button[data-symbol="star"]')!.click(); await flush()
  const save = f.button('Save Icon')
  save.focus(); save.click(); await flush()
  ;(f.document.activeElement as HTMLElement).blur()
  gate.resolve(status(appearance)); await flush()
  assert.equal(f.document.activeElement, f.editor.element.querySelector('input[aria-label="Symbol"]'), 'confirmed saves move focus to an enabled control')
})
