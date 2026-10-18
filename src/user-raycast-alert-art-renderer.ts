import { isUserRaycastBrowserImageSource } from './user-raycast-svg-content.ts'

/** Bind only inert image bytes after installing the error handler; never load a path or URL. */
export function bindUserRaycastAlertArtwork(document: Document, active: () => boolean): () => void {
  const view = document.defaultView, frame = document.getElementById('alert-art-frame')
  const primary = document.getElementById('alert-art'), fallback = document.getElementById('alert-art-fallback')
  const tint = document.getElementById('alert-art-tint')
  if (!frame && !primary && !fallback && !tint) return () => {}
  if (!view || !frame || !(primary instanceof view.HTMLImageElement) || !frame.contains(primary)
    || fallback !== null && (!(fallback instanceof view.HTMLImageElement) || !frame.contains(fallback))
    || tint !== null && !frame.contains(tint) || frame.dataset.image !== 'primary'
    || ![undefined, 'circle', 'roundedRectangle'].includes(frame.dataset.mask)
    || ![primary, ...(fallback ? [fallback] : [])].every(image => !image.hasAttribute('src') && isUserRaycastBrowserImageSource(document, image.dataset.source))) {
    throw Error('Alert artwork document is incomplete')
  }
  const backup = fallback as HTMLImageElement | null
  let disposed = false, state: 'primary' | 'fallback' | 'failed' = 'primary'
  const live = (): boolean => !disposed && active()
  const load = (image: HTMLImageElement): void => {
    image.src = image.dataset.source!
    if (live() && image.complete && image.naturalWidth === 0) fail(image)
  }
  const fail = (image: EventTarget | null): void => {
    if (!live() || state === 'failed') return
    if (image === primary && state === 'primary') {
      primary.hidden = true
      if (backup) {
        state = 'fallback'; frame.dataset.image = state; backup.hidden = false; load(backup)
        return
      }
    } else if (image !== backup || state !== 'fallback') return
    state = 'failed'; frame.dataset.image = state
    primary.hidden = true
    if (backup) backup.hidden = true
    if (tint) tint.hidden = true
  }
  const onError = (event: Event): void => fail(event.target)
  document.addEventListener('error', onError, true)
  load(primary)
  return () => { disposed = true; document.removeEventListener('error', onError, true) }
}
