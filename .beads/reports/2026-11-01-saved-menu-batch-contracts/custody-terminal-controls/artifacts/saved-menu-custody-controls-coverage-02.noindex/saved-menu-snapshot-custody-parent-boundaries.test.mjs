import assert from 'node:assert/strict'
import { test } from 'node:test'
import { controlledParent } from './saved-menu-custody-parent-fixture.mjs'

test('signal retention waits for both fake delivery outcomes and keeps one listener during cleanup', { timeout: 5000 }, async t => {
  const result = await controlledParent(t, 'signal-retention')
  assert.deepEqual(result.signalDelivery, [true, true])
  assert.deepEqual(result.listenerCountsDuringCleanup, [1])
  assert.equal(result.report.complete, false)
})

test('SecurityAgent evidence is checkpointed before the stop census', { timeout: 5000 }, async t => {
  const result = await controlledParent(t, 'security-evidence')
  const row = result.telemetry.find(item => item.stage === 'security-agent-detected')
  assert.ok(row)
  assert.equal(row.metadata.pid, 500)
  const checkpoint = result.events.indexOf('checkpoint:security-agent-detected')
  const firstCensus = result.events.indexOf('ps:3')
  assert.ok(checkpoint >= 0)
  assert.ok(firstCensus >= 0)
  assert.ok(checkpoint < firstCensus)
  assert.ok(result.report.securityRows.length > 0)
  assert.equal(result.report.complete, false)
  assert.equal(result.spawns, 0)
})

test('duplicate ready messages cause a protocol fault without completing the simulated launch', { timeout: 5000 }, async t => {
  const result = await controlledParent(t, 'duplicate-ready')
  assert.equal(result.spawns, 1)
  assert.equal(result.report.readyValidated, true)
  assert.ok(result.report.protocolFault)
  assert.equal(result.report.complete, false)
})

test('optional Darwin session identity may be unavailable while owned cleanup completes', { timeout: 5000 }, async t => {
  const result = await controlledParent(t, 'session-unavailable')
  assert.equal(result.spawns, 1)
  assert.equal(result.report.complete, true)
  assert.ok(result.report.rootIdentity)
  assert.equal(result.report.rootIdentity.session, undefined)
  assert.equal(result.report.childTerminal.code, 0)
  assert.equal(result.report.actorStopConfirmed, true)
  assert.equal(result.report.temporaryAbsent, true)
  assert.equal(result.report.complete, true)
})

test('a temporary-file pin failure remains attached to work and prevents simulated spawn', { timeout: 5000 }, async t => {
  const result = await controlledParent(t, 'temporary-pin')
  assert.ok(result.captureError)
  assert.ok(Array.isArray(result.report.lifecycleFailures))
  const failure = result.report.lifecycleFailures.find(row => row.stage === 'work')
  assert.ok(failure)
  assert.equal(failure.reason.message, result.captureError.message)
  assert.equal(result.spawns, 0)
})

test('ambient environment rejection stops before report or spawn and scrubs fake markers', { timeout: 5000 }, async t => {
  const result = await controlledParent(t, 'ambient-environment')
  assert.ok(result.mainFailure)
  assert.equal(result.report, null)
  assert.equal(result.spawns, 0)
  const gitAndPs = result.requests.filter(row => {
    const base = String(row.command).split('/').at(-1)
    return base === 'git' || base === 'ps'
  })
  for (const request of gitAndPs) {
    assert.ok(request.env && typeof request.env === 'object')
    assert.equal(Object.hasOwn(request.env, 'GIT_DIR'), false)
    assert.equal(Object.hasOwn(request.env, 'FAKE_PRIVATE_SENTINEL'), false)
  }
})

test('repository and census commands receive only their fixed minimal environments', { timeout: 5000 }, async t => {
  const result = await controlledParent(t, 'temporary-pin')
  const git = result.requests.filter(row => row.command === '/usr/bin/git')
  const ps = result.requests.filter(row => row.command === '/bin/ps')
  assert.ok(git.length > 0 && ps.length > 0)
  for (const request of git) {
    assert.ok(request.env && typeof request.env === 'object')
    assert.deepEqual(Object.keys(request.env).sort(), ['HOME', 'LANG', 'LC_ALL', 'PATH'])
    assert.equal(request.env.HOME, result.owner.home)
  }
  for (const request of ps) assert.deepEqual(Object.keys(request.env).sort(), ['LANG', 'LC_ALL', 'PATH'])
})
