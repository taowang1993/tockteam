import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync, gzipSync } from 'node:zlib'

const repo = '/Users/taowang/projects/tockteam'
const owner = `${repo}/.cache/raycast-controls-build.noindex-WcwAH4`
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const sharedRelative = '.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/build-after.json.gz'
const sharedSha = 'ea1397241c0077001ee7ae13f5385006161d2c73b627242d063067e4aa3297e4'
const expectedHead = 'f71f447db6f397723c7f97917be4acb942a5b53f'
const expectedNode = '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'
const expected = Object.freeze({ inputs: 3109, dist: 225, stage: 292383 })
const MAX = 128 * 1024 * 1024
const output = resolve(work, 'ownership-postbuild-inventories.json.gz')
const receiptPath = resolve(work, 'ownership-postbuild-pack-inventories-receipt.json')
const sourcePath = fileURLToPath(import.meta.url)
const nodePath = resolve(repo, '.stage/node-runtime/bin/node')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
function readRegular(path, label) {
  const stat = lstatSync(path)
  assert.equal(stat.isSymbolicLink(), false, `${label} must not be a symlink`)
  assert.equal(stat.isFile(), true, `${label} must be a regular file`)
  assert.ok(stat.size <= MAX, `${label} exceeds the 128 MiB limit`)
  return readFileSync(path)
}
const parse = (bytes, label) => JSON.parse(bytes.toString('utf8'), (key, value) => value)
const pinFile = path => {
  const bytes = readRegular(path, path)
  return { bytes: bytes.length, sha256: sha(bytes) }
}
function pinSnapshot(name) {
  const raw = readRegular(resolve(owner, `${name}.json`), `${name}.json`)
  assert.equal(raw.length <= MAX, true, `${name}.json exceeds the 128 MiB limit`)
  const value = parse(raw, `${name}.json`)
  assert.equal(value.head, expectedHead, `${name}.json HEAD changed`)
  assert.ok(Array.isArray(value.inputs), `${name}.json inputs must be an array`)
  assert.equal(value.inputs.length, expected.inputs, `${name}.json input count changed`)
  assert.ok(Array.isArray(value.dist), `${name}.json dist must be an array`)
  assert.equal(value.dist.length, expected.dist, `${name}.json dist count changed`)
  assert.ok(Array.isArray(value.stage), `${name}.json stage must be an array`)
  assert.equal(value.stage.length, expected.stage, `${name}.json stage count changed`)
  assert.equal(value.node?.sha256, expectedNode, `${name}.json staged Node SHA changed`)
  return { raw, value, sha256: sha(raw) }
}

const sourceBefore = pinFile(sourcePath)
const sharedPath = resolve(repo, sharedRelative)
const sharedBefore = pinFile(sharedPath)
assert.equal(sharedBefore.sha256, sharedSha)
const nodeBefore = pinFile(nodePath)
assert.equal(nodeBefore.sha256, expectedNode)
const sharedArchive = readRegular(sharedPath, 'shared stage archive')
assert.equal(sha(sharedArchive), sharedSha)
const shared = parse(gunzipSync(sharedArchive, { maxOutputLength: MAX }), 'shared stage archive')
assert.ok(Array.isArray(shared.stage))
assert.equal(shared.stage.length, expected.stage)
const snapshots = { before: pinSnapshot('before'), after: pinSnapshot('after') }
for (const phase of ['before', 'after']) assert.deepEqual(snapshots[phase].value.stage, shared.stage, `${phase} stage differs from pinned shared stage`)
assert.deepEqual(snapshots.before.value.inputs, snapshots.after.value.inputs, 'Source inputs differ between before and after')
assert.deepEqual(snapshots.before.value.node, snapshots.after.value.node, 'Staged Node identity differs between before and after')

const sharedText = JSON.stringify(shared.stage)
const packedSnapshots = {}
for (const phase of ['before', 'after']) {
  const rawText = snapshots[phase].raw.toString('utf8')
  const offset = rawText.indexOf(sharedText)
  assert.ok(offset >= 0, `${phase} snapshot is missing the exact shared stage JSON`) 
  assert.equal(rawText.indexOf(sharedText, offset + 1), -1, `${phase} snapshot contains the shared stage JSON more than once`)
  const prefix = rawText.slice(0, offset)
  const suffix = rawText.slice(offset + sharedText.length)
  const reconstructed = Buffer.from(prefix + sharedText + suffix, 'utf8')
  assert.deepEqual(reconstructed, snapshots[phase].raw, `${phase} reconstruction differs byte-for-byte`)
  assert.equal(sha(reconstructed), snapshots[phase].sha256)
  packedSnapshots[phase] = { prefix, suffix, bytes: reconstructed.length, sha256: snapshots[phase].sha256 }
}
const pack = { version: 1, sharedStage: { path: sharedRelative, sha256: sharedSha }, snapshots: packedSnapshots }
const packedRaw = Buffer.from(JSON.stringify(pack) + '\n', 'utf8')
const compressed = gzipSync(packedRaw, { level: 9 })
assert.ok(compressed.length <= MAX)
writeFileSync(output, compressed, { flag: 'wx', mode: 0o600 })

const decodedPack = parse(gunzipSync(readRegular(output, 'new inventory pack'), { maxOutputLength: MAX }), 'new inventory pack')
assert.deepEqual(decodedPack, pack)
for (const phase of ['before', 'after']) {
  const pin = decodedPack.snapshots[phase]
  const reconstructed = Buffer.from(pin.prefix + sharedText + pin.suffix, 'utf8')
  assert.deepEqual(reconstructed, snapshots[phase].raw, `${phase} unpacked snapshot differs from original raw bytes`)
  assert.equal(reconstructed.length, pin.bytes)
  assert.equal(sha(reconstructed), pin.sha256)
}
const sourceAfter = pinFile(sourcePath)
const sharedAfter = pinFile(sharedPath)
const nodeAfter = pinFile(nodePath)
assert.deepEqual(sourceAfter, sourceBefore, 'Packing script changed during the run')
assert.deepEqual(sharedAfter, sharedBefore, 'Shared-stage input changed during the run')
assert.deepEqual(nodeAfter, nodeBefore, 'Staged Node changed during the run')
const outputStat = lstatSync(output)
assert.equal(outputStat.isFile(), true)
assert.equal(outputStat.isSymbolicLink(), false)
assert.equal(outputStat.mode & 0o777, 0o600, 'Packed archive must remain mode0600')
const receipt = {
  script: { path: sourcePath, before: sourceBefore, after: sourceAfter },
  sharedStage: { path: sharedRelative, before: sharedBefore, after: sharedAfter },
  stagedNode: { path: '.stage/node-runtime/bin/node', before: nodeBefore, after: nodeAfter },
  snapshots: Object.fromEntries(Object.entries(snapshots).map(([phase, item]) => [phase, { bytes: item.raw.length, sha256: item.sha256 }])),
  output: { path: output, bytes: compressed.length, sha256: sha(compressed), mode: '0600' },
}
writeFileSync(receiptPath, JSON.stringify(receipt, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
process.stdout.write(JSON.stringify(receipt) + '\n')
