import { normalizeLauncherCommandAccelerator } from './launcher-command-shortcuts.ts'

export const USER_RAYCAST_COMMAND_SHORTCUT_RECORDING_IPC = Object.freeze({
  begin: 'user-raycast:command-shortcut-recording-begin',
  end: 'user-raycast:command-shortcut-recording-end',
  ack: 'user-raycast:command-shortcut-recording-ack',
  view: 'user-raycast:command-shortcut-recording-view',
})

export type UserRaycastCommandShortcutRecordingStart = Readonly<{
  requestId: string; id: string; digest: string; command: string; previousAccelerator: string
}>
export type UserRaycastCommandShortcutRecordingLease = Readonly<UserRaycastCommandShortcutRecordingStart & { nonce: string; expiresAt: number }>
/** Request-only cancellation withdraws preparation; a confirmed capture must disarm and supply its nonce. */
export type UserRaycastCommandShortcutRecordingEnd = Readonly<
  | { type: 'cancel'; requestId: string }
  | { type: 'cancel'; requestId: string; nonce: string }
  | { type: 'complete'; requestId: string; nonce: string; accelerator: string }
>
export type UserRaycastCommandShortcutRecordingAck = Readonly<{ requestId: string; nonce: string }>
export type UserRaycastCommandShortcutRecordingView = Readonly<{ type: 'stop'; requestId: string; nonce: string; reason: 'expired' | 'changed' | 'blurred' | 'closed' | 'failed' }>

const REQUEST_ID = /^[a-f0-9]{32}$/u
const ID = /^(?:legacy|[a-f0-9]{64})$/u
const DIGEST = /^[a-f0-9]{64}$/u
const NONCE = /^[a-f0-9]{32}$/u
const COMMAND = /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,63}$/u
const REASONS = new Set(['expired', 'changed', 'blurred', 'closed', 'failed'])
type RecordData = Record<string, unknown>

function exactRecord(value: unknown, keys: readonly string[]): RecordData | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) return
  const ownKeys = Reflect.ownKeys(value)
  if (ownKeys.length !== keys.length || ownKeys.some(key => typeof key !== 'string') || keys.some(key => !ownKeys.includes(key))) return
  const record: RecordData = Object.create(null) as RecordData
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    if (!descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) return
    record[key] = descriptor.value
  }
  return record
}

function validStart(record: RecordData): boolean {
  return typeof record.requestId === 'string' && REQUEST_ID.test(record.requestId)
    && typeof record.id === 'string' && ID.test(record.id)
    && typeof record.digest === 'string' && DIGEST.test(record.digest)
    && typeof record.command === 'string' && COMMAND.test(record.command)
    && typeof record.previousAccelerator === 'string'
    && (record.previousAccelerator === '' || normalizeLauncherCommandAccelerator(record.previousAccelerator) === record.previousAccelerator)
}

export function snapshotUserRaycastCommandShortcutRecordingStart(value: unknown): UserRaycastCommandShortcutRecordingStart | undefined {
  try {
    const row = exactRecord(value, ['requestId', 'id', 'digest', 'command', 'previousAccelerator'])
    if (!row || !validStart(row)) return
    return Object.freeze({ requestId: row.requestId as string, id: row.id as string, digest: row.digest as string,
      command: row.command as string, previousAccelerator: row.previousAccelerator as string })
  } catch { return }
}

export function snapshotUserRaycastCommandShortcutRecordingLease(value: unknown): UserRaycastCommandShortcutRecordingLease | undefined {
  try {
    const row = exactRecord(value, ['requestId', 'id', 'digest', 'command', 'previousAccelerator', 'nonce', 'expiresAt'])
    if (!row || !validStart(row) || typeof row.nonce !== 'string' || !NONCE.test(row.nonce)
      || typeof row.expiresAt !== 'number' || !Number.isSafeInteger(row.expiresAt) || row.expiresAt <= 0) return
    return Object.freeze({ requestId: row.requestId as string, id: row.id as string, digest: row.digest as string,
      command: row.command as string, previousAccelerator: row.previousAccelerator as string,
      nonce: row.nonce, expiresAt: row.expiresAt })
  } catch { return }
}

export function snapshotUserRaycastCommandShortcutRecordingEnd(value: unknown): UserRaycastCommandShortcutRecordingEnd | undefined {
  try {
    if (value === null || typeof value !== 'object' || Array.isArray(value)) return
    const typeDescriptor = Object.getOwnPropertyDescriptor(value, 'type')
    if (!typeDescriptor?.enumerable || !Object.hasOwn(typeDescriptor, 'value')) return
    if (typeDescriptor.value === 'cancel') {
      const withNonce = Object.hasOwn(value, 'nonce')
      const row = exactRecord(value, withNonce ? ['type', 'requestId', 'nonce'] : ['type', 'requestId'])
      if (!row || typeof row.requestId !== 'string' || !REQUEST_ID.test(row.requestId)
        || withNonce && (typeof row.nonce !== 'string' || !NONCE.test(row.nonce))) return
      if (withNonce) return Object.freeze({ type: 'cancel', requestId: row.requestId, nonce: row.nonce as string })
      return Object.freeze({ type: 'cancel', requestId: row.requestId })
    }
    if (typeDescriptor.value === 'complete') {
      const row = exactRecord(value, ['type', 'requestId', 'nonce', 'accelerator'])
      if (!row || typeof row.requestId !== 'string' || !REQUEST_ID.test(row.requestId)
        || typeof row.nonce !== 'string' || !NONCE.test(row.nonce)
        || typeof row.accelerator !== 'string' || row.accelerator === ''
        || normalizeLauncherCommandAccelerator(row.accelerator) !== row.accelerator) return
      return Object.freeze({ type: 'complete', requestId: row.requestId, nonce: row.nonce, accelerator: row.accelerator })
    }
    return
  } catch { return }
}

export function snapshotUserRaycastCommandShortcutRecordingAck(value: unknown): UserRaycastCommandShortcutRecordingAck | undefined {
  try {
    const row = exactRecord(value, ['requestId', 'nonce'])
    if (!row || typeof row.requestId !== 'string' || !REQUEST_ID.test(row.requestId)
      || typeof row.nonce !== 'string' || !NONCE.test(row.nonce)) return
    return Object.freeze({ requestId: row.requestId, nonce: row.nonce })
  } catch { return }
}

export function snapshotUserRaycastCommandShortcutRecordingView(value: unknown): UserRaycastCommandShortcutRecordingView | undefined {
  try {
    const row = exactRecord(value, ['type', 'requestId', 'nonce', 'reason'])
    if (!row || row.type !== 'stop' || typeof row.requestId !== 'string' || !REQUEST_ID.test(row.requestId)
      || typeof row.nonce !== 'string' || !NONCE.test(row.nonce)
      || typeof row.reason !== 'string' || !REASONS.has(row.reason)) return
    return Object.freeze({ type: 'stop', requestId: row.requestId, nonce: row.nonce,
      reason: row.reason as UserRaycastCommandShortcutRecordingView['reason'] })
  } catch { return }
}
