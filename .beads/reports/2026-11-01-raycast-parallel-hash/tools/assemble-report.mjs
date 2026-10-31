import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
import { repo, workBase, sha256, record } from './parallel-hash-inputs.mjs'

const rel = '.beads/reports/2026-11-01-raycast-parallel-hash', destination = join(repo, rel)
const oldRel = '.beads/reports/2026-11-01-raycast-reconciled-source-mac-package/compatibility-ledger.json'
const oldPath = join(repo, oldRel), oldBytes = readFileSync(oldPath)
assert.equal(sha256(oldBytes), 'a76e49e5aa948ff35d67377b7a4a5d058a19ddca5f65f9dba3e240c5d2eff569')
const old = JSON.parse(oldBytes), summary = JSON.parse(readFileSync(join(workBase, 'parallel-hash-summary.json')))
assert.equal(execFileSync('/usr/bin/git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim(), '1e1f09c0f03dfdc767d04c72de2f0be842736d42')
assert.equal(execFileSync('/usr/bin/git', ['status', '--porcelain'], { cwd: repo, encoding: 'utf8' }), '')
assert.equal(Object.keys(old.verification).length, 275)
assert.equal(old.sourcePins.length, 1057)
assert.equal(old.requirements.length, 37)
assert.equal(old.requirements.reduce((sum, row) => sum + row.members.length, 0), 131)
assert.equal(old.explicitExceptions.length, 3)
assert.equal(old.invariants.length, 6)
const sources = old.sourcePins.map(expected => {
  const actual = record(join(repo, expected.path))
  assert.equal(actual.sha256, expected.sha256)
  return { path: expected.path, bytes: actual.bytes, sha256: actual.sha256 }
})
assert.equal(summary.materialGain, true)
assert.equal(summary.oneGiBMeasurementComplete, false)
const packPath = join(workBase, 'parallel-hash-evidence.json.gz'), packBytes = readFileSync(packPath)
assert.equal(sha256(packBytes), 'c0c4a71c6578bee354c0f11893b703e08845b30f8aa7cc19234885e2478cf868')
const receipt = JSON.parse(readFileSync(join(workBase, 'parallel-hash-evidence-receipt.json')))
const raw = gunzipSync(packBytes), pack = JSON.parse(raw)
assert.equal(receipt.fileCount, 123); assert.equal(pack.files.length, 123)
assert.equal(receipt.rawSha256, sha256(raw)); assert.equal(receipt.gzipSha256, sha256(packBytes))
assert.equal(new Set(pack.files.map(row => row.name)).size, 123)
for (const row of pack.files) {
  const bytes = Buffer.from(row.base64, 'base64')
  assert.equal(bytes.length, row.bytes); assert.equal(sha256(bytes), row.sha256)
}
const copies = [
  ['report.md', 'parallel-hash-report.md'], ['summary.json', 'parallel-hash-summary.json'], ['evidence.json.gz', 'parallel-hash-evidence.json.gz'], ['evidence-receipt.json', 'parallel-hash-evidence-receipt.json'], ['evidence-config.json', 'parallel-hash-pack-config.json'], ['evidence.stdout.log', 'parallel-hash-pack.log'], ['post-review.md', 'parallel-hash-post-review.md'], ['goal-observation.json', 'parallel-hash-goal-observation.json'],
  ['tools/pack-evidence.mjs', 'parallel-hash-pack-evidence.mjs'], ['tools/analyze-saved.mjs', 'parallel-hash-analyze-saved.mjs'], ['tools/assemble-report.mjs', 'assemble-parallel-hash-report.mjs'], ['tools/prepare-pack-config.mjs', 'prepare-parallel-hash-pack-config.mjs'],
  ['tools/native.cc', 'parallel-hash.cc'], ['tools/boundary-checks.mjs', 'parallel-hash-checks.mjs'], ['tools/limited-workload.mjs', 'parallel-hash-limited-workload.mjs'], ['tools/limited-measure.mjs', 'parallel-hash-limited-measure.mjs'], ['tools/limited-create-owner.mjs', 'parallel-hash-limited-create-owner.mjs'], ['tools/limited-driver.mjs', 'parallel-hash-limited-driver.mjs'], ['tools/supervisor.mjs', 'parallel-hash-supervisor.mjs'], ['tools/inputs.mjs', 'parallel-hash-inputs.mjs'], ['tools/process-custody.mjs', 'current-compatibility-build-process-custody.mjs'],
]
const planned = copies.map(([path, name]) => {
  const origin = join(workBase, name), bytes = readFileSync(origin)
  return { path, origin, bytes, sha256: sha256(bytes) }
})
const measurement = pack.files.find(row => row.name === 'runs/limited/measurement.json')
assert.equal(measurement.sha256, summary.measurementSha256)
const packedSummary = pack.files.find(row => row.name === 'preparation/parallel-hash-summary.json')
const summaryBytes = readFileSync(join(workBase, 'parallel-hash-summary.json'))
assert.equal(packedSummary.sha256, sha256(summaryBytes))
assert.ok(Buffer.from(packedSummary.base64, 'base64').equals(summaryBytes))
const entry = {
  state: 'passed-limited-private-cpu-probe-only', sourceHead: 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f', executionHead: '1e1f09c0f03dfdc767d04c72de2f0be842736d42',
  inputLedger: { path: oldRel, bytes: oldBytes.length, sha256: sha256(oldBytes) },
  report: { path: `${rel}/report.md`, bytes: planned.find(row => row.path === 'report.md').bytes.length, sha256: planned.find(row => row.path === 'report.md').sha256 },
  evidence: { path: `${rel}/evidence.json.gz`, files: 123, bytes: packBytes.length, sha256: sha256(packBytes) },
  summary: { path: `${rel}/summary.json`, sha256: planned.find(row => row.path === 'summary.json').sha256 },
  privateBoundaryChecksPassed: 89, measuredJobs: 8, measuredFiles: 1024, measuredSpanBytes: 133730964, samplesPerMethod: 3, batchesPerSample: 1,
  medians: summary.medians, nativeFourToNodeRatio: summary.ratio, nativeFourMaximumBatchMs: summary.maxNativeFourBatchMs, limitedGatePassed: true,
  capturedActorRows: 10, allPhaseActorsTerminal: true, allPhaseCleanupPassed: true, preservedFailures: ['missing SDK standard headers', 'Node registration macro function-pointer cast', 'planned1GiB memory guard declined'],
  experimentalCpuNativeAddonLoaded: true, productNativeAddonLoaded: false, oneGiBMeasurementComplete: false, saved64MaximumMs: 735.324, savedMenuPauseFixed: false,
  productIntegrated: false, productBuilt: false, appLaunched: false, installedAcceptance: false, nativeAcceptance: false, visualAcceptance: false, providerAcceptance: false, humanAcceptance: false, semanticAcceptance: false, fullAcceptance: false, sourceIndexComplete: false, requirementAuditComplete: false, goalComplete: false,
  limitations: ['128MiB warmed preframed memory-only comparison; not1GiB, filesystem or restoration timing', 'Same-UID/no-concurrent-writer custody; captured rows are not exhaustive global-process proof', 'Exact Node/V8 prototype only; full Apple SDK/system dependency provenance and full stage integrity were not established'],
}
assert.equal(Object.hasOwn(old.verification, 'boundedParallelHashProbe'), false)
const ledger = structuredClone(old)
ledger.verification.boundedParallelHashProbe = entry
ledger.currentParallelHashProbe = structuredClone(entry)
const inherited = structuredClone(ledger)
delete inherited.verification.boundedParallelHashProbe; delete inherited.currentParallelHashProbe
assert.deepEqual(inherited, old)
assert.equal(Object.keys(ledger.verification).length, 276)
for (const key of ['sourceIndexComplete', 'requirementAuditComplete', 'fullAcceptance', 'goalComplete']) assert.equal(ledger[key], false)
const ledgerBytes = Buffer.from(JSON.stringify(ledger, null, 2) + '\n')
planned.push({ path: 'compatibility-ledger.json', origin: null, bytes: ledgerBytes, sha256: sha256(ledgerBytes) })
try { lstatSync(destination); throw Error('Publication destination already exists') } catch (error) { if (error.code !== 'ENOENT') throw error }
// Nothing is overwritten: a partial publication remains uncommitted on failure.
mkdirSync(destination, { mode: 0o755 })
for (const item of planned) {
  const path = join(destination, item.path)
  if (item.path.startsWith('tools/')) mkdirSync(join(destination, 'tools'), { recursive: true })
  writeFileSync(path, item.bytes, { flag: 'wx', mode: 0o644 })
  assert.equal(sha256(readFileSync(path)), item.sha256)
}
const artifacts = planned.map(row => ({ path: row.path, bytes: row.bytes.length, sha256: row.sha256, ...(row.origin ? { originalPath: row.origin } : {}) }))
const checks = { schemaVersion: 1, report: rel, sourceHead: entry.sourceHead, executionHead: entry.executionHead, artifacts, sources, references: [{ path: oldRel, bytes: oldBytes.length, sha256: sha256(oldBytes) }], counts: { groups: 37, clauses: 131, exclusions: 3, invariants: 6, sourcePins: 1057, previousVerifications: 275, verifications: 276, boundaryChecks: 89, measuredJobs: 8, measuredFiles: 1024, measuredSpanBytes: 133730964, capturedActorRows: 10 }, flags: { privateCpuPrototypeChecked: true, limitedCpuGatePassed: true, oneGiBMeasurementComplete: false, savedMenuPauseFixed: false, productIntegrated: false, appLaunched: false, nativeAcceptance: false, visualAcceptance: false, installedAcceptance: false, providerAcceptance: false, humanAcceptance: false, fullAcceptance: false, goalComplete: false } }
writeFileSync(join(destination, 'checks.json'), JSON.stringify(checks, null, 2) + '\n', { flag: 'wx', mode: 0o644 })
assert.equal(sha256(readFileSync(oldPath)), sha256(oldBytes))
for (const row of sources) assert.equal(sha256(readFileSync(join(repo, row.path))), row.sha256)
for (const row of planned) if (row.origin) assert.equal(sha256(readFileSync(row.origin)), row.sha256)
const result = { report: rel, artifacts: artifacts.length, sourcePins: 1057, references: 1, verificationCount: 276, reportSha256: artifacts.find(row => row.path === 'report.md').sha256, ledgerSha256: sha256(ledgerBytes), checksSha256: sha256(readFileSync(join(destination, 'checks.json'))), allInheritedLedgerFieldsPreserved: true, evidenceFiles: 123, productIntegration: false, oneGiBMeasurementComplete: false, goalComplete: false }
writeFileSync(join(workBase, 'parallel-hash-assembly-receipt.json'), JSON.stringify(result, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
console.log(JSON.stringify(result))
