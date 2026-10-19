/** Return the first alert with no HTML hidden attribute or Tailwind `hidden` ancestor. */
export function userRaycastUnhiddenAlert(root: ParentNode, selector = '[role="alert"]'): HTMLElement | null {
  for (const alert of root.querySelectorAll<HTMLElement>(selector)) {
    let element: HTMLElement | null = alert
    let hidden = false
    while (element) {
      if (element.hasAttribute('hidden') || element.classList.contains('hidden')) {
        hidden = true
        break
      }
      element = element.parentElement
    }
    if (!hidden) return alert
  }
  return null
}
