import assert from 'node:assert/strict'
import { PassThrough, Readable } from 'node:stream'
import { once } from 'node:events'
import { test, type TestContext } from 'node:test'
// @ts-expect-error First-party bounded stdin gate; tests use only local streams.
import { startKeyboardSessionWithApproval, waitForKeyboardSessionConsent } from '../scripts/raycast-keyboard-session-consent.mjs'

function timer() {
  let fire: (() => void) | undefined, scheduledMs = 0
  return {
    schedule(callback: () => void, delay: number) { fire = callback; scheduledMs = delay; return 1 },
    unschedule() { fire = undefined },
    run() { const callback = fire; fire = undefined; assert.ok(callback); callback() },
    get scheduledMs() { return scheduledMs },
  }
}

const nonce = 'a'.repeat(32)

test('the actual gate waits through the existing deadline and passes the same prepared fixture to the one start call', async () => {
  const input = new PassThrough(), output = new PassThrough(), outputChunks: Buffer[] = [], events: string[] = []
  output.on('data', (chunk: Buffer) => outputChunks.push(Buffer.from(chunk)))
  const clock = timer(), controller = new AbortController(), now = 10_000, deadlineAt = now + 1_200_000
  const fixtures = Object.freeze({ identity: Object.freeze({ extensionId: 'keyboard-voiceover-check', command: 'session' }) })
  let starts = 0, verifiedFixture: unknown
  const pending = startKeyboardSessionWithApproval({
    mode: 'stage-and-wait', fixtures,
    verify: (current: typeof fixtures) => { verifiedFixture = current; events.push('recheck-fixture') },
    waitForApproval: (signal: AbortSignal | undefined) => {
      events.push('ready')
      return waitForKeyboardSessionConsent({ input, output, signal, deadlineAt, now: () => now, nonce,
        schedule: clock.schedule, unschedule: clock.unschedule })
    },
    start: async (current: typeof fixtures) => { starts++; events.push('start'); assert.equal(current, fixtures); return { session: 1 } },
    signal: controller.signal,
  })
  const ready = JSON.parse(Buffer.concat(outputChunks).toString('utf8'))
  assert.deepEqual(ready, { phase: 'keyboard-session-ready-for-operator-approval', nonce,
    expiresAt: deadlineAt, remainingMs: 1_200_000, appSpawned: false })
  assert.ok(clock.scheduledMs > 120_000, 'No shorter wait limit may replace the proof deadline')
  assert.deepEqual(events, ['ready'])
  input.write(`APPROVE KEYBOARD SESSION ${nonce}\n`)
  const result = await pending
  assert.deepEqual(events, ['ready', 'recheck-fixture', 'start'])
  assert.equal(verifiedFixture, fixtures)
  assert.equal(result.fixtures, fixtures)
  assert.equal(result.session.session, 1)
  assert.equal(starts, 1)
  assert.equal('nonce' in result.approval, false)
  input.destroy(); output.destroy()
})

test('denial never invokes the same start operation', async () => {
  const input = new PassThrough(), output = new PassThrough(), clock = timer()
  let starts = 0
  const pending = startKeyboardSessionWithApproval({
    mode: 'stage-and-wait', fixtures: Object.freeze({ id: 'same-fixture' }), verify: () => assert.fail('Denied approval must not reach handoff verification'),
    waitForApproval: (signal: AbortSignal | undefined) => waitForKeyboardSessionConsent({ input, output, signal, deadlineAt: 50_000,
      now: () => 10_000, nonce, schedule: clock.schedule, unschedule: clock.unschedule }),
    start: async () => { starts++; return undefined },
  })
  input.write('NO\n')
  await assert.rejects(pending, /did not match/u)
  assert.equal(starts, 0)
  input.destroy(); output.destroy()
})

test('closed stdin at entry and an in-flight interrupt refuse before launch', async (t: TestContext) => {
  await t.test('closed at entry', async () => {
    const input = Readable.from([])
    input.resume()
    await once(input, 'end')
    const output = new PassThrough(), clock = timer()
    let starts = 0
    await assert.rejects(startKeyboardSessionWithApproval({
      mode: 'stage-and-wait', fixtures: Object.freeze({ id: 'same-fixture' }), verify: () => assert.fail('Closed stdin cannot reach handoff verification'),
      waitForApproval: (signal: AbortSignal | undefined) => waitForKeyboardSessionConsent({ input, output, signal, deadlineAt: 50_000,
        now: () => 10_000, nonce, schedule: clock.schedule, unschedule: clock.unschedule }),
      start: async () => { starts++; return undefined },
    }), /already closed/u)
    assert.equal(starts, 0)
    output.destroy()
  })
  await t.test('interrupt', async () => {
    const input = new PassThrough(), output = new PassThrough(), clock = timer(), controller = new AbortController()
    let starts = 0
    const pending = startKeyboardSessionWithApproval({
      mode: 'stage-and-wait', fixtures: Object.freeze({ id: 'same-fixture' }), verify: () => assert.fail('Interrupted approval cannot reach handoff verification'),
      waitForApproval: (signal: AbortSignal | undefined) => waitForKeyboardSessionConsent({ input, output, signal, deadlineAt: 50_000,
        now: () => 10_000, nonce, schedule: clock.schedule, unschedule: clock.unschedule }),
      start: async () => { starts++; return undefined }, signal: controller.signal,
    })
    controller.abort(new Error('operator interrupted'))
    await assert.rejects(pending, /operator interrupted/u)
    assert.equal(starts, 0)
    input.destroy(); output.destroy()
  })
})

test('deadline expiry and wrong challenge do not start the app', async (t: TestContext) => {
  for (const kind of ['wrong', 'deadline'] as const) await t.test(kind, async () => {
    const input = new PassThrough(), output = new PassThrough(), clock = timer()
    let starts = 0
    const pending = startKeyboardSessionWithApproval({
      mode: 'stage-and-wait', fixtures: Object.freeze({ id: 'same-fixture' }), verify: () => assert.fail('Invalid approval cannot reach handoff verification'),
      waitForApproval: (signal: AbortSignal | undefined) => waitForKeyboardSessionConsent({ input, output, signal, deadlineAt: 50_000,
        now: () => 10_000, nonce, schedule: clock.schedule, unschedule: clock.unschedule }),
      start: async () => { starts++; return undefined },
    })
    if (kind === 'wrong') input.write(`APPROVE KEYBOARD SESSION ${'b'.repeat(32)}\n`)
    else clock.run()
    await assert.rejects(pending)
    assert.equal(starts, 0)
    input.destroy(); output.destroy()
  })
})

test('the old upfront-approved path uses the same start callback without waiting or revalidating', async () => {
  const fixtures = Object.freeze({ id: 'existing-session' })
  let starts = 0
  const result = await startKeyboardSessionWithApproval({
    mode: 'upfront-approved', fixtures,
    verify: () => assert.fail('Legacy mode must preserve its existing validation sequence'),
    waitForApproval: async () => assert.fail('Legacy mode must not wait for a second approval'),
    start: async (current: typeof fixtures) => { starts++; assert.equal(current, fixtures); return 'legacy-started' },
  })
  assert.equal(result.session, 'legacy-started')
  assert.equal(result.fixtures, fixtures)
  assert.equal(result.approval, undefined)
  assert.equal(starts, 1)
})

test('closing the live input stream or returning a negative answer leaves the app closed', async () => {
  const input = new PassThrough(), output = new PassThrough()
  const deadlineAt = Date.now() + 60_000
  const waiting = waitForKeyboardSessionConsent({ input, output, deadlineAt, nonce })
  const closed = assert.rejects(waiting, /input closed/u)
  input.destroy()
  await closed
  assert.equal(input.listenerCount('data'), 0)
  output.destroy()
  await assert.rejects(startKeyboardSessionWithApproval({
    mode: 'stage-and-wait', fixtures: {},
    waitForApproval: async () => ({ approved: false }),
    verify: () => assert.fail('A negative answer must finish before verification'),
    start: () => assert.fail('A negative answer must finish before launch'),
  }), /affirmative approval/u)
})
