import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createUserRaycastApplicationReader } from '../src/user-raycast-applications.ts'

const options = { helperPath: '/fixture/helper', roots: () => [], platform: 'darwin' as const }
const app = { name: 'Fixture', path: '/Applications/Fixture.app', bundleId: 'com.example.fixture' }

test('reads one selected application for a preference without searching or opening it', async t => {
  const requests: unknown[] = []
  const signals: AbortSignal[] = []
  const app = { name: 'Fixture', path: '/Applications/Fixture.app', bundleId: 'com.example.fixture' }
  const reader = createUserRaycastApplicationReader({ ...options, query: async (request, signal) => {
    requests.push(request)
    signals.push(signal)
    return app
  } })
  t.after(() => reader.close())

  assert.equal(typeof reader.application, 'function', 'the preference application reader is available')
  const controller = new AbortController()
  const result = await reader.application('/Applications/Fixture.app', () => true, controller.signal)

  assert.deepEqual(requests, [Object.freeze({ kind: 'info', path: '/Applications/Fixture.app' })])
  assert.equal(Object.isFrozen(requests[0]), true)
  assert.equal(signals[0]!.aborted, false)
  controller.abort()
  assert.equal(signals[0]!.aborted, true)
  assert.deepEqual(result, app)
  assert.notEqual(result, app, 'metadata is copied into a fresh result')
})

test('rejects invalid paths and unsupported platforms before querying', async t => {
  let queries = 0
  const reader = createUserRaycastApplicationReader({ ...options, query: async () => { queries++; return app } })
  t.after(() => reader.close())
  for (const path of ['relative/Fixture.app', '/Applications/../Fixture.app', '/Applications/Fixture.app/',
    `/Applications/${'x'.repeat(5000)}.app`, '/Applications/Bad\nName.app', '/Applications/Fixture.app/../Other.app']) {
    await assert.rejects(reader.application(path, () => true, new AbortController().signal), /Invalid application preference/)
  }
  const unsupported = createUserRaycastApplicationReader({ ...options, platform: 'linux', query: async () => { queries++; return app } })
  t.after(() => unsupported.close())
  await assert.rejects(unsupported.application('/Applications/Fixture.app', () => true, new AbortController().signal), /unsupported/)
  assert.equal(queries, 0)
})

test('rejects malformed or mismatched metadata without exposing provider details', async t => {
  let getterCalls = 0
  const accessor = { name: 'Fixture', path: '/Applications/Fixture.app' }
  Object.defineProperty(accessor, 'bundleId', { enumerable: true, get() { getterCalls++; throw Error('Private provider detail') } })
  let queryCount = 0
  const reader = createUserRaycastApplicationReader({ ...options, query: async () => ++queryCount === 1
    ? accessor : { name: 'Other', path: '/Users/private/Other.app' } })
  t.after(() => reader.close())
  await assert.rejects(reader.application('/Applications/Fixture.app', () => true, new AbortController().signal),
    /^Error: Application preference returned invalid metadata$/)
  assert.equal(getterCalls, 0)
  await assert.rejects(reader.application('/Applications/Fixture.app', () => true, new AbortController().signal),
    /^Error: Application preference returned invalid metadata$/)
})

test('owner loss or abort suppresses a held preference result', async t => {
  for (const retire of ['owner', 'abort'] as const) {
    let current = true, release!: (value: unknown) => void, querySignal!: AbortSignal
    const reader = createUserRaycastApplicationReader({ ...options, query: (_request, signal) => {
      querySignal = signal
      return new Promise(resolve => { release = resolve })
    } })
    t.after(() => reader.close())
    const controller = new AbortController()
    const pending = reader.application('/Applications/Fixture.app', () => current, controller.signal)
    await Promise.resolve()
    if (retire === 'owner') current = false
    else controller.abort()
    assert.equal(querySignal.aborted, retire === 'abort')
    release(app)
    await assert.rejects(pending, /no longer current/)
  }
})

test('close aborts and waits for a held preference lookup to settle', async () => {
  let release!: (value: unknown) => void, querySignal!: AbortSignal, closed = false
  const reader = createUserRaycastApplicationReader({ ...options, query: (_request, signal) => {
    querySignal = signal
    return new Promise(resolve => { release = resolve })
  } })
  const pending = assert.rejects(reader.application('/Applications/Fixture.app', () => true, new AbortController().signal), /closed/)
  await Promise.resolve()
  const closing = reader.close().then(() => { closed = true })
  assert.equal(querySignal.aborted, true)
  assert.equal(closed, false)
  release(app)
  await pending
  await closing
  assert.equal(closed, true)
})
