export const PopToRootType = Object.freeze({ Default: 'default', Immediate: 'immediate', Suspended: 'suspended' } as const)
export type UserRaycastHudOptions = Readonly<{ clearRootSearch: boolean; popToRootType: typeof PopToRootType[keyof typeof PopToRootType] }>
export type UserRaycastHudInput = Readonly<{ clearRootSearch?: boolean; popToRootType?: UserRaycastHudOptions['popToRootType'] }>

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
