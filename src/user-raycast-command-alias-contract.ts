import { snapshotLauncherCommandAliases } from './launcher-command-aliases.ts'

export const USER_RAYCAST_COMMAND_ALIAS_IPC = 'user-raycast:command-alias'

export type UserRaycastCommandAliasUpdate = Readonly<{ id: string; digest: string; command: string; alias: string; previousAlias: string }>
export type UserRaycastCommandAliasSetting = Readonly<{ command: string; title: string; alias: string }>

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

function boundedAlias(value: unknown): value is string {
  if (value === '') return true
  return typeof value === 'string' && snapshotLauncherCommandAliases([{ installationId: 'legacy', command: 'alias', alias: value }]) !== undefined
}

function validSelector(id: unknown, command: unknown): boolean {
  return typeof id === 'string' && (id === 'legacy' || /^[a-f0-9]{64}$/.test(id))
    && typeof command === 'string'
    && snapshotLauncherCommandAliases([{ installationId: id, command, alias: 'x' }]) !== undefined
}

function validTitle(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 512 && value.isWellFormed()
    && !/[\u0000-\u001f\u007f-\u009f]/u.test(value) && new TextEncoder().encode(value).byteLength <= 512
}

export function snapshotUserRaycastCommandAliasUpdate(value: unknown): UserRaycastCommandAliasUpdate | undefined {
  try {
    const record = exactDataRecord(value, ['id', 'digest', 'command', 'alias', 'previousAlias'])
    if (!record || !validSelector(record.id, record.command) || typeof record.digest !== 'string' || !/^[a-f0-9]{64}$/.test(record.digest)
      || !boundedAlias(record.alias) || !boundedAlias(record.previousAlias)) return
    return Object.freeze({
      id: record.id as string,
      digest: record.digest,
      command: record.command as string,
      alias: record.alias,
      previousAlias: record.previousAlias,
    })
  } catch { return }
}

export function isUserRaycastCommandAliasSettings(value: unknown): value is readonly UserRaycastCommandAliasSetting[] {
  try {
    if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > 128
      || Reflect.ownKeys(value).length !== value.length + 1) return false
    const seen = new Set<string>()
    for (let index = 0; index < value.length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(value, index)
      if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return false
      const record = exactDataRecord(descriptor.value, ['command', 'title', 'alias'])
      if (!record || !validSelector('legacy', record.command) || !validTitle(record.title) || !boundedAlias(record.alias)
        || seen.has(record.command as string)) return false
      seen.add(record.command as string)
    }
    return true
  } catch { return false }
}
