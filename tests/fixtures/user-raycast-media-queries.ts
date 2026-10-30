/** Keep global media guards while allowing the one pre-existing, unused settings preview. */
export function createUserRaycastMediaQueries(document: Document) {
  const preview = document.querySelector<HTMLImageElement>('[aria-label="Extension Icon"] img')
  const parent = preview?.parentElement
  const unusedPreview = (node: Element): boolean => node === preview && preview !== null && preview.parentElement === parent
    && preview.hidden === true && preview.getAttribute('hidden') === '' && preview.alt === '' && preview.className === 'size-20 rounded-md'
    && preview.getAttributeNames().length === 3 && ['class', 'alt', 'hidden'].every(name => preview.hasAttribute(name))
    && preview.onload === null && preview.onerror === null
  function querySelector<K extends keyof HTMLElementTagNameMap>(selector: K): HTMLElementTagNameMap[K] | null
  function querySelector<T extends Element = Element>(selector: string): T | null
  function querySelector(selector: string): Element | null {
    return [...document.querySelectorAll(selector)].find(node => !unusedPreview(node)) ?? null
  }
  function querySelectorAll<K extends keyof HTMLElementTagNameMap>(selector: K): HTMLElementTagNameMap[K][]
  function querySelectorAll<T extends Element = Element>(selector: string): T[]
  function querySelectorAll(selector: string): Element[] {
    return [...document.querySelectorAll(selector)].filter(node => !unusedPreview(node))
  }
  return { querySelector, querySelectorAll }
}
