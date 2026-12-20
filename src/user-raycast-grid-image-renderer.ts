import { isUserRaycastGridImageProjection, USER_RAYCAST_GRID_IMAGE_RENDERING_FIELDS, USER_RAYCAST_GRID_IMAGE_STATE_FIELDS } from './user-raycast-grid-content.ts'
import { prepareUserRaycastBrowserImage, userRaycastBrowserImagePalette, userRaycastBrowserImageTint } from './user-raycast-image-browser-palette.ts'
import type { UserRaycastMarkdownImageSize } from './user-raycast-markdown-image.ts'

const painters = new WeakMap<HTMLElement, () => void>()
export const paintUserRaycastGridImage = (frame: HTMLElement): void => painters.get(frame)?.()

export type UserRaycastImageFeedback = { failed(): void; recovered(): void }
type ImageFailureFeedback = (() => void) | UserRaycastImageFeedback

/** Independently validate all resources before any load or CSS assignment. */
export function createUserRaycastGridImage(document: Document, props: Record<string, unknown>, fit: string, current: () => boolean, feedback: ImageFailureFeedback, tagName: 'div' | 'span' = 'div', options: {
    natural?: UserRaycastMarkdownImageSize & { alt: string; title?: string }
    templateColor?: string
    decorative?: boolean
    unavailable?: { label: string; text?: string }
  } = {}): HTMLElement {
  if (!isUserRaycastGridImageProjection(props)) throw Error('Invalid Grid image projection')
  const { natural, templateColor = 'var(--dsw-alias-label-primary)', decorative, unavailable } = options
  const sources: Record<string, ReturnType<typeof prepareUserRaycastBrowserImage>> = {}, templates = new Set<string>()
  for (const [key, rendering] of Object.entries(USER_RAYCAST_GRID_IMAGE_RENDERING_FIELDS)) {
    if (!Object.hasOwn(props, key)) continue
    sources[key] = prepareUserRaycastBrowserImage(document, props[key])
    if (props[rendering] === 'template') templates.add(key)
  }
  const frame = document.createElement(tagName), mask = props.contentMask
  const tint = Object.hasOwn(props, 'contentTintLight') ? { light: props.contentTintLight as string, dark: props.contentTintDark as string, adjustContrast: props.contentTintAdjustContrast as boolean } : undefined
  frame.dataset.gridImageLight = ''; frame.style.position = 'relative'; frame.style.width = frame.style.height = '100%'
  if (natural) { frame.style.width = frame.style.height = ''; frame.style.display = 'inline-block'; frame.style.maxWidth = '100%'; frame.style.verticalAlign = 'middle' }
  if (mask === 'circle') { frame.style.borderRadius = '50%'; frame.style.clipPath = 'circle(closest-side)' }
  else if (mask === 'roundedRectangle') frame.style.borderRadius = '12%'
  if (mask) frame.style.overflow = 'hidden'
  const alt = natural?.alt ?? String(props.contentTooltip ?? props.title ?? 'Image Content'), title = natural?.title ?? String(props.contentTooltip ?? '')
  let mode: 'light' | 'dark' | undefined, generation = 0, shownKey: string | undefined, shownFallback = false, shownSource: string | undefined
  let shownPaint: HTMLElement | undefined
  const tintColor = (): string => tint ? userRaycastBrowserImageTint(document, tint) : templateColor
  const resolve = (key: string): string => {
    const image = sources[key]!
    return image.resolve(image.usesPalette ? userRaycastBrowserImagePalette(document) : undefined)
  }
  let awaitingRecovery = false
  const showState = (state: 'loading' | 'unavailable'): void => {
    generation++; shownKey = undefined; shownPaint = undefined; shownSource = undefined
    const placeholder = state === 'unavailable' ? unavailable : undefined
    frame.dataset.gridImageState = state; frame.setAttribute('role', 'img')
    if (placeholder) frame.removeAttribute('aria-hidden')
    else if (decorative) frame.setAttribute('aria-hidden', 'true')
    frame.setAttribute('aria-label', placeholder?.label ?? `${state === 'loading' ? 'Loading Image…' : 'Image Unavailable'}${alt ? ': ' + alt : ''}`)
    const marker = document.createElement('span'); marker.setAttribute('aria-hidden', 'true')
    marker.textContent = state === 'loading' ? '…' : placeholder?.text ?? '?'
    Object.assign(marker.style, { display: 'grid', placeItems: 'center', width: '100%', height: '100%', overflow: 'hidden' })
    frame.replaceChildren(marker)
  }
  const reportFailure = (): void => {
    if (typeof feedback === 'function') { generation++; feedback(); return }
    showState('unavailable')
    awaitingRecovery = true
    feedback.failed()
  }
  const fallbackKey = (): 'contentFallbackLight' | 'contentFallbackDark' => mode === 'light' ? 'contentFallbackLight' : 'contentFallbackDark'
  const showFallback = (): void => {
    const next = fallbackKey()
    if (sources[next]) show(next, true)
    else if (props[USER_RAYCAST_GRID_IMAGE_STATE_FIELDS[next]] === 'loading') showState('loading')
    else reportFailure()
  }
  const show = (key: string, fallback: boolean): void => {
    const source = resolve(key), color = tintColor(), version = ++generation, image = document.createElement('img')
    shownKey = key; shownFallback = fallback; shownSource = source
    delete frame.dataset.gridImageState; frame.removeAttribute('role'); frame.removeAttribute('aria-label')
    if (decorative) frame.setAttribute('aria-hidden', 'true')
    image.alt = alt; image.title = title
    image.style.width = image.style.height = '100%'; image.style.objectFit = fit; image.style.display = 'block'
    if (natural) {
      image.style.width = natural.width === undefined ? 'auto' : `${natural.width}px`
      image.style.height = natural.height === undefined ? 'auto' : `${natural.height}px`
      image.style.maxWidth = '100%'
    }
    if (mask === 'circle') { image.style.borderRadius = '50%'; image.style.clipPath = 'circle(closest-side)' }
    else if (mask === 'roundedRectangle') image.style.borderRadius = '12%'
    frame.replaceChildren(image)
    shownPaint = undefined
    if (tint || templates.has(key)) {
      image.style.opacity = '0'
      const paint = document.createElement('span')
      paint.dataset.gridImageTint = ''; paint.setAttribute('aria-hidden', 'true')
      Object.assign(paint.style, { position: 'absolute', inset: '0', pointerEvents: 'none', backgroundColor: color,
        maskImage: `url("${source}")`, maskMode: 'alpha', maskSize: fit, maskPosition: 'center', maskRepeat: 'no-repeat' })
      frame.append(paint)
      shownPaint = paint
    }
    const alive = (): boolean => current() && frame.isConnected && version === generation && image.parentElement === frame
    if (mask && fit === 'contain' && !natural) {
      // object-fit leaves the gutters inside the element's clip. Size both layers
      // to the decoded picture instead, so resizing the tile keeps the mask aligned.
      frame.style.containerType = 'size'
      frame.style.display = 'block'
      image.addEventListener('load', () => {
        if (!alive() || !image.naturalWidth || !image.naturalHeight) return
        const box = {
          position: 'absolute', inset: '0', margin: 'auto', maxWidth: '100%', maxHeight: '100%',
          width: `${100 * image.naturalWidth / image.naturalHeight}cqh`,
          height: `${100 * image.naturalHeight / image.naturalWidth}cqw`,
          borderRadius: image.style.borderRadius, clipPath: image.style.clipPath,
        }
        Object.assign(image.style, box)
        if (shownPaint) Object.assign(shownPaint.style, box)
      }, { once: true })
    }
    const failed = (): void => {
      if (!alive()) return
      if (!fallback) { try { showFallback() } catch { reportFailure() } }
      else reportFailure()
    }
    image.addEventListener('error', failed, { once: true })
    if (awaitingRecovery && typeof feedback !== 'function') {
      image.addEventListener('load', () => {
        if (!alive()) return
        awaitingRecovery = false
        feedback.recovered()
      }, { once: true })
    }
    image.src = source
    // Covers a cached decode failure after the newly returned frame is attached.
    queueMicrotask(() => { if (alive() && image.complete && image.naturalWidth === 0) failed() })
  }
  const paint = (): void => {
    if (!current()) return
    const selected = document.documentElement.style.colorScheme === 'light' ? 'light' : 'dark'
    if (selected === mode) {
      if (shownKey && sources[shownKey]!.usesPalette && resolve(shownKey) !== shownSource) show(shownKey, shownFallback)
      else if (shownPaint && tint) shownPaint.style.backgroundColor = tintColor()
      return
    }
    mode = selected
    const primary = selected === 'light' ? 'contentLight' : 'contentDark', state = props[USER_RAYCAST_GRID_IMAGE_STATE_FIELDS[primary]]
    if (state === 'loading') showState('loading')
    else if (state === 'unavailable') {
      const fallback = fallbackKey(), nextState = props[USER_RAYCAST_GRID_IMAGE_STATE_FIELDS[fallback]]
      if (sources[fallback]) show(fallback, true)
      else showState(nextState === 'loading' ? 'loading' : 'unavailable')
    } else show(primary, false)
  }
  painters.set(frame, () => { try { paint() } catch { reportFailure() } }); paint()
  return frame
}
