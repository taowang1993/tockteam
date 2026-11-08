import assert from 'node:assert/strict'
import { test } from 'node:test'
import { observeSavedMenuLiveWindow } from './saved-menu-fixed-live-window-01.mjs'

test('starts at the first Main turn and samples through the anchored deadline after a later large gap', async () => {
  let clock = 1000, user = 10_000, system = 2_000, delayIndex = 0
  const calls = [], requestedDelays = []
  const result = await observeSavedMenuLiveWindow({
    publishedAt: 1000,
    now() { calls.push('now'); return clock },
    async nextTurn() { calls.push('nextTurn'); clock += 1; user += 100; system += 20 },
    async delay(ms) {
      calls.push('delay')
      requestedDelays.push(ms)
      assert.ok(ms >= 1 && ms <= 8)
      clock += delayIndex++ === 0 ? 25 : ms
      user += 50 * (delayIndex === 1 ? 25 : ms)
      system += 10 * (delayIndex === 1 ? 25 : ms)
    },
    sampleCpu() { calls.push('cpu'); return { user, system } },
    ensureCurrent() { calls.push('current') },
    durationMs: 50,
    stepMs: 8,
  })

  assert.deepEqual(calls.slice(0, 4), ['current', 'now', 'cpu', 'nextTurn'])
  assert.deepEqual(requestedDelays, [8, 8, 8, 8])
  assert.equal(result.firstTickMs, 1)
  assert.equal(result.firstTickCpuMs, 0.12)
  assert.equal(result.windowElapsedMs, 50)
  assert.equal(result.windowCpuMs, 3.06)
  assert.equal(result.callbackCount, 5)
  assert.deepEqual(result.maxPostPublicationGap, { startMs: 1, endMs: 26, durationMs: 25 })
  assert.deepEqual(result.maxLaterGap, { startMs: 1, endMs: 26, durationMs: 25 })
})

test('includes the synchronous pre-sample interval in a slow first-callback gap', async () => {
  let clock = 100.2, user = 50_000, system = 25_000
  const result = await observeSavedMenuLiveWindow({
    publishedAt: 100,
    now: () => clock,
    async nextTurn() { clock = 650; user += 5_000; system += 2_000 },
    async delay() { throw new Error('The first callback already crossed the fixed deadline') },
    sampleCpu: () => ({ user, system }),
    ensureCurrent: () => true,
  })

  assert.equal(result.firstTickMs, 550)
  assert.equal(result.firstTickCpuMs, 7)
  assert.equal(result.windowElapsedMs, 550)
  assert.equal(result.callbackCount, 1)
  assert.deepEqual(result.maxPostPublicationGap, { startMs: 0, endMs: 550, durationMs: 550 })
  assert.equal(result.maxLaterGap, null)
})

test('returns the first tick when it crosses the fixed deadline with no later gap', async () => {
  let clock = 50, user = 5_000, system = 1_000, delayCalls = 0
  const result = await observeSavedMenuLiveWindow({
    publishedAt: 50,
    now: () => clock,
    async nextTurn() { clock += 12; user += 200; system += 50 },
    async delay() { delayCalls++ },
    sampleCpu: () => ({ user, system }),
    ensureCurrent: () => true,
    durationMs: 10,
    stepMs: 4,
  })

  assert.equal(delayCalls, 0)
  assert.equal(result.firstTickMs, 12)
  assert.equal(result.firstTickCpuMs, 0.25)
  assert.equal(result.windowElapsedMs, 12)
  assert.equal(result.windowCpuMs, 0.25)
  assert.equal(result.callbackCount, 1)
  assert.deepEqual(result.maxPostPublicationGap, { startMs: 0, endMs: 12, durationMs: 12 })
  assert.equal(result.maxLaterGap, null)
})

test('uses the fixed defaults and bounded delay steps', async () => {
  let clock = 0, delayCalls = 0
  const result = await observeSavedMenuLiveWindow({
    publishedAt: 0,
    now: () => clock,
    async nextTurn() { clock++ },
    async delay(ms) { assert.ok(ms >= 1 && ms <= 8); delayCalls++; clock += ms },
    sampleCpu: () => ({ user: 0, system: 0 }),
    ensureCurrent() {},
  })

  assert.equal(result.durationMs, 500)
  assert.equal(result.stepMs, 8)
  assert.equal(result.windowElapsedMs, 500)
  assert.equal(delayCalls, 63)
  assert.equal(result.callbackCount, 64)
})

test('caps callback attempts when the injected clock does not progress', async () => {
  let delayCalls = 0
  await assert.rejects(observeSavedMenuLiveWindow({
    publishedAt: 10,
    now: () => 10,
    async nextTurn() {},
    async delay(ms) { assert.equal(ms, 1); delayCalls++ },
    sampleCpu: () => ({ user: 0, system: 0 }),
    ensureCurrent() {},
    durationMs: 2,
    stepMs: 1,
  }), /callback cap/u)
  assert.equal(delayCalls, 3)
})

test('fails closed when the owner is no longer current at a later sample point', async () => {
  let clock = 0, checks = 0, delayCalls = 0
  await assert.rejects(observeSavedMenuLiveWindow({
    publishedAt: 0,
    now: () => clock,
    async nextTurn() { clock++ },
    async delay(ms) { delayCalls++; clock += ms },
    sampleCpu: () => ({ user: 0, system: 0 }),
    ensureCurrent() { return ++checks < 3 },
    durationMs: 20,
    stepMs: 8,
  }), /no longer current/u)
  assert.equal(checks, 3)
  assert.equal(delayCalls, 1)
})

test('rejects backward or nonfinite clocks and malformed CPU samples', async () => {
  let clock = 100
  const base = {
    publishedAt: 100,
    now: () => clock,
    nextTurn: async () => { clock-- },
    delay: async () => {},
    sampleCpu: () => ({ user: 0, system: 0 }),
    ensureCurrent: () => true,
    durationMs: 10,
    stepMs: 2,
  }
  await assert.rejects(observeSavedMenuLiveWindow(base), /backward/u)

  clock = 100
  await assert.rejects(observeSavedMenuLiveWindow({
    ...base,
    nextTurn: async () => {},
    sampleCpu: (() => {
      let samples = 0
      return () => ++samples === 1 ? { user: 0, system: 0 } : { user: -1, system: 0 }
    })(),
  }), /CPU sample/u)

  await assert.rejects(observeSavedMenuLiveWindow({ ...base, now: () => Number.NaN }), /finite/u)
})
