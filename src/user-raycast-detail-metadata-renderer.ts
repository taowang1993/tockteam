import { isUserRaycastDetailMetadataProjection, USER_RAYCAST_DETAIL_METADATA_COLOR_FIELDS } from './user-raycast-detail-metadata.ts'
import { hasUserRaycastItemIcon, userRaycastItemIconContent } from './user-raycast-item-icon.ts'
import { createUserRaycastGridImage } from './user-raycast-grid-image-renderer.ts'
import { userRaycastBrowserImageTint } from './user-raycast-image-browser-palette.ts'

const painters = new WeakMap<HTMLElement, () => void>()
export const paintUserRaycastDetailMetadataValue = (element: HTMLElement): void => painters.get(element)?.()

/** Decorate the existing value or button without changing its callback/focus owner. */
export function decorateUserRaycastDetailMetadataValue(document: Document, element: HTMLElement, kind: 'label' | 'tag', props: Record<string, unknown>, current: () => boolean, fail: () => void, recovered: () => void): void {
  const icon = hasUserRaycastItemIcon(props), colored = USER_RAYCAST_DETAIL_METADATA_COLOR_FIELDS.some(key => Object.hasOwn(props, key))
  const emptyTag = kind === 'tag' && !icon && !props.text
  if (!icon && !colored && !emptyTag) return
  element.dataset.slot = 'detail-metadata-value'
  if (kind === 'tag' && !props.text) element.setAttribute('aria-label', 'Tag')
  const report = (target = element): void => { target.dataset.detailMetadataError = 'true'; fail() }
  try {
    if (!isUserRaycastDetailMetadataProjection(kind, props)) throw Error('Invalid Detail metadata')
    element.classList.add('inline-flex', 'items-center', 'gap-1')
    const label = document.createElement('span'); label.className = 'min-w-0 break-words'; label.textContent = emptyTag ? 'Tag' : String(props.text ?? '')
    element.replaceChildren()
    if (icon) {
      const frame = document.createElement('span'), tooltip = String(props.iconTooltip ?? '')
      frame.dataset.slot = 'detail-metadata-icon'; frame.className = 'inline-flex shrink-0 items-center justify-center'
      frame.style.width = frame.style.height = '16px'; frame.title = tooltip
      if (tooltip) { frame.setAttribute('role', 'img'); frame.setAttribute('aria-label', tooltip) }
      else frame.setAttribute('aria-hidden', 'true')
      const image = createUserRaycastGridImage(document, { ...userRaycastItemIconContent(props), title: '', contentTooltip: '' }, 'contain', current, {
        failed: () => report(frame),
        recovered: () => { delete frame.dataset.detailMetadataError; recovered() },
      }, 'span')
      image.setAttribute('aria-hidden', 'true'); frame.append(image); element.append(frame)
      if (kind === 'tag' && !props.text) element.setAttribute('aria-label', tooltip || 'Tag')
    }
    element.append(label)
    const paint = (): void => {
      if (!colored) return
      const ink = userRaycastBrowserImageTint(document, { light: props.colorLight as string, dark: props.colorDark as string, adjustContrast: props.colorAdjustContrast as boolean })
      if (!ink) throw Error('Invalid Detail metadata color')
      element.style.color = ink
      if (kind === 'tag') element.style.backgroundColor = `color-mix(in srgb, ${ink} 16%, transparent)`
    }
    painters.set(element, () => {
      if (!current() || !element.isConnected) return
      try { paint() } catch { element.style.color = element.style.backgroundColor = ''; report() }
    })
    paint()
  } catch {
    element.textContent = typeof props.text === 'string' ? props.text.slice(0, 512) : ''
    report()
  }
}
