import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import { test } from 'node:test'
import { digestFiles } from '../src/user-raycast-bundle-files.ts'
import type { UserRaycastClipboardWrite } from '../src/user-raycast-clipboard-write.ts'
import type { UserRaycastCandidate } from '../src/user-raycast-install.ts'
import {
  LAUNCHER_OWNED_EXTERNAL_EFFECTS_FIXTURE,
  OWNED_EXTERNAL_EFFECTS_PASTE_CASE,
  OWNED_EXTERNAL_EFFECTS_PASTE_TEXT,
  OWNED_EXTERNAL_EFFECTS_SELECTION_CASE,
  OWNED_EXTERNAL_EFFECTS_SELECTED_TEXT,
  isOwnedExternalEffectsPasteRequest,
  isOwnedExternalEffectsSelection,
  ownedExternalEffectsCommandSource,
  ownedExternalEffectsFixtureDigest,
  ownedExternalEffectsFixtureFiles,
} from '../scripts/raycast-owned-external-effects-scene.mjs'

type Candidate = Pick<UserRaycastCandidate, 'extensionId' | 'command' | 'digest' | 'mode'>
type SceneElement = { type: unknown; props: Record<string, unknown> }
type StateSetter<T> = (value: T | ((previous: T) => T)) => void

test('external effects fixture binds exactly one view command to its canonical digest', () => {
  const fixture = LAUNCHER_OWNED_EXTERNAL_EFFECTS_FIXTURE
  const files = ownedExternalEffectsFixtureFiles()
  assert.deepEqual({ extensionId: fixture.extensionId, command: fixture.command, mode: fixture.mode }, {
    extensionId: 'owned-external-effects-proof', command: 'show', mode: 'view',
  })
  assert.equal(fixture.digest, ownedExternalEffectsFixtureDigest())
  assert.equal(fixture.digest, digestFiles(files))
  assert.deepEqual([...files.keys()].sort(), ['package.json', 'show.js'])
  assert.deepEqual(JSON.parse(files.get('package.json')!.toString('utf8')), {
    name: 'owned-external-effects-proof',
    title: 'Owned External Effects Proof',
    author: 'Fixture Author',
    commands: [{ name: 'show', title: 'Show External Effects Proof', mode: 'view' }],
  })
  assert.equal(ownedExternalEffectsCommandSource(), files.get('show.js')?.toString('utf8'))
  assert.equal(OWNED_EXTERNAL_EFFECTS_SELECTED_TEXT, 'Owned External Selected Text 李')
  assert.equal(OWNED_EXTERNAL_EFFECTS_PASTE_TEXT, 'TockLauncher External Paste Check Complete 李')
  assert.deepEqual(OWNED_EXTERNAL_EFFECTS_SELECTION_CASE, {
    id: 'read-external-selected-text',
    title: 'Read External Selected Text',
    actionTitle: 'Read Selected Text',
    readyStatus: 'External Selection Ready',
    successStatus: 'External Selected Text Matched',
    api: 'getSelectedText()',
    text: OWNED_EXTERNAL_EFFECTS_SELECTED_TEXT,
    kind: 'selection',
  })
  assert.deepEqual(OWNED_EXTERNAL_EFFECTS_PASTE_CASE, {
    id: 'external-paste',
    title: 'External Clipboard Paste',
    actionTitle: 'Paste External Text',
    readyStatus: 'External Paste Ready',
    successStatus: 'External Paste Succeeded',
    api: 'Action.Paste',
    input: OWNED_EXTERNAL_EFFECTS_PASTE_TEXT,
    text: OWNED_EXTERNAL_EFFECTS_PASTE_TEXT,
    kind: 'paste',
  })
})

test('paste guard permits only the fixed plain-text copy request for the exact omitted-mode candidate', () => {
  const fixture = LAUNCHER_OWNED_EXTERNAL_EFFECTS_FIXTURE
  const candidate: Candidate = { extensionId: fixture.extensionId, command: fixture.command, digest: fixture.digest }
  const request: UserRaycastClipboardWrite = {
    kind: 'copy', content: { text: OWNED_EXTERNAL_EFFECTS_PASTE_TEXT }, concealed: false,
  }
  assert.equal(isOwnedExternalEffectsPasteRequest(candidate, request), true)

  for (const wrong of [
    { ...candidate, extensionId: 'other' },
    { ...candidate, command: 'other' },
    { ...candidate, digest: '0'.repeat(64) },
    { ...candidate, mode: 'view' as const },
  ]) assert.equal(isOwnedExternalEffectsPasteRequest(wrong, request), false)

  let getterCalls = 0
  const accessor = Object.defineProperty({}, 'text', {
    enumerable: true,
    get() { getterCalls++; return OWNED_EXTERNAL_EFFECTS_PASTE_TEXT },
  })
  const invalid: unknown[] = [
    { kind: 'clear' },
    { kind: 'copy', content: { text: OWNED_EXTERNAL_EFFECTS_PASTE_TEXT }, concealed: true },
    { kind: 'copy', content: { text: OWNED_EXTERNAL_EFFECTS_PASTE_TEXT, html: '<p>extra</p>' }, concealed: false },
    { kind: 'copy', content: { text: OWNED_EXTERNAL_EFFECTS_PASTE_TEXT, file: '/tmp/foreign.txt' }, concealed: false },
    { kind: 'copy', content: { text: OWNED_EXTERNAL_EFFECTS_PASTE_TEXT }, concealed: false, extra: true },
    { kind: 'paste', clipboard: request },
    { kind: 'copy', content: accessor, concealed: false },
    { kind: 'copy', content: { text: 'another value' }, concealed: false },
  ]
  for (const value of invalid) assert.equal(isOwnedExternalEffectsPasteRequest(candidate, value as UserRaycastClipboardWrite), false)
  assert.equal(getterCalls, 0)
  assert.equal(isOwnedExternalEffectsSelection(candidate, OWNED_EXTERNAL_EFFECTS_SELECTED_TEXT), true)
  assert.equal(isOwnedExternalEffectsSelection(candidate, 'Other Selected Text 李'), false)
  assert.equal(isOwnedExternalEffectsSelection({ ...candidate, digest: '0'.repeat(64) }, OWNED_EXTERNAL_EFFECTS_SELECTED_TEXT), false)
})

function asElement(value: unknown): SceneElement {
  assert.ok(value && typeof value === 'object' && 'type' in value && 'props' in value)
  const element = value as { type: unknown; props: unknown }
  assert.ok(element.props && typeof element.props === 'object')
  return value as SceneElement
}

function renderCommand(selectedValue: unknown = OWNED_EXTERNAL_EFFECTS_SELECTED_TEXT) {
  const stateCells: unknown[] = []
  let selectionReads = 0
  const listItem = Symbol('List.Item'), pasteAction = Symbol('Action.Paste')
  const List = { Item: listItem }
  const Action = { Paste: pasteAction }
  const createElement = (type: unknown, props?: Record<string, unknown> | null, ...children: unknown[]): SceneElement => {
    const actualProps: Record<string, unknown> = { ...(props ?? {}) }
    if (children.length === 1) actualProps.children = children[0]
    else if (children.length > 1) actualProps.children = children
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
    getSelectedText: async (): Promise<unknown> => {
      selectionReads++
      return selectedValue
    },
  }
  const exports: { default?: unknown } = {}
  const requireMock = (specifier: string): unknown => {
    if (specifier === 'react') return React
    if (specifier === '@raycast/api') return api
    throw new Error(`Unexpected module import: ${specifier}`)
  }
  runInNewContext(ownedExternalEffectsCommandSource(), { require: requireMock, exports })
  assert.equal(typeof exports.default, 'function')
  const render = exports.default as () => unknown
  const tree = asElement(render())
  return { tree, stateCells, get selectionReads() { return selectionReads }, listItem, pasteAction }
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

test('command import and render are inert and expose only the two fixed action rows', () => {
  const harness = renderCommand()
  const rows = rowsFor(harness)
  assert.equal(harness.selectionReads, 0)
  assert.equal(rows.size, 2)

  const selectionRow = rows.get(OWNED_EXTERNAL_EFFECTS_SELECTION_CASE.id)
  assert.ok(selectionRow)
  assert.equal(selectionRow.props.title, OWNED_EXTERNAL_EFFECTS_SELECTION_CASE.title)
  assert.equal(selectionRow.props.subtitle, OWNED_EXTERNAL_EFFECTS_SELECTION_CASE.readyStatus)
  assert.equal(rowAction(selectionRow).props.title, OWNED_EXTERNAL_EFFECTS_SELECTION_CASE.actionTitle)

  const pasteRow = rows.get(OWNED_EXTERNAL_EFFECTS_PASTE_CASE.id)
  assert.ok(pasteRow)
  assert.equal(pasteRow.props.title, OWNED_EXTERNAL_EFFECTS_PASTE_CASE.title)
  assert.equal(pasteRow.props.subtitle, OWNED_EXTERNAL_EFFECTS_PASTE_CASE.readyStatus)
  const paste = rowAction(pasteRow)
  assert.equal(paste.type, harness.pasteAction)
  assert.equal(paste.props.title, OWNED_EXTERNAL_EFFECTS_PASTE_CASE.actionTitle)
  assert.equal(paste.props.content, OWNED_EXTERNAL_EFFECTS_PASTE_TEXT)
  assert.equal(typeof paste.props.onPaste, 'function')
})

test('selection and paste status update only after exact matching SDK values arrive', async () => {
  const wrongSelection = renderCommand('different selection')
  const wrongSelectionRow = rowsFor(wrongSelection).get(OWNED_EXTERNAL_EFFECTS_SELECTION_CASE.id)
  assert.ok(wrongSelectionRow)
  const selection = rowAction(wrongSelectionRow).props.onAction
  assert.equal(typeof selection, 'function')
  await assert.rejects((selection as () => Promise<void>)(), /selected text did not match/i)
  assert.equal(wrongSelection.selectionReads, 1)
  assert.equal((wrongSelection.stateCells[0] as Record<string, unknown>)[OWNED_EXTERNAL_EFFECTS_SELECTION_CASE.id], OWNED_EXTERNAL_EFFECTS_SELECTION_CASE.readyStatus)

  const harness = renderCommand()
  const rows = rowsFor(harness)
  const selectionRow = rows.get(OWNED_EXTERNAL_EFFECTS_SELECTION_CASE.id)
  assert.ok(selectionRow)
  const selectionHandler = rowAction(selectionRow).props.onAction
  assert.equal(typeof selectionHandler, 'function')
  await (selectionHandler as () => Promise<void>)()
  assert.equal(harness.selectionReads, 1)
  assert.equal((harness.stateCells[0] as Record<string, unknown>)[OWNED_EXTERNAL_EFFECTS_SELECTION_CASE.id], OWNED_EXTERNAL_EFFECTS_SELECTION_CASE.successStatus)

  const pasteRow = rows.get(OWNED_EXTERNAL_EFFECTS_PASTE_CASE.id)
  assert.ok(pasteRow)
  const paste = rowAction(pasteRow)
  const onPaste = paste.props.onPaste
  assert.equal(typeof onPaste, 'function')
  await assert.rejects((onPaste as (original: unknown) => Promise<void>)('unexpected text'), /original text/i)
  assert.equal((harness.stateCells[0] as Record<string, unknown>)[OWNED_EXTERNAL_EFFECTS_PASTE_CASE.id], OWNED_EXTERNAL_EFFECTS_PASTE_CASE.readyStatus)
  await (onPaste as (original: unknown) => Promise<void>)(OWNED_EXTERNAL_EFFECTS_PASTE_TEXT)
  assert.equal((harness.stateCells[0] as Record<string, unknown>)[OWNED_EXTERNAL_EFFECTS_PASTE_CASE.id], OWNED_EXTERNAL_EFFECTS_PASTE_CASE.successStatus)
})
