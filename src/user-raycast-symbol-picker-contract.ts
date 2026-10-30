import { snapshotLauncherExtensionAppearance, type LauncherExtensionAppearance } from './launcher-extension-appearances.ts'

export const USER_RAYCAST_SYMBOL_PICKER_IPC = Object.freeze({
  catalog: 'user-raycast:symbol-catalog',
  preview: 'user-raycast:symbol-preview',
})

export type UserRaycastSymbolCatalogRequest = Readonly<{ query: string; category: string; offset: number }>
export type UserRaycastSymbolCatalogCategory = Readonly<{ id: string; title: string }>
export type UserRaycastSymbolCatalogRow = Readonly<{ name: string; label: string; categories: readonly string[] }>
export type UserRaycastSymbolCatalogPage = Readonly<{
  request: UserRaycastSymbolCatalogRequest
  source: 'system' | 'suggested'
  categories: readonly UserRaycastSymbolCatalogCategory[]
  symbols: readonly UserRaycastSymbolCatalogRow[]
  total: number
  hasMore: boolean
}>
export type UserRaycastSymbolPreview = Readonly<{ appearance: LauncherExtensionAppearance; imageUrl: string }>

const CATEGORY = /^[a-z][a-z0-9_-]{0,63}$/u
const SYMBOL = /^[a-z0-9][a-z0-9.]{0,127}$/u
const PNG_PREFIX = 'data:image/png;base64,'
const BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/u
const MAX_OFFSET = 16_384
const MAX_PREVIEW_URL_LENGTH = 87_500

function exactRecord(value: unknown, keys: readonly string[]): Record<string, unknown> | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)
    || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return
  const ownKeys = Reflect.ownKeys(value)
  if (ownKeys.length !== keys.length || keys.some(key => !ownKeys.includes(key))) return
  const result: Record<string, unknown> = Object.create(null) as Record<string, unknown>
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return
    result[key] = descriptor.value
  }
  return result
}

function denseArray(value: unknown, maximum: number): unknown[] | undefined {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > maximum) return
  const keys = Reflect.ownKeys(value)
  if (keys.length !== value.length + 1 || !keys.includes('length')) return
  const result: unknown[] = []
  for (let index = 0; index < value.length; index++) {
    if (!keys.includes(String(index))) return
    const descriptor = Object.getOwnPropertyDescriptor(value, index)
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return
    result.push(descriptor.value)
  }
  return result
}

function boundedText(value: unknown, maximum: number, nonempty = true): value is string {
  if (typeof value !== 'string' || (nonempty && value.length === 0) || value.length > maximum || !value.isWellFormed()) return false
  if (/[\u0000-\u001f\u007f-\u009f]/u.test(value)) return false
  return new TextEncoder().encode(value).byteLength <= 512
}

export function snapshotUserRaycastSymbolCatalogRequest(value: unknown): UserRaycastSymbolCatalogRequest | undefined {
  try {
    const record = exactRecord(value, ['query', 'category', 'offset'])
    if (!record || !boundedText(record.query, 128, false) || typeof record.category !== 'string' || !CATEGORY.test(record.category)
      || !Number.isSafeInteger(record.offset) || (record.offset as number) < 0 || (record.offset as number) > MAX_OFFSET) return
    return Object.freeze({ query: record.query as string, category: record.category as string, offset: record.offset as number })
  } catch { return }
}

export function snapshotUserRaycastSymbolCatalogPage(value: unknown): UserRaycastSymbolCatalogPage | undefined {
  try {
    const record = exactRecord(value, ['request', 'source', 'categories', 'symbols', 'total', 'hasMore'])
    if (!record) return
    const request = snapshotUserRaycastSymbolCatalogRequest(record.request)
    if (!request || (record.source !== 'system' && record.source !== 'suggested')
      || !Number.isSafeInteger(record.total) || (record.total as number) < 0 || (record.total as number) > MAX_OFFSET
      || typeof record.hasMore !== 'boolean') return
    const rawCategories = denseArray(record.categories, 256), rawSymbols = denseArray(record.symbols, 32)
    if (!rawCategories || rawCategories.length < 1 || !rawSymbols) return
    const categories: UserRaycastSymbolCatalogCategory[] = [], categoryIds = new Set<string>()
    for (const value of rawCategories) {
      const category = exactRecord(value, ['id', 'title'])
      if (!category || typeof category.id !== 'string' || !CATEGORY.test(category.id) || categoryIds.has(category.id)
        || !boundedText(category.title, 512)) return
      categoryIds.add(category.id)
      categories.push(Object.freeze({ id: category.id, title: category.title as string }))
    }
    if (!categoryIds.has(request.category)) return
    const symbols: UserRaycastSymbolCatalogRow[] = [], names = new Set<string>()
    for (const value of rawSymbols) {
      const row = exactRecord(value, ['name', 'label', 'categories'])
      if (!row || typeof row.name !== 'string' || !SYMBOL.test(row.name) || names.has(row.name) || !boundedText(row.label, 512)) return
      const rawRowCategories = denseArray(row.categories, 33)
      if (!rawRowCategories) return
      const rowCategories: string[] = [], seen = new Set<string>()
      for (const category of rawRowCategories) {
        if (typeof category !== 'string' || !CATEGORY.test(category) || !categoryIds.has(category) || seen.has(category)) return
        seen.add(category); rowCategories.push(category)
      }
      names.add(row.name)
      symbols.push(Object.freeze({ name: row.name, label: row.label as string, categories: Object.freeze(rowCategories) }))
    }
    const total = record.total as number
    if (symbols.length !== Math.min(32, Math.max(0, total - request.offset))
      || record.hasMore !== (request.offset + symbols.length < total)) return
    return Object.freeze({ request, source: record.source, categories: Object.freeze(categories), symbols: Object.freeze(symbols), total, hasMore: record.hasMore })
  } catch { return }
}

export function snapshotUserRaycastSymbolPreview(value: unknown): UserRaycastSymbolPreview | undefined {
  try {
    const record = exactRecord(value, ['appearance', 'imageUrl'])
    if (!record) return
    const appearance = snapshotLauncherExtensionAppearance(record.appearance)
    const imageUrl = record.imageUrl
    if (!appearance || typeof imageUrl !== 'string' || imageUrl.length > MAX_PREVIEW_URL_LENGTH || !imageUrl.startsWith(PNG_PREFIX)) return
    const encoded = imageUrl.slice(PNG_PREFIX.length)
    if (encoded.length === 0 || encoded.length % 4 !== 0 || !BASE64.test(encoded)) return
    return Object.freeze({ appearance, imageUrl })
  } catch { return }
}
