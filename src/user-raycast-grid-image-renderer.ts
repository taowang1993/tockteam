import { decodeUserRaycastSVG, isUserRaycastGridImageProjection, USER_RAYCAST_GRID_IMAGE_RENDERING_FIELDS } from './user-raycast-grid-content.ts'
import { isUserRaycastBrowserImageSource } from './user-raycast-svg-content.ts'

const painters = new WeakMap<HTMLElement, () => void>()
export const paintUserRaycastGridImage = (frame: HTMLElement): void => painters.get(frame)?.()

/** Independently validate all resources before any load or CSS assignment. */
export function createUserRaycastGridImage(document: Document, props: Record<string, unknown>, fit: string, current: () => boolean, fail: () => void): HTMLElement {
  if (!isUserRaycastGridImageProjection(props)) throw Error('Invalid Grid image projection')
  const sources: Record<string, string> = {}, templates = new Set<string>()
  for (const [key, rendering] of Object.entries(USER_RAYCAST_GRID_IMAGE_RENDERING_FIELDS)) {
    if (!Object.hasOwn(props, key)) continue
    const source = props[key]
    if (typeof source !== 'string' || !isUserRaycastBrowserImageSource(document, source)) throw Error('Invalid Grid image resource')
    const svg = decodeUserRaycastSVG(source)
    // A valid raw SVG URL may contain CSS delimiters. Only base64 enters mask-image.
    sources[key] = svg === undefined ? source : `data:image/svg+xml;base64,${btoa(Array.from(new TextEncoder().encode(svg), byte => String.fromCharCode(byte)).join(''))}`
    if (props[rendering] === 'template') templates.add(key)
  }
  const frame = document.createElement('div'), mask = props.contentMask
  frame.dataset.gridImageLight = ''; frame.style.position = 'relative'; frame.style.width = frame.style.height = '100%'
  if (mask === 'circle') { frame.style.borderRadius = '50%'; frame.style.clipPath = 'circle(closest-side)' }
  else if (mask === 'roundedRectangle') frame.style.borderRadius = '12%'
  if (mask) frame.style.overflow = 'hidden'
  const alt = String(props.contentTooltip ?? props.title ?? 'Image Content'), title = String(props.contentTooltip ?? '')
  let mode: 'light' | 'dark' | undefined, generation = 0
  const show = (key: string, fallback: boolean): void => {
    const version = ++generation, image = document.createElement('img'), source = sources[key]!
    image.alt = alt; image.title = title
    image.style.width = image.style.height = '100%'; image.style.objectFit = fit; image.style.display = 'block'
    if (mask === 'circle') { image.style.borderRadius = '50%'; image.style.clipPath = 'circle(closest-side)' }
    else if (mask === 'roundedRectangle') image.style.borderRadius = '12%'
    frame.replaceChildren(image)
    if (templates.has(key)) {
      image.style.opacity = '0'
      const paint = document.createElement('span')
      paint.dataset.gridImageTint = ''; paint.setAttribute('aria-hidden', 'true')
      Object.assign(paint.style, { position: 'absolute', inset: '0', pointerEvents: 'none', backgroundColor: 'var(--dsw-alias-label-primary)',
        maskImage: `url("${source}")`, maskMode: 'alpha', maskSize: fit, maskPosition: 'center', maskRepeat: 'no-repeat' })
      frame.append(paint)
    }
    const alive = (): boolean => current() && frame.isConnected && version === generation && image.parentElement === frame
    const failed = (): void => {
      if (!alive()) return
      const next = mode === 'light' ? 'contentFallbackLight' : 'contentFallbackDark'
      if (!fallback && sources[next]) show(next, true)
      else { generation++; fail() }
    }
    image.addEventListener('error', failed, { once: true })
    image.src = source
    // Covers a cached decode failure after the newly returned frame is attached.
    queueMicrotask(() => { if (alive() && image.complete && image.naturalWidth === 0) failed() })
  }
  const paint = (): void => {
    if (!current()) return
    const selected = document.documentElement.style.colorScheme === 'light' ? 'light' : 'dark'
    if (selected === mode) return
    mode = selected
    show(selected === 'light' ? 'contentLight' : 'contentDark', false)
  }
  painters.set(frame, paint); paint()
  return frame
}
