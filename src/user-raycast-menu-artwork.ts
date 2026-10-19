import { hasUserRaycastItemIcon } from './user-raycast-item-icon.ts'
import { hasFileIconPNGChunks } from './user-raycast-file-icon.ts'
import { userRaycastImageTint } from './user-raycast-image-tint.ts'
import { userRaycastRasterMime } from './user-raycast-grid-content.ts'

export type UserRaycastMenuArtwork = Readonly<{
  light: string; dark: string; fallbackLight: string; fallbackDark: string
  templateLight: boolean; templateDark: boolean; fallbackTemplateLight: boolean; fallbackTemplateDark: boolean
  tintLight: string; tintDark: string; mask: string
}>

/** PNG-only native leaf. Strip ancillary metadata and animation before any AppKit decode. */
function png(source: unknown): { encoded: string; pixels: number } | undefined {
  if (typeof source !== 'string' || source.length > 87500) return
  const match = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/.exec(source)
  if (!match || match[1]!.length % 4) return
  const bytes = Buffer.from(match[1]!, 'base64')
  if (bytes.length < 45 || bytes.length > 65536 || bytes.toString('base64') !== match[1]
    || userRaycastRasterMime(bytes) !== 'image/png') return
  const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20)
  if (!width || !height || width > 256 || height > 256 || !hasFileIconPNGChunks(bytes)) return
  const chunks = [bytes.subarray(0, 8)]
  let palette = 0, sawData = false, transparency = false
  for (let offset = 8; offset < bytes.length;) {
    const size = bytes.readUInt32BE(offset), end = offset + size + 12, kind = bytes.toString('ascii', offset + 4, offset + 8)
    if (kind === 'PLTE') palette = size / 3
    if (kind === 'IDAT') sawData = true
    if (['IHDR', 'PLTE', 'IDAT', 'IEND'].includes(kind)) chunks.push(bytes.subarray(offset, end))
    else if (kind === 'tRNS') {
      if (transparency || sawData || !(bytes[25] === 0 && size === 2 || bytes[25] === 2 && size === 6 || bytes[25] === 3 && size > 0 && size <= palette)) return
      transparency = true
      chunks.push(bytes.subarray(offset, end))
    }
    offset = end
  }
  return { encoded: Buffer.concat(chunks).toString('base64'), pixels: width * height }
}

/** One projection owns a finite decoded-pixel budget as well as the shared source-byte budget. */
export function createUserRaycastMenuArtwork() {
  let pixels = 0, bytes = 0
  return (props: Record<string, unknown>): UserRaycastMenuArtwork | null => {
    if (!hasUserRaycastItemIcon(props)) return null
    const result: Record<string, string | boolean> = {}
    for (const [field, key, rendering, mode] of [
      ['iconLight', 'light', 'templateLight', 'iconRenderingLight'], ['iconDark', 'dark', 'templateDark', 'iconRenderingDark'],
      ['iconFallbackLight', 'fallbackLight', 'fallbackTemplateLight', 'iconFallbackRenderingLight'], ['iconFallbackDark', 'fallbackDark', 'fallbackTemplateDark', 'iconFallbackRenderingDark'],
    ] as const) {
      const image = png(props[field])
      const admitted = image && pixels + image.pixels <= 1024 * 1024 && bytes + image.encoded.length <= 256 * 1024
      if (admitted) { pixels += image.pixels; bytes += image.encoded.length }
      result[key] = admitted ? image.encoded : ''
      result[rendering] = Boolean(admitted && props[mode] === 'template')
    }
    for (const mode of ['light', 'dark'] as const) {
      result[mode === 'light' ? 'tintLight' : 'tintDark'] = typeof props.iconTintLight === 'string'
        ? userRaycastImageTint({ light: props.iconTintLight, dark: String(props.iconTintDark), adjustContrast: props.iconTintAdjustContrast === true }, { mode, skinId: null, revision: 1 })! : ''
    }
    result.mask = String(props.iconMask ?? '')
    return Object.freeze(result) as UserRaycastMenuArtwork
  }
}
