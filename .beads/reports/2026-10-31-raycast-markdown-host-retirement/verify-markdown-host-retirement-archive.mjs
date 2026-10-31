import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
const repo = resolve(process.argv[2] || '/Users/taowang/projects/tockteam')
const root = join(repo, '.beads/reports/2026-10-31-raycast-markdown-host-retirement')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
function read(base, path) {
  assert.ok(path && !path.startsWith('/') && !path.includes('\\') && path.split('/').every(part => part && part !== '.' && part !== '..'))
  let current = base
  for (const part of path.split('/')) { current = join(current, part); assert.equal(lstatSync(current).isSymbolicLink(), false) }
  assert.ok(lstatSync(current).isFile()); return readFileSync(current)
}
const checks = JSON.parse(read(root, 'checks.json'))
assert.equal(checks.sourceHead, 'dd07bda04781bd31c2551e0ac47d32e965f3890a')
const paths = new Set()
for (const row of checks.artifacts) {
  assert.equal(paths.has(row.path), false); paths.add(row.path)
  const bytes = read(root, row.path); assert.equal(bytes.length, row.bytes); assert.equal(sha(bytes), row.sha256)
}
assert.deepEqual(readdirSync(root).sort(), [...paths, 'checks.json'].sort())
for (const row of checks.sources) {
  const bytes = read(repo, row.path); assert.equal(bytes.length, row.bytes); assert.equal(sha(bytes), row.sha256)
}
assert.deepEqual(read(repo, '.beads/reports/2026-10-31-raycast-markdown-host-retirement.md'), read(root, 'report.md'))
const baseline = read(root, 'baseline-fixture.ts')
assert.equal(sha(baseline), 'a29fafd74751f0d324553193cea7aa76c623c9ef0b4941b56fcf85e31eaf5df1')
const current = read(repo, 'tests/user-raycast-markdown-tables-child.test.ts')
assert.equal(sha(current), 'eb2f09cf1e98e3437c1bf6e0050c479d844fa5db67c5ff8905c7965913b9905a')
let expected = baseline.toString('utf8')
for (const [from, to] of [
  ["test('Host admits the closed legal Markdown-table link row and rejects an extra row for a surplus cell', { timeout: 20000 }, async t => {\n", "test('Host admits the closed legal Markdown-table link row and rejects an extra row for a surplus cell', { timeout: 20000 }, async t => {\n  const processes = observeSpawnedChildren(t)\n"],
  ['assert.throws(() => process.kill(-pid!, 0), /ESRCH/)', 'processes.capture(pid).assertRetired({ group: true })'],
]) { assert.equal(expected.split(from).length - 1, 1); expected = expected.replace(from, to) }
assert.equal(current.toString('utf8'), expected)
const proof = JSON.parse(read(root, 'preservation.json'))
assert.equal(proof.exactPrescribedEdits, true); assert.equal(proof.originalTests.length, 3)
assert.equal(proof.unchangedTemplateCount, 19); assert.equal(proof.afterNumericProbes, 0)
assert.equal(proof.beforeNumericProbes, 1); assert.equal(proof.frozen.length, 11)
const tap = read(root, 'focused.tap').toString('utf8')
for (const line of ['# tests 6', '# pass 6', '# fail 0', '# cancelled 0', '# skipped 0']) assert.ok(tap.split('\n').includes(line))
const commandRoots = [...tap.matchAll(/^# Stopped (?:Markdown-table child groups:|Host (?:legal|surplus) process group:) (\d+)$/gm)].map(match => match[1])
assert.equal(commandRoots.length, 6); assert.equal(new Set(commandRoots).size, 6)
assert.equal(read(root, 'typecheck.log').length, 0)
const execution = JSON.parse(read(root, 'execution-records.json'))
assert.equal(execution.origin, 'Parent-observed Codex exec_command return metadata')
assert.equal(execution.focused.exitCode, 0); assert.equal(execution.typecheck.exitCode, 0)
assert.equal(execution.focused.testConcurrency, 4)
assert.deepEqual(execution.focused.selectors, ['tests/user-raycast-child-retirement.test.ts', 'tests/user-raycast-markdown-tables-child.test.ts'])
assert.deepEqual(checks.requirementEnvelope, { groups: 37, clauses: 131, exclusions: 3, approvedLauncherControls: true, fullGoalComplete: false })
console.log(JSON.stringify({ passed: true, artifacts: paths.size, sourcePins: checks.sources.length, tests: 6, commandRoots: 6, templatesUnchanged: 19, numericProbeCount: 0, readsSavedFilesOnly: true }, null, 2))
