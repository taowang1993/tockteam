import { LAUNCHER_MAX_COMMAND_FALLBACKS, snapshotLauncherCommandFallbacks } from './launcher-command-fallbacks.ts'

export const USER_RAYCAST_SAVED_TEXT_ACTION_REMOVE_IPC = 'user-raycast:saved-text-action-remove'
export type UserRaycastSavedTextAction = Readonly<{ installationId: string; command: string; title: string; extensionTitle: string; available: boolean }>
export type UserRaycastSavedTextActionRemoval = Readonly<{ installationId: string; command: string; previousChoices: readonly import('./launcher-command-fallbacks.ts').LauncherCommandFallback[] }>

const COMMAND = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/u
const ID = /^(?:legacy|[a-f0-9]{64})$/u

function exactRecord(value: unknown, keys: readonly string[]): Record<string, unknown> | undefined {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return
  if (![Object.prototype, null].includes(Object.getPrototypeOf(value))) return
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

function validTitle(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= 512 && value.isWellFormed()
    && !/[\u0000-\u001f\u007f-\u009f]/u.test(value) && new TextEncoder().encode(value).byteLength <= 512
}

function validArray(value: unknown): value is unknown[] {
  if (!Array.isArray(value) || Object.getPrototypeOf(value) !== Array.prototype || value.length > LAUNCHER_MAX_COMMAND_FALLBACKS) return false
  const keys = Reflect.ownKeys(value)
  return keys.length === value.length + 1 && keys.includes('length')
    && Array.from({ length: value.length }, (_, index) => keys.includes(String(index))).every(Boolean)
}

export function snapshotUserRaycastSavedTextActions(value: unknown): readonly UserRaycastSavedTextAction[] | undefined {
  try {
    if (!validArray(value)) return
    const result: UserRaycastSavedTextAction[] = [], seen = new Set<string>()
    for (let index = 0; index < value.length; index++) {
      const descriptor = Object.getOwnPropertyDescriptor(value, index)
      if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return
      const row = exactRecord(descriptor.value, ['installationId', 'command', 'title', 'extensionTitle', 'available'])
      if (!row || typeof row.installationId !== 'string' || !ID.test(row.installationId)
        || typeof row.command !== 'string' || !COMMAND.test(row.command)
        || !validTitle(row.title) || !validTitle(row.extensionTitle) || typeof row.available !== 'boolean') return
      const selector = `${row.installationId}\0${row.command}`
      if (seen.has(selector)) return
      seen.add(selector)
      result.push(Object.freeze({
        installationId: row.installationId, command: row.command,
        title: row.title, extensionTitle: row.extensionTitle, available: row.available,
      }))
    }
    return Object.freeze(result)
  } catch { return }
}

export function snapshotUserRaycastSavedTextActionRemoval(value: unknown): UserRaycastSavedTextActionRemoval | undefined {
  try {
    const row = exactRecord(value, ['installationId', 'command', 'previousChoices'])
    if (!row || typeof row.installationId !== 'string' || !ID.test(row.installationId)
      || typeof row.command !== 'string' || !COMMAND.test(row.command)) return
    const previousChoices = snapshotLauncherCommandFallbacks(row.previousChoices)
    if (!previousChoices?.length || !previousChoices.some(choice => choice.installationId === row.installationId && choice.command === row.command)) return
    return Object.freeze({ installationId: row.installationId, command: row.command, previousChoices })
  } catch { return }
}
