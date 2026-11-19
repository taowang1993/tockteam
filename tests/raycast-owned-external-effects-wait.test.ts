import assert from 'node:assert/strict'
import { runInNewContext } from 'node:vm'
import test from 'node:test'
// @ts-expect-error First-party proof-only step waiter.
import { waitForOwnedExternalEffectsStep } from '../scripts/raycast-owned-external-effects-proof.mjs'

type StepOutcome = { sessionId: string; succeeded: boolean }
type StepStatus = { sessionId: string; text: string }
type StepSnapshot = {
  sessions: string[]
  outcomes: StepOutcome[]
  statusTexts: StepStatus[]
  receiverState: { fieldMatches: boolean }
  errors: string[]
  unrelatedCalls: number
  nativePermissionPreflightPassed: boolean
}
type PageCallback = (...args: unknown[]) => unknown
type WaitOptions = { polling?: number }
type FakePage = {
  evaluate(callback: PageCallback, argument?: unknown): Promise<unknown>
  waitForFunction(callback: PageCallback, argument?: unknown, options?: WaitOptions): Promise<void>
  waitForTimeout(milliseconds: number): Promise<void>
}
type PageMetrics = {
  evaluateCalls: number
  waitForFunctionCalls: number
  snapshotCalls: number
  pauses: number
  waitedMilliseconds: number
  applicationCalls: number
  nativeCalls: number
}

function readySnapshot(status: string, options: { receiverMatches?: boolean; succeeded?: boolean; outcomeCount?: number } = {}): StepSnapshot {
  const outcomeCount = options.outcomeCount ?? 1
  const sessions = Array.from({ length: outcomeCount }, (_, index) => `owned-session-${index + 1}`)
  const lastSessionId = sessions.at(-1) ?? 'owned-session-1'
  return {
    sessions,
    outcomes: sessions.map((sessionId, index) => ({ sessionId, succeeded: index === outcomeCount - 1 ? options.succeeded ?? true : true })),
    statusTexts: [{ sessionId: lastSessionId, text: status }],
    receiverState: { fieldMatches: options.receiverMatches ?? true },
    errors: [],
    unrelatedCalls: 0,
    nativePermissionPreflightPassed: true,
  }
}

function createFakePage(initial: StepSnapshot, afterFirstPause?: StepSnapshot): { page: FakePage; metrics: PageMetrics } {
  let current = structuredClone(initial)
  const metrics: PageMetrics = {
    evaluateCalls: 0,
    waitForFunctionCalls: 0,
    snapshotCalls: 0,
    pauses: 0,
    waitedMilliseconds: 0,
    applicationCalls: 0,
    nativeCalls: 0,
  }
  const window = {
    externalProof: {
      snapshot: async (): Promise<StepSnapshot> => {
        metrics.snapshotCalls++
        return structuredClone(current)
      },
      captureNext: (): never => { metrics.applicationCalls++; throw Error('application actions are outside this helper') },
      showResult: (): never => { metrics.applicationCalls++; throw Error('application actions are outside this helper') },
      retire: (): never => { metrics.applicationCalls++; throw Error('application actions are outside this helper') },
      finish: (): never => { metrics.applicationCalls++; throw Error('application actions are outside this helper') },
      nativePaste: (): never => { metrics.nativeCalls++; throw Error('native actions are outside this helper') },
    },
  }
  const invoke = (callback: PageCallback, argument: unknown): unknown =>
    runInNewContext(`(${callback.toString()})(argument)`, { window, argument })
  const pause = async (milliseconds: number): Promise<void> => {
    metrics.pauses++
    metrics.waitedMilliseconds += milliseconds
    if (metrics.pauses === 1 && afterFirstPause) current = structuredClone(afterFirstPause)
  }

  const page: FakePage = {
    async evaluate(callback, argument): Promise<unknown> {
      metrics.evaluateCalls++
      return await invoke(callback, argument)
    },
    async waitForFunction(callback, argument, options): Promise<void> {
      metrics.waitForFunctionCalls++
      for (let attempt = 0; attempt < 60; attempt++) {
        const result = invoke(callback, argument)
        if (result) {
          // Playwright treats the returned Promise itself as truthy; a false
          // fulfilled value does not make it poll again.
          await result
          return
        }
        await pause(options?.polling ?? 50)
      }
      throw Error('Fake waitForFunction exhausted its bounded polling window')
    },
    waitForTimeout: pause,
  }
  return { page, metrics }
}

test('waits past a pending SDK outcome until correlated status and receiver readback are ready', async () => {
  const status = 'Selection Read Succeeded'
  const pending: StepSnapshot = {
    sessions: ['owned-session-1'],
    outcomes: [],
    statusTexts: [],
    receiverState: { fieldMatches: false },
    errors: [],
    unrelatedCalls: 0,
    nativePermissionPreflightPassed: false,
  }
  const { page, metrics } = createFakePage(pending, readySnapshot(status))

  const result = await waitForOwnedExternalEffectsStep(page, 0, status) as StepSnapshot

  assert.equal(result.sessions.at(-1), 'owned-session-1')
  assert.deepEqual(result.outcomes, [{ sessionId: 'owned-session-1', succeeded: true }])
  assert.deepEqual(result.statusTexts, [{ sessionId: 'owned-session-1', text: status }])
  assert.equal(result.receiverState.fieldMatches, true)
  assert.ok(metrics.pauses >= 1)
  assert.equal(metrics.applicationCalls, 0)
  assert.equal(metrics.nativeCalls, 0)
})

test('keeps waiting when SDK status succeeded but the receiver field is not ready', async () => {
  const status = 'External Paste Succeeded'
  const { page, metrics } = createFakePage(readySnapshot(status, { receiverMatches: false, outcomeCount: 2 }), readySnapshot(status, { outcomeCount: 2 }))

  const result = await waitForOwnedExternalEffectsStep(page, 1, status) as StepSnapshot

  assert.equal(result.outcomes.at(-1)?.succeeded, true)
  assert.equal(result.statusTexts.at(-1)?.text, status)
  assert.equal(result.receiverState.fieldMatches, true)
  assert.ok(metrics.pauses >= 1)
  assert.equal(metrics.applicationCalls, 0)
  assert.equal(metrics.nativeCalls, 0)
})

test('rejects a failed SDK outcome immediately without waiting for later UI state', async () => {
  const status = 'External Paste Succeeded'
  const failed = readySnapshot(status, { receiverMatches: false, succeeded: false, outcomeCount: 2 })
  const { page, metrics } = createFakePage(failed)

  await assert.rejects(waitForOwnedExternalEffectsStep(page, 1, status), /action did not succeed|failed/i)
  assert.equal(metrics.pauses, 0)
  assert.equal(metrics.applicationCalls, 0)
  assert.equal(metrics.nativeCalls, 0)
})

test('bounds a step that never becomes ready and does not call app or native effects', async () => {
  const status = 'Selection Read Succeeded'
  const pending: StepSnapshot = {
    sessions: ['owned-session-1'],
    outcomes: [],
    statusTexts: [],
    receiverState: { fieldMatches: false },
    errors: [],
    unrelatedCalls: 0,
    nativePermissionPreflightPassed: false,
  }
  const { page, metrics } = createFakePage(pending)

  await assert.rejects(waitForOwnedExternalEffectsStep(page, 0, status), /timed out|timeout|did not complete|never reached/i)
  assert.ok(metrics.snapshotCalls < 60)
  assert.equal(metrics.applicationCalls, 0)
  assert.equal(metrics.nativeCalls, 0)
})

test('rejects an outcome belonging to an earlier session', async () => {
  const status = 'External Paste Succeeded'
  const stale = readySnapshot(status, { outcomeCount: 2 })
  stale.outcomes[1]!.sessionId = 'owned-session-1'
  const { page, metrics } = createFakePage(stale)

  await assert.rejects(waitForOwnedExternalEffectsStep(page, 1, status), /session|correlat/i)
  assert.equal(metrics.pauses, 0)
})

test('bounds a CDP evaluation that never returns', async () => {
  const pending = readySnapshot('Selection Read Succeeded')
  const { page } = createFakePage(pending)
  page.evaluate = () => new Promise<never>(() => {})
  let watchdog: ReturnType<typeof setTimeout> | undefined
  try {
    const result = await Promise.race([
      waitForOwnedExternalEffectsStep(page, 0, 'Selection Read Succeeded', 20).then(
        () => 'unexpected success', (error: unknown) => String(error)),
      new Promise<string>(resolve => { watchdog = setTimeout(() => resolve('outer watchdog expired'), 150) }),
    ])
    assert.match(result, /External action did not complete/)
  } finally { clearTimeout(watchdog) }
})
