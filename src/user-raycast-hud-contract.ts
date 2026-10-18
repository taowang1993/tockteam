export const PopToRootType = Object.freeze({ Default: 'default', Immediate: 'immediate', Suspended: 'suspended' } as const)
// TockTeam resource policies, not SDK-specified literal limits or durations.
export const USER_RAYCAST_HUD_LIMIT = 8
export const USER_RAYCAST_HUD_PRESENTATION_MS = 10_000
export const USER_RAYCAST_HUD_READING_MS = 2000
export type UserRaycastHudOptions = Readonly<{ clearRootSearch: boolean; popToRootType: typeof PopToRootType[keyof typeof PopToRootType] }>
export type UserRaycastHudInput = Readonly<{ clearRootSearch?: boolean; popToRootType?: UserRaycastHudOptions['popToRootType'] }>
export type UserRaycastHudRequest = Readonly<{ title: string; options: UserRaycastHudOptions }>
// A native provider can hand over cleanup custody before loading; other providers return only once shown.
export type UserRaycastHudPresentation = Readonly<{ shown?: Promise<void>; readingMs?: number; closed: Promise<void>; close: () => void | Promise<void> }>
export type UserRaycastHudPresenter = (owner: Readonly<{ webContentsId: number }>, request: UserRaycastHudRequest & Readonly<{ origin: Readonly<{ extensionId: string; sessionId: string; revision: number; requestId: string }> }>, isCurrent: () => boolean, signal: AbortSignal, applyCloseOptions: () => Promise<void>) => Promise<UserRaycastHudPresentation>

export function snapshotUserRaycastHudRequest(value: unknown): UserRaycastHudRequest | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value) || ![null, Object.prototype].includes(Object.getPrototypeOf(value))) return
  const keys = Reflect.ownKeys(value), title = Object.getOwnPropertyDescriptor(value, 'title'), options = Object.getOwnPropertyDescriptor(value, 'options')
  if (keys.length !== 2 || !keys.includes('title') || !keys.includes('options') || !title?.enumerable || !Object.hasOwn(title, 'value') || !options?.enumerable || !Object.hasOwn(options, 'value') || !isUserRaycastHudTitle(title.value)) return
  try { return Object.freeze({ title: title.value, options: snapshotUserRaycastHudOptions(options.value) }) } catch { return }
}

export function isUserRaycastHudTitle(value: unknown): value is string {
  return typeof value === 'string' && value.length <= 512 && value.isWellFormed() && !value.includes('\0')
}

export function snapshotUserRaycastHudOptions(value: unknown): UserRaycastHudOptions {
  if (value === undefined) return Object.freeze({ clearRootSearch: false, popToRootType: 'default' })
  if (!value || typeof value !== 'object' || Array.isArray(value) || ![null, Object.prototype].includes(Object.getPrototypeOf(value))) throw Error('Invalid HUD options')
  const descriptors = Object.getOwnPropertyDescriptors(value)
  if (Reflect.ownKeys(value).some(key => typeof key !== 'string' || !['clearRootSearch', 'popToRootType'].includes(key))
    || Object.values(descriptors).some(entry => !Object.hasOwn(entry, 'value') || !entry.enumerable)) throw Error('Invalid HUD options')
  const clearRootSearch = descriptors.clearRootSearch?.value === undefined ? false : descriptors.clearRootSearch.value
  const popToRootType = descriptors.popToRootType?.value === undefined ? 'default' : descriptors.popToRootType.value
  if (typeof clearRootSearch !== 'boolean' || !Object.values(PopToRootType).includes(popToRootType)) throw Error('Invalid HUD options')
  return Object.freeze({ clearRootSearch, popToRootType })
}
