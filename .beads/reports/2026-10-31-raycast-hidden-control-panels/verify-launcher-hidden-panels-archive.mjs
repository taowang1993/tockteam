import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

const repo = resolve(process.argv[2] || '/Users/taowang/projects/tockteam')
const root = join(repo, '.beads/reports/2026-10-31-raycast-hidden-control-panels')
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
assert.equal(checks.sourceHead, 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f')
assert.equal(checks.baselineHead, '7de4978b14d4ae6063224973a86471bff5fb29a9')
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
assert.equal(checks.sources.length, 154)
assert.deepEqual(checks.requirementEnvelope, { groups: 37, clauses: 131, exclusions: 3, approvedLauncherControls: true, fullGoalComplete: false })
for (const key of ['fullAcceptance', 'semanticAcceptance', 'executionReadiness', 'productBuild', 'nativeAcceptance', 'visualAcceptance', 'installedAcceptance', 'fullGoalComplete', 'dependenciesSealed']) assert.equal(checks.state[key], false)
assert.equal(checks.state.approvedLauncherControls, true)
assert.deepEqual(read(repo, '.beads/reports/2026-10-31-raycast-hidden-control-panels.md'), read(root, 'report.md'))
const before31 = JSON.parse(read(root, 'final-before.json')), after31 = JSON.parse(read(root, 'final-after.json'))
const before158 = JSON.parse(read(root, 'final-v3-before.json')), after158 = JSON.parse(read(root, 'final-v3-after.json'))
for (const rows of [before31, after31]) assert.equal(rows.length, 31)
for (const rows of [before158, after158]) assert.equal(rows.length, 158)
assert.deepEqual(after31, before31); assert.deepEqual(after158, before158)
assert.equal(before158.filter(row => !row.path.startsWith('.stage/') && !row.path.startsWith('node_modules/')).length, 154)
assert.equal(before158.filter(row => row.path.startsWith('.stage/') || row.path.startsWith('node_modules/')).length, 4)
for (const source of checks.sources) assert.equal(before158.find(row => row.path === source.path)?.sha256, source.sha256)
const oldCss = read(root, 'source-before-tailwind.css').toString('utf8')
const currentCss = read(repo, 'plugins/skins/src/client/tailwind.css').toString('utf8')
const cssAnchor = '/* First-use approval is a short security review, not an empty form. */\n'
const cssInsert = "/* Layout utilities must not reveal hidden launcher controls. */\n#launcher-root[hidden]:not([hidden='until-found' i]),\n#launcher-root [hidden]:not([hidden='until-found' i]) {\n  display: none !important;\n}\n\n"
assert.equal(oldCss.split(cssAnchor).length - 1, 1)
assert.equal(oldCss.replace(cssAnchor, cssInsert + cssAnchor), currentCss)
const oldTest = read(root, 'author-red-test.ts').toString('utf8')
const currentTest = read(repo, 'tests/launcher-control-styles.test.ts').toString('utf8')
const originalTest = read(root, 'source-before-launcher-control-styles.test.ts').toString('utf8')
const importsRemoved = currentTest
  .replace("import { createRequire } from 'node:module'\n", '')
  .replace("import { createUserRaycastCommandAliases } from '../src/launcher-user-raycast-command-aliases.ts'\n", '')
  .replace("import { createUserRaycastCommandShortcuts } from '../src/launcher-user-raycast-command-shortcuts.ts'\n", '')
  .replace("import { createUserRaycastSavedTextActions } from '../src/launcher-user-raycast-saved-text-actions.ts'\n", '')
const appendedTestMarker = "\ntest('launcher styles hide hidden control panels without overriding visible panels or other surfaces', async () => {"
assert.equal(importsRemoved.split(appendedTestMarker).length, 2)
assert.equal(importsRemoved.slice(0, importsRemoved.indexOf(appendedTestMarker)), originalTest)
const untilFoundInsert = "    launcher.setAttribute('hidden', 'UNTIL-FOUND')\n    assert.deepEqual(displays(launcher), [['flex', '']], 'the root preserves hidden-until-found layout behavior')\n    launcher.hidden = false\n    const untilFound = document.createElement('section'); untilFound.className = 'flex'; untilFound.setAttribute('hidden', 'until-found'); launcher.append(untilFound)\n    assert.deepEqual(displays(untilFound), [['flex', '']], 'hidden-until-found descendants retain their layout behavior')\n"
assert.equal(oldTest.split(untilFoundInsert).length, 1)
assert.equal(currentTest.replace(untilFoundInsert, ''), oldTest)
const execution = JSON.parse(read(root, 'execution.json'))
const typecheck = read(root, 'typecheck.log')
assert.equal(typecheck.length, 0)
assert.equal(execution.sourceHead, checks.sourceHead)
assert.equal(execution.computedProbe.exitCode, 1); assert.match(execution.computedProbe.classification, /not product RED/)
assert.equal(execution.red.exitCode, 1); assert.equal(execution.red.tests, 1); assert.equal(execution.red.fail, 1)
assert.equal(execution.green.exitCode, 0); assert.equal(execution.green.tests, 1); assert.equal(execution.green.pass, 1)
assert.equal(execution.final.exitCode, 0); assert.equal(execution.final.tests, 11); assert.equal(execution.final.pass, 11)
assert.equal(execution.final.fail, 0); assert.equal(execution.final.cancelled, 0); assert.equal(execution.final.skipped, 0)
assert.equal(execution.final.frozenRows, 158); assert.equal(execution.typecheck.exitCode, 0); assert.equal(execution.whitespace.exitCode, 0)
assert.equal(execution.expandedFenceSetup.before.exitCode, 1); assert.equal(execution.expandedFenceSetup.after.exitCode, 1)
assert.match(execution.expandedFenceSetup.classification, /Work-only fence authoring errors/)
for (const key of ['broaderActorCensus','dependenciesSealed','productBuild','nativeAcceptance','visualAcceptance','installedAcceptance','fullGoalComplete']) assert.equal(execution[key], false)
assert.equal(checks.reviewReferences, 3)
const finals = ['author-red.tap','author-green.tap','final.tap','final-v2.tap','final-v3.tap']
for (const name of finals) {
  const text = read(root, name).toString('utf8')
  const expected = name === 'author-red.tap' ? ['# tests 1','# pass 0','# fail 1'] : name === 'author-green.tap' ? ['# tests 1','# pass 1','# fail 0'] : ['# tests 11','# pass 11','# fail 0','# cancelled 0','# skipped 0']
  for (const line of expected) assert.ok(text.split('\n').includes(line), name + ': ' + line)
}
console.log(JSON.stringify({ passed: true, artifacts: artifactPaths.size, sourcePins: checks.sources.length, fenceRows: [31,158], finalPasses: 11, falseFullAcceptanceFlags: true, readsSavedAndPinnedInputsOnly: true }))
