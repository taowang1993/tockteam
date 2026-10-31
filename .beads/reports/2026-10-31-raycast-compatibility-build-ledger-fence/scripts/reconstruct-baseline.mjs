import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'

const repo = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const reportPath = '.beads/reports/2026-10-31-raycast-ownership-mac-build'
const inventoryRelative = `${reportPath}/inventories.json.gz`
const sharedRelative = '.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/build-after.json.gz'
const proofRelative = `${reportPath}/proof.json`
const outputPath = resolve(work, 'current-compatibility-build-baseline.json.gz')
const receiptPath = resolve(work, 'current-compatibility-build-baseline-reconstruction-receipt.json')
const MAX = 128 * 1024 * 1024
const pins = Object.freeze({
  inventory: '2facf87c293fb2f6c1ef5193366a413d0f6295ef813459bc93c9d2f083af8e1a',
  shared: 'ea1397241c0077001ee7ae13f5385006161d2c73b627242d063067e4aa3297e4',
  head: 'f71f447db6f397723c7f97917be4acb942a5b53f',
  node: '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a',
  counts: Object.freeze({ inputs: 3109, dist: 225, stage: 292383 }),
  proofCounts: Object.freeze({ inputs: 3109, distEntries: 225, distFiles: 207, stageEntries: 292383, observedActors: 17 }),
  afterBytes: 82923790,
  afterSha256: '8cb289127213ca9e331669218e016e6faa18a5d85ddb2789dd3abf2ff7fd8943',
})
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
function readRegular(relativePath) {
  const absolute = resolve(repo, relativePath)
  const stat = lstatSync(absolute)
  assert.equal(stat.isSymbolicLink(), false, `${relativePath} must not be a symlink`)
  assert.equal(stat.isFile(), true, `${relativePath} must be a regular file`)
  assert.ok(stat.size <= MAX, `${relativePath} exceeds the 128 MiB cap`)
  return readFileSync(absolute)
}
function parseJson(bytes, label) {
  return JSON.parse(bytes.toString('utf8'), (key, value) => value)
}
function gzipJson(bytes, label) {
  return JSON.parse(gunzipSync(bytes, { maxOutputLength: MAX }).toString('utf8'))
}
function filePin(path) {
  const bytes = readFileSync(path)
  return { bytes: bytes.length, sha256: sha(bytes) }
}

const nodePath = resolve(repo, '.stage/node-runtime/bin/node')
const inputBefore = {
  inventory: filePin(resolve(repo, inventoryRelative)),
  sharedStage: filePin(resolve(repo, sharedRelative)),
  node: filePin(nodePath),
}
assert.equal(inputBefore.inventory.sha256, pins.inventory)
assert.equal(inputBefore.sharedStage.sha256, pins.shared)
assert.equal(inputBefore.node.sha256, pins.node)
const inventoryArchive = readRegular(inventoryRelative)
const sharedArchive = readRegular(sharedRelative)
const proof = parseJson(readRegular(proofRelative), 'proof.json')
const pack = gzipJson(inventoryArchive, 'inventories.json.gz')
const sharedPack = gzipJson(sharedArchive, 'shared stage archive')
assert.equal(pack.version, 1)
assert.equal(pack.sharedStage.path, sharedRelative)
assert.equal(pack.sharedStage.sha256, pins.shared)
assert.equal(sharedPack.head, '2a431c53bad265363fb6fae7272794ead3a17e41')
assert.ok(Array.isArray(sharedPack.stage))
assert.equal(sharedPack.stage.length, pins.counts.stage)
assert.ok(pack.snapshots?.after)
const afterPin = pack.snapshots.after
assert.equal(typeof afterPin.prefix, 'string')
assert.equal(typeof afterPin.suffix, 'string')
const raw = Buffer.from(afterPin.prefix + JSON.stringify(sharedPack.stage) + afterPin.suffix, 'utf8')
const rawSha256 = sha(raw)
assert.ok(raw.length <= MAX)
assert.equal(raw.length, afterPin.bytes)
assert.equal(raw.length, pins.afterBytes)
assert.equal(rawSha256, afterPin.sha256)
assert.equal(rawSha256, pins.afterSha256)
assert.equal(proof.head, pins.head)
assert.deepEqual(proof.counts, pins.proofCounts)
assert.equal(proof.inventories?.after?.bytes, raw.length)
assert.equal(proof.inventories?.after?.sha256, rawSha256)
const after = parseJson(raw, 'reconstructed after snapshot')
assert.equal(after.head, pins.head)
assert.ok(Array.isArray(after.inputs))
assert.equal(after.inputs.length, pins.counts.inputs)
assert.ok(Array.isArray(after.dist))
assert.equal(after.dist.length, pins.counts.dist)
assert.ok(Array.isArray(after.stage))
assert.equal(after.stage.length, pins.counts.stage)
assert.equal(after.node?.sha256, pins.node)
const compressed = gzipSync(raw, { level: 9 })
assert.ok(compressed.length <= MAX)
const outputPin = { bytes: compressed.length, sha256: sha(compressed) }
writeFileSync(outputPath, compressed, { flag: 'wx', mode: 0o600 })
const inputAfter = {
  inventory: filePin(resolve(repo, inventoryRelative)),
  sharedStage: filePin(resolve(repo, sharedRelative)),
  node: filePin(nodePath),
}
assert.deepEqual(inputAfter, inputBefore, 'Pinned inputs changed during reconstruction')
const outputAfter = filePin(outputPath)
assert.deepEqual(outputAfter, outputPin)
const receipt = {
  inputs: {
    inventoriesArchive: { path: inventoryRelative, before: inputBefore.inventory, after: inputAfter.inventory },
    sharedStageArchive: { path: sharedRelative, before: inputBefore.sharedStage, after: inputAfter.sharedStage },
    stagedNode: { path: '.stage/node-runtime/bin/node', before: inputBefore.node, after: inputAfter.node },
  },
  reconstructedSnapshot: { head: after.head, bytes: raw.length, sha256: rawSha256, counts: pins.counts },
  outputArchive: { path: outputPath, ...outputAfter },
}
writeFileSync(receiptPath, JSON.stringify(receipt, null, 2) + '\n', { flag: 'wx', mode: 0o600 })
process.stdout.write(JSON.stringify(receipt) + '\n')
