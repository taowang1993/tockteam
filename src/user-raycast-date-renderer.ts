import { parseUserRaycastDateExpression, userRaycastDateSuggestions, type UserRaycastDateExpressionContext, type UserRaycastDateSuggestion } from './user-raycast-date-expression.ts'
import { isUserRaycastCalendarDay, userRaycastDate } from './user-raycast-date.ts'
import { createUserRaycastCalendar } from './user-raycast-calendar-renderer.ts'
import { placeUserRaycastFieldPopup } from './user-raycast-field-popup.ts'

export type UserRaycastDateControlOptions = {
  label(): string
  context(): UserRaycastDateExpressionContext
  value(): string | null
  current(): boolean
  disabled(): boolean
  choose(value: string | null): boolean
  changed(): void
  commitDraftOnLeave?: boolean
  popupBottomBoundary?: HTMLElement
}
export type UserRaycastDateControl = { control: HTMLInputElement; update(): void; open(): void; reset(): void; commit(): boolean; error(): string | undefined; dispose(): void }

let controlSequence = 0
/** A result-only popup: the primary text field retains typing and accessibility focus. */
export function createUserRaycastDateControl(document: Document, input: HTMLInputElement, options: UserRaycastDateControlOptions): UserRaycastDateControl {
  const root = document.createElement('div'), line = document.createElement('div'), control = document.createElement('input'), calendar = document.createElement('button')
  const editor = document.createElement('div'), panel = document.createElement('div'), list = document.createElement('div'), status = document.createElement('p')
  const id = input.id || 'user-date-' + ++controlSequence
  root.className = 'flex min-w-0 flex-col gap-2'; root.dataset.slot = 'date-control'
  line.className = 'flex min-w-0 items-center gap-2 rounded-md border border-input bg-background px-3 py-2 text-foreground focus-within:outline-2 focus-within:outline-foreground'
  control.type = 'text'; control.maxLength = 16384; control.id = id + '-expression'; control.autocomplete = 'off'; control.spellcheck = false
  control.className = 'min-w-0 flex-1 appearance-none border-0 bg-transparent p-0 font-[family-name:inherit] text-sm text-foreground outline-none disabled:opacity-50'
  control.setAttribute('role', 'combobox'); control.setAttribute('aria-autocomplete', 'list'); control.setAttribute('aria-haspopup', 'listbox'); control.setAttribute('aria-expanded', 'false')
  calendar.type = 'button'; calendar.textContent = 'Calendar'; calendar.setAttribute('aria-expanded', 'false')
  calendar.className = 'shrink-0 rounded border-0 bg-transparent px-1 text-xs text-muted-foreground focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-50'
  const popupClass = 'fixed z-50 hidden box-border min-w-0 flex-col gap-2 overflow-auto rounded-md border border-border bg-[var(--dsw-alias-bg-overlay,var(--dsw-alias-bg-layer-1,Canvas))] p-2 text-foreground shadow-md'
  editor.hidden = true; editor.className = popupClass; editor.id = id + '-calendar'
  panel.hidden = true; panel.className = popupClass
  panel.dataset.slot = 'date-suggestions'; list.id = id + '-suggestions'; list.setAttribute('role', 'listbox'); control.setAttribute('aria-controls', list.id)
  status.className = 'm-0 px-2 py-1 text-sm text-muted-foreground'; status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite')
  panel.append(status, list); line.append(control, calendar); input.before(root); root.append(line, editor, panel); editor.append(input)
  let disposed = false, opened = false, calendarOpened = false, editing = false, composing = false, highlighted = 0, generation = 0, snapshotNow: number | undefined, lastType: string | undefined
  let choices: UserRaycastDateSuggestion[] = [], buttons: HTMLButtonElement[] = []
  const current = () => !disposed && root.isConnected && !root.closest('[hidden], [inert], [aria-hidden="true"]') && options.current()
  const enabled = () => current() && !composing && !options.disabled()
  const context = () => { const context = options.context(); return { ...context, now: snapshotNow ?? context.now } }
  const read = (): string | null | undefined => { try { return options.value() } catch { return } }
  const display = (value: string | null | undefined): string => {
    if (value == null) return 'No Date'
    try {
      const fullDay = context().type === 'date' || isUserRaycastCalendarDay(value)
      return new Intl.DateTimeFormat(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric', ...fullDay ? {} : { hour: 'numeric', minute: '2-digit' } }).format(userRaycastDate(value))
    } catch { return value }
  }
  // A closed input-backed combobox exposes the selected date as its value.
  // Only text the user enters participates in expression parsing.
  const draft = (): string => editing ? control.value : ''
  const paintValue = (): void => {
    control.placeholder = opened ? 'Enter date expression such as: tomorrow at 10' : 'No Date'
    if (editing) return
    const value = opened ? null : read()
    const text = value == null ? '' : display(value)
    if (control.value !== text) control.value = text
  }
  const startDraft = (): void => {
    if (editing) return
    editing = true
    control.value = ''
  }
  const visibility = (): void => {
    for (const [popup, visible] of [[panel, opened], [editor, calendarOpened]] as const) { popup.hidden = !visible; popup.classList.toggle('hidden', !visible); popup.classList.toggle('flex', visible) }
    control.setAttribute('aria-expanded', String(opened || calendarOpened)); calendar.setAttribute('aria-expanded', String(calendarOpened))
    control.setAttribute('aria-haspopup', calendarOpened ? 'grid' : 'listbox'); control.setAttribute('aria-controls', calendarOpened ? dateCalendar.id : list.id)
    control.setAttribute('aria-autocomplete', calendarOpened ? 'none' : 'list')
  }
  const close = (restore: boolean): void => {
    opened = calendarOpened = false; generation++; dateCalendar.close(); visibility(); control.removeAttribute('aria-activedescendant')
    if (!draft().trim()) {
      snapshotNow = undefined
      if (!composing) editing = false
    }
    paintValue()
    if (restore && enabled()) control.focus()
  }
  const reset = (): void => { if (disposed) return; composing = editing = false; snapshotNow = undefined; close(false); options.changed() }
  const error = (): string | undefined => {
    const phrase = draft()
    if (composing || !phrase.trim()) return
    const state = context()
    if (parseUserRaycastDateExpression(phrase, state) !== undefined) return
    const { min: _min, max: _max, ...unbounded } = state
    return parseUserRaycastDateExpression(phrase, unbounded) !== undefined ? 'The date is outside the allowed range.' : 'Enter a date such as tomorrow at 10am, or choose a suggestion.'
  }
  const select = (choice: UserRaycastDateSuggestion, restore = true): boolean => {
    if (!enabled()) return false
    // The explicit result replaces even a partial query. Restore the draft if admission refuses it.
    const previous = editing ? control.value : undefined
    editing = false
    let accepted = false
    try { accepted = options.choose(choice.value) }
    finally {
      if (!accepted && !disposed) {
        if (previous !== undefined) { editing = true; control.value = previous }
        paintValue()
        options.changed()
        if (opened) paint()
      }
    }
    if (!accepted) return false
    if (!disposed) { reset(); update(); if (restore && enabled()) control.focus() }
    return true
  }
  const placeCalendar = () => placeUserRaycastFieldPopup(
    line, editor, 392, 420, 'left', options.popupBottomBoundary,
    options.popupBottomBoundary?.closest<HTMLElement>('[data-slot="action-panel"]') ?? undefined,
  )
  const dateCalendar = createUserRaycastCalendar(document, {
    label: options.label, context, value: read, fullDay: () => input.type === 'date', current: enabled, disabled: options.disabled,
    choose: value => select({ id: 'calendar', title: display(value), value }), close, reposition: placeCalendar,
    highlight: id => { if (id) control.setAttribute('aria-activedescendant', id); else control.removeAttribute('aria-activedescendant') },
  })
  editor.prepend(dateCalendar.element); calendar.setAttribute('aria-controls', dateCalendar.id); calendar.setAttribute('aria-haspopup', 'grid')
  const commit = (): boolean => {
    if (composing) return false
    const phrase = draft()
    if (!phrase.trim()) return true
    if (!enabled()) return false
    const value = parseUserRaycastDateExpression(phrase, context())
    if (value === undefined) { options.changed(); return false }
    return select({ id: 'expression', title: display(value), value }, false)
  }
  const highlight = (): void => {
    for (const [index, button] of buttons.entries()) {
      button.classList.toggle('launcher-date-choice-highlight', index === highlighted); button.classList.toggle('text-accent-foreground', index === highlighted)
      button.classList.toggle('bg-transparent', index !== highlighted); button.classList.toggle('text-foreground', index !== highlighted)
    }
    if (opened && buttons[highlighted]) control.setAttribute('aria-activedescendant', buttons[highlighted]!.id)
    else control.removeAttribute('aria-activedescendant')
  }
  let suggestionBounds: DOMRect | undefined
  const paint = (): void => {
    const captured = ++generation, phrase = draft(), query = phrase.trim(), state = context(), presets = userRaycastDateSuggestions(state)
    choices = query ? presets.filter(choice => choice.title.toLowerCase().includes(query.toLowerCase())) : presets
    const parsed = query ? parseUserRaycastDateExpression(phrase, state) : undefined
    if (parsed !== undefined && !choices.some(choice => choice.value === parsed)) choices.unshift({ id: 'expression', title: display(parsed), value: parsed })
    highlighted = Math.max(0, Math.min(highlighted, choices.length - 1))
    buttons = []; list.replaceChildren()
    for (const [index, choice] of choices.entries()) {
      const button = document.createElement('button'), title = document.createElement('span'), preview = document.createElement('span')
      button.type = 'button'; button.tabIndex = -1; button.id = list.id + '-' + captured + '-' + index; button.dataset.dateSuggestion = choice.id
      button.setAttribute('role', 'option'); button.setAttribute('aria-selected', String(read() === choice.value)); button.disabled = !enabled()
      button.className = 'box-border inline-flex w-full min-w-0 items-center justify-between gap-3 appearance-none rounded-md border-0 px-2 py-1.5 text-left font-[family-name:inherit] text-sm focus-visible:outline-2 focus-visible:outline-foreground'
      title.className = 'min-w-0 break-words'; title.textContent = choice.title
      preview.className = 'min-w-0 break-words text-right text-xs text-muted-foreground'; preview.textContent = choice.id === 'expression' || choice.value === null ? '' : display(choice.value)
      button.append(title, preview)
      for (const type of ['pointerdown', 'mousedown']) button.addEventListener(type, event => event.preventDefault())
      button.addEventListener('pointermove', () => { if (generation === captured && current() && opened) { highlighted = index; highlight() } })
      button.addEventListener('click', () => { if (generation === captured && opened && button.isConnected && !button.disabled) select(choice) })
      list.append(button); buttons.push(button)
    }
    status.textContent = choices.length ? '' : 'No Matching Dates'; status.hidden = Boolean(choices.length); highlight()
    suggestionBounds = line.getBoundingClientRect()
    placeUserRaycastFieldPopup(line, panel, 400, 320, 'left', options.popupBottomBoundary)
  }
  const open = (): void => {
    if (!enabled()) return
    if (!opened) { snapshotNow ??= options.context().now; highlighted = 0 }
    opened = true; calendarOpened = false; dateCalendar.close(); visibility(); paintValue(); paint()
  }
  const update = (): void => {
    if (disposed) return
    const type = options.context().type + ':' + input.type
    if (lastType !== undefined && lastType !== type) reset()
    lastType = type; control.disabled = calendar.disabled = options.disabled()
    control.setAttribute('aria-label', options.label() + ' Date Expression'); list.setAttribute('aria-label', options.label() + ' Date Suggestions'); calendar.setAttribute('aria-label', 'Show Calendar for ' + options.label())
    paintValue()
    if (!enabled()) close(false)
    else if (opened) paint()
    else if (calendarOpened) { dateCalendar.update(); placeCalendar() }
  }
  const leave = (): void => {
    if (options.commitDraftOnLeave !== false) commit()
    close(false)
  }
  control.addEventListener('click', open)
  const edited = (): void => { if (!enabled()) return; editing = true; snapshotNow = options.context().now; highlighted = 0; options.changed(); open() }
  control.addEventListener('beforeinput', event => {
    if (event.defaultPrevented || !enabled() || editing) return
    if (event.inputType.startsWith('insert')) startDraft()
    else if (event.cancelable) event.preventDefault()
  })
  control.addEventListener('compositionstart', () => { if (enabled()) { startDraft(); composing = true; close(false) } })
  control.addEventListener('input', event => {
    if (!event.isComposing) edited()
    else if (current() && !options.disabled()) { editing = composing = true; close(false) }
  })
  control.addEventListener('compositionend', () => { composing = false; edited() })
  control.addEventListener('keydown', event => {
    if (calendarOpened && document.activeElement === control && enabled() && !event.defaultPrevented) { dateCalendar.key(event); return }
    if (event.defaultPrevented || event.isComposing || event.keyCode === 229 || event.getModifierState('AltGraph') || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey && event.key !== 'Tab' || document.activeElement !== control || !enabled()) return
    if (event.key === 'Enter') {
      event.preventDefault(); event.stopPropagation()
      if (!event.repeat) { if (!opened) open(); else if (choices[highlighted]) select(choices[highlighted]!) }
    } else if (event.key === 'Escape') {
      if (opened || draft()) { event.preventDefault(); event.stopPropagation(); reset(); update() }
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault(); event.stopPropagation()
      if (!opened) open()
      else { highlighted = choices.length ? (highlighted + (event.key === 'ArrowDown' ? 1 : -1) + choices.length) % choices.length : 0; highlight(); buttons[highlighted]?.scrollIntoView?.({ block: 'nearest' }) }
    } else if (event.key === 'Tab') leave()
  })
  calendar.addEventListener('click', () => {
    if (!enabled()) return
    if (calendarOpened) { close(true); return }
    reset(); snapshotNow = options.context().now; calendarOpened = true; visibility(); dateCalendar.open(); placeCalendar(); control.focus()
  })
  input.addEventListener('keydown', event => {
    if (event.key === 'Escape' && calendarOpened && !event.defaultPrevented && document.activeElement === input && enabled()) {
      dateCalendar.key(event)
    }
  })
  input.addEventListener('input', () => { if (enabled()) { editing = false; snapshotNow = undefined; update(); options.changed() } })
  const within = (element: HTMLElement, target: EventTarget | null): boolean => target instanceof document.defaultView!.Node && element.contains(target)
  const outside = (event: Event): void => { if ((opened || calendarOpened || editing) && !within(root, event.target)) leave() }
  const focusout = (event: FocusEvent): void => {
    // Composition can finish between Tab and blur. Retire the suggestions without choosing the draft.
    if (opened && event.target === control && event.relatedTarget === calendar) close(false)
    else if ((opened || calendarOpened || editing) && !within(root, event.relatedTarget)) leave()
  }
  const scrolled = (event: Event): void => {
    if ((!opened && !calendarOpened) || within(panel, event.target) || within(editor, event.target)) return
    // Focusing the date input can scroll an ancestor before typing, with the event arriving after placement.
    if (opened && suggestionBounds && event.target instanceof document.defaultView!.Element && event.target.contains(line)) {
      const { left, top, width, height } = line.getBoundingClientRect()
      if (width > 0 && height > 0 && left === suggestionBounds.left && top === suggestionBounds.top
        && width === suggestionBounds.width && height === suggestionBounds.height) return
    }
    close(false)
  }
  document.addEventListener('pointerdown', outside); root.addEventListener('focusout', focusout); document.addEventListener('scroll', scrolled, true); document.defaultView!.addEventListener('resize', scrolled)
  update()
  return { control, update, open, reset, commit, error, dispose: () => { disposed = true; close(false); dateCalendar.dispose(); document.removeEventListener('pointerdown', outside); document.removeEventListener('scroll', scrolled, true); document.defaultView!.removeEventListener('resize', scrolled); root.removeEventListener('focusout', focusout) } }
}
