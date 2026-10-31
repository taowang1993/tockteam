import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { constants, copyFileSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const root = join(repo, '.beads/reports/2026-10-31-raycast-current-clause-anchors')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const index = readFileSync(join(work, 'compatibility-current-anchor-index-f71.json'))
assert.equal(sha(index), '0e12ba2f46114a26a349039da76cf3ceaeadae57e158a1fc22c3466289a73b39')
mkdirSync(root, { mode: 0o700 })
for (const [source, target] of [
  ['current-compatibility-anchor-check-f71.json', 'diagnostics.json'],
  ['current-compatibility-anchor-check-f71.log', 'diagnostics.log'],
  ['check-current-compatibility-anchors-f71.mjs', 'diagnostics-tool.mjs'],
  ['check-current-compatibility-anchors.mjs', 'diagnostics-original-tool.mjs'],
  ['compatibility-test-anchor-resolutions-f71.mjs', 'test-resolutions.mjs'],
  ['compatibility-test-anchor-resolutions-f71.json', 'test-resolutions.json'],
  ['compatibility-test-anchor-resolutions-f71.log', 'test-resolutions.log'],
  ['build-compatibility-anchor-index-f71-before-optional-assertions.mjs', 'index-builder-before-optional-assertions.mjs'],
  ['compatibility-current-anchor-index-f71.log', 'index-builder-original-failure.log'],
  ['build-compatibility-anchor-index-f71.mjs', 'index-builder.mjs'],
  ['compatibility-current-anchor-index-f71-v2.log', 'index-builder-success.log'],
  ['compatibility-current-anchor-index-f71.json', 'anchor-index.json'],
]) {
  copyFileSync(join(work, source), join(root, target), constants.COPYFILE_EXCL)
  assert.deepEqual(readFileSync(join(work, source)), readFileSync(join(root, target)))
}
const baseline = execFileSync('git', ['show', '10f9eeaac05c921fa4e1175f01fb3e432209303b:tests/launcher-command-inputs.test.ts'], { cwd: repo, maxBuffer: 1024 * 1024 })
assert.equal(sha(baseline), 'cf543115bd2fded1ae2e67cce2e42bf598d8b806b7432b5b2506a0d6a80d5f3c')
const { writeFileSync } = await import('node:fs')
writeFileSync(join(root, 'launcher-command-inputs-historical.ts'), baseline, { flag: 'wx', mode: 0o600 })
copyFileSync(`${root}.md`, join(root, 'report.md'), constants.COPYFILE_EXCL)
console.log(JSON.stringify({ root, originalArtifacts: 14, sourcePins: JSON.parse(index).files.length }))
