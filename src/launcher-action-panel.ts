import fuzzysort from 'fuzzysort'

export function styleLauncherKeycap(key: HTMLElement): void {
  key.setAttribute('aria-hidden', 'true')
  key.className = 'inline-grid box-border h-4 min-w-4 place-items-center rounded-[3px] border border-[color-mix(in_srgb,var(--dsw-alias-label-primary,CanvasText)_12%,var(--dsw-alias-border-l1,CanvasText))] bg-[color-mix(in_srgb,var(--dsw-alias-label-primary,CanvasText)_9%,transparent)] px-[1.5px] font-sans text-[9px] leading-none text-[var(--dsw-alias-label-secondary,CanvasText)] shadow-[0_1px_0_0_var(--dsw-alias-border-l1,CanvasText)]'
}

export function createLauncherShortcut(document: Document, shortcut: string): HTMLSpanElement {
  const normalized = shortcut
    .replace('Cmd', '⌘')
    .replace('Shift', '⇧')
    .replace('Alt', '⌥')
    .replace('Enter', '↵')
    .replace('Backspace', '⌫')
    .replace('Delete', 'Del')
  const wrapper = document.createElement('span')
  wrapper.className = 'inline-flex shrink-0 items-center gap-px'
  wrapper.setAttribute('aria-hidden', 'true')
  for (const part of normalized.split('+')) {
    const key = document.createElement('kbd')
    styleLauncherKeycap(key)
    key.textContent = part
    wrapper.append(key)
  }
  return wrapper
}

/** Both surfaces keep focus in the filter while the listbox tracks the active action. */
export function createActionPanelShell(document: Document, id: string, label: string, searchLabel = 'Search Actions', noResults = 'No Results') {
  const panel = document.createElement('section')
  panel.id = id
  panel.className = 'launcher-command-menu launcher-actions-panel'
  panel.setAttribute('role', 'dialog')
  panel.setAttribute('aria-label', label)
  const results = document.createElement('div')
  results.id = id + '-results'
  results.setAttribute('role', 'listbox')
  results.setAttribute('aria-label', label)
  results.className = 'min-h-0 overflow-y-auto p-1.5'
  const empty = document.createElement('p')
  empty.textContent = noResults
  empty.hidden = true
  empty.setAttribute('role', 'status')
  empty.className = 'm-0 px-3 py-3 text-center text-sm text-muted-foreground'
  const search = document.createElement('input')
  search.type = 'text'
  search.maxLength = 256
  search.placeholder = searchLabel + '…'
  search.autocomplete = 'off'
  search.spellcheck = false
  search.setAttribute('aria-label', searchLabel)
  search.setAttribute('role', 'combobox')
  search.setAttribute('aria-autocomplete', 'list')
  search.setAttribute('aria-controls', results.id)
  search.setAttribute('aria-expanded', 'true')
  panel.append(search, results, empty)
  return { panel, results, empty, search }
}

export function highlightAction(search: HTMLInputElement, controls: readonly HTMLButtonElement[], selected?: HTMLButtonElement): void {
  for (const control of controls) control.setAttribute('aria-selected', String(control === selected))
  if (selected) {
    search.setAttribute('aria-activedescendant', selected.id)
    if (search.ownerDocument.activeElement === search) selected.scrollIntoView?.({ block: 'nearest' })
  } else search.removeAttribute('aria-activedescendant')
}

export function openResultActions(
  container: HTMLElement,
  label: string,
  labels: { searchActions: string; noResults: string },
  actions: readonly { title: string; button: HTMLButtonElement }[],
  close: () => void,
): void {
  const document = container.ownerDocument
  const { panel, search, results, empty } = createActionPanelShell(document, 'launcher-actions-menu', label, labels.searchActions, labels.noResults)
  let composing = false
  let controls: HTMLButtonElement[] = []
  let selected: HTMLButtonElement | undefined
  const select = (control?: HTMLButtonElement): void => {
    selected = control
    highlightAction(search, controls, control)
  }
  for (const [index, { button }] of actions.entries()) {
    button.id = panel.id + '-action-' + index
    button.tabIndex = -1
    button.setAttribute('role', 'option')
    button.addEventListener('focus', () => select(button))
    button.addEventListener('pointermove', () => {
      if (document.activeElement === search && selected !== button && results.contains(button)) select(button)
    })
  }
  const filter = (): void => {
    const query = search.value.trim()
    controls = query
      ? fuzzysort.go(query, actions, { key: 'title' }).map(match => match.obj.button)
      : actions.map(action => action.button)
    results.replaceChildren(...controls)
    empty.hidden = controls.length > 0
    select(controls[0])
  }
  search.addEventListener('compositionstart', () => { composing = true })
  search.addEventListener('compositionend', () => { composing = false; filter() })
  search.addEventListener('input', event => { if (!composing && !(event as InputEvent).isComposing) filter() })
  panel.addEventListener('keydown', event => {
    if (composing || event.isComposing || event.keyCode === 229) { event.stopPropagation(); return }
    // Editing the filter must not dispatch a result action with the same shortcut.
    if (event.target === search && !event.altKey && event.metaKey !== event.ctrlKey) {
      const primary = document.defaultView?.navigator.platform.startsWith('Mac') ? event.metaKey : event.ctrlKey
      const edits = event.shiftKey ? ['v', 'z'] : ['a', 'c', 'v', 'x', 'y', 'z', 'delete', 'backspace']
      if (primary && edits.includes(event.key.toLowerCase())) { event.stopPropagation(); return }
    }
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.getModifierState('AltGraph')) return
    if (event.shiftKey && event.key !== 'Tab') return
    const key = event.key
    if (!['Escape', 'Tab', 'Enter', 'ArrowDown', 'ArrowUp', 'Home', 'End'].includes(key)) return
    event.preventDefault()
    event.stopPropagation()
    if (key === 'Tab' || key === 'Escape') {
      if (event.repeat) return
      if (key === 'Escape' && search.value) { search.value = ''; filter(); search.focus() }
      else close()
    } else if (key === 'Enter') {
      if (!event.repeat) selected?.click()
    } else if (selected) {
      const step = key === 'ArrowDown' ? 1 : -1
      const next = key === 'Home' ? 0 : key === 'End' ? controls.length - 1
        : (controls.indexOf(selected) + step + controls.length) % controls.length
      search.focus()
      select(controls[next])
    }
  })
  container.append(panel)
  filter()
  search.focus()
}
