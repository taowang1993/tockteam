import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import test from 'node:test'
// @ts-expect-error The scene is a first-party JavaScript proof module; this suite supplies simulated native readbacks.
import * as filePickerScene from '../scripts/raycast-owned-file-picker-proof-scene.mjs'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'

const workbenchRequire = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))
const { JSDOM } = workbenchRequire('jsdom')
const { getByRole, queryByRole } = workbenchRequire('@testing-library/dom')
const flush = () => new Promise(resolve => setImmediate(resolve))

const child = { pid: 101, group: 101 }
const foreignChild = { pid: 202, group: 202 }
const flags = { canChooseFiles: true, canChooseDirectories: false, showsHiddenFiles: false, allowsMultipleSelection: false }
const snapshot = (patch: Record<string, unknown> = {}) => ({
  observationId: 7, panelObserved: false, parentListedInAppWindows: true, parentVisible: true, parentKey: true,
  parentSheetCount: 0, panelVisible: false, panelAttached: false, panelListedByParent: false,
  panelHasParent: false, panelIsAttachedSheet: false, panelKey: false, differentSheetPresent: false, flags: null,
  ...patch,
})
const pendingSheet = () => snapshot({ panelObserved: true, panelVisible: true, panelAttached: true,
  panelListedByParent: true, panelHasParent: true, panelIsAttachedSheet: true, panelKey: true,
  parentSheetCount: 1, flags })
const detachedSheet = () => snapshot({ panelObserved: true, flags })
const hiddenAttachedSheet = () => snapshot({ panelObserved: true, panelVisible: false, panelAttached: true,
  panelListedByParent: true, panelHasParent: true, panelIsAttachedSheet: true, panelKey: false,
  parentSheetCount: 1, flags })

function setup(options: {
  observe: (operation: string) => Promise<Record<string, unknown>>
  staleError?: boolean
  onClick?: () => void
  activeChildren?: () => typeof child[]
  waitMs?: number
  expectedOwner?: Record<string, unknown>
}) {
  const operations: string[] = [], phases: string[] = []
  let errorVisibleCalls = 0, clicks = 0
  const page = {
    getByText: (text: string, matching: unknown) => {
      assert.equal(text, 'File selection timed out')
      assert.deepEqual(matching, { exact: true })
      return {
        isVisible: async () => options.staleError ? true : ++errorVisibleCalls > 1,
        count: async () => 1,
      }
    },
    getByRole: (role: string, matching: unknown) => {
      assert.equal(role, 'button')
      assert.deepEqual(matching, { name: 'Files Only', exact: true })
      return { click: async () => { clicks++; options.onClick?.() } }
    },
  }
  const run = () => filePickerScene.runOwnedFilePickerTimeoutProof({
    page, phase: (value: string) => phases.push(value), activeChildren: options.activeChildren ?? (() => [child]),
    signal: new AbortController().signal,
    observe: async (operation: string) => { operations.push(operation); return options.observe(operation) },
    waitMs: options.waitMs ?? 100,
    expectedOwner: options.expectedOwner,
  })
  return { run, operations, phases, clicks: () => clicks }
}

function ownerResult(operation: string, snap: Record<string, unknown>, patch: Record<string, unknown> = {}) {
  return { succeeded: true, pid: 500, executable: '/private/owned/electron', windowId: 11, webContentsId: 12,
    ownerDestroyed: false, snapshot: { ...snap, ...(operation === 'release' ? { released: true } : {}) }, ...patch }
}
async function rejectedEvidence(run: () => Promise<unknown>) {
  let caught: unknown
  try { await run() } catch (error) { caught = error }
  assert.ok(caught instanceof Error, 'The invalid timeout observation must reject')
  const evidence = (caught as Error & { filePickerTimeoutEvidence?: Record<string, unknown> }).filePickerTimeoutEvidence
  assert.ok(evidence, 'Rejected timeout proof must retain its evidence')
  assert.equal(evidence.checksPassed, false)
  assert.equal(evidence.completeFilePickerAcceptance, false)
  return { caught, evidence }
}

test('owned FilePicker timeout rejects a stale timeout message before arming or opening', async () => {
  const proof = setup({ staleError: true, observe: async operation => ownerResult(operation, snapshot()) })
  const { evidence } = await rejectedEvidence(proof.run)
  assert.equal(proof.clicks(), 0)
  assert.deepEqual(proof.operations, [])
  assert.equal(evidence.nativeSheetObserved, false)
})

test('owned FilePicker timeout cannot pass when the timeout text appears without an observed pending sheet', async t => {
  // Make the second read land on the deadline even if the real timer wakes early.
  let now = 0
  t.mock.method(Date, 'now', () => now)
  const proof = setup({
    waitMs: 30,
    observe: async operation => {
      if (operation === 'read') now += 15
      return ownerResult(operation, snapshot())
    },
  })
  const { evidence, caught } = await rejectedEvidence(proof.run)
  assert.match(caught.message, /original native file sheet was not observed pending/)
  assert.equal(proof.clicks(), 1)
  assert.deepEqual(proof.operations, ['arm', 'read', 'read', 'release'])
  assert.equal(evidence.nativeSheetObserved, false)
  assert.equal(evidence.timeoutMessageObserved, false)
  assert.equal(evidence.originalNativeSheetDetached, false)
  assert.equal((evidence.released as Record<string, unknown>).snapshot && ((evidence.released as Record<string, unknown>).snapshot as Record<string, unknown>).released, true)
})

test('owned FilePicker timeout cannot pass while the original sheet is hidden but still attached', async () => {
  let reads = 0
  const proof = setup({
    waitMs: 30,
    observe: async operation => {
      if (operation === 'arm') return ownerResult(operation, snapshot())
      if (operation === 'read' && reads++ === 0) return ownerResult(operation, pendingSheet())
      return ownerResult(operation, hiddenAttachedSheet())
    },
    activeChildren: () => reads <= 1 ? [child] : [],
  })
  const { evidence } = await rejectedEvidence(proof.run)
  assert.equal(evidence.nativeSheetObserved, true)
  assert.equal(evidence.timeoutMessageObserved, true)
  assert.equal(evidence.originalChildRetired, true)
  assert.equal(evidence.originalNativeSheetDetached, false)
  assert.equal((evidence.released as Record<string, unknown>).snapshot && ((evidence.released as Record<string, unknown>).snapshot as Record<string, unknown>).released, true)
})

test('owned FilePicker timeout rejects owner or observation identity changes', async () => {
  for (const change of [{ windowId: 99 }, { snapshot: { ...pendingSheet(), observationId: 8 } }]) {
    let reads = 0
    const proof = setup({
      waitMs: 100,
      observe: async operation => {
        if (operation === 'arm') return ownerResult(operation, snapshot())
        if (operation === 'release') return ownerResult(operation, detachedSheet())
        if (reads++ === 0) return ownerResult(operation, pendingSheet(), change)
        return ownerResult(operation, detachedSheet())
      },
    })
    const { caught, evidence } = await rejectedEvidence(proof.run)
    assert.match(String((caught as Error).message), /owner changed|identity changed/u)
    assert.equal(evidence.nativeSheetObserved, false)
    assert.equal(proof.operations.at(-1), 'release')
  }
})

test('owned FilePicker timeout releases an arm that differs from its prepared window before opening', async () => {
  const expectedOwner = { pid: 500, executable: '/private/owned/electron', windowId: 11, webContentsId: 12 }
  for (const change of [{ pid: 999 }, { executable: '/foreign/electron' }, { windowId: 99 }, { webContentsId: 99 }]) {
    const proof = setup({ expectedOwner, observe: async operation => ownerResult(operation, snapshot(), change) })
    const { evidence } = await rejectedEvidence(proof.run)
    assert.equal(proof.clicks(), 0)
    assert.deepEqual(proof.operations, ['arm', 'release'])
    const observations = evidence.observations as { operation: string, value: { snapshot: { released?: boolean } } }[]
    assert.equal(observations[1]!.operation, 'release')
    assert.equal(observations[1]!.value.snapshot.released, true)
  }
})

test('owned FilePicker timeout rejects a foreign replacement child instead of counting it as retirement', async () => {
  let reads = 0, childReads = 0
  const proof = setup({
    waitMs: 100,
    observe: async operation => {
      if (operation === 'arm') return ownerResult(operation, snapshot())
      if (operation === 'release') return ownerResult(operation, detachedSheet())
      if (reads++ === 0) return ownerResult(operation, pendingSheet())
      return ownerResult(operation, detachedSheet())
    },
    activeChildren: () => childReads++ < 2 ? [child] : [foreignChild],
  })
  const { caught, evidence } = await rejectedEvidence(proof.run)
  assert.match(String((caught as Error).message), /another command child replaced/iu)
  assert.equal(evidence.nativeSheetObserved, true)
  assert.equal(evidence.originalNativeSheetDetached, true)
  assert.equal(evidence.originalChildRetired, false)
  assert.equal(proof.operations.at(-1), 'release')
})

test('owned FilePicker timeout cancellation releases the armed observer and never passes', async () => {
  const controller = new AbortController()
  const operations: string[] = []
  const phases: string[] = []
  const page = {
    getByText: () => ({ isVisible: async () => false, count: async () => 1 }),
    getByRole: () => ({ click: async () => controller.abort(Error('operator canceled timeout check')) }),
  }
  const proof = filePickerScene.runOwnedFilePickerTimeoutProof({
    page, phase: (value: string) => phases.push(value), activeChildren: () => [child], signal: controller.signal,
    observe: async (operation: string) => { operations.push(operation); return ownerResult(operation, snapshot()) }, waitMs: 100,
  })
  const { evidence } = await rejectedEvidence(() => proof)
  assert.deepEqual(operations, ['arm', 'release'])
  assert.equal((evidence.released as Record<string, unknown>).snapshot && ((evidence.released as Record<string, unknown>).snapshot as Record<string, unknown>).released, true)
  assert.equal(evidence.checksPassed, false)
  assert.deepEqual(phases, ['file-picker-native-timeout-arming', 'file-picker-native-timeout-opening'])
})

test('timeout scene clicks the rendered FilePicker through its accessible name and observes its retired child', async t => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let listener: ((message: UserRaycastMessage) => void) | undefined
  const events: any[] = [], children = [
    { type: 'raycast-text-field', props: { id: 'files-only', title: 'Files Only', fieldKind: 'file', fieldEventId: 'files-only', value: null, fileNames: '[]', canChooseFiles: true, canChooseDirectories: false, showHiddenFiles: false, allowMultipleSelection: false, focusRequest: 0 }, children: [] },
    { type: 'raycast-text-field', props: { id: 'other-files', title: 'Other Files', fieldKind: 'file', fieldEventId: 'other-files', value: null, fileNames: '[]', canChooseFiles: true, canChooseDirectories: false, showHiddenFiles: false, allowMultipleSelection: false, focusRequest: 0 }, children: [] },
  ]
  const bridge = {
    userRaycastState: async () => ({ digest: 'a'.repeat(64), enabled: true, installed: true, hasPrevious: false }),
    userRaycastOpen: async () => listener?.({ type: 'ready', extensionId: 'timeout-fixture', sessionId: 'timeout-session', revision: 0,
      root: { type: 'root', props: { searchable: false }, children: [{ type: 'raycast-form', props: { formId: 'timeout-form' }, children }] } }),
    userRaycastClose: async () => {}, userRaycastEvent: async (event: any) => { events.push(event) },
    onUserRaycastView: (callback: (message: UserRaycastMessage) => void) => { listener = callback; return () => { listener = undefined } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {})
  document.body.append(view.element)
  t.after(() => { view.dispose(); dom.window.close() })
  await flush()
  document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="open"]')!.click()
  await flush()

  const filePicker = getByRole(document.body, 'button', { name: 'Files Only', exact: true }) as HTMLButtonElement
  assert.equal(filePicker.textContent, 'Choose Files', 'The visible caption differs from the rendered control accessible name')
  assert.equal(queryByRole(document.body, 'button', { name: 'Choose Files', exact: true }), null,
    'Visible caption text does not replace the FilePicker button accessible name')
  const clickTargets: HTMLButtonElement[] = [], operations: string[] = [], phases: string[] = []
  let reads = 0
  const page = {
    getByText: (text: string, matching: unknown) => {
      assert.equal(text, 'File selection timed out'); assert.deepEqual(matching, { exact: true })
      const matches = () => [...document.body.querySelectorAll<HTMLElement>('*')].filter(element => element.childElementCount === 0 && element.textContent === text)
      return { isVisible: async () => matches().length > 0, count: async () => matches().length }
    },
    getByRole: (role: string, matching: unknown) => {
      const target = getByRole(document.body, role, matching) as HTMLButtonElement
      return { click: async () => { clickTargets.push(target); target.click(); await flush() } }
    },
  }
  const result = await filePickerScene.runOwnedFilePickerTimeoutProof({
    page,
    phase: (value: string) => phases.push(value),
    activeChildren: () => reads < 2 ? [child] : [],
    signal: new AbortController().signal,
    observe: async (operation: string) => {
      operations.push(operation)
      if (operation === 'arm') return ownerResult(operation, snapshot())
      if (operation === 'read' && reads++ === 0) return ownerResult(operation, pendingSheet())
      if (operation === 'read') listener?.({ type: 'error', extensionId: 'timeout-fixture', sessionId: 'timeout-session', revision: 0, message: 'File selection timed out' })
      return ownerResult(operation, detachedSheet())
    },
    waitMs: 100,
  })
  assert.equal(result.checksPassed, true)
  assert.equal(result.nativeSheetObserved, true)
  assert.equal(result.originalNativeSheetDetached, true)
  assert.equal(result.originalChildRetired, true)
  assert.deepEqual(operations, ['arm', 'read', 'read', 'release'])
  assert.deepEqual(clickTargets, [filePicker], 'The timeout scene must click only the exact FilePicker control')
  assert.deepEqual(events.filter(event => event.kind === 'fileRequested').map(event => event.eventId), ['files-only'])
  assert.deepEqual(phases, ['file-picker-native-timeout-arming', 'file-picker-native-timeout-opening', 'file-picker-native-pending-observed', 'file-picker-native-timeout-waiting', 'file-picker-native-timeout-dismissed'])
})
