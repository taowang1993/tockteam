import assert from 'node:assert/strict'
import { closeSync, fsyncSync, lstatSync, openSync, readFileSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { checkedFile, directoryPin } from './saved-menu-snapshot-custody-prepare.mjs'

// Saved evidence only: no process census, signal, resource sample or child launch.
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const repository = '/Users/taowang/projects/tockteam'
const proof = join(work, 'saved-menu-custody-small-proof-01.noindex')
const head = '96552b573b87e7f7a39ff9202a7fdf7f4f3ed9d6'
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const json = path => {
  const selected = checkedFile(path, 65536)
  return { selected, value: JSON.parse(selected.content.toString('utf8')) }
}
const origin = json(join(work, 'saved-menu-custody-small-tool-origin-01.json'))
assert.equal(origin.selected.sha256, 'd4aa3f68ad97183dbb14438e2636c3b9d53cc66f09707ab3531dc4e12a83caec')
// Matching a saved copy cannot establish its origin. Root supplied this copy
// directly from actual tool returns; that external trust remains a caller duty.
const actual = origin.value.phases
const proofPin = { path: proof, dev: 16777234, ino: 521502772, uid: 501, mode: 16832 }
assert.deepEqual(directoryPin(proof, true), proofPin)
const git = args => execFileSync('/usr/bin/git', args, {
  cwd: repository, encoding: 'utf8', timeout: 5000, maxBuffer: 1048576,
  env: { HOME: process.env.HOME, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C' },
})
const guard = () => {
  assert.equal(git(['rev-parse', 'HEAD']).trim(), head)
  assert.equal(git(['status', '--porcelain=v1', '-z', '--untracked-files=all']), '')
}
guard()
const plan = json(join(proof, 'launch-plan.json'))
assert.equal(plan.selected.sha256, '58f2ed45cad88a3277de4c7241b0d0e6c393904aafdadf36237d5c35787a2e18')
const sources = plan.value.files.map(pin => {
  for (const path of [pin.path, join(proof, 'programs', pin.name)]) {
    const file = checkedFile(path, 65536)
    assert.equal(file.bytes, pin.bytes); assert.equal(file.sha256, pin.sha256)
  }
  return { name: pin.name, bytes: pin.bytes, sha256: pin.sha256 }
})
assert.equal(sources.length, 14)
const phases = []
for (const phase of ['success', 'failure', 'hold']) {
  const preparation = json(join(proof, phase + '-preparation-invocation.json'))
  const parent = json(join(proof, phase + '-parent-invocation.json'))
  const collector = json(join(proof, phase + '-collector-exec-result.json'))
  for (const [kind, envelope] of [['preparation', preparation.value], ['parent', parent.value]]) {
    assert.deepEqual(envelope.executionChunks, actual[phase][kind])
    assert.deepEqual(envelope.execution, actual[phase][kind].at(-1))
    assert.equal(envelope.execution.session_id, undefined)
  }
  assert.deepEqual(collector.value, actual[phase].collector.at(-1))
  assert.equal(collector.value.exit_code, 0); assert.equal(collector.value.session_id, undefined)
  const collected = json(join(proof, phase + '-collected.json'))
  assert.deepEqual(collected.value, JSON.parse(collector.value.output.trim()))
  const c = collected.value, p = json(join(proof, phase + '-prepared.json')).value
  assert.equal(preparation.selected.sha256, c.preparationReceipt.sha256)
  assert.equal(parent.selected.sha256, c.parentReceipt.sha256)
  assert.equal(c.phase, phase); assert.equal(c.head, head); assert.equal(c.root, p.root)
  assert.equal(c.assessment.evidenceConsistent, true)
  assert.equal(c.assessment.expectedFailure, phase !== 'success')
  assert.equal(c.assessment.requiresExternalAuthentication, true)
  assert.equal(c.requiresTrustedToolReceiptOrigin, true)
  const events = actual[phase].preparation.map(x => x.output).join('').trim().split(/\r?\n/u).map(JSON.parse)
  assert.deepEqual(events.at(-1), p)
  const rootPin = directoryPin(p.root, true)
  assert.deepEqual(rootPin, events[1].rootIdentity)
  const owner = json(join(p.root, 'owner.json'))
  assert.equal(owner.selected.sha256, p.ownerSha256)
  assert.deepEqual(owner.selected.identity, p.ownerIdentity)
  const report = json(join(p.root, phase + '-result.json')), r = report.value
  assert.equal(report.selected.sha256, c.result.sha256)
  assert.deepEqual(report.selected.identity, c.result.identity)
  assert.equal(r.complete, phase === 'success')
  assert.equal(parent.value.execution.exit_code, phase === 'success' ? 0 : 1)
  assert.deepEqual(r.childTerminal, phase === 'hold' ? { code: null, signal: 'SIGTERM' } : { code: phase === 'success' ? 0 : 7, signal: null })
  assert.equal(r.watchdogFired, phase === 'hold'); assert.equal(r.actorStopConfirmed, true)
  assert.deepEqual(r.finalState.counts, { eligible: 0, remaining: 0, unresolved: 0, unknownGroup: 0 })
  assert.equal(r.temporaryAbsent, true); assert.equal(c.independentTemporaryAbsence, true)
  let absent = false
  try { lstatSync(r.temporary) } catch (error) { if (error.code !== 'ENOENT') throw error; absent = true }
  assert.equal(absent, true)
  assert.equal(r.lifecycleDrained, true); assert.equal(r.lifecycleAbandoned, false)
  assert.equal(r.finalInspectionPassed, true); assert.deepEqual(r.securityRows, [])
  assert.equal(r.resourceSnapshots.length, 1); assert.equal(p.resourceReads, 1)
  for (const record of [p.resourceRecord, ...r.resourceSnapshots]) {
    assert.equal(record.passed, true); assert.equal(record.issues, '')
    assert.equal(record.constrainedMemoryState, 'unknown-zero')
  }
  assert.equal(c.sourceFiles.length, 11); assert.equal(c.checkpoints.length, 6)
  for (const pin of [...c.sourceFiles.map(x => ({ ...x, name: 'frozen/' + x.name })), ...c.checkpoints]) {
    const file = checkedFile(join(p.root, pin.name), 65536)
    assert.equal(file.sha256, pin.sha256); assert.deepEqual(file.identity, pin.identity)
  }
  for (const key of ['nativeAddonLoaded', 'largeFixtureCreated', 'performanceMeasured', 'launchApproved', 'requirementAuditComplete', 'fullGoalComplete']) assert.equal(r[key], false)
  phases.push({ phase, root: p.root, rootIdentity: rootPin, ownerSha256: p.ownerSha256,
    preparation: { receipt: actual[phase].preparation[0].chunk_id, exitCode: 0, sha256: preparation.selected.sha256, resource: p.resourceRecord },
    parent: { receipt: actual[phase].parent[0].chunk_id, exitCode: parent.value.execution.exit_code, sha256: parent.selected.sha256,
      operationalComplete: r.complete, childTerminal: r.childTerminal, watchdogFired: r.watchdogFired, actorStopConfirmed: true,
      finalActorCounts: r.finalState.counts, actorEvidenceTruncated: r.actorEvidenceTruncated,
      temporaryAbsent: true, lifecycleDrained: true, lifecycleAbandoned: false, resource: r.resourceSnapshots[0], securityAgentRows: 0 },
    collector: { receipt: collector.value.chunk_id, exitCode: 0, sha256: collector.selected.sha256, assessment: c.assessment,
      independentTemporaryAbsence: true, sourceFiles: 11, checkpoints: 6, resultSha256: report.selected.sha256, collectedSha256: collected.selected.sha256 },
  })
}
const ledger = readFileSync(join(repository, '.beads/reports/2026-11-01-raycast-full-parallel-hash-attempt/compatibility-ledger.json'))
assert.equal(sha(ledger), '09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257')
guard()
const summary = { schemaVersion: 1, kind: 'small-inert-snapshot-custody-matrix', head, proofDirectory: proof, proofIdentity: proofPin,
  planSha256: plan.selected.sha256, toolOriginSha256: origin.selected.sha256, sourceFiles: sources, phases,
  actualToolReturnsMatchedByRoot: 9, receiptOriginRequiresExternalTrust: true, resourceSamples: 6, allResourceSamplesPassed: true,
  smallCustodyMatrixComplete: true,
  actorEvidenceTruncationMeaning: 'Bounded 96-character command projections retain complete byte counts and SHA-256; this is not full command text or a sandbox proof.',
  currentLedgerSha256: sha(ledger), productSourceCommit: 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f', nativeAddonLoaded: false,
  largeFixtureCreated: false, performanceMeasured: false, largeLaunchApproved: false, requirementAuditComplete: false, fullGoalComplete: false }
const bytes = Buffer.from(JSON.stringify(summary, null, 2) + '\n'), target = join(work, 'saved-menu-custody-small-matrix-01.json')
const fd = openSync(target, 'wx', 0o600)
try { writeFileSync(fd, bytes); fsyncSync(fd) } finally { closeSync(fd) }
assert.ok(checkedFile(target, 65536).content.equals(bytes)); assert.deepEqual(directoryPin(proof, true), proofPin)
console.log(JSON.stringify({ event: 'small-custody-matrix-saved', path: target, bytes: bytes.length, sha256: sha(bytes),
  phases: phases.map(x => ({ phase: x.phase, parentExit: x.parent.exitCode, child: x.parent.childTerminal, operationalComplete: x.parent.operationalComplete, collectorExit: x.collector.exitCode })),
  resourceSamples: 6, actualToolReturnsMatchedByRoot: 9, largeLaunchApproved: false, fullGoalComplete: false }))
