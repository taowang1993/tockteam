import assert from 'node:assert/strict'
import test from 'node:test'
import {
  createUserRaycastSelectedTextReader,
  type UserRaycastNativeSelectionRequest,
} from '../src/user-raycast-selected-text.ts'

const app = { pid: 101, startedAt: 1700000000123456, bundleId: 'example.Editor', path: '/fixture/Editor.app' }
const other = { pid: 102, startedAt: 1700000000654321, bundleId: 'example.Other', path: '/fixture/Other.app' }
const input = { kind: 'text' } as const
const current = () => true
const signal = () => new AbortController().signal
type SelectionLease = { target: unknown; read: (signal: AbortSignal) => Promise<unknown> }
type CaptureSelection = (excludeProcessId: number, signal: AbortSignal) => Promise<SelectionLease>
const deferred = <T>() => Promise.withResolvers<T>()

const leasedReader = (
  query: (request: UserRaycastNativeSelectionRequest, signal: AbortSignal) => Promise<unknown>,
  captureSelection: CaptureSelection,
) => {
  // Keep this as a variable so the test compiles against the pre-change option type for the RED run.
  const options = { helperPath: '/fixture/applications-helper', platform: 'darwin' as const, ownProcessId: 99, query, captureSelection }
  return createUserRaycastSelectedTextReader(options)
}

test('foreground reads use a lazy captured selection after focus moves away', async t => {
  let selectedText = 'Initial Selection'
  let focused = true
  let leaseReads = 0
  const requests: UserRaycastNativeSelectionRequest[] = []
  const captureSignals: AbortSignal[] = []
  const r = leasedReader(async request => {
    requests.push(request)
    if (request.kind === 'selection-target') return app
    assert.equal(request.kind, 'selected-text')
    assert.equal(focused, false)
    return { unavailable: 'unavailable' }
  }, async (excludeProcessId, captureSignal) => {
    assert.equal(excludeProcessId, 99)
    captureSignals.push(captureSignal)
    return {
      target: { ...app },
      read: async readSignal => {
        assert.equal(readSignal.aborted, false)
        assert.equal(focused, false)
        leaseReads++
        return selectedText
      },
    }
  })
  t.after(() => r.close())

  await r.capture()
  assert.equal(leaseReads, 0)
  assert.deepEqual(requests, [])
  assert.equal(captureSignals.length, 1)

  selectedText = 'Mutated Selection After Focus Loss 李'
  focused = false
  assert.equal(await r.forSession('view')(input, current, signal()), selectedText)
  assert.equal(leaseReads, 1)
  assert.deepEqual(requests, [])
})

test('clear and crossed openings revoke old sessions and ignore a late lease', async t => {
  const gates = [deferred<SelectionLease>(), deferred<SelectionLease>()]
  const captureSignals: AbortSignal[] = []
  let leaseCapture = 0
  let targetCapture = 0
  const r = leasedReader(async request => {
    if (request.kind !== 'selection-target') return { unavailable: 'unavailable' }
    targetCapture++
    return targetCapture === 3 ? other : app
  }, async (_excludeProcessId, captureSignal) => {
    const index = leaseCapture++
    captureSignals.push(captureSignal)
    if (index === 0) return { target: { ...app }, read: async () => 'Initial Lease' }
    return gates[index - 1]!.promise
  })
  t.after(() => r.close())

  await r.capture()
  assert.equal(leaseCapture, 1)
  const oldSession = r.forSession('view')
  r.clear()
  await assert.rejects(oldSession(input, current, signal()), /no longer current/)

  const olderCapture = r.capture()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(leaseCapture, 2)
  const newerCapture = r.capture()
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(leaseCapture, 3)
  assert.equal(captureSignals[1]!.aborted, true)
  assert.equal(captureSignals[2]!.aborted, false)
  const newerLease: SelectionLease = { target: { ...other }, read: async readSignal => { assert.equal(readSignal.aborted, false); return 'Newer Lease Selection' } }
  gates[1]!.resolve(newerLease)
  await newerCapture
  gates[0]!.resolve({ target: { ...app }, read: async () => { throw Error('Late older lease must not be read') } })
  await olderCapture

  assert.equal(await r.forSession('view')(input, current, signal()), 'Newer Lease Selection')
  assert.equal(targetCapture, 0)
})

test('a rejected or invalid lease capture clears the old target without one-shot fallback', async t => {
  let selectedTextQueries = 0
  let captureMode: 'valid' | 'rejected' | 'invalid' = 'valid'
  const r = leasedReader(async request => {
    if (request.kind === 'selection-target') return app
    selectedTextQueries++
    return 'One-shot fallback must not be used'
  }, async (_excludeProcessId, captureSignal) => {
    assert.equal(captureSignal.aborted, false)
    if (captureMode === 'rejected') throw Error('Private lease capture failure')
    if (captureMode === 'invalid') return { target: { ...app, pid: 0 }, read: async () => 'Invalid lease' }
    return { target: { ...app }, read: async () => 'Captured selection' }
  })
  t.after(() => r.close())

  await r.capture()
  captureMode = 'rejected'
  await r.capture()
  await assert.rejects(r.forSession('view')(input, current, signal()), /No application selection target/)

  captureMode = 'valid'
  await r.capture()
  captureMode = 'invalid'
  await r.capture()
  await assert.rejects(r.forSession('view')(input, current, signal()), /No application selection target/)
  assert.equal(selectedTextQueries, 0)
})

test('menu and background reads keep querying the current target instead of using a foreground lease', async t => {
  let chosen = app
  let leaseReads = 0
  const requests: UserRaycastNativeSelectionRequest[] = []
  const r = leasedReader(async request => {
    requests.push(request)
    if (request.kind === 'selection-target') return { ...chosen }
    return `Dynamic Selection from ${chosen.pid}`
  }, async () => ({ target: { ...app }, read: async () => { leaseReads++; return 'Stale Foreground Lease' } }))
  t.after(() => r.close())

  await r.capture()
  chosen = other
  for (const read of [r.forSession('menu-bar'), r.forSession('no-view', 'background')]) {
    assert.equal(await read(input, current, signal()), 'Dynamic Selection from 102')
    assert.deepEqual(requests.at(-2), { kind: 'selection-target', excludeProcessId: 99 })
    assert.deepEqual(requests.at(-1), { kind: 'selected-text', target: other })
  }
  assert.equal(leaseReads, 0)
})
