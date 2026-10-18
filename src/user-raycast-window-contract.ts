import type { UserRaycastHudOptions } from './user-raycast-hud-contract.ts'
import type { UserRaycastOwner, UserRaycastCommandLaunchOrigin } from './user-raycast-manager.ts'

export type UserRaycastWindowCloseProvider = (owner: UserRaycastOwner, origin: UserRaycastCommandLaunchOrigin, request: UserRaycastHudOptions,
  isCurrent: () => boolean, signal: AbortSignal, applyCloseOptions: () => Promise<void>) => void | Promise<void>

export const isUserRaycastWindowRequestId = (value: unknown): value is string => typeof value === 'string'
  && /^window-[1-9]\d{0,15}$/.test(value) && Number.isSafeInteger(Number(value.slice(7)))

/** The child may choose finite close behavior, never a window or installation identity. */
export function isUserRaycastWindowCloseRequest(value: unknown): value is UserRaycastHudOptions {
  if (!value || typeof value !== 'object' || Array.isArray(value) || ![Object.prototype, null].includes(Object.getPrototypeOf(value))) return false
  const keys = Reflect.ownKeys(value), descriptors = Object.getOwnPropertyDescriptors(value)
  return keys.length === 2 && keys.includes('clearRootSearch') && keys.includes('popToRootType')
    && Object.values(descriptors).every(entry => entry.enumerable && Object.hasOwn(entry, 'value'))
    && typeof descriptors.clearRootSearch?.value === 'boolean' && ['default', 'immediate', 'suspended'].includes(descriptors.popToRootType?.value)
}
