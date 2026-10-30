export const USER_RAYCAST_EXTENSION_APPEARANCE_IPC = 'user-raycast:extension-appearance'

import { snapshotLauncherExtensionAppearance, type LauncherExtensionAppearance } from './launcher-extension-appearances.ts'

export type UserRaycastExtensionAppearanceUpdate = Readonly<{
  id: string
  digest: string
  appearance: LauncherExtensionAppearance | null
  previousAppearance: LauncherExtensionAppearance | null
}>

const ID_PATTERN = /^(?:legacy|[a-f0-9]{64})$/u
const DIGEST_PATTERN = /^[a-f0-9]{64}$/u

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

function appearance(value: unknown): LauncherExtensionAppearance | null | undefined {
  return value === null ? null : snapshotLauncherExtensionAppearance(value)
}

export function snapshotUserRaycastExtensionAppearanceUpdate(value: unknown): UserRaycastExtensionAppearanceUpdate | undefined {
  try {
    const record = exactDataRecord(value, ['id', 'digest', 'appearance', 'previousAppearance'])
    if (!record || typeof record.id !== 'string' || !ID_PATTERN.test(record.id)
      || typeof record.digest !== 'string' || !DIGEST_PATTERN.test(record.digest)) return
    const next = appearance(record.appearance), previous = appearance(record.previousAppearance)
    if (next === undefined || previous === undefined) return
    return Object.freeze({ id: record.id, digest: record.digest, appearance: next, previousAppearance: previous })
  } catch { return }
}
