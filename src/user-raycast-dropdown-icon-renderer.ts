import { isUserRaycastDropdownItemProjection } from './user-raycast-dropdown-item.ts'
import { hasUserRaycastItemIcon, userRaycastItemIconContent } from './user-raycast-item-icon.ts'
import { createUserRaycastGridImage, type UserRaycastImageFeedback } from './user-raycast-grid-image-renderer.ts'

/** Icons decorate the existing choice; the title remains its accessible name. */
export function createUserRaycastDropdownIcon(document: Document, props: Record<string, unknown>, current: () => boolean, feedback: UserRaycastImageFeedback): HTMLElement | undefined {
  if (!hasUserRaycastItemIcon(props)) return
  const frame = document.createElement('span')
  frame.dataset.slot = 'dropdown-icon'; frame.setAttribute('aria-hidden', 'true')
  frame.className = 'inline-flex shrink-0 items-center justify-center'
  frame.style.width = frame.style.height = '16px'
  const report = (): void => { frame.dataset.dropdownIconError = 'true'; feedback.failed() }
  try {
    if (!isUserRaycastDropdownItemProjection(props)) throw Error('Invalid dropdown item')
    frame.title = String(props.iconTooltip ?? '')
    frame.append(createUserRaycastGridImage(document, { ...userRaycastItemIconContent(props), title: '', contentTooltip: '' }, 'contain', current, {
      failed: report,
      recovered: () => { delete frame.dataset.dropdownIconError; feedback.recovered() },
    }, 'span'))
  } catch { frame.textContent = '?'; report() }
  return frame
}
