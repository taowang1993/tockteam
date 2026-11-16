import assert from 'node:assert/strict'
import test from 'node:test'
// @ts-expect-error The scene is a first-party JavaScript proof module; namespace import keeps the new public API observable.
import * as filePickerScene from '../scripts/raycast-owned-file-picker-proof-scene.mjs'

const originalChild = '25955:original-file-picker-child'
const replacementChild = '25956:replacement-command-child'
const owner = { pid: 500, executable: '/private/owned/electron', windowId: 11, webContentsId: 12 }
const flags = { canChooseFiles: true, canChooseDirectories: false, showsHiddenFiles: false, allowsMultipleSelection: false }
const snapshot = (patch: Record<string, unknown> = {}) => ({
  observationId: 7, panelObserved: false, parentListedInAppWindows: true, parentVisible: true, parentKey: true,
  parentSheetCount: 0, panelVisible: false, panelAttached: false, panelListedByParent: false, panelHasParent: false,
  panelIsAttachedSheet: false, panelKey: false, differentSheetPresent: false, flags: null, ...patch,
})
const pendingSheet = () => snapshot({ panelObserved: true, panelVisible: true, panelAttached: true, panelListedByParent: true,
  panelHasParent: true, panelIsAttachedSheet: true, panelKey: true, parentKey: false, parentSheetCount: 1,
  flags })
const detachedSheet = () => snapshot({ panelObserved: true, flags })
const hiddenAttachedSheet = () => snapshot({ panelObserved: true, panelVisible: false, panelAttached: true,
  panelListedByParent: true, panelHasParent: true, panelIsAttachedSheet: true, panelKey: false,
  parentKey: false, parentSheetCount: 1, flags })

function ownerResult(snap: Record<string, unknown>, patch: Record<string, unknown> = {}) {
  return { succeeded: true, ...owner, ownerDestroyed: false, snapshot: snap, ...patch }
}

function setup(options: {
  kind: 'owner-close' | 'replacement'
  observe: (operation: string, read: number) => Promise<Record<string, unknown>> | Record<string, unknown>
  interrupt?: (signal: AbortSignal) => Promise<Record<string, unknown>> | Record<string, unknown>
  activeChildren?: () => string[]
  signal?: AbortSignal
  waitMs?: number
}) {
  const operations: string[] = [], phases: string[] = [], clickTargets: unknown[] = []
  let reads = 0, interrupts = 0
  const page = {
    getByRole: (role: string, matching: unknown) => {
      assert.equal(role, 'button')
      assert.deepEqual(matching, { name: 'Files Only', exact: true })
      return { click: async () => { clickTargets.push(matching) } }
    },
  }
  const activeChildren = options.activeChildren ?? (() => reads < 2 ? [originalChild] : options.kind === 'owner-close' ? [] : [replacementChild])
  const run = () => filePickerScene.runOwnedFilePickerInterruptionProof({
    kind: options.kind,
    page,
    phase: (value: string) => phases.push(value),
    activeChildren,
    signal: options.signal ?? new AbortController().signal,
    expectedOwner: owner,
    waitMs: options.waitMs ?? 1000,
    observe: async (operation: string) => {
      operations.push(operation)
      if (operation === 'read') reads++
      const value = await options.observe(operation, reads)
      if (operation === 'release') {
        const snapshotValue = value.snapshot as Record<string, unknown>
        value.snapshot = { ...snapshotValue, released: true }
      }
      return value
    },
    interrupt: async (signal: AbortSignal) => { interrupts++; return options.interrupt ? await options.interrupt(signal) : {
      succeeded: true, kind: options.kind, interruptionRequested: true, ...owner,
    } },
  })
  return { run, operations, phases, clickTargets, activeChildren, clicks: () => clickTargets.length, interrupts: () => interrupts }
}

function successfulObserver(options: { kind: 'owner-close' | 'replacement'; finalSnapshot?: Record<string, unknown>; finalOwnerDestroyed?: boolean }) {
  const final = () => ({ ...detachedSheet(), ...(options.kind === 'owner-close' ? { parentVisible: false, parentKey: false } : {}) })
  return (operation: string, read: number) => {
    if (operation === 'arm') return ownerResult(snapshot())
    if (operation === 'release') return ownerResult(final(), { ownerDestroyed: options.kind === 'owner-close' })
    if (read === 1) return ownerResult(pendingSheet())
    return ownerResult(options.finalSnapshot ?? final(), { ownerDestroyed: options.finalOwnerDestroyed ?? options.kind === 'owner-close' })
  }
}

async function rejectedEvidence(run: () => Promise<unknown>) {
  let caught: unknown
  try { await run() } catch (error) { caught = error }
  assert.ok(caught instanceof Error, 'An invalid native interruption observation must reject')
  const evidence = (caught as Error & { filePickerInterruptionEvidence?: Record<string, any> }).filePickerInterruptionEvidence
  assert.ok(evidence, 'Rejected native interruption proof must retain its evidence')
  assert.equal(evidence.checksPassed, false)
  assert.equal(evidence.completeFilePickerAcceptance, false)
  assert.equal(evidence.runnerSelectedFiles, false)
  return { caught, evidence }
}

for (const kind of ['owner-close', 'replacement'] as const) {
  test(`owned FilePicker ${kind} interruption requires the original native sheet to detach`, async () => {
    const proof = setup({ kind, observe: successfulObserver({ kind }) })
    const evidence = await proof.run()
    assert.equal(evidence.checksPassed, true)
    assert.equal(evidence.kind, kind)
    assert.equal(evidence.nativeSheetObserved, true)
    assert.equal(evidence.originalNativeSheetDetached, true)
    assert.equal(evidence.originalChildRetired, true)
    assert.deepEqual(proof.operations, ['arm', 'read', 'read', 'release'])
    assert.equal(proof.clicks(), 1)
    assert.equal(proof.interrupts(), 1)
    assert.equal(evidence.observations[0].value.snapshot.observationId, 7)
    assert.equal(evidence.observations.at(-1).value.snapshot.released, true)
    if (kind === 'owner-close') {
      assert.equal(evidence.ownerDestroyedObserved, true)
      assert.deepEqual(proof.activeChildren(), [])
      assert.equal(evidence.replacementChildObserved, false)
      assert.deepEqual(evidence.replacementChildren, [])
    } else {
      assert.equal(evidence.ownerDestroyedObserved, false)
      assert.equal(evidence.replacementChildObserved, true)
      assert.deepEqual(evidence.replacementChildren, [replacementChild])
      assert.deepEqual(proof.activeChildren(), [replacementChild])
    }
    assert.equal(evidence.completeFilePickerAcceptance, false)
    assert.equal(evidence.runnerSelectedFiles, false)
  })
}

test('owned FilePicker interruption releases a mismatched arm before clicking', async () => {
  const proof = setup({ kind: 'owner-close', observe: operation => operation === 'arm'
    ? ownerResult(snapshot(), { windowId: 99 })
    : ownerResult(snapshot()) })
  const { evidence } = await rejectedEvidence(proof.run)
  assert.equal(proof.clicks(), 0)
  assert.equal(proof.interrupts(), 0)
  assert.deepEqual(proof.operations, ['arm', 'release'])
  assert.equal(evidence.observations[0].operation, 'arm')
  assert.equal(evidence.observations[0].value.windowId, 99, 'Raw mismatched arm evidence is retained before rejection')
  assert.equal(evidence.observations.at(-1).value.snapshot.released, true)
})

test('owned FilePicker interruption cannot pass while the original sheet is hidden but attached', async () => {
  const proof = setup({ kind: 'owner-close', waitMs: 12, observe: (operation, read) => {
    if (operation === 'arm') return ownerResult(snapshot())
    if (operation === 'release') return ownerResult(detachedSheet(), { ownerDestroyed: true })
    return ownerResult(read === 1 ? pendingSheet() : hiddenAttachedSheet(), { ownerDestroyed: read > 1 })
  } })
  const { evidence } = await rejectedEvidence(proof.run)
  assert.equal(proof.clicks(), 1)
  assert.equal(proof.interrupts(), 1)
  assert.equal(evidence.nativeSheetObserved, true)
  assert.equal(evidence.originalNativeSheetDetached, false)
  assert.equal(proof.operations.at(-1), 'release')
  assert.equal(evidence.observations.at(-1).value.snapshot.released, true)
})

test('owned FilePicker replacement cannot pass until the original child retires', async () => {
  const proof = setup({ kind: 'replacement', waitMs: 12, activeChildren: () => [originalChild],
    observe: successfulObserver({ kind: 'replacement' }) })
  const { evidence } = await rejectedEvidence(proof.run)
  assert.equal(evidence.nativeSheetObserved, true)
  assert.equal(evidence.originalNativeSheetDetached, true)
  assert.equal(evidence.originalChildRetired, false)
  assert.equal(evidence.replacementChildObserved, false)
  assert.equal(proof.operations.at(-1), 'release')
  assert.equal(evidence.observations.at(-1).value.snapshot.released, true)
})

test('owned FilePicker interruption releases on owner and observation identity drift', async () => {
  for (const drift of [{ windowId: 99 }, { snapshot: { ...pendingSheet(), observationId: 8 } }]) {
    const proof = setup({ kind: 'replacement', observe: (operation, read) => {
      if (operation === 'arm') return ownerResult(snapshot())
      if (operation === 'release') return ownerResult(detachedSheet())
      return ownerResult(pendingSheet(), read === 1 ? drift : {})
    } })
    const { evidence } = await rejectedEvidence(proof.run)
    assert.equal(proof.clicks(), 1)
    assert.equal(proof.operations.at(-1), 'release')
    assert.equal(evidence.observations.some((row: any) => row.operation === 'read'), true)
    assert.equal(evidence.observations.at(-1).value.snapshot.released, true)
  }
})

test('owned FilePicker interruption releases its observer after cancellation', async () => {
  const controller = new AbortController()
  const proof = setup({ kind: 'replacement', signal: controller.signal,
    observe: successfulObserver({ kind: 'replacement' }),
    interrupt: () => {
      controller.abort(Error('operator canceled interruption check'))
      return { succeeded: true, kind: 'replacement', interruptionRequested: true, ...owner }
    } })
  const { evidence } = await rejectedEvidence(proof.run)
  assert.equal(proof.clicks(), 1)
  assert.equal(proof.interrupts(), 1)
  assert.deepEqual(proof.operations, ['arm', 'read', 'release'])
  assert.equal(evidence.observations.at(-1).operation, 'release')
  assert.equal(evidence.observations.at(-1).value.snapshot.released, true)
})

test('owned FilePicker interruption rejects a late action receipt and still releases its observer', async t => {
  let now = 1000
  t.mock.method(Date, 'now', () => now)
  const proof = setup({ kind: 'replacement', waitMs: 20,
    observe: successfulObserver({ kind: 'replacement' }),
    interrupt: () => {
      now += 30
      return { succeeded: true, kind: 'replacement', interruptionRequested: true, ...owner }
    } })
  const { caught, evidence } = await rejectedEvidence(proof.run)
  assert.match(String(caught), /bound|deadline|time/u)
  assert.equal(proof.interrupts(), 1)
  assert.equal(evidence.originalNativeSheetDetached, false)
  assert.equal(proof.operations.at(-1), 'release')
  assert.equal(evidence.observations.at(-1).value.snapshot.released, true)
})

test('owned FilePicker interruption times out a non-settling action and releases the original observer', async () => {
  let finish!: (value: Record<string, unknown>) => void
  let requestSignal: AbortSignal | undefined
  const stalled = new Promise<Record<string, unknown>>(resolve => { finish = resolve })
  const proof = setup({ kind: 'replacement', waitMs: 20,
    observe: successfulObserver({ kind: 'replacement' }),
    interrupt: signal => { requestSignal = signal; return stalled } })
  const running = proof.run()
  let watchdog: NodeJS.Timeout | undefined
  try {
    const outcome = await Promise.race([
      rejectedEvidence(() => running),
      new Promise<'stalled'>(resolve => { watchdog = setTimeout(() => resolve('stalled'), 250) }),
    ])
    assert.notEqual(outcome, 'stalled', 'A stuck action must reach observer release before the watchdog')
    assert.ok(typeof outcome === 'object' && 'evidence' in outcome)
    const { evidence } = outcome
    assert.equal(evidence.checksPassed, false)
    assert.equal(requestSignal?.aborted, true)
    assert.equal(proof.operations.at(-1), 'release')
    assert.equal(evidence.observations.at(-1).value.snapshot.released, true)
  } finally {
    clearTimeout(watchdog)
    finish({ succeeded: true, kind: 'replacement', interruptionRequested: true, ...owner })
    await running.catch(() => {})
  }
})
