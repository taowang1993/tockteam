import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import { digestFiles } from '../src/user-raycast-bundle-files.ts'
import type { UserRaycastClipboardWrite } from '../src/user-raycast-clipboard-write.ts'
import type { UserRaycastCandidate } from '../src/user-raycast-install.ts'
import {
  LAUNCHER_OWNED_WORKBENCH_EFFECTS_FIXTURE,
  OWNED_WORKBENCH_EFFECTS_CASES,
  OWNED_WORKBENCH_EFFECTS_COMMAND_SOURCE,
  OWNED_WORKBENCH_EFFECTS_FINAL_TEXT,
  OWNED_WORKBENCH_EFFECTS_MANIFEST,
  OWNED_WORKBENCH_EFFECTS_RECEIVER_BASENAME,
  OWNED_WORKBENCH_EFFECTS_RECEIVER_HTML,
  OWNED_WORKBENCH_EFFECTS_RECEIVER_INITIAL_VALUE,
  OWNED_WORKBENCH_EFFECTS_RECEIVER_SELECTION,
  OWNED_WORKBENCH_EFFECTS_SELECTED_TEXT,
  OWNED_WORKBENCH_EFFECTS_SELECTION_CASE,
  OWNED_WORKBENCH_EFFECTS_STARTUP_ARGUMENT,
  isOwnedWorkbenchEffectsPasteRequest,
  isOwnedWorkbenchEffectsSelection,
  ownedWorkbenchEffectsCommandSource,
  ownedWorkbenchEffectsFixtureDigest,
  ownedWorkbenchEffectsFixtureFiles,
} from '../scripts/raycast-owned-workbench-effects-scene.mjs'

type Candidate = Pick<UserRaycastCandidate, 'extensionId' | 'command' | 'digest' | 'mode'>
type SceneElement = { type: unknown; props: Record<string, unknown> }
type StateSetter<T> = (value: T | ((previous: T) => T)) => void

test('fixed workbench fixture binds the command, manifest and inert receiver bytes to one digest', () => {
  const fixture = LAUNCHER_OWNED_WORKBENCH_EFFECTS_FIXTURE
  const files = ownedWorkbenchEffectsFixtureFiles()
  assert.deepEqual({ extensionId: fixture.extensionId, command: fixture.command, mode: fixture.mode }, {
    extensionId: 'owned-workbench-effects-proof', command: 'show', mode: 'view',
  })
  assert.equal(fixture.digest, ownedWorkbenchEffectsFixtureDigest())
  assert.equal(fixture.digest, digestFiles(files))
  assert.equal(OWNED_WORKBENCH_EFFECTS_STARTUP_ARGUMENT, '--tockteam-launcher-owned-workbench-effects-proof')
  assert.deepEqual(OWNED_WORKBENCH_EFFECTS_MANIFEST, {
    name: 'owned-workbench-effects-proof',
    title: 'Owned Workbench Effects Proof',
    author: 'Fixture Author',
    commands: [{ name: 'show', title: 'Show Workbench Effects Proof', mode: 'view' }],
  })
  assert.equal(OWNED_WORKBENCH_EFFECTS_COMMAND_SOURCE, ownedWorkbenchEffectsCommandSource())
  assert.deepEqual(JSON.parse(files.get('package.json')!.toString('utf8')), OWNED_WORKBENCH_EFFECTS_MANIFEST)
  assert.deepEqual([...files.keys()].sort(), ['assets/owned-target.html', 'package.json', 'show.js'])
  assert.equal(OWNED_WORKBENCH_EFFECTS_RECEIVER_BASENAME, 'owned-target.html')
  assert.equal(files.get('assets/owned-target.html')?.toString('utf8'), OWNED_WORKBENCH_EFFECTS_RECEIVER_HTML)
})

test('receiver provides a local editable field with the fixed known selection', () => {
  assert.match(OWNED_WORKBENCH_EFFECTS_RECEIVER_HTML, /Content-Security-Policy/)
  assert.match(OWNED_WORKBENCH_EFFECTS_RECEIVER_HTML, /default-src 'none'/)
  const field = OWNED_WORKBENCH_EFFECTS_RECEIVER_HTML.match(/<textarea\b[^>]*>/)?.[0]
  assert.ok(field)
  assert.match(field, /id="owned-target" aria-label="Owned Test Document"/)
  assert.doesNotMatch(field, /\s(?:readonly|disabled)\b/i)
  assert.match(OWNED_WORKBENCH_EFFECTS_RECEIVER_HTML, /Before \[Owned Selected Text 李\] After/)
  assert.doesNotMatch(OWNED_WORKBENCH_EFFECTS_RECEIVER_HTML, /<script\b|\bsrc\s*=|\bhref\s*=|contenteditable/i)
  assert.equal(OWNED_WORKBENCH_EFFECTS_RECEIVER_INITIAL_VALUE, 'Before [Owned Selected Text 李] After')
  assert.equal(OWNED_WORKBENCH_EFFECTS_RECEIVER_INITIAL_VALUE.slice(
    OWNED_WORKBENCH_EFFECTS_RECEIVER_SELECTION.start,
    OWNED_WORKBENCH_EFFECTS_RECEIVER_SELECTION.end,
  ), OWNED_WORKBENCH_EFFECTS_SELECTED_TEXT)
  assert.equal(OWNED_WORKBENCH_EFFECTS_SELECTED_TEXT, 'Owned Selected Text 李')
})

test('paste guard allows only the five canonical text requests for the exact omitted-mode fixture candidate', () => {
  const fixture = LAUNCHER_OWNED_WORKBENCH_EFFECTS_FIXTURE
  const candidate: Candidate = { extensionId: fixture.extensionId, command: fixture.command, digest: fixture.digest }
  assert.deepEqual(OWNED_WORKBENCH_EFFECTS_CASES.map(item => item.text), [
    'Owned Current Paste 李',
    'Owned Legacy Paste 李',
    'Owned Direct Paste 李',
    '42',
    OWNED_WORKBENCH_EFFECTS_FINAL_TEXT,
  ])
  assert.deepEqual(OWNED_WORKBENCH_EFFECTS_CASES.map(({ api, input }) => [api, input]), [
    ['Action.Paste', 'Owned Current Paste 李'],
    ['PasteAction', 'Owned Legacy Paste 李'],
    ['Clipboard.paste(text)', 'Owned Direct Paste 李'],
    ['Clipboard.paste(number)', 42],
    ['pasteText(text)', OWNED_WORKBENCH_EFFECTS_FINAL_TEXT],
  ])
  for (const item of OWNED_WORKBENCH_EFFECTS_CASES) {
    const request: UserRaycastClipboardWrite = { kind: 'copy', content: { text: item.text }, concealed: false }
    assert.equal(isOwnedWorkbenchEffectsPasteRequest(candidate, request), true, item.id)
  }

  for (const wrong of [
    { ...candidate, extensionId: 'other' },
    { ...candidate, command: 'other' },
    { ...candidate, digest: '0'.repeat(64) },
    { ...candidate, mode: 'no-view' as const },
  ]) assert.equal(isOwnedWorkbenchEffectsPasteRequest(wrong, { kind: 'copy', content: { text: OWNED_WORKBENCH_EFFECTS_FINAL_TEXT }, concealed: false }), false)

  let getterCalls = 0
  const accessor = Object.defineProperty({}, 'text', { enumerable: true, get() { getterCalls++; return OWNED_WORKBENCH_EFFECTS_FINAL_TEXT } })
  const invalid: unknown[] = [
    { kind: 'clear' },
    { kind: 'copy', content: { text: OWNED_WORKBENCH_EFFECTS_FINAL_TEXT }, concealed: true },
    { kind: 'copy', content: { text: OWNED_WORKBENCH_EFFECTS_FINAL_TEXT, html: '<p>extra</p>' }, concealed: false },
    { kind: 'copy', content: { file: '/tmp/owned-target.txt' }, concealed: false },
    { kind: 'copy', content: { text: OWNED_WORKBENCH_EFFECTS_FINAL_TEXT, extra: true }, concealed: false },
    { kind: 'copy', content: { text: OWNED_WORKBENCH_EFFECTS_FINAL_TEXT }, concealed: false, extra: true },
    { kind: 'paste', clipboard: { kind: 'copy', content: { text: OWNED_WORKBENCH_EFFECTS_FINAL_TEXT }, concealed: false } },
    { kind: 'copy', content: accessor, concealed: false },
    { kind: 'copy', content: { text: 'Owned Selected Text 李' }, concealed: false },
  ]
  for (const request of invalid) assert.equal(isOwnedWorkbenchEffectsPasteRequest(candidate, request as UserRaycastClipboardWrite), false)
  assert.equal(getterCalls, 0)
  assert.equal(isOwnedWorkbenchEffectsSelection(candidate, OWNED_WORKBENCH_EFFECTS_SELECTED_TEXT), true)
  assert.equal(isOwnedWorkbenchEffectsSelection(candidate, 'Other Selected Text 李'), false)
  assert.equal(isOwnedWorkbenchEffectsSelection({ ...candidate, digest: '0'.repeat(64) }, OWNED_WORKBENCH_EFFECTS_SELECTED_TEXT), false)
})

function asElement(value: unknown): SceneElement {
  assert.ok(value && typeof value === 'object' && 'type' in value && 'props' in value)
  const element = value as { type: unknown; props: unknown }
  assert.ok(element.props && typeof element.props === 'object')
  return value as SceneElement
}

type HarnessOptions = { selectedValue?: unknown; deferPasteText?: string }
function renderCommand(options: HarnessOptions = {}) {
  const pasteInputs: unknown[] = [], callbackInputs: unknown[] = []
  let selectionReads = 0
  const stateCells: unknown[] = []
  let markPasteStarted: () => void = () => {}
  let resolvePasteAck: () => void = () => {}
  const pasteStarted = new Promise<void>(resolve => { markPasteStarted = resolve })
  const pasteAck = new Promise<void>(resolve => { resolvePasteAck = resolve })
  const listItem = Symbol('List.Item'), pasteAction = Symbol('Action.Paste')
  const List = { Item: listItem }
  const Action = { Paste: pasteAction }
  const fakePaste = async (value: unknown): Promise<void> => {
    pasteInputs.push(value)
    if (options.deferPasteText !== undefined && value === options.deferPasteText) {
      markPasteStarted()
      await pasteAck
    }
  }
  const createElement = (type: unknown, props?: Record<string, unknown> | null, ...children: unknown[]): SceneElement => {
    const actualProps: Record<string, unknown> = { ...(props ?? {}) }
    if (children.length === 1) actualProps.children = children[0]
    else if (children.length > 1) actualProps.children = children
    if (type === pasteAction) {
      const content = actualProps.content
      actualProps.onAction = async (): Promise<void> => {
        await fakePaste(content)
        const callback = actualProps.onPaste
        if (typeof callback === 'function') {
          callbackInputs.push(content)
          await (callback as (value: unknown) => unknown)(content)
        }
      }
    }
    return { type, props: actualProps }
  }
  const React = {
    createElement,
    useState<T>(initial: T): [T, StateSetter<T>] {
      const index = stateCells.length
      stateCells.push(initial)
      const set: StateSetter<T> = value => {
        const previous = stateCells[index] as T
        stateCells[index] = typeof value === 'function' ? (value as (before: T) => T)(previous) : value
      }
      return [stateCells[index] as T, set]
    },
  }
  const api = {
    List,
    ActionPanel: Symbol('ActionPanel'),
    Action,
    PasteAction: pasteAction,
    Clipboard: { paste: fakePaste },
    pasteText: fakePaste,
    getSelectedText: async (): Promise<unknown> => {
      selectionReads++
      return Object.hasOwn(options, 'selectedValue') ? options.selectedValue : OWNED_WORKBENCH_EFFECTS_SELECTED_TEXT
    },
  }
  const exports: { default?: unknown } = {}
  const requireMock = (specifier: string): unknown => {
    if (specifier === 'react') return React
    if (specifier === '@raycast/api') return api
    throw new Error(`Unexpected module import: ${specifier}`)
  }
  runInNewContext(ownedWorkbenchEffectsCommandSource(), { require: requireMock, exports })
  assert.equal(typeof exports.default, 'function')
  const render = exports.default as () => unknown
  const tree = asElement(render())
  return {
    tree, stateCells, pasteInputs, callbackInputs, get selectionReads() { return selectionReads },
    pasteStarted, acknowledgePaste: () => resolvePasteAck(), listItem, pasteAction,
  }
}

function rowsFor(harness: ReturnType<typeof renderCommand>): Map<string, SceneElement> {
  const children = harness.tree.props.children
  assert.ok(Array.isArray(children))
  const rows = new Map<string, SceneElement>()
  for (const child of children) {
    const row = asElement(child)
    if (typeof row.props.id === 'string') rows.set(row.props.id, row)
  }
  return rows
}

function rowAction(row: SceneElement): SceneElement {
  const panel = asElement(row.props.actions)
  assert.ok(!Array.isArray(panel.props.children), 'Each proof row has one action')
  return asElement(panel.props.children)
}

async function invoke(row: SceneElement): Promise<void> {
  const action = rowAction(row), callback = action.props.onAction
  assert.equal(typeof callback, 'function')
  await (callback as () => Promise<void>)()
}

test('each paste and selection row stays inert until its one action succeeds with the expected value', async () => {
  const harness = renderCommand()
  const rows = rowsFor(harness)
  assert.equal(harness.pasteInputs.length, 0)
  assert.equal(harness.selectionReads, 0)
  assert.equal(rows.size, OWNED_WORKBENCH_EFFECTS_CASES.length + 2)

  for (const item of OWNED_WORKBENCH_EFFECTS_CASES) {
    const row = rows.get(item.id)
    assert.ok(row)
    assert.equal(row.props.title, item.title)
    assert.equal(row.props.subtitle, item.readyStatus)
    await invoke(row)
    const statuses = harness.stateCells[0] as Record<string, unknown>
    assert.equal(statuses[item.id], item.successStatus)
  }
  assert.deepEqual(harness.pasteInputs, OWNED_WORKBENCH_EFFECTS_CASES.map(item => item.input))
  assert.deepEqual(harness.callbackInputs, [OWNED_WORKBENCH_EFFECTS_CASES[0]?.text, OWNED_WORKBENCH_EFFECTS_CASES[1]?.text])

  const selectedRow = rows.get(OWNED_WORKBENCH_EFFECTS_SELECTION_CASE.id)
  assert.ok(selectedRow)
  assert.equal(selectedRow.props.title, OWNED_WORKBENCH_EFFECTS_SELECTION_CASE.title)
  assert.equal(selectedRow.props.subtitle, OWNED_WORKBENCH_EFFECTS_SELECTION_CASE.readyStatus)
  await invoke(selectedRow)
  assert.equal(harness.selectionReads, 1)
  const statuses = harness.stateCells[0] as Record<string, unknown>
  assert.equal(statuses[OWNED_WORKBENCH_EFFECTS_SELECTION_CASE.id], OWNED_WORKBENCH_EFFECTS_SELECTION_CASE.successStatus)
})

test('paste action status waits for the public onPaste acknowledgement and selected text must match exactly', async () => {
  const current = OWNED_WORKBENCH_EFFECTS_CASES[0]
  assert.ok(current)
  const harness = renderCommand({ deferPasteText: current.input as string })
  const row = rowsFor(harness).get(current.id)
  assert.ok(row)
  const pending = invoke(row)
  await harness.pasteStarted
  assert.deepEqual(harness.callbackInputs, [])
  assert.equal((harness.stateCells[0] as Record<string, unknown>)[current.id], current.readyStatus)
  harness.acknowledgePaste()
  await pending
  assert.deepEqual(harness.callbackInputs, [current.text])
  assert.equal((harness.stateCells[0] as Record<string, unknown>)[current.id], current.successStatus)

  const direct = OWNED_WORKBENCH_EFFECTS_CASES[2]
  assert.ok(direct)
  const directHarness = renderCommand({ deferPasteText: direct.input as string })
  const directRow = rowsFor(directHarness).get(direct.id)
  assert.ok(directRow)
  const directPending = invoke(directRow)
  await directHarness.pasteStarted
  assert.equal((directHarness.stateCells[0] as Record<string, unknown>)[direct.id], direct.readyStatus)
  directHarness.acknowledgePaste()
  await directPending
  assert.equal((directHarness.stateCells[0] as Record<string, unknown>)[direct.id], direct.successStatus)

  const invalidSelection = renderCommand({ selectedValue: 'Other Selected Text 李' })
  const selectedRow = rowsFor(invalidSelection).get(OWNED_WORKBENCH_EFFECTS_SELECTION_CASE.id)
  assert.ok(selectedRow)
  await assert.rejects(invoke(selectedRow), /selected text did not match/i)
  assert.equal((invalidSelection.stateCells[0] as Record<string, unknown>)[OWNED_WORKBENCH_EFFECTS_SELECTION_CASE.id], OWNED_WORKBENCH_EFFECTS_SELECTION_CASE.readyStatus)
})
