import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { copyFileSync, constants, lstatSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const repo = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const name = '2026-10-31-raycast-ownership-mac-build'
const root = join(repo, '.beads/reports', name)
const owner = join(repo, '.cache/raycast-controls-build.noindex-WcwAH4')
const head = 'f71f447db6f397723c7f97917be4acb942a5b53f'
const hash = b => createHash('sha256').update(b).digest('hex')
assert.equal(hash(readFileSync(join(owner, 'owner.json'))), '047bf35763f6e0054d3caefd0bab2dfdac94d9116ab1f08c1868e9413940035e')
assert.equal(JSON.parse(readFileSync(join(owner, 'owner.json'))).head, head)
mkdirSync(root, { mode: 0o700 })
function copy(from, to) {
  const st = lstatSync(from)
  assert.ok(st.isFile() && !st.isSymbolicLink())
  copyFileSync(from, join(root, to), constants.COPYFILE_EXCL)
  assert.deepEqual(readFileSync(from), readFileSync(join(root, to)))
}
for (const file of ['owner.json', 'before-launched.json', 'before-result.json', 'before.log', 'build-launched.json', 'build-result.json', 'build.log', 'build-admission.json', 'build.json', 'after-launched.json', 'after-result.json', 'after.log', 'static-admission.json']) copy(join(owner, file), file)
for (const [from, to] of [
  ['ownership-build-before-supervisor.log', 'before-supervisor.log'],
  ['ownership-build-build-supervisor.log', 'build-supervisor.log'],
  ['ownership-build-after-supervisor.log', 'after-supervisor.log'],
  ['ownership-build-output-delta.json', 'output-delta.json'],
  ['ownership-postbuild-static-admission.mjs', 'static-admission.mjs'],
  ['ownership-postbuild-static-admission.log', 'static-admission.log'],
  ['ownership-postbuild-inventories.json.gz', 'inventories.json.gz'],
  ['ownership-postbuild-pack-inventories.mjs', 'pack-inventories.mjs'],
  ['ownership-postbuild-pack-inventories-receipt.json', 'pack-inventories-receipt.json'],
  ['ownership-postbuild-pack-inventories.stdout.log', 'pack-inventories.stdout.log'],
  ['ownership-postbuild-review.md', 'postbuild-review.md'],
  ['ownership-build-owner-receipt.json', 'owner-receipt.json'],
  ['ownership-build-baseline-reconstruction-receipt.json', 'baseline-reconstruction-receipt.json'],
  ['ownership-build-reconstruct-baseline.mjs', 'reconstruct-baseline.mjs'],
  ['ownership-build-reconstruct-baseline.stdout.log', 'reconstruct-baseline.stdout.log'],
  ['verify-ownership-postbuild-archive.mjs', 'verify-ownership-postbuild-archive.mjs'],
]) copy(join(work, from), to)
copy(join(repo, '.beads/reports', `${name}.md`), 'report.md')
const artifacts = readdirSync(root).sort().map(path => {
  const bytes = readFileSync(join(root, path))
  return { path, bytes: bytes.length, sha256: hash(bytes) }
})
const tools = [
  ['ownership-build-driver.mjs', '151cc215a5ec60d280d5c299eab6532b861f4ad8fcd3fccf24777e3740d5c780'],
  ['ownership-build-supervisor.mjs', '1877e33ae9d7836322bbc81412cc5541b607303b00e19185551439a179e26dd4'],
  ['ownership-build-process-custody.mjs', '0bbfa58a44d160f305938784a7567827c095bb8da874db41ec3f9022dcb3da41'],
].map(([file, sha256]) => ({ archivePath: `.beads/reports/2026-10-31-raycast-ownership-build-tooling/${file}`, inputLabel: `external:${work}/${file}`, sha256 }))
const proof = {
  version: 1, head,
  counts: { inputs: 3109, distEntries: 225, distFiles: 207, stageEntries: 292383, observedActors: 17 },
  artifacts, inventories: {
    before: { bytes: 82923926, sha256: 'b2dab108d189d82f7d7cbf027fb4a99df79c34b3b0caf0f10e40df0c0d804244' },
    after: { bytes: 82923790, sha256: '8cb289127213ca9e331669218e016e6faa18a5d85ddb2789dd3abf2ff7fd8943' },
  }, tools,
  requirementEnvelope: { groups: 37, clauses: 131, exclusions: 3, approvedLauncherControls: true, requirementAuditComplete: false, fullGoalComplete: false },
}
writeFileSync(join(root, 'proof.json'), JSON.stringify(proof, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
console.log(JSON.stringify({ root, artifacts: artifacts.length, proofSha256: hash(readFileSync(join(root, 'proof.json'))) }, null, 2))
