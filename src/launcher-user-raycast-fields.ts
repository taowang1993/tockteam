import { Check, ChevronDown, X, type IconNode } from 'lucide'
import { isUserRaycastFieldValue, type UserRaycastFieldEvent } from './user-raycast-contract.ts'
import { createUserRaycastDropdownIcon } from './user-raycast-dropdown-icon-renderer.ts'
import type { UserRaycastImageFeedback } from './user-raycast-grid-image-renderer.ts'
import { placeUserRaycastFieldPopup } from './user-raycast-field-popup.ts'
import type { UserRaycastDateControl } from './user-raycast-date-renderer.ts'

export type UserRaycastFieldNode = { type: string; props: Record<string, string | number | boolean | null | readonly string[]>; children: Array<UserRaycastFieldNode | string> }
export type UserRaycastSearchAccessory = { readonly control: HTMLInputElement | HTMLButtonElement; update(): void; open(): void; dispose(): void }
export type UserRaycastFieldInteraction = UserRaycastFieldEvent['kind'] | 'fileRequested' | 'dateModeChanged'
export type UserRaycastField = { input: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | HTMLButtonElement; fileNames?: HTMLElement; filePending?: boolean; row: HTMLElement; title: HTMLElement; label: HTMLLabelElement; info: HTMLElement; error: HTMLElement; node: UserRaycastFieldNode; sessionId: string; formId?: string; dateError?: string | undefined; dateModeError?: boolean; dateControl?: UserRaycastDateControl; dateChoice?: string | null; resetRequest?: number; allDay?: UserRaycastAllDayControl; fullDay?: boolean; emptyFullDay?: boolean; version: number; dirty?: number; focused: number; autoFocused: boolean; selection?: readonly string[]; search?: HTMLInputElement; results?: HTMLElement; searchTimer?: ReturnType<typeof setTimeout>; searchPending?: boolean; searchText?: string; seeded?: boolean; accessory?: UserRaycastSearchAccessory; choiceNodes?: WeakMap<HTMLOptionElement, UserRaycastFieldNode> }

type UserRaycastAllDayControl = { element: HTMLLabelElement; input: HTMLInputElement; setHidden(hidden: boolean): void }
/** Both date surfaces use the same accessible choice and native Space/owned Return behavior. */
export function createUserRaycastAllDayControl(document: Document, change: () => void): UserRaycastAllDayControl {
  const element = document.createElement('label'), input = document.createElement('input'), text = document.createElement('span')
  element.className = 'flex min-w-0 items-center gap-2 text-sm text-foreground'
  input.type = 'checkbox'; input.className = 'm-0 box-border size-4 shrink-0 p-0 accent-primary focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-50'
  text.textContent = 'All Day'; element.append(input, text)
  input.addEventListener('change', change)
  input.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.getModifierState('AltGraph') || event.key !== 'Enter' || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
    event.preventDefault(); event.stopPropagation()
    if (!event.repeat && document.activeElement === input && input.isConnected && !input.disabled && !input.closest('[hidden], [inert], [aria-hidden="true"]')) input.click()
  })
  const setHidden = (hidden: boolean): void => {
    element.hidden = hidden
    element.classList.toggle('hidden', hidden)
    element.classList.toggle('flex', !hidden)
  }
  return { element, input, setHidden }
}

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
  if (node.props.fieldKind === 'date') { field.allDay = createUserRaycastAllDayControl(document, () => { dispatch(field, 'dateModeChanged') }); row.insertBefore(field.allDay.element, info) }
  if (node.props.fieldKind === 'file') {
    const names = document.createElement('ul'); names.id = `${input.id}-files`; names.className = 'm-0 min-w-0 list-none space-y-1 p-0 text-sm text-muted-foreground'; names.setAttribute('aria-live', 'polite'); row.insertBefore(names, info); field.fileNames = names
    input.addEventListener('click', () => { if (!input.disabled) dispatch(field, 'fileRequested') })
  } else input.addEventListener(input.tagName === 'SELECT' || node.props.fieldKind === 'checkbox' ? 'change' : 'input', () => { if (node.props.fieldKind === 'date') delete field.dateChoice; dispatch(field, 'fieldChanged') })
  row.addEventListener('focusin', event => { if (!row.contains(event.relatedTarget as globalThis.Node | null)) dispatch(field, 'fieldFocused') })
  row.addEventListener('focusout', event => { if (!row.contains(event.relatedTarget as globalThis.Node | null)) dispatch(field, 'fieldBlurred') })
  if (input.tagName === 'SELECT') {
    const search = document.createElement('input'), results = document.createElement('p')
    search.type = 'search'; search.maxLength = 16384; search.className = input.className
    results.id = `${input.id}-results`; results.className = 'm-0 min-w-0 break-words text-xs text-muted-foreground'; results.setAttribute('role', 'status'); results.setAttribute('aria-live', 'polite')
    search.setAttribute('aria-describedby', results.id); row.insertBefore(search, input); row.insertBefore(results, info)
    field.search = search; field.results = results
    // Closing owns an empty-query reset even while pending work disables typing.
    const changed = (): void => { if (!search.disabled || search.value === '') query(field) }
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
export function createUserRaycastSearchAccessory(document: Document, field: UserRaycastField, choose: () => boolean, iconFeedback: UserRaycastImageFeedback, presentation: 'filter' | 'form' = 'filter'): UserRaycastSearchAccessory {
  const select = field.input as HTMLSelectElement, search = field.search!, results = field.results!, row = field.row
  const trigger = document.createElement('button'), triggerLabel = document.createElement('span'), panel = document.createElement('div'), list = document.createElement('div')
  const form = presentation === 'form', multiple = select.multiple
  const control = document.createElement('div'), tokens = document.createElement('span')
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
  let composition: 'idle' | 'owned' | 'dismissed' = 'idle'
  const optionControls = new Map<number, HTMLButtonElement>()
  const tags = new Map<string, { chip: HTMLSpanElement; text: HTMLSpanElement; remove: HTMLButtonElement }>()
  const decorate = (container: HTMLElement, option: HTMLOptionElement | undefined): void => {
    if (!option) return
    const node = field.choiceNodes?.get(option)
    if (!node) return
    const image = createUserRaycastDropdownIcon(document, node.props, () => !disposed && field.choiceNodes?.get(option) === node, iconFeedback)
    if (image) container.prepend(image)
  }
  const current = () => !disposed && row.isConnected
  const retainQueryFocus = (control: HTMLButtonElement): void => { for (const type of ['pointerdown', 'mousedown']) control.addEventListener(type, event => event.preventDefault()) }
  trigger.type = 'button'; trigger.className = select.className.replace('w-full ', ''); trigger.classList.add('inline-flex', 'items-center', 'justify-between', 'gap-2', 'w-auto', 'text-left'); trigger.setAttribute('aria-haspopup', 'listbox'); trigger.setAttribute('aria-expanded', 'false')
  panel.className = 'fixed z-50 hidden box-border min-w-0 flex-col gap-2 overflow-auto rounded-md border border-border bg-overlay p-2 text-foreground shadow-md'; panel.hidden = true
  panel.id = `${select.id}-popup`
  list.setAttribute('role', 'listbox'); list.id = `${select.id}-options`; trigger.setAttribute('aria-controls', list.id); search.setAttribute('aria-controls', list.id)
  select.hidden = true
  if (form) {
    control.dataset.slot = 'form-picker'; control.className = 'flex min-w-0 flex-wrap items-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-foreground focus-within:outline-2 focus-within:outline-foreground'
    tokens.className = 'inline-flex min-w-0 flex-wrap items-center gap-1'
    search.id = `${select.id}-query`; field.label.htmlFor = search.id
    search.className = 'min-w-0 flex-1 appearance-none border-0 bg-transparent p-0 font-[family-name:inherit] text-sm text-foreground outline-none disabled:opacity-50'
    search.setAttribute('role', 'combobox'); search.setAttribute('aria-autocomplete', 'list'); search.setAttribute('aria-expanded', 'false'); search.setAttribute('aria-haspopup', 'listbox')
    triggerLabel.hidden = true; trigger.className = 'inline-flex shrink-0 items-center border-0 bg-transparent p-0 text-foreground focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-50'
    retainQueryFocus(trigger); control.append(tokens, search, trigger); row.insertBefore(control, select); panel.append(results, list)
    if (multiple) list.setAttribute('aria-multiselectable', 'true')
  } else {
    field.label.hidden = field.title.hidden = field.info.hidden = true
    row.insertBefore(trigger, select); panel.append(search, results, list)
  }
  row.append(panel)
  // Chromium permits author display utilities to override hidden; never retain flex while closed.
  const visibility = (visible: boolean): void => { panel.hidden = !visible; panel.classList.toggle('hidden', !visible); panel.classList.toggle('flex', visible) }
  const clearQuery = (): void => { if (search.value || field.searchText) { search.value = ''; search.dispatchEvent(new document.defaultView!.Event('input', { bubbles: true })) } }
  const close = (restore: boolean): void => {
    if (form && open && composition === 'owned') composition = 'dismissed'
    if (form && !disposed && open) clearQuery()
    open = false; visibility(false); chevron.style.transform = ''
    trigger.setAttribute('aria-expanded', 'false'); search.setAttribute('aria-expanded', 'false'); search.removeAttribute('aria-activedescendant')
    if (!disposed) paint()
    if (restore && current()) (form ? search : trigger).focus()
  }
  const visibleOptions = () => Array.from(select.options).filter(option => !option.hidden && option.dataset.missing !== 'true')
  const selectedValues = (): string[] => {
    const selected = Array.from(select.selectedOptions).map(option => option.value), previous = field.selection ?? []
    return [...previous.filter(value => selected.includes(value)), ...selected.filter(value => !previous.includes(value))]
  }
  const change = (option: HTMLOptionElement): void => {
    if (!current() || trigger.disabled) return
    const previous = Array.from(select.selectedOptions).map(item => item.value)
    if (multiple) {
      const values = selectedValues(), next = option.selected ? values.filter(value => value !== option.value) : [...values, option.value]
      if (!isUserRaycastFieldValue('tagpicker', next)) return
      option.selected = !option.selected
    } else select.value = option.value
    if (!choose()) { for (const item of select.options) item.selected = previous.includes(item.value); return }
    if (form) clearQuery()
    if (!multiple) close(true)
    else paint()
  }
  const highlight = (): void => {
    for (const [index, control] of optionControls) {
      control.classList.toggle('bg-accent', index === highlighted); control.classList.toggle('bg-transparent', index !== highlighted); control.classList.toggle('text-accent-foreground', index === highlighted)
    }
    if (open && optionControls.has(highlighted)) search.setAttribute('aria-activedescendant', optionControls.get(highlighted)!.id)
    else search.removeAttribute('aria-activedescendant')
  }
  const placePanel = (): void => {
    const opensUp = placeUserRaycastFieldPopup(form ? control : trigger, panel, 360, 320, 'right')
    chevron.style.transform = opensUp ? 'rotate(180deg)' : ''
  }
  const paint = (): void => {
    if (disposed) return
    if (open && list.contains(document.activeElement)) search.focus()
    const tooltip = form ? field.label.textContent || 'Choices' : String(field.node.props.tooltip ?? 'Filter') || 'Filter'
    trigger.setAttribute('aria-label', form ? `Show ${tooltip} Choices` : tooltip); trigger.title = tooltip; list.setAttribute('aria-label', tooltip)
    trigger.disabled = select.disabled; triggerLabel.textContent = select.selectedOptions[0]?.textContent ?? 'No Options'
    if (form) {
      search.disabled = select.disabled
      if (multiple) {
        const selected = selectedValues(), desired: HTMLSpanElement[] = []
        const focused = tokens.contains(document.activeElement) ? document.activeElement as HTMLElement : null
        for (const value of selected) {
          const option = Array.from(select.options).find(option => option.value === value)!
          let tag = tags.get(value)
          if (!tag) {
            const chip = document.createElement('span'), text = document.createElement('span'), remove = document.createElement('button')
            chip.dataset.slot = 'form-picker-tag'; chip.className = 'inline-flex min-w-0 max-w-full items-center gap-1 rounded border border-border bg-accent px-1.5 py-0.5 text-xs text-accent-foreground'
            text.className = 'min-w-0 break-words'
            const cross = icon(X); cross.setAttribute('aria-hidden', 'true'); cross.classList.add('size-3')
            remove.type = 'button'; remove.className = 'shrink-0 border-0 bg-transparent p-0 text-inherit focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-50'; remove.append(cross); retainQueryFocus(remove)
            remove.addEventListener('click', () => {
              const currentOption = Array.from(select.options).find(option => option.value === value)
              if (currentOption && remove.isConnected && !remove.disabled) { change(currentOption); search.focus() }
            })
            remove.addEventListener('keydown', event => {
              if (event.key !== 'Backspace' || event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.getModifierState('AltGraph')
                || !current() || !remove.isConnected || remove.disabled) return
              event.preventDefault(); event.stopPropagation(); remove.click()
            })
            chip.append(text, remove); tag = { chip, text, remove }; tags.set(value, tag)
          }
          tag.text.textContent = option.textContent; tag.remove.setAttribute('aria-label', `Remove ${option.textContent}`); tag.remove.disabled = select.disabled
          tag.chip.querySelector('[data-slot="dropdown-icon"]')?.remove(); decorate(tag.chip, option); desired.push(tag.chip)
        }
        // Chromium fires blur synchronously while removing a focused node. Keep
        // that event out of token reconciliation, where it can reenter paint.
        if (focused && !desired.some(chip => chip.contains(focused)) && current() && !select.disabled) search.focus()
        // Preserve retained removal controls; replacing the token subtree drops keyboard focus.
        let cursor = tokens.firstChild
        for (const chip of desired) { if (chip === cursor) cursor = cursor.nextSibling; else tokens.insertBefore(chip, cursor) }
        while (cursor) { const next = cursor.nextSibling; cursor.remove(); cursor = next }
        for (const value of tags.keys()) if (!selected.includes(value)) tags.delete(value)
        if (focused && document.activeElement !== focused && current() && !select.disabled) (focused.isConnected ? focused : search).focus()
      } else { tokens.replaceChildren(); decorate(tokens, select.selectedOptions[0]) }
    } else { trigger.querySelector('[data-slot="dropdown-icon"]')?.remove(); decorate(trigger, select.selectedOptions[0]) }
    // A collapsed input-backed combobox exposes its selected value through value,
    // while the query stays independent for filtering and extension callbacks.
    if (form && !multiple && !open) search.value = select.selectedOptions[0]?.textContent ?? ''
    search.setAttribute('aria-label', form ? tooltip : `Search ${tooltip}`)
    search.placeholder = String(field.node.props.placeholder ?? 'Search…')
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
      button.setAttribute('aria-selected', String(option.selected)); button.disabled = trigger.disabled || multiple && !option.selected && !isUserRaycastFieldValue('tagpicker', [...selectedValues(), option.value]); retainQueryFocus(button)
      if (option.selected) { const mark = icon(Check); mark.setAttribute('aria-hidden', 'true'); mark.classList.add('size-4', 'shrink-0'); button.append(mark) }
      button.className = `box-border inline-flex w-full min-w-0 items-center justify-between gap-2 appearance-none rounded-md border-0 px-2 py-1 text-left font-[family-name:inherit] text-sm focus-visible:outline-2 focus-visible:outline-foreground ${index === highlighted ? 'bg-accent text-accent-foreground' : 'bg-transparent text-foreground'}`
      button.addEventListener('pointermove', () => { if (highlighted !== index) { highlighted = index; highlight() } })
      button.addEventListener('click', () => {
        if (!current() || !open || trigger.disabled || !button.isConnected) return
        change(option)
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
    if (open) placePanel()
    if (row.isConnected) iconFeedback.recovered()
  }
  const show = (preserveInput = false): void => {
    if (!current() || trigger.disabled) return
    if (!preserveInput && composition === 'dismissed') composition = 'idle'
    if (open) { paint(); return }
    if (form && !multiple && !preserveInput) search.value = field.searchText ?? ''
    open = true; visibility(true); trigger.setAttribute('aria-expanded', 'true')
    search.setAttribute('aria-expanded', 'true')
    const options = visibleOptions(), selected = options.findIndex(option => option.value === select.value)
    highlighted = Math.max(0, selected); paint()
    search.focus(); optionControls.get(highlighted)?.scrollIntoView?.({ block: 'nearest' })
  }
  trigger.addEventListener('click', () => open ? close(true) : show())
  trigger.addEventListener('keydown', event => { if (!event.isComposing && !(form && event.keyCode === 229) && ['ArrowDown', 'ArrowUp'].includes(event.key)) { event.preventDefault(); event.stopPropagation(); show() } })
  if (form) {
    search.addEventListener('click', () => show())
    // Open before the field's query handler paints. Native composition starts
    // with the query, and subsequent patches never replace an open draft/caret.
    search.addEventListener('compositionstart', () => { composition = 'owned'; show() })
    const dismissedInput = (event: Event): boolean => {
      if (composition !== 'dismissed' || open) return false
      // Focus loss can finish composition after dismissal. Retire those edits
      // before the field query handler sees the restored selected label.
      event.stopImmediatePropagation()
      if (multiple) search.value = ''
      paint(); return true
    }
    search.addEventListener('beforeinput', event => {
      if ((event.isComposing || event.inputType.includes('Composition')) && dismissedInput(event)) { if (event.cancelable) event.preventDefault(); return }
      // A tag field reopens on input, so let a fresh edit retire the previous composition.
      if (!event.defaultPrevented && multiple && composition === 'dismissed') composition = 'idle'
      if (!multiple && !open && !event.defaultPrevented) show()
    }, true)
    search.addEventListener('input', event => { if (!dismissedInput(event) && !event.isComposing) show(true) }, true)
    // A final input may follow compositionend, even after a subsequent close.
    search.addEventListener('compositionend', event => { if (!dismissedInput(event)) show(true) }, true)
    // An IME may consume Tab. Dismiss only if the unhandled key actually moves focus.
    let composingTab: KeyboardEvent | undefined
    search.addEventListener('keyup', () => { composingTab = undefined })
    search.addEventListener('blur', () => {
      const tab = composingTab
      composingTab = undefined
      if (open && tab && !tab.defaultPrevented) close(false)
    })
    search.addEventListener('keydown', event => {
      composingTab = undefined
      if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey || event.getModifierState('AltGraph')) return
      if (event.isComposing || event.keyCode === 229) {
        if (event.key === 'Tab') composingTab = event
        return
      }
      if (event.shiftKey) return
      if (!open && event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); if (!event.repeat) show() }
      else if (multiple && event.key === 'Backspace' && !search.value) {
        const value = selectedValues().at(-1), option = Array.from(select.options).find(option => option.value === value)
        if (option) { event.preventDefault(); event.stopPropagation(); change(option) }
      }
    })
  }
  row.addEventListener('keydown', event => {
    if (form && !open && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')
      && !event.defaultPrevented && !event.isComposing && event.keyCode !== 229 && !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey && !event.getModifierState('AltGraph')
      && current() && !select.disabled && !search.disabled) {
      const direction = event.key === 'ArrowLeft' ? -1 : 1
      if (!multiple && event.target === search) {
        const options = visibleOptions().filter(option => !option.disabled && !(option.parentElement?.tagName === 'OPTGROUP' && (option.parentElement as HTMLOptGroupElement).disabled))
        const index = options.findIndex(option => option.selected)
        const option = options[index < 0 ? 0 : Math.max(0, Math.min(options.length - 1, index + direction))]
        if (option) {
          event.preventDefault(); event.stopPropagation()
          if (!option.selected) change(option)
        }
      } else if (multiple && !search.value) {
        const controls = selectedValues().flatMap(value => {
          const button = tags.get(value)?.remove
          return button?.isConnected && !button.disabled ? [button] : []
        })
        const index = controls.findIndex(button => button === event.target)
        if (index >= 0 || event.target === search && direction < 0 && controls.length) {
          event.preventDefault(); event.stopPropagation()
          const next = index < 0 ? controls.at(-1) : direction > 0 && index === controls.length - 1 ? search : controls[Math.max(0, index + direction)]
          next?.focus()
        }
      }
    }
    if (!open || event.isComposing || form && event.keyCode === 229 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey && !(form && event.key === 'Tab')) return
    if (event.target !== search && event.key !== 'Escape' && event.key !== 'Tab') return
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation()
      if (search.value) { search.value = ''; search.dispatchEvent(new document.defaultView!.Event('input', { bubbles: true })) } else close(true)
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault(); event.stopPropagation(); const total = visibleOptions().length
      const previous = Math.floor(highlighted / 64)
      highlighted = total ? (highlighted + (event.key === 'ArrowDown' ? 1 : -1) + total) % total : 0
      if (previous !== Math.floor(highlighted / 64)) paint(); else highlight()
      optionControls.get(highlighted)?.scrollIntoView?.({ block: 'nearest' })
    } else if (!search.value && (event.key === 'Home' || event.key === 'End')) {
      event.preventDefault(); event.stopPropagation(); highlighted = event.key === 'Home' ? 0 : Math.max(0, visibleOptions().length - 1); paint(); optionControls.get(highlighted)?.scrollIntoView?.({ block: 'nearest' })
    } else if (event.key === 'Enter') { event.preventDefault(); event.stopPropagation(); if (!event.repeat) optionControls.get(highlighted)?.click() }
    else if (event.key === 'Tab') close(false)
  })
  const outside = (event: Event) => { if (open && !row.contains(event.target as globalThis.Node | null)) close(false) }
  row.addEventListener('focusout', event => { if (open && !row.contains(event.relatedTarget as globalThis.Node | null)) close(false) })
  const viewportChanged = (event: Event) => {
    if (open && !(event.target instanceof document.defaultView!.Node && panel.contains(event.target))) close(false)
  }
  document.addEventListener('pointerdown', outside); document.addEventListener('scroll', viewportChanged, true)
  document.defaultView!.addEventListener('resize', viewportChanged)
  return { control: form ? search : trigger, update: paint, open: () => show(), dispose: () => { disposed = true; close(false); document.removeEventListener('pointerdown', outside); document.removeEventListener('scroll', viewportChanged, true); document.defaultView!.removeEventListener('resize', viewportChanged) } }
}
