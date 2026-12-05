import { isUserRaycastListAccessoryProjection } from './user-raycast-list-accessories.ts'
import { hasUserRaycastItemIcon, userRaycastItemIconContent } from './user-raycast-item-icon.ts'
import { createUserRaycastGridImage } from './user-raycast-grid-image-renderer.ts'
import { userRaycastBrowserImageTint } from './user-raycast-image-browser-palette.ts'

const painters = new WeakMap<HTMLElement, () => void>()
export const paintUserRaycastListAccessory = (element: HTMLElement): void => painters.get(element)?.()

/** Compact relative labels; the full instant remains available to assistive technology. */
export function formatUserRaycastAccessoryDate(value: string, now = Date.now()): string {
  const delta = new Date(value).getTime() - now, distance = Math.abs(delta)
  if (distance < 60000) return 'now'
  const units = [[365 * 86400000, 'y'], [30 * 86400000, 'mo'], [7 * 86400000, 'w'], [86400000, 'd'], [3600000, 'h'], [60000, 'm']] as const
  const [size, suffix] = units.find(([size]) => distance >= size)!
  return `${delta > 0 ? 'in ' : ''}${Math.floor(distance / size)}${suffix}`
}

/** Inert, non-interactive accessory content; every icon uses the existing image admission. */
export function createUserRaycastListAccessory(document: Document, props: Record<string, unknown>, current: () => boolean, fail: (element: HTMLElement) => void, recovered?: () => void): HTMLElement {
  if (!isUserRaycastListAccessoryProjection(props)) throw Error('Invalid List accessory projection')
  const frame = document.createElement('span'), kind = props.kind, value = props.value as string | undefined
  frame.dataset.slot = 'list-accessory'; frame.className = 'inline-flex min-w-0 items-center gap-1 text-xs text-muted-foreground'
  if (typeof props.tooltip === 'string') frame.title = props.tooltip
  if (kind === 'icon' && props.tooltip) { frame.setAttribute('role', 'img'); frame.setAttribute('aria-label', props.tooltip as string) }
  if (kind === 'tag' || kind === 'tag-date') {
    frame.dataset.accessoryTag = 'true'; frame.classList.add('rounded', 'bg-muted', 'px-1.5', 'py-0.5')
  }
  let colorFailed = false
  const report = (): void => { if (!current()) return; frame.dataset.listAccessoryError = 'true'; fail(frame) }
  if (hasUserRaycastItemIcon(props)) {
    const icon = document.createElement('span'); icon.dataset.slot = 'accessory-icon'; icon.className = 'shrink-0'
    icon.style.width = icon.style.height = '16px'
    const image = createUserRaycastGridImage(document, { ...userRaycastItemIconContent(props), title: '' }, 'contain', current, {
      failed: report,
      recovered: () => {
        if (colorFailed) return
        delete frame.dataset.listAccessoryError
        recovered?.()
      },
    }, 'div', { decorative: !props.iconTooltip, unavailable: { label: 'Unsupported Icon' } })
    icon.append(image); frame.append(icon)
  }
  const dated = kind === 'date' || kind === 'tag-date'
  const label = document.createElement(dated ? 'time' : 'span'); label.className = 'max-w-48 truncate'
  if (dated) {
    frame.dataset.accessoryDate = ''
    const instant = new Date(value!)
    ;(label as HTMLTimeElement).dateTime = value!
    label.setAttribute('aria-label', instant.toLocaleString())
  } else label.textContent = value ?? ''
  if (kind !== 'icon') frame.append(label)
  const color = Object.hasOwn(props, 'colorLight') ? { light: props.colorLight as string, dark: props.colorDark as string, adjustContrast: props.colorAdjustContrast as boolean } : undefined
  const paint = (): void => {
    if (dated) label.textContent = formatUserRaycastAccessoryDate(value!)
    const ink = color ? userRaycastBrowserImageTint(document, color) : undefined
    frame.style.color = ink ?? ''
    if (kind === 'tag' || kind === 'tag-date') {
      const background = ink ?? userRaycastBrowserImageTint(document, 'raycast-secondary-text')
      frame.style.backgroundColor = `color-mix(in srgb, ${background} 16%, transparent)`
    }
  }
  painters.set(frame, () => {
    if (colorFailed || !current() || !frame.isConnected) return
    try { paint() } catch { colorFailed = true; frame.style.color = frame.style.backgroundColor = ''; report() }
  })
  paint()
  return frame
}
