import { userRaycastShortcut } from './user-raycast-shortcut.ts'

export type UserRaycastToastAction = Readonly<{ title: string; eventId: string; shortcut?: string }>
export type UserRaycastToastProjection = Readonly<{ toastId: string; toastRevision: number; toastOperation: 'show' | 'update' | 'hide'; primaryAction?: UserRaycastToastAction; secondaryAction?: UserRaycastToastAction }>
export const USER_RAYCAST_TOAST_LIMIT = 32
export const USER_RAYCAST_TOAST_BYTES = 64 * 1024
// TockTeam interaction/resource policies, not SDK-specified durations.
export const USER_RAYCAST_TOAST_VISIBLE_MS = 5_000
export const USER_RAYCAST_TOAST_AFTER_RUN_MS = 30_000
export const USER_RAYCAST_TOAST_ACTION_MS = 60_000
export const USER_RAYCAST_TOAST_PRESENTATION_MS = 10_000
export type UserRaycastFeedbackClock = Readonly<{ setTimer: (callback: () => void, delay: number) => ReturnType<typeof setTimeout>; clearTimer: (timer: ReturnType<typeof setTimeout>) => void }>
const text = (value: unknown, limit: number): value is string => typeof value === 'string' && value.length <= limit && value.isWellFormed()
const exact = (value: object, keys: string[]): boolean => Object.keys(value).sort().join(',') === keys.sort().join(',')
const action = (value: unknown): value is UserRaycastToastAction => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const input = value as Record<string, unknown>
  return exact(input, ['title', 'eventId', ...(Object.hasOwn(input, 'shortcut') ? ['shortcut'] : [])]) && text(input.title, 512) && input.title.length > 0
    && typeof input.eventId === 'string' && /^toast-action-[1-9]\d{0,15}$/.test(input.eventId)
    && (!Object.hasOwn(input, 'shortcut') || typeof input.shortcut === 'string' && !!userRaycastShortcut(input.shortcut, false))
}
export function isUserRaycastToastProjection(value: Record<string, unknown>): value is Record<string, unknown> & UserRaycastToastProjection {
  return exact(value, ['type', 'extensionId', 'sessionId', 'revision', 'title', 'message', 'style', 'feedbackKind', 'toastId', 'toastRevision', 'toastOperation',
    ...(Object.hasOwn(value, 'primaryAction') ? ['primaryAction'] : []), ...(Object.hasOwn(value, 'secondaryAction') ? ['secondaryAction'] : [])])
    && value.feedbackKind === 'toast' && typeof value.sessionId === 'string' && value.sessionId.length > 0 && typeof value.toastId === 'string' && /^toast-[1-9]\d{0,15}$/.test(value.toastId)
    && Number.isSafeInteger(value.toastRevision) && (value.toastRevision as number) > 0 && ['show', 'update', 'hide'].includes(value.toastOperation as string)
    && text(value.title, 512) && text(value.message, 4096)
    && (value.toastOperation !== 'hide' || !Object.hasOwn(value, 'primaryAction') && !Object.hasOwn(value, 'secondaryAction'))
    && ['primaryAction', 'secondaryAction'].every(key => !Object.hasOwn(value, key) || action(value[key]))
    && (!value.primaryAction || !value.secondaryAction || (value.primaryAction as UserRaycastToastAction).eventId !== (value.secondaryAction as UserRaycastToastAction).eventId)
}
