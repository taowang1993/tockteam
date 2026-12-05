import { isUserRaycastEmptyViewProjection } from './user-raycast-empty-view.ts'
import { createUserRaycastGridImage } from './user-raycast-grid-image-renderer.ts'
import { hasUserRaycastItemIcon, userRaycastItemIconContent } from './user-raycast-item-icon.ts'
import type { UserRaycastFieldNode as Node } from './launcher-user-raycast-fields.ts'

/** Empty-state layout uses the shared artwork renderer and the caller's owned action lane. */
export function createUserRaycastEmptyView(document: Document, node: Node | undefined, options: {
  fallbackTitle: string
  current: () => boolean
  actions: readonly Node[]
  createAction: (action: Node, visible: () => boolean) => HTMLButtonElement
  failed: () => void
  recovered: () => void
}): HTMLElement {
  const frame = document.createElement('div'), hint = document.createElement('h2')
  frame.dataset.slot = 'empty-view'; frame.className = 'flex min-h-48 min-w-0 flex-col items-center justify-center gap-3 py-8 text-center'
  const failed = (): void => { frame.dataset.emptyImageError = 'true'; options.failed() }
  const props = node?.props, valid = node === undefined || isUserRaycastEmptyViewProjection(props)
  if (!valid) failed()
  else if (props && hasUserRaycastItemIcon(props)) {
    const artwork = document.createElement('span'); artwork.dataset.slot = 'empty-view-icon'; artwork.setAttribute('aria-hidden', 'true'); artwork.title = String(props.iconTooltip ?? '')
    artwork.className = 'inline-flex max-w-full shrink-0 items-center justify-center'; artwork.style.width = artwork.style.height = '128px'
    try {
      artwork.append(createUserRaycastGridImage(document, { ...userRaycastItemIconContent(props), title: '', contentTooltip: '' }, 'contain', options.current, {
        failed,
        recovered: () => { delete frame.dataset.emptyImageError; options.recovered() },
      }, 'span'))
    } catch { artwork.textContent = '?'; failed() }
    frame.append(artwork)
  }
  hint.className = 'm-0 min-w-0 max-w-full break-words text-base font-medium text-foreground'
  hint.textContent = valid ? String(props?.title ?? options.fallbackTitle) : 'Empty View Unavailable'; frame.append(hint)
  if (valid && props?.description) {
    const description = document.createElement('p'); description.className = 'm-0 min-w-0 max-w-prose break-words text-sm text-muted-foreground'; description.textContent = String(props.description); frame.append(description)
  }
  if (valid && node && options.actions.length) {
    const toolbar = document.createElement('div'); toolbar.setAttribute('role', 'group'); toolbar.setAttribute('aria-label', 'Empty View Actions'); toolbar.className = 'flex min-w-0 flex-wrap justify-center gap-2'
    const visible = () => options.current() && frame.isConnected
    for (const action of options.actions) if (typeof action.props.actionEventId === 'string') toolbar.append(options.createAction(action, visible))
    frame.append(toolbar)
  }
  return frame
}
