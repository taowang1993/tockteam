import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { relative, resolve } from 'node:path'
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
  'base-formula-review', 'surface-composition-review', 'browser-tools-review',
  'editors-review', 'desktop-capabilities-review', 'packaging-review',
  'workbench-navigation-review',
  'surface-runtime-review', 'parent-desktop-review',
  'shared-browser-review', 'workbench-residual-review',
  'desktop-path-navigation-review', 'parent-root-contract-review',
  'parity-dependency-provenance-review', 'launcher-boundary-tests-review',
  'related-documentation-review', 'capture-tooling-review',
  'shared-plugin-integration-review', 'onboarding-lifecycle-review',
  'tui-web-sidebar-review',
  'marketplace-contrast-review', 'shared-settings-review',
  'gallery-regression-review', 'guidance-workspace-review',
  'launcher-smoke-review',
  'shared-launcher-core-review',
  'notices-gallery-review',
  'composer-review', 'historical-tooling-review', 'smoke-platform-tooling-review',
  'sidebar-settings-review', 'settings-capture-tooling-review',
  'installed-search-proof-review', 'search-diagnostics-review',
  'workbench-selection-review', 'browser-grants-picker-review',
  'launcher-assets-config-review', 'launcher-provider-settings-review',
  'model-reveal-lifecycle-review', 'discovery-file-search-tests-review',
  'provider-boundary-tests-review', 'discovery-file-search-source-review',
  'shared-provider-source-review',
  'terminal-workflow-source-review', 'content-alignment-review',
  '.beads/reports/2026-10-21-tocktutor-main-oauth-boundary-review.json',
  '.beads/reports/tocktutor-doc01-approved-review.json',
  '.beads/reports/tocktutor-package-guard-review.json',
  '.beads/reports/tocktutor-package-and-installed-review.json',
  '.beads/reports/tocktutor-main-display-review.json',
  '.beads/reports/tocktutor-installed-review.json',
  '.beads/reports/tocktutor-native-online-review-20261024.json',
  '.beads/reports/tocktutor-webviewer-readable-review-20261024.json',
]
const accepted = []
const staleAttestations = []
const rangePairs = ranges => (ranges ?? []).map(range => typeof range === 'string' ? range.split('-').map(Number) : Array.isArray(range) ? range : [range.startLine ?? range.start, range.endLine ?? range.end])
// Fail closed if this is invoked without a fresh inventory after source changes.
for (const entry of files.values()) {
  if (entry.status === 'fully-reviewed' || entry.status === 'partially-reviewed' || entry.status === 'partial') {
    assert.equal(hash(readFileSync(entry.path)), entry.sha256, `Refresh inventory before consolidating changed bytes: ${entry.path}`)
  }
}
const findings = new Map((ledger.findings ?? []).map(finding => [finding.id, finding]))
for (const suffix of reports) {
  const path = suffix.startsWith('.beads/') ? suffix : `.beads/reports/2026-10-20-tocktutor-${suffix}.json`
  if (!existsSync(path)) continue
  const report = JSON.parse(readFileSync(path, 'utf8'))
  let fullFiles = 0
  for (const rawEntry of [...(report.files ?? report.sourceReview ?? report.readScope ?? report.scope?.files ?? []), ...(report.supportingChanges ?? []), ...(report.changedFiles ?? [])]) {
    const entry = { ...rawEntry, status: rawEntry.status === 'fully_read' ? 'fully-reviewed' : rawEntry.status ?? rawEntry.read_coverage?.status, lineCount: rawEntry.lineCount ?? rawEntry.line_count, reviewedRanges: rawEntry.reviewedRanges ?? rawEntry.read_coverage?.ranges, unreadRanges: rawEntry.unreadRanges ?? rawEntry.read_coverage?.unread_ranges }
    if (!(entry.status === 'fully-reviewed' || entry.status === 'full' || entry.complete === true)) continue
    const current = files.get(entry.path)
    assert.ok(current, `Review file missing from inventory: ${entry.path}`)
    const bytes = readFileSync(entry.path)
    const sha256 = hash(bytes)
    if (sha256 !== (entry.sha256 ?? entry.sha256_current)) {
      staleAttestations.push({ report: path, path: entry.path, attestedSha256: entry.sha256 ?? entry.sha256_current, currentSha256: sha256, disposition: 'Historical attestation retained; grants no current reading credit.' })
      continue
    }
    const text = bytes.toString('utf8')
    const lineCount = text.length ? text.split('\n').length - (text.endsWith('\n') ? 1 : 0) : 0
    assert.equal(lineCount, entry.lineCount ?? entry.line_count_current, `Review line-count drift: ${entry.path}`)
    const supplied = entry.reviewedRanges ?? entry.readRanges ?? []
    const ranges = rangePairs(supplied)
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
      scope: 'in-scope',
      purpose: entry.purpose ?? current.purpose,
      sha256, lineCount, status: 'fully-reviewed',
      reviewer: entry.reviewer ?? report.reviewer ?? (['workbench-core-review', 'editors-review', 'shared-settings-review'].includes(suffix) ? '/root/outside_inventory' : '/root'),
      reviewedRanges: lineCount === 0 ? [] : [[1, lineCount]],
      reviewRevision: entry.reviewRevision ?? entry.reviewedHead ?? entry.revision ?? entry.sourceRevision ?? entry.sourceRevisionAtFreeze ?? report.sourceRevision ?? report.reviewRevision ?? report.reviewedRevision ?? report.revision ?? report.baseRevision ?? report.head_revision ?? report.repository?.head,
      readingEvidence: { report: path, reportSha256: hash(readFileSync(path)), originalRanges: entry.reviewedRanges ?? entry.readRanges ?? entry.reviewed_ranges, completeAttestation: entry.complete ?? null },
      findings: entry.findingIds ?? entry.findings ?? current.findings,
      reviewNotes: entry.reviewNotes ?? entry.notes ?? entry.disposition ?? 'Complete file reading attested in the linked report; current bytes independently checked by the coordinator.',
    })
    delete current.invalidatedCoverage
    fullFiles++
  }
  for (const entry of [...(report.partialFiles ?? []), ...(report.files ?? []).filter(entry => ['partially-reviewed', 'partial'].includes(entry.status)), ...(report.readScope ?? []).filter(entry => entry.status === 'partially_read').map(entry => ({ ...entry, reviewedRanges: rangePairs(entry.readRanges) }))]) {
    const current = files.get(entry.path)
    assert.ok(current, `Partial review file missing from inventory: ${entry.path}`)
    const bytes = readFileSync(entry.path)
    const sha256 = hash(bytes)
    if (sha256 !== entry.sha256) {
      staleAttestations.push({ report: path, path: entry.path, attestedSha256: entry.sha256, currentSha256: sha256, disposition: 'Historical partial attestation retained; grants no current reading credit.' })
      continue
    }
    const lineCount = bytes.toString('utf8').split('\n').length - (bytes.at(-1) === 10 ? 1 : 0)
    const ranges = rangePairs(entry.reviewedRanges)
    for (const [start, end] of ranges) assert.ok(Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 1 && end >= start && end <= lineCount, `Invalid partial range: ${entry.path}`)
    if (current.status !== 'fully-reviewed') Object.assign(current, { scope: 'in-scope', status: 'partially-reviewed', purpose: entry.purpose, reviewer: report.reviewer, reviewedRanges: ranges, readingEvidence: { report: path, reportSha256: hash(readFileSync(path)) }, reviewNotes: 'Only the explicitly attested shared code paths have reading credit.' })
  }
  for (const entry of report.generatedTrace ?? []) {
    const current = files.get(entry.path)
    assert.equal(current?.kind, 'generated', `Generated trace needs generated classification: ${entry.path}`)
    assert.equal(hash(readFileSync(entry.path)), entry.sha256, `Generated trace hash drift: ${entry.path}`)
    assert.equal(hash(readFileSync(entry.source)), entry.sourceSha256, `Generated source hash drift: ${entry.path}`)
    assert.equal(hash(readFileSync(entry.generator)), entry.generatorSha256, `Generator hash drift: ${entry.path}`)
    Object.assign(current, { status: entry.status, reviewer: report.reviewer, reviewedRanges: [], generatedVerification: { ...entry, report: path }, reviewNotes: entry.limitations })
    const provenance = ledger.generatedProvenance.find(file => file.path === entry.path)
    assert.ok(provenance, `Generated trace missing inventory provenance: ${entry.path}`)
    provenance.verifiedBuild = current.generatedVerification
  }
  for (const entry of report.dependencyInputs ?? []) {
    const current = files.get(entry.path)
    assert.equal(current?.kind, 'generated-dependency-input', `Dependency input requires explicit classification: ${entry.path}`)
    assert.equal(hash(readFileSync(entry.path)), entry.sha256, `Dependency input hash drift: ${entry.path}`)
    Object.assign(current, { status: entry.status, purpose: entry.purpose, reviewer: report.reviewer ?? '/root/package_provenance', reviewedRanges: [], dependencyVerification: { ...entry, report: path, reportSha256: hash(readFileSync(path)) }, reviewNotes: 'Machine-generated dependency input: parsed/pin-matched provenance only; no line-reading, package-internals, installation, archive or runtime verification credit.' })
  }
  const reportFindings = Array.isArray(report.findings) ? report.findings : report.findings?.items ?? []
  for (const rawFinding of reportFindings) {
    const finding = suffix === 'base-formula-review' && rawFinding.id === 1
      ? { ...rawFinding, id: 'BSE-01', severity: 'P2', originalReportId: 1 }
      : rawFinding
    assert.equal(typeof finding.id, 'string', `Finding needs a stable string id: ${path}`)
    const previous = findings.get(finding.id) ?? {}
    findings.set(finding.id, { ...previous, ...finding, report: path })
  }
  accepted.push({ report: path, sha256: hash(readFileSync(path)), fullFiles })
}

const assetReportPath = '.beads/reports/2026-10-20-tocktutor-assets-review.json'
if (existsSync(assetReportPath)) {
  const report = JSON.parse(readFileSync(assetReportPath, 'utf8'))
  for (const entry of report.assets) {
    const current = files.get(entry.path)
    assert.equal(current?.kind, 'binary-asset', `Asset metadata must not grant code-reading credit: ${entry.path}`)
    assert.equal(hash(readFileSync(entry.path)), entry.sha256, `Asset metadata hash drift: ${entry.path}`)
    Object.assign(current, { purpose: entry.purpose, status: entry.coordinatorDisposition ?? 'asset-metadata-inventoried', reviewer: entry.coordinatorReviewer ?? '/root/package_provenance', reviewedRanges: [], assetVerification: { report: assetReportPath, reportSha256: hash(readFileSync(assetReportPath)), category: entry.category, format: entry.format, dimensions: entry.dimensions, bytes: entry.bytes, visualInspection: entry.visualInspection ?? false }, reviewNotes: entry.coordinatorNotes ?? entry.status })
  }
}

// Revalidate old claims independently without granting additional file-reading
// credit or turning historical captures into fresh product proof.
const historicalPath = '.beads/reports/2026-10-20-tocktutor-historical-claim-revalidation.json'
const mechanismPaths = [
  '.beads/reports/2026-10-20-tocktutor-historical-base-mechanisms.json',
  '.beads/reports/2026-10-20-tocktutor-historical-graph-reference-mechanisms.json',
  '.beads/reports/2026-10-20-tocktutor-historical-implementation-mechanisms.json',
]
if (existsSync(historicalPath) && mechanismPaths.every(existsSync)) {
  const historical = JSON.parse(readFileSync(historicalPath, 'utf8'))
  const originalClaims = new Map(historical.claims.map(claim => [claim.id, claim]))
  assert.equal(originalClaims.size, 67)
  const currentClaims = new Map()
  const oldOnly = new Map()
  const mechanismReports = []
  const currentEvidence = new Map()
  for (const path of mechanismPaths) {
    const report = JSON.parse(readFileSync(path, 'utf8'))
    const sha256 = hash(readFileSync(path))
    const records = report.currentClaims ?? report.claims
    for (const file of report.files ?? records.flatMap(record => record.evidenceFiles)) {
      const bytes = readFileSync(file.path)
      assert.equal(hash(bytes), file.sha256, `Historical mechanism source drift: ${file.path}`)
      assert.equal(bytes.toString('utf8').split('\n').length - (bytes.at(-1) === 10 ? 1 : 0), file.lineCount)
      for (const [start, end] of [...(file.relevantRanges ?? []), ...(file.fullReviewedRanges ?? [])]) {
        assert.ok(Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 1 && end >= start && end <= file.lineCount, `Historical mechanism range drift: ${file.path}`)
      }
      currentEvidence.set(file.path, file.sha256)
    }
    for (const record of records) {
      assert.ok(originalClaims.has(record.id), `Unknown historical claim: ${record.id}`)
      assert.equal(currentClaims.has(record.id), false, `Duplicate historical mechanism: ${record.id}`)
      const refs = [...(record.sourceRefs ?? record.sourceEvidence ?? []), ...(record.testRefs ?? record.regressionEvidence ?? [])]
      for (const ref of refs) {
        assert.ok(currentEvidence.has(ref.path), `Unpinned historical reference: ${ref.path}`)
        const lines = readFileSync(ref.path, 'utf8').split('\n')
        const ranges = ref.ranges ?? [ref.range]
        for (const [start, end] of ranges) assert.ok(start >= 1 && end >= start && end <= lines.length)
        if (ref.testName) assert.ok(ranges.map(([start, end]) => lines.slice(start - 1, end).join('\n')).join('\n').includes(ref.testName))
      }
      for (const test of record.testCases ?? []) {
        if (!test.testName && !test.testNameTemplate) continue
        assert.ok(currentEvidence.has(test.path), `Unpinned historical test case: ${test.path}`)
        const [start, end] = test.lineRange
        assert.ok(Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 1 && end >= start && end <= files.get(test.path).lineCount)
        assert.ok(readFileSync(test.path, 'utf8').split('\n').slice(start - 1, end).join('\n').includes(test.testName ?? test.testNameTemplate))
      }
      currentClaims.set(record.id, { record, path, sha256 })
    }
    for (const record of report.historicalOnly ?? []) oldOnly.set(record.id, { record, path, sha256 })
    mechanismReports.push({ path, sha256, records: records.length, historicalOnly: report.historicalOnly?.length ?? 0 })
  }
  assert.equal(currentClaims.size, 62)
  assert.equal(oldOnly.size, 5)
  const componentPath = '.beads/reports/2026-10-20-tocktutor-final-nested-types-components-pinned.json'
  const components = existsSync(componentPath) ? JSON.parse(readFileSync(componentPath, 'utf8')) : null
  const nodePath = '.beads/reports/2026-10-20-tocktutor-final-nested-node-suites.json'
  const nodeChecks = existsSync(nodePath) ? JSON.parse(readFileSync(nodePath, 'utf8')) : null
  const completeNodeChecks = nodeChecks?.completedAt && nodeChecks.jobs.length === 9
    && nodeChecks.changedInputs.length === 0 && nodeChecks.changedOutputs.length === 0
    && nodeChecks.jobs.every(job => job.exit?.code === 0 && !job.timedOut
      && job.processGroupAfterCleanup.length === 0 && job.observedTreeAfterCleanup.length === 0)
  ledger.historicalClaims = [...originalClaims.values()].map(claim => {
    const evidence = currentClaims.get(claim.id) ?? oldOnly.get(claim.id)
    assert.ok(evidence, `No disposition for historical claim: ${claim.id}`)
    const { record, path, sha256 } = evidence
    const tests = new Set([...(record.testRefs ?? record.regressionEvidence ?? record.testCases ?? []).map(test => test.path), ...(record.evidenceFiles ?? []).filter(file => file.role === 'test').map(file => file.path)])
    const freshChecks = (components?.jobs ?? []).filter(job => job.kind === 'components-jsdom' && job.exit.code === 0 && job.processGroupAfterCleanup.length === 0).flatMap(job => {
      const matched = job.args.filter(arg => arg.startsWith('tests/')).map(arg => relative(root, resolve(job.cwd, arg))).filter(file => tests.has(file))
      return matched.length ? [{ report: componentPath, reportSha256: hash(readFileSync(componentPath)), mode: 'JSDOM components; no graphical/native proof', command: job.command, files: matched, exitCode: 0 }] : []
    })
    if (completeNodeChecks) for (const job of nodeChecks.jobs) {
      const matched = job.command.slice(1).filter(arg => /\.test\.(?:ts|js|mjs)$/u.test(arg))
        .map(arg => relative(root, resolve(root, job.cwd, arg))).filter(file => tests.has(file))
      if (matched.length) freshChecks.push({ report: nodePath, reportSha256: hash(readFileSync(nodePath)), mode: 'Direct Node package tests; private fixtures and serial packed consumers; no graphical acceptance', command: job.command, cwd: job.cwd, files: matched, exitCode: 0 })
    }
    return { ...claim, currentVerificationStatus: oldOnly.has(claim.id) ? 'historical-only; original private evidence unavailable' : 'current source mechanism and tests independently checked with stated qualifications', statusRationale: record.concreteCurrentMechanism ?? record.mechanism ?? record.reason, independentRevalidation: { report: path, reportSha256: sha256, recordId: record.id, disposition: record.disposition ?? record.independentRevalidationStatus ?? record.status, qualifications: [record.missingProof, record.proofQualification, ...(record.limitations ?? [])].filter(Boolean), readingCredit: false, freshGraphicalOrNativeProof: false }, freshChecks }
  })
  ledger.historicalRevalidation = { report: historicalPath, sha256: hash(readFileSync(historicalPath)), mechanismReports, currentMechanismsChecked: 62, historicalOnly: 5, currentEvidenceFilesHashChecked: currentEvidence.size, confirmedCurrentFindings: 0, freshGraphicalOrNativeProof: false }
}

verifyTockTutorBuildManifest()
const buildReportPath = process.argv[2] ?? '.beads/reports/2026-10-20-tocktutor-final-nested-rebuild.json'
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
const rootBuildPath = '.beads/reports/2026-10-20-tocktutor-final-root-build.json'
const rootPackPath = '.beads/reports/2026-10-20-tocktutor-final-desktop-pack.json'
const readableRootPath = '.beads/reports/tocktutor-webviewer-readable-root-reproducibility-20261024.json'
const latestRootPath = existsSync(readableRootPath) ? readableRootPath : '.beads/reports/tocktutor-webviewer-root-reproducibility-20261024.json'
const currentRootPath = existsSync(latestRootPath) ? latestRootPath : '.beads/reports/2026-10-21-tocktutor-current-root-reproducibility.json'
if (!existsSync(currentRootPath) && existsSync(rootBuildPath) && existsSync(rootPackPath)) {
  const built = JSON.parse(readFileSync(rootBuildPath, 'utf8'))
  const packed = JSON.parse(readFileSync(rootPackPath, 'utf8'))
  assert.equal(built.exit.code, 0)
  assert.equal(packed.jobs.length, 1)
  assert.equal(packed.jobs[0].exit.code, 0)
  assert.deepEqual(packed.changedInputs, [])
  assert.deepEqual(packed.changedOutputs, [])
  assert.deepEqual(packed.jobs[0].processGroupAfterCleanup, [])
  assert.deepEqual(packed.jobs[0].observedTreeAfterCleanup, [])
  for (const output of built.outputs) assert.equal(hash(readFileSync(output.path)), output.sha256, `Root reproduction drift: ${output.path}`)
  const declaration = files.get('host.d.ts')
  const before = built.outputs.find(output => output.path === declaration.path)
  const after = packed.outputsAfter.find(output => output.path === declaration.path)
  assert.equal(before.sha256, after.sha256)
  declaration.status = 'generated-reproduced-at-checkpoint'
  declaration.generatedVerification = { ...declaration.generatedVerification, status: declaration.status, reproducibleBuilds: [rootBuildPath, rootPackPath].map(path => ({ path, sha256: hash(readFileSync(path)) })), sha256: before.sha256, rootOutputCount: built.outputs.length, noImplementationReadingCredit: true }
  declaration.reviewNotes = 'Root declaration traced to reviewed source/generator and byte-identical across the explicit root build and required packaging lifecycle rebuild. Native/app acceptance remains separate.'
  ledger.generatedProvenance.find(entry => entry.path === declaration.path).verifiedBuild = declaration.generatedVerification
}
const historicalRootProvenancePath = '.beads/reports/2026-10-20-tocktutor-root-output-provenance.json'
if (existsSync(currentRootPath)) {
  const built = JSON.parse(readFileSync(currentRootPath, 'utf8'))
  assert.equal(built.reproducible.byteIdentical, true)
  assert.equal(built.reproducible.modesIdentical, true)
  assert.equal(built.reproducible.exactFileSet, true)
  assert.equal(built.outputs.length, 206)
  for (const proof of built.pairedProofs) assert.equal(hash(readFileSync(proof.path)), proof.sha256)
  for (const output of built.outputs) {
    assert.equal(hash(readFileSync(output.path)), output.sha256, `Current root reproduction drift: ${output.path}`)
    assert.equal(statSync(output.path).mode, output.mode)
  }
  const declaration = files.get('host.d.ts')
  const output = built.outputs.find(output => output.path === declaration.path)
  declaration.status = 'generated-reproduced-at-checkpoint'
  declaration.generatedVerification = { status: declaration.status, report: currentRootPath, reportSha256: hash(readFileSync(currentRootPath)), sha256: output.sha256, rootOutputCount: 206, noImplementationReadingCredit: true }
  declaration.reviewNotes = 'Exact bytes and modes reproduced by two current root builds; later native acceptance is recorded separately.'
  ledger.generatedProvenance.find(entry => entry.path === declaration.path).verifiedBuild = declaration.generatedVerification
  ledger.historicalRootDistributionProvenance = { report: historicalRootProvenancePath, sha256: hash(readFileSync(historicalRootProvenancePath)), proofs: [rootBuildPath, rootPackPath].map(path => ({ path, sha256: hash(readFileSync(path)) })), disposition: 'Archived prior source/output checkpoint; no current output equality or current package acceptance claim.' }
}
const rootProvenancePath = existsSync(readableRootPath) ? '.beads/reports/tocktutor-webviewer-readable-root-provenance-20261024.json' : existsSync(latestRootPath) ? '.beads/reports/tocktutor-webviewer-root-provenance-20261024.json' : existsSync(currentRootPath) ? '.beads/reports/2026-10-21-tocktutor-current-root-output-provenance.json' : historicalRootProvenancePath
if (existsSync(rootProvenancePath)) {
  const report = JSON.parse(readFileSync(rootProvenancePath, 'utf8'))
  for (const proof of report.proofs) assert.equal(hash(readFileSync(proof.path)), proof.sha256)
  for (const output of report.outputs) {
    assert.equal(hash(readFileSync(output.path)), output.sha256)
    for (const generator of output.owningGenerators) assert.equal(hash(readFileSync(generator.path)), generator.sha256)
  }
  ledger.rootDistributionProvenance = { report: rootProvenancePath, sha256: hash(readFileSync(rootProvenancePath)), ...report.counts, trackedLedgerOverlap: ['host.d.ts'], additionalIgnoredRootArtifacts: 205, implementationReadingCredit: false, limitations: report.limitations }
}
const finalGateNames = ['final-root-types', 'final-nested-rebuild', 'final-root-regressions', 'final-nested-types-components-pinned', 'final-root-build', 'final-quick-stage', 'final-root-composition', 'final-desktop-pack', 'final-nested-node-suites', 'final-web-runtime-smoke']
ledger.finalVerification = {
  overallStatus: 'incomplete; required guarded Desktop/native/installed verification remains pending',
  reports: finalGateNames.map(name => `.beads/reports/2026-10-20-tocktutor-${name}.json`).filter(existsSync).map(path => ({ path, sha256: hash(readFileSync(path)) })),
  runnerSetupCorrection: { report: '.beads/reports/2026-10-20-tocktutor-final-nested-types-components.json', disposition: 'Wrong compiler selected for Workbench in the first attempt; pinned compiler rerun passed. This setup error is not a confirmed product finding.' },
  unresolvedGates: ['Guarded extended-display Electron/Desktop behavior and screenshots', 'Installed/packaged application smoke under approved display isolation', 'Actual credential IPC and native picker/pop-out/print/export/microphone flows', 'Human visual acceptance'],
  permissionPending: { finding: 'DOC-01', path: 'AGENTS.md', applied: false },
}
ledger.finalVerification.currentSourceContinuation = ['main-oauth-current-checks', 'current-root-second-build', 'current-root-reproducibility', 'current-root-output-provenance'].map(name => `.beads/reports/2026-10-21-tocktutor-${name}.json`).filter(existsSync).map(path => ({ path, sha256: hash(readFileSync(path)) }))
ledger.finalVerification.historicalGateQualification = 'October20 gates stay pinned to their recorded inputs. October21 focused checks/types and root reproduction cover the shared Main change and test-only fixture corrections; previous packaged/native acceptance is not promoted.'
if (existsSync(latestRootPath)) {
  ledger.finalVerification.archivedOctober21RootDistribution = ['.beads/reports/2026-10-21-tocktutor-current-root-reproducibility.json', '.beads/reports/2026-10-21-tocktutor-current-root-output-provenance.json'].map(path => ({ path, sha256: hash(readFileSync(path)), disposition: 'Historical exact checkpoint; October24 changes only main.js and its source map, with a new reproduction/provenance pair.' }))
  ledger.finalVerification.currentSourceContinuation.push(...[latestRootPath, rootProvenancePath].map(path => ({ path, sha256: hash(readFileSync(path)) })))
}
const environmentBlockerPath = '.beads/reports/2026-10-21-tocktutor-dependency-blocker.json'
if (existsSync(environmentBlockerPath)) ledger.finalVerification.environmentBlocker = { report: environmentBlockerPath, sha256: hash(readFileSync(environmentBlockerPath)), status: 'Local dependency files missing; owner investigation/repair approval pending', passingChecksQualification: 'Earlier source/types/build/test results retain their recorded source and environment; no passing current dependency/package/installed gate is claimed.' }
const approvedDocPath = '.beads/reports/tocktutor-doc01-approved-review.json'
if (existsSync(approvedDocPath)) {
  const report = JSON.parse(readFileSync(approvedDocPath, 'utf8'))
  assert.equal(report.findings.find(finding => finding.id === 'DOC-01').applied, true)
  assert.equal(hash(readFileSync('AGENTS.md')), report.files[0].sha256)
  ledger.finalVerification.permissionPending = null
  ledger.finalVerification.approvedDocumentationCorrection = { report: approvedDocPath, sha256: hash(readFileSync(approvedDocPath)), finding: 'DOC-01', applied: true }
}
const postRepairPath = '.beads/reports/tocktutor-post-repair-verification.json'
if (existsSync(postRepairPath)) {
  const report = JSON.parse(readFileSync(postRepairPath, 'utf8'))
  assert.equal(report.checks.rootNoEmitPassed, true)
  assert.equal(report.checks.focusedTests, 34)
  assert.equal(report.recovery.accepted, true)
  for (const proof of report.proofs) assert.equal(hash(readFileSync(proof.path)), proof.sha256)
  ledger.finalVerification.historicalEnvironmentBlocker = ledger.finalVerification.environmentBlocker
  ledger.finalVerification.environmentBlocker = null
  ledger.finalVerification.environmentRecovery = { report: postRepairPath, sha256: hash(readFileSync(postRepairPath)), sourceRevision: report.sourceRevision, checks: report.checks, limitations: report.remaining }
}
const staticPackagePath = '.beads/reports/tocktutor-static-package-acceptance.json'
const installedPath = '.beads/reports/tocktutor-installed-review.json'
const nativeOnlinePath = '.beads/reports/tocktutor-native-online-review-20261024.json'
const readablePath = '.beads/reports/tocktutor-webviewer-readable-review-20261024.json'
function sourceContinuationsFor(sources) {
  const sourceContinuations = []
  for (const source of sources) {
    const currentSha256 = hash(readFileSync(source.path))
    if (currentSha256 === source.sha256) continue
    // Preserve the immutable static receipt. Only exact previously read bytes
    // inherited by the later current verification review may supersede its tools.
    let inheritedSha256 = source.sha256
    const chain = []
    for (const review of [installedPath, nativeOnlinePath, readablePath].filter(existsSync)) {
      const continuation = JSON.parse(readFileSync(review, 'utf8')).files.find(file => file.path === source.path)
      if (continuation?.priorReading?.sourceSha256 !== inheritedSha256) continue
      assert.equal(continuation.status, 'fully-reviewed')
      assert.equal(hash(readFileSync(continuation.priorReading.report)), continuation.priorReading.reportSha256)
      inheritedSha256 = continuation.sha256; chain.push({ review, sha256: hash(readFileSync(review)), sourceSha256: inheritedSha256 })
      if (inheritedSha256 === currentSha256) break
    }
    assert.equal(inheritedSha256, currentSha256, `Historical source drift needs an exact reading chain: ${source.path}`)
    sourceContinuations.push({ path: source.path, historicalSha256: source.sha256, currentSha256, chain })
  }
  return sourceContinuations
}
if (existsSync(staticPackagePath)) {
  const report = JSON.parse(readFileSync(staticPackagePath, 'utf8'))
  for (const proof of report.proofs) assert.equal(hash(readFileSync(proof.path)), proof.sha256)
  const sourceContinuations = sourceContinuationsFor(report.sources)
  assert.equal(report.checks.focusedTests, 45)
  assert.equal(report.checks.rootNoEmitPassed, true)
  assert.equal(report.staticPackage.appInstalledOrLaunched, false)
  assert.equal(report.staticPackage.wholePackagedRuntimeCompared, false)
  assert.equal(hash(readFileSync(report.staticPackage.archive.path)), report.staticPackage.archive.sha256)
  ledger.finalVerification.staticPackaging = { report: staticPackagePath, sha256: hash(readFileSync(staticPackagePath)), sourceRevision: report.sourceRevision, checks: report.checks, acceptedScope: report.staticPackage.acceptedScope, archive: report.staticPackage.archive, limitations: report.remaining, sourceContinuations, installedOrNativeAcceptance: false }
}
const desktopPath = '.beads/reports/tocktutor-main-display-review.json'
if (existsSync(desktopPath)) {
  const report = JSON.parse(readFileSync(desktopPath, 'utf8'))
  for (const proof of report.proofs) assert.equal(hash(readFileSync(proof.path)), proof.sha256)
  const sourceContinuations = sourceContinuationsFor(report.files)
  assert.equal(report.checks.currentFocusedTests, 29)
  assert.equal(report.checks.rootNoEmitPassed, true)
  assert.equal(report.currentGuiEvidence.screenshotCount, 31)
  assert.equal(report.currentGuiEvidence.cleanupPassed, true)
  assert.equal(report.currentGuiEvidence.humanAcceptance, false)
  ledger.finalVerification.currentDesktop = { report: desktopPath, sha256: hash(readFileSync(desktopPath)), sourceRevision: report.sourceRevision, authorization: report.authorization, helper: report.helper, checks: report.checks, evidence: report.currentGuiEvidence, independentReview: report.independentReview, unverifiedConcerns: report.unverifiedConcerns, sourceContinuations, qualification: 'Generic Desktop receipt stays pinned to its original verifier bytes; later current verifier changes have exact prior-reading inheritance and separate tests/private-package proof.', nativeOrInstalledAcceptance: false }
  ledger.finalVerification.overallStatus = 'incomplete;27 approved main-display Desktop fixture scenes pass; native/installed and human acceptance remain pending'
  ledger.finalVerification.unresolvedGates = report.remaining
}
if (existsSync(installedPath)) {
  const report = JSON.parse(readFileSync(installedPath, 'utf8'))
  for (const proof of report.proofs) assert.equal(hash(readFileSync(proof.path)), proof.sha256)
  const sourceContinuations = sourceContinuationsFor(report.files)
  assert.equal(report.checks.focusedTests, 82)
  assert.equal(report.checks.rootNoEmitPassed, true)
  assert.equal(report.privateInstalled.cleanupPassed, true)
  assert.equal(report.privateInstalled.originalAndCopyAsarUnchanged, true)
  assert.equal(report.privateInstalled.userApplicationsModified, false)
  assert.equal(report.privateInstalled.humanAcceptance, false)
  assert.equal(hash(readFileSync(report.privateInstalled.result.path)), report.privateInstalled.result.sha256)
  ledger.finalVerification.currentPrivateInstalled = { report: installedPath, sha256: hash(readFileSync(installedPath)), sourceRevision: report.sourceRevision, checks: report.checks, evidence: report.privateInstalled, independentReview: report.independentReview, startupQualification: report.startupQualification, unverifiedConcerns: report.unverifiedConcerns, sourceContinuations, fullSystemInstalledAcceptance: false }
  ledger.finalVerification.overallStatus = report.overallStatus
  ledger.finalVerification.unresolvedGates = report.remaining
}
if (existsSync(nativeOnlinePath)) {
  const report = JSON.parse(readFileSync(nativeOnlinePath, 'utf8'))
  for (const proof of report.proofs) assert.equal(hash(readFileSync(proof.path)), proof.sha256)
  const sourceContinuations = sourceContinuationsFor(report.files)
  assert.equal(report.checks.focusedTests, 104)
  assert.equal(report.checks.rootNoEmitPassed, true)
  assert.ok(report.runs.every(run => run.cleanupPassed === true))
  ledger.finalVerification.currentNativeOnline = { report: nativeOnlinePath, sha256: hash(readFileSync(nativeOnlinePath)), sourceRevision: report.sourceRevision, checks: report.checks, evidence: report.runs, sourceContinuations, remaining: report.remaining, nativeQualification: report.nativeQualification, fullSystemInstalledAcceptance: false, humanAcceptance: false }
  ledger.finalVerification.overallStatus = report.overallStatus
  ledger.finalVerification.unresolvedGates = report.remaining
}
if (existsSync(readablePath)) {
  const report = JSON.parse(readFileSync(readablePath, 'utf8'))
  for (const proof of report.proofs) assert.equal(hash(readFileSync(proof.path)), proof.sha256)
  for (const source of report.files) assert.equal(hash(readFileSync(source.path)), source.sha256)
  assert.equal(report.checks.focusedTests, 105); assert.equal(report.checks.rootNoEmitPassed, true)
  assert.equal(report.currentRun.checksPassed, true); assert.equal(report.currentRun.cleanupPassed, true)
  ledger.finalVerification.currentReadableViewer = { report: readablePath, sha256: hash(readFileSync(readablePath)), sourceRevision: report.sourceRevision, checks: report.checks, evidence: report.currentRun, remaining: report.remaining, fullSystemInstalledAcceptance: false, humanAcceptance: false }
  ledger.finalVerification.overallStatus = report.overallStatus
  ledger.finalVerification.unresolvedGates = report.remaining
}
const supersededPath = '.beads/reports/2026-10-20-tocktutor-superseded-attempt-evidence.json'
if (existsSync(supersededPath)) {
  const report = JSON.parse(readFileSync(supersededPath, 'utf8'))
  for (const record of report.records) {
    assert.equal(hash(readFileSync(record.path)), record.sha256)
    assert.equal(record.readingCredit, false)
    assert.equal(record.freshGraphicalAcceptance, false)
  }
  for (const evidence of report.supersedingEvidence) assert.equal(hash(readFileSync(evidence.path)), evidence.sha256)
  ledger.supersededAttemptEvidence = { report: supersededPath, sha256: hash(readFileSync(supersededPath)), ...report.summary, readingCredit: false, freshGraphicalAcceptance: false, limitations: report.limitations }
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
ledger.reviewConsolidation = { at: new Date().toISOString(), revision, accepted, staleAttestations, method: 'Run inventory refresh first to invalidate changed bytes. Current SHA and exact line counts checked; complete range union or explicit full-read plus diff attestation required; original evidence retained. Stale report entries grant no current reading credit. Generated outputs receive no reading credit.', confirmedFindingCount: ledger.findings.length, overallStatus: 'incomplete; parent goal remains active' }
ledger.counts = Object.fromEntries([...new Set(ledger.files.map(file => file.status))].map(status => [status, ledger.files.filter(file => file.status === status).length]))
writeFileSync(ledgerPath, JSON.stringify(ledger, null, 2) + '\n')
console.log(JSON.stringify({ ledger: ledgerPath, files: ledger.files.length, counts: ledger.counts, findings: ledger.findings.length, acceptedReports: accepted.length }))
