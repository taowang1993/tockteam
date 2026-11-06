export const LAUNCHER_EXTENSION_APPEARANCES_SETTING = 'searchEngine.extensionAppearances'
export const MAX_LAUNCHER_EXTENSION_APPEARANCES = 128

const tintRows = [
  ['slate', 'Slate', '#475569'], ['gray', 'Gray', '#4b5563'], ['zinc', 'Zinc', '#52525b'], ['brown', 'Brown', '#92400e'],
  ['red', 'Red', '#dc2626'], ['orange', 'Orange', '#c2410c'], ['amber', 'Amber', '#b45309'], ['yellow', 'Yellow', '#a16207'],
  ['lime', 'Lime', '#4d7c0f'], ['green', 'Green', '#15803d'], ['mint', 'Mint', '#047857'], ['teal', 'Teal', '#0f766e'],
  ['cyan', 'Cyan', '#0e7490'], ['blue', 'Blue', '#2563eb'], ['indigo', 'Indigo', '#4f46e5'], ['violet', 'Violet', '#7c3aed'],
  ['purple', 'Purple', '#9333ea'], ['pink', 'Pink', '#be185d'],
] as const

export type LauncherExtensionTintId = typeof tintRows[number][0]
export type LauncherExtensionAppearance = Readonly<{ symbol: string; tint: LauncherExtensionTintId }>
export type LauncherExtensionAppearanceSetting = LauncherExtensionAppearance & Readonly<{ installationId: string }>
export const LAUNCHER_EXTENSION_TINTS = /* @__PURE__ */ Object.freeze(/* @__PURE__ */ tintRows.map(([id, label, color]) => Object.freeze({ id, label, color })))

const tintIds: ReadonlySet<string> = /* @__PURE__ */ new Set(/* @__PURE__ */ tintRows.map(([id]) => id))
const SYMBOL_PATTERN = /^[a-z0-9][a-z0-9.]{0,127}$/u
const INSTALLATION_PATTERN = /^(?:legacy|[a-f0-9]{64})$/u

function exactDataRecord(value: unknown, keys: readonly string[]): Record<string, unknown> | undefined {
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

export function snapshotLauncherExtensionAppearance(value: unknown): LauncherExtensionAppearance | undefined {
  try {
    const record = exactDataRecord(value, ['symbol', 'tint'])
    if (!record || typeof record.symbol !== 'string' || !SYMBOL_PATTERN.test(record.symbol)
      || typeof record.tint !== 'string' || !tintIds.has(record.tint)) return
    return Object.freeze({ symbol: record.symbol, tint: record.tint as LauncherExtensionTintId })
  } catch { return }
}

export function snapshotLauncherExtensionAppearances(value: unknown): readonly LauncherExtensionAppearanceSetting[] | undefined {
  try {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > MAX_LAUNCHER_EXTENSION_APPEARANCES) return
    const keys = Reflect.ownKeys(value)
    if (keys.length !== value.length + 1 || !keys.includes('length')) return
    const result: LauncherExtensionAppearanceSetting[] = [], seen = new Set<string>()
    for (let index = 0; index < value.length; index++) {
      if (!keys.includes(String(index))) return
      const descriptor = Object.getOwnPropertyDescriptor(value, index)
      if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return
      const record = exactDataRecord(descriptor.value, ['installationId', 'symbol', 'tint'])
      if (!record || typeof record.installationId !== 'string' || !INSTALLATION_PATTERN.test(record.installationId)
        || typeof record.symbol !== 'string' || !SYMBOL_PATTERN.test(record.symbol)
        || typeof record.tint !== 'string' || !tintIds.has(record.tint) || seen.has(record.installationId)) return
      seen.add(record.installationId)
      result.push(Object.freeze({ installationId: record.installationId, symbol: record.symbol, tint: record.tint as LauncherExtensionTintId }))
    }
    return Object.freeze(result)
  } catch { return }
}
