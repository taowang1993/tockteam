import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const root = dirname(fileURLToPath(import.meta.url))
const repo = resolve(process.argv[2] || '/Users/taowang/projects/tockteam')
const proof = JSON.parse(readFileSync(resolve(root, 'proof.json'), 'utf8'))
for (const pin of proof.artifacts) {
  assert.ok(!pin.path.includes('..') && !pin.path.startsWith('/'))
  const bytes = readFileSync(resolve(root, pin.path))
  assert.equal(bytes.length, pin.bytes, pin.path)
  assert.equal(sha256(bytes), pin.sha256, pin.path)
}
const packed = JSON.parse(gunzipSync(readFileSync(resolve(root, 'inventories.json.gz'))))
assert.equal(packed.format, 'tockteam-build-inventories-with-shared-stage-v1')
assert.equal(packed.baseline.path, '.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/build-after.json.gz')
assert.equal(packed.baseline.sha256, 'ea1397241c0077001ee7ae13f5385006161d2c73b627242d063067e4aa3297e4')
const archive = readFileSync(resolve(repo, packed.baseline.path))
assert.equal(sha256(archive), packed.baseline.sha256)
const baseline = JSON.parse(gunzipSync(archive))
for (const entry of packed.snapshots) {
  assert.equal(entry.value.stage, null)
  const raw = Buffer.from(JSON.stringify({ ...entry.value, stage: baseline.stage }) + '\n')
  assert.equal(raw.length, entry.bytes, entry.name)
  assert.equal(sha256(raw), entry.sha256, entry.name)
}
console.log(JSON.stringify({ artifactsVerified: proof.artifacts.length, originalSnapshotsReconstructed: packed.snapshots.map(({ name }) => name), sharedStageEntries: baseline.stage.length, productExecuted: false }))
