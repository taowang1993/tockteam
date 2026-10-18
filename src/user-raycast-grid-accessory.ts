import { isUserRaycastListAccessoryProjection, projectUserRaycastListAccessories } from './user-raycast-list-accessories.ts'

/** Grid.Item has one optional icon/tooltip accessory, with the shared inert icon grammar. */
export function projectUserRaycastGridAccessory(value: unknown): Readonly<Record<string, string | boolean>> | undefined {
  if (value === null || value === undefined) return undefined
  if (typeof value !== 'object' || Array.isArray(value)
    || Reflect.ownKeys(value).some(key => key !== 'icon' && key !== 'tooltip')) throw Error('Invalid Grid accessory')
  // The shared snapshot also rejects non-plain objects, accessors and malformed text.
  return projectUserRaycastListAccessories([value])[0]
}

export function isUserRaycastGridAccessoryProjection(value: unknown): boolean {
  return isUserRaycastListAccessoryProjection(value as Record<string, unknown>) && (value as Record<string, unknown>).kind === 'icon'
}
