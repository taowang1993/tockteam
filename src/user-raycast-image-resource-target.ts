import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isUserRaycastWebUrl } from './user-raycast-contract.ts'
import { USER_RAYCAST_BUILTIN_IMAGE_DATA } from './user-raycast-builtin-image-data.ts'
import { userRaycastEmojiSVG } from './user-raycast-image-emoji.ts'
import { hasUserRaycastDarkAsset, resolveUserRaycastImageSource } from './user-raycast-image-assets.ts'
import type { UserRaycastMarkdownImageTarget } from './user-raycast-markdown-image.ts'
import { isUserRaycastFileIconPath } from './user-raycast-file-icon-contract.ts'
import { userRaycastSystemIconPath } from './user-raycast-system-icon-contract.ts'

export type UserRaycastImageTarget = UserRaycastMarkdownImageTarget | Readonly<{ kind: 'file-icon' | 'system-icon' | 'dark-asset'; source: string; size: Readonly<Record<string, never>> }>

/** Normalize private ImageLike targets without reading image bytes or starting network work. */
export function userRaycastImageResourceTarget(source: string | Readonly<{ fileIcon: string }>, assets: string, preferDarkAsset = false): Readonly<{ target: UserRaycastImageTarget; rendering?: 'template' }> {
  if (typeof source !== 'string') {
    const property = source && typeof source === 'object' && Object.getOwnPropertyDescriptor(source, 'fileIcon')
    if (!property || ![Object.prototype, null].includes(Object.getPrototypeOf(source)) || Reflect.ownKeys(source).length !== 1
      || !property.enumerable || !Object.hasOwn(property, 'value') || !isUserRaycastFileIconPath(property.value)) throw Error('Invalid file icon resource')
    return { target: { kind: 'file-icon', source: property.value, size: {} } }
  }
  if (!source || !source.isWellFormed() || source.includes('\0')) throw Error('Invalid image resource')
  if (Boolean(isUserRaycastWebUrl(source))) return { target: { kind: 'remote', source, size: {} } }
  if (source.startsWith('data:')) return { target: { kind: 'data', source, size: {} } }
  if (Buffer.byteLength(source) > 4096) throw Error('Invalid image resource')
  const systemIcon = userRaycastSystemIconPath(source)
  if (systemIcon) return { target: { kind: 'system-icon', source: systemIcon, size: {} } }
  if (Object.hasOwn(USER_RAYCAST_BUILTIN_IMAGE_DATA, source) || userRaycastEmojiSVG(source) !== undefined) {
    const resolved = resolveUserRaycastImageSource(source, assets)
    return { target: { kind: 'data', source: resolved.source, size: {} }, ...(resolved.rendering ? { rendering: resolved.rendering } : {}) }
  }
  if (/^[a-z][a-z\d+.-]*:/i.test(source) && !/^file:/i.test(source)) throw Error('Unsupported image resource')
  const kind = preferDarkAsset && hasUserRaycastDarkAsset(source, assets) ? 'dark-asset' : 'asset'
  return { target: { kind, source: /^file:/i.test(source) ? source : pathToFileURL(resolve(assets, source)).href, size: {} } }
}
