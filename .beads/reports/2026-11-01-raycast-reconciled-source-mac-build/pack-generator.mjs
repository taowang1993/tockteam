import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, fstatSync, lstatSync, openSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'

const repo = '/Users/taowang/projects/tockteam'
const owner = `${repo}/.cache/raycast-controls-build.noindex-rSN2Al`
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const summaryPath = path.join(work, 'current-compatibility-postbuild-summary.json')
const sharedRelative = '.beads/reports/2026-10-30-raycast-menu-snapshot-mac-build/build-after.json.gz'
const sharedSha = 'ea1397241c0077001ee7ae13f5385006161d2c73b627242d063067e4aa3297e4'
const sourceHead = 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f'
const executionHead = '58487e51e68ecf62b6018b7b33633049b0b52874'
const expectedNode = '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'
const expected = Object.freeze({ inputs: 3111, dist: 225, stage: 292383 })
const expectedSummarySha = 'e68d82145cb980a6cd088124af15b070723646f3534f37e1cff80ce55a7b6b8f'
const expectedSnapshotShas = {
  before: '16529023662420ef3aa8b658f943671467c2343592b8fd965ab7558f0f1922fd',
  build: 'b2dd4ccae730210ab6a833e56eb04066b62289501847068e2c2befdf58d9297d',
  after: '31ff7d3dc38a4b2bd98d58fae2ce882e77bcbd1afcbe5ce618698dae6c8d6035',
}
const maxBytes = 128 * 1024 * 1024
const output = path.join(work, 'current-compatibility-postbuild-pack.json.gz')
const receiptPath = path.join(work, 'current-compatibility-postbuild-pack-receipt.json')
const stdoutPath = path.join(work, 'current-compatibility-postbuild-pack.stdout.log')
const sourcePath = new URL(import.meta.url).pathname
const nodePath = path.join(repo, '.stage/node-runtime/bin/node')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')

function readPinned(file, label) {
  const stat = lstatSync(file)
  assert.equal(stat.isSymbolicLink(), false, `${label} must not be a symlink`)
  assert.equal(stat.isFile(), true, `${label} must be a regular file`)
  assert(stat.size <= maxBytes, `${label} exceeds the 128 MiB limit`)
  const fd = openSync(file, 'r')
  try {
    const opened = fstatSync(fd)
    assert.equal(opened.dev, stat.dev); assert.equal(opened.ino, stat.ino)
    const bytes = readFileSync(fd)
    const after = fstatSync(fd)
    assert.equal(after.dev, opened.dev); assert.equal(after.ino, opened.ino); assert.equal(after.size, opened.size)
    return bytes
  } finally { closeSync(fd) }
}
const parse = bytes => JSON.parse(bytes.toString('utf8'))
function pinSnapshot(phase) {
  const raw = readPinned(path.join(owner, `${phase}.json`), `${phase}.json`)
  assert.equal(sha(raw), expectedSnapshotShas[phase], `${phase}.json raw SHA changed`)
  const value = parse(raw)
  assert.equal(value.phase, phase)
  assert.equal(value.head, executionHead)
  assert.ok(Array.isArray(value.inputs)); assert.equal(value.inputs.length, expected.inputs)
  assert.ok(Array.isArray(value.dist)); assert.equal(value.dist.length, expected.dist)
  assert.equal(value.node?.sha256, expectedNode)
  if (phase !== 'build') {
    assert.ok(Array.isArray(value.stage)); assert.equal(value.stage.length, expected.stage)
  } else assert.equal(value.stageUnchanged, true)
  return { raw, value, bytes: raw.length, sha256: sha(raw) }
}
function encodeRaw(raw) { return { encoding: 'base64', data: raw.toString('base64'), bytes: raw.length, sha256: sha(raw) } }

const sourceBefore = readPinned(sourcePath, 'pack source')
const summaryBefore = readPinned(summaryPath, 'postbuild summary')
assert.equal(sha(summaryBefore), expectedSummarySha)
const summary = parse(summaryBefore)
assert.equal(summary.sourceHead, sourceHead); assert.equal(summary.executionHead, executionHead)
assert.equal(summary.root, owner); assert.equal(summary.inputCount, expected.inputs)
assert.equal(summary.distEntries, expected.dist); assert.equal(summary.distFiles, 207)
assert.equal(summary.stageEntries, expected.stage); assert.equal(summary.inputsUnchanged, true)
assert.equal(summary.stageUnchanged, true); assert.equal(summary.nodeUnchanged, true)
assert.equal(summary.changed.length, 7); assert.deepEqual(summary.removed, [])
assert.equal(summary.observedActorRows, 16); assert.equal(summary.productCpuBuildPassed, true)
for (const flag of ['packageBuilt','appLaunched','nativeAcceptance','visualAcceptance','installedAcceptance','fullGoalComplete','dependenciesSealed']) assert.equal(summary[flag], false)

const sharedPath = path.join(repo, sharedRelative)
const sharedBefore = readPinned(sharedPath, 'pinned shared-stage archive')
assert.equal(sha(sharedBefore), sharedSha)
const shared = parse(gunzipSync(sharedBefore, { maxOutputLength: maxBytes }))
assert.ok(Array.isArray(shared.stage)); assert.equal(shared.stage.length, expected.stage)
const nodeBefore = readPinned(nodePath, 'staged Node')
assert.equal(sha(nodeBefore), expectedNode)

const snapshots = Object.fromEntries(['before','build','after'].map(phase => [phase, pinSnapshot(phase)]))
for (const phase of ['before','build','after']) {
  assert.deepEqual(snapshots[phase].value.inputs, snapshots.before.value.inputs, `${phase} source inputs differ`)
  assert.deepEqual(snapshots[phase].value.node, snapshots.before.value.node, `${phase} staged Node identity differs`)
}
assert.deepEqual(snapshots.before.value.stage, shared.stage, 'before stage differs from pinned shared stage')
assert.deepEqual(snapshots.after.value.stage, shared.stage, 'after stage differs from pinned shared stage')

const sharedText = JSON.stringify(shared.stage)
const packedSnapshots = {}
for (const phase of ['before','after']) {
  const rawText = snapshots[phase].raw.toString('utf8')
  const offset = rawText.indexOf(sharedText)
  assert.ok(offset >= 0, `${phase} snapshot lacks exact shared stage JSON`)
  assert.equal(rawText.indexOf(sharedText, offset + 1), -1, `${phase} contains shared stage more than once`)
  const prefix = rawText.slice(0, offset), suffix = rawText.slice(offset + sharedText.length)
  const reconstructed = Buffer.from(prefix + sharedText + suffix, 'utf8')
  assert.deepEqual(reconstructed, snapshots[phase].raw, `${phase} reconstruction differs`)
  packedSnapshots[phase] = { encoding: 'shared-stage-split', prefix, suffix, bytes: reconstructed.length, sha256: sha(reconstructed) }
}
packedSnapshots.build = encodeRaw(snapshots.build.raw)

const receiptNames = [
  'owner.json', 'build-admission.json',
  'before-launched.json', 'before-result.json', 'before.log',
  'build-launched.json', 'build-result.json', 'build.log',
  'after-launched.json', 'after-result.json', 'after.log',
]
const expectedReceiptShas = {
  'owner.json': 'ab2a3aafb69d712ec186ab5d6dfbfcb01e4cb542450d5a80534c70f01771a76b',
  'build-admission.json': 'e68457694818cb49ccd087592c0e5de2d1fb0dafb8413952c5b3e38408286fcc',
  'before-launched.json': '20f2dea2c9665b16b40d27e7a5844b0c32c94f5b0834faa9d4da1ee155b6b303',
  'before-result.json': '9c92a4fa78d96678350e63c2702e8b88e1f26c56c260bc61570369afd7f6ce70',
  'before.log': 'f40db945ba666716ac000ac6e636bc2da9e852f1db1d6273384c138fcdc99c8d',
  'build-launched.json': 'a1875bb0b3f555c3e2f88541827e0a505e3e8181acf2ceeeb03fa610c60695da',
  'build-result.json': 'a69345a729bc0b2c40171210602c695c93250e34e49354f6ff3742deb75e6e87',
  'build.log': 'c6ba7317444122a230c560a2e750e8bf63f078bdf33063dc95b0adf031654049',
  'after-launched.json': 'ca2959ce4790235586021eab0e8ca23e55a4595c0da4cc9e301f5d7824e543fd',
  'after-result.json': 'b30bf73e19d6c56423da63dc2d3b6edc8b8e8c184cc0452820bed931224f8534',
  'after.log': '1420a29a7420907ddb6ecc63dc09c100b4cc63eed8ab3bf4779600eea6154f39',
}
const receipts = {}
for (const name of receiptNames) {
  const raw = readPinned(path.join(owner, name), `receipt ${name}`)
  assert.equal(sha(raw), expectedReceiptShas[name], `receipt SHA changed: ${name}`)
  if (name.endsWith('-result.json')) {
    const result = parse(raw), phase = name.slice(0, name.indexOf('-'))
    assert.equal(result.phase, phase); assert.deepEqual(result.terminal, { code: 0, signal: null })
    assert.equal(result.cleanupPassed, true); assert.equal(result.tmpCleanup?.removed, true)
    assert.equal(result.homePreserved, true); assert.deepEqual(result.failures, [])
    assert.deepEqual(result.remainingOwned, []); assert.deepEqual(result.unownedMarkerMatches, [])
    assert.deepEqual(result.unownedGroupMatches, [])
  }
  receipts[name] = encodeRaw(raw)
}
const summaryReceipt = encodeRaw(summaryBefore)

const pack = {
  version: 1,
  provenance: { sourceHead, executionHead, ownerRoot: owner, summary: summaryReceipt },
  sharedStage: { path: sharedRelative, sha256: sharedSha, entries: expected.stage },
  snapshots: packedSnapshots,
  receipts,
  counts: { inputs: expected.inputs, distEntries: expected.dist, distFiles: 207, stageEntries: expected.stage, changedOutputs: 7, removedOutputs: 0, observedActorRows: 16 },
  scope: { productCpuBuildPassed: true, packageBuilt: false, appLaunched: false, nativeAcceptance: false, visualAcceptance: false, installedAcceptance: false, fullGoalComplete: false, dependenciesSealed: false },
}
const packedRaw = Buffer.from(`${JSON.stringify(pack)}\n`)
assert(packedRaw.length <= maxBytes)
const compressed = gzipSync(packedRaw, { level: 9 })
assert(compressed.length <= maxBytes)
const unpacked = parse(gunzipSync(compressed, { maxOutputLength: maxBytes }))
assert.deepEqual(unpacked, pack)
for (const phase of ['before','after']) {
  const pin = unpacked.snapshots[phase]
  const reconstructed = Buffer.from(pin.prefix + sharedText + pin.suffix, 'utf8')
  assert.deepEqual(reconstructed, snapshots[phase].raw)
  assert.equal(reconstructed.length, pin.bytes); assert.equal(sha(reconstructed), pin.sha256)
}
const buildRestored = Buffer.from(unpacked.snapshots.build.data, 'base64')
assert.deepEqual(buildRestored, snapshots.build.raw)
assert.equal(buildRestored.length, unpacked.snapshots.build.bytes)
assert.equal(sha(buildRestored), unpacked.snapshots.build.sha256)
for (const [name, pin] of Object.entries(unpacked.receipts)) {
  const restored = Buffer.from(pin.data, 'base64')
  assert.equal(restored.length, pin.bytes); assert.equal(sha(restored), pin.sha256, `receipt roundtrip ${name}`)
}

const sourceAfter = readPinned(sourcePath, 'pack source after')
const summaryAfter = readPinned(summaryPath, 'summary after')
const sharedAfter = readPinned(sharedPath, 'shared stage after')
const nodeAfter = readPinned(nodePath, 'staged Node after')
assert.deepEqual(sourceAfter, sourceBefore); assert.deepEqual(summaryAfter, summaryBefore)
assert.deepEqual(sharedAfter, sharedBefore); assert.deepEqual(nodeAfter, nodeBefore)
for (const phase of ['before','build','after']) {
  const reread = readPinned(path.join(owner, `${phase}.json`), `${phase}.json reread`)
  assert.deepEqual(reread, snapshots[phase].raw, `${phase} snapshot changed during pack`)
}
const outFd = openSync(output, 'wx', 0o600)
try { writeFileSync(outFd, compressed) } finally { closeSync(outFd) }
const receipt = {
  script: { path: sourcePath, bytes: sourceBefore.length, sha256: sha(sourceBefore), afterSha256: sha(sourceAfter) },
  summary: { path: summaryPath, bytes: summaryBefore.length, sha256: sha(summaryBefore), afterSha256: sha(summaryAfter) },
  sharedStage: { path: sharedRelative, bytes: sharedBefore.length, sha256: sha(sharedBefore), afterSha256: sha(sharedAfter) },
  stagedNode: { path: '.stage/node-runtime/bin/node', bytes: nodeBefore.length, sha256: sha(nodeBefore), afterSha256: sha(nodeAfter) },
  ownerSnapshots: Object.fromEntries(Object.entries(snapshots).map(([phase, item]) => [phase, { bytes: item.bytes, sha256: item.sha256 }])),
  selectedReceipts: Object.fromEntries(Object.entries(receipts).map(([name, pin]) => [name, { bytes: pin.bytes, sha256: pin.sha256 }])),
  output: { path: output, rawBytes: packedRaw.length, gzipBytes: compressed.length, sha256: sha(compressed), mode: '0600' },
  counts: pack.counts,
  scope: pack.scope,
}
const receiptBytes = Buffer.from(`${JSON.stringify(receipt, null, 2)}\n`)
const receiptFd = openSync(receiptPath, 'wx', 0o600)
try { writeFileSync(receiptFd, receiptBytes) } finally { closeSync(receiptFd) }
const logFd = openSync(stdoutPath, 'wx', 0o600)
try { writeFileSync(logFd, Buffer.from(`${JSON.stringify(receipt)}\n`)) } finally { closeSync(logFd) }
process.stdout.write(`${JSON.stringify(receipt)}\n`)
