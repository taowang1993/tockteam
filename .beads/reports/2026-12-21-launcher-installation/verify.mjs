import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import {
  inspectInstalledEvidenceCatalog,
  inspectInstalledEvidenceFreshness,
  loadInstalledEvidenceInputs,
} from '../../../scripts/ueli/installed-evidence.mjs'

const source = '96b42ad5c2237ea561ef53be39f5053559d55535'
const reference = 'scripts/ueli/evidence/installed-macos-local-96b42ad5.json'
const bytes = await readFile(new URL('../../../' + reference, import.meta.url))
const digest = createHash('sha256').update(bytes).digest('hex')
assert.equal(digest, 'b22cbac99ac1a9786c05c93ddfdf89ddd46b99e5333451eba138b39feaa79053')
const report = JSON.parse(bytes)
assert.equal(report.sourceCommit, source)
assert.equal(report.platform, 'darwin')
assert.equal(report.architecture, 'arm64')
assert.equal(report.installed.identity.signature, 'adhoc')
assert.equal(report.installed.reinstallSettings.settings.restored, report.installed.renderer.settingsRoundTrip.changed)
assert.equal(report.cleanup.smokeRootRemoved, true)
assert.equal(report.cleanup.temporaryInstallRemoved, true)
assert.equal(report.cleanup.processTreesGone, true)

// Build an in-memory view for this run alone. Never borrow an older platform's results.
const { catalog } = await loadInstalledEvidenceInputs()
const pending = []
for (const row of catalog.rows) {
  if (row.platform !== 'macOS') {
    row.state = 'workflow-required'
    delete row.evidence
    pending.push(row)
    continue
  }
  row.state = 'local-verified'
  row.evidence = {
    kind: 'checked-in-report', platform: report.platform, commit: source,
    version: report.version, identity: report.appId, result: report.result,
    reference, reportSha256: digest,
  }
}
const result = inspectInstalledEvidenceCatalog(catalog)
assert.deepEqual(result.failures, [])
assert.equal(result.summary.rows, 27)
assert.equal(result.summary.verified, 12)
assert.equal(pending.filter(row => row.platform === 'Windows').length, 7)
assert.equal(pending.filter(row => row.platform === 'Linux').length, 8)
assert.deepEqual(inspectInstalledEvidenceFreshness(catalog).failures, [])
assert.deepEqual(
  inspectInstalledEvidenceCatalog(catalog, { requireComplete: true }).failures,
  pending.map(row => `release requires verified installed evidence: ${row.id} (workflow-required)`),
)
for (const row of catalog.rows) console.log(row.id, row.state)
console.log('12 macOS records verified locally. 7 Windows and 8 Linux records pending.')
