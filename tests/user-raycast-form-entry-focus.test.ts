import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))

const field = (id: string, kind: string, value: string | boolean | null, extra: Record<string, unknown> = {}) => ({
  type: 'raycast-text-field',
  props: { id, title: id, fieldKind: kind, value, fieldEventId: `field-${id}`, focusRequest: 0, ...extra },
  children: [],
})

const formTree = {
  type: 'root',
  props: { searchable: false },
  children: [
    { type: 'raycast-form', props: { formId: 'primary-form' }, children: [
      { type: 'raycast-form-description', props: { text: 'Primary form instructions' }, children: [] },
      field('unavailable-files', 'file', null, { fileNames: '[]', canChooseFiles: false, canChooseDirectories: false }),
      field('first-name', 'text', 'Ada'),
      field('password', 'password', 'private'),
    ] },
    { type: 'raycast-form', props: { formId: 'secondary-form' }, children: [field('secondary-name', 'text', 'Other form')] },
  ],
}

async function setup(initialRoot: unknown = formTree, onEvent: (event: any) => void | Promise<void> = async () => {}) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>')
  const document = dom.window.document as Document
  let listener: ((message: UserRaycastMessage) => void) | undefined
  const emit = (root: unknown, revision: number, type: 'ready' | 'patch' = 'patch', sessionId = 'session-entry') => listener?.({ type, extensionId: 'form-entry-focus', sessionId, revision, root })
  const events: any[] = []
  const bridge = {
    userRaycastState: async () => ({ digest: 'a'.repeat(64), enabled: true, installed: true, hasPrevious: false }),
    userRaycastOpen: async () => listener?.({ type: 'ready', extensionId: 'form-entry-focus', sessionId: 'session-entry', revision: 0, root: initialRoot }),
    userRaycastClose: async () => {},
    userRaycastEvent: async (event: any) => { events.push(event); await onEvent(event) },
    onUserRaycastView: (callback: (message: UserRaycastMessage) => void) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element)
  await flush()
  document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="open"]')!.click()
  await flush()
  return { dom, document, emit, events, view, close: () => { view.dispose(); dom.window.close() } }
}

test('opening a form focuses its first available field without changing saved values', async () => {
  const f = await setup()
  try {
    const launcher = f.document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="open"]')!
    const first = f.document.querySelector<HTMLInputElement>('input[aria-label="first-name"]')
    const password = f.document.querySelector<HTMLInputElement>('input[aria-label="password"]')
    const unavailableFiles = f.document.querySelector<HTMLButtonElement>('button[aria-label="unavailable-files"]')
    const secondary = f.document.querySelector<HTMLInputElement>('input[aria-label="secondary-name"]')
    assert.ok(first && password && unavailableFiles && secondary)
    assert.equal(unavailableFiles.disabled, true, 'The file field is unavailable under its declaration')
    assert.equal(f.document.activeElement, first, 'Opening the command focuses the first eligible field in the primary form')
    assert.notEqual(f.document.activeElement, launcher, 'Focus is not left on the launcher control')
    assert.notEqual(f.document.activeElement, password, 'Focus does not skip the first eligible field')
    assert.notEqual(f.document.activeElement, secondary, 'Focus does not enter a secondary form')
    assert.equal(first.value, 'Ada')
    assert.equal(password.value, 'private')
  } finally {
    f.close()
  }
})

test('a patched replacement form focuses its first field instead of retaining a retired field', async () => {
  const oldForm = {
    type: 'root', props: { searchable: false }, children: [{ type: 'raycast-form', props: { formId: 'old-form' }, children: [
      field('old-name', 'text', 'Old name'), field('old-password', 'password', 'Old private value'),
    ] }],
  }
  const f = await setup(oldForm)
  try {
    const oldPassword = f.document.querySelector<HTMLInputElement>('input[aria-label="old-password"]')
    assert.ok(oldPassword)
    oldPassword.focus()
    assert.equal(f.document.activeElement, oldPassword)

    f.emit({
      type: 'root', props: { searchable: false }, children: [{ type: 'raycast-form', props: { formId: 'new-form' }, children: [
        field('new-name', 'text', 'New name'), field('new-password', 'password', 'New private value'),
      ] }],
    }, 1)
    await flush()

    const newFirst = f.document.querySelector<HTMLInputElement>('input[aria-label="new-name"]')
    assert.ok(newFirst)
    assert.equal(oldPassword.isConnected, false, 'The replaced form retires its old field')
    assert.equal(f.document.activeElement, newFirst, 'The replacement form receives focus at its first eligible field')
    assert.equal(newFirst.value, 'New name', 'Focus entry preserves the new form value')
  } finally {
    f.close()
  }
})

test('an initially empty form focuses its first field when a later patch adds it', async () => {
  const f = await setup({ type: 'root', props: { searchable: false }, children: [{ type: 'raycast-form', props: { formId: 'empty-form' }, children: [] }] })
  try {
    assert.equal(f.document.querySelector('[aria-label="Extension Form"] input'), null)
    f.emit({ type: 'root', props: { searchable: false }, children: [{ type: 'raycast-form', props: { formId: 'empty-form' }, children: [field('first-after-empty', 'text', 'Ready')] }] }, 1)
    await flush()
    const first = f.document.querySelector<HTMLInputElement>('input[aria-label="first-after-empty"]')
    assert.ok(first)
    assert.equal(f.document.activeElement, first, 'The first newly available field receives the pending entry focus')
  } finally { f.close() }
})

test('pending entry focus follows displayed form order when multiple forms gain fields together', async () => {
  const f = await setup({ type: 'root', props: { searchable: false }, children: [{ type: 'raycast-form', props: { formId: 'form-a' }, children: [] }] })
  try {
    f.emit({ type: 'root', props: { searchable: false }, children: [
      { type: 'raycast-form', props: { formId: 'form-b' }, children: [field('field-b', 'text', 'Displayed first')] },
      { type: 'raycast-form', props: { formId: 'form-a' }, children: [field('field-a', 'text', 'Displayed second')] },
    ] }, 1)
    await flush()
    const displayedFirst = f.document.querySelector<HTMLInputElement>('input[aria-label="field-b"]')
    const displayedSecond = f.document.querySelector<HTMLInputElement>('input[aria-label="field-a"]')
    assert.ok(displayedFirst && displayedSecond)
    assert.equal(f.document.activeElement, displayedFirst, 'Pending focus follows the first eligible field in current display order')
  } finally { f.close() }
})

test('valid autoFocus wins over default entry and a later explicit focus request wins over autoFocus', async () => {
  const makeTree = (request = 0) => ({ type: 'root', props: { searchable: false }, children: [{ type: 'raycast-form', props: { formId: 'focus-priority-form' }, children: [
    field('default-first', 'text', 'First'),
    field('auto-focused', 'text', 'Auto', { autoFocus: true }),
    field('explicit-focus', 'text', 'Explicit', { focusRequest: request }),
  ] }] })
  const f = await setup(makeTree())
  try {
    const auto = f.document.querySelector<HTMLInputElement>('input[aria-label="auto-focused"]')
    const explicit = f.document.querySelector<HTMLInputElement>('input[aria-label="explicit-focus"]')
    assert.ok(auto && explicit)
    assert.equal(f.document.activeElement, auto, 'A valid autoFocus request takes precedence over the default first field')
    f.emit(makeTree(1), 1)
    await flush()
    assert.equal(f.document.activeElement, explicit, 'A new explicit focus request takes precedence over the retained autoFocus')
  } finally { f.close() }
})

test('ordinary patches preserve a focused password draft and caret without stealing outside focus after acknowledgement', async () => {
  let releaseChange!: () => void
  let changeStarted!: () => void
  let changeFinished!: () => void
  const blocked = new Promise<void>(resolve => { releaseChange = resolve })
  const started = new Promise<void>(resolve => { changeStarted = resolve })
  const finished = new Promise<void>(resolve => { changeFinished = resolve })
  const makeTree = (password: string) => ({ type: 'root', props: { searchable: false }, children: [{ type: 'raycast-form', props: { formId: 'password-form' }, children: [
    field('password-draft', 'password', password), field('next-field', 'text', 'Next'),
  ] }] })
  let f!: Awaited<ReturnType<typeof setup>>
  f = await setup(makeTree('Original secret'), async event => {
    if (event.kind === 'fieldChanged') {
      changeStarted()
      await blocked
      f.emit(makeTree(String(event.value)), 2)
      changeFinished()
    }
  })
  try {
    const password = f.document.querySelector<HTMLInputElement>('input[aria-label="password-draft"]')
    assert.ok(password)
    password.focus()
    password.value = 'Accepted secret'
    password.setSelectionRange(4, 4)
    password.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
    await started

    f.emit(makeTree('Server update'), 1)
    await flush()
    assert.equal(f.document.activeElement, password)
    assert.equal(password.value, 'Accepted secret', 'A pending password draft survives an unrelated patch')
    assert.equal(password.selectionStart, 4, 'The pending password caret is preserved')

    releaseChange()
    await finished
    await flush()
    assert.equal(password.value, 'Accepted secret', 'The accepted edit is reflected after its callback completes')
    assert.equal(password.selectionStart, 4)

    const outside = f.document.createElement('button')
    outside.textContent = 'Outside the form'
    f.document.body.append(outside)
    outside.focus()
    f.emit(makeTree('Later server value'), 3)
    await flush()
    assert.equal(f.document.activeElement, outside, 'A later ordinary patch does not steal focus after entry focus has been consumed')
    assert.equal(password.value, 'Later server value')
  } finally {
    releaseChange()
    f.close()
  }
})

test('adding a second form does not steal focus from the current form field', async () => {
  const primary = { type: 'raycast-form', props: { formId: 'current-form' }, children: [field('current-name', 'text', 'Current'), field('current-password', 'password', 'Secret')] }
  const f = await setup({ type: 'root', props: { searchable: false }, children: [primary] })
  try {
    const password = f.document.querySelector<HTMLInputElement>('input[aria-label="current-password"]')
    assert.ok(password)
    password.focus()
    f.emit({ type: 'root', props: { searchable: false }, children: [primary, { type: 'raycast-form', props: { formId: 'added-form' }, children: [field('added-name', 'text', 'Added')] }] }, 1)
    await flush()
    assert.equal(f.document.activeElement, password, 'A newly added form does not take focus from the user’s current field')
  } finally { f.close() }
})

test('a visible Dropdown accessory receives the default form-entry focus', async () => {
  const tree = { type: 'root', props: { searchable: false }, children: [{ type: 'raycast-form', props: { formId: 'choice-form' }, children: [
    { ...field('language', 'dropdown', 'en', { title: 'Language' }), children: [{ type: 'raycast-section', props: { title: 'Languages' }, children: [
      { type: 'raycast-form-dropdown-item', props: { value: 'en', title: 'English' }, children: [] },
      { type: 'raycast-form-dropdown-item', props: { value: 'fr', title: 'French' }, children: [] },
    ] }] },
  ] }] }
  const f = await setup(tree)
  try {
    const choice = f.document.querySelector<HTMLInputElement>('input[role="combobox"][aria-label="Search Language"]')
    assert.ok(choice)
    assert.equal(f.document.activeElement, choice, 'Entry focus uses the visible Dropdown control instead of its hidden native select')
  } finally { f.close() }
})

test('a new ready session receives its own first-field entry focus', async () => {
  const f = await setup()
  try {
    const oldPassword = f.document.querySelector<HTMLInputElement>('input[aria-label="password"]')
    assert.ok(oldPassword)
    oldPassword.focus()
    f.emit(formTree, 0, 'ready', 'session-replacement')
    await flush()
    const newFirst = f.document.querySelector<HTMLInputElement>('input[aria-label="first-name"]')
    assert.ok(newFirst)
    assert.notEqual(newFirst, oldPassword, 'A new session receives new field controls')
    assert.equal(oldPassword.isConnected, false)
    assert.equal(f.document.activeElement, newFirst, 'The new session receives independent entry focus')
  } finally { f.close() }
})

test('public view.focus preserves the active password field value and caret', async () => {
  const f = await setup()
  try {
    const password = f.document.querySelector<HTMLInputElement>('input[aria-label="password"]')
    assert.ok(password)
    password.focus()
    password.setSelectionRange(2, 5)
    assert.equal(f.document.activeElement, password)
    assert.equal(password.value, 'private')
    assert.equal(password.selectionStart, 2)
    assert.equal(password.selectionEnd, 5)

    f.view.focus()

    assert.equal(f.document.activeElement, password, 'Public focus preserves the current form field instead of moving to Back')
    assert.equal(password.value, 'private', 'Public focus leaves the field value unchanged')
    assert.equal(password.selectionStart, 2, 'Public focus preserves the selection start')
    assert.equal(password.selectionEnd, 5, 'Public focus preserves the selection end')
    assert.deepEqual(f.events.filter(event => event.kind === 'fieldChanged' || event.kind === 'action'), [], 'Focus emits no field-change or action event')
  } finally {
    f.close()
  }
})

test('public view.focus restores the live password field after outside focus', async () => {
  const f = await setup()
  try {
    const password = f.document.querySelector<HTMLInputElement>('input[aria-label="password"]')
    assert.ok(password)
    password.focus()
    password.setSelectionRange(2, 5)
    assert.equal(f.document.activeElement, password)

    const outside = f.document.createElement('button')
    outside.textContent = 'Outside the form'
    f.document.body.append(outside)
    outside.focus()
    assert.equal(f.document.activeElement, outside)

    f.view.focus()

    assert.equal(f.document.activeElement, password, 'Public focus returns to the same live form field')
    assert.equal(password.value, 'private', 'Returning focus leaves the field value unchanged')
    assert.equal(password.selectionStart, 2, 'Returning focus preserves the selection start')
    assert.equal(password.selectionEnd, 5, 'Returning focus preserves the selection end')
    assert.deepEqual(f.events.filter(event => event.kind === 'fieldChanged' || event.kind === 'action'), [], 'Focus emits no field-change or action event')
  } finally {
    f.close()
  }
})
