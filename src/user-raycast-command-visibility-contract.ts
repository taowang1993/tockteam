export const USER_RAYCAST_COMMAND_VISIBILITY_IPC = 'user-raycast:command-visibility'

export type UserRaycastCommandVisibilityUpdate = Readonly<{
  id: string
  digest: string
  command: string
  visible: boolean
  previousVisible: boolean
}>

export type UserRaycastCommandVisibilitySetting = Readonly<{
  command: string
  title: string
  visible: boolean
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

function validSelector(id: unknown, digest: unknown, command: unknown): boolean {
  return typeof id === 'string' && (id === 'legacy' || DIGEST_PATTERN.test(id))
    && typeof digest === 'string' && DIGEST_PATTERN.test(digest)
    && typeof command === 'string' && COMMAND_PATTERN.test(command)
}

function validTitle(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 512 && value.isWellFormed()
    && !/[\u0000-\u001f\u007f-\u009f]/u.test(value) && new TextEncoder().encode(value).byteLength <= 512
}

export function snapshotUserRaycastCommandVisibilityUpdate(value: unknown): UserRaycastCommandVisibilityUpdate | undefined {
  try {
    const record = exactDataRecord(value, ['id', 'digest', 'command', 'visible', 'previousVisible'])
    if (!record || !validSelector(record.id, record.digest, record.command)
      || typeof record.visible !== 'boolean' || typeof record.previousVisible !== 'boolean') return
    return Object.freeze({
      id: record.id as string,
      digest: record.digest as string,
      command: record.command as string,
      visible: record.visible,
      previousVisible: record.previousVisible,
    })
  } catch { return }
}

export function isUserRaycastCommandVisibilitySettings(value: unknown): value is readonly UserRaycastCommandVisibilitySetting[] {
  try {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > 128) return false
    const ownKeys = Reflect.ownKeys(value)
    if (ownKeys.length !== value.length + 1 || !ownKeys.includes('length')) return false
    for (let index = 0; index < value.length; index++) if (!ownKeys.includes(String(index))) return false

    const seen = new Set<string>()
    for (let index = 0; index < value.length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(value, index)
      if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return false
      const record = exactDataRecord(descriptor.value, ['command', 'title', 'visible'])
      if (!record || typeof record.command !== 'string' || !COMMAND_PATTERN.test(record.command)
        || !validTitle(record.title) || typeof record.visible !== 'boolean' || seen.has(record.command)) return false
      seen.add(record.command)
    }
    return true
  } catch { return false }
}
