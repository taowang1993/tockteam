import { Check, ChevronDown, type IconNode } from 'lucide'
import type { UserRaycastFieldEvent } from './user-raycast-contract.ts'
import { createUserRaycastDropdownIcon } from './user-raycast-dropdown-icon-renderer.ts'

export type UserRaycastFieldNode = { type: string; props: Record<string, string | number | boolean | null | readonly string[]>; children: Array<UserRaycastFieldNode | string> }
export type UserRaycastSearchAccessory = { update(): void; open(): void; dispose(): void }
export type UserRaycastFieldInteraction = UserRaycastFieldEvent['kind'] | 'fileRequested'
export type UserRaycastField = { input: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | HTMLButtonElement; fileNames?: HTMLElement; filePending?: boolean; row: HTMLElement; title: HTMLElement; label: HTMLElement; info: HTMLElement; error: HTMLElement; node: UserRaycastFieldNode; sessionId: string; formId?: string; dateError?: string | undefined; dateModeError?: boolean; resetRequest?: number; version: number; dirty?: number; focused: number; autoFocused: boolean; selection?: readonly string[]; search?: HTMLInputElement; results?: HTMLElement; searchTimer?: ReturnType<typeof setTimeout>; searchPending?: boolean; searchText?: string; seeded?: boolean; accessory?: UserRaycastSearchAccessory; choiceNodes?: WeakMap<HTMLOptionElement, UserRaycastFieldNode> }

/** The same inert field controls back forms and collection accessories. */
export function createUserRaycastField(document: Document, node: UserRaycastFieldNode, sessionId: string, dispatch: (field: UserRaycastField, kind: UserRaycastFieldInteraction) => boolean, query: (field: UserRaycastField) => void): UserRaycastField {
  const id = String(node.props.fieldEventId)
  const row = document.createElement('div'), title = document.createElement('span'), label = document.createElement('label'), info = document.createElement('p'), error = document.createElement('p')
  const input = node.props.fieldKind === 'file' ? document.createElement('button') : node.props.fieldKind === 'textarea' ? document.createElement('textarea') : node.props.fieldKind === 'dropdown' || node.props.fieldKind === 'tagpicker' ? document.createElement('select') : document.createElement('input')
  row.className = 'flex min-w-0 flex-col gap-1'; row.dataset.slot = 'field'
  title.className = 'min-w-0 break-words text-sm font-medium'; label.className = node.props.fieldKind === 'checkbox' ? 'min-w-0 break-words text-sm' : 'min-w-0 break-words text-sm font-medium'
  input.id = `user-${sessionId}-${id}`; label.htmlFor = input.id
  if (input.tagName === 'INPUT') (input as HTMLInputElement).type = node.props.fieldKind === 'checkbox' ? 'checkbox' : node.props.fieldKind === 'password' ? 'password' : 'text'
  // The brand ring is below 3:1 in supported themes; keep keyboard focus on the semantic foreground.
  input.className = node.props.fieldKind === 'checkbox' ? 'm-0 box-border size-4 shrink-0 p-0 accent-primary focus-visible:outline-2 focus-visible:outline-foreground' : 'box-border w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 font-[family-name:inherit] text-sm text-foreground focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-50'
  if (input.tagName === 'SELECT') (input as HTMLSelectElement).multiple = node.props.fieldKind === 'tagpicker'
  else if (input.tagName === 'BUTTON') {
    const button = input as HTMLButtonElement; button.type = 'button'; button.dataset.userRaycastFileField = 'true'; button.textContent = 'Choose Files'
    button.classList.add('text-left')
  } else (input as HTMLInputElement | HTMLTextAreaElement).maxLength = 16384
  info.className = 'm-0 min-w-0 break-words text-xs text-muted-foreground'; error.className = 'm-0 min-w-0 break-words text-sm text-destructive'
  info.id = `${input.id}-info`; error.id = `${input.id}-error`; error.setAttribute('role', 'alert')
  if (node.props.fieldKind === 'checkbox') {
    const line = document.createElement('div'); line.className = 'flex min-w-0 items-center gap-2'
    line.append(input, label); row.append(title, line, info, error)
  } else row.append(title, label, input, info, error)
  const field: UserRaycastField = { input, row, title, label, info, error, node, sessionId, version: 0, focused: 0, autoFocused: false }
  if (node.props.fieldKind === 'file') {
    const names = document.createElement('ul'); names.id = `${input.id}-files`; names.className = 'm-0 min-w-0 list-none space-y-1 p-0 text-sm text-muted-foreground'; names.setAttribute('aria-live', 'polite'); row.insertBefore(names, info); field.fileNames = names
    input.addEventListener('click', () => { if (!input.disabled) dispatch(field, 'fileRequested') })
  } else input.addEventListener(input.tagName === 'SELECT' || node.props.fieldKind === 'checkbox' ? 'change' : 'input', () => dispatch(field, 'fieldChanged'))
  row.addEventListener('focusin', event => { if (!row.contains(event.relatedTarget as globalThis.Node | null)) dispatch(field, 'fieldFocused') })
  row.addEventListener('focusout', event => { if (!row.contains(event.relatedTarget as globalThis.Node | null)) dispatch(field, 'fieldBlurred') })
  if (input.tagName === 'SELECT') {
    const search = document.createElement('input'), results = document.createElement('p')
    search.type = 'search'; search.maxLength = 16384; search.className = input.className
    results.id = `${input.id}-results`; results.className = 'm-0 min-w-0 break-words text-xs text-muted-foreground'; results.setAttribute('role', 'status'); results.setAttribute('aria-live', 'polite')
    search.setAttribute('aria-describedby', results.id); row.insertBefore(search, input); row.insertBefore(results, info)
    field.search = search; field.results = results
    const changed = (): void => { if (!search.disabled) query(field) }
    search.addEventListener('input', event => { if (!event.isComposing) changed() }); search.addEventListener('compositionend', changed)
    search.addEventListener('keydown', event => {
      if (event.isComposing || field.accessory) return
      if (event.key === 'Enter' && !event.metaKey && !event.ctrlKey) event.preventDefault()
      if (event.key === 'Escape' && search.value) { event.preventDefault(); event.stopPropagation(); search.value = ''; changed() }
      if (event.key === 'ArrowDown') { event.preventDefault(); input.focus() }
    })
  }
  return field
}

/** A DOM list, not an OS popup: keyboard and clicks share the owned field acknowledgement. */
export function createUserRaycastSearchAccessory(document: Document, field: UserRaycastField, choose: () => boolean, iconFailed: () => void): UserRaycastSearchAccessory {
  const select = field.input as HTMLSelectElement, search = field.search!, results = field.results!, row = field.row
  const trigger = document.createElement('button'), triggerLabel = document.createElement('span'), panel = document.createElement('div'), list = document.createElement('div')
  // Lucide's default renderer uses global document; keep this icon in the owning DOM realm.
  const icon = ([tag, attrs, children = []]: IconNode): SVGElement => {
    const element = document.createElementNS('http://www.w3.org/2000/svg', tag)
    for (const [name, value] of Object.entries(attrs)) element.setAttribute(name, String(value))
    for (const child of children) element.append(icon(child))
    return element
  }
  const chevron = icon(ChevronDown); chevron.setAttribute('aria-hidden', 'true'); chevron.classList.add('size-4', 'shrink-0')
  triggerLabel.className = 'min-w-0 flex-1 truncate'; trigger.append(triggerLabel, chevron)
  let open = false, disposed = false, highlighted = 0
  const optionControls = new Map<number, HTMLButtonElement>()
  const decorate = (container: HTMLElement, option: HTMLOptionElement | undefined): void => {
    if (!option) return
    const node = field.choiceNodes?.get(option)
    if (!node) return
    const image = createUserRaycastDropdownIcon(document, node.props, () => !disposed && field.choiceNodes?.get(option) === node, iconFailed)
    if (image) container.prepend(image)
  }
  const current = () => !disposed && row.isConnected
  const retainQueryFocus = (control: HTMLButtonElement): void => { for (const type of ['pointerdown', 'mousedown']) control.addEventListener(type, event => event.preventDefault()) }
  trigger.type = 'button'; trigger.className = select.className.replace('w-full ', ''); trigger.classList.add('inline-flex', 'items-center', 'justify-between', 'gap-2', 'w-auto', 'text-left'); trigger.setAttribute('aria-haspopup', 'listbox'); trigger.setAttribute('aria-expanded', 'false')
  panel.className = 'fixed z-50 hidden box-border min-w-0 flex-col gap-2 overflow-auto rounded-md border border-border bg-background p-2 text-foreground shadow-md'; panel.hidden = true
  panel.id = `${select.id}-popup`
  list.setAttribute('role', 'listbox'); list.id = `${select.id}-options`; trigger.setAttribute('aria-controls', list.id); search.setAttribute('aria-controls', list.id)
  select.hidden = field.label.hidden = field.title.hidden = field.info.hidden = true
  row.insertBefore(trigger, select); panel.append(search, results, list); row.append(panel)
  // Chromium permits author display utilities to override hidden; never retain flex while closed.
  const visibility = (visible: boolean): void => { panel.hidden = !visible; panel.classList.toggle('hidden', !visible); panel.classList.toggle('flex', visible) }
  const close = (restore: boolean): void => { open = false; visibility(false); trigger.setAttribute('aria-expanded', 'false'); search.removeAttribute('aria-activedescendant'); if (restore && current()) trigger.focus() }
  const visibleOptions = () => Array.from(select.options).filter(option => !option.hidden && option.dataset.missing !== 'true')
  const highlight = (): void => {
    for (const [index, control] of optionControls) {
      control.classList.toggle('bg-accent', index === highlighted); control.classList.toggle('bg-transparent', index !== highlighted); control.classList.toggle('text-accent-foreground', index === highlighted)
    }
    if (open && optionControls.has(highlighted)) search.setAttribute('aria-activedescendant', optionControls.get(highlighted)!.id)
    else search.removeAttribute('aria-activedescendant')
  }
  const paint = (): void => {
    if (disposed) return
    if (open && list.contains(document.activeElement)) search.focus()
    const tooltip = String(field.node.props.tooltip ?? 'Filter') || 'Filter'
    trigger.setAttribute('aria-label', tooltip); trigger.title = tooltip; list.setAttribute('aria-label', tooltip)
    trigger.disabled = select.disabled; triggerLabel.textContent = select.selectedOptions[0]?.textContent ?? 'No Options'
    trigger.querySelector('[data-slot="dropdown-icon"]')?.remove(); decorate(trigger, select.selectedOptions[0])
    search.setAttribute('aria-label', `Search ${tooltip}`); search.placeholder = String(field.node.props.placeholder ?? 'Search…')
    const options = visibleOptions(), total = options.length
    highlighted = Math.max(0, Math.min(highlighted, total - 1)); list.replaceChildren(); optionControls.clear()
    const page = Math.floor(highlighted / 64)
    let group: string | undefined
    for (const [offset, option] of options.slice(page * 64, (page + 1) * 64).entries()) {
      const index = page * 64 + offset
      const section = option.parentElement?.tagName === 'OPTGROUP' ? (option.parentElement as HTMLOptGroupElement).label : undefined
      if (section && group !== section) { const heading = document.createElement('p'); heading.className = 'm-0 px-2 py-1 text-xs font-medium text-muted-foreground'; heading.textContent = section; list.append(heading) }
      group = section
      const button = document.createElement('button'); button.type = 'button'; button.setAttribute('role', 'option'); button.tabIndex = -1; button.id = `${list.id}-${index}`
      const label = document.createElement('span'); label.className = 'flex min-w-0 flex-1 items-center gap-2 break-words'
      const text = document.createElement('span'); text.className = 'min-w-0 break-words'; text.textContent = option.textContent; label.append(text); decorate(label, option); button.append(label)
      button.setAttribute('aria-selected', String(option.value === select.value)); button.disabled = trigger.disabled; retainQueryFocus(button)
      if (option.value === select.value) { const mark = icon(Check); mark.setAttribute('aria-hidden', 'true'); mark.classList.add('size-4', 'shrink-0'); button.append(mark) }
      button.className = `box-border inline-flex w-full min-w-0 items-center justify-between gap-2 appearance-none rounded-md border-0 px-2 py-1 text-left font-[family-name:inherit] text-sm focus-visible:outline-2 focus-visible:outline-foreground ${index === highlighted ? 'bg-accent text-accent-foreground' : 'bg-transparent text-foreground'}`
      button.addEventListener('pointermove', () => { if (highlighted !== index) { highlighted = index; highlight() } })
      button.addEventListener('click', () => {
        if (!current() || !open || trigger.disabled || !button.isConnected) return
        const previous = select.value; select.value = option.value
        if (!choose()) { select.value = previous; return }
        close(true); paint()
      })
      list.append(button); optionControls.set(index, button)
    }
    if (total > 64) {
      const paging = document.createElement('nav'); paging.setAttribute('aria-label', 'Option Pages'); paging.className = 'flex items-center gap-2 text-xs'
      for (const [name, direction] of [['Previous', -1], ['Next', 1]] as const) {
        const button = document.createElement('button'); button.type = 'button'; button.tabIndex = -1; button.textContent = name; button.setAttribute('aria-label', `${name} Options`); retainQueryFocus(button)
        button.className = 'rounded-md border border-border bg-surface px-2 py-1 text-foreground focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-50'; button.disabled = trigger.disabled || page + direction < 0 || (page + direction) * 64 >= total
        button.addEventListener('click', () => { if (!current() || !open || button.disabled || !button.isConnected) return; highlighted = (page + direction) * 64; paint(); search.focus() }); paging.append(button)
      }
      const count = document.createElement('span'); count.textContent = `${page * 64 + 1}–${Math.min(total, (page + 1) * 64)} of ${total}`; paging.append(count); list.append(paging)
    }
    results.textContent = field.node.props.isLoading === true ? 'Loading Options…' : total ? '' : search.value ? 'No Matching Options' : 'No Options'; results.hidden = !results.textContent
    search.setAttribute('aria-busy', String(field.node.props.isLoading === true))
    highlight()
  }
  const show = (): void => {
    if (!current() || trigger.disabled) return
    open = true; visibility(true); trigger.setAttribute('aria-expanded', 'true')
    const options = visibleOptions(), selected = options.findIndex(option => option.value === select.value)
    highlighted = Math.max(0, selected); paint()
    const bounds = trigger.getBoundingClientRect(), height = Math.min(320, Math.max(0, document.defaultView!.innerHeight - 16)), width = Math.min(360, Math.max(0, document.defaultView!.innerWidth - 16))
    panel.style.width = `${width}px`; panel.style.maxHeight = `${height}px`; panel.style.left = `${Math.max(8, Math.min(bounds.right - width, document.defaultView!.innerWidth - width - 8))}px`
    panel.style.top = `${bounds.bottom + height + 8 <= document.defaultView!.innerHeight ? bounds.bottom + 4 : Math.max(8, bounds.top - height - 4)}px`
    search.focus(); optionControls.get(highlighted)?.scrollIntoView?.({ block: 'nearest' })
  }
  trigger.addEventListener('click', () => open ? close(true) : show())
  trigger.addEventListener('keydown', event => { if (!event.isComposing && ['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); event.stopPropagation(); show() } })
  row.addEventListener('keydown', event => {
    if (!open || event.isComposing || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation()
      if (search.value) { search.value = ''; search.dispatchEvent(new document.defaultView!.Event('input', { bubbles: true })) } else close(true)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault(); event.stopPropagation(); const total = visibleOptions().length
      const previous = Math.floor(highlighted / 64)
      highlighted = total ? (highlighted + (event.key === 'ArrowDown' ? 1 : -1) + total) % total : 0
      if (previous !== Math.floor(highlighted / 64)) paint(); else highlight()
      optionControls.get(highlighted)?.scrollIntoView?.({ block: 'nearest' })
    } else if (event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); if (!event.repeat) optionControls.get(highlighted)?.click() }
    else if (event.key === 'Tab') close(false)
  })
  const outside = (event: Event) => { if (open && !row.contains(event.target as globalThis.Node | null)) close(false) }
  const scrolled = (event: Event) => { if (open && !panel.contains(event.target as globalThis.Node | null)) close(false) }
  document.addEventListener('pointerdown', outside); document.addEventListener('scroll', scrolled, true)
  document.defaultView!.addEventListener('resize', scrolled)
  return { update: paint, open: show, dispose: () => { disposed = true; close(false); document.removeEventListener('pointerdown', outside); document.removeEventListener('scroll', scrolled, true); document.defaultView!.removeEventListener('resize', scrolled) } }
}
