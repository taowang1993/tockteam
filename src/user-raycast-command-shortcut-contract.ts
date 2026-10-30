import { normalizeLauncherCommandAccelerator } from './launcher-command-shortcuts.ts'

export const USER_RAYCAST_COMMAND_SHORTCUT_IPC = 'user-raycast:command-shortcut'

export type UserRaycastCommandShortcutUpdate = Readonly<{
  id: string
  digest: string
  command: string
  accelerator: string
  previousAccelerator: string
}>

export type UserRaycastCommandShortcutSetting = Readonly<{
  command: string
  title: string
  accelerator: string
  canAssign: boolean
  status?: 'unassigned' | 'registered' | 'unavailable' | 'inactive' | 'paused'
}>

const COMMAND = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/u
const DIGEST = /^[a-f0-9]{64}$/u
const STATUSES = new Set(['unassigned', 'registered', 'unavailable', 'inactive', 'paused'])

function exactRecord(value: unknown, keys: readonly string[]): Record<string, unknown> | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) return
  const ownKeys = Reflect.ownKeys(value)
  if (ownKeys.length !== keys.length || ownKeys.some(key => typeof key !== 'string') || keys.some(key => !ownKeys.includes(key))) return
  const result: Record<string, unknown> = Object.create(null) as Record<string, unknown>
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return
    result[key] = descriptor.value
  }
  return result
}

function validAccelerator(value: unknown, allowEmpty: boolean): value is string {
  return typeof value === 'string' && (allowEmpty && value === '' || normalizeLauncherCommandAccelerator(value) === value)
}

function validTitle(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 512 && value.isWellFormed()
    && !/[\u0000-\u001f\u007f-\u009f]/u.test(value) && new TextEncoder().encode(value).byteLength <= 512
}

function exactArray(value: unknown, maximum: number): value is unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > maximum) return false
  const keys = Reflect.ownKeys(value)
  if (keys.length !== value.length + 1 || !keys.includes('length')) return false
  for (let index = 0; index < value.length; index++) if (!keys.includes(String(index))) return false
  return true
}

export function snapshotUserRaycastCommandShortcutUpdate(value: unknown): UserRaycastCommandShortcutUpdate | undefined {
  try {
    const row = exactRecord(value, ['id', 'digest', 'command', 'accelerator', 'previousAccelerator'])
    if (!row || typeof row.id !== 'string' || !(row.id === 'legacy' || DIGEST.test(row.id))
      || typeof row.digest !== 'string' || !DIGEST.test(row.digest)
      || typeof row.command !== 'string' || !COMMAND.test(row.command)
      || !validAccelerator(row.accelerator, true) || !validAccelerator(row.previousAccelerator, true)) return
    return Object.freeze({ id: row.id, digest: row.digest, command: row.command,
      accelerator: row.accelerator, previousAccelerator: row.previousAccelerator })
  } catch { return }
}

export function snapshotUserRaycastCommandShortcutSettings(value: unknown): readonly UserRaycastCommandShortcutSetting[] | undefined {
  try {
    if (!exactArray(value, 640)) return
    const rows: UserRaycastCommandShortcutSetting[] = [], commands = new Set<string>(), accelerators = new Set<string>()
    for (let index = 0; index < value.length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(value, index)
      if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return
      const raw = descriptor.value
      if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return
      const keys = Reflect.ownKeys(raw)
      if (keys.some(key => typeof key !== 'string')) return
      const fieldNames = keys as string[]
      const hasStatus = fieldNames.includes('status')
      const row = exactRecord(raw, hasStatus ? ['command', 'title', 'accelerator', 'canAssign', 'status'] : ['command', 'title', 'accelerator', 'canAssign'])
      if (!row || typeof row.command !== 'string' || !COMMAND.test(row.command) || commands.has(row.command)
        || !validTitle(row.title) || !validAccelerator(row.accelerator, true) || typeof row.canAssign !== 'boolean') return
      if (row.accelerator) {
        if (accelerators.has(row.accelerator)) return
        accelerators.add(row.accelerator)
      }
      if (!row.canAssign && !row.accelerator) return
      if (hasStatus) {
        if (typeof row.status !== 'string' || !STATUSES.has(row.status)) return
        if (row.accelerator === '' ? row.status !== 'unassigned' : row.status === 'unassigned') return
        if (!row.canAssign && row.status !== 'inactive') return
      }
      commands.add(row.command)
      rows.push(Object.freeze({ command: row.command, title: row.title, accelerator: row.accelerator,
        canAssign: row.canAssign, ...(hasStatus ? { status: row.status as Exclude<UserRaycastCommandShortcutSetting['status'], undefined> } : {}) }))
    }
    return Object.freeze(rows)
  } catch { return }
}

export function isUserRaycastCommandShortcutSettings(value: unknown): value is readonly UserRaycastCommandShortcutSetting[] {
  return snapshotUserRaycastCommandShortcutSettings(value) !== undefined
}
