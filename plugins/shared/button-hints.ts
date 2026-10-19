const BUTTONS = 'button, [role="button"], input[type="button"], input[type="submit"], input[type="reset"]'
const TITLE_METADATA = 'data-tockteam-button-title'
const POLICY_CLASS = 'tockteam-no-button-hints'

/** Browser-only hint policy. Names, actions, focus and original title metadata stay intact. */
export function installButtonHintPolicy(document: Document): () => void {
  const owned = new Map<Element, Map<string, { before: string | null; after: string }>>()
  const hadClass = document.documentElement.classList.contains(POLICY_CLASS)
  document.documentElement.classList.add(POLICY_CLASS)

  const set = (element: Element, name: string, value: string): void => {
    const current = element.getAttribute(name)
    if (current === value) return
    let attributes = owned.get(element)
    if (!attributes) owned.set(element, attributes = new Map())
    const previous = attributes.get(name)
    attributes.set(name, { before: previous?.after === current ? previous.before : current, after: value })
    element.setAttribute(name, value)
  }
  const restore = (element: Element): void => {
    for (const [name, attribute] of owned.get(element) ?? []) {
      if (element.getAttribute(name) !== attribute.after) continue
      if (attribute.before === null) element.removeAttribute(name)
      else element.setAttribute(name, attribute.before)
    }
    owned.delete(element)
  }
  const suppress = (button: Element): void => {
    for (const element of [button, ...Array.from(button.querySelectorAll('[title]'))]) {
      const keepErrorTooltip = element !== button
        && !element.matches(BUTTONS)
        && element.getAttribute('role') === 'img'
        && element.hasAttribute('data-tockteam-error-tooltip')
      if (keepErrorTooltip) {
        const title = element.getAttribute('title')
        const metadata = element.getAttribute(TITLE_METADATA)
        const ownedTitle = owned.get(element)?.get('title')
        if (title === '' && metadata && ownedTitle?.after === '') set(element, 'title', metadata)
        continue
      }
      const title = element.getAttribute('title')
      if (title) {
        set(element, TITLE_METADATA, title)
        const label = owned.get(element)?.get('aria-label')
        const hasInputName = button.matches('input[type="submit"], input[type="reset"]')
          || button.matches('input[type="button"]') && !!button.getAttribute('value')?.trim()
        if (element === button && !hasInputName && !button.getAttribute('aria-labelledby')
          && (!button.getAttribute('aria-label') || label?.after === button.getAttribute('aria-label'))
          && !button.textContent?.trim()) set(button, 'aria-label', title)
      }
      // An empty title also stops a browser hint inherited from an ancestor.
      set(element, 'title', '')
    }
  }
  const scan = (root: Element | Document): void => {
    if (root.nodeType === 1) {
      const parentButton = (root as Element).closest(BUTTONS)
      if (parentButton) suppress(parentButton)
    }
    for (const button of Array.from(root.querySelectorAll(BUTTONS))) suppress(button)
  }
  const Observer = document.defaultView?.MutationObserver
  const observer = Observer ? new Observer(records => {
    for (const record of records) {
      if (record.type === 'attributes') scan(record.target as Element)
      else {
        if (record.target.nodeType === 1) {
          const button = (record.target as Element).closest(BUTTONS)
          if (button) suppress(button)
        }
        for (const node of Array.from(record.addedNodes)) if (node.nodeType === 1) scan(node as Element)
      }
    }
    // Release removed controls and elements whose button semantics have changed.
    if (records.some(record => record.removedNodes.length > 0 || record.attributeName === 'role' || record.attributeName === 'type')) {
      for (const element of owned.keys()) {
        if (!element.isConnected || element.ownerDocument !== document || !element.closest(BUTTONS)) restore(element)
      }
    }
  }) : undefined
  scan(document)
  observer?.observe(document.documentElement, {
    attributeFilter: ['title', 'role', 'type', 'data-tockteam-error-tooltip'], attributes: true, childList: true, subtree: true,
  })
  return () => {
    observer?.disconnect()
    for (const element of owned.keys()) restore(element)
    if (!hadClass) document.documentElement.classList.remove(POLICY_CLASS)
  }
}
