import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { verifyTockTutorBuildManifest } from '../../scripts/tocktutor-build-manifest.mjs'

// Accept only explicit review attestations whose complete current bytes match.
// File enumeration, search output, and build success never grant reading credit.
const root = resolve(import.meta.dirname, '../..')
process.chdir(root)
const ledgerPath = '.beads/reports/2026-10-20-tocktutor-coverage-ledger.json'
const ledger = JSON.parse(readFileSync(ledgerPath, 'utf8'))
const files = new Map(ledger.files.map(file => [file.path, file]))
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const revision = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
const reports = [
  'tools-review', 'aggregate-review', 'native-adapter-review', 'build-input-review',
  'webclip-review', 'inspection-review', 'import-export-review', 'runtime-review',
  'workbench-core-review', 'assistant-review', 'shared-ui-review', 'canvas-base-review',
]
const accepted = []
const findings = new Map((ledger.findings ?? []).map(finding => [finding.id, finding]))
for (const suffix of reports) {
  const path = `.beads/reports/2026-10-20-tocktutor-${suffix}.json`
  if (!existsSync(path)) continue
  const report = JSON.parse(readFileSync(path, 'utf8'))
  let fullFiles = 0
  for (const entry of report.files ?? report.sourceReview ?? []) {
    if (!(entry.status === 'fully-reviewed' || entry.status === 'full' || entry.complete === true)) continue
    const current = files.get(entry.path)
    assert.ok(current, `Review file missing from inventory: ${entry.path}`)
    const bytes = readFileSync(entry.path)
    const sha256 = hash(bytes)
    assert.equal(sha256, entry.sha256 ?? entry.sha256_current, `Review hash drift: ${entry.path}`)
    const text = bytes.toString('utf8')
    const lineCount = text.length ? text.split('\n').length - (text.endsWith('\n') ? 1 : 0) : 0
    assert.equal(lineCount, entry.lineCount ?? entry.line_count_current, `Review line-count drift: ${entry.path}`)
    const supplied = entry.reviewedRanges ?? entry.readRanges ?? []
    const ranges = supplied.map(range => Array.isArray(range) ? range : [range.startLine ?? range.start, range.endLine ?? range.end])
    if (entry.complete !== true && lineCount > 0) {
      let next = 1
      for (const [start, end] of ranges.sort((a, b) => a[0] - b[0])) {
        assert.ok(Number.isSafeInteger(start) && Number.isSafeInteger(end) && start <= next && end >= start && end <= lineCount, `Invalid/gapped review range: ${entry.path}`)
        next = Math.max(next, end + 1)
      }
      assert.equal(next, lineCount + 1, `Incomplete source reading: ${entry.path}`)
    }
    assert.deepEqual(entry.unreadRanges ?? [], [], `Explicit unread review gap: ${entry.path}`)
    Object.assign(current, {
      purpose: entry.purpose ?? current.purpose,
      sha256, lineCount, status: 'fully-reviewed',
      reviewer: entry.reviewer ?? report.reviewer ?? (suffix === 'workbench-core-review' ? '/root/outside_inventory' : '/root'),
      reviewedRanges: lineCount === 0 ? [] : [[1, lineCount]],
      reviewRevision: entry.reviewRevision ?? entry.reviewedHead ?? entry.revision ?? report.sourceRevision ?? report.reviewRevision ?? report.head_revision,
      readingEvidence: { report: path, reportSha256: hash(readFileSync(path)), originalRanges: entry.reviewedRanges ?? entry.readRanges ?? entry.reviewed_ranges, completeAttestation: entry.complete ?? null },
      findings: entry.findingIds ?? entry.findings ?? current.findings,
      reviewNotes: entry.reviewNotes ?? entry.notes ?? entry.disposition ?? 'Complete file reading attested in the linked report; current bytes independently checked by the coordinator.',
    })
    delete current.invalidatedCoverage
    fullFiles++
  }
  for (const finding of report.findings ?? []) {
    const previous = findings.get(finding.id) ?? {}
    findings.set(finding.id, { ...previous, ...finding, report: path })
  }
  accepted.push({ report: path, sha256: hash(readFileSync(path)), fullFiles })
}

verifyTockTutorBuildManifest()
const buildReportPath = '.beads/reports/2026-10-20-tocktutor-ui-build-checkpoint.json'
const buildReport = JSON.parse(readFileSync(buildReportPath, 'utf8'))
assert.equal(buildReport.reproducible.byteIdentical, true)
for (const output of buildReport.reproducible.files) {
  const current = files.get(output.path)
  assert.ok(current?.kind === 'generated', `Generated output not inventoried: ${output.path}`)
  assert.equal(hash(readFileSync(output.path)), output.sha256, `Build checkpoint drift: ${output.path}`)
  Object.assign(current, { status: 'generated-reproduced-at-checkpoint', reviewer: '/root', reviewedRanges: [], generatedVerification: { report: buildReportPath, sha256: output.sha256, outputCount: buildReport.reproducible.outputCount, sourceRevision: buildReport.sourceRevision }, reviewNotes: 'Pinned bytes reproduced by two serial builds; no implementation-reading credit. Checkpoint does not prove native/installed behavior.' })
  const provenance = ledger.generatedProvenance.find(entry => entry.path === output.path)
  assert.ok(provenance, `Missing generated provenance: ${output.path}`)
  provenance.verifiedBuild = current.generatedVerification
}
const untracked = execFileSync('git', ['ls-files', '--others', '--exclude-standard', 'scripts'], { encoding: 'utf8' }).trim().split('\n').filter(path => /(?:tocktutor-(?:web-viewer|import-review|assistant-approval)-proof\.mjs)$/u.test(path))
for (const path of untracked) {
  if (files.has(path)) continue
  const bytes = readFileSync(path), text = bytes.toString('utf8')
  files.set(path, { path, purpose: 'Reusable bounded TockTutor browser verification tool; current script reviewer handoff pending', kind: 'first-party-source', scope: 'in-scope', sourceRevision: revision, sha256: hash(bytes), lineCount: text.split('\n').length - (text.endsWith('\n') ? 1 : 0), reviewer: null, reviewedRanges: [], status: 'unread', findings: [], reasons: ['Explicit untracked review-scope addition'], workingTreeStatus: 'untracked; owned by this review team' })
}
const ranks = { P1: 1, High: 1, P2: 2, Medium: 2, P3: 3, Low: 3 }
ledger.files = [...files.values()].sort((a, b) => a.path.localeCompare(b.path))
ledger.findings = [...findings.values()].sort((a, b) => (ranks[a.severity] ?? 9) - (ranks[b.severity] ?? 9) || a.id.localeCompare(b.id)).map((finding, index) => ({ ...finding, number: index + 1 }))
ledger.reviewConsolidation = { at: new Date().toISOString(), revision, accepted, method: 'Current SHA and exact line counts checked; complete range union or explicit full-read plus diff attestation required; original evidence retained. Generated outputs receive no reading credit.', confirmedFindingCount: ledger.findings.length, overallStatus: 'incomplete; parent goal remains active' }
ledger.counts = Object.fromEntries([...new Set(ledger.files.map(file => file.status))].map(status => [status, ledger.files.filter(file => file.status === status).length]))
writeFileSync(ledgerPath, JSON.stringify(ledger, null, 2) + '\n')
console.log(JSON.stringify({ ledger: ledgerPath, files: ledger.files.length, counts: ledger.counts, findings: ledger.findings.length, acceptedReports: accepted.length }))
