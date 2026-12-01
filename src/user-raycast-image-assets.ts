import { lstatSync } from 'node:fs'
import { extname, isAbsolute, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readTrustedRaycastFile } from './trusted-raycast-artifact-admission.ts'
import { decodeUserRaycastSVG, isUserRaycastRasterSource, USER_RAYCAST_IMAGE_BYTES, userRaycastRasterMime } from './user-raycast-grid-content.ts'
import { canonicalUserRaycastSVG } from './user-raycast-svg.ts'
import { userRaycastEmojiSVG } from './user-raycast-image-emoji.ts'
import { USER_RAYCAST_BUILTIN_IMAGE_DATA } from './user-raycast-builtin-image-data.ts'

export type UserRaycastResolvedImage = Readonly<{ source: string; rendering?: 'template' }>

/** The private rendering mode is assigned only after recognizing a pinned built-in. */
export function resolveUserRaycastImageSource(source: string, assets: string, preferDarkAsset = false): UserRaycastResolvedImage {
  return Object.freeze({ source: resolveUserRaycastImageAsset(source, assets, undefined, preferDarkAsset),
    ...(Object.hasOwn(USER_RAYCAST_BUILTIN_IMAGE_DATA, source) ? { rendering: 'template' as const } : {}) })
}

/** Resolve one appearance independently, promoting a valid fallback only once. */
export function resolveUserRaycastImagePair(source: string, fallback: string | undefined, assets: string, darkAssets?: Readonly<{ primary: boolean; fallback: boolean }>): Readonly<{ primary: UserRaycastResolvedImage; fallback?: UserRaycastResolvedImage }> {
  let primary: UserRaycastResolvedImage | undefined, alternative: UserRaycastResolvedImage | undefined, primaryError: unknown
  try { primary = resolveUserRaycastImageSource(source, assets, darkAssets?.primary) } catch (error) { primaryError = error }
  if (fallback !== undefined) { try { alternative = resolveUserRaycastImageSource(fallback, assets, darkAssets?.fallback) } catch { /* An unavailable optional fallback must not discard a valid primary. */ } }
  if (primary) return Object.freeze({ primary, ...(alternative ? { fallback: alternative } : {}) })
  if (alternative) return Object.freeze({ primary: alternative })
  throw primaryError
}

/** Resolve artwork only inside the approved child's snapshot; never forward paths to the browser. */
export function resolveUserRaycastImageAsset(source: string, assets: string, readBudget?: { remaining: number }, preferDarkAsset = false): string {
  if (Object.hasOwn(USER_RAYCAST_BUILTIN_IMAGE_DATA, source)) return USER_RAYCAST_BUILTIN_IMAGE_DATA[source]!
  if (isUserRaycastRasterSource(source)) return source
  if (decodeUserRaycastSVG(source) !== undefined) return canonicalUserRaycastSVG(source)
  const emoji = userRaycastEmojiSVG(source)
  if (emoji !== undefined) return canonicalUserRaycastSVG(`data:image/svg+xml;base64,${Buffer.from(emoji).toString('base64')}`)
  const path = approvedAssetPath(source, assets)
  const dark = preferDarkAsset ? darkAssetPath(path) : undefined
  if (dark) {
    try { return readImageAsset(dark, readBudget) } catch { /* Try the base asset with the remaining budget. */ }
  }
  return readImageAsset(path, readBudget)
}

function darkAssetPath(path: string): string | undefined {
  const extension = extname(path), stem = path.slice(0, path.length - extension.length)
  return extension && !stem.endsWith('@dark') ? stem + '@dark' + extension : undefined
}

/** A missing sibling uses the existing base resource key and work budget. */
export function hasUserRaycastDarkAsset(source: string, assets: string): boolean {
  try {
    const dark = darkAssetPath(approvedAssetPath(source, assets))
    if (!dark) return false
    const stat = lstatSync(dark)
    return stat.isFile() && stat.size <= USER_RAYCAST_IMAGE_BYTES
  } catch { return false }
}

function approvedAssetPath(source: string, assets: string): string {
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
  return path
}

function readImageAsset(path: string, readBudget?: { remaining: number }): string {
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
