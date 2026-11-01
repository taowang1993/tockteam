import { basename, dirname, join, resolve } from 'node:path'
import { types } from 'node:util'

const check = (condition, label) => { if (!condition) throw new TypeError(`Invalid custody evidence: ${label}`) }
const record = value => {
  check(value !== null && typeof value === 'object' && !types.isProxy(value), 'plain record')
  const prototype = Object.getPrototypeOf(value)
  check(prototype === Object.prototype || prototype === null, 'record prototype')
  return value
}
const own = (value, key) => {
  const descriptor = Object.getOwnPropertyDescriptor(record(value), key)
  check(descriptor && Object.hasOwn(descriptor, 'value'), `own ${key}`)
  return descriptor.value
}
const equal = (value, key, expected) => check(own(value, key) === expected, key)
const unsigned = (value, label) => {
  check(Number.isSafeInteger(value) && value >= 0 && !Object.is(value, -0), label)
  return value
}
const listLength = value => {
  check(value !== null && typeof value === 'object' && !types.isProxy(value) && Array.isArray(value), 'array')
  check(Object.getPrototypeOf(value) === Array.prototype, 'array prototype')
  const length = Object.getOwnPropertyDescriptor(value, 'length')?.value
  check(Number.isSafeInteger(length) && length >= 0 && length <= 64, 'array bound')
  return length
}
const first = value => {
  check(listLength(value) === 1, 'single evidence row')
  const descriptor = Object.getOwnPropertyDescriptor(value, '0')
  check(descriptor && Object.hasOwn(descriptor, 'value'), 'own array entry')
  return record(descriptor.value)
}
const directory = (value, path) => {
  equal(value, 'path', path)
  for (const key of ['dev', 'ino', 'uid', 'mode']) unsigned(own(value, key), key)
  const mode = own(value, 'mode')
  check(mode <= 0o177777 && (mode & 0o170000) === 0o040000 && (mode & 0o777) === 0o700, 'private directory mode')
}

/** Pure bounded data join. Callers authenticate files, invocation and disk cleanup separately; no OS authority. */
export function assessSnapshotCustodyPhase(input) {
  const expected = record(own(input, 'expected')), owner = record(own(input, 'owner'))
  const result = record(own(input, 'result')), summary = record(own(input, 'summary'))
  const phase = own(expected, 'phase'), root = own(expected, 'root'), head = own(expected, 'head'), ownerSha256 = own(expected, 'ownerSha256')
  check(['success', 'failure', 'hold'].includes(phase), 'phase')
  check(typeof root === 'string' && root.length <= 1024 && resolve(root) === root && dirname(root) === '/Users/taowang/Documents/Codex/2026-10-31/read/work', 'root')
  check(/^saved-menu-custody\.noindex-[A-Za-z0-9][A-Za-z0-9-]{0,63}$/u.test(basename(root)), 'root name')
  check(typeof head === 'string' && /^[0-9a-f]{40}$/u.test(head), 'head')
  check(typeof ownerSha256 === 'string' && /^[0-9a-f]{64}$/u.test(ownerSha256), 'owner digest')
  equal(owner, 'schemaVersion', 1); equal(owner, 'purpose', 'snapshot-custody-control')
  equal(owner, 'phase', phase); equal(owner, 'head', head)
  const rootPin = own(owner, 'root'), frozenPin = own(owner, 'frozen')
  directory(rootPin, root); directory(frozenPin, join(root, 'frozen')); equal(frozenPin, 'uid', own(rootPin, 'uid'))
  equal(result, 'schemaVersion', 1); equal(result, 'phase', phase); equal(result, 'root', root)
  equal(result, 'head', head); equal(result, 'ownerSha256', ownerSha256); equal(result, 'completionAssessmentOnly', true)
  equal(summary, 'phase', phase); equal(summary, 'result', join(root, `${phase}-result.json`))
  equal(summary, 'resultSaved', true); equal(summary, 'resultSaveFailure', null)
  for (const value of [result, summary]) for (const key of ['actorStopConfirmed', 'temporaryAbsent', 'finalInspectionPassed']) equal(value, key, true)
  equal(result, 'temporary', join(root, `${phase}-tmp.noindex`))
  for (const key of ['actualChildLaunched', 'released', 'readyValidated', 'lifecycleDrained']) equal(result, key, true)
  equal(result, 'lifecycleAbandoned', false)
  for (const key of ['drainFailure', 'protocolFault', 'progressFailure']) equal(result, key, null)
  for (const key of ['nativeAddonLoaded', 'largeFixtureCreated', 'performanceMeasured', 'launchApproved', 'requirementAuditComplete', 'fullGoalComplete']) equal(result, key, false)
  check(listLength(own(result, 'securityRows')) === 0, 'SecurityAgent evidence')
  const finalState = own(result, 'finalState'), counts = own(finalState, 'counts')
  for (const key of ['eligible', 'remaining', 'unresolved', 'unknownGroup']) {
    check(listLength(own(finalState, key)) === 0, 'final actor rows'); equal(counts, key, 0)
  }
  const identity = own(result, 'rootIdentity'), pid = own(identity, 'pid'), parent = own(identity, 'parent')
  check(Number.isSafeInteger(pid) && pid > 1 && Number.isSafeInteger(parent) && parent > 1 && pid !== parent, 'child and parent identities')
  equal(identity, 'group', pid); equal(identity, 'uid', own(rootPin, 'uid'))
  const birth = own(identity, 'birth')
  check(typeof birth === 'string' && birth.length <= 128 && /^(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun) (?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec) \d{1,2} \d{2}:\d{2}:\d{2} \d{4}$/u.test(birth), 'birth identity')
  equal(result, 'observedCount', 1)
  const observed = first(own(result, 'observed'))
  for (const key of ['pid', 'parent', 'group', 'uid', 'birth']) equal(observed, key, own(identity, key))
  const success = phase === 'success', hold = phase === 'hold', outcome = own(result, 'lifecycleOutcome')
  equal(input, 'exitCode', success ? 0 : 1)
  equal(result, 'complete', success); equal(summary, 'complete', success); equal(result, 'watchdogFired', hold)
  for (const key of ['admitted', 'workStarted', 'actorsStopped', 'fixtureRemoved', 'terminalEvidenceWritten']) equal(outcome, key, true)
  equal(outcome, 'checkpointFailed', false); equal(outcome, 'workCompleted', success); equal(outcome, 'success', success)
  equal(outcome, 'failureCount', success ? 0 : 1)
  const terminal = own(result, 'childTerminal')
  equal(terminal, 'code', hold ? null : success ? 0 : 7); equal(terminal, 'signal', hold ? 'SIGTERM' : null)
  const failures = own(result, 'lifecycleFailures'), faults = own(result, 'faults')
  check(listLength(failures) === (success ? 0 : 1), 'lifecycle failure count')
  check(listLength(faults) === (success ? 0 : 1), 'supervision fault count')
  equal(summary, 'faults', success ? 0 : 1)
  if (!success) {
    const failure = first(failures), fault = first(faults)
    equal(failure, 'stage', 'work'); equal(own(failure, 'reason'), 'message', 'Snapshot custody child did not exit successfully')
    equal(fault, 'stage', 'supervision'); equal(own(fault, 'reason'), 'message', hold ? 'Snapshot custody work deadline exceeded' : 'Snapshot lifecycle failed')
  }
  return Object.freeze({ phase, evidenceConsistent: true, expectedFailure: !success, requiresExternalAuthentication: true })
}
