import type { UserRaycastCommandLaunch } from './user-raycast-launch.ts'
import { parseUserRaycastDeepLink } from './user-raycast-deep-link.ts'

export type UserRaycastInternalOpenRequest = Readonly<{ url: string }>

const MAX_LENGTH = 4096

export function isUserRaycastInternalLink(value: unknown): value is string {
  return typeof value === 'string' && /^raycast:/iu.test(value)
}

export function parseUserRaycastInternalLink(value: unknown): UserRaycastCommandLaunch | null {
  if (!isUserRaycastInternalLink(value)) throw new Error('Expected a Raycast internal URL')
  if (value.length > MAX_LENGTH || Buffer.byteLength(value, 'utf8') > MAX_LENGTH || !value.isWellFormed()
    || /[\\\u0000-\u001f\u007f-\u009f]/u.test(value) || !/^raycast:\/\//iu.test(value)) throw new Error('Malformed Raycast internal URL')
  const suffix = value.slice('raycast:'.length)
  try {
    const rawPath = suffix.slice(2).split(/[?#]/u, 1)[0]!
    for (const segment of rawPath.split('/')) {
      const decoded = decodeURIComponent(segment)
      if (decoded === '.' || decoded === '..') throw new Error('Dot segment in Raycast URL')
    }
  } catch (error) {
    if (error instanceof Error && error.message === 'Dot segment in Raycast URL') throw error
    throw new Error('Malformed Raycast URL encoding')
  }
  return parseUserRaycastDeepLink(`tockteam:${suffix}`) ?? null
}

export function isUserRaycastInternalOpenRequest(value: unknown): value is UserRaycastInternalOpenRequest {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) return false
  const keys = Reflect.ownKeys(value)
  if (keys.length !== 1 || keys[0] !== 'url') return false
  const descriptor = Object.getOwnPropertyDescriptor(value, 'url')
  if (!descriptor || !descriptor.enumerable || !('value' in descriptor) || typeof descriptor.value !== 'string') return false
  try { parseUserRaycastInternalLink(descriptor.value); return true } catch { return false }
}
