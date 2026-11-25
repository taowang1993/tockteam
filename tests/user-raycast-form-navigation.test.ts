import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))

const field = (id: string, kind: string, value: string | boolean | null | readonly string[], extra: Record<string, unknown> = {}) => ({
  type: 'raycast-text-field',
  props: { id, title: id, fieldKind: kind, value, fieldEventId: `field-${id}`, focusRequest: 0, ...extra },
  children: [],
})

const root = () => ({
  type: 'root',
  props: { searchable: false },
  children: [
    { type: 'raycast-form', props: { formId: 'primary-form' }, children: [
      { type: 'raycast-form-description', props: { text: 'Primary form help' }, children: [] },
      field('name', 'text', 'Ada'),
      { type: 'raycast-form-separator', props: {}, children: [] },
      field('password', 'password', 'private'),
      field('notes', 'textarea', 'Line one\nLine two'),
      field('enabled', 'checkbox', false, { label: 'Enabled' }),
      field('unavailable-files', 'file', null, { fileNames: '[]', canChooseFiles: false, canChooseDirectories: false }),
      { type: 'raycast-action-panel', props: {}, children: [{ type: 'raycast-action', props: { title: 'Submit Primary', actionEventId: 'action-primary' }, children: [] }] },
    ] },
    { type: 'raycast-form', props: { formId: 'secondary-form' }, children: [
      field('secondary-name', 'text', 'Other form'),
    ] },
  ],
})

const choiceRoot = () => ({
  type: 'root',
  props: { searchable: false },
  children: [{ type: 'raycast-form', props: { formId: 'choice-form' }, children: [
    field('before-choice', 'text', 'Before'),
    { ...field('locale', 'dropdown', 'en', { title: 'Language' }), children: [
      { type: 'raycast-section', props: { title: 'Languages' }, children: [
        { type: 'raycast-form-dropdown-item', props: { value: 'en', title: 'English' }, children: [] },
        { type: 'raycast-form-dropdown-item', props: { value: 'fr', title: 'French' }, children: [] },
      ] },
    ] },
    { ...field('colors', 'tagpicker', ['red', 'blue'], { title: 'Colors' }), children: [
      { type: 'raycast-form-dropdown-item', props: { value: 'red', title: 'Red' }, children: [] },
      { type: 'raycast-form-dropdown-item', props: { value: 'blue', title: 'Blue' }, children: [] },
    ] },
    field('after-choice', 'checkbox', false, { title: 'After Choice' }),
    { type: 'raycast-action', props: { title: 'Submit Choices', actionEventId: 'action-choices' }, children: [] },
  ] }],
})

const tagPickerRoot = () => ({
  type: 'root',
  props: { searchable: false },
  children: [{ type: 'raycast-form', props: { formId: 'tags-only-form' }, children: [
    { ...field('colors', 'tagpicker', ['red', 'blue'], { title: 'Colors' }), children: [
      { type: 'raycast-form-dropdown-item', props: { value: 'red', title: 'Red' }, children: [] },
      { type: 'raycast-form-dropdown-item', props: { value: 'blue', title: 'Blue' }, children: [] },
    ] },
  ] }],
})

const accessibleFormRoot = () => ({
  type: 'root',
  props: { searchable: false },
  children: [{ type: 'raycast-form', props: { formId: 'accessible-form' }, children: [
    field('first', 'text', 'First'),
    { ...field('colors', 'tagpicker', ['red', 'blue'], { title: 'Colors' }), children: [
      { type: 'raycast-form-dropdown-item', props: { value: 'red', title: 'Red' }, children: [] },
      { type: 'raycast-form-dropdown-item', props: { value: 'blue', title: 'Blue' }, children: [] },
    ] },
    field('last', 'checkbox', false, { title: 'Last' }),
    { type: 'raycast-action', props: { title: 'First Action', actionEventId: 'action-first' }, children: [] },
    { type: 'raycast-action', props: { title: 'Second Action', actionEventId: 'action-second' }, children: [] },
  ] }],
})

async function fixture(initialRoot: unknown = root(), options: { sessionId?: string; onEvent?: (event: any) => void | Promise<void> } = {}) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>')
  const document = dom.window.document as Document
  const initialSessionId = options.sessionId ?? 'session-primary'
  let listener: ((message: UserRaycastMessage) => void) | undefined
  const events: any[] = []
  const emit = (tree: any, revision = 0, sessionId = initialSessionId) => listener?.({ type: revision === 0 ? 'ready' : 'patch', extensionId: 'form-navigation', sessionId, revision, root: tree })
  const bridge = {
    userRaycastState: async () => ({ digest: 'a'.repeat(64), enabled: true, installed: true, hasPrevious: false }),
    userRaycastOpen: async () => emit(initialRoot, 0, initialSessionId),
    userRaycastClose: async () => {},
    userRaycastEvent: async (event: any) => { events.push(event); await options.onEvent?.(event) },
    onUserRaycastView: (callback: (message: UserRaycastMessage) => void) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element)
  await flush()
  document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="open"]')!.click()
  await flush()
  return { dom, document, events, emit, view, message: (message: UserRaycastMessage) => listener?.(message),
    close: () => { view.dispose(); dom.window.close() } }
}

function keydown(element: HTMLElement, key: string, shiftKeyOrOptions: boolean | KeyboardEventInit = false): KeyboardEvent {
  const options = typeof shiftKeyOrOptions === 'boolean' ? { shiftKey: shiftKeyOrOptions } : shiftKeyOrOptions
  const event = new element.ownerDocument.defaultView!.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options })
  element.dispatchEvent(event)
  return event
}

test('form arrow and Tab navigation stays within the current form and follows its displayed controls', async () => {
  const f = await fixture()
  try {
    const name = f.document.querySelector<HTMLInputElement>('input[aria-label="name"]')
    const password = f.document.querySelector<HTMLInputElement>('input[aria-label="password"]')
    const notes = f.document.querySelector<HTMLTextAreaElement>('textarea[aria-label="notes"]')
    const enabled = f.document.querySelector<HTMLInputElement>('input[aria-label="Enabled"]')
    const unavailableFiles = f.document.querySelector<HTMLButtonElement>('button[aria-label="unavailable-files"]')
    const secondary = f.document.querySelector<HTMLInputElement>('input[aria-label="secondary-name"]')
    const presentation = f.document.querySelector<HTMLInputElement>('input[aria-label="Public Extension"]')
    assert.ok(name && password && notes && enabled && unavailableFiles && secondary && presentation)
    assert.equal(unavailableFiles.disabled, true, 'The file-selection control is not eligible for keyboard navigation')

    name.focus(); await flush()
    keydown(name, 'ArrowUp')
    assert.equal(f.document.activeElement, name, 'ArrowUp clamps at the first control in this form')
    keydown(name, 'ArrowDown')
    assert.equal(f.document.activeElement, password, 'ArrowDown advances to the next primary control, skipping the description and separator')
    keydown(password, 'ArrowUp')
    assert.equal(f.document.activeElement, name, 'ArrowUp returns to the prior primary control')

    enabled.focus(); await flush()
    keydown(enabled, 'ArrowDown')
    assert.equal(f.document.activeElement, enabled, 'ArrowDown clamps at the last enabled control, skipping the disabled file control')
    keydown(enabled, 'Tab')
    assert.equal(f.document.activeElement, name, 'Tab wraps from the final control to the first control in the same form')
    keydown(name, 'Tab', true)
    assert.equal(f.document.activeElement, enabled, 'Shift+Tab wraps from the first control to the final control in the same form')
    assert.notEqual(f.document.activeElement, secondary, 'Navigation does not cross into a second form')
    assert.notEqual(f.document.activeElement, presentation, 'Navigation does not move into the surrounding launcher presentation')
  } finally { f.close() }
})

test('Tab from a Form reaches the current notification actions and wraps again after dismissal', async () => {
  const f = await fixture()
  try {
    const first = f.document.querySelector<HTMLInputElement>('input[aria-label="name"]')
    const last = f.document.querySelector<HTMLInputElement>('input[aria-label="Enabled"]')
    assert.ok(first && last)
    const toast = {
      type: 'toast', extensionId: 'form-navigation', sessionId: 'session-primary', revision: 0, feedbackKind: 'toast',
      style: 'animated', title: 'Session Toast', message: '', toastId: 'toast-1',
    } as const
    f.message({ ...toast, toastRevision: 1, toastOperation: 'show',
      primaryAction: { title: 'Record Primary', eventId: 'toast-action-1' },
      secondaryAction: { title: 'Record Secondary', eventId: 'toast-action-2' } })
    const primary = f.document.querySelector<HTMLButtonElement>('[data-toast-id="toast-1"] [data-toast-action="primaryAction"]')
    const dismiss = f.document.querySelector<HTMLButtonElement>('[data-toast-id="toast-1"] [data-toast-dismiss]')
    assert.ok(primary && dismiss)

    last.focus()
    keydown(last, 'ArrowDown')
    assert.equal(f.document.activeElement, last, 'Arrow keys still navigate only the form fields')
    keydown(last, 'Tab')
    assert.equal(f.document.activeElement, primary, 'Tab reaches the visible notification action')

    first.focus()
    keydown(first, 'Tab', true)
    assert.equal(f.document.activeElement, dismiss, 'Shift+Tab reaches the other end of the notification controls')

    primary.click()
    await flush()
    assert.equal(primary.disabled, true, 'A notification action stays disabled while its callback is pending')
    last.focus()
    keydown(last, 'Tab')
    assert.equal(f.document.activeElement, dismiss, 'Tab skips disabled notification actions')
    f.message({ type: 'outcome', extensionId: toast.extensionId, sessionId: toast.sessionId,
      revision: 0, eventId: 'toast-action-1', succeeded: true, message: '' })
    f.message({ ...toast, toastRevision: 2, toastOperation: 'hide' })
    assert.equal(primary.isConnected, false)
    last.focus()
    keydown(last, 'Tab')
    assert.equal(f.document.activeElement, first, 'Form Tab wrapping resumes when the notification closes')
  } finally { f.close() }
})

test('closed form choices follow field arrows while open choices own their arrow keys', async () => {
  const f = await fixture(choiceRoot())
  try {
    const before = f.document.querySelector<HTMLInputElement>('input[aria-label="before-choice"]')
    const language = f.document.querySelector<HTMLInputElement>('form[aria-label="Extension Form"] input[role="combobox"][aria-label="Language"]')
    const colors = f.document.querySelector<HTMLInputElement>('form[aria-label="Extension Form"] input[role="combobox"][aria-label="Colors"]')
    const after = f.document.querySelector<HTMLInputElement>('input[aria-label="After Choice"]')
    assert.ok(before && language && colors && after)
    assert.equal(f.document.querySelectorAll<HTMLElement>('[data-slot="form-picker-tag"]').length, 2, 'The tag picker starts with both saved choices selected')

    language.focus(); await flush()
    keydown(language, 'ArrowDown')
    assert.equal(f.document.activeElement, colors, 'A closed dropdown ArrowDown advances to the next field')
    assert.equal(language.getAttribute('aria-expanded'), 'false', 'Field navigation does not open a closed choice list')
    keydown(colors, 'ArrowUp')
    assert.equal(f.document.activeElement, language, 'A closed tag picker ArrowUp moves to the previous field')
    assert.equal(colors.getAttribute('aria-expanded'), 'false')

    keydown(language, 'Enter')
    assert.equal(language.getAttribute('aria-expanded'), 'true', 'Enter opens the current choice list')
    assert.equal(f.document.activeElement, language)
    keydown(language, 'ArrowDown')
    const firstOption = language.getAttribute('aria-activedescendant')
    assert.ok(firstOption, 'An open list receives ArrowDown and identifies its active option')
    keydown(language, 'ArrowDown')
    const secondOption = language.getAttribute('aria-activedescendant')
    assert.ok(secondOption)
    assert.notEqual(secondOption, firstOption, 'An open list moves its active option independently of form focus')
    keydown(language, 'ArrowUp')
    assert.equal(language.getAttribute('aria-activedescendant'), firstOption, 'ArrowUp moves within the open list')
    assert.equal(f.document.activeElement, language, 'Open-list navigation keeps focus on its search control')

    keydown(language, 'Escape')
    assert.equal(language.getAttribute('aria-expanded'), 'false', 'Escape closes the open list')
    f.document.querySelector<HTMLButtonElement>('button[aria-label="Show Language Choices"]')!.click()
    assert.equal(language.getAttribute('aria-expanded'), 'true', 'Click also opens the choice list')
    assert.equal(f.document.activeElement, language)
    assert.notEqual(f.document.activeElement, before)
    assert.notEqual(f.document.activeElement, after)
  } finally { f.close() }
})

test('Shift+Tab closes an open TagPicker and clears its query while focus stays in the field row', async () => {
  const f = await fixture(tagPickerRoot())
  try {
    const colors = f.document.querySelector<HTMLInputElement>('form[aria-label="Extension Form"] input[role="combobox"][aria-label="Colors"]')
    assert.ok(colors)
    assert.equal(f.document.querySelectorAll<HTMLElement>('[data-slot="form-picker-tag"]').length, 2, 'The TagPicker begins with both saved selections')

    colors.click()
    colors.value = 'Blue'
    colors.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    await flush()
    assert.equal(colors.getAttribute('aria-expanded'), 'true')
    assert.equal(colors.value, 'Blue')

    keydown(colors, 'Tab', true)
    assert.equal(colors.getAttribute('aria-expanded'), 'false', 'Shift+Tab closes the popup before form focus wraps')
    assert.equal(colors.value, '', 'Closing the popup clears its transient query')
    const row = colors.closest<HTMLElement>('[data-slot="field"]')
    assert.ok(row)
    assert.ok(row.contains(f.document.activeElement), 'Focus remains within the current TagPicker row')
  } finally { f.close() }
})

test('Tab navigation retains TagPicker controls and multiple form actions in its focus cycle', async () => {
  const f = await fixture(accessibleFormRoot())
  try {
    const first = f.document.querySelector<HTMLInputElement>('input[aria-label="first"]')
    const colors = f.document.querySelector<HTMLInputElement>('form[aria-label="Extension Form"] input[role="combobox"][aria-label="Colors"]')
    const removeRed = f.document.querySelector<HTMLButtonElement>('button[aria-label="Remove Red"]')
    const removeBlue = f.document.querySelector<HTMLButtonElement>('button[aria-label="Remove Blue"]')
    const chevron = f.document.querySelector<HTMLButtonElement>('button[aria-label="Show Colors Choices"]')
    const last = f.document.querySelector<HTMLInputElement>('input[aria-label="Last"]')
    const firstAction = [...f.document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent?.includes('First Action'))
    const secondAction = [...f.document.querySelectorAll<HTMLButtonElement>('button')].find(button => button.textContent?.includes('Second Action'))
    assert.ok(first && colors && removeRed && removeBlue && chevron && last && firstAction && secondAction)

    colors.click()
    assert.equal(colors.getAttribute('aria-expanded'), 'true')
    keydown(colors, 'Tab', true)
    assert.equal(f.document.activeElement, removeBlue, 'Shift+Tab reaches the last selected tag’s remove control')
    keydown(removeBlue, 'Tab', true)
    assert.equal(f.document.activeElement, removeRed, 'Shift+Tab reaches the preceding selected tag’s remove control')
    keydown(removeRed, 'Tab')
    assert.equal(f.document.activeElement, removeBlue, 'Tab advances through the visible TagPicker controls')
    keydown(removeBlue, 'Tab')
    assert.equal(f.document.activeElement, colors, 'Tab reaches the TagPicker search control')
    keydown(colors, 'Tab')
    assert.equal(f.document.activeElement, chevron, 'Tab reaches the TagPicker choice button')
    keydown(chevron, 'Tab')
    assert.equal(f.document.activeElement, last, 'Tab proceeds to the next primary field')
    keydown(last, 'Tab')
    assert.equal(f.document.activeElement, firstAction, 'The first footer action remains keyboard reachable')
    keydown(firstAction, 'Tab')
    assert.equal(f.document.activeElement, secondAction, 'The second footer action remains keyboard reachable')
    keydown(secondAction, 'Tab')
    assert.equal(f.document.activeElement, first, 'Tab wraps after the final footer action')
    keydown(first, 'Tab', true)
    assert.equal(f.document.activeElement, secondAction, 'Shift+Tab wraps back to the final footer action')
    assert.equal(f.events.some(event => event.kind === 'action'), false, 'Focusing controls does not invoke form actions')
  } finally { f.close() }
})

test('form navigation preserves native textarea keys and ignores modified, composing, prevented and unfocused events', async () => {
  const f = await fixture()
  try {
    const name = f.document.querySelector<HTMLInputElement>('input[aria-label="name"]')
    const password = f.document.querySelector<HTMLInputElement>('input[aria-label="password"]')
    const notes = f.document.querySelector<HTMLTextAreaElement>('textarea[aria-label="notes"]')
    const enabled = f.document.querySelector<HTMLInputElement>('input[aria-label="Enabled"]')
    assert.ok(name && password && notes && enabled)

    notes.focus(); notes.value = 'Line one\nLine two'; notes.setSelectionRange(3, 3)
    for (const key of ['ArrowUp', 'ArrowDown']) {
      const event = keydown(notes, key)
      assert.equal(event.defaultPrevented, false, `${key} remains native in a textarea`)
      assert.equal(f.document.activeElement, notes)
      assert.equal(notes.value, 'Line one\nLine two')
      assert.equal(notes.selectionStart, 3)
    }
    keydown(notes, 'Tab')
    assert.equal(f.document.activeElement, enabled, 'Tab still moves from the textarea to the next primary field')

    name.focus(); await flush()
    for (const options of [
      { ctrlKey: true }, { metaKey: true }, { altKey: true },
      { shiftKey: true }, { shiftKey: true, key: 'ArrowUp' },
      { isComposing: true }, { keyCode: 229 },
    ]) {
      const event = keydown(name, options.key ?? 'ArrowDown', options)
      assert.equal(event.defaultPrevented, false, 'Native modified or composing input is not consumed')
      assert.equal(f.document.activeElement, name)
    }

    const alreadyPrevented = new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
    alreadyPrevented.preventDefault(); name.dispatchEvent(alreadyPrevented)
    assert.equal(alreadyPrevented.defaultPrevented, true)
    assert.equal(f.document.activeElement, name, 'Already-prevented input does not move focus')

    const unfocusedTargetEvent = keydown(password, 'ArrowDown')
    assert.equal(unfocusedTargetEvent.defaultPrevented, false, 'An event from a nonfocused control is not borrowed')
    assert.equal(f.document.activeElement, name)

    const repeated = keydown(name, 'ArrowDown', { repeat: true })
    assert.equal(f.document.activeElement, password, 'A repeated plain navigation key still follows the primary field order')
    assert.equal(repeated.defaultPrevented, true)
  } finally { f.close() }
})

test('form navigation follows patched display order and skips a removed field without crossing forms', async () => {
  const f = await fixture()
  try {
    const oldNotes = f.document.querySelector<HTMLTextAreaElement>('textarea[aria-label="notes"]')
    assert.ok(oldNotes)
    f.emit({
      type: 'root', props: { searchable: false }, children: [
        { type: 'raycast-form', props: { formId: 'primary-form' }, children: [
          field('enabled', 'checkbox', false, { label: 'Enabled' }),
          field('password', 'password', 'private'),
          field('name', 'text', 'Ada'),
        ] },
        { type: 'raycast-form', props: { formId: 'secondary-form' }, children: [field('secondary-name', 'text', 'Other form')] },
      ],
    }, 1)
    await flush()
    assert.equal(f.document.querySelector('textarea[aria-label="notes"]'), null, 'The removed field leaves the displayed form')
    const enabled = f.document.querySelector<HTMLInputElement>('input[aria-label="Enabled"]')
    const password = f.document.querySelector<HTMLInputElement>('input[aria-label="password"]')
    const name = f.document.querySelector<HTMLInputElement>('input[aria-label="name"]')
    const secondary = f.document.querySelector<HTMLInputElement>('input[aria-label="secondary-name"]')
    assert.ok(enabled && password && name && secondary)

    enabled.focus(); keydown(enabled, 'ArrowDown')
    assert.equal(f.document.activeElement, password, 'The current patched order controls next-field navigation')
    keydown(password, 'ArrowDown')
    assert.equal(f.document.activeElement, name)
    keydown(name, 'ArrowDown')
    assert.equal(f.document.activeElement, name, 'ArrowDown clamps at the last field in this form')
    assert.notEqual(f.document.activeElement, secondary, 'Arrow navigation does not enter a second form')
    keydown(name, 'Tab')
    assert.equal(f.document.activeElement, enabled, 'Tab wraps within the currently displayed form order')
  } finally { f.close() }
})

test('form navigation wraps when hidden, inert, aria-hidden and disabled rows leave one eligible field', async () => {
  const onlyFieldRoot = {
    type: 'root', props: { searchable: false }, children: [{ type: 'raycast-form', props: { formId: 'single-eligible-form' }, children: [
      field('hidden', 'text', 'Hidden'), field('inert', 'text', 'Inert'), field('aria-hidden', 'text', 'Hidden from accessibility'),
      field('disabled', 'file', null, { fileNames: '[]', canChooseFiles: false, canChooseDirectories: false }), field('only', 'text', 'Only eligible'),
    ] }],
  }
  const f = await fixture(onlyFieldRoot)
  try {
    const hidden = f.document.querySelector<HTMLInputElement>('input[aria-label="hidden"]')
    const inert = f.document.querySelector<HTMLInputElement>('input[aria-label="inert"]')
    const ariaHidden = f.document.querySelector<HTMLInputElement>('input[aria-label="aria-hidden"]')
    const disabled = f.document.querySelector<HTMLButtonElement>('button[aria-label="disabled"]')
    const only = f.document.querySelector<HTMLInputElement>('input[aria-label="only"]')
    assert.ok(hidden && inert && ariaHidden && disabled && only)
    assert.equal(disabled.disabled, true)
    hidden.closest<HTMLElement>('[data-slot="field"]')!.hidden = true
    inert.closest<HTMLElement>('[data-slot="field"]')!.setAttribute('inert', '')
    ariaHidden.closest<HTMLElement>('[data-slot="field"]')!.setAttribute('aria-hidden', 'true')
    assert.equal(disabled.disabled, true, 'The unavailable file-selection field is disabled by its public declaration')
    only.focus()

    keydown(only, 'ArrowDown')
    assert.equal(f.document.activeElement, only, 'Arrow navigation clamps with one eligible field')
    keydown(only, 'Tab')
    assert.equal(f.document.activeElement, only, 'Tab wraps to the only eligible field')
    keydown(only, 'Tab', true)
    assert.equal(f.document.activeElement, only, 'Shift+Tab also wraps to the only eligible field')
  } finally { f.close() }
})

test('retired session forms cannot borrow new-session navigation and disposal retires their keys', async () => {
  const f = await fixture()
  try {
    const oldForm = f.document.querySelector<HTMLFormElement>('form[aria-label="Extension Form"]')
    const oldName = f.document.querySelector<HTMLInputElement>('input[aria-label="name"]')
    const rendered = oldForm?.parentElement
    assert.ok(oldForm && oldName && rendered)

    f.emit(root(), 0, 'session-replacement')
    await flush()
    const currentForm = [...f.document.querySelectorAll<HTMLFormElement>('form[aria-label="Extension Form"]')].find(form => form !== oldForm)
    const currentName = currentForm?.querySelector<HTMLInputElement>('input[aria-label="name"]')
    assert.ok(currentForm && currentName)

    // Reinsert the retired DOM shell beside the current form to exercise its old listener.
    rendered.append(oldForm)
    oldName.focus()
    const staleKey = keydown(oldName, 'ArrowDown')
    assert.equal(staleKey.defaultPrevented, false, 'A retired session shell does not consume navigation keys')
    assert.equal(f.document.activeElement, oldName, 'A retired shell cannot move focus through the replacement session')

    currentName.focus()
    const unfocusedStaleKey = keydown(oldName, 'ArrowDown')
    assert.equal(unfocusedStaleKey.defaultPrevented, false, 'A stale control event is not borrowed by the current form')
    assert.equal(f.document.activeElement, currentName)

    f.view.dispose()
    oldName.focus()
    const disposedKey = keydown(oldName, 'Tab')
    assert.equal(disposedKey.defaultPrevented, false, 'Disposal removes navigation authority from old shells')
  } finally { f.close() }
})

test('keyboard submission waits for ordered field acknowledgements and uses the current revision', async () => {
  let releaseEdit!: () => void
  let editStarted!: () => void
  const heldEdit = new Promise<void>(resolve => { releaseEdit = resolve })
  const started = new Promise<void>(resolve => { editStarted = resolve })
  let holdFirstChange = true
  const queueRoot = {
    type: 'root', props: { searchable: false }, children: [{ type: 'raycast-form', props: { formId: 'queued-form' }, children: [
      field('name', 'text', 'Initial'), field('password', 'password', 'Secret'),
      { type: 'raycast-action', props: { title: 'Submit', actionEventId: 'queued-submit', submitForm: true }, children: [] },
    ] }],
  }
  const f = await fixture(queueRoot, { onEvent: async event => {
    if (event.kind === 'fieldChanged' && holdFirstChange) { holdFirstChange = false; editStarted(); await heldEdit }
  } })
  try {
    const name = f.document.querySelector<HTMLInputElement>('input[aria-label="name"]')
    const password = f.document.querySelector<HTMLInputElement>('input[aria-label="password"]')
    const form = f.document.querySelector<HTMLFormElement>('form[aria-label="Extension Form"]')
    assert.ok(name && password && form)
    name.focus(); await flush()
    const eventStart = f.events.length

    name.value = 'Accepted edit'
    name.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    await started
    keydown(name, 'Tab')
    assert.equal(f.document.activeElement, password, 'Tab moves focus while the accepted edit is still pending')
    f.emit({ ...queueRoot, children: [{ ...queueRoot.children[0], children: [
      field('name', 'text', 'Server revision'), field('password', 'password', 'Secret'),
      { type: 'raycast-action', props: { title: 'Submit', actionEventId: 'queued-submit', submitForm: true }, children: [] },
    ] }] }, 1)
    await flush()
    keydown(password, 'Enter', { ctrlKey: true })
    await flush()
    assert.equal(f.events.some(event => event.kind === 'action'), false, 'Submission waits while the edit acknowledgement is held')

    releaseEdit()
    for (let i = 0; i < 20 && !f.events.some(event => event.kind === 'action'); i++) await flush()
    const settledEvents = f.events.slice(eventStart)
    assert.deepEqual(settledEvents.map(event => event.kind), ['fieldChanged', 'fieldBlurred', 'fieldFocused', 'action'])
    assert.equal(settledEvents[0].value, 'Accepted edit', 'The pending event retains the exact user-edited value')
    assert.equal(settledEvents.at(-1).revision, 1, 'The action uses the current accepted tree revision')
  } finally {
    releaseEdit()
    f.close()
  }
})

test('keyCode 229 leaves closed and open form choices and their chevrons untouched', async () => {
  const f = await fixture(choiceRoot())
  try {
    const language = f.document.querySelector<HTMLInputElement>('form[aria-label="Extension Form"] input[role="combobox"][aria-label="Language"]')
    const colors = f.document.querySelector<HTMLInputElement>('form[aria-label="Extension Form"] input[role="combobox"][aria-label="Colors"]')
    const languageChevron = f.document.querySelector<HTMLButtonElement>('button[aria-label="Show Language Choices"]')
    assert.ok(language && colors && languageChevron)

    for (const search of [language, colors]) {
      search.focus(); await flush()
      const closedEnter = keydown(search, 'Enter', { keyCode: 229 })
      assert.equal(closedEnter.defaultPrevented, false, 'IME Enter is not consumed while a choice is closed')
      assert.equal(search.getAttribute('aria-expanded'), 'false')
    }
    languageChevron.focus(); await flush()
    const chevronArrow = keydown(languageChevron, 'ArrowDown', { keyCode: 229 })
    assert.equal(chevronArrow.defaultPrevented, false, 'A choice chevron leaves IME ArrowDown to native input')
    assert.equal(language.getAttribute('aria-expanded'), 'false')

    for (const search of [language, colors]) {
      search.focus(); await flush()
      keydown(search, 'Enter')
      assert.equal(search.getAttribute('aria-expanded'), 'true')
      const query: string = search === language ? 'English' : 'red'
      search.value = query
      search.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
      const activeBefore = search.getAttribute('aria-activedescendant')
      for (const key of ['ArrowDown', 'Enter', 'Tab']) {
        const event = keydown(search, key, { keyCode: 229, shiftKey: key === 'Tab' })
        assert.equal(event.defaultPrevented, false, `${key} remains unconsumed during IME composition`)
        assert.equal(search.getAttribute('aria-expanded'), 'true', 'IME keys leave the popup open')
        assert.equal(search.value, query, 'IME keys preserve the in-progress choice query')
        assert.equal(search.getAttribute('aria-activedescendant'), activeBefore, 'IME keys do not move or select the active option')
      }
    }
  } finally { f.close() }
})
