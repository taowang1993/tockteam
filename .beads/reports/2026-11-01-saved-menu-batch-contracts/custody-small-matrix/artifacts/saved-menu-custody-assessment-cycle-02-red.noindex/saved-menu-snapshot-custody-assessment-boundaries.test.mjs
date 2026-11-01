import assert from 'node:assert/strict'
import test from 'node:test'
import { assessSnapshotCustodyPhase } from './saved-menu-snapshot-custody-assessment.mjs'
import { custodyEvidence } from './saved-menu-custody-assessment-fixture.mjs'

// All identity and process fields below are inert fixture metadata; no PID is used with an OS API.
const fresh = phase => custodyEvidence(phase)

test('success, failure, and hold fixtures return frozen phase assessments', () => {
  for (const phase of ['success', 'failure', 'hold']) {
    const assessment = assessSnapshotCustodyPhase(fresh(phase))
    assert.deepEqual(assessment, {
      phase,
      evidenceConsistent: true,
      expectedFailure: phase !== 'success',
      requiresExternalAuthentication: true,
    })
    assert.equal(Object.isFrozen(assessment), true)
  }
})

test('expected, owner, result, and summary anchors must agree on existing phase and identity fields', () => {
  const mutations = [
    ['expected phase', input => { input.expected.phase = 'failure' }],
    ['expected root', input => { input.expected.root += '/other' }],
    ['expected head', input => { input.expected.head = '0'.repeat(40) }],
    ['expected owner digest', input => { input.expected.ownerSha256 = 'd'.repeat(64) }],
    ['owner phase', input => { input.owner.phase = 'failure' }],
    ['owner head', input => { input.owner.head = '0'.repeat(40) }],
    ['owner root path', input => { input.owner.root.path += '/other' }],
    ['owner frozen path', input => { input.owner.frozen.path += '/other' }],
    ['result phase', input => { input.result.phase = 'failure' }],
    ['result root', input => { input.result.root += '/other' }],
    ['result head', input => { input.result.head = '0'.repeat(40) }],
    ['result owner digest', input => { input.result.ownerSha256 = 'd'.repeat(64) }],
    ['result temporary path', input => { input.result.temporary += '/other' }],
    ['summary phase', input => { input.summary.phase = 'failure' }],
    ['summary result path', input => { input.summary.result += '/other' }],
  ]
  for (const [label, mutate] of mutations) {
    const input = fresh('success')
    mutate(input)
    assert.throws(() => assessSnapshotCustodyPhase(input), TypeError, label)
  }
})

test('summary persistence, report completion, and saved-result state are required', () => {
  const mutations = [
    ['missing resultSaved', input => { delete input.summary.resultSaved }],
    ['result not saved', input => { input.summary.resultSaved = false }],
    ['save failure retained', input => { input.summary.resultSaveFailure = new Error('save failed') }],
    ['missing result save failure field', input => { delete input.summary.resultSaveFailure }],
    ['summary incomplete', input => { input.summary.complete = false }],
    ['report incomplete', input => { input.result.complete = false }],
    ['assessment-only flag absent', input => { input.result.completionAssessmentOnly = false }],
  ]
  for (const [label, mutate] of mutations) {
    const input = fresh('success')
    mutate(input)
    assert.throws(() => assessSnapshotCustodyPhase(input), TypeError, label)
  }
})

test('actor, temporary-root, final-inspection, and lifecycle cleanup acknowledgements must be confirmed', () => {
  const mutations = [
    ['actor stop not confirmed', input => { input.result.actorStopConfirmed = false }],
    ['summary actor stop not confirmed', input => { input.summary.actorStopConfirmed = false }],
    ['temporary still present', input => { input.result.temporaryAbsent = false }],
    ['summary temporary still present', input => { input.summary.temporaryAbsent = false }],
    ['final inspection failed', input => { input.result.finalInspectionPassed = false }],
    ['summary final inspection failed', input => { input.summary.finalInspectionPassed = false }],
    ['lifecycle not drained', input => { input.result.lifecycleDrained = false }],
    ['lifecycle abandoned', input => { input.result.lifecycleAbandoned = true }],
    ['drain failure retained', input => { input.result.drainFailure = { message: 'drain failed' } }],
    ['protocol fault retained', input => { input.result.protocolFault = { message: 'protocol fault' } }],
    ['progress failure retained', input => { input.result.progressFailure = { message: 'progress failed' } }],
    ['lifecycle actor stop failed', input => { input.result.lifecycleOutcome.actorsStopped = false }],
    ['lifecycle work incomplete', input => { input.result.lifecycleOutcome.workCompleted = false }],
    ['lifecycle fixture removal failed', input => { input.result.lifecycleOutcome.fixtureRemoved = false }],
    ['lifecycle checkpoint failed', input => { input.result.lifecycleOutcome.checkpointFailed = true }],
    ['terminal evidence not written', input => { input.result.lifecycleOutcome.terminalEvidenceWritten = false }],
    ['lifecycle success not confirmed', input => { input.result.lifecycleOutcome.success = false }],
    ['lifecycle failure count is nonzero', input => { input.result.lifecycleOutcome.failureCount = 1 }],
    ['unexpected lifecycle fault', input => { input.result.faults.push({ stage: 'work', reason: { message: 'unexpected' } }) }],
    ['summary reports a fault', input => { input.summary.faults = 1 }],
  ]
  for (const [label, mutate] of mutations) {
    const input = fresh('success')
    mutate(input)
    assert.throws(() => assessSnapshotCustodyPhase(input), TypeError, label)
  }
})

test('security rows, unresolved final state, and nonzero final counts refuse success', () => {
  const mutations = [
    ['security agent found', input => { input.result.securityRows.push({ pid: 500 }) }],
    ['eligible row', input => { input.result.finalState.eligible.push({ group: 1 }) }],
    ['remaining row', input => { input.result.finalState.remaining.push({ pid: 74 }) }],
    ['unknown group row', input => { input.result.finalState.unknownGroup.push({ group: 2 }) }],
    ['unresolved row', input => { input.result.finalState.unresolved.push({ pid: 74 }) }],
    ['eligible count', input => { input.result.finalState.counts.eligible = 1 }],
    ['remaining count', input => { input.result.finalState.counts.remaining = 1 }],
    ['unknown group count', input => { input.result.finalState.counts.unknownGroup = 1 }],
    ['unresolved count', input => { input.result.finalState.counts.unresolved = 1 }],
  ]
  for (const [label, mutate] of mutations) {
    const input = fresh('success')
    mutate(input)
    assert.throws(() => assessSnapshotCustodyPhase(input), TypeError, label)
  }
})

test('fake root identity fields and prohibited completion flags are validated', () => {
  const identityMutations = [
    ['child pid', identity => { identity.pid = 1 }],
    ['parent pid', identity => { identity.parent = 1 }],
    ['process group', identity => { identity.group = 1 }],
    ['uid', identity => { identity.uid = 18 }],
    ['birth', identity => { identity.birth = '' }],
  ]
  for (const [label, mutate] of identityMutations) {
    const input = fresh('success')
    mutate(input.result.rootIdentity)
    assert.throws(() => assessSnapshotCustodyPhase(input), TypeError, label)
  }
  const flagMutations = [
    ['native addon', 'nativeAddonLoaded'], ['large fixture', 'largeFixtureCreated'],
    ['performance', 'performanceMeasured'], ['launch approval', 'launchApproved'],
    ['requirement audit', 'requirementAuditComplete'], ['full goal', 'fullGoalComplete'],
  ]
  for (const [label, field] of flagMutations) {
    const input = fresh('success')
    input.result[field] = true
    assert.throws(() => assessSnapshotCustodyPhase(input), TypeError, label)
  }
})

test('negative assessments preserve the failed operational input instead of promoting it', () => {
  for (const phase of ['failure', 'hold']) {
    const input = fresh(phase), before = structuredClone(input)
    const assessment = assessSnapshotCustodyPhase(input)
    assert.deepEqual(assessment, { phase, evidenceConsistent: true, expectedFailure: true, requiresExternalAuthentication: true })
    assert.equal(Object.isFrozen(assessment), true)
    assert.deepEqual(input, before)
  }
})

test('negative controls reject changed exits, child terminal data, watchdog, lifecycle, and fault history', () => {
  const mutations = [
    ['failure exit zero', input => { input.exitCode = 0 }],
    ['hold exit zero', input => { input.exitCode = 0 }, 'hold'],
    ['failure child code', input => { input.result.childTerminal.code = 8 }],
    ['failure child signal', input => { input.result.childTerminal.signal = 'SIGTERM' }],
    ['hold child signal', input => { input.result.childTerminal.signal = null }, 'hold'],
    ['hold child code', input => { input.result.childTerminal.code = 0 }, 'hold'],
    ['hold forced kill', input => { input.result.childTerminal.signal = 'SIGKILL' }, 'hold'],
    ['hold watchdog missing', input => { input.result.watchdogFired = false }, 'hold'],
    ['failure unexpected watchdog', input => { input.result.watchdogFired = true }],
    ['failure promoted report', input => { input.result.complete = true }],
    ['failure promoted summary', input => { input.summary.complete = true }],
    ['failure wrong count', input => { input.result.lifecycleOutcome.failureCount = 0 }],
    ['failure promoted lifecycle', input => { input.result.lifecycleOutcome.success = true }],
    ['failure work unexpectedly completed', input => { input.result.lifecycleOutcome.workCompleted = true }],
    ['failure cleanup changed', input => { input.result.lifecycleOutcome.actorsStopped = false }],
    ['extra fault', input => { input.result.faults.push({ stage: 'extra', reason: { message: 'unexpected' } }) }],
    ['wrong fault stage', input => { input.result.faults[0].stage = 'other' }],
    ['wrong fault reason', input => { input.result.faults[0].reason.message = 'unrelated error' }],
    ['hold wrong fault reason', input => { input.result.faults[0].reason.message = 'unrelated error' }, 'hold'],
    ['missing lifecycle failure', input => { input.result.lifecycleFailures = [] }],
    ['wrong work stage', input => { input.result.lifecycleFailures[0].stage = 'admission' }],
    ['wrong work reason', input => { input.result.lifecycleFailures[0].reason.message = 'unrelated error' }],
    ['wrong summary fault count', input => { input.summary.faults = 0 }],
    ['extra lifecycle failure', input => { input.result.lifecycleFailures.push({ stage: 'stop', reason: { message: 'extra' } }) }],
  ]
  for (const [label, mutate, phase = 'failure'] of mutations) {
    const input = fresh(phase)
    mutate(input)
    assert.throws(() => assessSnapshotCustodyPhase(input), TypeError, label)
  }
})

test('paired invalid scalar metadata is refused even when the compared records agree', () => {
  const mutations = [
    ['invalid matched head', input => { input.expected.head = input.owner.head = input.result.head = 'bad' }],
    ['invalid matched digest', input => { input.expected.ownerSha256 = input.result.ownerSha256 = 'bad' }],
    ['relative matched root', input => {
      input.expected.root = input.owner.root.path = input.result.root = 'relative'
      input.owner.frozen.path = 'relative/frozen'; input.result.temporary = 'relative/success-tmp.noindex'; input.summary.result = 'relative/success-result.json'
    }],
    ['matched small child and group', input => { input.result.rootIdentity.pid = input.result.rootIdentity.group = 1 }],
    ['parent equals child', input => { input.result.rootIdentity.parent = input.result.rootIdentity.pid }],
    ['matched negative uid', input => { input.owner.root.uid = input.owner.frozen.uid = input.result.rootIdentity.uid = -1 }],
    ['invalid directory mode', input => { input.owner.root.mode = 0o40777 }],
    ['invalid directory device', input => { input.owner.root.dev = Number.NaN }],
    ['invalid directory inode', input => { input.owner.root.ino = Number.POSITIVE_INFINITY }],
    ['unavailable birth', input => { input.result.rootIdentity.birth = '-' }],
  ]
  for (const [label, mutate] of mutations) {
    const input = fresh('success'); mutate(input)
    assert.throws(() => assessSnapshotCustodyPhase(input), TypeError, label)
  }
  const input = fresh('failure')
  input.expected.phase = input.owner.phase = input.result.phase = input.summary.phase = 'other'
  input.result.temporary = input.expected.root + '/other-tmp.noindex'; input.summary.result = input.expected.root + '/other-result.json'
  assert.throws(() => assessSnapshotCustodyPhase(input), TypeError)
})

test('expected negative exits do not bypass shared ownership, persistence and cleanup checks', () => {
  const mutations = [
    input => { input.result.ownerSha256 = 'd'.repeat(64) },
    input => { input.summary.resultSaved = false },
    input => { input.result.actorStopConfirmed = false },
    input => { input.result.temporaryAbsent = false },
    input => { input.result.finalInspectionPassed = false },
    input => { input.result.securityRows.push({ pid: 500 }) },
    input => { input.result.finalState.counts.unknownGroup = 1 },
    input => { input.result.protocolFault = { message: 'wrong packet' } },
  ]
  for (const phase of ['failure', 'hold']) {
    assert.equal(assessSnapshotCustodyPhase(fresh(phase)).evidenceConsistent, true)
    for (const mutate of mutations) {
      const input = fresh(phase); mutate(input)
      assert.throws(() => assessSnapshotCustodyPhase(input), TypeError)
    }
  }
})

test('null, missing, accessor, class, and proxy critical records fail without invoking hooks', () => {
  let getterCalls = 0, proxyCalls = 0
  const proxy = value => new Proxy(value, {
    getPrototypeOf() { proxyCalls++; return Object.prototype },
    ownKeys() { proxyCalls++; return Reflect.ownKeys(value) },
    getOwnPropertyDescriptor() { proxyCalls++; return { configurable: true, enumerable: true, value: 'trap' } },
    get() { proxyCalls++; return 'trap' },
  })
  const cases = [
    ['null input', () => null],
    ['missing summary', () => { const input = fresh('success'); delete input.summary; return input }],
    ['missing root path', () => { const input = fresh('success'); delete input.owner.root.path; return input }],
    ['accessor expected phase', () => { const input = fresh('success'); Object.defineProperty(input.expected, 'phase', { enumerable: true, configurable: true, get() { getterCalls++; return 'success' } }); return input }],
    ['accessor summary result', () => { const input = fresh('success'); Object.defineProperty(input.summary, 'result', { enumerable: true, configurable: true, get() { getterCalls++; return 'fake' } }); return input }],
    ['class root record', () => { const input = fresh('success'); class Root { constructor(value) { Object.assign(this, value) } }; input.owner.root = new Root(input.owner.root); return input }],
    ['proxied top-level input', () => proxy(fresh('success'))],
    ['proxied expected record', () => { const input = fresh('success'); input.expected = proxy(input.expected); return input }],
    ['proxied root identity', () => { const input = fresh('success'); input.result.rootIdentity = proxy(input.result.rootIdentity); return input }],
    ['proxied final state', () => { const input = fresh('success'); input.result.finalState = proxy(input.result.finalState); return input }],
  ]
  for (const [label, makeInput] of cases) assert.throws(() => assessSnapshotCustodyPhase(makeInput()), TypeError, label)
  assert.equal(getterCalls, 0)
  assert.equal(proxyCalls, 0)
})
