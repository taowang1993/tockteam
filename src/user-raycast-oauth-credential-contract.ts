import { snapshotUserRaycastOAuthTokens, type UserRaycastOAuthTokenValues } from './user-raycast-oauth-tokens.ts'
import type { UserRaycastStoredOAuthTokens } from './user-raycast-oauth-credentials.ts'

export type UserRaycastOAuthCredentialRequest = Readonly<{ providerId: string } & ({ kind: 'get' | 'remove' } | { kind: 'set'; tokens: UserRaycastOAuthTokenValues })>
export type UserRaycastOAuthCredentialProvider = (request: UserRaycastOAuthCredentialRequest) => Promise<unknown>
const text = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.isWellFormed() && !/[\u0000-\u001f\u007f]/u.test(value) && Buffer.byteLength(value) <= 128
const fields = (raw: unknown): Record<string, unknown> => {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw Error()
  const descriptors = Object.getOwnPropertyDescriptors(raw), result = Object.create(null) as Record<string, unknown>
  if (Reflect.ownKeys(descriptors).length > 8) throw Error()
  for (const key of Reflect.ownKeys(descriptors)) {
    if (typeof key !== 'string' || !descriptors[key]!.enumerable || !Object.hasOwn(descriptors[key]!, 'value')) throw Error()
    result[key] = descriptors[key]!.value
  }
  return result
}
export function isUserRaycastOAuthProviderId(raw: unknown): raw is string { return text(raw) }
export function snapshotUserRaycastOAuthCredentialRequest(raw: unknown): UserRaycastOAuthCredentialRequest | undefined {
  try {
    const input = fields(raw)
    if (!text(input.providerId) || !['get', 'set', 'remove'].includes(input.kind as string)
      || Object.keys(input).sort().join(',') !== (input.kind === 'set' ? 'kind,providerId,tokens' : 'kind,providerId')) return
    if (input.kind === 'set') return Object.freeze({ kind: 'set', providerId: input.providerId, tokens: Object.freeze(snapshotUserRaycastOAuthTokens(input.tokens)) })
    return Object.freeze({ kind: input.kind as 'get' | 'remove', providerId: input.providerId })
  } catch { return undefined }
}
export function snapshotUserRaycastStoredOAuthTokens(raw: unknown): UserRaycastStoredOAuthTokens | null | undefined {
  if (raw === null) return null
  try {
    const input = fields(raw), tokens = fields(input.values)
    if (Object.keys(input).sort().join(',') !== 'updatedAt,values' || typeof input.updatedAt !== 'number' || !Number.isSafeInteger(input.updatedAt) || Math.abs(input.updatedAt) > 8.64e15
      || Object.keys(tokens).some(key => !['accessToken', 'refreshToken', 'idToken', 'expiresIn', 'scope'].includes(key))) return
    return Object.freeze({ values: Object.freeze(snapshotUserRaycastOAuthTokens(tokens)), updatedAt: input.updatedAt })
  } catch { return undefined }
}
export function snapshotUserRaycastOAuthCredentialResult(request: UserRaycastOAuthCredentialRequest, raw: unknown) {
  return request.kind === 'get' ? snapshotUserRaycastStoredOAuthTokens(raw) : raw === null ? null : undefined
}
