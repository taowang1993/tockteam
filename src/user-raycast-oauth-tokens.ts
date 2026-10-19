export type UserRaycastOAuthTokenOptions = Readonly<{ accessToken: string; refreshToken?: string; idToken?: string; expiresIn?: number; scope?: string | string[] }>
export type UserRaycastOAuthTokenValues = Omit<UserRaycastOAuthTokenOptions, 'scope'> & { readonly scope?: string }
export type UserRaycastOAuthTokenSet = UserRaycastOAuthTokenValues & { updatedAt: Date; isExpired(): boolean }
export type UserRaycastOAuthTokenResponse = { access_token: string; refresh_token?: string; id_token?: string; expires_in?: number; scope?: string | string[] }

const fields = { accessToken: 'access_token', refreshToken: 'refresh_token', idToken: 'id_token', expiresIn: 'expires_in', scope: 'scope' } as const
const invalid = (): never => { throw Error('Invalid OAuth token set') }
const text = (value: unknown, required = false): value is string => typeof value === 'string' && (!required || value.length > 0)
  && value.isWellFormed() && !/[\u0000-\u001f\u007f]/.test(value) && Buffer.byteLength(value) <= 8192
const scopeText = (value: unknown): string => {
  if (text(value)) return value
  try {
    if (!Array.isArray(value)) return invalid()
    const length: unknown = Object.getOwnPropertyDescriptor(value, 'length')?.value
    if (typeof length !== 'number' || !Number.isInteger(length) || length < 0 || length > 256) return invalid()
    const parts: string[] = []
    for (let index = 0; index < length; index++) {
      const property = Object.getOwnPropertyDescriptor(value, String(index))
      if (!property || !Object.hasOwn(property, 'value') || !text(property.value)) return invalid()
      parts.push(property.value)
    }
    const result = parts.join(' ')
    return text(result) ? result : invalid()
  } catch { return invalid() }
}

/** Snapshot the two public SDK input forms without retaining caller objects or invoking getters. */
export function snapshotUserRaycastOAuthTokens(raw: unknown): UserRaycastOAuthTokenValues {
  if (!raw || typeof raw !== 'object') return invalid()
  let descriptors: Record<string, PropertyDescriptor>
  try { if (Array.isArray(raw)) return invalid(); descriptors = Object.getOwnPropertyDescriptors(raw) } catch { return invalid() }
  if (Reflect.ownKeys(descriptors).length > 64) return invalid()
  const camel = Object.hasOwn(descriptors, 'accessToken'), result: Record<string, string | number> = {}
  for (const [key, snake] of Object.entries(fields)) {
    const name = camel ? key : snake, other = camel ? snake : key
    if (name !== other && Object.hasOwn(descriptors, other)) return invalid()
    if (!Object.hasOwn(descriptors, name)) { if (key === 'accessToken') return invalid(); continue }
    const property = descriptors[name]!
    if (!Object.hasOwn(property, 'value') || !property.enumerable) return invalid()
    const value: unknown = key === 'scope' && property.value !== undefined ? scopeText(property.value) : property.value
    if (value === undefined && key !== 'accessToken') continue
    if (key === 'expiresIn') {
      if (typeof value !== 'number' || !Number.isFinite(value) || Math.abs(value * 1000) > Number.MAX_SAFE_INTEGER) return invalid()
    } else if (!text(value, key === 'accessToken')) return invalid()
    result[key] = value as string | number
  }
  return result as UserRaycastOAuthTokenValues
}

/** The SDK promises an early buffer; match the behavior reference's thirty-second margin. */
export const USER_RAYCAST_OAUTH_EXPIRY_BUFFER_SECONDS = 30
export function userRaycastOAuthTokenSet(values: UserRaycastOAuthTokenValues, updatedAt: number, now: () => number): UserRaycastOAuthTokenSet {
  const expiresIn = values.expiresIn
  return { ...values, updatedAt: new Date(updatedAt), isExpired: () => expiresIn !== undefined && (now() - updatedAt) / 1000 >= expiresIn - USER_RAYCAST_OAUTH_EXPIRY_BUFFER_SECONDS }
}
