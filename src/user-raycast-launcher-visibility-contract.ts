export const USER_RAYCAST_LAUNCHER_VISIBILITY_IPC = 'user-raycast:launcher-visibility'

export type UserRaycastLauncherVisibilityUpdate = Readonly<{
  visible: boolean
  previousVisible: boolean
}>

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    && [Object.prototype, null].includes(Object.getPrototypeOf(value))
}

function exactDataRecord(value: unknown): Record<string, unknown> | undefined {
  if (!isRecord(value)) return
  const keys = Reflect.ownKeys(value)
  if (keys.length !== 2 || !keys.includes('visible') || !keys.includes('previousVisible')) return
  const visible = Object.getOwnPropertyDescriptor(value, 'visible')
  const previousVisible = Object.getOwnPropertyDescriptor(value, 'previousVisible')
  if (!visible?.enumerable || !Object.hasOwn(visible, 'value')
    || !previousVisible?.enumerable || !Object.hasOwn(previousVisible, 'value')) return
  return { visible: visible.value, previousVisible: previousVisible.value }
}

export function snapshotUserRaycastLauncherVisibilityUpdate(value: unknown): UserRaycastLauncherVisibilityUpdate | undefined {
  try {
    const record = exactDataRecord(value)
    if (!record || typeof record.visible !== 'boolean' || typeof record.previousVisible !== 'boolean') return
    return Object.freeze({ visible: record.visible, previousVisible: record.previousVisible })
  } catch { return }
}
