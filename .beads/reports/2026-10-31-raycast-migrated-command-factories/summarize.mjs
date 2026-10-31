import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work', repo = '/Users/taowang/projects/tockteam'
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const readPinned = (path, pin) => { const bytes = readFileSync(path); assert.equal(sha(bytes), pin, path); return bytes }
const tapBytes = readPinned(join(work, 'migrated-command-factories-focused-20261031.tap'), '63021e053e575e7b182210d1f9ed1b78d682ec161277b3739e3d0616f93c2f4b')
const before = JSON.parse(readPinned(join(work, 'migrated-command-factories-before.json'), '5a5047cc2ea1f3e9473c4f46b99aa23f4512502b8db8f2b06950032fec9b8149'))
const after = JSON.parse(readPinned(join(work, 'migrated-command-factories-after.json'), '0a4525c92d1085e4341f1090a51ad521de3fc2ce7bf9523d5950b42e43554d38'))
assert.deepEqual(before.inputs, after.inputs); assert.equal(before.inputs.length, 3116)
assert.equal(new Set(before.inputs.map(row => row.path)).size, 3116)
const baseline = JSON.parse(readPinned(join(repo, '.beads/reports/2026-10-31-raycast-ownership-mac-build/build.json'), '95393001116ce719d6866db2619480a4ef38371ae1051a142b015319d9c79d60'))
const rows = new Map(before.inputs.map(row => [row.path, row]))
const table = 'tests/user-raycast-markdown-tables-child.test.ts'
for (const old of baseline.inputs) {
  const row = rows.get(old.path); assert.ok(row)
  assert.equal(row.mode, old.mode)
  if (old.path === table) assert.equal(row.sha256, 'eb2f09cf1e98e3437c1bf6e0050c479d844fa5db67c5ff8905c7965913b9905a')
  else { assert.equal(row.sha256, old.sha256); assert.equal(row.bytes, old.bytes) }
}
const tap = tapBytes.toString('utf8'), lines = tap.split('\n')
for (const line of ['# tests 107', '# pass 107', '# fail 0', '# cancelled 0', '# skipped 0', '# duration_ms 34565.091292']) assert.ok(lines.includes(line))
const retirementRows = [...tap.matchAll(/^# (.*?)groups: ([0-9, ]+)$/gm)].map(match => ({ label: `${match[1]}groups`, numbers: match[2].split(/[, ]+/).filter(Boolean) }))
const labels = {}, numbers = []
for (const row of retirementRows) {
  const total = labels[row.label] ??= { fixtureRows: 0, commandRootReceipts: 0 }
  total.fixtureRows++; total.commandRootReceipts += row.numbers.length; numbers.push(...row.numbers)
}
assert.equal(retirementRows.length, 143); assert.equal(numbers.length, 145); assert.equal(new Set(numbers).size, 145)
assert.equal(lines.filter(line => /^ok \d+ -/.test(line)).length, 95)
const selectors = ['tests/user-raycast-detail-api.test.ts', 'tests/user-raycast-detail-limits.test.ts', 'tests/user-raycast-detail-link.test.ts', 'tests/user-raycast-form-presentation.test.ts', 'tests/user-raycast-markdown-links-child.test.ts', 'tests/user-raycast-markdown-images-child.test.ts', 'tests/user-raycast-navigation.test.ts']
const output = {
  sourceHead: '540df0e845bce870a440154a21b3689e6083ef47', selectors,
  toolReturn: { origin: 'Parent-observed Codex exec_command/write_stdin return metadata', exitCode: 0, terminal: true, testConcurrency: 4, launchSealed: false },
  tests: { total: 107, topLevel: 95, nested: 12, passed: 107, failed: 0, skipped: 0, cancelled: 0, durationMs: 34565.091292 },
  retirement: { fixtureRows: 143, commandRootReceipts: 145, distinctPrintedIntegers: 145, byLabel: labels, broaderActorCensus: false, explicitRemovalLogLines: lines.filter(line => /^# Removed .* root:/.test(line)).length },
  inputFreeze: { cpuInputs: 3109, additionalProofFiles: 3, selectedOutputs: 4, nodeAlreadyIncluded: true, total: 3116, beforeAfterExact: true, onlyReviewedBaselineChange: table, fullStageReinspected: false, dependencyTreeSealed: false },
  selectedSourcePins: selectors.map(path => { const row = rows.get(path); assert.ok(row); return { path, bytes: row.bytes, sha256: row.sha256 } }),
  requirementEnvelope: { groups: 37, clauses: 131, exclusions: 3, approvedLauncherControls: true, fullGoalComplete: false },
}
writeFileSync(join(work, 'migrated-command-factories-summary.json'), JSON.stringify(output, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
console.log(JSON.stringify({ passed: true, tests: 107, fixtureRows: 143, commandRootReceipts: 145, frozenInputs: 3116, sha256: sha(readFileSync(join(work, 'migrated-command-factories-summary.json'))) }))
