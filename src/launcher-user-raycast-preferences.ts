import { snapshotUserRaycastPreferencePick, snapshotUserRaycastPreferencePicked, snapshotUserRaycastPreferenceRequest, snapshotUserRaycastPreferenceUpdate, snapshotUserRaycastPreferenceView, type UserRaycastPreferenceRequest, type UserRaycastPreferenceView } from './user-raycast-preference-contract.ts'
import { userRaycastPreferencePatch, type UserRaycastPreferenceValue } from './user-raycast-preferences.ts'
import type { LauncherPreloadBridge } from './launcher-preload-bridge.ts'
import { snapshotUserRaycastPreferenceViewEvent, type UserRaycastPreferencePresentation } from './user-raycast-preference-contract.ts'

let nextEditorId = 0

/** A persistent settings form. Extension modules and saved password values never enter this renderer. */
export function createUserRaycastPreferencesEditor(document: Document, bridge: LauncherPreloadBridge, options: Readonly<{
  dialogHeading?: HTMLHeadingElement
  busy: (busy: boolean, operation: 'load' | 'save' | 'pick') => void; saved: () => void; closed: () => void
}>) {
  const editorId = ++nextEditorId
  const element = document.createElement('section')
  element.dataset.userRaycastPreferences = 'true'; element.hidden = true
  element.style.display = 'none'
  element.className = 'flex min-w-0 flex-col gap-3 rounded-md border border-border p-4 text-sm'
  element.setAttribute('aria-label', 'Extension Preferences')
  const heading = options.dialogHeading ?? document.createElement('h3')
  if (!options.dialogHeading) {
    heading.textContent = 'Extension Preferences'
    heading.className = 'm-0 text-base font-semibold'
    heading.tabIndex = -1
    element.append(heading)
  }
  const content = document.createElement('div'); content.className = 'flex min-w-0 flex-col gap-4'
  const feedback = document.createElement('p'); feedback.setAttribute('role', 'status'); feedback.setAttribute('aria-live', 'polite')
  element.append(feedback, content)
  let generation = 0, disposed = false, pending = false, blocked = false
  let operation: 'load' | 'save' | 'pick' = 'load'
  let target: UserRaycastPreferenceRequest | undefined, snapshot: UserRaycastPreferenceView | undefined
  let loading: Promise<boolean> | undefined
  const edits = new Map<string, UserRaycastPreferenceValue | null>()
  const fields = new Map<string, HTMLInputElement | HTMLSelectElement>()
  let save: HTMLButtonElement | undefined
  const status = (message: string, alert = false, control?: Element | null): void => {
    // Put validation and picker failures beside the control that can retry them, without covering other fields.
    const row = control?.closest<HTMLElement>('form > div')
    if (row && content.contains(row)) row.prepend(feedback)
    else if (feedback.parentElement !== element) element.insertBefore(feedback, content)
    feedback.setAttribute('role', alert ? 'alert' : 'status')
    feedback.setAttribute('aria-live', alert ? 'assertive' : 'polite')
    feedback.className = alert
      ? 'm-0 box-border w-full shrink-0 break-words rounded-md border border-border bg-overlay px-3 py-2 text-sm text-destructive'
      : 'm-0 break-words text-sm text-muted-foreground empty:hidden'
    feedback.textContent = message
    if (row && content.contains(row)) row.scrollIntoView?.({ block: 'nearest' })
  }
  const controls = (): void => {
    for (const control of content.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLButtonElement>('input,select,button')) control.disabled = pending || blocked
    if (save) save.disabled ||= edits.size === 0
    element.setAttribute('aria-busy', String(pending))
  }
  const busy = (value: boolean, kind = operation): void => { operation = kind; pending = value; controls(); options.busy(value, kind) }
  const clear = (): void => {
    for (const field of fields.values()) if (field instanceof document.defaultView!.HTMLInputElement && field.type === 'password') field.value = ''
    edits.clear(); fields.clear(); snapshot = undefined; target = undefined; save = undefined; content.replaceChildren()
  }
  const close = (): void => { generation++; loading = undefined; clear(); element.hidden = true; element.style.display = 'none'; status(''); busy(false); options.closed() }
  const button = (title: string, action: () => void): HTMLButtonElement => {
    const control = document.createElement('button'); control.type = 'button'; control.textContent = title
    control.className = 'rounded-md border border-border bg-surface px-3 py-2 font-[family-name:inherit] text-sm text-foreground hover:bg-accent focus-visible:outline-2 focus-visible:outline-foreground disabled:opacity-50'
    control.addEventListener('click', () => { if (!disposed && !pending && !blocked && control.isConnected) action() })
    return control
  }
  const current = (request: UserRaycastPreferenceRequest, token: number): boolean => !disposed && token === generation && target?.id === request.id && target.digest === request.digest && target.command === request.command
  const checked = (value: UserRaycastPreferenceValue | undefined): boolean => value === true || value === 'true' || typeof value === 'number' && value !== 0
  const draw = (view: UserRaycastPreferenceView): void => {
    for (const field of fields.values()) if (field instanceof document.defaultView!.HTMLInputElement && field.type === 'password') field.value = ''
    fields.clear(); content.replaceChildren(); edits.clear(); snapshot = view
    const form = document.createElement('form'); form.className = 'flex min-w-0 flex-col gap-4'; form.setAttribute('aria-label', 'Edit Extension Preferences')
    // A successful save replaces the form, but the next draft shares this editor.
    const ownsDraft = () => form.isConnected && content.firstElementChild === form
    let composing: EventTarget | null = null
    form.addEventListener('compositionstart', event => { composing = event.target })
    const endComposition = (event: Event) => { if (event.target === composing) composing = null }
    form.addEventListener('compositionend', endComposition)
    form.addEventListener('focusout', endComposition)
    form.addEventListener('submit', event => {
      if (event.defaultPrevented) return
      event.preventDefault()
      if (ownsDraft() && !composing) void submit()
    })
    form.addEventListener('keydown', event => {
      if (!ownsDraft() || event.defaultPrevented || composing || event.isComposing || event.keyCode === 229 || event.getModifierState('AltGraph')) return
      if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return
      event.preventDefault(); event.stopPropagation()
      if (!event.repeat) void submit()
    })
    const caption = document.createElement('p'); caption.textContent = `Command: ${view.command}`; caption.className = 'm-0 text-sm text-muted-foreground'; form.append(caption)
    if (!view.definitions.length) { const empty = document.createElement('p'); empty.textContent = 'This command has no declared preferences.'; empty.className = 'm-0 text-sm text-muted-foreground'; form.append(empty) }
    for (const [index, definition] of view.definitions.entries()) {
      const row = document.createElement('div'); row.className = 'flex min-w-0 flex-col gap-1'
      const label = document.createElement('label'); label.className = 'font-medium'; label.htmlFor = `user-preference-${editorId}-${generation}-${index}`
      const name = (definition.kind === 'checkbox' ? definition.label || definition.title : definition.title || definition.label) || definition.name
      label.textContent = name
      if (definition.required) { const badge = document.createElement('span'); badge.textContent = 'Required'; badge.className = 'ml-2 text-xs text-muted-foreground'; label.append(badge) }
      const value = Object.hasOwn(view.values, definition.name) ? view.values[definition.name] : undefined
      let field: HTMLInputElement | HTMLSelectElement
      if (definition.kind === 'dropdown') {
        const select = document.createElement('select'); field = select
        const add = (title: string, value: string, disabled = false): void => { const option = document.createElement('option'); option.value = value; option.textContent = title; option.disabled = disabled; select.append(option) }
        if (!definition.options.some(option => option.value === '')) add('Not Set', '')
        for (const option of definition.options) add(option.title, option.value)
        const initial = value === undefined ? '' : String(value)
        if (initial && !definition.options.some(option => option.value === initial)) add(`Current Value: ${initial}`, initial, true)
        select.value = initial
      } else {
        const input = document.createElement('input'); field = input
        input.type = definition.kind === 'checkbox' ? 'checkbox' : definition.kind === 'password' ? 'password' : 'text'
        input.readOnly = definition.kind === 'appPicker'
        if (definition.kind === 'checkbox') input.checked = checked(value)
        else if (definition.kind === 'password') { input.autocomplete = 'new-password'; input.placeholder = view.passwords.includes(definition.name) ? 'Saved Password' : definition.placeholder ?? 'Not Set' }
        else { input.value = value === undefined ? '' : String(value); input.placeholder = definition.placeholder ?? '' }
        input.maxLength = 4096
      }
      field.id = label.htmlFor; field.name = definition.name; field.setAttribute('aria-label', name); field.setAttribute('aria-required', String(definition.required))
      field.dataset.preferenceName = definition.name
      field.className = definition.kind === 'checkbox' ? 'size-4 font-[family-name:inherit] accent-primary focus-visible:outline-2 focus-visible:outline-foreground' : 'min-w-0 w-full flex-1 basis-40 rounded-md border border-input bg-background px-3 py-2 font-[family-name:inherit] text-sm focus-visible:outline-2 focus-visible:outline-foreground'
      fields.set(definition.name, field)
      const change = (): void => {
        if (pending || blocked || disposed || !field.isConnected || definition.kind === 'appPicker') return
        edits.set(definition.name, definition.kind === 'checkbox' ? (field as HTMLInputElement).checked : field.value)
        field.removeAttribute('data-preference-reset'); controls(); status('Unsaved Changes')
      }
      field.addEventListener(definition.kind === 'checkbox' || definition.kind === 'dropdown' ? 'change' : 'input', change)
      const inputRow = document.createElement('div'); inputRow.className = 'flex min-w-0 flex-wrap items-center gap-2'
      const reset = button('Reset to Default', () => {
        edits.set(definition.name, null); field.dataset.preferenceReset = 'true'
        if (field instanceof document.defaultView!.HTMLInputElement && definition.kind === 'checkbox') field.checked = checked(definition.defaultValue)
        else {
          const initial = definition.kind === 'password' ? '' : String(definition.defaultValue ?? '')
          if (field instanceof document.defaultView!.HTMLSelectElement && initial && !Array.from(field.options).some(option => option.value === initial)) {
            const option = document.createElement('option'); option.value = initial; option.textContent = `Current Value: ${initial}`; option.disabled = true; field.append(option)
          }
          field.value = initial
        }
        if (definition.kind === 'password') field.setAttribute('placeholder', 'Default Password')
        controls(); status('Unsaved Changes')
      })
      reset.setAttribute('aria-label', `Reset ${name} to Default`); reset.dataset.userRaycastPreferenceReset = definition.name
      inputRow.append(field)
      if (['file', 'directory', 'appPicker'].includes(definition.kind)) {
        const choose = button(definition.kind === 'file' ? 'Choose File' : definition.kind === 'directory' ? 'Choose Folder' : 'Choose Application', () => { void select() })
        choose.dataset.userRaycastPreferencePick = definition.name; choose.setAttribute('aria-label', `Choose ${name}`)
        const select = async (): Promise<void> => {
          const request = snapshotUserRaycastPreferencePick({ id: view.id, digest: view.digest, command: view.command, revision: view.revision, name: definition.name })
          const token = generation
          busy(true, 'pick'); status('Choose a file, folder or application in the dialog.')
          try {
            const result = snapshotUserRaycastPreferencePicked(await bridge.userRaycastPreferencesPick(request))
            if (!current(request, token)) return
            if (result.id !== request.id || result.digest !== request.digest || result.command !== request.command || result.revision !== request.revision || result.name !== request.name) throw Error('Preference chooser changed')
            if (result.path === null) { status(edits.size ? 'Selection cancelled. Your changes are still here.' : 'Selection cancelled.'); return }
            userRaycastPreferencePatch(view.definitions, { [definition.name]: result.path })
            field.value = result.path; edits.set(definition.name, result.path); field.removeAttribute('data-preference-reset'); status('Unsaved Changes')
          } catch { if (current(request, token)) status('The file, folder or application could not be chosen. Your changes are still here.', true, choose) }
          finally { if (current(request, token)) { busy(false); choose.focus() } }
        }
        inputRow.append(choose)
      }
      inputRow.append(reset)
      if (definition.kind === 'checkbox' && definition.title && definition.title !== name) { const title = document.createElement('p'); title.textContent = definition.title; title.className = 'm-0 font-medium'; row.append(title) }
      row.append(label, inputRow)
      const descriptions = [definition.label && definition.kind === 'checkbox' && definition.label !== name ? definition.label : undefined, definition.description,
        ['file', 'directory'].includes(definition.kind) ? 'Enter the full path or choose it. Save Preferences stores your choice.' : undefined,
        definition.kind === 'appPicker' ? 'Choose an application, then save preferences. Reset restores the extension’s default.' : undefined,
        view.invalidSaved.includes(definition.name) ? 'This saved value no longer matches the extension. Choose a value or reset it.' : undefined,
        view.missingRequired.includes(definition.name) ? 'Enter a value before opening this command.' : undefined].filter((text): text is string => typeof text === 'string' && text.length > 0)
      if (descriptions.length) { const description = document.createElement('p'); description.id = `${field.id}-description`; description.textContent = descriptions.join(' '); description.className = 'm-0 whitespace-pre-wrap break-words text-sm text-muted-foreground'; field.setAttribute('aria-describedby', description.id); row.append(description) }
      form.append(row)
    }
    const actions = document.createElement('div'); actions.className = 'flex scroll-m-4 flex-wrap gap-2'
    save = button('Save Preferences', () => {}); save.type = 'submit'; save.dataset.userRaycastPreferenceAction = 'save'
    actions.append(save, button('Close Preferences', close)); form.append(actions); content.append(form); controls()
  }
  const submit = async (): Promise<void> => {
    const request = target, previous = snapshot, token = generation
    if (!request || !previous || !edits.size || pending || blocked) return
    let update
    try { update = snapshotUserRaycastPreferenceUpdate({ ...request, revision: previous.revision, patch: userRaycastPreferencePatch(previous.definitions, Object.fromEntries(edits)) }) }
    catch { status('Check the edited values. File and application settings need a full path.', true, document.activeElement?.closest('form > div') ?? save); return }
    const focused = document.activeElement as HTMLElement | null
    busy(true, 'save'); status('Saving Preferences…')
    try {
      const result = snapshotUserRaycastPreferenceView(await bridge.userRaycastPreferencesUpdate(update))
      if (!current(request, token)) return
      if (result.id !== request.id || result.digest !== request.digest || result.command !== request.command) throw Error('Changed preference result')
      draw(result); options.saved(); heading.focus()
      status(result.missingRequired.length || result.invalidSaved.length ? 'Saved. Complete the required settings before opening this command.' : 'Saved. Open the command again to use these settings.')
    } catch { if (current(request, token)) status('Preferences could not be saved. Your changes are still here. Close and reopen preferences to load the latest settings.', true, focused?.closest('form > div') ?? save) }
    finally { if (current(request, token)) { busy(false); if (document.activeElement === document.body && focused?.isConnected) focused.focus() } }
  }
  return {
    element,
    open: async (value: UserRaycastPreferenceRequest): Promise<boolean> => {
      if (disposed) return false
      const request = snapshotUserRaycastPreferenceRequest(value)
      if (!element.hidden && target?.id === request.id && target.digest === request.digest && target.command === request.command) { heading.focus(); return loading ?? snapshot !== undefined }
      close()
      const token = generation
      target = request; element.hidden = false; element.style.display = ''; busy(true, 'load'); status('Loading Preferences…'); heading.focus()
      const work = (async (): Promise<boolean> => {
        try {
          const view = snapshotUserRaycastPreferenceView(await bridge.userRaycastPreferencesGet(request))
          if (!current(request, token)) return false
          if (view.id !== request.id || view.digest !== request.digest || view.command !== request.command) throw Error('Changed preference result')
          draw(view); status(view.missingRequired.length || view.invalidSaved.length ? 'Review the marked settings before opening this command.' : '')
          // The containing view can only scroll to the start of the editor after the fields mount.
          if (!options.dialogHeading && document.activeElement === heading) element.scrollIntoView?.({ block: 'start' })
          return true
        } catch { if (current(request, token)) status('Preferences could not be loaded. Close and reopen them to try again.', true); return false }
        finally { if (current(request, token)) { loading = undefined; busy(false) } }
      })()
      loading = work
      return work
    },
    close,
    setBlocked: (value: boolean): void => { blocked = value; controls() },
    get opened(): boolean { return !element.hidden },
    dispose: (): void => { disposed = true; close() },
  }
}

/** A Host-owned editor overlays the running command without selecting or stopping it. */
export function createUserRaycastPreferencesDialog(document: Document, bridge: LauncherPreloadBridge, options: Readonly<{ saved?: () => void; closed?: () => void }> = {}) {
  const element = document.createElement('dialog'), heading = document.createElement('h2')
  element.dataset.userRaycastPreferencesDialog = 'true'
  element.className = 'm-auto box-border max-h-[calc(100%-2rem)] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-lg border border-border bg-overlay p-4 text-foreground shadow-xl backdrop:bg-[#0006]'
  heading.id = `user-preference-dialog-${++nextEditorId}`; heading.className = 'm-0 break-words text-lg font-semibold'; heading.tabIndex = -1
  element.setAttribute('aria-labelledby', heading.id)
  let active: UserRaycastPreferencePresentation | undefined, previousFocus: HTMLElement | null = null
  let disposed = false, closing = false, opening = false, saving = false
  const close = (notify = true): void => {
    const view = active
    if (!view) return
    // Native close handlers can transfer focus or open the next editor synchronously.
    const focus = previousFocus; previousFocus = null
    active = undefined; closing = true
    try { editor.close(); if (element.open) element.close() } finally { closing = false }
    if (notify) void bridge.userRaycastPreferencesDismiss({ editorId: view.editorId }).catch(() => {})
    const unavailable = (control: Element) => control.matches(':disabled') || Boolean(control.closest('[hidden], [inert], [aria-hidden="true"]'))
    const needsFocus = () => {
      const current = document.activeElement
      // Chromium can restore the opener even when it is now hidden from assistive technology.
      return !active && !element.open && (!current || current === document.body || element.contains(current)
        || (current === focus && unavailable(current)))
    }
    if (!needsFocus()) return
    if (focus?.isConnected && focus !== document.body && !unavailable(focus)) focus.focus()
    if (needsFocus()) options.closed?.()
  }
  const editor = createUserRaycastPreferencesEditor(document, bridge, {
    dialogHeading: heading,
    busy: (busy, operation) => { saving = busy && operation === 'save' }, saved: () => options.saved?.(), closed: () => { if (!opening && !closing) close() },
  })
  editor.element.classList.remove('rounded-md', 'border', 'border-border', 'p-4'); editor.element.classList.add('mt-1')
  element.append(heading, editor.element)
  element.addEventListener('cancel', event => { event.preventDefault(); if (!saving) close() })
  element.addEventListener('close', () => {
    // An earlier close event can arrive after the next editor opens.
    if (!element.open) close()
  })
  // Native dialog focus containment and Escape remain in charge; root shortcuts must not close the underlying command.
  element.addEventListener('keydown', event => event.stopPropagation())
  const receive = async (raw: unknown): Promise<void> => {
    let message
    try { message = snapshotUserRaycastPreferenceViewEvent(raw) } catch { return }
    if (disposed) return
    if (message.type === 'close') { if (active?.editorId === message.editorId) close(false); return }
    if (active) {
      if (active.editorId === message.editorId) { heading.focus(); return }
      await bridge.userRaycastPreferencesPresented({ editorId: message.editorId, applied: false }).catch(() => {})
      return
    }
    const view = message
    active = view; previousFocus = document.activeElement as HTMLElement | null
    heading.textContent = /\bpreferences\b/iu.test(view.title) ? view.title : `${view.title} Preferences`
    try {
      if (!element.isConnected) throw Error('Preferences dialog is detached')
      element.showModal(); heading.focus()
      opening = true
      const loading = editor.open({ id: view.id, digest: view.digest, command: view.command })
      opening = false
      const loaded = await loading
      if (disposed || active !== view) return
      await bridge.userRaycastPreferencesPresented({ editorId: view.editorId, applied: loaded && element.open && element.isConnected })
      if (!loaded && active === view) close(false)
    } catch {
      opening = false
      if (active !== view) return
      await bridge.userRaycastPreferencesPresented({ editorId: view.editorId, applied: false }).catch(() => {})
      if (active === view) close()
    }
  }
  const unsubscribe = bridge.onUserRaycastPreferencesView(message => { void receive(message) })
  return { element, dispose: (): void => { if (disposed) return; disposed = true; unsubscribe(); close(); editor.dispose(); element.remove() } }
}
