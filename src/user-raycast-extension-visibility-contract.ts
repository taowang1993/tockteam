export const USER_RAYCAST_EXTENSION_VISIBILITY_IPC = 'user-raycast:extension-visibility'

export type UserRaycastExtensionVisibilityUpdate = Readonly<{
  id: string
  digest: string
  visible: boolean
  previousVisibility: readonly Readonly<{ command: string; visible: boolean }>[]
}>

const COMMAND_PATTERN = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/u
const DIGEST_PATTERN = /^[a-f0-9]{64}$/u

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    && [Object.prototype, null].includes(Object.getPrototypeOf(value))
}

function exactDataRecord(value: unknown, keys: readonly string[]): Record<string, unknown> | undefined {
  if (!isRecord(value)) return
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

function validSelector(id: unknown, digest: unknown): boolean {
  return typeof id === 'string' && (id === 'legacy' || DIGEST_PATTERN.test(id))
    && typeof digest === 'string' && DIGEST_PATTERN.test(digest)
}

function snapshotPreviousVisibility(value: unknown): UserRaycastExtensionVisibilityUpdate['previousVisibility'] | undefined {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length < 1 || value.length > 128) return
  const ownKeys = Reflect.ownKeys(value)
  if (ownKeys.length !== value.length + 1 || !ownKeys.includes('length')) return
  for (let index = 0; index < value.length; index++) if (!ownKeys.includes(String(index))) return

  const seen = new Set<string>()
  const rows: Readonly<{ command: string; visible: boolean }>[] = []
  for (let index = 0; index < value.length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, index)
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return
    const row = exactDataRecord(descriptor.value, ['command', 'visible'])
    if (!row || typeof row.command !== 'string' || !COMMAND_PATTERN.test(row.command)
      || typeof row.visible !== 'boolean' || seen.has(row.command)) return
    seen.add(row.command)
    rows.push(Object.freeze({ command: row.command, visible: row.visible }))
  }
  return Object.freeze(rows)
}

export function snapshotUserRaycastExtensionVisibilityUpdate(value: unknown): UserRaycastExtensionVisibilityUpdate | undefined {
  try {
    const record = exactDataRecord(value, ['id', 'digest', 'visible', 'previousVisibility'])
    if (!record || !validSelector(record.id, record.digest) || typeof record.visible !== 'boolean') return
    const previousVisibility = snapshotPreviousVisibility(record.previousVisibility)
    if (!previousVisibility) return
    return Object.freeze({
      id: record.id as string,
      digest: record.digest as string,
      visible: record.visible,
      previousVisibility,
    })
  } catch { return }
}
