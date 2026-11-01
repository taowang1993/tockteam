// Pure fake metadata. These PID/UID values are never OS query or signal targets.
export function custodyEvidence(phase = 'success') {
  const root = '/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-custody.noindex-fake-evidence'
  const head = '96552b573b87e7f7a39ff9202a7fdf7f4f3ed9d6', ownerSha256 = 'c'.repeat(64), success = phase === 'success'
  const expected = { phase, root, head, ownerSha256 }
  const owner = { schemaVersion: 1, purpose: 'snapshot-custody-control', phase, head, home: '/fake-preserved-home',
    root: { path: root, dev: 19, ino: 23, uid: 17, mode: 0o40700 }, frozen: { path: root + '/frozen', dev: 19, ino: 29, uid: 17, mode: 0o40700 } }
  const identity = { pid: 74, parent: 73, group: 74, uid: 17, birth: 'Sun Nov 1 00:00:00 2026', command: '/fixed/fake-node child' }
  const result = { schemaVersion: 1, phase, root, head, ownerSha256, completionAssessmentOnly: true,
    complete: success, actualChildLaunched: true, released: true, readyValidated: true, rootIdentity: identity, observed: [identity], observedCount: 1,
    childTerminal: { code: success ? 0 : phase === 'failure' ? 7 : null, signal: phase === 'hold' ? 'SIGTERM' : null },
    finalState: { eligible: [], remaining: [], unresolved: [], unknownGroup: [], counts: { eligible: 0, remaining: 0, unresolved: 0, unknownGroup: 0 } },
    actorStopConfirmed: true, finalInspectionPassed: true, temporary: root + '/' + phase + '-tmp.noindex', temporaryAbsent: true,
    lifecycleDrained: true, lifecycleAbandoned: false, drainFailure: null, protocolFault: null, progressFailure: null, watchdogFired: phase === 'hold',
    lifecycleOutcome: { admitted: true, workStarted: true, workCompleted: success, actorsStopped: true, fixtureRemoved: true,
      checkpointFailed: false, terminalEvidenceWritten: true, failureCount: success ? 0 : 1, success },
    lifecycleFailures: success ? [] : [{ stage: 'work', reason: { message: 'Snapshot custody child did not exit successfully' } }],
    faults: success ? [] : [{ stage: 'supervision', reason: { message: phase === 'hold' ? 'Snapshot custody work deadline exceeded' : 'Snapshot lifecycle failed' } }], securityRows: [],
    nativeAddonLoaded: false, largeFixtureCreated: false, performanceMeasured: false, launchApproved: false, requirementAuditComplete: false, fullGoalComplete: false }
  const summary = { phase, complete: success, resultSaved: true, resultSaveFailure: null, actorStopConfirmed: true,
    temporaryAbsent: true, finalInspectionPassed: true, faults: success ? 0 : 1, result: root + '/' + phase + '-result.json' }
  return { expected, owner, result, summary, exitCode: success ? 0 : 1 }
}
