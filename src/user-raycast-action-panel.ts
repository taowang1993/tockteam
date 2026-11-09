import fuzzysort from 'fuzzysort'
import type { UserRaycastFieldNode as Node } from './launcher-user-raycast-fields.ts'

type Scope = Readonly<{ node: Node; formId?: string }>
type Entry = Readonly<{ action: Node; section: Node; title: string; formId?: string }>
let sequence = 0
const setHidden = (element: HTMLElement, hidden: boolean): void => {
  element.hidden = hidden
  // The launcher loads utilities without a global CSS reset; flex overrides the UA hidden rule.
  element.style.display = hidden ? 'none' : ''
}

/** Flatten only admitted action nodes; section identity survives loose and untitled groups. */
function entries(scopes: readonly Scope[]): Entry[] {
  const result: Entry[] = []
  for (const scope of scopes) {
    const visit = (node: Node | string, section = scope.node, title = ''): void => {
      if (typeof node === 'string' || node.type === 'raycast-detail-markdown-link' || node.type === 'raycast-detail-markdown-image') return
      if (node.type === 'raycast-action') {
        if (typeof node.props.actionEventId === 'string') result.push({ action: node, section, title, ...(scope.formId === undefined ? {} : { formId: scope.formId }) })
        return
      }
      const grouped = node.type === 'raycast-action-section'
      for (const child of node.children) visit(child, grouped ? node : section, grouped ? String(node.props.title ?? '') : title)
    }
    visit(scope.node)
  }
  return result
}

/** Renderer-only search and focus. Every result still uses the owning view's existing action path. */
export function createUserRaycastActionPanel(document: Document, options: Readonly<{
  create: (node: Node, current: () => boolean, formId?: string) => HTMLButtonElement
  retire: () => void
  restoreFocus: () => void
  changed: () => void
}>) {
  const element = document.createElement('div'), trigger = document.createElement('button'), panel = document.createElement('section')
  const title = document.createElement('h2'), results = document.createElement('div'), empty = document.createElement('p'), search = document.createElement('input')
  const id = `extension-actions-${++sequence}`
  element.className = 'relative mt-auto flex shrink-0 justify-end'
  trigger.type = 'button'; trigger.textContent = 'Actions'; trigger.setAttribute('aria-label', 'Actions'); trigger.setAttribute('aria-haspopup', 'dialog'); trigger.setAttribute('aria-expanded', 'false'); trigger.setAttribute('aria-controls', id)
  trigger.setAttribute('aria-keyshortcuts', /^win/i.test(document.defaultView?.navigator.platform ?? '') ? 'Control+K' : 'Meta+K')
  trigger.className = 'rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-50'
  const hint = document.createElement('kbd'); hint.textContent = /^win/i.test(document.defaultView?.navigator.platform ?? '') ? 'Ctrl K' : '⌘ K'; hint.setAttribute('aria-hidden', 'true'); hint.className = 'ml-2 text-xs text-muted-foreground'; trigger.append(hint)
  panel.id = id; setHidden(panel, true); panel.dataset.slot = 'action-panel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Extension Actions')
  panel.className = 'absolute bottom-full right-0 z-20 mb-2 flex max-h-[min(32rem,70vh)] w-80 max-w-[calc(100vw-2rem)] min-w-0 flex-col overflow-auto rounded-lg border border-border bg-surface text-foreground shadow-lg'
  title.textContent = 'Actions'; title.className = 'm-0 px-3 pb-1 pt-3 text-xs font-medium text-muted-foreground'
  results.id = id+'-results'; results.setAttribute('role', 'listbox'); results.setAttribute('aria-label', 'Available Actions'); results.className = 'min-h-0 overflow-y-auto p-2'
  search.type = 'text'; search.maxLength = 256; search.placeholder = 'Search Actions…'; search.setAttribute('aria-label', 'Search Actions'); search.setAttribute('role', 'combobox'); search.setAttribute('aria-autocomplete', 'list'); search.setAttribute('aria-controls', results.id); search.setAttribute('aria-expanded', 'true')
  search.className = 'min-w-0 shrink-0 border-0 border-t border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:outline-foreground'
  empty.textContent = 'No Results'; empty.hidden = true; empty.setAttribute('role', 'status'); empty.className = 'm-0 px-3 py-2 text-center text-sm text-muted-foreground'
  panel.append(title, results, empty, search); element.append(trigger, panel); setHidden(element, true)
  let source: Entry[] = [], context = '', generation = 0, opened = false, blocked = false, disposed = false, query = '', selected = '', composing = false
  let previousFocus: HTMLElement | undefined, controls: HTMLButtonElement[] = []
  const select = (index: number): void => {
    selected = controls[index]?.dataset.userRaycastAction ?? ''
    for (const control of controls) {
      const current = control.dataset.userRaycastAction === selected
      control.setAttribute('aria-selected', String(current))
      control.style.backgroundColor = current ? 'var(--dsw-alias-bg-layer-3, color-mix(in srgb, CanvasText 16%, Canvas))' : ''
      if (current) { search.setAttribute('aria-activedescendant', control.id); control.scrollIntoView?.({ block: 'nearest' }) }
    }
    if (!selected) search.removeAttribute('aria-activedescendant')
  }
  const close = (restore = true): void => {
    if (!opened) return
    const hadFocus = panel.contains(document.activeElement)
    opened = false; generation++; options.retire(); setHidden(panel, true); results.replaceChildren(); controls = []
    options.changed()
    trigger.setAttribute('aria-expanded', 'false'); search.removeAttribute('aria-activedescendant')
    if (restore) {
      const target = previousFocus !== document.body && previousFocus?.isConnected && !previousFocus.closest('[hidden], [inert], [aria-hidden="true"]') && !(previousFocus as HTMLButtonElement).disabled ? previousFocus : trigger
      if (target.isConnected && !target.closest('[hidden]') && !(target as HTMLButtonElement).disabled) target.focus()
      else if (hadFocus) options.restoreFocus()
    } else if (hadFocus) options.restoreFocus()
  }
  const paint = (): void => {
    const hadFocus = panel.contains(document.activeElement)
    const version = ++generation, wanted = query.trim(), next: HTMLElement[] = []
    options.retire()
    controls = []
    let previous: Node | undefined
    const groups: Entry[][] = []
    for (const entry of source) {
      if (entry.section !== previous) groups.push([])
      groups.at(-1)!.push(entry); previous = entry.section
    }
    for (const group of groups) {
      const matches = group.flatMap(entry => {
        const match = wanted ? fuzzysort.single(wanted, String(entry.action.props.title ?? 'Run Action')) : undefined
        return !wanted || match ? [{ entry, score: match?.score ?? 0 }] : []
      })
      if (wanted) matches.sort((left, right) => right.score-left.score)
      if (!matches.length) continue
      const groupElement = document.createElement('div'); groupElement.setAttribute('role', 'group')
      if (next.length) { const separator = document.createElement('hr'); separator.setAttribute('role', 'presentation'); separator.className = 'my-2 border-0 border-t border-border'; groupElement.append(separator) }
      if (matches[0]!.entry.title) {
        groupElement.setAttribute('aria-label', matches[0]!.entry.title)
        const heading = document.createElement('h3'); heading.setAttribute('role', 'presentation'); heading.textContent = matches[0]!.entry.title; heading.className = 'm-0 px-2 py-1 text-xs font-medium text-muted-foreground'; groupElement.append(heading)
      }
      for (const { entry } of matches) {
        let control: HTMLButtonElement
        const current = () => !disposed && opened && generation === version && control.isConnected && !control.closest('[hidden], [inert], [aria-hidden="true"]')
        control = options.create(entry.action, current, entry.formId)
        control.id = id+'-action-'+controls.length; control.setAttribute('role', 'option'); control.setAttribute('aria-label', String(entry.action.props.title ?? 'Run Action')); control.tabIndex = -1
        control.classList.add('w-full', 'justify-start', 'border-0', 'text-left', 'break-words'); control.disabled ||= blocked
        control.addEventListener('pointermove', () => { if (!blocked) select(controls.indexOf(control)) })
        controls.push(control); groupElement.append(control)
      }
      next.push(groupElement)
    }
    empty.hidden = controls.length > 0; results.hidden = controls.length === 0
    results.replaceChildren(...next)
    options.changed()
    select(Math.max(0, controls.findIndex(control => control.dataset.userRaycastAction === selected)))
    if (opened && hadFocus && document.activeElement === document.body) search.focus()
  }
  const toggle = (): boolean => {
    if (disposed || blocked || !source.length || !element.isConnected || element.closest('[hidden], [inert], [aria-hidden="true"]')) return false
    if (opened) close()
    else { previousFocus = document.activeElement as HTMLElement; query = search.value = ''; selected = ''; composing = false; opened = true; setHidden(panel, false); trigger.setAttribute('aria-expanded', 'true'); paint(); search.focus() }
    return true
  }
  trigger.addEventListener('click', toggle)
  search.addEventListener('compositionstart', () => { composing = true })
  const changed = (): void => { if (blocked || !opened) return; query = search.value = search.value.slice(0,256); paint() }
  search.addEventListener('input', event => { if (!(event as InputEvent).isComposing && !composing) changed() })
  search.addEventListener('compositionend', () => { composing = false; changed() })
  element.addEventListener('keydown', event => {
    if (!opened || event.defaultPrevented || event.isComposing || composing || event.keyCode === 229 || event.getModifierState('AltGraph') || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); if (!event.repeat) { if (query) { query = search.value = ''; paint() } else close() }; return }
    if (event.target !== search || blocked) return
    const index = controls.findIndex(control => control.dataset.userRaycastAction === selected)
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); event.stopPropagation(); select(Math.max(0,Math.min(controls.length-1,index+(event.key==='ArrowDown'?1:-1)))) }
    else if (event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); if (!event.repeat) controls[index]?.click() }
  })
  const outside = (event: Event) => { if (opened && !element.contains(event.target as globalThis.Node)) close(false) }
  document.addEventListener('pointerdown', outside)
  document.addEventListener('focusin', outside)
  return {
    element, toggle, close,
    update(scopes: readonly Scope[], key: string) { if (context !== key) close(false); context = key; source = entries(scopes); setHidden(element, source.length === 0); if (!source.length) close(false); else if (opened) paint() },
    setBlocked(value: boolean) {
      blocked = value
      trigger.disabled = value
      // Keep focus in the panel until close can hand it back to the command.
      search.readOnly = value
      if (value && controls.some(control => control === document.activeElement)) search.focus()
      for (const control of controls) control.disabled = value
    },
    get opened() { return opened },
    dispose() { close(false); disposed = true; source = []; document.removeEventListener('pointerdown', outside); document.removeEventListener('focusin', outside); element.remove() },
  }
}
