import assert from 'node:assert/strict'
import { test } from 'node:test'
import { makeToolPayloadPlanFixture } from './launcher-package-tool-payload-plan-fixture-01.mjs'

let fixturePromise
async function setup() {
  fixturePromise ??= makeToolPayloadPlanFixture()
  const fixture = await fixturePromise
  const { prepareToolPayloadPlan } = await import('./launcher-package-tool-payload-plan-01.mjs')
  return { fixture, input: structuredClone(fixture.input), prepareToolPayloadPlan }
}

function changedDigest(value) {
  return value.replace(/^./, value[0] === '0' ? '1' : '0')
}

test('rejects a missing namespace row', async () => {
  const { input, prepareToolPayloadPlan } = await setup()
  input.namespaceRows.pop()
  assert.throws(() => prepareToolPayloadPlan(input), /Wrong namespace row count/)
})

test('rejects reordered namespace rows', async () => {
  const { input, prepareToolPayloadPlan } = await setup()
  ;[input.namespaceRows[0], input.namespaceRows[1]] = [input.namespaceRows[1], input.namespaceRows[0]]
  assert.throws(() => prepareToolPayloadPlan(input), /does not match its original builder index/)
})

test('rejects a duplicate namespace row at another position', async () => {
  const { input, prepareToolPayloadPlan } = await setup()
  input.namespaceRows[1] = structuredClone(input.namespaceRows[0])
  assert.throws(() => prepareToolPayloadPlan(input), /does not match its original builder index/)
})

test('rejects a namespace row with a changed original source index', async () => {
  const { input, prepareToolPayloadPlan } = await setup()
  input.namespaceRows[0].sourceNodeIndex++
  assert.throws(() => prepareToolPayloadPlan(input), /does not match its original builder index/)
})

test('rejects a well-formed but changed saved metadata digest', async () => {
  const { input, prepareToolPayloadPlan } = await setup()
  input.namespaceRows[0].namespace.metadataSha256 = changedDigest(input.namespaceRows[0].namespace.metadataSha256)
  assert.throws(() => prepareToolPayloadPlan(input), /Saved namespace row digest differs/)
})

test('rejects changed logical file bytes through the saved row seal', async () => {
  const { input, prepareToolPayloadPlan } = await setup()
  input.namespaceRows[0].namespace.logicalFileBytes++
  assert.throws(() => prepareToolPayloadPlan(input), /Saved namespace row digest differs/)
})

test('rejects inconsistent per-pass port counters', async () => {
  const { input, prepareToolPayloadPlan } = await setup()
  input.namespaceRows[0].namespace.perPassPortCalls++
  assert.throws(() => prepareToolPayloadPlan(input), /Namespace pass counters differ/)
})

test('rejects namespace metadata that contains an internal symlink', async () => {
  const { input, prepareToolPayloadPlan } = await setup()
  input.namespaceRows[0].namespace.symlinks = 1
  assert.throws(() => prepareToolPayloadPlan(input), /excludes internal symlinks/)
})

test('rejects an unknown namespace field', async () => {
  const { input, prepareToolPayloadPlan } = await setup()
  input.namespaceRows[0].namespace.extra = true
  assert.throws(() => prepareToolPayloadPlan(input), /Unexpected namespace summary keys/)
})

test('rejects an unknown namespace row field', async () => {
  const { input, prepareToolPayloadPlan } = await setup()
  input.namespaceRows[0].extra = true
  assert.throws(() => prepareToolPayloadPlan(input), /Unexpected namespace row keys/)
})

test('rejects an original root identity that conflicts with its chain', async () => {
  const { input, prepareToolPayloadPlan } = await setup()
  input.shards[0].roots[0][4][1] = (BigInt(input.shards[0].roots[0][4][1]) + 1n).toString()
  assert.throws(() => prepareToolPayloadPlan(input), /Root and chain identities differ/)
})

test('rejects an original manifest identity size that differs from its saved bytes', async () => {
  const { input, prepareToolPayloadPlan } = await setup()
  input.shards[0].roots[0][7][4] = (BigInt(input.shards[0].roots[0][7][4]) + 1n).toString()
  assert.throws(() => prepareToolPayloadPlan(input))
})

test('rejects accessor properties without invoking their getters', async () => {
  const { input, prepareToolPayloadPlan } = await setup()
  let getterCalls = 0
  const index = input.index
  Object.defineProperty(input, 'index', {
    enumerable: true, configurable: true,
    get() { getterCalls++; return index },
  })
  assert.throws(() => prepareToolPayloadPlan(input), /JSON fields must be own data/)
  assert.equal(getterCalls, 0)
})

test('rejects proxies without invoking their traps', async () => {
  const { input, prepareToolPayloadPlan } = await setup()
  let trapCalls = 0
  const proxied = new Proxy(input, {
    getPrototypeOf(target) { trapCalls++; return Reflect.getPrototypeOf(target) },
    ownKeys(target) { trapCalls++; return Reflect.ownKeys(target) },
  })
  assert.throws(() => prepareToolPayloadPlan(proxied), /Inputs must be native JSON data/)
  assert.equal(trapCalls, 0)
})

test('rejects sparse namespace row arrays', async () => {
  const { input, prepareToolPayloadPlan } = await setup()
  delete input.namespaceRows[0]
  assert.throws(() => prepareToolPayloadPlan(input), /Sparse or augmented array/)
})

test('rejects cyclic input data', async () => {
  const { input, prepareToolPayloadPlan } = await setup()
  input.cycle = input
  assert.throws(() => prepareToolPayloadPlan(input), /Cyclic input/)
})

test('rejects an oversized string before joining rows', async () => {
  const { input, prepareToolPayloadPlan } = await setup()
  input.namespaceRows[0].namespace.metadataSha256 = 'a'.repeat(65537)
  assert.throws(() => prepareToolPayloadPlan(input), /Invalid JSON string/)
})

test('rejects aggregate input strings above the bounded snapshot cap', async () => {
  const { input, prepareToolPayloadPlan } = await setup()
  const repeated = 'x'.repeat(65536)
  for (let i = 0; i < 65; i++) input[`extra-${i}`] = repeated
  assert.throws(() => prepareToolPayloadPlan(input), /Input strings exceed their cap/)
})

test('does not mutate caller input and keeps returned namespaces detached and frozen', async () => {
  const { input, prepareToolPayloadPlan } = await setup()
  const before = structuredClone(input)
  const result = prepareToolPayloadPlan(input)
  assert.deepEqual(input, before)
  assert.equal(Object.isFrozen(input), false)
  const capturedBytes = result.plans[0].request.namespace.logicalFileBytes
  input.namespaceRows[0].namespace.logicalFileBytes++
  assert.equal(result.plans[0].request.namespace.logicalFileBytes, capturedBytes)
  assert.equal(Object.isFrozen(result), true)
  assert.equal(Object.isFrozen(result.plans[0]), true)
  assert.equal(Object.isFrozen(result.plans[0].request), true)
  assert.equal(Object.isFrozen(result.plans[0].request.namespace), true)
})
