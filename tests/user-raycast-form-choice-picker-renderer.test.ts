import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import { launcherOriginalThemeTokens, type LauncherThemeProjection } from '../src/launcher-theme.ts'
import { TOCKTEAM_SKINS, tockTeamSkin } from '../plugins/skins/src/skins.ts'
import { userRaycastImageTint } from '../src/user-raycast-image-tint.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))
const icon = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg=='
const vector = (fill: string): string => `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"><rect width="20" height="20" fill="${fill}"/></svg>`).toString('base64')}`

type ChoiceNode = { type: string; props: Record<string, unknown>; children: ChoiceNode[] }
const field = (id: string, title: string, fieldKind: string, value: string | readonly string[], extra: Record<string, unknown> = {}): ChoiceNode => ({
  type: 'raycast-text-field', props: { id, title, fieldKind, value, fieldEventId: `field-${id}`, focusRequest: 0, ...extra }, children: [],
})
const option = (value: string, title: string, extra: Record<string, unknown> = {}): ChoiceNode => ({
  type: 'raycast-form-dropdown-item', props: { value, title, iconLight: icon, iconDark: icon, ...extra }, children: [],
})
const formTree = (locale = 'en', colors: readonly string[] = ['red'], languageOptions: ChoiceNode[] = [option('en', 'English'), option('fr', 'French')], colorOptions: ChoiceNode[] = [option('red', 'Red'), option('blue', 'Blue')], languageProps: Record<string, unknown> = {}, colorProps: Record<string, unknown> = {}): ChoiceNode => ({
  type: 'root', props: { searchable: false }, children: [{
    type: 'raycast-form', props: { formId: 'form-1' }, children: [
      { ...field('locale', 'Language', 'dropdown', locale, languageProps), children: [{ type: 'raycast-section', props: { title: 'Languages' }, children: languageOptions }] },
      { ...field('colors', 'Colors', 'tagpicker', colors, colorProps), children: colorOptions },
      { type: 'raycast-action', props: { title: 'Submit Form', actionEventId: 'action-0' }, children: [] },
    ],
  }],
})
const root = formTree()
const chipLabels = (document: Document): string[] => [...document.querySelectorAll<HTMLElement>('[data-slot="form-picker-tag"]')].map(tag => {
  const label = tag.cloneNode(true) as HTMLElement
  label.querySelector('button')?.remove()
  return label.textContent?.trim() ?? ''
})

async function setup(onEvent?: (event: any) => unknown) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>')
  const document = dom.window.document as Document
  let listener: ((message: UserRaycastMessage) => void) | undefined
  const events: any[] = []
  let closeRequests = 0
  const emit = (revision: number, tree: unknown, type: 'ready' | 'patch' = 'patch') => listener?.({ type, extensionId: 'form-choice-picker', sessionId: 'session-1', revision, root: tree })
  const outcome = (succeeded = true, message = '', eventId = 'action-0') => listener?.({ type: 'outcome', extensionId: 'form-choice-picker', sessionId: 'session-1', revision: 0, eventId, succeeded, message })
  const applyTheme = (projection: LauncherThemeProjection): void => {
    const tokens = projection.skinId === null ? launcherOriginalThemeTokens(projection.mode) : tockTeamSkin(projection.skinId)!.palettes[projection.mode].tokens
    document.documentElement.style.colorScheme = projection.mode
    if (projection.skinId === null) delete document.documentElement.dataset.tockteamSkin
    else document.documentElement.dataset.tockteamSkin = projection.skinId
    for (const [name, value] of Object.entries(tokens)) document.documentElement.style.setProperty(name, value)
  }
  applyTheme({ mode: 'dark', skinId: null, revision: 0 })
  const bridge = {
    userRaycastState: async () => ({ digest: 'a'.repeat(64), enabled: true, installed: true, hasPrevious: false }),
    userRaycastOpen: async () => emit(0, root, 'ready'), userRaycastClose: async () => { closeRequests++ },
    userRaycastEvent: async (event: any) => { events.push(event); await onEvent?.(event) },
    onUserRaycastView: (callback: (message: UserRaycastMessage) => void) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element); await flush()
  document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="open"]')!.click(); await flush()
  const picker = (title: string) => {
    const input = document.querySelector<HTMLInputElement>(`[data-slot="form-picker"] input[aria-label="${title}"]`)
    assert.ok(input, `${title} picker is rendered`)
    return input
  }
  const listbox = (title: string) => {
    const list = document.getElementById(picker(title).getAttribute('aria-controls') ?? '')
    assert.ok(list, `${title} listbox is rendered`)
    return list
  }
  return {
    dom, document, events, emit, outcome, view, applyTheme, closeRequests: () => closeRequests,
    picker,
    listbox,
    options: (title: string) => [...listbox(title).querySelectorAll<HTMLButtonElement>('[role="option"]')],
    query: (input: HTMLInputElement, value: string) => { input.value = value; input.dispatchEvent(new dom.window.Event('input', { bubbles: true })) },
    close: () => { view.dispose(); dom.window.close() },
  }
}

function pickerLayout(f: Awaited<ReturnType<typeof setup>>, title: string, top: number, viewportHeight: number) {
  const input = f.picker(title)
  const anchor = input.closest<HTMLElement>('[data-slot="form-picker"]')!
  const list = f.listbox(title)
  const panel = list.parentElement!
  const arrow = anchor.querySelector<SVGElement>('button[aria-haspopup="listbox"] svg')!
  Object.defineProperty(f.dom.window, 'innerHeight', { value: viewportHeight, configurable: true })
  anchor.getBoundingClientRect = () => new f.dom.window.DOMRect(20, top, 400, 20)
  // JSDOM needs layout dimensions. The rendered rows still come from the actual picker.
  panel.getBoundingClientRect = () => {
    const naturalHeight = 16 + 32 * list.querySelectorAll('[role="option"]').length
    const height = Math.min(naturalHeight, parseFloat(panel.style.maxHeight || 'Infinity'))
    return new f.dom.window.DOMRect(0, 0, 360, height)
  }
  return { input, panel, arrow }
}

test('an open Form dropdown follows the height of patched and filtered options', async () => {
  const f = await setup()
  try {
    const { input, panel, arrow } = pickerLayout(f, 'Language', 450, 600)
    input.click()
    assert.equal(panel.style.top, '474px', 'both options fit below the field')
    const languages = ['English', 'French', 'German', 'Italian', 'Japanese', 'Spanish'].map(title => option(title, title))
    f.emit(1, formTree('English', ['red'], languages, undefined, { searchable: true, filtering: true }))
    await flush()
    assert.equal(panel.style.top, '238px', 'all six options fit above the field')
    assert.equal(arrow.style.transform, 'rotate(180deg)')
    f.query(input, 'fren')
    assert.deepEqual(f.options('Language').map(choice => choice.textContent), ['French'])
    assert.equal(panel.style.top, '474px', 'the filtered option fits below again')
    assert.equal(arrow.style.transform, '')
    assert.equal(f.document.activeElement, input)
    f.options('Language')[0]!.click(); await flush()
    assert.equal(f.events.findLast(event => event.kind === 'fieldChanged')?.value, 'French')
  } finally { f.close() }
})

test('a Form tag picker points to the open list and resets its arrow on dismissal', async () => {
  const f = await setup()
  try {
    const { input, panel, arrow } = pickerLayout(f, 'Colors', 550, 600)
    input.click()
    assert.equal(arrow.style.transform, 'rotate(180deg)', 'the list opens upward')
    assert.equal(panel.style.top, '466px', 'the last row sits next to the field')
    input.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    assert.equal(input.getAttribute('aria-expanded'), 'false')
    assert.equal(arrow.style.transform, '')
  } finally { f.close() }
})

test('a Form dropdown that fits on neither side uses the larger space without covering its field', async () => {
  const f = await setup()
  try {
    const languages = Array.from({ length: 12 }, (_, i) => option(String(i), String(i)))
    f.emit(1, formTree('0', [], languages)); await flush()
    const { input, panel } = pickerLayout(f, 'Language', 75, 240)
    input.click()
    assert.equal(panel.style.top, '99px')
    assert.equal(panel.getBoundingClientRect().height, 133)
  } finally { f.close() }
})

test('resizing the window dismisses an open Form picker and retains its selection', async () => {
  const f = await setup()
  try {
    const { input, arrow } = pickerLayout(f, 'Language', 550, 600)
    input.click()
    const errors: string[] = []
    f.dom.window.addEventListener('error', (event: ErrorEvent) => { errors.push(event.message); event.preventDefault() })
    f.dom.window.dispatchEvent(new f.dom.window.Event('resize'))
    assert.deepEqual(errors, [])
    assert.equal(input.getAttribute('aria-expanded'), 'false')
    assert.equal(arrow.style.transform, '')
    assert.equal(input.value, 'English')
    assert.equal(f.document.activeElement, input)
  } finally { f.close() }
})

test('closed single-choice fields display the selected title and open with an empty query', async () => {
  const f = await setup()
  try {
    const language = f.picker('Language')
    assert.equal(language.value, 'English')
    assert.equal(f.events.some(event => event.kind === 'fieldSearchChanged'), false)

    language.click()
    assert.equal(language.value, '')
    assert.deepEqual(f.options('Language').map(choice => choice.textContent), ['English', 'French'])
    assert.equal(f.events.some(event => event.kind === 'fieldSearchChanged'), false)
  } finally { f.close() }
})

test('Form pickers keep their field titles as accessible names when opened or renamed', async () => {
  const f = await setup()
  try {
    const pickers = [...f.document.querySelectorAll<HTMLInputElement>('[data-slot="form-picker"] input[role="combobox"]')]
    const names = () => pickers.map(input => {
      const label = input.labels?.[0]
      assert.ok(label && label.control === input, 'each visible field label targets its combobox')
      return input.getAttribute('aria-label') ?? label.textContent
    })
    assert.deepEqual(names(), ['Language', 'Colors'])
    assert.equal(pickers[0]!.value, 'English')
    pickers[0]!.click()
    assert.equal(pickers[0]!.value, '')
    assert.deepEqual(names(), ['Language', 'Colors'])

    f.emit(1, formTree('en', ['red'], undefined, undefined,
      { title: 'Preferred Language', placeholder: 'Filter languages' }, { title: 'Color Palette' }))
    await flush()
    assert.deepEqual(names(), ['Preferred Language', 'Color Palette'])
    assert.equal(pickers[0]!.placeholder, 'Filter languages')
    assert.deepEqual(chipLabels(f.document), ['Red'])
  } finally { f.close() }
})

test('Left and Right step a closed Form dropdown without opening or searching', async () => {
  const f = await setup()
  try {
    const language = f.picker('Language')
    language.focus()
    const press = (key: string) => language.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    assert.equal(press('ArrowRight'), false)
    await flush()
    assert.equal(f.events.findLast(event => event.kind === 'fieldChanged')?.value, 'fr')
    assert.equal(language.getAttribute('aria-expanded'), 'false')
    assert.equal(f.document.activeElement, language)
    assert.equal(f.events.some(event => event.kind === 'fieldSearchChanged'), false)
    f.emit(1, formTree('fr')); await flush()
    assert.equal(press('ArrowLeft'), false); await flush()
    assert.equal(f.events.findLast(event => event.kind === 'fieldChanged')?.value, 'en')
    f.emit(2, formTree('en')); await flush()
    const changes = f.events.filter(event => event.kind === 'fieldChanged').length
    press('ArrowLeft'); await flush()
    assert.equal(f.events.filter(event => event.kind === 'fieldChanged').length, changes, 'the first choice clamps without notifying again')
  } finally { f.close() }
})

test('closed TagPicker horizontal keys traverse selected chips in their value order and return to the query', async () => {
  const f = await setup()
  try {
    f.emit(1, formTree('en', ['blue', 'red'])); await flush()
    const colors = f.picker('Colors'), buttons = [...f.document.querySelectorAll<HTMLButtonElement>('[data-slot="form-picker-tag"] button')]
    const press = (key: string) => f.document.activeElement!.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    assert.deepEqual(buttons.map(button => button.getAttribute('aria-label')), ['Remove Blue', 'Remove Red'])
    colors.focus(); assert.equal(press('ArrowLeft'), false); assert.equal(f.document.activeElement, buttons[1])
    press('ArrowLeft'); assert.equal(f.document.activeElement, buttons[0])
    press('ArrowLeft'); assert.equal(f.document.activeElement, buttons[0])
    press('ArrowRight'); assert.equal(f.document.activeElement, buttons[1])
    press('ArrowRight'); assert.equal(f.document.activeElement, colors)
    assert.equal(colors.getAttribute('aria-expanded'), 'false')
    assert.equal(f.events.some(event => event.kind === 'fieldChanged' || event.kind === 'fieldSearchChanged'), false, 'chip focus is not a value or search edit')
  } finally { f.close() }
})

test('horizontal choice keys preserve open query editing, modifiers, composition and retired controls', async () => {
  const f = await setup()
  try {
    const language = f.picker('Language'), colors = f.picker('Colors')
    const press = (input: HTMLInputElement, extra: KeyboardEventInit = {}) => input.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true, ...extra }))
    for (const extra of [{ shiftKey: true }, { metaKey: true }, { ctrlKey: true }, { altKey: true }, { isComposing: true }, { keyCode: 229 }]) assert.equal(press(language, extra), true)
    language.click(); f.query(language, 'eng')
    assert.equal(press(language), true, 'an open picker keeps native query caret movement')
    f.query(colors, 'r'); colors.focus()
    assert.equal(press(colors, { key: 'ArrowLeft' }), true, 'typed tag queries retain caret keys')
    await flush()
    assert.equal(f.events.some(event => event.kind === 'fieldChanged'), false)
    f.view.dispose()
    assert.equal(press(language), true)
    assert.equal(f.events.some(event => event.kind === 'fieldChanged'), false)
  } finally { f.close() }
})

test('Backspace on a focused selected tag removes that tag without leaving the Form', async () => {
  const f = await setup()
  try {
    f.emit(1, formTree('en', ['blue', 'red'])); await flush()
    const colors = f.picker('Colors')
    colors.focus(); colors.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }))
    const red = f.document.querySelector<HTMLButtonElement>('button[aria-label="Remove Red"]')!
    assert.equal(f.document.activeElement, red)
    red.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true })); await flush()
    assert.deepEqual(f.events.findLast(event => event.kind === 'fieldChanged')?.value, ['blue'])
    assert.equal(f.closeRequests(), 0)
    assert.equal(f.document.activeElement, colors)
  } finally { f.close() }
})

test('Backspace on a Form picker trigger stays in the field without changing its choice', async () => {
  const f = await setup()
  try {
    const trigger = f.document.querySelector<HTMLButtonElement>('button[aria-label="Show Language Choices"]')!
    trigger.focus(); trigger.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true })); await flush()
    assert.equal(f.closeRequests(), 0)
    assert.equal(f.events.some(event => event.kind === 'fieldChanged'), false)
  } finally { f.close() }
})

test('tag Backspace preserves modifier, composition, prevented, pending, and retired ownership', async () => {
  const f = await setup()
  try {
    const remove = f.document.querySelector<HTMLButtonElement>('button[aria-label="Remove Red"]')!
    remove.focus()
    const press = (extra: KeyboardEventInit = {}, prevented = false) => {
      const event = new f.dom.window.KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true, ...extra })
      if (prevented) event.preventDefault()
      remove.dispatchEvent(event)
    }
    for (const extra of [{ shiftKey: true }, { metaKey: true }, { ctrlKey: true }, { altKey: true }, { isComposing: true }, { keyCode: 229 }]) press(extra)
    press({}, true); await flush()
    assert.equal(f.events.some(event => event.kind === 'fieldChanged'), false)
    assert.equal(f.closeRequests(), 0)
    f.document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="action-0"]')!.click(); await flush()
    assert.equal(remove.disabled, true)
    press(); await flush()
    assert.equal(f.events.some(event => event.kind === 'fieldChanged'), false)
    f.outcome(); await flush()
    f.view.dispose(); press(); await flush()
    assert.equal(f.events.some(event => event.kind === 'fieldChanged'), false)
    assert.equal(f.closeRequests(), 0)
  } finally { f.close() }
})

test('single-choice selection and Escape restore the selected title across closed patches and reopen', async () => {
  const f = await setup()
  try {
    const languages = [option('en', 'English'), option('fr', 'French')]
    f.emit(1, formTree('en', [], languages, [], { searchable: true, filtering: true }))
    const language = f.picker('Language')
    assert.equal(language.value, 'English')

    f.emit(2, formTree('en', [], [option('en', 'English (UK)'), option('fr', 'French')], [], { searchable: true, filtering: true }))
    await flush()
    assert.equal(language.value, 'English (UK)', 'a closed patch refreshes the selected label without treating it as a query')
    language.click()
    assert.equal(language.value, '')
    assert.deepEqual(f.options('Language').map(choice => choice.textContent), ['English (UK)', 'French'])

    f.query(language, 'fren')
    assert.deepEqual(f.options('Language').map(choice => choice.textContent), ['French'])
    f.options('Language')[0]!.click(); await flush()
    assert.equal(f.events.findLast(event => event.kind === 'fieldChanged')?.value, 'fr')
    f.emit(3, formTree('fr', [], [option('en', 'English (UK)'), option('fr', 'French')], [], { searchable: true, filtering: true }))
    await flush()
    assert.equal(language.getAttribute('aria-expanded'), 'false')
    assert.equal(language.value, 'French')

    language.click()
    assert.equal(language.value, '')
    assert.deepEqual(f.options('Language').map(choice => choice.textContent), ['English (UK)', 'French'])
    f.query(language, 'english')
    language.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    assert.equal(language.value, '', 'the first Escape clears only the open query')
    assert.equal(language.getAttribute('aria-expanded'), 'true')
    language.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    assert.equal(language.getAttribute('aria-expanded'), 'false')
    assert.equal(language.value, 'French', 'closing restores the selected title instead of exposing the last query')
    await flush()
    assert.deepEqual(f.events.filter(event => event.kind === 'fieldSearchChanged').map(event => event.value), ['fren', '', 'english', ''], 'only typed queries and their resets reach the search callback')
  } finally { f.close() }
})

test('remote search receives only real queries and a close reset while retaining field information and errors', async () => {
  const f = await setup()
  try {
    const props = { searchable: true, filtering: false, info: 'Choose a language.', error: 'Language needs review.' }
    f.emit(1, formTree('en', [], [option('en', 'English'), option('fr', 'French')], [], props))
    const language = f.picker('Language')
    assert.equal(language.value, 'English')
    assert.deepEqual(f.events.filter(event => event.kind === 'fieldSearchChanged'), [], 'the selected title is presentation, not an initial remote query')
    assert.match(f.document.querySelector('[data-slot="field"]')?.textContent ?? '', /Choose a language\./)
    assert.equal(language.getAttribute('aria-invalid'), 'true')
    const describedBy = language.getAttribute('aria-describedby')?.split(/\s+/u) ?? []
    assert.ok(describedBy.some(id => f.document.getElementById(id)?.textContent?.includes('Language needs review.')))

    language.click()
    assert.equal(language.value, '')
    assert.deepEqual(f.options('Language').map(choice => choice.textContent), ['English', 'French'], 'filtering:false leaves choice filtering to the callback owner')
    f.query(language, 'fr'); await flush()
    assert.deepEqual(f.events.filter(event => event.kind === 'fieldSearchChanged').map(event => event.value), ['fr'])
    assert.deepEqual(f.options('Language').map(choice => choice.textContent), ['English', 'French'])

    const outside = f.document.createElement('button'); f.document.body.append(outside); outside.focus()
    await flush()
    assert.equal(language.getAttribute('aria-expanded'), 'false')
    assert.equal(language.value, 'English')
    assert.deepEqual(f.events.filter(event => event.kind === 'fieldSearchChanged').map(event => event.value), ['fr', ''], 'blur sends a real empty reset, never the selected label')
    assert.equal(language.getAttribute('aria-invalid'), 'true')
    assert.ok(describedBy.some(id => f.document.getElementById(id)?.textContent?.includes('Language needs review.')))
  } finally { f.close() }
})

test('open single-choice IME input and patches preserve the query caret and focus', async () => {
  const f = await setup()
  try {
    f.emit(1, formTree('en', [], [option('en', 'English'), option('fr', 'French')], [], { filtering: true }))
    const language = f.picker('Language')
    language.click()
    language.value = 'Fren'
    language.setSelectionRange(2, 2)
    language.dispatchEvent(new f.dom.window.InputEvent('input', { isComposing: true, bubbles: true }))
    assert.deepEqual(f.options('Language').map(choice => choice.textContent), ['English', 'French'], 'composition text is not committed into filtering early')
    assert.deepEqual(f.events.filter(event => event.kind === 'fieldSearchChanged'), [], 'local filtering does not emit a remote callback')

    language.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { data: 'Fren', bubbles: true }))
    assert.deepEqual(f.options('Language').map(choice => choice.textContent), ['French'])
    assert.equal(language.value, 'Fren')
    language.setSelectionRange(2, 2)
    f.emit(2, formTree('en', [], [option('en', 'English revised'), option('fr', 'French revised')], [], { filtering: true }))
    await flush()
    assert.equal(f.picker('Language'), language, 'the open search control stays mounted across a field patch')
    assert.equal(language.value, 'Fren')
    assert.equal(language.selectionStart, 2, 'the active query caret remains at its prior position')
    assert.equal(f.document.activeElement, language)
    assert.deepEqual(f.options('Language').map(choice => choice.textContent), ['French revised'])
  } finally { f.close() }
})

test('closed picker text edits and composition start from the query instead of the selected label', async () => {
  const f = await setup()
  try {
    const language = f.picker('Language')
    for (const [inputType, altGraph] of [['insertText', true], ['insertFromPaste', false], ['insertFromDrop', false], ['insertReplacementText', false], ['deleteContentBackward', false]] as const) {
      assert.equal(language.value, 'English')
      language.focus(); language.setSelectionRange(language.value.length, language.value.length)
      if (altGraph) {
        language.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'ƒ', ctrlKey: true, altKey: true, modifierAltGraph: true, bubbles: true, cancelable: true }))
      }
      language.dispatchEvent(new f.dom.window.InputEvent('beforeinput', { inputType, data: 'fr', bubbles: true, cancelable: true }))
      assert.equal(language.getAttribute('aria-expanded'), 'true')
      assert.equal(language.value, '', `${inputType} begins with an empty query before the browser edits it`)
      // JSDOM does not apply native text edits; emulate the edit after beforeinput.
      f.query(language, 'fr')
      assert.deepEqual(f.options('Language').map(choice => choice.textContent), ['French'])
      f.document.body.dispatchEvent(new f.dom.window.MouseEvent('pointerdown', { bubbles: true }))
      assert.equal(language.getAttribute('aria-expanded'), 'false')
    }

    const cancelled = new f.dom.window.InputEvent('beforeinput', { inputType: 'insertText', data: 'x', bubbles: true, cancelable: true })
    cancelled.preventDefault(); language.dispatchEvent(cancelled)
    assert.equal(language.getAttribute('aria-expanded'), 'false', 'a cancelled edit does not open or clear the selected value')
    assert.equal(language.value, 'English')

    language.dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
    assert.equal(language.value, '', 'composition starts with the query before its first insertion')
    language.value = 'Fren'; language.setSelectionRange(2, 2)
    language.dispatchEvent(new f.dom.window.InputEvent('input', { isComposing: true, bubbles: true }))
    f.emit(1, formTree('en', [], [option('en', 'English revised'), option('fr', 'French')], []))
    assert.equal(language.value, 'Fren', 'an update during composition preserves the native draft')
    assert.equal(language.selectionStart, 2)
    assert.deepEqual(f.options('Language').map(choice => choice.textContent), ['English revised', 'French'])
    language.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { data: 'Fren', bubbles: true }))
    assert.deepEqual(f.options('Language').map(choice => choice.textContent), ['French'])
    assert.equal(f.document.activeElement, language)
  } finally { f.close() }
})

test('closing during an empty composition draft still resets the last committed query', async () => {
  const f = await setup()
  try {
    f.emit(1, formTree('en', [], undefined, [], { searchable: true, filtering: true }))
    const language = f.picker('Language')
    language.click(); f.query(language, 'fr'); await flush()
    language.dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
    language.value = ''; language.dispatchEvent(new f.dom.window.InputEvent('input', { isComposing: true, bubbles: true }))
    f.document.body.dispatchEvent(new f.dom.window.MouseEvent('pointerdown', { bubbles: true })); await flush()
    assert.equal(language.value, 'English')
    assert.deepEqual(f.events.filter(event => event.kind === 'fieldSearchChanged').map(event => event.value), ['fr', ''], 'closing resets the committed query even when the unfinished composition is empty')
    language.click()
    assert.equal(language.value, '')
    assert.deepEqual(f.options('Language').map(choice => choice.textContent), ['English', 'French'])
  } finally { f.close() }
})

test('late composition events cannot reopen a dismissed picker or submit its display label as a query', async () => {
  const f = await setup()
  try {
    f.emit(1, formTree('en', [], undefined, [], { searchable: true, filtering: true }))
    const language = f.picker('Language')
    for (const finalInputFirst of [false, true]) {
      language.click(); f.query(language, 'fr'); await flush()
      language.dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
      language.value = 'Fren'; language.dispatchEvent(new f.dom.window.InputEvent('input', { isComposing: true, bubbles: true }))
      f.document.body.dispatchEvent(new f.dom.window.MouseEvent('pointerdown', { bubbles: true })); await flush()
      const before = f.events.filter(event => event.kind === 'fieldSearchChanged').map(event => event.value)
      assert.equal(language.value, 'English')
      const finish = () => language.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { data: 'Fren', bubbles: true }))
      const input = () => {
        const beforeInput = new f.dom.window.InputEvent('beforeinput', { inputType: 'insertCompositionText', data: 'Fren', bubbles: true, cancelable: true })
        language.dispatchEvent(beforeInput)
        assert.equal(beforeInput.defaultPrevented, true, 'a dismissed composition cannot apply another native edit')
        // Also deliver an input as if a non-cancellable native edit had applied.
        language.value = 'Fren'; language.dispatchEvent(new f.dom.window.InputEvent('input', { inputType: 'insertCompositionText', data: 'Fren', bubbles: true }))
      }
      if (finalInputFirst) { input(); finish() } else { finish(); input() }
      await flush()
      assert.equal(language.getAttribute('aria-expanded'), 'false', 'finishing dismissed composition cannot reopen the popup')
      assert.equal(language.value, 'English')
      assert.deepEqual(f.events.filter(event => event.kind === 'fieldSearchChanged').map(event => event.value), before, 'late composition events cannot dispatch a query after its clear')
      language.click(); assert.equal(language.value, '')
      assert.deepEqual(f.options('Language').map(choice => choice.textContent), ['English', 'French'])
      f.document.body.dispatchEvent(new f.dom.window.MouseEvent('pointerdown', { bubbles: true }))
    }
  } finally { f.close() }
})

test('dismissing after compositionend also retires its trailing input', async () => {
  const f = await setup()
  try {
    f.emit(1, formTree('en', [], undefined, [], { searchable: true, filtering: false }))
    const language = f.picker('Language')
    language.click()
    language.dispatchEvent(new f.dom.window.CompositionEvent('compositionstart', { bubbles: true }))
    language.value = 'Fren'; language.dispatchEvent(new f.dom.window.InputEvent('input', { isComposing: true, bubbles: true }))
    language.dispatchEvent(new f.dom.window.CompositionEvent('compositionend', { data: 'Fren', bubbles: true })); await flush()
    assert.equal(language.getAttribute('aria-expanded'), 'true')
    f.document.body.dispatchEvent(new f.dom.window.MouseEvent('pointerdown', { bubbles: true })); await flush()
    const before = f.events.filter(event => event.kind === 'fieldSearchChanged').map(event => event.value)
    language.dispatchEvent(new f.dom.window.InputEvent('beforeinput', { inputType: 'insertCompositionText', data: 'Fren', bubbles: true, cancelable: true }))
    language.value = 'Fren'; language.dispatchEvent(new f.dom.window.InputEvent('input', { inputType: 'insertCompositionText', data: 'Fren', bubbles: true }))
    await flush()
    assert.equal(language.getAttribute('aria-expanded'), 'false')
    assert.equal(language.value, 'English')
    assert.deepEqual(f.events.filter(event => event.kind === 'fieldSearchChanged').map(event => event.value), before)
    language.click(); f.query(language, 'en'); await flush()
    assert.equal(f.events.filter(event => event.kind === 'fieldSearchChanged').at(-1)?.value, 'en', 'explicit reopening admits new edits after composition retirement')
  } finally { f.close() }
})

test('form dropdown and tag picker expose searchable, accessible choice controls', async () => {
  const f = await setup()
  try {
    const language = f.document.querySelector<HTMLInputElement>('form[aria-label="Extension Form"] input[role="combobox"][aria-label="Language"]')
    const colors = f.document.querySelector<HTMLInputElement>('form[aria-label="Extension Form"] input[role="combobox"][aria-label="Colors"]')
    assert.ok(language, 'the dropdown has a visible, labeled search field')
    assert.ok(colors, 'the tag picker has a visible, labeled search field')

    for (const input of [language, colors]) {
      assert.equal(input.getAttribute('aria-expanded'), 'false')
      const listboxId = input.getAttribute('aria-controls')
      assert.ok(listboxId, 'the search field identifies its listbox')
      assert.ok(f.document.getElementById(listboxId), 'the controlled listbox is present in the form')
    }

    const selectedRed = f.document.querySelector('[data-slot="form-picker-tag"]')
    assert.ok(selectedRed, 'the selected tag is shown as a chip')
    assert.equal(selectedRed!.querySelector('button')?.getAttribute('aria-label'), 'Remove Red')

    language.click()
    assert.equal(language.getAttribute('aria-expanded'), 'true')
    assert.equal(f.document.activeElement, language)
    assert.deepEqual(f.options('Language').map(choice => choice.textContent), ['English', 'French'])
    const choiceIcon = f.options('Language')[0]!.querySelector<HTMLElement>('[data-slot="dropdown-icon"]')
    assert.ok(choiceIcon)
    assert.equal(choiceIcon!.style.width, '16px')
    assert.equal(choiceIcon!.style.height, '16px')
    assert.equal(choiceIcon!.getAttribute('aria-hidden'), 'true')
    assert.equal(choiceIcon!.querySelector('img')?.alt, '')
  } finally { f.close() }
})

test('single selections close while ordered tag selections stay open and remain removable', async () => {
  const f = await setup()
  try {
    const colors = f.picker('Colors')
    colors.click()
    f.options('Colors')[1]!.click()
    await flush()
    assert.deepEqual(f.events.filter(event => event.kind === 'fieldChanged').map(event => event.value), [['red', 'blue']])
    f.emit(1, formTree('en', ['red', 'blue']))
    await flush()
    assert.deepEqual(chipLabels(f.document), ['Red', 'Blue'])
    assert.equal(colors.getAttribute('aria-expanded'), 'true', 'multi-select stays open after a choice')
    assert.equal(colors.value, '', 'selection clears the query')

    f.document.querySelector<HTMLButtonElement>('button[aria-label="Remove Red"]')!.click()
    await flush()
    assert.deepEqual(f.events.filter(event => event.kind === 'fieldChanged').map(event => event.value), [['red', 'blue'], ['blue']])
    f.emit(2, formTree('en', ['blue']))
    await flush()
    assert.deepEqual(chipLabels(f.document), ['Blue'])

    colors.focus()
    colors.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }))
    await flush()
    assert.deepEqual(f.events.filter(event => event.kind === 'fieldChanged').map(event => event.value), [['red', 'blue'], ['blue'], []])
    f.emit(3, formTree('en', []))
    await flush()
    assert.equal(f.document.querySelector('[data-slot="form-picker-tag"]'), null)

    const language = f.picker('Language')
    language.click()
    f.options('Language')[1]!.click()
    await flush()
    assert.equal(f.events.findLast(event => event.kind === 'fieldChanged')?.value, 'fr')
    f.emit(4, formTree('fr', []))
    await flush()
    assert.equal(language.getAttribute('aria-expanded'), 'false', 'single select closes after a choice')

    const selected = Array.from({ length: 64 }, (_, index) => `tag-${index}`)
    const tags = Array.from({ length: 65 }, (_, index) => option(`tag-${index}`, `Tag ${index}`))
    const capped = formTree('en', selected, [option('en', 'English')], tags)
    f.emit(5, capped); await flush()
    const tagSearch = f.picker('Colors')
    tagSearch.click()
    assert.equal(f.options('Colors').length, 64)
    const nextTags = [...f.listbox('Colors').querySelectorAll<HTMLButtonElement>('button')].find(button => button.getAttribute('aria-label') === 'Next Options')
    assert.ok(nextTags)
    nextTags!.click(); await flush()
    assert.equal(f.options('Colors').length, 1)
    assert.equal(f.options('Colors')[0]!.disabled, true, 'the 65th selected tag is disabled at the supported count limit')
    const beforeOverCap = f.events.filter(event => event.kind === 'fieldChanged').length
    f.options('Colors')[0]!.click(); await flush()
    assert.equal(f.events.filter(event => event.kind === 'fieldChanged').length, beforeOverCap)

    f.document.querySelector<HTMLButtonElement>('button[aria-label="Remove Tag 0"]')!.click(); await flush()
    assert.deepEqual(f.events.filter(event => event.kind === 'fieldChanged').at(-1)?.value, selected.slice(1))
    const afterRemoval = formTree('en', selected.slice(1), [option('en', 'English')], tags)
    f.emit(6, afterRemoval); await flush()
    assert.equal(f.options('Colors')[0]!.disabled, false, 'the next choice becomes available after an acknowledging value patch')
    f.options('Colors')[0]!.click(); await flush()
    assert.deepEqual(f.events.filter(event => event.kind === 'fieldChanged').at(-1)?.value, [...selected.slice(1), 'tag-64'])
    f.emit(7, formTree('en', [...selected.slice(1), 'tag-64'], [option('en', 'English')], tags)); await flush()

    const largeValues = Array.from({ length: 5 }, (_, index) => `${index}${'x'.repeat(3_999)}`)
    const largeOptions = largeValues.map((value, index) => option(value, `Large ${index}`))
    f.emit(8, formTree('en', [], [option('en', 'English')], largeOptions)); await flush()
    const largeSearch = f.picker('Colors')
    largeSearch.click()
    for (let index = 0; index < 4; index++) {
      f.options('Colors')[index]!.click(); await flush()
      const values = largeValues.slice(0, index + 1)
      f.emit(9 + index, formTree('en', values, [option('en', 'English')], largeOptions)); await flush()
    }
    const beforeOversized = f.events.filter(event => event.kind === 'fieldChanged').length
    assert.equal(f.options('Colors')[4]!.disabled, true, 'the prospective array over 16 KiB is disabled')
    f.options('Colors')[4]!.click(); await flush()
    assert.equal(f.events.filter(event => event.kind === 'fieldChanged').length, beforeOversized, 'oversized prospective values never reach the bridge')
  } finally { f.close() }
})

test('keyboard choice navigation, Escape, focus exit, and IME input follow picker ownership', async () => {
  const f = await setup()
  try {
    const language = f.picker('Language')
    language.click()
    for (const key of ['ArrowDown', 'End']) language.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
    const activeId = language.getAttribute('aria-activedescendant')
    assert.ok(activeId)
    assert.equal(f.document.getElementById(activeId!)?.textContent, 'French')
    language.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
    await flush()
    assert.equal(f.events.find(event => event.kind === 'fieldChanged')?.value, 'fr')
    assert.equal(language.getAttribute('aria-expanded'), 'false')

    const colors = f.picker('Colors')
    colors.click()
    f.query(colors, 'Blue')
    assert.deepEqual(f.options('Colors').map(choice => choice.textContent), ['Blue'])
    colors.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    assert.equal(colors.value, '')
    assert.equal(colors.getAttribute('aria-expanded'), 'true', 'the first Escape clears text while leaving the popup open')
    colors.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    assert.equal(colors.getAttribute('aria-expanded'), 'false', 'the next Escape closes the popup')

    colors.click()
    colors.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }))
    assert.equal(colors.getAttribute('aria-expanded'), 'false')
    colors.click()
    f.document.body.dispatchEvent(new f.dom.window.MouseEvent('pointerdown', { bubbles: true }))
    assert.equal(colors.getAttribute('aria-expanded'), 'false', 'outside interaction closes the popup')

    const languagePicker = f.picker('Language')
    languagePicker.click(); colors.focus()
    assert.equal(languagePicker.getAttribute('aria-expanded'), 'false', 'moving focus to another field closes the previous popup')
    colors.click()
    const outside = f.document.createElement('button')
    f.document.body.append(outside); outside.focus()
    assert.equal(colors.getAttribute('aria-expanded'), 'false', 'moving focus outside the form closes the popup')

    colors.click()
    const before = f.options('Colors').map(choice => choice.textContent)
    colors.value = 'に'; colors.dispatchEvent(new f.dom.window.InputEvent('input', { isComposing: true, bubbles: true }))
    colors.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', isComposing: true, bubbles: true, cancelable: true }))
    await flush()
    assert.deepEqual(f.options('Colors').map(choice => choice.textContent), before, 'composition text does not locally filter')
    assert.equal(f.events.filter(event => event.kind === 'fieldChanged').length, 1, 'composition Enter does not select an option')

    colors.value = ''; colors.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    const removeRed = f.document.querySelector<HTMLButtonElement>('button[aria-label="Remove Red"]')!
    removeRed.focus()
    const removeEnter = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    removeRed.dispatchEvent(removeEnter)
    assert.equal(removeEnter.defaultPrevented, false, 'Enter on a chip remove button keeps its native button ownership')
    assert.equal(f.events.filter(event => event.kind === 'fieldChanged').length, 1)
    removeRed.click(); await flush()
    assert.deepEqual(f.events.filter(event => event.kind === 'fieldChanged').at(-1)?.value, [])

    const showChoices = f.document.querySelector<HTMLButtonElement>('[data-slot="form-picker"] button[aria-haspopup="listbox"]')!
    const triggerEnter = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    showChoices.focus(); showChoices.dispatchEvent(triggerEnter)
    assert.equal(triggerEnter.defaultPrevented, false, 'Enter on the choice chevron keeps its native button ownership')
  } finally { f.close() }
})

test('local fuzzy search keeps source section order and custom search callbacks leave filtering to the owner', async () => {
  const english = option('en', 'English', { keywords: JSON.stringify(['British']) })
  const tree = formTree('en', ['red'], [english, option('fr', 'French'), option('fresh', 'Freshman')], undefined, { searchable: true, filtering: true })
  tree.children[0]!.children[0]!.children = [
    { type: 'raycast-section', props: { title: 'Primary Languages' }, children: [option('fresh', 'Freshman')] },
    { type: 'raycast-section', props: { title: 'Other Languages' }, children: [english, option('fr', 'French')] },
  ]
  const f = await setup()
  try {
    f.emit(1, tree)
    const language = f.picker('Language')
    language.click()
    f.query(language, 'fren')
    assert.deepEqual(f.options('Language').map(choice => choice.textContent), ['French', 'Freshman'], 'default local search ranks the stronger fuzzy match first')
    assert.equal(f.events.some(event => event.kind === 'fieldSearchChanged'), false, 'local filtering does not call the remote search callback')
    f.query(language, 'fre')
    assert.deepEqual(f.options('Language').map(choice => choice.textContent), ['French', 'Freshman'], 'default fuzzy ranking puts the stronger match first')

    const preserveSections = formTree('en', ['red'], [], undefined, { searchable: true, filtering: true, keepSectionOrder: true })
    preserveSections.children[0]!.children[0]!.children = [
      { type: 'raycast-section', props: { title: 'Primary Languages' }, children: [option('fresh', 'Freshman')] },
      { type: 'raycast-section', props: { title: 'Other Languages' }, children: [option('fr', 'French')] },
    ]
    f.emit(2, preserveSections); await flush()
    f.query(language, 'fre')
    assert.deepEqual(f.options('Language').map(choice => choice.textContent), ['Freshman', 'French'], 'keepSectionOrder retains section declaration despite match rank')
    assert.match(f.listbox('Language').textContent ?? '', /Primary Languages[\s\S]*Other Languages/u)
  } finally { f.close() }

  const remote = await setup()
  try {
    remote.emit(1, formTree('en', ['red'], [option('en', 'English'), option('fr', 'French')], undefined, { searchable: true, filtering: false }))
    const search = remote.picker('Language')
    search.click(); remote.query(search, 'fr'); await flush()
    assert.deepEqual(remote.options('Language').map(choice => choice.textContent), ['English', 'French'], 'custom callback mode does not locally hide choices')
    assert.deepEqual(remote.events.filter(event => event.kind === 'fieldSearchChanged').map(event => event.value), ['fr'])
    assert.equal(remote.events.some(event => event.kind === 'fieldChanged'), false)
  } finally { remote.close() }
})

test('large and disabled choice sets page in place and report loading and empty states', async () => {
  const choices = Array.from({ length: 70 }, (_, index) => option(`choice-${index}`, `Choice ${index}`))
  const f = await setup()
  try {
    f.emit(1, formTree('choice-0', [], choices, []))
    const language = f.picker('Language')
    language.click()
    assert.equal(f.options('Language').length, 64)

    f.query(language, 'Choice')
    const next = [...f.listbox('Language').querySelectorAll<HTMLButtonElement>('button')].find(button => button.getAttribute('aria-label') === 'Next Options')
    assert.ok(next)
    next!.click(); await flush()
    assert.equal(f.options('Language').length, 6)
    assert.equal(f.options('Language')[0]!.textContent, 'Choice 64')

    f.emit(2, formTree('choice-0', [], choices, [], { searchable: true, isLoading: true }))
    assert.equal(language.getAttribute('aria-busy'), 'true')
    assert.match(f.listbox('Language').parentElement?.textContent ?? '', /Loading Options/)
    f.emit(3, formTree('choice-0', [], [], [], { searchable: true }))
    assert.equal(f.options('Language').length, 0)
    assert.match(f.listbox('Language').parentElement?.querySelector('[role="status"]')?.textContent ?? '', /No Matching Options|No Options/)
    assert.equal(f.events.some(event => event.kind === 'fieldChanged'), false)
  } finally { f.close() }
})

test('a pending form action disables choice, search, and chip controls until its outcome', async () => {
  let finishAction!: () => void
  const blocked = new Promise<void>(resolve => { finishAction = resolve })
  const f = await setup(async event => { if (event.kind === 'action') await blocked })
  try {
    f.emit(1, formTree('en', ['red'], undefined, undefined, { searchable: true, filtering: true }))
    const language = f.picker('Language')
    language.click(); f.query(language, 'fr'); await flush()
    const submit = f.document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="action-0"]')!
    submit.click(); await flush()
    assert.equal(f.events.filter(event => event.kind === 'action').length, 1)
    assert.equal(language.disabled, true)
    assert.ok(f.options('Language').every(choice => choice.disabled), 'visible choices cannot change during a pending action')
    assert.equal(f.document.querySelector<HTMLButtonElement>('button[aria-label="Remove Red"]')?.disabled, true)
    const outside = f.document.createElement('button')
    f.document.body.append(outside); outside.focus()
    assert.equal(language.value, 'English', 'blur closes the disabled picker and restores the selected title while its empty-search callback waits for the action')
    const changes = f.events.filter(event => event.kind === 'fieldChanged').length
    assert.equal(language.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })), true)
    assert.equal(f.picker('Colors').dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true })), true)
    assert.equal(f.events.filter(event => event.kind === 'fieldChanged').length, changes)
    assert.equal(f.document.activeElement, outside, 'disabled horizontal controls cannot take focus')

    f.outcome(true)
    finishAction()
    for (let turn = 0; turn < 6; turn++) await flush()
    assert.equal(language.disabled, false)
    assert.ok(f.options('Language').every(choice => !choice.disabled))
    assert.equal(f.document.querySelector<HTMLButtonElement>('button[aria-label="Remove Red"]')?.disabled, false)
    language.click()
    assert.deepEqual(f.options('Language').map(choice => choice.textContent), ['English', 'French'])
    assert.deepEqual(f.events.filter(event => event.kind === 'fieldSearchChanged').map(event => event.value), ['fr', ''], 'closing during an action defers the owned clear until the action ends')
  } finally { finishAction(); f.close() }
})

test('unknown selected values retain their last visible label through option removal', async () => {
  const f = await setup()
  try {
    f.emit(1, formTree('legacy', [], [option('legacy', 'Legacy Choice'), option('current', 'Current Choice')], []))
    const language = f.picker('Language')
    assert.equal(language.value, 'Legacy Choice', 'the retained choice is exposed as the control value')
    f.emit(2, formTree('legacy', [], [option('current', 'Current Choice')], []))
    assert.equal(language.value, 'Legacy Choice', 'removing an option preserves its last selected label')
    assert.equal(language.getAttribute('aria-invalid'), 'false')
  } finally { f.close() }
})

test('patches preserve typed queries and validation labels while submit waits for the current search', async () => {
  let acknowledge!: () => void
  const blocked = new Promise<void>(resolve => { acknowledge = resolve })
  const f = await setup(async event => { if (event.kind === 'fieldSearchChanged') await blocked })
  try {
    const searchable = { searchable: true, filtering: false }
    f.emit(1, formTree('en', ['red'], [option('en', 'English'), option('fr', 'French')], [option('red', 'Red'), option('blue', 'Blue')], { ...searchable, error: 'Language needs review.' }))
    const search = f.picker('Language')
    search.focus(); f.query(search, 'fr'); await flush()
    assert.deepEqual(f.events.filter(event => event.kind === 'fieldSearchChanged').map(event => event.value), ['fr'])
    f.emit(2, formTree('en', ['red'], [option('en', 'English'), option('fr', 'Français')], [option('red', 'Red'), option('blue', 'Blue')], { ...searchable, error: 'Language needs review.', focusRequest: 1 }))
    assert.equal(f.picker('Language'), search, 'field patches preserve the active search control')
    assert.equal(search.value, 'fr')
    assert.equal(f.document.activeElement, search)
    assert.equal(search.getAttribute('aria-invalid'), 'true')
    const describedBy = search.getAttribute('aria-describedby')?.split(/\s+/u) ?? []
    assert.ok(describedBy.some(id => f.document.getElementById(id)?.textContent?.includes('Language needs review.')))
    assert.equal(f.document.querySelector('[role="alert"][aria-live="polite"]'), null, 'field validation text stays attached to its field')

    f.document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="action-0"]')!.click(); await flush()
    assert.equal(f.events.some(event => event.kind === 'action'), false, 'submission waits for the pending query callback')
    f.emit(3, formTree('en', ['red'], [option('en', 'English'), option('fr', 'Français')], [option('red', 'Red'), option('blue', 'Blue')], searchable))
    acknowledge()
    for (let turn = 0; turn < 6; turn++) await flush()
    assert.equal(f.events.filter(event => event.kind === 'action').length, 1)
    assert.equal(f.events.find(event => event.kind === 'action')?.revision, 3)
  } finally { acknowledge(); f.close() }
})

test('retained tag removal buttons keep keyboard focus and current values through unrelated patches', async () => {
  const f = await setup()
  try {
    const colors = f.picker('Colors')
    colors.click()
    const remove = f.document.querySelector<HTMLButtonElement>('button[aria-label="Remove Red"]')!
    remove.focus()
    f.emit(1, formTree('fr', ['red'], undefined, [option('red', 'Ruby'), option('blue', 'Blue')]))
    const renamed = f.document.querySelector<HTMLButtonElement>('button[aria-label="Remove Ruby"]')!
    assert.equal(renamed, remove, 'a retained value owns the same removal control through a patch')
    assert.equal(f.document.activeElement, remove, 'an unrelated patch must not detach the focused removal button')
    assert.equal(colors.getAttribute('aria-expanded'), 'true')
    remove.click(); await flush()
    assert.deepEqual(f.events.findLast(event => event.kind === 'fieldChanged')?.value, [], 'the retained button acts on the current option')
    assert.equal(f.document.activeElement, colors)
  } finally { f.close() }
})

test('closing a saturated picker clears its filter and queues the owned empty search until edits drain', async () => {
  let finish!: () => void
  const blocked = new Promise<void>(resolve => { finish = resolve })
  const f = await setup(async event => { if (event.kind === 'fieldSearchChanged') await blocked })
  try {
    f.emit(1, formTree('en', ['red'], undefined, undefined, { searchable: true, filtering: true }))
    const language = f.picker('Language')
    language.click(); await flush()
    for (let index = 0; index < 32; index++) f.query(language, index === 31 ? 'fr' : `query-${index}`)
    assert.equal(language.disabled, true)
    assert.deepEqual(f.options('Language').map(choice => choice.textContent), ['French'])
    const outside = f.document.createElement('button')
    f.document.body.append(outside); outside.focus()
    assert.equal(language.getAttribute('aria-expanded'), 'false')
    assert.equal(language.value, 'English', 'a closed saturated picker exposes its selection while its empty search waits for capacity')
    finish()
    for (let turn = 0; turn < 4; turn++) await flush()
    assert.equal(language.disabled, false)
    language.click()
    assert.deepEqual(f.options('Language').map(choice => choice.textContent), ['English', 'French'], 'an empty reopened query cannot retain the old filtered options')
    assert.equal(f.events.filter(event => event.kind === 'fieldSearchChanged').at(-1)?.value, '', 'the owned clear waits for capacity and reaches the search owner')
    f.query(language, 'fr'); await flush()
    assert.equal(f.events.filter(event => event.kind === 'fieldSearchChanged' && event.value === 'fr').length, 2, 'retyping the previous query reaches the callback again')
  } finally { finish(); f.close() }
})

test('form icons follow every palette and stale fallback decodes cannot repaint queries, pages, patches, reopen, or disposal', async () => {
  const fallback = vector('#00ff00')
  const imageChoice = (value: string, title: string): ChoiceNode => option(value, title, {
    iconLight: vector('raycast-primary-text'), iconDark: vector('raycast-primary-text'),
    iconRenderingLight: 'template', iconRenderingDark: 'template',
    iconTintLight: 'raycast-blue', iconTintDark: 'raycast-red', iconTintAdjustContrast: true,
    iconFallbackLight: fallback, iconFallbackDark: fallback, iconTooltip: `${title} artwork`,
  })
  const many = [imageChoice('choice-0', 'Choice 0'), ...Array.from({ length: 69 }, (_, index) => option(`choice-${index + 1}`, `Choice ${index + 1}`))]
  const tree = formTree('choice-0', [], many, [])
  const f = await setup()
  try {
    f.emit(1, tree)
    const search = f.picker('Language')
    search.click(); f.query(search, 'Choice'); await flush()
    const choiceImage = f.options('Language')[0]!.querySelector<HTMLElement>('[data-slot="dropdown-icon"]')!
    const iconFrame = choiceImage.querySelector('img')!
    assert.equal(choiceImage.title, 'Choice 0 artwork')
    assert.equal(iconFrame.alt, '')
    assert.equal(iconFrame.title, '')

    const selectedFrame = f.document.querySelector<HTMLElement>('[data-slot="form-picker"] [data-slot="dropdown-icon"]')
    assert.ok(selectedFrame, 'the selected choice keeps its icon beside the search field')
    const palettes = (['dark', 'light'] as const).flatMap(mode => [null, ...TOCKTEAM_SKINS.map(skin => skin.id)].map(skinId => ({ mode, skinId, revision: 0 })))
    assert.equal(palettes.length, 8)
    for (const palette of palettes) {
      f.applyTheme(palette); await flush()
      const active = palette
      for (const image of [choiceImage.querySelector<HTMLImageElement>('img')!, selectedFrame!.querySelector<HTMLImageElement>('img')!]) {
        const svg = Buffer.from(image.src.split(',')[1]!, 'base64').toString('utf8')
        assert.ok(svg.includes(`fill="${userRaycastImageTint('raycast-primary-text', active)}"`), `${palette.mode}/${palette.skinId}: apply the current template tint`)
        assert.equal(image.alt, '')
      }
      assert.equal(f.document.activeElement, search, `${palette.mode}/${palette.skinId}: preserve the query focus`)
    }
    assert.equal(f.options('Language')[0]!.querySelector('[data-slot="dropdown-icon"]'), choiceImage)

    const primary = selectedFrame!.querySelector<HTMLImageElement>('img')!
    primary.dispatchEvent(new f.dom.window.Event('error')); await flush()
    const promoted = selectedFrame!.querySelector<HTMLImageElement>('img')!
    assert.notEqual(promoted, primary)
    assert.match(promoted.src, /^data:image\/svg\+xml;base64,/u)
    assert.equal(f.document.querySelector('[role="alert"][aria-live="polite"]'), null)

    const pageNext = [...f.listbox('Language').querySelectorAll<HTMLButtonElement>('button')].find(button => button.getAttribute('aria-label') === 'Next Options')
    assert.ok(pageNext)
    const retiredChoiceImage = choiceImage.querySelector<HTMLImageElement>('img')!
    pageNext!.click(); await flush()
    assert.equal(f.options('Language').length, 6)
    assert.equal(f.options('Language')[0]!.textContent, 'Choice 64')
    retiredChoiceImage.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(f.picker('Language').getAttribute('aria-expanded'), 'true')

    f.emit(2, formTree('choice-0', [], [imageChoice('choice-0', 'Choice 0 Updated'), option('plain', 'Plain Text')], []))
    await flush()
    const patchedImage = f.document.querySelector<HTMLImageElement>('[data-slot="form-picker"] [data-slot="dropdown-icon"] img')!
    promoted.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(f.document.querySelector('[data-slot="form-picker"] img'), patchedImage)

    f.emit(0, formTree('choice-0', [], [imageChoice('choice-0', 'Choice 0 Updated'), option('plain', 'Plain Text')], []), 'ready')
    await flush()
    const reopenedImage = f.document.querySelector<HTMLImageElement>('[data-slot="form-picker"] img')!
    patchedImage.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(f.document.querySelector('[data-slot="form-picker"] img'), reopenedImage)
    f.view.dispose()
    reopenedImage.dispatchEvent(new f.dom.window.Event('error'))
    assert.equal(f.document.querySelector('[data-slot="form-picker"] img'), reopenedImage)
  } finally { f.close() }
})

test('invalid choice icons announce owned feedback and a corrected patch clears only that feedback', async () => {
  const f = await setup()
  try {
    const malformed = option('bad', 'Broken Icon', { iconDark: undefined })
    f.emit(1, formTree('bad', [], [malformed, option('plain', 'Plain Text')], []))
    const search = f.picker('Language')
    search.click()
    const invalidOwner = f.options('Language').find(choice => choice.textContent?.includes('Broken Icon'))
    assert.ok(invalidOwner, 'the invalid choice remains visible with its label')
    assert.equal(invalidOwner!.querySelector('img'), null, 'invalid icon metadata never creates an image loader')
    assert.equal(f.document.querySelector('[role="alert"][aria-live="polite"]')?.textContent, 'Some choice icons could not be displayed.')

    f.emit(2, formTree('good', [], [option('good', 'Good Icon'), option('plain', 'Plain Text')], [])); await flush()
    assert.equal(f.document.querySelector('[role="alert"][aria-live="polite"]'), null)
    assert.ok(f.document.querySelector('[data-slot="dropdown-icon"] img'))

    f.outcome(false, 'Some choice icons could not be displayed.', 'unrelated'); await flush()
    f.emit(3, formTree('good', [], [option('good', 'Good Icon')], [])); await flush()
    assert.equal(f.document.querySelector('[role="alert"][aria-live="polite"]')?.textContent, 'Some choice icons could not be displayed.', 'correcting icons does not clear unrelated submission feedback')
  } finally { f.close() }
})

for (const finished of [false, true]) {
  const when = finished ? 'after compositionend' : 'before compositionend'
  for (const inputType of ['insertText', 'insertFromPaste', 'insertCompositionText']) {
    test('closed tag search distinguishes ' + inputType + ' after dismissal ' + when, async () => {
      const f = await setup()
      try {
        const tags = f.picker('Colors'), { CompositionEvent, InputEvent, KeyboardEvent } = f.dom.window
        const finish = () => tags.dispatchEvent(new CompositionEvent('compositionend', { data: 'Re', bubbles: true }))
        tags.focus(); tags.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
        tags.value = 'Re'
        tags.dispatchEvent(new InputEvent('input', { inputType: 'insertCompositionText', data: 'Re', isComposing: true, bubbles: true }))
        if (finished) finish()
        tags.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }))
        tags.blur()
        if (!finished) finish()
        await flush()
        assert.equal(tags.getAttribute('aria-expanded'), 'false')
        assert.equal(tags.value, '')
        // Refocus without clicking the control. Only a new edit should reopen it.
        tags.focus()
        const late = inputType === 'insertCompositionText'
        const before = new InputEvent('beforeinput', { inputType, data: 'Bl', bubbles: true, cancelable: !late })
        tags.dispatchEvent(before)
        assert.equal(before.defaultPrevented, false)
        // Emulate the native edit, including a non-cancellable trailing IME input.
        tags.value = 'Bl'
        tags.dispatchEvent(new InputEvent('input', { inputType, data: 'Bl', bubbles: true }))
        await flush()
        assert.equal(tags.getAttribute('aria-expanded'), String(!late))
        assert.equal(tags.value, late ? '' : 'Bl')
        assert.deepEqual(f.options('Colors').map(item => item.textContent), late ? ['Red', 'Blue'] : ['Blue'])
        assert.deepEqual(chipLabels(f.document), ['Red'])
        assert.equal(f.document.activeElement, tags)
        assert.equal(f.events.some(event => event.kind === 'fieldChanged'), false)
      } finally { f.close() }
    })
  }
}

for (const [title, target] of [['Colors', 'trigger'], ['Colors', 'chip'], ['Language', 'trigger']] as const) {
  test(`composing Tab dismisses ${title} when Chromium moves focus to its ${target}`, async () => {
    const f = await setup()
    try {
      const input = f.picker(title), tag = title === 'Colors'
      const host = input.closest('[data-slot="form-picker"]')!
      const destination = host.querySelector<HTMLButtonElement>(target === 'chip' ? 'button[aria-label="Remove Red"]' : 'button[aria-haspopup="listbox"]')!
      assert.ok(destination)
      const { CompositionEvent, KeyboardEvent, InputEvent } = f.dom.window
      input.focus()
      input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
      input.value = tag ? 'Re' : 'Fr'
      input.dispatchEvent(new InputEvent('input', { inputType: 'insertCompositionText', isComposing: true, bubbles: true }))
      const tab = new KeyboardEvent('keydown', { key: 'Tab', shiftKey: target === 'chip', isComposing: true, cancelable: true, bubbles: true })
      input.dispatchEvent(tab)
      assert.equal(tab.defaultPrevented, false)
      assert.equal(f.document.activeElement, input)
      input.dispatchEvent(new CompositionEvent('compositionend', { data: input.value, bubbles: true }))
      assert.equal(input.getAttribute('aria-expanded'), 'true')
      destination.focus()
      await flush()
      assert.equal(f.document.activeElement, destination)
      assert.equal(input.getAttribute('aria-expanded'), 'false')
      assert.equal(input.value, tag ? '' : 'English')
      assert.deepEqual(chipLabels(f.document), ['Red'])
      assert.equal(f.events.some(event => event.kind === 'fieldChanged'), false)
    } finally { f.close() }
  })
}

for (const route of ['prevented', 'released']) {
  test(`a ${route} composing Tab does not dismiss the query on a later chip focus`, async () => {
    const f = await setup()
    try {
      const tags = f.picker('Colors')
      const { CompositionEvent, KeyboardEvent } = f.dom.window
      tags.focus()
      tags.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }))
      if (route === 'prevented') tags.addEventListener('keydown', event => event.preventDefault(), { once: true })
      const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true, isComposing: true })
      tags.dispatchEvent(tab)
      assert.equal(tab.defaultPrevented, route === 'prevented')
      if (route === 'released') tags.dispatchEvent(new KeyboardEvent('keyup', { key: 'Tab', bubbles: true }))
      tags.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }))
      const chip = f.document.querySelector<HTMLButtonElement>('button[aria-label="Remove Red"]')!
      chip.focus()
      await flush()
      assert.equal(f.document.activeElement, chip)
      assert.equal(tags.getAttribute('aria-expanded'), 'true')
    } finally { f.close() }
  })
}
