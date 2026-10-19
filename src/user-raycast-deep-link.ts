import { snapshotUserRaycastCommandLaunch, type UserRaycastCommandLaunch } from './user-raycast-launch.ts'
import { isUserRaycastCreatorName } from './user-raycast-environment.ts'

export const USER_RAYCAST_DEEP_LINK_MAX_BYTES = 256 * 1024

/** Classify even malformed owned URLs so they never become workspace paths. */
export function isUserRaycastDeepLinkProtocol(value: unknown): value is string {
  if (typeof value !== 'string') return false
  const prefix = value.slice(0, 'tockteam:'.length)
  return /^[A-Za-z]+:$/u.test(prefix) && prefix.toLowerCase() === 'tockteam:'
}

/** Electron may provide a URL in argv, additionalData, or both. */
export function userRaycastDeepLinkArguments(argv: readonly string[], additionalData: unknown): readonly string[] {
  const urls = new Set<string>()
  const accept = (value: unknown) => {
    if (isUserRaycastDeepLinkProtocol(value)) urls.add(value.length <= USER_RAYCAST_DEEP_LINK_MAX_BYTES && Buffer.byteLength(value) <= USER_RAYCAST_DEEP_LINK_MAX_BYTES ? value : 'tockteam:invalid')
  }
  for (const value of argv.slice(0, 128)) accept(value)
  if (typeof additionalData === 'object' && additionalData !== null) {
    const extra = Object.getOwnPropertyDescriptor(additionalData, 'tockTeamCommandUrls')?.value as unknown
    if (Array.isArray(extra) && extra.length <= 16) for (let index = 0; index < extra.length; index++) accept(Object.getOwnPropertyDescriptor(extra, String(index))?.value)
  }
  return Object.freeze([...urls])
}

/** Independent command links are inert launch data, never installation or execution approval. */
export function parseUserRaycastDeepLink(value: unknown): UserRaycastCommandLaunch | undefined {
  try {
    if (!isUserRaycastDeepLinkProtocol(value) || value.length > USER_RAYCAST_DEEP_LINK_MAX_BYTES || !value.isWellFormed() || Buffer.byteLength(value) > USER_RAYCAST_DEEP_LINK_MAX_BYTES
      || /[\\\u0000-\u001f\u007f-\u009f]/u.test(value)) return
    // Read the raw path before any URL dot-segment normalization can change its identity.
    const route = /^\/\/([^/?#]+)\/([^/?#]+)\/([^/?#]+)\/([^/?#]+)(?:\?([^#]*))?$/u.exec(value.slice('tockteam:'.length))
    if (!route || route[1]!.toLowerCase() !== 'extensions') return
    const [ownerOrAuthorName, extensionName, name] = route.slice(2, 5).map(part => decodeURIComponent(part))
    if (!isUserRaycastCreatorName(ownerOrAuthorName) || [ownerOrAuthorName, extensionName, name].some(part => part === '.' || part === '..')
      || !/^[a-z0-9][a-z0-9_-]{0,63}$/u.test(extensionName!) || !/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/u.test(name!)) return
    const query = new Map<string, string>(), decode = (part: string): string => decodeURIComponent(part.replace(/\+/gu, ' '))
    if (route[5]) for (const pair of route[5].split('&')) {
      const equal = pair.indexOf('='), key = decode(equal < 0 ? pair : pair.slice(0, equal)), text = decode(equal < 0 ? '' : pair.slice(equal + 1))
      if (!['arguments', 'fallbackText', 'launchType'].includes(key) || query.has(key)) return
      query.set(key, text)
    }
    const type = query.get('launchType') ?? 'userInitiated'
    if (type !== 'userInitiated' && type !== 'background' || query.get('fallbackText')?.includes('\0')) return
    const args: unknown = query.has('arguments') ? JSON.parse(query.get('arguments')!) : undefined
    if (query.has('arguments') && (!args || typeof args !== 'object' || Array.isArray(args))) return
    return snapshotUserRaycastCommandLaunch({ name, type, ownerOrAuthorName, extensionName,
      ...(args === undefined ? {} : { arguments: args }), ...(query.has('fallbackText') ? { fallbackText: query.get('fallbackText')! } : {}) })
  } catch { return undefined }
}
