/** Positions a fixed popup beside its field. Returns true when it opens upward. */
export function placeUserRaycastFieldPopup(
  field: HTMLElement, popup: HTMLElement, maxWidth: number, maxHeight: number, align: 'left' | 'right',
  belowBoundary?: HTMLElement,
): boolean {
  const viewport = field.ownerDocument.defaultView!
  const bounds = field.getBoundingClientRect()
  const inset = 8, gap = 4
  const viewportBottom = viewport.innerHeight - inset
  const bottom = belowBoundary ? Math.min(viewportBottom, belowBoundary.getBoundingClientRect().top - gap) : viewportBottom
  const below = Math.max(0, bottom - bounds.bottom - gap)
  const above = Math.max(0, bounds.top - gap - inset)
  const width = Math.min(maxWidth, Math.max(0, viewport.innerWidth - 2 * inset))
  const left = align === 'left' ? bounds.left : bounds.right - width
  popup.style.width = `${width}px`
  popup.style.left = `${Math.max(inset, Math.min(left, viewport.innerWidth - width - inset))}px`
  popup.style.maxHeight = `${Math.min(maxHeight, Math.max(above, below))}px`
  const height = popup.getBoundingClientRect().height
  const opensUp = height > below && above > below
  popup.style.top = `${opensUp ? bounds.top - gap - height : bounds.bottom + gap}px`
  return opensUp
}
