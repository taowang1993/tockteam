import { isLauncherResultSetId, parsePublicItem } from './launcher-contract.ts'
import type { LauncherPublicResultItem } from './launcher-actions.ts'
import { snapshotUserRaycastRootCommandInfo, type UserRaycastRootCommandInfo } from './user-raycast-contract.ts'

export const LAUNCHER_COMMAND_SHORTCUT_IPC = Object.freeze({
  view: 'launcher:command-shortcut-view',
  refresh: 'launcher:command-shortcut-refresh',
  dismiss: 'launcher:command-shortcut-dismiss',
})

export type LauncherCommandShortcutOpenFrame = Readonly<{
  type: 'open'
  intentId: string
  resultSetId: string
  item: LauncherPublicResultItem
  info: UserRaycastRootCommandInfo
  activation: 'automatic' | 'review'
}>
export type LauncherCommandShortcutViewEvent = LauncherCommandShortcutOpenFrame | Readonly<{ type: 'close'; intentId: string }>
export type LauncherCommandShortcutRequest = Readonly<{ intentId: string; resultSetId: string }>

const INTENT_ID = /^launcher-shortcut:[a-f0-9]{32}$/u
const MAX_DEPTH = 10
const MAX_NODES = 10_000
const MAX_ARRAY_LENGTH = 512
const MAX_RECORD_KEYS = 32
const MAX_BYTES = 262_144

/** Clone only bounded JSON-like own data before calling existing validators. */
function cloneData(input: unknown): unknown | undefined {
  let nodes = 0, bytes = 0
  const consume = (count: number): void => { bytes += count; if (bytes > MAX_BYTES) throw Error() }
  const consumeText = (text: string): void => {
    if (text.length > MAX_BYTES - bytes || !text.isWellFormed()) throw Error()
    consume(new TextEncoder().encode(text).byteLength)
  }
  const clone = (value: unknown, depth: number): unknown => {
    if (++nodes > MAX_NODES || depth > MAX_DEPTH) throw Error()
    if (value === null || typeof value === 'boolean') return value
    if (typeof value === 'string') {
      consumeText(value)
      return value
    }
    if (typeof value === 'number') {
      if (!Number.isSafeInteger(value)) throw Error()
      return value
    }
    if (Array.isArray(value)) {
      const length = Object.getOwnPropertyDescriptor(value, 'length')
      if (Object.getPrototypeOf(value) !== Array.prototype || !length || !Object.hasOwn(length, 'value')
        || !Number.isSafeInteger(length.value) || length.value < 0 || length.value > MAX_ARRAY_LENGTH
        || Reflect.ownKeys(value).length !== length.value + 1) throw Error()
      const result: unknown[] = []
      for (let index = 0; index < length.value; index++) {
        const descriptor = Object.getOwnPropertyDescriptor(value, index)
        if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) throw Error()
        result.push(clone(descriptor.value, depth + 1))
      }
      return Object.freeze(result)
    }
    if (typeof value !== 'object' || value === null) throw Error()
    const prototype = Object.getPrototypeOf(value)
    if (prototype !== Object.prototype && prototype !== null) throw Error()
    const keys = Reflect.ownKeys(value)
    if (keys.length > MAX_RECORD_KEYS || keys.some(key => typeof key !== 'string')) throw Error()
    const entries: Array<[string, unknown]> = []
    for (const key of keys as string[]) {
      consumeText(key)
      const descriptor = Object.getOwnPropertyDescriptor(value, key)
      if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) throw Error()
      entries.push([key, clone(descriptor.value, depth + 1)])
    }
    return Object.freeze(Object.fromEntries(entries))
  }
  try {
    const copy = clone(input, 0)
    if (new TextEncoder().encode(JSON.stringify(copy)).byteLength > MAX_BYTES) return
    return copy
  } catch { return }
}

function record(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return false
  const prototype = Object.getPrototypeOf(value)
  return prototype === Object.prototype || prototype === null
}

function exactKeys(value: unknown, keys: readonly string[]): value is Record<string, unknown> {
  return record(value) && Reflect.ownKeys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key))
}

export function snapshotLauncherCommandShortcutViewEvent(value: unknown): LauncherCommandShortcutViewEvent | undefined {
  const copy = cloneData(value)
  if (!exactKeys(copy, ['type', 'intentId']) && !exactKeys(copy, ['type', 'intentId', 'resultSetId', 'item', 'info', 'activation'])) return
  if (typeof copy.intentId !== 'string' || !INTENT_ID.test(copy.intentId)) return
  if (copy.type === 'close' && exactKeys(copy, ['type', 'intentId'])) return copy as LauncherCommandShortcutViewEvent
  if (copy.type !== 'open' || !exactKeys(copy, ['type', 'intentId', 'resultSetId', 'item', 'info', 'activation'])
    || !isLauncherResultSetId(copy.resultSetId) || copy.activation !== 'automatic' && copy.activation !== 'review') return
  if (copy.activation === 'automatic' && !record(copy.info)) return
  let item: LauncherPublicResultItem
  try { parsePublicItem(copy.item); item = copy.item }
  catch { return }
  const info = snapshotUserRaycastRootCommandInfo(copy.info)
  if (!info || info.fallback !== false || item.commandInput !== 'command' || item.sourceExtension !== 'User Extensions'
    || item.id !== `user-raycast:${info.installationId}:${info.launch.command}`
    || copy.activation === 'automatic' && info.launch.arguments.length !== 0) return
  return Object.freeze({ type: 'open', intentId: copy.intentId, resultSetId: copy.resultSetId, item, info, activation: copy.activation })
}

export function snapshotLauncherCommandShortcutRequest(value: unknown): LauncherCommandShortcutRequest | undefined {
  const copy = cloneData(value)
  if (!exactKeys(copy, ['intentId', 'resultSetId']) || typeof copy.intentId !== 'string' || !INTENT_ID.test(copy.intentId)
    || !isLauncherResultSetId(copy.resultSetId)) return
  return copy as LauncherCommandShortcutRequest
}
