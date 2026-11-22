import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))

const formTree = (enabled: boolean, shortcut?: string) => ({
  type: 'root',
  props: { searchable: false },
  children: [{ type: 'raycast-form', props: { formId: 'activation-form' }, children: [
    { type: 'raycast-text-field', props: { id: 'enabled', title: 'Enabled', fieldKind: 'checkbox', label: 'Enabled', value: enabled, fieldEventId: 'field-enabled', focusRequest: 0 }, children: [] },
    { type: 'raycast-action', props: { title: 'Submit', actionEventId: 'submit-form', ...(shortcut ? { shortcut } : {}) }, children: [] },
  ] }],
})

async function setup(initialRoot: unknown = formTree(false), onEvent: (event: any) => void | Promise<void> = async () => {}) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>')
  const document = dom.window.document as Document
  const events: any[] = []
  let listener: ((message: UserRaycastMessage) => void) | undefined
  let revision = 0
  let sessionId = 'session-activation'
  const outcome = (eventId: string) => listener?.({ type: 'outcome', extensionId: 'form-activation', sessionId, revision, eventId, succeeded: true, message: '' })
  const ready = (root: unknown, nextSessionId: string, nextRevision = revision) => {
    sessionId = nextSessionId
    revision = nextRevision
    listener?.({ type: 'ready', extensionId: 'form-activation', sessionId, revision, root })
  }
  const bridge = {
    userRaycastState: async () => ({ digest: 'a'.repeat(64), enabled: true, installed: true, hasPrevious: false }),
    userRaycastOpen: async () => listener?.({ type: 'ready', extensionId: 'form-activation', sessionId, revision, root: initialRoot }),
    userRaycastClose: async () => {},
    userRaycastEvent: async (event: any) => {
      events.push(event)
      if (event.kind === 'fieldChanged') listener?.({ type: 'patch', extensionId: 'form-activation', sessionId, revision: ++revision, root: formTree(event.value === true) })
      await onEvent(event)
    },
    onUserRaycastView: (callback: (message: UserRaycastMessage) => void) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element)
  await flush()
  document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="open"]')!.click()
  await flush()
  return { dom, document, events, outcome, ready, view, close: () => { view.dispose(); dom.window.close() } }
}

test('Enter and Numpad Enter toggle the focused checkbox without submitting the form', async () => {
  const f = await setup()
  try {
    const checkbox = f.document.querySelector<HTMLInputElement>('input[type="checkbox"][aria-label="Enabled"]')
    assert.ok(checkbox)
    checkbox.focus()
    await flush()
    const baseline = f.events.length
    assert.deepEqual(f.events.map(event => event.kind), ['fieldFocused'], 'Record the field focus event before testing activation keys')
    assert.equal(f.events[0].eventId, 'field-enabled')
    assert.equal(checkbox.checked, false)

    const enter = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true })
    checkbox.dispatchEvent(enter)
    await flush()
    assert.equal(enter.defaultPrevented, true, 'Plain Enter is consumed for the focused checkbox')
    assert.equal(checkbox.checked, true, 'Plain Enter toggles the checkbox on')
    assert.deepEqual(f.events.slice(baseline).filter(event => event.kind === 'fieldChanged').map(event => event.value), [true])
    assert.equal(f.events.some(event => event.kind === 'action'), false, 'Checkbox activation does not submit the form')

    const keypadEnter = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', code: 'NumpadEnter', bubbles: true, cancelable: true })
    checkbox.dispatchEvent(keypadEnter)
    await flush()
    assert.equal(keypadEnter.defaultPrevented, true, 'Numpad Enter is consumed for the focused checkbox')
    assert.equal(checkbox.checked, false, 'A fresh Numpad Enter toggles the checkbox off')
    assert.deepEqual(f.events.slice(baseline).filter(event => event.kind === 'fieldChanged').map(event => event.value), [true, false])
    assert.equal(f.events.some(event => event.kind === 'action'), false, 'Neither activation key submits the form')
  } finally {
    f.close()
  }
})

test('repeat Enter keys do not resubmit a Form shortcut action', async () => {
  const f = await setup()
  try {
    const checkbox = f.document.querySelector<HTMLInputElement>('input[type="checkbox"][aria-label="Enabled"]')
    assert.ok(checkbox)
    checkbox.focus()
    await flush()
    const baseline = f.events.length
    assert.deepEqual(f.events.map(event => event.kind), ['fieldFocused'])
    assert.equal(f.events[0].eventId, 'field-enabled')
    assert.equal(checkbox.checked, false)

    const dispatch = (code: string, repeat: boolean) => {
      const event = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', code, ctrlKey: true, repeat, bubbles: true, cancelable: true })
      checkbox.dispatchEvent(event)
      return event
    }
    dispatch('Enter', false)
    await flush()
    const firstAction = { sessionId: 'session-activation', revision: 0, eventId: 'submit-form', kind: 'action' }
    assert.deepEqual(f.events.slice(baseline), [firstAction], 'Fresh Ctrl+Enter submits once with the current action identity')

    f.outcome('submit-form')
    await flush()
    dispatch('Enter', true)
    dispatch('NumpadEnter', true)
    await flush()
    assert.deepEqual(f.events.slice(baseline), [firstAction], 'Repeated Enter and Numpad Enter do not submit again')

    dispatch('NumpadEnter', false)
    await flush()
    assert.deepEqual(f.events.slice(baseline), [firstAction, firstAction], 'Fresh Numpad Ctrl+Enter can submit after the prior action settles')
    assert.equal(checkbox.checked, false, 'Form shortcut keys do not alter checkbox state')
    assert.equal(f.events.filter(event => event.kind === 'fieldChanged').length, 0)
  } finally {
    f.close()
  }
})

test('Form submission keys ignore IME and already-prevented Enter events', async () => {
  const cases = [
    { name: 'first-action Form fallback', root: formTree(false) },
    { name: 'explicit Cmd+Return action shortcut', root: formTree(false, JSON.stringify({ modifiers: ['cmd'], key: 'return' })) },
  ]
  for (const scenario of cases) {
    const f = await setup(scenario.root)
    try {
      const checkbox = f.document.querySelector<HTMLInputElement>('input[type="checkbox"][aria-label="Enabled"]')
      assert.ok(checkbox)
      checkbox.focus()
      await flush()
      assert.deepEqual(f.events.map(event => event.kind), ['fieldFocused'], `${scenario.name}: field focus baseline`)
      assert.equal(f.events[0].eventId, 'field-enabled')

      for (const options of [
        { keyCode: 229, isComposing: false, prevent: false },
        { isComposing: true, prevent: false },
        { isComposing: false, prevent: true },
      ]) {
        const event = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', metaKey: true, bubbles: true, cancelable: true, ...options })
        if (options.prevent) event.preventDefault()
        checkbox.dispatchEvent(event)
        await flush()
        assert.equal(f.events.filter(item => item.kind === 'action').length, 0, `${scenario.name}: no action for IME or prevented Enter`)
        assert.equal(f.events.filter(item => item.kind === 'fieldChanged').length, 0, `${scenario.name}: submission keys do not change the checkbox`)
        assert.equal(checkbox.checked, false, `${scenario.name}: checkbox state is unchanged`)
        if (!options.prevent) assert.equal(event.defaultPrevented, false, `${scenario.name}: ignored Enter remains available to input handling`)
      }
    } finally {
      f.close()
    }
  }
})

test('held file requests suppress repeat activations while native keys stay unclaimed', async () => {
  let releaseRequest!: () => void
  let requestStarted!: () => void
  let requestFinished!: () => void
  const held = new Promise<void>(resolve => { releaseRequest = resolve })
  const started = new Promise<void>(resolve => { requestStarted = resolve })
  const finished = new Promise<void>(resolve => { requestFinished = resolve })
  const tree = {
    type: 'root', props: { searchable: false }, children: [{ type: 'raycast-form', props: { formId: 'file-cancellation-form' }, children: [
      { type: 'raycast-text-field', props: { id: 'attachments', title: 'Attachments', fieldKind: 'file', value: null, fileNames: '[]', canChooseFiles: true, canChooseDirectories: false, fieldEventId: 'field-attachments', focusRequest: 0 }, children: [] },
      { type: 'raycast-text-field', props: { id: 'notes', title: 'Notes', fieldKind: 'textarea', value: 'Draft', fieldEventId: 'field-notes', focusRequest: 0 }, children: [] },
      { type: 'raycast-action', props: { title: 'Submit', actionEventId: 'submit-form' }, children: [] },
    ] }],
  }
  const f = await setup(tree, async event => {
    if (event.kind === 'fileRequested') { requestStarted(); await held; requestFinished() }
  })
  try {
    const file = f.document.querySelector<HTMLButtonElement>('button[aria-label="Attachments"]')
    const notes = f.document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Notes"]')
    assert.ok(file && notes)
    assert.equal(f.document.activeElement, file, 'Entry focus starts on the available file field')
    assert.deepEqual(f.events.map(event => event.kind), ['fieldFocused'], 'Account for the field focus event before activation checks')
    assert.equal(f.events[0].eventId, 'field-attachments')

    file.click()
    await started
    assert.equal(file.disabled, true, 'A pending file request disables the control')
    file.click()
    await flush()
    assert.equal(f.events.filter(event => event.kind === 'fileRequested').length, 1, 'A second pointer activation is ignored while the request is held')

    releaseRequest()
    await finished
    await flush()
    assert.equal(file.disabled, false, 'The file control is restored after the request settles')

    file.focus()
    const freshEnter = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true })
    const freshSpace = new f.dom.window.KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true })
    file.dispatchEvent(freshEnter)
    file.dispatchEvent(freshSpace)
    await flush()
    assert.equal(freshEnter.defaultPrevented, false, 'Fresh Enter remains available to native file-button behavior')
    assert.equal(freshSpace.defaultPrevented, false, 'Fresh Space remains available to native file-button behavior')
    assert.equal(f.events.filter(event => event.kind === 'fileRequested').length, 1, 'JSDOM key dispatch does not synthesize file-button clicks')

    for (const code of ['Enter', 'NumpadEnter']) {
      const repeated = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', code, repeat: true, bubbles: true, cancelable: true })
      file.dispatchEvent(repeated)
      assert.equal(repeated.defaultPrevented, true, `${code} repeat on a file button is consumed after pending work settles`)
    }
    assert.equal(f.events.filter(event => event.kind === 'fileRequested').length, 1)

    notes.focus()
    const repeatedTextEnter = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', repeat: true, bubbles: true, cancelable: true })
    notes.dispatchEvent(repeatedTextEnter)
    assert.equal(repeatedTextEnter.defaultPrevented, false, 'Repeated plain Enter remains native in a textarea')
    const repeatedSubmit = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', repeat: true, ctrlKey: true, bubbles: true, cancelable: true })
    notes.dispatchEvent(repeatedSubmit)
    await flush()
    assert.equal(repeatedSubmit.defaultPrevented, true, 'Repeated Ctrl+Enter is consumed without starting an action')
    assert.equal(f.events.some(event => event.kind === 'action'), false)
  } finally {
    releaseRequest()
    f.close()
  }
})

test('repeat Enter does not commit or reopen closed Form Dropdown and TagPicker choices', async () => {
  const choices = {
    type: 'root', props: { searchable: false }, children: [{ type: 'raycast-form', props: { formId: 'choice-activation-form' }, children: [
      { type: 'raycast-text-field', props: { id: 'language', title: 'Language', fieldKind: 'dropdown', value: 'en', fieldEventId: 'field-language', focusRequest: 0 }, children: [
        { type: 'raycast-section', props: { title: 'Languages' }, children: [
          { type: 'raycast-form-dropdown-item', props: { value: 'en', title: 'English' }, children: [] },
          { type: 'raycast-form-dropdown-item', props: { value: 'fr', title: 'French' }, children: [] },
        ] },
      ] },
      { type: 'raycast-text-field', props: { id: 'colors', title: 'Colors', fieldKind: 'tagpicker', value: ['red'], fieldEventId: 'field-colors', focusRequest: 0 }, children: [
        { type: 'raycast-form-dropdown-item', props: { value: 'red', title: 'Red' }, children: [] },
        { type: 'raycast-form-dropdown-item', props: { value: 'blue', title: 'Blue' }, children: [] },
      ] },
      { type: 'raycast-action', props: { title: 'Submit', actionEventId: 'submit-form' }, children: [] },
    ] }],
  }
  const f = await setup(choices)
  try {
    for (const [name, selected] of [['Language', 'en'], ['Colors', 'red']] as const) {
      const search = f.document.querySelector<HTMLInputElement>(`[data-slot="form-picker"] input[role="combobox"][aria-label="${name}"]`)
      const select = f.document.querySelector<HTMLSelectElement>(`select[aria-label="${name}"]`)
      assert.ok(search && select)
      search.focus()
      await flush()
      assert.equal(f.document.activeElement, search, `${name}: exercise the real focused search control`)

      const key = (code: string, repeat = false) => {
        const event = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', code, repeat, bubbles: true, cancelable: true })
        search.dispatchEvent(event)
        return event
      }
      key('Enter')
      assert.equal(search.getAttribute('aria-expanded'), 'true', `${name}: fresh Enter opens the choices`)
      const repeatedOpenEnter = key('Enter', true)
      assert.equal(repeatedOpenEnter.defaultPrevented, true, `${name}: repeated Enter is consumed while choices are open`)
      assert.equal(search.getAttribute('aria-expanded'), 'true', `${name}: repeated Enter keeps the popup open`)
      assert.equal(select.value, selected, `${name}: repeated Enter does not commit a different selection`)
      assert.equal(f.events.some(event => event.kind === 'fieldChanged' || event.kind === 'action'), false, `${name}: no selection or submit event is sent`)

      const escape = new f.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      search.dispatchEvent(escape)
      assert.equal(search.getAttribute('aria-expanded'), 'false', `${name}: Escape closes the choices`)
      for (const code of ['Enter', 'NumpadEnter']) {
        const repeatedClosedEnter = key(code, true)
        assert.equal(repeatedClosedEnter.defaultPrevented, true, `${name}: repeated ${code} is consumed while closed`)
        assert.equal(search.getAttribute('aria-expanded'), 'false', `${name}: repeated ${code} does not reopen the popup`)
      }

      key('NumpadEnter')
      assert.equal(search.getAttribute('aria-expanded'), 'true', `${name}: fresh Numpad Enter opens the choices`)
      assert.equal(select.value, selected)
      search.dispatchEvent(new f.dom.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
    }
    assert.equal(f.events.some(event => event.kind === 'fieldChanged' || event.kind === 'action'), false, 'Keyboard coverage does not commit choices or submit the Form')
  } finally {
    f.close()
  }
})

test('Form AltGraph Enter remains native for fallback and explicit shortcuts', async () => {
  const scenarios = [
    { name: 'first-action fallback', root: formTree(false) },
    { name: 'explicit Ctrl+Opt+Return shortcut', root: formTree(false, JSON.stringify({ modifiers: ['ctrl', 'opt'], key: 'return' })) },
  ]
  for (const scenario of scenarios) {
    const f = await setup(scenario.root)
    try {
      const checkbox = f.document.querySelector<HTMLInputElement>('input[type="checkbox"][aria-label="Enabled"]')
      assert.ok(checkbox)
      checkbox.focus()
      await flush()
      assert.deepEqual(f.events.map(event => event.kind), ['fieldFocused'], `${scenario.name}: field focus baseline`)
      assert.equal(f.events[0].eventId, 'field-enabled')

      const altGraph = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', ctrlKey: true, altKey: true, bubbles: true, cancelable: true })
      Object.defineProperty(altGraph, 'getModifierState', { value: (name: string) => name === 'AltGraph' })
      checkbox.dispatchEvent(altGraph)
      await flush()
      assert.equal(altGraph.defaultPrevented, false, `${scenario.name}: AltGraph Enter stays native`)
      assert.equal(f.events.some(event => event.kind === 'action'), false, `${scenario.name}: AltGraph Enter does not submit`)
      assert.equal(f.events.some(event => event.kind === 'fieldChanged'), false, `${scenario.name}: AltGraph Enter does not toggle the checkbox`)
      assert.equal(checkbox.checked, false, `${scenario.name}: checkbox state remains unchanged`)
    } finally {
      f.close()
    }
  }
})

test('checkbox repeat and modified keys do not toggle after fresh Enter; Space stays native', async () => {
  const f = await setup()
  try {
    const checkbox = f.document.querySelector<HTMLInputElement>('input[type="checkbox"][aria-label="Enabled"]')
    assert.ok(checkbox)
    checkbox.focus()
    await flush()
    assert.deepEqual(f.events.map(event => event.kind), ['fieldFocused'])
    const baseline = f.events.length

    const freshEnter = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true })
    checkbox.dispatchEvent(freshEnter)
    await flush()
    assert.equal(freshEnter.defaultPrevented, true)
    assert.equal(checkbox.checked, true)
    assert.deepEqual(f.events.slice(baseline).filter(event => event.kind === 'fieldChanged').map(event => event.value), [true])

    for (const code of ['Enter', 'NumpadEnter']) {
      const repeat = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', code, repeat: true, bubbles: true, cancelable: true })
      checkbox.dispatchEvent(repeat)
      assert.equal(repeat.defaultPrevented, true, `${code} repeat is consumed`)
    }
    const space = new f.dom.window.KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true })
    checkbox.dispatchEvent(space)
    assert.equal(space.defaultPrevented, false, 'Space remains available to native checkbox behavior')

    for (const modifier of ['shiftKey', 'altKey'] as const) {
      const modified = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', [modifier]: true, bubbles: true, cancelable: true })
      checkbox.dispatchEvent(modified)
      assert.equal(modified.defaultPrevented, false, `${modifier} Enter remains native`)
    }
    await flush()
    assert.equal(checkbox.checked, true, 'Repeat and modified keys do not toggle the checkbox')
    assert.deepEqual(f.events.slice(baseline).filter(event => event.kind === 'fieldChanged').map(event => event.value), [true])
    assert.equal(f.events.some(event => event.kind === 'action'), false)
  } finally {
    f.close()
  }
})

test('custom checkbox Enter requires the current visible enabled focused control', async () => {
  const scenarios: Array<{ name: string; prepare: (f: Awaited<ReturnType<typeof setup>>, checkbox: HTMLInputElement) => void }> = [
    { name: 'disabled checkbox', prepare: (_f, checkbox) => { checkbox.disabled = true } },
    { name: 'hidden checkbox', prepare: (_f, checkbox) => { checkbox.hidden = true } },
    { name: 'inert checkbox', prepare: (_f, checkbox) => { checkbox.setAttribute('inert', '') } },
    { name: 'nonfocused checkbox', prepare: (f, _checkbox) => { f.document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="submit-form"]')!.focus() } },
  ]

  for (const scenario of scenarios) {
    const f = await setup()
    try {
      const checkbox = f.document.querySelector<HTMLInputElement>('input[type="checkbox"][aria-label="Enabled"]')
      assert.ok(checkbox)
      checkbox.focus()
      await flush()
      const baseline = f.events.length
      scenario.prepare(f, checkbox)
      if (scenario.name === 'inert checkbox') assert.equal(checkbox.hasAttribute('inert'), true, 'The inert attribute is reflected in the JSDOM fixture')
      const event = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true })
      checkbox.dispatchEvent(event)
      await flush()
      assert.equal(checkbox.checked, false, `${scenario.name}: checkbox remains unchanged`)
      assert.equal(f.events.slice(baseline).some(item => item.kind === 'fieldChanged' || item.kind === 'action'), false, `${scenario.name}: no field or action event is sent`)
    } finally {
      f.close()
    }
  }

  const stale = await setup()
  try {
    const checkbox = stale.document.querySelector<HTMLInputElement>('input[type="checkbox"][aria-label="Enabled"]')
    assert.ok(checkbox)
    checkbox.focus()
    await flush()
    stale.ready(formTree(false), 'replacement-session', 0)
    await flush()
    assert.equal(checkbox.isConnected, false, 'Replacement session retires the old checkbox')
    const baseline = stale.events.length
    checkbox.dispatchEvent(new stale.dom.window.KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }))
    await flush()
    assert.equal(stale.events.slice(baseline).some(item => item.kind === 'fieldChanged' || item.kind === 'action'), false, 'Detached controls from the prior session cannot activate')
  } finally {
    stale.close()
  }

  const disposed = await setup()
  try {
    const checkbox = disposed.document.querySelector<HTMLInputElement>('input[type="checkbox"][aria-label="Enabled"]')
    assert.ok(checkbox)
    checkbox.focus()
    await flush()
    const baseline = disposed.events.length
    disposed.view.dispose()
    checkbox.dispatchEvent(new disposed.dom.window.KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true }))
    await flush()
    assert.equal(disposed.events.slice(baseline).some(item => item.kind === 'fieldChanged' || item.kind === 'action'), false, 'Disposed controls cannot activate')
  } finally {
    disposed.close()
  }
})

test('footer buttons consume repeated Enter after settlement and leave fresh native keys alone', async () => {
  const f = await setup()
  try {
    const submit = f.document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="submit-form"]')
    assert.ok(submit)
    assert.deepEqual(f.events.map(event => event.kind), ['fieldFocused'], 'The default field focus event is the baseline')
    submit.click()
    await flush()
    const action = { sessionId: 'session-activation', revision: 0, eventId: 'submit-form', kind: 'action' }
    assert.deepEqual(f.events.slice(1), [action], 'Pointer activation submits the current footer action once')

    f.outcome('submit-form')
    await flush()
    submit.focus()
    await flush()
    assert.deepEqual(f.events.map(event => event.kind), ['fieldFocused', 'action', 'fieldBlurred'], 'Moving focus to the footer records the checkbox blur before keyboard checks')
    assert.deepEqual(
      Object.fromEntries(['sessionId', 'revision', 'eventId', 'kind', 'value'].map(key => [key, f.events[2][key]])),
      { sessionId: 'session-activation', revision: 0, eventId: 'field-enabled', kind: 'fieldBlurred', value: false },
      'The blur belongs to the current checkbox and preserves its value',
    )
    const keyboardBaseline = f.events.length
    const repeated = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', repeat: true, bubbles: true, cancelable: true })
    submit.dispatchEvent(repeated)
    assert.equal(repeated.defaultPrevented, true, 'Repeated Enter on the focused footer button is consumed')

    const freshEnter = new f.dom.window.KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', bubbles: true, cancelable: true })
    const freshSpace = new f.dom.window.KeyboardEvent('keydown', { key: ' ', code: 'Space', bubbles: true, cancelable: true })
    submit.dispatchEvent(freshEnter)
    submit.dispatchEvent(freshSpace)
    assert.equal(freshEnter.defaultPrevented, false, 'Fresh Enter remains available to native button behavior')
    assert.equal(freshSpace.defaultPrevented, false, 'Fresh Space remains available to native button behavior')
    await flush()
    assert.equal(f.events.filter(event => event.kind === 'action').length, 1, 'JSDOM key dispatch does not synthesize footer button clicks')
    assert.equal(f.events.length, keyboardBaseline, 'Footer keydowns do not add events after the recorded blur')
  } finally {
    f.close()
  }
})
