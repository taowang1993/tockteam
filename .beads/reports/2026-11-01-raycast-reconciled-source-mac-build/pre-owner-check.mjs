import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { lstatSync, readFileSync, readlinkSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { gunzipSync } from 'node:zlib'

const repo = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const target = join(work, 'current-compatibility-build-v2-pre-owner-check.json')
assert.equal(lstatSync(target, { throwIfNoEntry: false }), undefined)
assert.equal(process.cwd(), repo)
const stagedNode = join(repo, '.stage/node-runtime/bin/node')
assert.equal(realpathSync(process.execPath), realpathSync(stagedNode))
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const pinFile = (path, label = path) => {
  const stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink(), `Expected a regular file: ${label}`)
  const bytes = readFileSync(path)
  return { path: label, bytes: bytes.length, sha256: sha256(bytes), mode: stat.mode }
}
function tree(root) {
  const output = []
  const visit = path => {
    const stat = lstatSync(path)
    if (stat.isSymbolicLink()) output.push({ path, symlink: readlinkSync(path), mode: stat.mode })
    else if (stat.isFile()) output.push({ ...pinFile(path), path, mode: stat.mode })
    else {
      assert.ok(stat.isDirectory(), `Unexpected filesystem entry: ${path}`)
      output.push({ path, directory: true, mode: stat.mode })
      for (const name of readdirSync(path).sort()) visit(join(path, name))
    }
  }
  visit(root)
  return output
}
// These two inventory functions are copied unchanged from the reviewed prepared driver.
const driver = readFileSync(join(work, 'current-compatibility-build-v2-driver.mjs'), 'utf8')
assert.equal(sha256(Buffer.from(driver)), '1752a596c057350b8ef426f29844d2cd289c523109b53c4cdc285f97f831286c')
assert.ok(driver.includes('const pinFile = ' + pinFile.toString()))
assert.ok(driver.includes(tree.toString()))
const archive = readFileSync(join(work, 'current-compatibility-build-baseline.json.gz'))
assert.equal(sha256(archive), '487b2523864c62a3a2ce535285ea3a4047b665f92600bf5349b3bb593fcee8df')
const raw = gunzipSync(archive, { maxOutputLength: 104857600 })
assert.equal(raw.length, 82923790)
assert.equal(sha256(raw), '8cb289127213ca9e331669218e016e6faa18a5d85ddb2789dd3abf2ff7fd8943')
const baseline = JSON.parse(raw)
assert.equal(baseline.head, 'f71f447db6f397723c7f97917be4acb942a5b53f')
assert.equal(baseline.dist.length, 225); assert.equal(baseline.stage.length, 292383)
const git = (...args) => execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim()
const head = git('rev-parse', 'HEAD')
assert.equal(git('status', '--porcelain', '--untracked-files=all'), '', 'Publish and freeze the current reconciliation first')
for (const path of ['dist', '.stage']) { const stat = lstatSync(path); assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid()) }
const nodeBefore = pinFile(stagedNode, '.stage/node-runtime/bin/node')
assert.equal(nodeBefore.sha256, '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a')
assert.deepEqual(nodeBefore, baseline.node)
const dist = tree('dist'), stage = tree('.stage')
assert.deepEqual(dist, baseline.dist, 'Generated dist changed since the last owned build; investigate ownership before proceeding')
assert.deepEqual(stage, baseline.stage, 'Staged runtime changed since the last owned build; investigate ownership before proceeding')
assert.deepEqual(pinFile(stagedNode, '.stage/node-runtime/bin/node'), nodeBefore)
assert.equal(git('rev-parse', 'HEAD'), head); assert.equal(git('status', '--porcelain', '--untracked-files=all'), '')
const receipt = { purpose: 'Read-only baseline comparison before creating a fresh build owner', head, historicalBuildHead: baseline.head, historicalRawSha256: sha256(raw), distEntries: dist.length, stageEntries: stage.length, node: nodeBefore, distBaselineMatched: true, completeStageBaselineMatched: true, inventoryFunctionsByteIdenticalToReviewedDriver: true, ownerCreated: false, processCensus: false, productBuild: false }
writeFileSync(target, JSON.stringify(receipt, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
assert.deepEqual(JSON.parse(readFileSync(target)), receipt)
console.log(JSON.stringify(receipt))
