import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

const repo = resolve(process.argv[2] || '/Users/taowang/projects/tockteam')
const root = join(repo, '.beads/reports/2026-10-31-raycast-launcher-control-styles')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
function read(base, relative) {
  assert.ok(relative && !relative.startsWith('/') && !relative.includes('\\') && relative.split('/').every(part => part && part !== '.' && part !== '..'))
  let current = base
  for (const part of relative.split('/')) { current = join(current, part); assert.equal(lstatSync(current).isSymbolicLink(), false) }
  const stat = lstatSync(current); assert.equal(stat.isFile(), true); assert(stat.size <= 33554432)
  return readFileSync(current)
}
const checks = JSON.parse(read(root, 'checks.json'))
assert.equal(checks.schemaVersion, 1)
assert.equal(checks.sourceHead, '30ca19efd64e4942ec4979f254d42584b64764fe')
const artifactPaths = new Set()
for (const artifact of checks.artifacts) {
  assert.equal(artifactPaths.has(artifact.path), false); artifactPaths.add(artifact.path)
  const bytes = read(root, artifact.path)
  assert.equal(bytes.length, artifact.bytes); assert.equal(sha(bytes), artifact.sha256)
}
assert.deepEqual(readdirSync(root).sort(), [...artifactPaths, 'checks.json'].sort())
for (const source of checks.sources) {
  assert.ok(!source.path.startsWith('.stage/') && !source.path.startsWith('node_modules/'))
  const bytes = read(repo, source.path)
  assert.equal(bytes.length, source.bytes); assert.equal(sha(bytes), source.sha256)
}
assert.equal(checks.sources.length, 27)
assert.deepEqual(checks.requirementEnvelope, { groups: 37, clauses: 131, exclusions: 3, approvedLauncherControls: true, fullGoalComplete: false })
for (const key of ['fullAcceptance', 'semanticAcceptance', 'executionReadiness', 'productBuild', 'nativeAcceptance', 'visualAcceptance', 'fullGoalComplete', 'dependenciesSealed']) assert.equal(checks.state[key], false)
assert.equal(checks.state.approvedLauncherControls, true)
assert.deepEqual(read(repo, '.beads/reports/2026-10-31-raycast-launcher-control-styles.md'), read(root, 'report.md'))
const before = JSON.parse(read(root, 'before.json')), after = JSON.parse(read(root, 'after.json'))
const finalBefore = JSON.parse(read(root, 'final-before.json')), finalAfter = JSON.parse(read(root, 'final-after.json'))
for (const rows of [before, after, finalBefore, finalAfter]) assert.equal(rows.length, 31)
assert.deepEqual(after, before); assert.deepEqual(finalAfter, finalBefore)
for (const source of checks.sources) assert.equal(finalBefore.find(row => row.path === source.path)?.sha256, source.sha256)
const oldBuild = read(root, 'red-build.mjs').toString('utf8')
const currentBuild = read(repo, 'scripts/build.mjs').toString('utf8')
const anchor = "  {\n    base: root,\n    negated: false,\n    pattern: 'src/launcher-user-raycast-command-aliases.ts',\n  },\n"
const insert = [
  'src/launcher-user-raycast-command-shortcuts.ts',
  'src/launcher-user-raycast-extension-appearance.ts',
  'src/launcher-user-raycast-build-storage.ts',
].map(pattern => '  {\n    base: root,\n    negated: false,\n    pattern: \'' + pattern + '\',\n  },\n').join('')
assert.equal(oldBuild.split(anchor).length - 1, 1)
assert.equal(oldBuild.replace(anchor, anchor + insert), currentBuild)
const oldTest = read(root, 'red-test.ts').toString('utf8')
const currentTest = read(repo, 'tests/launcher-control-styles.test.ts').toString('utf8')
const removedAssertion = '  assert.equal(source.parseDiagnostics.length, 0)\n'
assert.equal(oldTest.split(removedAssertion).length - 1, 1)
assert.equal(oldTest.replace(removedAssertion, ''), currentTest)
const red = read(root, 'red.tap').toString('utf8'), green = read(root, 'green.tap').toString('utf8')
const final = read(root, 'final-v2.tap').toString('utf8')
for (const line of ['# tests 1', '# pass 0', '# fail 1']) assert.ok(red.split('\n').includes(line))
assert.ok(red.includes('Symbol Choices retains its four-column grid'))
for (const line of ['# tests 1', '# pass 1', '# fail 0']) assert.ok(green.split('\n').includes(line))
for (const line of ['# tests 10', '# pass 10', '# fail 0', '# cancelled 0', '# skipped 0']) assert.ok(final.split('\n').includes(line))
const execution = JSON.parse(read(root, 'execution.json'))
assert.equal(execution.sourceHead, checks.sourceHead)
assert.equal(execution.red.toolReturn.exit_code, 1); assert.equal(execution.red.tests, 1); assert.equal(execution.red.fail, 1)
assert.equal(execution.green.toolReturn.exit_code, 0); assert.equal(execution.green.tests, 1); assert.equal(execution.green.pass, 1)
assert.equal(execution.firstTypecheck.terminal.value.exit_code, 2)
assert.equal(read(root, 'typecheck.log').toString('utf8').includes("Property 'parseDiagnostics' does not exist"), true)
assert.equal(execution.typecheck.terminal.exit_code, 0)
assert.equal(read(root, 'typecheck-v2.log').length, 0)
assert.equal(execution.final.result.value.exit_code, 0)
assert.equal(execution.whitespace.value.exit_code, 0)
assert.equal(execution.syntax.value.exit_code, 0)
assert.equal(execution.finalTests, 10); assert.equal(execution.finalPass, 10)
assert.equal(execution.failed, 0); assert.equal(execution.cancelled, 0); assert.equal(execution.skipped, 0)
assert.equal(execution.frozenRows, 31)
assert.equal(checks.reviewReferences, 3)
console.log(JSON.stringify({ passed: true, artifacts: artifactPaths.size, currentSourcePins: checks.sources.length, frozenRowsPerSnapshot: 31, redFailures: 1, greenPasses: 1, finalPasses: 10, fullAcceptance: false, readsSavedAndPinnedSourceFilesOnly: true }))
