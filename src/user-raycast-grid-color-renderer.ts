import { isUserRaycastGridColorProjection } from './user-raycast-grid-content.ts'
import { userRaycastBrowserImageTint } from './user-raycast-image-browser-palette.ts'

const painters = new WeakMap<HTMLElement, () => void>()
export const paintUserRaycastGridColor = (swatch: HTMLElement): void => painters.get(swatch)?.()

/** Keep legacy/no-adjust swatches in their native notation; adjusted colors use canonical RGBA. */
export function createUserRaycastGridColor(document: Document, props: Record<string, unknown>, current: () => boolean, fail: () => void): HTMLElement {
  if (!isUserRaycastGridColorProjection(props)) throw Error('Invalid Grid color projection')
  const light = props.contentColorLight as string, dark = props.contentColorDark as string, automatic = props.contentColorAdjustContrast === true
  const swatch = document.createElement('div')
  swatch.setAttribute('role', 'img'); swatch.style.width = swatch.style.height = '100%'
  swatch.dataset.gridColorLight = light; swatch.dataset.gridColorDark = dark
  swatch.title = String(props.contentTooltip ?? '')
  swatch.setAttribute('aria-label', String(props.contentTooltip ?? props.title ?? 'Color Content'))
  // This one owned legacy alias is a semantic token, never a caller-selected CSS variable.
  const tintToken = (value: string): string => value === 'var(--dsw-alias-label-secondary)' ? 'SecondaryText' : value
  if (!automatic) for (const value of [light, dark]) {
    swatch.style.backgroundColor = ''; swatch.style.backgroundColor = value
    if (!swatch.style.backgroundColor) throw Error('Invalid Grid color')
  }
  const paint = (): void => {
    swatch.style.backgroundColor = automatic ? userRaycastBrowserImageTint(document, { light: tintToken(light), dark: tintToken(dark) })
      : document.documentElement.style.colorScheme === 'light' ? light : dark
  }
  painters.set(swatch, () => { if (current() && swatch.isConnected) { try { paint() } catch { fail() } } })
  paint()
  return swatch
}
