import { hasUserRaycastItemIcon } from './user-raycast-item-icon.ts'
import { userRaycastImageThemePalette, userRaycastImageTint } from './user-raycast-image-tint.ts'
import { userRaycastMenuImageData, type UserRaycastMenuImageData } from './user-raycast-menu-image-data.ts'
import { userRaycastSVGModel } from './user-raycast-svg-model.ts'

export type UserRaycastMenuArtwork = Readonly<{
  light: string; dark: string; fallbackLight: string; fallbackDark: string
  templateLight: boolean; templateDark: boolean; fallbackTemplateLight: boolean; fallbackTemplateDark: boolean
  orientationLight: number; orientationDark: number; fallbackOrientationLight: number; fallbackOrientationDark: number
  tintLight: string; tintDark: string; mask: string
}>

function imageData(source: unknown, mode: 'light' | 'dark'): UserRaycastMenuImageData | undefined {
  const raster = userRaycastMenuImageData(source)
  if (raster) return raster
  if (typeof source !== 'string' || !/^data:image\/svg\+xml[;,]/i.test(source)) return
  try {
    const model = userRaycastSVGModel(source, userRaycastImageThemePalette({ mode, skinId: null, revision: 1 }))
    return { encoded: `data:application/vnd.tockteam.svg+json;base64,${Buffer.from(JSON.stringify(model)).toString('base64')}`, pixels: model.work.pixels, orientation: 1 }
  } catch { return } // Optional artwork failure preserves text, actions and other appearances.
}

/** One projection owns a finite decoded-pixel budget as well as the shared source-byte budget. */
export function createUserRaycastMenuArtwork() {
  let pixels = 0, bytes = 0
  return (props: Record<string, unknown>): UserRaycastMenuArtwork | null => {
    if (!hasUserRaycastItemIcon(props)) return null
    const result: Record<string, string | boolean | number> = {}
    for (const [field, key, rendering, mode, orientation] of [
      ['iconLight', 'light', 'templateLight', 'iconRenderingLight', 'orientationLight'], ['iconDark', 'dark', 'templateDark', 'iconRenderingDark', 'orientationDark'],
      ['iconFallbackLight', 'fallbackLight', 'fallbackTemplateLight', 'iconFallbackRenderingLight', 'fallbackOrientationLight'], ['iconFallbackDark', 'fallbackDark', 'fallbackTemplateDark', 'iconFallbackRenderingDark', 'fallbackOrientationDark'],
    ] as const) {
      const value = imageData(props[field], key === 'light' || key === 'fallbackLight' ? 'light' : 'dark')
      const admitted = value && pixels + value.pixels <= 1024 * 1024 && bytes + value.encoded.length <= 256 * 1024
      if (admitted) { pixels += value.pixels; bytes += value.encoded.length }
      result[key] = admitted ? value.encoded : ''
      result[orientation] = admitted ? value.orientation : 1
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
