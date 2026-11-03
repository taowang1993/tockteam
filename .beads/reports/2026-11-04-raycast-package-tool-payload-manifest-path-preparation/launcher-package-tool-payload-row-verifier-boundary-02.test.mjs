import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createHash } from 'node:crypto'
import { makeToolPayloadRowsFixture } from './launcher-package-tool-payload-row-verifier-fixture-02.mjs'
import { verifyToolPayloadRows } from './launcher-package-tool-payload-row-verifier-02.mjs'

const fixture = () => makeToolPayloadRowsFixture()
const reject = (name, mutate) => test('rejects ' + name, () => {
  const input = fixture()
  mutate(input)
  assert.throws(() => verifyToolPayloadRows(input))
})
const rejectGroup = (name, check) => test('rejects ' + name, check)
const toggleHash = value => (value[0] === 'f' ? 'e' : 'f') + value.slice(1)

rejectGroup('wrong arity and unknown or missing input keys', () => {
  assert.throws(() => verifyToolPayloadRows())
  assert.throws(() => verifyToolPayloadRows(fixture(), {}))
  const extra = fixture()
  extra.unexpected = true
  assert.throws(() => verifyToolPayloadRows(extra))
  const missing = fixture()
  delete missing.statistics
  assert.throws(() => verifyToolPayloadRows(missing))
})
reject('a missing captured record', input => input.records.pop())
reject('an extra captured record', input => input.records.push(structuredClone(input.records[0])))
reject('reordered captured records', input => [input.records[0], input.records[1]] = [input.records[1], input.records[0]])
reject('an unplanned record source index', input => { input.records[0].sourceRootIndex = 262 })
reject('duplicate planned source indices', input => { input.plan.plans[1].sourceNodeIndex = 0 })
reject('duplicate paths within a root', input => { input.records[1].row.path = input.records[0].row.path })
rejectGroup('escaped or outside-root paths', () => {
  const escaped = fixture()
  escaped.records[1].row.path = 'alpha/../package.json'
  assert.throws(() => verifyToolPayloadRows(escaped))
  const outside = fixture()
  outside.records[1].row.path = 'other/package.json'
  assert.throws(() => verifyToolPayloadRows(outside))
})
rejectGroup('symlink or unknown row fields', () => {
  const symlink = fixture()
  symlink.records[1].row.symlink = true
  assert.throws(() => verifyToolPayloadRows(symlink))
  const unknown = fixture()
  unknown.records[0].row.owner = 'unexpected'
  assert.throws(() => verifyToolPayloadRows(unknown))
})
reject('row and identity mode disagreement', input => { input.records[0].row.mode ^= 0o100 })
reject('a group or other writable entry mode', input => {
  const record = input.records[0]
  record.row.mode |= 0o002
  record.identity.mode = String(record.row.mode)
})
reject('malformed file SHA-256', input => { input.records[1].row.sha256 = 'not-a-digest' })
reject('file byte count inconsistent with captured identity', input => { input.records[1].row.bytes++ })
rejectGroup('root or manifest identity conflicts', () => {
  const root = fixture()
  root.records[0].identity = { ...root.records[0].identity, ino: '99999999' }
  assert.throws(() => verifyToolPayloadRows(root))
  const manifest = fixture()
  const manifestRecord = manifest.records.find(record => record.row.path === 'alpha/package.json')
  manifestRecord.identity = { ...manifestRecord.identity, ino: '99999998' }
  assert.throws(() => verifyToolPayloadRows(manifest))
})
reject('a manifest SHA-256 that conflicts with its plan pin', input => {
  input.records.find(record => record.row.path.endsWith('/package.json')).row.sha256 = 'f'.repeat(64)
})
rejectGroup('malformed, reordered, or missing root summaries', () => {
  const extra = fixture()
  extra.rootSummaries[0].extra = true
  assert.throws(() => verifyToolPayloadRows(extra))
  const reordered = fixture()
  reordered.rootSummaries.reverse()
  assert.throws(() => verifyToolPayloadRows(reordered))
  const missing = fixture()
  missing.rootSummaries.pop()
  assert.throws(() => verifyToolPayloadRows(missing))
})
rejectGroup('root summary namespace, metadata hash, or hash-call mismatch', () => {
  const namespace = fixture()
  namespace.rootSummaries[0].namespace = { ...namespace.rootSummaries[0].namespace, files: namespace.rootSummaries[0].namespace.files + 1 }
  assert.throws(() => verifyToolPayloadRows(namespace))
  const treeHash = fixture()
  treeHash.rootSummaries[0].treeMetadataSha256 = 'bad'
  assert.throws(() => verifyToolPayloadRows(treeHash))
  const calls = fixture()
  calls.rootSummaries[0].hashCalls++
  assert.throws(() => verifyToolPayloadRows(calls))
})
reject('metadata digest mismatch', input => {
  input.records[1].row.path = 'alpha/other.txt'
})
reject('authenticated plan totals mismatch', input => { input.plan.totals.files++ })
rejectGroup('failed statistics or completed-root count mismatch', () => {
  const failed = fixture()
  failed.statistics.failed = true
  assert.throws(() => verifyToolPayloadRows(failed))
  const roots = fixture()
  roots.statistics.completedRoots--
  assert.throws(() => verifyToolPayloadRows(roots))
})
rejectGroup('negative, non-finite, or over-deadline elapsed time', () => {
  for (const elapsedMs of [-1, Number.NaN, 60001]) {
    const changed = fixture()
    changed.statistics.elapsedMs = elapsedMs
    assert.throws(() => verifyToolPayloadRows(changed))
  }
})
rejectGroup('capture-port inconsistency or aggregate port-call cap', () => {
  const inconsistent = fixture()
  inconsistent.statistics.capturePortCalls++
  assert.throws(() => verifyToolPayloadRows(inconsistent))
  const over = fixture()
  over.rootSummaries[0].portCalls = 2_000_000
  const captureCalls = over.rootSummaries.reduce((sum, row) => sum + row.portCalls, 0)
  const postchecks = over.postcheckPasses * over.records.length
  over.statistics.capturePortCalls = captureCalls
  over.statistics.portCalls = captureCalls + postchecks
  assert.throws(() => verifyToolPayloadRows(over))
})
rejectGroup('postcheck pass or statistic mismatch', () => {
  const passes = fixture()
  passes.postcheckPasses = 3
  assert.throws(() => verifyToolPayloadRows(passes))
  const count = fixture()
  count.statistics.capturedIdentityPostcheckCalls++
  assert.throws(() => verifyToolPayloadRows(count))
})
rejectGroup('statistics schema, encoded width, or original-guard budget mismatch', () => {
  const schema = fixture()
  delete schema.statistics.failed
  assert.throws(() => verifyToolPayloadRows(schema))
  const width = fixture()
  width.statistics.encodedRecordsBytes++
  assert.throws(() => verifyToolPayloadRows(width))
  const guards = fixture()
  guards.statistics.originalGuardCalls = 20001
  assert.throws(() => verifyToolPayloadRows(guards))
})
reject('a complete row exceeding the 65,536-byte encoded bound', input => {
  input.records[0].row.padding = 'x'.repeat(70000)
})

// This verifies metadata admission only. A real caller must still compare every
// record with its independently captured identities and source rows.
test('accepts a changed valid non-manifest digest and binds it into the records seal', () => {
  const input = fixture()
  const before = verifyToolPayloadRows(input)
  const extra = input.records.find(record => record.row.path.endsWith('/extra.txt'))
  extra.row.sha256 = toggleHash(extra.row.sha256)
  const after = verifyToolPayloadRows(input)

  assert.equal(after.verified, true)
  assert.notEqual(after.recordsSha256, before.recordsSha256)
  assert.deepEqual(after.totals, input.plan.totals)
  assert.equal(after.actualTargetFilesystemQueried, false)
  assert.equal(after.packageExecutionAdmitted, false)
  assert.equal(after.actualPackageOwnerGo, false)
  assert.equal(after.wholeGoalComplete, false)
})

rejectGroup('manifest source-path bindings must remain absolute and match their package root', () => {
  const cases = [
    input => { const p = input.plan.plans[0]; p.manifest.path = `${p.root}/package.json` },
    input => { const p = input.plan.plans[0]; p.manifest.path = `${p.sourceBase}/sibling/package.json` },
    input => { const p = input.plan.plans[0]; p.manifest.path = `${p.sourcePackageRoot}/other.json` },
    input => { const p = input.plan.plans[0]; p.sourcePackageRoot += '-changed' },
    input => { const p = input.plan.plans[0]; const manifestRow = input.records.find(record => record.row.path === `${p.root}/package.json`); assert.ok(manifestRow); manifestRow.row.path = p.manifest.path },
  ]
  for (const mutate of cases) {
    const input = fixture()
    const p = input.plan.plans[0]
    assert.equal(input.records.filter(record => record.row.path === `${p.root}/package.json`).length, 1)
    mutate(input)
    assert.throws(() => verifyToolPayloadRows(input))
  }
})
