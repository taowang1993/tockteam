import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { isUserRaycastWebUrl } from './user-raycast-contract.ts'
import { USER_RAYCAST_BUILTIN_IMAGE_DATA } from './user-raycast-builtin-image-data.ts'
import { userRaycastEmojiSVG } from './user-raycast-image-emoji.ts'
import { resolveUserRaycastImageSource } from './user-raycast-image-assets.ts'
import type { UserRaycastMarkdownImageTarget } from './user-raycast-markdown-image.ts'

/** Normalize a private ImageLike resource without filesystem reads or network work. */
export function userRaycastImageResourceTarget(source: string, assets: string): Readonly<{ target: UserRaycastMarkdownImageTarget; rendering?: 'template' }> {
  if (!source || !source.isWellFormed() || source.includes('\0')) throw Error('Invalid image resource')
  if (Boolean(isUserRaycastWebUrl(source))) return { target: { kind: 'remote', source, size: {} } }
  if (source.startsWith('data:')) return { target: { kind: 'data', source, size: {} } }
  if (Buffer.byteLength(source) > 4096) throw Error('Invalid image resource')
  if (Object.hasOwn(USER_RAYCAST_BUILTIN_IMAGE_DATA, source) || userRaycastEmojiSVG(source) !== undefined) {
    const resolved = resolveUserRaycastImageSource(source, assets)
    return { target: { kind: 'data', source: resolved.source, size: {} }, ...(resolved.rendering ? { rendering: resolved.rendering } : {}) }
  }
  if (/^[a-z][a-z\d+.-]*:/i.test(source) && !/^file:/i.test(source)) throw Error('Unsupported image resource')
  return { target: { kind: 'asset', source: /^file:/i.test(source) ? source : pathToFileURL(resolve(assets, source)).href, size: {} } }
}
