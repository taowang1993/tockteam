import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { createSavedMenuComparisonObserver } from '../scripts/user-raycast-menu-comparison-observer.mjs'

type Callback = () => void
interface ScheduledJob {
  id: number
  kind: 'immediate' | 'timer'
  callback: Callback
  at: number
  active: boolean
}
interface FakeRuntime {
  counts: { reads: number; immediates: number; timers: number }
  performance: { now(): number }
  setImmediate(callback: Callback): number
  clearImmediate(id: number | undefined): void
  setTimeout(callback: Callback, delay: number): number
  clearTimeout(id: number | undefined): void
  jump(ms: number): void
  activeJobs(): number
  next(): Promise<void>
}

function fakeRuntime(): FakeRuntime {
  let now = 0
  let sequence = 0
  const jobs = new Map<number, ScheduledJob>()
  const counts = { reads: 0, immediates: 0, timers: 0 }
  const schedule = (kind: ScheduledJob['kind'], callback: Callback, delay = 1): number => {
    const id = ++sequence
    jobs.set(id, { id, kind, callback, at: now + delay, active: true })
    return id
  }
  const cancel = (id: number | undefined): void => { const job = id === undefined ? undefined : jobs.get(id); if (job) job.active = false }
  const runtime: FakeRuntime = {
    counts,
    performance: { now: () => { counts.reads++; return now } },
    setImmediate: callback => { counts.immediates++; return schedule('immediate', callback) },
    clearImmediate: cancel,
    setTimeout: (callback, delay) => { counts.timers++; return schedule('timer', callback, delay) },
    clearTimeout: cancel,
    jump: ms => { now += ms },
    activeJobs: () => [...jobs.values()].filter(job => job.active).length,
    async next() {
      const job = [...jobs.values()].filter(item => item.active).sort((a, b) => a.at - b.at || a.id - b.id)[0]
      assert.ok(job, 'expected another scheduled callback')
      now = Math.max(now, job.at)
      job.active = false
      job.callback()
      await Promise.resolve(); await Promise.resolve(); await Promise.resolve()
    },
  }
  return runtime
}

function makeObserver(runtime: FakeRuntime & { sampleMs?: number }) {
  return createSavedMenuComparisonObserver({ ...runtime, ensureCurrent() {} })
}

async function drain<T>(runtime: FakeRuntime, promise: Promise<T>, limit = 1000): Promise<T> {
  let done = false
  let value!: T
  let error: unknown
  let rejected = false
  promise.then(result => { done = true; value = result }, caught => { done = true; rejected = true; error = caught })
  for (let i = 0; !done && i < limit; i++) await runtime.next()
  assert.ok(done, `operation did not finish after ${limit} scheduler turns`)
  if (rejected) throw error
  return value
}

test('a pending 200ms operation uses bounded samples instead of spinning each main turn', async (t: TestContext) => {
  const rt = fakeRuntime()
  const observer = makeObserver(rt)
  const result = await drain(rt, observer.measure(() => new Promise<void>(resolve => rt.setTimeout(resolve, 200))))
  // Three measurement reads plus at most 27 observations (initial, 8ms cadence, final turn).
  assert.ok(rt.counts.reads <= 30, `expected at most 30 clock reads, got ${rt.counts.reads}`)
  t.diagnostic(`200ms pending run: total clock reads=${rt.counts.reads}, observer samples=${rt.counts.reads - 3}`)
  assert.equal(result.wallMs, 200)
  assert.equal(rt.activeJobs(), 0)
})

test('sample cadence accepts 1..16ms and rejects values outside that range', () => {
  const rt = fakeRuntime()
  for (const sampleMs of [1, 16]) makeObserver({ ...rt, sampleMs })
  for (const sampleMs of [0, 17, NaN, Infinity]) {
    assert.throws(() => makeObserver({ ...rt, sampleMs }), /ports are required/)
  }
})

test('a synchronous block is captured by the post-operation Main turn', async () => {
  const rt = fakeRuntime()
  const observer = makeObserver(rt)
  const result = await drain(rt, observer.measure(() => { rt.jump(40); return 'ok' }))
  assert.equal(result.value, 'ok')
  assert.ok(result.maxEventLoopGapMs >= 40)
  assert.ok(result.maximumGap)
  assert.ok(result.maximumGap.endMs >= 40)
  assert.equal(rt.activeJobs(), 0)
})

test('asynchronous pauses are sampled across intervals and the final tail is retained', async () => {
  const rt = fakeRuntime()
  const observer = makeObserver(rt)
  const result = await drain(rt, observer.measure(() => new Promise<void>(resolve => {
    rt.setTimeout(() => { rt.jump(35); resolve() }, 40)
  })))
  assert.ok(rt.counts.timers >= 6, `expected interval timers, got ${rt.counts.timers}`)
  assert.ok(result.maxEventLoopGapMs >= 40, `expected final-tail gap, got ${result.maxEventLoopGapMs}`)
  assert.ok(result.maximumGap)
  assert.equal(result.maximumGap.endMs, result.wallMs)
  assert.equal(rt.activeJobs(), 0)
})

test('thrown and rejected operations cancel observer callbacks and never sample late', async () => {
  for (const fail of [() => { throw new Error('sync failure') }, () => Promise.reject(new Error('async failure'))]) {
    const rt = fakeRuntime()
    const observer = makeObserver(rt)
    await assert.rejects(observer.measure(fail), /failure/)
    const readsAtFailure = rt.counts.reads
    assert.equal(rt.activeJobs(), 0)
    await Promise.resolve(); await Promise.resolve()
    assert.equal(rt.counts.reads, readsAtFailure)
  }
})

test('the final Main turn captures a tail before an overdue interval callback runs', async () => {
  let clock = 0, sequence = 0
  const operation = Promise.withResolvers<string>()
  const immediates = new Map<number, Callback>(), timers = new Map<number, Callback>()
  const observer = createSavedMenuComparisonObserver({
    ensureCurrent() {}, performance: { now: () => clock },
    setImmediate: callback => { const id = ++sequence; immediates.set(id, callback); return id },
    clearImmediate: id => { if (id !== undefined) immediates.delete(id) },
    setTimeout: callback => { const id = ++sequence; timers.set(id, callback); return id },
    clearTimeout: id => { if (id !== undefined) timers.delete(id) },
  })
  const runImmediate = () => {
    const entry = immediates.entries().next().value
    assert.ok(entry)
    const [id, callback] = entry
    immediates.delete(id)
    callback()
  }
  const pending = observer.measure(() => operation.promise)
  clock = 1
  runImmediate()
  assert.equal(timers.size, 1)
  clock = 36
  operation.resolve('done')
  await Promise.resolve(); await Promise.resolve()
  assert.equal(immediates.size, 1)
  clock = 37
  runImmediate()
  const result = await pending
  assert.equal(result.value, 'done')
  assert.equal(result.wallMs, 36)
  assert.deepEqual(result.maximumGap, { startMs: 1, endMs: 37 })
  assert.equal(result.maxEventLoopGapMs, 36)
  assert.equal(immediates.size, 0)
  assert.equal(timers.size, 0)
})
