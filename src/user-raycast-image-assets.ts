import { lstatSync } from 'node:fs'
import { isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readTrustedRaycastFile } from './trusted-raycast-artifact-admission.ts'
import { decodeUserRaycastSVG, isUserRaycastRasterSource, USER_RAYCAST_IMAGE_BYTES, userRaycastRasterMime } from './user-raycast-grid-content.ts'
import { canonicalUserRaycastSVG } from './user-raycast-svg.ts'
import { userRaycastEmojiSVG } from './user-raycast-image-emoji.ts'
import { USER_RAYCAST_BUILTIN_IMAGE_DATA } from './user-raycast-builtin-image-data.ts'

export type UserRaycastResolvedImage = Readonly<{ source: string; rendering?: 'template' }>

/** The private rendering mode is assigned only after recognizing a pinned built-in. */
export function resolveUserRaycastImageSource(source: string, assets: string): UserRaycastResolvedImage {
  return Object.freeze({ source: resolveUserRaycastImageAsset(source, assets),
    ...(Object.hasOwn(USER_RAYCAST_BUILTIN_IMAGE_DATA, source) ? { rendering: 'template' as const } : {}) })
}

/** Resolve one appearance independently, promoting a valid fallback only once. */
export function resolveUserRaycastImagePair(source: string, fallback: string | undefined, assets: string): Readonly<{ primary: UserRaycastResolvedImage; fallback?: UserRaycastResolvedImage }> {
  let primary: UserRaycastResolvedImage | undefined, alternative: UserRaycastResolvedImage | undefined, primaryError: unknown
  try { primary = resolveUserRaycastImageSource(source, assets) } catch (error) { primaryError = error }
  if (fallback !== undefined) { try { alternative = resolveUserRaycastImageSource(fallback, assets) } catch { /* An unavailable optional fallback must not discard a valid primary. */ } }
  if (primary) return Object.freeze({ primary, ...(alternative ? { fallback: alternative } : {}) })
  if (alternative) return Object.freeze({ primary: alternative })
  throw primaryError
}

/** Resolve artwork only inside the approved child's snapshot; never forward paths to the browser. */
export function resolveUserRaycastImageAsset(source: string, assets: string, readBudget?: { remaining: number }): string {
  if (Object.hasOwn(USER_RAYCAST_BUILTIN_IMAGE_DATA, source)) return USER_RAYCAST_BUILTIN_IMAGE_DATA[source]!
  if (isUserRaycastRasterSource(source)) return source
  if (decodeUserRaycastSVG(source) !== undefined) return canonicalUserRaycastSVG(source)
  const emoji = userRaycastEmojiSVG(source)
  if (emoji !== undefined) return canonicalUserRaycastSVG(`data:image/svg+xml;base64,${Buffer.from(emoji).toString('base64')}`)
  if (!source || Buffer.byteLength(source) > 4096 || source.includes('\0') || !isAbsolute(assets)) throw new Error('Invalid Grid image source')
  let file = source
  if (source.startsWith('file:')) {
    const url = new URL(source)
    if (url.hostname || url.username || url.password || url.search || url.hash) throw new Error('Invalid Grid image file URL')
    file = fileURLToPath(url)
  } else if (/^[a-z][a-z\d+.-]*:/i.test(source)) throw new Error('Unsupported Grid image protocol')
  const root = resolve(assets), path = isAbsolute(file) ? resolve(file) : resolve(root, file), suffix = relative(root, path)
  if (!suffix || suffix === '..' || suffix.startsWith('../') || isAbsolute(suffix) || suffix.split(/[\\/]/).length > 64) throw new Error('Grid image must belong to the approved assets folder')
  // Reject intermediate links as well as a linked final file. This is not an OS sandbox or mkdirat-style race isolation.
  let current = root
  const rootStat = lstatSync(current)
  if (!rootStat.isDirectory() || rootStat.isSymbolicLink()) throw new Error('Invalid Grid assets folder')
  const parts = suffix.split('/')
  for (const part of parts.slice(0, -1)) {
    current = join(current, part)
    const stat = lstatSync(current)
    if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('Linked Grid image folders are unsupported')
  }
  let limit = USER_RAYCAST_IMAGE_BYTES
  if (readBudget) {
    const stat = lstatSync(path)
    if (!stat.isFile() || stat.isSymbolicLink() || stat.size > limit) throw Error('Invalid Markdown image asset')
    if (stat.size > readBudget.remaining) throw Error('Markdown image read budget exceeded')
    limit = stat.size; readBudget.remaining -= limit
  }
  const bytes = readTrustedRaycastFile(path, limit), mime = userRaycastRasterMime(bytes)
  if (mime) return `data:${mime};base64,${bytes.toString('base64')}`
  return canonicalUserRaycastSVG(`data:image/svg+xml;base64,${bytes.toString('base64')}`)
}
