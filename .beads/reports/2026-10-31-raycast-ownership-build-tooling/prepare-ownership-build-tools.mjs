import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { lstatSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'
const repo = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const max = 128 * 1024 * 1024
const afterPack = readFileSync(join(repo, '.beads/reports/2026-10-31-raycast-controls-mac-build/inventories.json.gz'))
const sharedPack = readFileSync(join(repo, '.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/build-after.json.gz'))
assert.equal(hash(afterPack), '992fb4005098f7355bd28a728d959eb9ccac11b67788f5a2360cd081335c2a7f')
assert.equal(hash(sharedPack), 'ea1397241c0077001ee7ae13f5385006161d2c73b627242d063067e4aa3297e4')
const pack = JSON.parse(gunzipSync(afterPack, { maxOutputLength: max }))
const shared = JSON.parse(gunzipSync(sharedPack, { maxOutputLength: max }))
const reconstructed = Buffer.from(pack.snapshots.after.prefix + JSON.stringify(shared.stage) + pack.snapshots.after.suffix)
assert.equal(reconstructed.length, pack.snapshots.after.bytes)
assert.equal(hash(reconstructed), pack.snapshots.after.sha256)
assert.equal(hash(reconstructed), '805026e6b70267a251a9ee29e931fa9d2cf81130756c31ce90187058ce591017')
const baselinePath = join(work, 'ownership-build-baseline.json.gz'), baselineStat = lstatSync(baselinePath)
// The author confirmed setting the released saved-data archive read-only before transfer.
assert.ok(baselineStat.isFile() && !baselineStat.isSymbolicLink() && baselineStat.uid === process.getuid() && (baselineStat.mode & 0o777) === 0o400)
const baselineBytes = readFileSync(baselinePath)
assert.equal(hash(baselineBytes), 'c9c77ca4ea81b59d5878be4aa3056d722c2afc7c125c7966df9e51493da0b970')
assert.deepEqual(gunzipSync(baselineBytes, { maxOutputLength: max }), reconstructed)
const baseline = JSON.parse(reconstructed)
assert.equal(baseline.head, '39545c7a5fa0a2851e38d406a67412a398f9b65d')
assert.equal(baseline.dist.length, 225)
assert.equal(baseline.stage.length, 292383)
assert.equal(baseline.inputs.length, 3097)
assert.equal(baseline.node.sha256, '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a')
const files = []
for (const kind of ['driver', 'supervisor']) {
  const sourcePath = `.beads/reports/2026-10-31-raycast-controls-mac-build/controls-build-${kind}.mjs`
  const before = execFileSync('git', ['show', `1ebf7cb3a344e3cc28bf6d1e110b8d470622cf4e:${sourcePath}`], { cwd: repo, encoding: 'utf8' })
  const replacements = [[`${work}/controls-build-driver.mjs`, `${work}/ownership-build-driver.mjs`]]
  if (kind === 'driver') replacements.push([`${work}/controls-build-supervisor.mjs`, `${work}/ownership-build-supervisor.mjs`], [`${work}/controls-build-baseline.json.gz`, baselinePath], ['920d8a1ea11b45c951bfed35c311da3e4e1445952eff70ed0b5aaf4f9053e168', hash(baselineBytes)], ['d229959ee2227cfeeefdb4339a98127fc86bb307', baseline.head])
  let after = before
  for (const [from, to] of replacements) { assert.equal(after.split(from).length, 2); after = after.replace(from, to) }
  const path = join(work, `ownership-build-${kind}.mjs`)
  writeFileSync(path, after, { flag: 'wx', mode: 0o600 })
  assert.equal(readFileSync(path, 'utf8'), after)
  files.push({ path, originalGitPath: sourcePath, originalGitCommit: '1ebf7cb3a344e3cc28bf6d1e110b8d470622cf4e', originalSha256: hash(before), sha256: hash(after), replacements })
}
const result = { scope: 'Saved-data-only baseline reconstruction and exact prior-tool replay; no live dist/stage census, process census, owner root or build phase.', baseline: { path: baselinePath, bytes: baselineBytes.length, sha256: hash(baselineBytes), reconstructedBytes: reconstructed.length, reconstructedSha256: hash(reconstructed), head: baseline.head }, files }
writeFileSync(join(work, 'ownership-build-tools-preparation.json'), `${JSON.stringify(result, null, 2)}\n`, { flag: 'wx', mode: 0o600 })
console.log(JSON.stringify({ savedBaselineVerified: true, preparedTools: files.map(row => ({ path: row.path, sha256: row.sha256, literalReplacements: row.replacements.length })), noBuildLaunched: true }, null, 2))
