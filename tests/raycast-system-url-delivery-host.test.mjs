import assert from 'node:assert/strict'
import { test } from 'node:test'
import { observePackagedSystemUrl } from '../scripts/raycast-system-url-delivery-proof.mjs'
import { runSystemUrlDeliveryFlow } from '../scripts/raycast-system-url-delivery-host.mjs'

const URL = 'tockteam://extensions/Fixture%20Author/command-owner-proof/target?arguments=%7B%22query%22%3A%22%20%20Target%20%E6%9D%8E%20%20%22%7D&fallbackText=Fallback%20%E6%96%87&launchType=background'
const receiver = Object.freeze({
  pid: 41873,
  executable: '/Users/taowang/projects/tockteam/.cache/raycast-installed-proof.noindex-test/transition.noindex/Applications/TockTeam Desktop.app/Contents/MacOS/TockTeam Desktop',
  path: '/Users/taowang/projects/tockteam/.cache/raycast-installed-proof.noindex-test/transition.noindex/Applications/TockTeam Desktop.app',
})
const target = Object.freeze({
  pid: receiver.pid,
  startedAt: 1700000000000000,
  bundleId: 'ai.deepseek.tockteam-desktop',
  path: receiver.path,
  uid: process.getuid(),
  parentPid: process.pid,
  parentStartedAt: 1699999999000000,
  group: receiver.pid,
  executablePath: receiver.executable,
})
const helper = Object.freeze({
  executable: '/private/fixture/system-url-helper',
  manifest: Object.freeze({ sha256: 'a'.repeat(64), size: 100, mode: 0o700 }),
})
const delivery = Object.freeze({ status: 0 })
const flow = Object.freeze({ accepted: true })
const observerFlag = '--tockteam-launcher-open-url-command-link-proof'

function makeHarness(options = {}) {
  const trace = []
  const observerCalls = []
  const deliveryCalls = []
  const receiverChecks = []
  let flowCalls = 0
  let fakeNativeSends = 0
  let receiverAlive = true
  let nonce
  let reads = 0
  let observerState = { armed: false, matchingEvents: 0, unexpectedEvents: 0, overflow: false }

  const assertReceiver = original => {
    receiverChecks.push(original)
    trace.push(`assert:${receiverChecks.length}`)
    assert.deepEqual(original, receiver)
    if (options.failReceiverAt === receiverChecks.length) throw Error('receiver witness changed')
  }

  const evaluateMain = async (observer, args, phaseName) => {
    assert.equal(observer, observePackagedSystemUrl)
    assert.ok(Array.isArray(args) && args.length === 2)
    const [operation, request] = args
    assert.ok(['arm', 'read', 'dispose'].includes(operation))
    assert.equal(typeof phaseName, 'string')
    assert.ok(phaseName.length > 0)
    assert.deepEqual(Object.keys(request).sort(), ['executable', 'flag', 'nonce', 'pid', 'url'])
    assert.equal(request.flag, observerFlag)
    assert.equal(request.url, URL)
    assert.equal(request.pid, receiver.pid)
    assert.equal(request.executable, receiver.executable)
    assert.match(request.nonce, /^[a-f0-9]{64}$/u)
    nonce ??= request.nonce
    assert.equal(request.nonce, nonce)
    observerCalls.push({ operation, request, phaseName })
    trace.push(`observer:${operation}`)

    const common = {
      succeeded: true,
      pid: receiver.pid,
      executable: receiver.executable,
      url: URL,
      nonce,
    }
    if (operation === 'arm') {
      observerState = {
        armed: options.initialArmed ?? true,
        matchingEvents: options.initialMatchingEvents ?? 0,
        unexpectedEvents: options.initialUnexpectedEvents ?? 0,
        overflow: options.initialOverflow ?? false,
      }
      if (options.armResponseError) throw Error('arm response lost')
      return { ...common, ...observerState }
    }
    if (operation === 'read') {
      observerState = {
        armed: true,
        matchingEvents: options.matchingEventsByRead?.[reads++] ?? options.matchingEvents ?? 1,
        unexpectedEvents: options.unexpectedEvents ?? 0,
        overflow: options.overflow ?? false,
      }
      return { ...common, ...observerState }
    }
    assert.equal(receiverAlive, true, 'observer disposal must happen while receiver remains alive')
    receiverAlive = false
    observerState = { ...observerState, armed: false }
    return { ...common, ...observerState }
  }

  const deliver = async (operation, request) => {
    deliveryCalls.push({ operation, request })
    trace.push(`deliver:${operation}`)
    assert.ok(operation === 'inspect' || operation === 'deliver')
    assert.equal(request.approvedDelivery, true)
    assert.equal(request.url, URL)
    if (operation === 'inspect') {
      assert.deepEqual(request.receiver, {
        pid: receiver.pid, path: receiver.path, uid: process.getuid(),
        parentPid: process.pid, group: receiver.pid, executablePath: receiver.executable,
      })
      if (options.inspectError) throw Error('inspect failed')
      return options.inspectReply ?? { status: 0, target }
    }
    assert.deepEqual(request.target, target)
    fakeNativeSends++
    if (options.deliverError) throw Error('delivery failed')
    return options.deliverReply ?? delivery
  }

  const runFlow = async event => {
    flowCalls++
    trace.push('flow')
    if (options.flowError) throw Error('flow failed')
    return flow
  }

  return {
    args: { helper, receiver, evaluateMain, deliver, assertReceiver, runFlow, signal: undefined, observationTimeoutMs: 20 },
    trace, observerCalls, deliveryCalls, receiverChecks,
    get flowCalls() { return flowCalls },
    get fakeNativeSends() { return fakeNativeSends },
    get receiverAlive() { return receiverAlive },
    get nonce() { return nonce },
  }
}

async function settle(harness) {
  try {
    return { value: await runSystemUrlDeliveryFlow(harness.args), error: undefined }
  } catch (error) {
    return { value: undefined, error }
  }
}

test('success inspects, delivers once, observes exactly one match, then runs flow', async () => {
  const h = makeHarness()
  const { value, error } = await settle(h)

  assert.equal(error, undefined)
  assert.equal(h.flowCalls, 1)
  assert.equal(h.fakeNativeSends, 1)
  assert.deepEqual(h.deliveryCalls.map(call => call.operation), ['inspect', 'deliver'])
  assert.deepEqual(h.observerCalls.map(call => call.operation), ['arm', 'read', 'read', 'dispose'])
  assert.equal(new Set(h.observerCalls.map(call => call.request.nonce)).size, 1)
  assert.equal(h.observerCalls[0].request.nonce, h.nonce)
  assert.deepEqual(h.receiverChecks[0], receiver)
  assert.ok(h.receiverChecks.length >= 4)

  assert.deepEqual(value.flow, flow)
  assert.deepEqual(value.event, {
    transport: 'macos-process-apple-event',
    url: URL,
    pid: receiver.pid,
    executable: receiver.executable,
    nonce: h.nonce,
    target,
    delivery,
    observation: {
      succeeded: true,
      pid: receiver.pid,
      executable: receiver.executable,
      url: URL,
      nonce: h.nonce,
      armed: true,
      matchingEvents: 1,
      unexpectedEvents: 0,
      overflow: false,
    },
  })

  const index = item => h.trace.indexOf(item)
  assert.ok(index('assert:1') < index('observer:arm'))
  assert.ok(index('assert:2') < index('deliver:inspect'))
  assert.ok(index('assert:3') < index('deliver:deliver'))
  assert.ok(index('deliver:deliver') < index('observer:read'))
  assert.ok(index('observer:read') < index('flow'))
  assert.ok(index('flow') < index(`assert:${h.receiverChecks.length}`))
  assert.ok(index('observer:dispose') > index('flow'))
})

test('inspect refusal, error, or malformed target prevents delivery and flow but still disposes', async t => {
  const { startedAt: _discarded, ...shortTarget } = target
  for (const options of [
    { inspectReply: { status: 1, reason: 3 } },
    { inspectError: true },
    { inspectReply: { status: 0, target: shortTarget } },
  ]) {
    await t.test(JSON.stringify(options.inspectReply ?? { inspectError: options.inspectError }), async () => {
      const h = makeHarness(options)
      const { value } = await settle(h)

      assert.equal(h.deliveryCalls.length, 1)
      assert.deepEqual(h.deliveryCalls.map(call => call.operation), ['inspect'])
      assert.equal(h.flowCalls, 0)
      assert.equal(h.fakeNativeSends, 0)
      assert.deepEqual(h.observerCalls.map(call => call.operation), ['arm', 'dispose'])
      assert.equal(value?.event, undefined)
      assert.equal(h.receiverAlive, false)
    })
  }
})

test('invalid initial observer counters prevent inspection and delivery', async t => {
  for (const options of [
    { initialArmed: false },
    { initialMatchingEvents: 1 },
    { initialUnexpectedEvents: 1 },
    { initialOverflow: true },
  ]) {
    await t.test(JSON.stringify(options), async () => {
      const h = makeHarness(options)
      const { value } = await settle(h)
      assert.equal(h.deliveryCalls.length, 0)
      assert.equal(h.flowCalls, 0)
      assert.deepEqual(h.observerCalls.map(call => call.operation), ['arm', 'dispose'])
      assert.equal(value?.event, undefined)
      assert.equal(h.receiverAlive, false)
    })
  }
})

test('delivery refusal prevents flow and is never retried', async () => {
  const h = makeHarness({ deliverReply: { status: 1, reason: 4 } })
  const { value } = await settle(h)

  assert.deepEqual(h.deliveryCalls.map(call => call.operation), ['inspect', 'deliver'])
  assert.equal(h.fakeNativeSends, 1)
  assert.equal(h.flowCalls, 0)
  assert.deepEqual(h.observerCalls.map(call => call.operation), ['arm', 'dispose'])
  assert.equal(value?.event, undefined)
  assert.equal(h.receiverAlive, false)
})

test('observer mismatch or overflow prevents flow and still disposes', async t => {
  for (const options of [
    { matchingEvents: 0 },
    { matchingEvents: 2 },
    { unexpectedEvents: 1 },
    { overflow: true },
  ]) {
    await t.test(JSON.stringify(options), async () => {
      const h = makeHarness(options)
      const { value } = await settle(h)
      assert.equal(h.flowCalls, 0)
      assert.equal(h.fakeNativeSends, 1)
      const operations = h.observerCalls.map(call => call.operation)
      assert.equal(operations[0], 'arm')
      assert.equal(operations.at(-1), 'dispose')
      assert.ok(operations.slice(1, -1).length >= 1)
      assert.ok(operations.slice(1, -1).every(operation => operation === 'read'))
      assert.equal(value?.event, undefined)
      assert.equal(h.receiverAlive, false)
    })
  }
})

test('receiver recheck failure before delivery prevents the send and disposes', async () => {
  const h = makeHarness({ failReceiverAt: 3 })
  const { value } = await settle(h)

  assert.deepEqual(h.deliveryCalls.map(call => call.operation), ['inspect'])
  assert.equal(h.fakeNativeSends, 0)
  assert.equal(h.flowCalls, 0)
  assert.ok(h.observerCalls.some(call => call.operation === 'dispose'))
  assert.equal(value?.event, undefined)
  assert.equal(h.receiverAlive, false)
})

test('observer is disposed while the receiver is alive even when flow throws', async () => {
  const h = makeHarness({ flowError: true })
  const { value, error } = await settle(h)

  assert.equal(error instanceof Error, true)
  assert.equal(value, undefined)
  assert.equal(h.flowCalls, 1)
  assert.equal(h.fakeNativeSends, 1)
  assert.deepEqual(h.observerCalls.map(call => call.operation), ['arm', 'read', 'dispose'])
  assert.equal(h.receiverAlive, false)
})

test('an asynchronously delivered event is observed before the command flow starts', async () => {
  const h = makeHarness({ matchingEventsByRead: [0, 1, 1] })
  const { value, error } = await settle(h)
  assert.equal(error, undefined)
  assert.equal(value.flow, flow)
  assert.equal(h.flowCalls, 1)
  assert.equal(h.fakeNativeSends, 1)
  assert.deepEqual(h.observerCalls.map(call => call.operation), ['arm', 'read', 'read', 'read', 'dispose'])
})

test('a duplicate arriving during the command flow prevents a successful receipt', async () => {
  const h = makeHarness({ matchingEventsByRead: [1, 2] })
  const { value, error } = await settle(h)
  assert.equal(value, undefined)
  assert.ok(error)
  assert.equal(h.flowCalls, 1)
  assert.equal(h.fakeNativeSends, 1)
  assert.equal(h.receiverAlive, false)
})

test('a lost arm response still disposes the exact observation without sending', async () => {
  const h = makeHarness({ armResponseError: true })
  const { value, error } = await settle(h)
  assert.equal(value, undefined)
  assert.equal(error.message, 'arm response lost')
  assert.deepEqual(h.observerCalls.map(call => call.operation), ['arm', 'dispose'])
  assert.equal(h.fakeNativeSends, 0)
  assert.equal(h.receiverAlive, false)
})
