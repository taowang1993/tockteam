import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
const repo = resolve(process.argv[2] || '/Users/taowang/projects/tockteam')
const base = '.beads/reports/2026-10-31-raycast-migrated-command-factories', root = join(repo, base)
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
function read(parent, path) {
  assert.ok(path && !path.startsWith('/') && !path.includes('\\') && path.split('/').every(part => part && part !== '.' && part !== '..'))
  let current = parent
  for (const part of path.split('/')) { current = join(current, part); assert.equal(lstatSync(current).isSymbolicLink(), false) }
  assert.ok(lstatSync(current).isFile()); return readFileSync(current)
}
const json = (parent, path) => JSON.parse(read(parent, path))
const checks = json(root, 'checks.json'), names = new Set()
for (const row of checks.artifacts) {
  assert.equal(names.has(row.path), false); names.add(row.path)
  const bytes = read(root, row.path); assert.equal(bytes.length, row.bytes); assert.equal(sha(bytes), row.sha256)
}
assert.deepEqual(readdirSync(root).sort(), [...names, 'checks.json'].sort())
assert.deepEqual(read(repo, `${base}.md`), read(root, 'report.md'))
for (const row of checks.sources) { const bytes = read(repo, row.path); assert.equal(bytes.length, row.bytes); assert.equal(sha(bytes), row.sha256) }
const beforeBytes = read(root, 'before.json'), afterBytes = read(root, 'after.json')
assert.equal(sha(beforeBytes), '5a5047cc2ea1f3e9473c4f46b99aa23f4512502b8db8f2b06950032fec9b8149')
assert.equal(sha(afterBytes), '0a4525c92d1085e4341f1090a51ad521de3fc2ce7bf9523d5950b42e43554d38')
const before = JSON.parse(beforeBytes), after = JSON.parse(afterBytes)
assert.deepEqual(before.inputs, after.inputs); assert.equal(before.inputs.length, 3116)
const input = new Map(before.inputs.map(row => [row.path, row])); assert.equal(input.size, 3116)
const baselineBytes = read(repo, '.beads/reports/2026-10-31-raycast-ownership-mac-build/build.json')
assert.equal(sha(baselineBytes), '95393001116ce719d6866db2619480a4ef38371ae1051a142b015319d9c79d60')
const baseline = JSON.parse(baselineBytes); assert.equal(baseline.inputs.length, 3109)
for (const row of baseline.inputs) {
  const actual = input.get(row.path); assert.ok(actual); assert.equal(actual.mode, row.mode)
  if (row.path === 'tests/user-raycast-markdown-tables-child.test.ts') assert.equal(actual.sha256, 'eb2f09cf1e98e3437c1bf6e0050c479d844fa5db67c5ff8905c7965913b9905a')
  else { assert.equal(actual.sha256, row.sha256); assert.equal(actual.bytes, row.bytes) }
}
const summary = json(root, 'summary.json'), execution = json(root, 'execution-records.json')
assert.equal(summary.toolReturn.exitCode, 0); assert.equal(execution.exitCode, 0)
assert.equal(execution.origin, 'Parent-observed Codex exec_command/write_stdin return metadata')
assert.equal(execution.testConcurrency, 4); assert.deepEqual(execution.selectors, summary.selectors)
assert.equal(summary.selectors.length, 7)
assert.equal(summary.inputFreeze.beforeAfterExact, true); assert.equal(summary.inputFreeze.total, 3116)
assert.equal(summary.inputFreeze.fullStageReinspected, false); assert.equal(summary.inputFreeze.dependencyTreeSealed, false)
for (const row of summary.selectedSourcePins) assert.equal(input.get(row.path).sha256, row.sha256)
const tapBytes = read(root, 'focused.tap'); assert.equal(sha(tapBytes), '63021e053e575e7b182210d1f9ed1b78d682ec161277b3739e3d0616f93c2f4b')
const tap = tapBytes.toString('utf8'), lines = tap.split('\n')
for (const line of ['# tests 107', '# pass 107', '# fail 0', '# cancelled 0', '# skipped 0', '# duration_ms 34565.091292']) assert.ok(lines.includes(line))
assert.equal(lines.filter(line => /^ok \d+ -/.test(line)).length, 95)
const rows = [...tap.matchAll(/^# (.*?)groups: ([0-9, ]+)$/gm)]
assert.equal(rows.length, 143)
const numbers = rows.flatMap(row => row[2].split(/[, ]+/).filter(Boolean))
assert.equal(numbers.length, 145); assert.equal(new Set(numbers).size, 145)
assert.equal(summary.retirement.broaderActorCensus, false)
assert.deepEqual(checks.requirementEnvelope, { groups: 37, clauses: 131, exclusions: 3, approvedLauncherControls: true, fullGoalComplete: false })
console.log(JSON.stringify({ passed: true, artifacts: names.size, sourcePins: checks.sources.length, tests: 107, commandRootReceipts: 145, frozenInputs: 3116, readsSavedFilesOnly: true }, null, 2))
