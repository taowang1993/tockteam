import assert from 'node:assert/strict'
import { test } from 'node:test'
import { makeToolPayloadFixture } from './launcher-package-tool-payload-capture-fixture-01.mjs'

async function fresh(index = 0, options = {}) {
  const fixture = makeToolPayloadFixture()
  const item = fixture.cases.find(candidate => candidate.request.sourceRootIndex === index)
  assert.ok(item, `Missing synthetic root ${index}`)
  const { createToolPayloadCaptureSession } = await import('./launcher-package-tool-payload-capture-01.mjs')
  let tick = 0
  const session = createToolPayloadCaptureSession({
    uid: 501, maxPortCalls: 4_000_000, maxHashBytes: 137_954_692,
    deadlineMs: 180_000, now: () => tick++, ...options,
  })
  return { fixture, item, session, createToolPayloadCaptureSession }
}

function counters() {
  return { total: 0, stat: 0, names: 0, readLink: 0, hashFile: 0 }
}

function trackedPorts(item, counts = counters(), replacements = {}) {
  const ports = Object.fromEntries(['stat', 'names', 'readLink', 'hashFile'].map(key => {
    const target = replacements[key] ?? item.ports[key]
    return [key, (...args) => {
      counts.total++
      counts[key]++
      return target(...args)
    }]
  }))
  return { ports: Object.freeze(ports), counts }
}

function outcome(fn) {
  try { return { threw: false, value: fn() } }
  catch (value) { return { threw: true, value } }
}

test('rejects source root indices outside 0 through 261 before calling ports', async () => {
  for (const index of [-1, 262]) {
    const { item, session } = await fresh()
    const counts = counters()
    assert.throws(() => session.capture({ ...item.request, sourceRootIndex: index }, trackedPorts(item, counts).ports), /Invalid source root index/)
    assert.equal(counts.total, 0)
    assert.equal(session.summary().failed, true)
    assert.equal(session.summary().portCalls, 0)
  }
})

test('clamps constructor bounds for hash bytes, port calls, and deadline', async () => {
  const { createToolPayloadCaptureSession } = await fresh()
  const common = { uid: 501, maxPortCalls: 4_000_000, maxHashBytes: 137_954_692, deadlineMs: 180_000, now: () => 0 }
  assert.throws(() => createToolPayloadCaptureSession({ ...common, maxHashBytes: 137_954_693 }), /Invalid payload hash byte limit/)
  assert.throws(() => createToolPayloadCaptureSession({ ...common, maxPortCalls: 4_000_001 }), /Invalid port call limit/)
  assert.throws(() => createToolPayloadCaptureSession({ ...common, deadlineMs: 180_001 }), /Invalid deadline/)
})

test('refuses a budget one byte short of two complete hash passes before calling ports', async () => {
  const { item, session: unused, createToolPayloadCaptureSession } = await fresh()
  void unused
  const logicalBytes = item.request.namespace.logicalFileBytes
  const session = createToolPayloadCaptureSession({
    uid: 501, maxPortCalls: 4_000_000, maxHashBytes: 2 * logicalBytes - 1,
    deadlineMs: 180_000, now: () => 0,
  })
  const counts = counters()
  assert.throws(() => session.capture(item.request, trackedPorts(item, counts).ports), /cannot cover both passes/)
  assert.equal(counts.total, 0)
  assert.equal(session.summary().hashCalls, 0)
  assert.equal(session.summary().hashBytes, 0)
})

test('stops at the 245 root bound before calling ports again', async () => {
  const fixture = makeToolPayloadFixture()
  const { createToolPayloadCaptureSession } = await import('./launcher-package-tool-payload-capture-01.mjs')
  let tick = 0
  const session = createToolPayloadCaptureSession({ uid: 501, maxPortCalls: 4_000_000, maxHashBytes: 137_954_692, deadlineMs: 180_000, now: () => tick++ })
  const counts = counters()
  for (const item of fixture.cases) session.capture(item.request, trackedPorts(item, counts).ports)
  const before = counts.total
  const last = fixture.cases.at(-1)
  const overBound = { ...last.request, sourceRootIndex: 244 }
  assert.throws(() => session.capture(overBound, trackedPorts(last, counts).ports), /root count exceeds its bound/)
  assert.equal(counts.total, before)
  assert.equal(session.summary().completedRoots, 245)
  assert.equal(session.summary().failed, true)
})

test('rejects a changed original root identity before hashing', async () => {
  const { item, session } = await fresh()
  const changedIdentity = { ...item.request.rootIdentity, ino: (BigInt(item.request.rootIdentity.ino) + 1n).toString() }
  const request = { ...item.request, rootIdentity: changedIdentity }
  const counts = counters()
  assert.throws(() => session.capture(request, trackedPorts(item, counts).ports), /Original payload root identity changed/)
  assert.equal(counts.hashFile, 0)
  assert.equal(session.summary().hashCalls, 0)
})

test('rejects a mismatched manifest hash after the two measured passes', async () => {
  const { item, session } = await fresh()
  const wrongHash = item.request.manifestSha256.replace(/^./, item.request.manifestSha256[0] === '0' ? '1' : '0')
  const request = { ...item.request, manifestSha256: wrongHash }
  const counts = counters()
  assert.throws(() => session.capture(request, trackedPorts(item, counts).ports), /Original manifest hash differs/)
  assert.equal(counts.hashFile, 2 * item.request.namespace.files)
  assert.equal(session.summary().hashBytes, 2 * item.request.namespace.logicalFileBytes)
})

test('rejects a changed namespace digest after capture', async () => {
  const { item, session } = await fresh()
  const namespace = { ...item.request.namespace }
  namespace.metadataSha256 = namespace.metadataSha256.replace(/^./, namespace.metadataSha256[0] === '0' ? '1' : '0')
  const request = { ...item.request, namespace }
  const counts = counters()
  assert.throws(() => session.capture(request, trackedPorts(item, counts).ports), /Payload namespace differs from the saved census/)
  assert.equal(counts.hashFile, 2 * item.request.namespace.files)
  assert.equal(session.summary().hashBytes, 2 * item.request.namespace.logicalFileBytes)
})

test('rejects a request that includes an internal symlink before calling ports', async () => {
  const { item, session } = await fresh()
  const namespace = { ...item.request.namespace, entries: item.request.namespace.entries + 1, symlinks: 1 }
  const counts = counters()
  assert.throws(() => session.capture({ ...item.request, namespace }, trackedPorts(item, counts).ports), /Payload scope excludes internal symlinks/)
  assert.equal(counts.total, 0)
})

test('rejects a duplicate completed root without more port calls', async () => {
  const { item, session } = await fresh()
  const counts = counters()
  const ports = trackedPorts(item, counts).ports
  session.capture(item.request, ports)
  const before = counts.total
  assert.throws(() => session.capture(item.request, ports), /Payload root was already captured/)
  assert.equal(counts.total, before)
  assert.equal(session.summary().completedRoots, 1)
})

test('enforces the port-call limit without invoking an extra port', async () => {
  const { item, createToolPayloadCaptureSession } = await fresh()
  const session = createToolPayloadCaptureSession({ uid: 501, maxPortCalls: 1, maxHashBytes: 137_954_692, deadlineMs: 180_000, now: () => 0 })
  const counts = counters()
  assert.throws(() => session.capture(item.request, trackedPorts(item, counts).ports), /Payload port call limit exceeded/)
  assert.equal(counts.total, 1)
  assert.equal(session.summary().portCalls, 1)
  assert.equal(session.summary().hashCalls, 0)
})

test('rejects a decreasing clock before calling ports', async () => {
  const { item, createToolPayloadCaptureSession } = await fresh()
  let call = 0
  const session = createToolPayloadCaptureSession({ uid: 501, maxPortCalls: 4_000_000, maxHashBytes: 137_954_692, deadlineMs: 180_000, now: () => call++ < 2 ? 10 : 9 })
  const counts = counters()
  assert.throws(() => session.capture(item.request, trackedPorts(item, counts).ports), /Payload clock moved backwards/)
  assert.equal(counts.total, 0)
})

test('rejects an expired deadline before calling ports', async () => {
  const { item, createToolPayloadCaptureSession } = await fresh()
  let call = 0
  const session = createToolPayloadCaptureSession({ uid: 501, maxPortCalls: 4_000_000, maxHashBytes: 137_954_692, deadlineMs: 1, now: () => call++ === 0 ? 0 : 2 })
  const counts = counters()
  assert.throws(() => session.capture(item.request, trackedPorts(item, counts).ports), /Payload deadline exceeded/)
  assert.equal(counts.total, 0)
})

test('rejects an async port function without invoking it', async () => {
  const { item, session } = await fresh()
  const counts = counters()
  const asyncStat = async path => {
    counts.total++
    counts.stat++
    return item.ports.stat(path)
  }
  const ports = { ...item.ports, stat: asyncStat }
  assert.throws(() => session.capture(item.request, ports), /Payload ports must be synchronous/)
  assert.equal(counts.total, 0)
  assert.equal(session.summary().portCalls, 0)
})

test('drains and rejects a promise returned by a synchronous port', async () => {
  const { item, session } = await fresh()
  const counts = counters()
  const ports = trackedPorts(item, counts, { stat: () => Promise.reject(new Error('synthetic port rejection')) }).ports
  assert.throws(() => session.capture(item.request, ports), /Payload ports and clock must be synchronous/)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(counts.total, 1)
  assert.equal(session.summary().failed, true)
})

test('drains and rejects a promise returned by the clock', async () => {
  const { item, createToolPayloadCaptureSession } = await fresh()
  let calls = 0
  const session = createToolPayloadCaptureSession({ uid: 501, maxPortCalls: 4_000_000, maxHashBytes: 137_954_692, deadlineMs: 180_000, now: () => calls++ === 0 ? 0 : Promise.reject(new Error('synthetic clock rejection')) })
  const counts = counters()
  assert.throws(() => session.capture(item.request, trackedPorts(item, counts).ports), /Payload ports and clock must be synchronous/)
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(counts.total, 0)
  assert.equal(session.summary().failed, true)
})

test('keeps falsy thrown clock failures sticky', async () => {
  for (const thrown of [0, false, undefined]) {
    const { item, createToolPayloadCaptureSession } = await fresh()
    let calls = 0
    const session = createToolPayloadCaptureSession({ uid: 501, maxPortCalls: 4_000_000, maxHashBytes: 137_954_692, deadlineMs: 180_000, now: () => {
      if (calls++ === 0) return 0
      throw thrown
    } })
    const counts = counters()
    const ports = trackedPorts(item, counts).ports
    assert.deepEqual(outcome(() => session.capture(item.request, ports)), { threw: true, value: thrown })
    const before = counts.total
    assert.deepEqual(outcome(() => session.capture(item.request, ports)), { threw: true, value: thrown })
    assert.equal(counts.total, before)
    assert.equal(session.summary().failed, true)
  }
})
