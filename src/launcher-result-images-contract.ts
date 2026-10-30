export const LAUNCHER_RESULT_IMAGES_IPC = 'tocklauncher:result-images'
export type LauncherResultImageItem = Readonly<{ id: string; imageKey?: string; asset?: number }>
export type LauncherResultImagePatch = Readonly<{ resultSetId: string; assets: readonly string[]; items: readonly LauncherResultImageItem[] }>

const RESULT_SET_ID = /^launcher-results:[1-9][0-9]{0,46}$/u
const ITEM_ID = /^user-raycast(?:-fallback)?:(?:legacy|[a-f0-9]{64}):[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/u
const IMAGE_KEY = /^[a-z][a-z0-9-]{0,63}$/u
const PNG_PREFIX = 'data:image/png;base64,'
const PNG_BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/u
const MAX_ASSETS = 128
const MAX_ITEMS = 200
const MAX_ASSET_CHARACTERS = 87_500
const MAX_TOTAL_ASSET_CHARACTERS = 16 * 1024 * 1024

function exactRecord(value: unknown, allowedKeys: readonly string[], requiredKeys: readonly string[]): Record<string, unknown> | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)
    || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return
  const keys = Reflect.ownKeys(value)
  if (keys.some(key => typeof key !== 'string' || !allowedKeys.includes(key))
    || requiredKeys.some(key => !keys.includes(key))) return
  const result: Record<string, unknown> = Object.create(null) as Record<string, unknown>
  for (const key of keys as string[]) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return
    result[key] = descriptor.value
  }
  return result
}

function denseArray(value: unknown, maxLength: number): unknown[] | undefined {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > maxLength) return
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

function validPNGDataURL(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > MAX_ASSET_CHARACTERS || !value.startsWith(PNG_PREFIX)) return false
  const payload = value.slice(PNG_PREFIX.length)
  return payload.length > 0 && payload.length % 4 === 0 && PNG_BASE64.test(payload)
}

/** Transport shape and URL syntax only; the Host validates pixels before publication. */
export function snapshotLauncherResultImagePatch(value: unknown): LauncherResultImagePatch | undefined {
  try {
    const patch = exactRecord(value, ['resultSetId', 'assets', 'items'], ['resultSetId', 'assets', 'items'])
    if (!patch || typeof patch.resultSetId !== 'string' || patch.resultSetId.length > 64 || !RESULT_SET_ID.test(patch.resultSetId)) return
    const rawAssets = denseArray(patch.assets, MAX_ASSETS), rawItems = denseArray(patch.items, MAX_ITEMS)
    if (!rawAssets || !rawItems) return
    let totalCharacters = 0
    const assets: string[] = []
    const seenAssets = new Set<string>()
    for (const candidate of rawAssets) {
      if (!validPNGDataURL(candidate) || seenAssets.has(candidate)) return
      totalCharacters += candidate.length
      if (totalCharacters > MAX_TOTAL_ASSET_CHARACTERS) return
      seenAssets.add(candidate)
      assets.push(candidate)
    }
    const seenIds = new Set<string>(), items: LauncherResultImageItem[] = []
    for (const candidate of rawItems) {
      const row = exactRecord(candidate, ['id', 'imageKey', 'asset'], ['id'])
      if (!row || typeof row.id !== 'string' || !ITEM_ID.test(row.id) || seenIds.has(row.id)) return
      if (Object.hasOwn(row, 'imageKey') && (typeof row.imageKey !== 'string' || !IMAGE_KEY.test(row.imageKey))) return
      if (Object.hasOwn(row, 'asset') && (!Number.isSafeInteger(row.asset) || (row.asset as number) < 0 || (row.asset as number) >= assets.length)) return
      seenIds.add(row.id)
      items.push(Object.freeze({ id: row.id, ...(Object.hasOwn(row, 'imageKey') ? { imageKey: row.imageKey as string } : {}), ...(Object.hasOwn(row, 'asset') ? { asset: row.asset as number } : {}) }))
    }
    return Object.freeze({ resultSetId: patch.resultSetId, assets: Object.freeze(assets), items: Object.freeze(items) })
  } catch { return }
}
