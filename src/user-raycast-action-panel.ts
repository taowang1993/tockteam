import fuzzysort from 'fuzzysort'
import type { UserRaycastFieldNode as Node } from './launcher-user-raycast-fields.ts'

type Scope = Readonly<{ node: Node; formId?: string }>
type Entry = Readonly<{ node: Node; section: Node; title: string; key: string; kind: 'action' | 'submenu'; formId?: string }>
type Frame = { id?: string; node?: Node; formId?: string; query: string; queryGeneration: number; selected: string; returnFocus?: string; focusOnOpen?: boolean }
type SubmenuRequest = Readonly<{ node: Node; kind: 'open' | 'search'; query?: string }>
let sequence = 0
const setHidden = (element: HTMLElement, hidden: boolean): void => {
  element.hidden = hidden
  // The launcher loads utilities without a global CSS reset; flex overrides the UA hidden rule.
  element.style.display = hidden ? 'none' : ''
}
const submenuId = (node: Node): string | undefined => node.type === 'raycast-action-submenu'
  && typeof node.props.submenuEventId === 'string' && node.props.submenuEventId.length > 0 && node.props.submenuEventId.length <= 128
  ? node.props.submenuEventId : undefined
const entryKey = (node: Node, kind: Entry['kind']): string | undefined => {
  const id = kind === 'submenu' ? submenuId(node) : node.props.actionEventId
  return typeof id === 'string' && id.length > 0 && id.length <= 128 ? `${kind}:${id}` : undefined
}

/** Flatten sections only. A dynamic submenu is a navigable row, never a collection of root actions. */
function collectEntries(children: readonly (Node | string)[], section: Node, sectionTitle: string, formId?: string): Entry[] {
  const result: Entry[] = []
  const visit = (node: Node | string, group: Node, title: string, inheritedFormId?: string): void => {
    if (typeof node === 'string' || node.type === 'raycast-detail-markdown-link' || node.type === 'raycast-detail-markdown-image') return
    if (node.type === 'raycast-action-submenu') {
      const key = entryKey(node, 'submenu')
      if (key) result.push({ node, section: group, title, key, kind: 'submenu', ...(inheritedFormId === undefined ? {} : { formId: inheritedFormId }) })
      return
    }
    if (node.type === 'raycast-action') {
      const key = entryKey(node, 'action')
      if (key) result.push({ node, section: group, title, key, kind: 'action', ...(inheritedFormId === undefined ? {} : { formId: inheritedFormId }) })
      return
    }
    const grouped = node.type === 'raycast-action-section'
    for (const child of node.children) visit(child, grouped ? node : group, grouped ? String(node.props.title ?? '') : title, inheritedFormId)
  }
  for (const child of children) visit(child, section, sectionTitle, formId)
  return result
}

function entries(scopes: readonly Scope[]): Entry[] {
  return scopes.flatMap(scope => collectEntries([scope.node], scope.node, '', scope.formId))
}

/** Renderer-only search, focus, and nested navigation. Every action still uses its owning view's action path. */
export function createUserRaycastActionPanel(document: Document, options: Readonly<{
  create: (node: Node, current: () => boolean, formId?: string) => HTMLButtonElement
  retire: () => void
  restoreFocus: () => void
  changed: () => void
  decorate?: (control: HTMLButtonElement, node: Node) => void
  submenu?: (request: SubmenuRequest, current: () => boolean) => Promise<void>
}>) {
  const element = document.createElement('div'), trigger = document.createElement('button'), panel = document.createElement('section')
  const header = document.createElement('div'), back = document.createElement('button'), title = document.createElement('h2')
  const results = document.createElement('div'), empty = document.createElement('p'), search = document.createElement('input')
  const id = `extension-actions-${++sequence}`
  element.className = 'relative mt-auto flex shrink-0 justify-end'
  trigger.type = 'button'; trigger.textContent = 'Actions'; trigger.setAttribute('aria-label', 'Actions'); trigger.setAttribute('aria-haspopup', 'dialog'); trigger.setAttribute('aria-expanded', 'false'); trigger.setAttribute('aria-controls', id)
  trigger.setAttribute('aria-keyshortcuts', /^win/i.test(document.defaultView?.navigator.platform ?? '') ? 'Control+K' : 'Meta+K')
  trigger.className = 'rounded-md border border-border bg-surface px-3 py-2 text-sm text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-50'
  const hint = document.createElement('kbd'); hint.textContent = /^win/i.test(document.defaultView?.navigator.platform ?? '') ? 'Ctrl K' : '⌘ K'; hint.setAttribute('aria-hidden', 'true'); hint.className = 'ml-2 text-xs text-muted-foreground'; trigger.append(hint)
  panel.id = id; setHidden(panel, true); panel.dataset.slot = 'action-panel'; panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Extension Actions')
  panel.className = 'absolute bottom-full right-0 z-20 mb-2 flex max-h-[min(32rem,70vh)] w-80 max-w-[calc(100vw-2rem)] min-w-0 flex-col overflow-auto rounded-lg border border-border bg-overlay text-foreground shadow-lg'
  header.className = 'flex min-w-0 items-center gap-2 px-3 pb-1 pt-3'
  back.type = 'button'; back.textContent = 'Back'; back.setAttribute('aria-label', 'Back'); back.className = 'shrink-0 rounded border border-border px-2 py-1 text-xs hover:bg-accent focus-visible:outline-2 focus-visible:outline-foreground'; setHidden(back, true)
  title.textContent = 'Actions'; title.className = 'm-0 min-w-0 flex-1 text-xs font-medium text-muted-foreground'
  header.append(back, title)
  results.id = id+'-results'; results.setAttribute('role', 'listbox'); results.setAttribute('aria-label', 'Available Actions'); results.className = 'min-h-0 overflow-y-auto p-2'
  empty.textContent = 'No Results'; empty.hidden = true; empty.setAttribute('role', 'status'); empty.className = 'm-0 px-3 py-2 text-center text-sm text-muted-foreground'
  search.type = 'text'; search.maxLength = 16384; search.placeholder = 'Search Actions…'; search.setAttribute('aria-label', 'Search Actions'); search.setAttribute('role', 'combobox'); search.setAttribute('aria-autocomplete', 'list'); search.setAttribute('aria-controls', results.id); search.setAttribute('aria-expanded', 'true')
  search.className = 'mx-2 mb-2 min-w-0 shrink-0 rounded-md border border-border bg-background px-3 py-2 text-sm text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--dsw-alias-brand-primary,CanvasText)]'
  panel.append(header, results, empty, search); element.append(trigger, panel); setHidden(element, true)

  let source: Entry[] = [], scopes: readonly Scope[] = [], context = '', generation = 0, routeGeneration = 0
  let opened = false, blocked = false, disposed = false, composing = false
  let previousFocus: HTMLElement | undefined, controls: HTMLButtonElement[] = [], searchTimer: ReturnType<typeof setTimeout> | undefined
  let frames: Frame[] = [{ query: '', queryGeneration: 0, selected: '' }]
  const currentFrame = (): Frame => frames.at(-1)!
  const frameEntries = (frame: Frame): Entry[] => frame.node
    ? collectEntries(frame.node.children, frame.node, '', frame.formId)
    : source
  const pathIds = (): string[] => frames.slice(1).map(frame => frame.id!)
  const pathStillCurrent = (path: readonly string[]): boolean => path.length === frames.length - 1 && path.every((value, index) => frames[index + 1]?.id === value)
  const currentFor = (path: readonly string[]): (() => boolean) => {
    const route = routeGeneration
    return () => !disposed && opened && routeGeneration === route && pathStillCurrent(path)
  }
  const clearSearchTimer = (): void => { if (searchTimer !== undefined) clearTimeout(searchTimer); searchTimer = undefined }
  const sendSubmenu = (request: SubmenuRequest, current: () => boolean): Promise<void> => {
    if (!options.submenu || !current()) return Promise.resolve()
    try { return Promise.resolve(options.submenu(request, current)).catch(() => {}) }
    catch { return Promise.resolve() }
  }
  const select = (key: string): void => {
    const frame = currentFrame()
    frame.selected = key
    for (const control of controls) {
      const selected = control.dataset.userRaycastEntry === key
      control.setAttribute('aria-selected', String(selected))
      control.style.backgroundColor = selected ? 'color-mix(in srgb, var(--dsw-alias-brand-primary, CanvasText) 7%, var(--dsw-alias-interactive-bg-active, transparent))' : ''
      if (selected) {
        search.setAttribute('aria-activedescendant', control.id)
        if (document.activeElement === search) control.scrollIntoView?.({ block: 'nearest' })
      }
    }
    if (!key) search.removeAttribute('aria-activedescendant')
  }
  const close = (restore = true): void => {
    if (!opened) { clearSearchTimer(); routeGeneration++; generation++; return }
    const hadFocus = panel.contains(document.activeElement)
    opened = false; composing = false; routeGeneration++; generation++; clearSearchTimer(); options.retire(); setHidden(panel, true); results.replaceChildren(); controls = []; frames = [{ query: '', queryGeneration: 0, selected: '' }]
    options.changed()
    trigger.setAttribute('aria-expanded', 'false'); search.removeAttribute('aria-activedescendant')
    if (restore) {
      const target = previousFocus !== document.body && previousFocus?.isConnected && !previousFocus.closest('[hidden], [inert], [aria-hidden="true"]') && !previousFocus.matches(':disabled') ? previousFocus : trigger
      if (target.isConnected && !target.closest('[hidden]') && !target.matches(':disabled')) target.focus()
      else if (hadFocus) options.restoreFocus()
    } else if (hadFocus) options.restoreFocus()
  }
  const pop = (): void => {
    if (!opened || frames.length <= 1) return
    const child = frames.at(-1)!, returnFocus = child.returnFocus
    clearSearchTimer(); composing = false; routeGeneration++; frames.pop()
    const parent = currentFrame(); if (returnFocus) parent.selected = returnFocus
    paint(returnFocus === undefined ? {} : { focusKey: returnFocus })
  }
  const sendOpen = async (node: Node, path: readonly string[]): Promise<void> => {
    if (node.props.hasOnOpen !== true) return
    await sendSubmenu({ node, kind: 'open' }, currentFor(path))
  }
  const openSubmenu = async (entry: Entry): Promise<void> => {
    if (!opened || blocked || entry.kind !== 'submenu') return
    const currentEntries = frameEntries(currentFrame())
    if (!currentEntries.some(current => current.key === entry.key)) return
    const node = entry.node, subId = submenuId(node)
    if (!subId) return
    clearSearchTimer(); composing = false; currentFrame().selected = entry.key; routeGeneration++
    frames.push({ id: subId, node, ...(entry.formId === undefined ? {} : { formId: entry.formId }), query: '', queryGeneration: 0, selected: '', returnFocus: entry.key, focusOnOpen: true })
    const path = pathIds()
    paint()
    await sendOpen(node, path)
  }
  const currentGroups = (frame: Frame): Array<{ title: string; entries: Array<{ entry: Entry; score: number }>; order: number }> => {
    const wanted = frame.query.trim(), filtering = frame.node ? frame.node.props.filtering === true : true
    const keepSectionOrder = frame.node ? frame.node.props.keepSectionOrder === true : true
    const groups: Array<{ section: Node; title: string; entries: Array<{ entry: Entry; score: number }>; order: number }> = []
    let previous: Node | undefined
    for (const entry of frameEntries(frame)) {
      if (entry.section !== previous) { groups.push({ section: entry.section, title: entry.title, entries: [], order: groups.length }); previous = entry.section }
      const match = wanted && filtering ? fuzzysort.single(wanted, String(entry.node.props.title ?? (entry.kind === 'submenu' ? 'Submenu' : 'Run Action'))) : undefined
      if (!wanted || !filtering || match) groups.at(-1)!.entries.push({ entry, score: match?.score ?? 0 })
    }
    for (const group of groups) if (wanted && filtering) group.entries.sort((left, right) => right.score-left.score)
    const visible = groups.filter(group => group.entries.length > 0)
    if (wanted && filtering && !keepSectionOrder) visible.sort((left, right) => (right.entries[0]?.score ?? 0) - (left.entries[0]?.score ?? 0) || left.order-right.order)
    return visible
  }
  const paint = (focus: Readonly<{ focusKey?: string }> = {}): void => {
    const hadFocus = panel.contains(document.activeElement), activeElement = document.activeElement as HTMLElement
    const focusedKey = activeElement?.dataset?.userRaycastEntry
    const version = ++generation, frame = currentFrame(), groups = currentGroups(frame)
    options.retire(); controls = []; results.replaceChildren()
    const visible: Entry[] = []
    for (const group of groups) {
      const groupElement = document.createElement('div'); groupElement.setAttribute('role', 'group')
      if (visible.length) { const separator = document.createElement('hr'); separator.setAttribute('role', 'presentation'); separator.className = 'my-2 border-0 border-t border-border'; groupElement.append(separator) }
      if (group.title) {
        groupElement.setAttribute('aria-label', group.title)
        const heading = document.createElement('h3'); heading.setAttribute('role', 'presentation'); heading.textContent = group.title; heading.className = 'm-0 px-2 py-1 text-xs font-medium text-muted-foreground'; groupElement.append(heading)
      }
      for (const { entry } of group.entries) {
        visible.push(entry)
        let control: HTMLButtonElement
        const route = pathIds()
        const current = () => !disposed && opened && generation === version && control.isConnected && !control.closest('[hidden], [inert], [aria-hidden="true"]') && pathStillCurrent(route)
        if (entry.kind === 'action') {
          control = options.create(entry.node, current, entry.formId)
        } else {
          control = document.createElement('button'); control.type = 'button'; control.textContent = String(entry.node.props.title ?? 'Submenu')
          control.className = 'w-full rounded-md border border-border bg-surface px-3 py-2 text-left text-sm text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-50'
          control.setAttribute('aria-haspopup', 'listbox'); control.setAttribute('aria-expanded', 'false')
          control.dataset.userRaycastSubmenu = submenuId(entry.node)!
          control.addEventListener('click', () => { if (current() && !blocked) void openSubmenu(entry) })
          options.decorate?.(control, entry.node)
        }
        const label = String(entry.node.props.title ?? (entry.kind === 'submenu' ? 'Submenu' : 'Run Action'))
        control.id = id+'-entry-'+controls.length; control.dataset.userRaycastEntry = entry.key
        control.setAttribute('role', 'option'); control.setAttribute('aria-label', label); control.tabIndex = -1
        control.classList.add('w-full', 'justify-start', 'border-0', 'text-left', 'break-words')
        control.disabled ||= blocked
        // Return activates a focused button directly. Keep its highlight and accessible selection in sync.
        control.addEventListener('focus', () => {
          if (!blocked && current() && currentFrame().selected !== entry.key) select(entry.key)
        })
        control.addEventListener('pointermove', () => {
          if (!blocked && current() && !controls.includes(document.activeElement as HTMLButtonElement)) select(entry.key)
        })
        controls.push(control); groupElement.append(control)
      }
      results.append(groupElement)
    }
    const isRoot = !frame.node, hasSearch = isRoot || frame.node?.props.searchable === true || frame.node?.props.filtering === true
    title.textContent = String(frame.node?.props.title ?? 'Actions')
    panel.setAttribute('aria-label', String(frame.node?.props.title ?? 'Extension Actions'))
    setHidden(back, frames.length <= 1)
    search.maxLength = isRoot ? 256 : 16384; search.placeholder = isRoot ? 'Search Actions…' : 'Search…'
    search.setAttribute('aria-label', isRoot ? 'Search Actions' : `Search ${String(frame.node?.props.title ?? 'Submenu')}`)
    if (!frame.node?.props.searchable) clearSearchTimer()
    if (!hasSearch) {
      composing = false
      // A hidden filter must not consume Escape or reappear on a later patch.
      if (frame.query) { frame.query = ''; frame.queryGeneration++ }
    }
    // Keep the input method's marked text and caret when the action list is repainted.
    if (!composing && search.value !== frame.query) search.value = frame.query
    search.readOnly = blocked; setHidden(search, !hasSearch)
    results.setAttribute('aria-busy', String(frame.node?.props.isLoading === true))
    empty.textContent = frame.node?.props.isLoading === true ? 'Loading…' : 'No Results'
    empty.hidden = visible.length > 0 && frame.node?.props.isLoading !== true
    results.hidden = visible.length === 0
    options.changed()
    const selected = visible.some(entry => entry.key === frame.selected) ? frame.selected
      : visible.find(entry => entry.kind === 'submenu' && entry.node.props.autoFocus === true)?.key ?? visible[0]?.key ?? ''
    select(selected)
    const autofocus = visible.find(entry => entry.key === selected && entry.kind === 'submenu' && entry.node.props.autoFocus === true)
    if (focus.focusKey) {
      const control = controls.find(candidate => candidate.dataset.userRaycastEntry === focus.focusKey)
      if (control?.isConnected) control.focus()
      else if (opened && hadFocus && document.activeElement === document.body && hasSearch) search.focus()
    } else if (frame.focusOnOpen) {
      if (autofocus) controls.find(candidate => candidate.dataset.userRaycastEntry === autofocus.key)?.focus()
      else if (hasSearch) search.focus()
      else (controls[0] ?? back).focus()
      frame.focusOnOpen = false
    } else if (opened && !hasSearch && document.activeElement === search) {
      back.focus()
    } else if (opened && hadFocus && document.activeElement === document.body) {
      const restore = focusedKey && controls.find(candidate => candidate.dataset.userRaycastEntry === focusedKey)
      const target = restore || (hasSearch ? search : back)
      target.focus()
    }
  }
  const changed = (input: string, allowBlocked = false, sendCallback = true): void => {
    if (blocked && !allowBlocked || !opened || disposed) return
    const frame = currentFrame(), value = input.slice(0, frame.node ? 16384 : 256)
    search.value = value
    if (frame.query === value) return
    frame.query = value; frame.queryGeneration++; frame.selected = ''; paint(); clearSearchTimer()
    if (!sendCallback || !frame.node || frame.node.props.searchable !== true || !options.submenu) return
    const path = pathIds(), expected = value, expectedGeneration = frame.queryGeneration
    const current = currentFor(path)
    const sendSearch = (): void => {
      searchTimer = undefined
      if (!current() || currentFrame().queryGeneration !== expectedGeneration || currentFrame().query !== expected) return
      const node = currentFrame().node
      if (!node || node.props.searchable !== true) return
      void sendSubmenu({ node, kind: 'search', query: expected }, current)
    }
    if (frame.node.props.throttle === true) searchTimer = setTimeout(sendSearch, 250)
    else sendSearch()
  }
  const toggle = (): boolean => {
    if (disposed || blocked || !source.length || !element.isConnected || element.closest('[hidden], [inert], [aria-hidden="true"]')) return false
    if (opened) { close(); return true }
    previousFocus = document.activeElement as HTMLElement
    composing = false
    frames = [{ query: '', queryGeneration: 0, selected: '', focusOnOpen: true }]; routeGeneration++; opened = true; setHidden(panel, false); trigger.setAttribute('aria-expanded', 'true'); paint()
    return true
  }
  const findShortcutPath = (event: KeyboardEvent, match: (shortcut: unknown, event: KeyboardEvent) => boolean, formId?: string): string[] | undefined => {
    const prefix = opened ? pathIds() : []
    const roots: readonly (Node | string)[] = opened && currentFrame().node ? currentFrame().node!.children
      : scopes.filter(scope => formId === undefined || scope.formId === formId).map(scope => scope.node)
    let found: string[] | undefined
    const visit = (node: Node | string, path: string[]): void => {
      if (found || typeof node === 'string' || node.type === 'raycast-detail-markdown-link' || node.type === 'raycast-detail-markdown-image') return
      if (node.type === 'raycast-action-submenu') {
        const id = submenuId(node)
        if (!id) return
        try { if (node.props.shortcut !== undefined && match(node.props.shortcut, event)) { found = [...path, id]; return } } catch { return }
        for (const child of node.children) visit(child, [...path, id])
        return
      }
      for (const child of node.children) visit(child, path)
    }
    if (opened && currentFrame().node) {
      for (const node of roots) visit(node, prefix)
    } else {
      for (const node of roots) visit(node, [])
    }
    return found
  }
  const invokeSubmenuShortcut = (event: KeyboardEvent, match: (shortcut: unknown, event: KeyboardEvent) => boolean, formId?: string): boolean => {
    if (disposed || blocked || event.defaultPrevented || event.repeat || event.isComposing || event.keyCode === 229 || event.getModifierState('AltGraph')) return false
    const path = findShortcutPath(event, match, formId)
    if (!path) return false
    if (!opened && !toggle()) return false
    const base = opened ? pathIds() : []
    const relative = path.slice(base.length)
    void (async () => {
      for (const id of relative) {
        if (!opened || blocked) return
        const entry = frameEntries(currentFrame()).find(candidate => candidate.kind === 'submenu' && submenuId(candidate.node) === id)
        if (!entry) return
        const pending = openSubmenu(entry)
        const current = currentFor(pathIds())
        await pending
        if (!current()) return
      }
    })()
    return true
  }
  trigger.addEventListener('click', toggle)
  back.addEventListener('click', pop)
  search.addEventListener('compositionstart', () => { if (opened && !search.hidden) composing = true })
  search.addEventListener('input', event => { if (!search.hidden && !(event as InputEvent).isComposing && !composing) changed(search.value) })
  search.addEventListener('compositionend', () => {
    if (!composing) return
    composing = false
    changed(search.value)
  })
  element.addEventListener('keydown', event => {
    if (!opened || event.defaultPrevented || event.isComposing || composing || event.keyCode === 229 || event.getModifierState('AltGraph') || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation()
      if (!event.repeat) { if (currentFrame().query) changed('', blocked, !blocked); else if (frames.length > 1) pop(); else close() }
      return
    }
    if (blocked) return
    const index = controls.findIndex(control => control.dataset.userRaycastEntry === currentFrame().selected)
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      const fromBack = event.target === back && search.hidden
      if (!fromBack && event.target !== search && !controls.includes(event.target as HTMLButtonElement)) return
      event.preventDefault(); event.stopPropagation()
      const down = event.key === 'ArrowDown'
      const next = fromBack ? controls.at(down ? 0 : -1)
        : controls[Math.max(0, Math.min(controls.length - 1, index + (down ? 1 : -1)))]
      select(next?.dataset.userRaycastEntry ?? '')
      if (event.target !== search && next) next.focus()
    } else if (event.key === 'Enter' && event.target === search) { event.preventDefault(); event.stopPropagation(); if (!event.repeat) controls[index]?.click() }
  })
  const outside = (event: Event): void => { if (opened && !element.contains(event.target as globalThis.Node)) close(false) }
  document.addEventListener('pointerdown', outside); document.addEventListener('focusin', outside)
  return {
    element, toggle, close,
    update(nextScopes: readonly Scope[], key: string) {
      if (context !== key) close(false)
      context = key; scopes = nextScopes; source = entries(nextScopes)
      const onlyFormAction = source.length === 1 && source[0]!.formId !== undefined && source[0]!.kind === 'action'
      setHidden(element, !source.length || onlyFormAction)
      if (!source.length || onlyFormAction) {
        close(onlyFormAction)
        return
      }
      if (opened) {
        const previous = frames, next = [previous[0] ?? { query: '', queryGeneration: 0, selected: '' }]
        let truncated = false
        for (const old of previous.slice(1)) {
          const parent = next.at(-1)!
          const match = frameEntries(parent).find(entry => entry.kind === 'submenu' && submenuId(entry.node) === old.id)
          if (!match) { truncated = true; break }
          next.push({ ...old, node: match.node, ...(match.formId === undefined ? {} : { formId: match.formId }) })
        }
        if (truncated) { clearSearchTimer(); composing = false; routeGeneration++ }
        frames = next
        paint()
      }
    },
    setBlocked(value: boolean) {
      blocked = value; trigger.disabled = value
      if (value) clearSearchTimer()
      search.readOnly = value
      if (value && controls.some(control => control === document.activeElement)) (search.hidden ? back : search).focus()
      for (const control of controls) control.disabled = value
    },
    invokeSubmenuShortcut,
    get opened() { return opened },
    dispose() { close(false); disposed = true; source = []; scopes = []; document.removeEventListener('pointerdown', outside); document.removeEventListener('focusin', outside); element.remove() },
  }
}
