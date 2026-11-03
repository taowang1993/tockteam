import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { constants, closeSync, fstatSync, lstatSync, openSync, readSync, realpathSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

const WORK = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const PARSER_DIR = '/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse'
const SHA = bytes => createHash('sha256').update(bytes).digest('hex')
const IDENTITY_FIELDS = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs']
const NAMESPACE_FIELDS = [
  'metadataSha256', 'metadataBytesPerPass', 'legacyCaptureRecordsJsonBytes',
  'entries', 'files', 'directories', 'symlinks', 'logicalFileBytes', 'maxFileBytes',
]
const ROW_FIELDS = [...NAMESPACE_FIELDS, 'perPassPortCalls', 'totalPortCalls']
const EXPECTED_ROWS_SHA = '7064eb4660dc02f585dd58f8314e61b97c9e8f0b9694bfeadf4b469a6aa1d085'
const EXPECTED_ROWS_BYTES = 80274
const EXPECTED_TOTALS = Object.freeze({
  roots: 245, entries: 7529, files: 6627, directories: 902, symlinks: 0,
  logicalFileBytes: 68977346, maxFileBytes: 8589312,
  metadataBytesPerPassSum: 1561634, legacyCaptureRecordsJsonBytesSum: 2212550,
  maxLegacyCaptureRecordsJsonBytes: 308720, hashCallsPerActor: 13254,
  hashBytesPerActor: 137954692, hashBytesCombined: 275909384,
  originalDirectories: 762, rootManifests: 245,
})
const PREFLIGHT = Object.freeze({
  name: 'launcher-package-tool-namespace-preflight-01.json', bytes: 15043,
  sha256: 'eebfde54ff6f1070c48c9023dfe0a939fbbab8b7667707dd790e07711a0e739e',
})
const BINDER = Object.freeze({
  name: 'launcher-package-tool-namespace-terminal-binding-01.json', bytes: 7511,
  sha256: '2d88be5aadffb9e003a7c6abd6441acfefabad37caed7e747c4414e4e90b2287',
})

function fullIdentity(stat) {
  return Object.fromEntries(IDENTITY_FIELDS.map(key => [key, String(stat[key])]))
}

function readBoundedFile(path, expected, maxBytes = 65536) {
  assert.ok(dirname(path) === WORK || dirname(path) === PARSER_DIR, 'Saved metadata path is outside an authenticated source folder')
  assert.ok(Number.isSafeInteger(expected.bytes) && expected.bytes >= 1 && expected.bytes <= maxBytes)
  assert.match(expected.sha256, /^[a-f0-9]{64}$/)
  assert.equal(realpathSync(path), path)
  const before = lstatSync(path, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink())
  assert.equal(before.uid, BigInt(process.getuid()))
  assert.equal(Number(before.mode) & 0o022, 0)
  assert.equal(before.size, BigInt(expected.bytes))
  const identity = fullIdentity(before)
  if (expected.identity) assert.deepEqual(identity, expected.identity)
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  const errors = []
  let content
  try {
    assert.deepEqual(fullIdentity(fstatSync(fd, { bigint: true })), identity)
    const buffer = Buffer.alloc(expected.bytes + 1)
    let total = 0
    while (total < buffer.length) {
      const count = readSync(fd, buffer, total, buffer.length - total, null)
      if (count === 0) break
      total += count
    }
    assert.equal(total, expected.bytes)
    content = buffer.subarray(0, total)
    assert.equal(SHA(content), expected.sha256)
    assert.deepEqual(fullIdentity(fstatSync(fd, { bigint: true })), identity)
    assert.deepEqual(fullIdentity(lstatSync(path, { bigint: true })), identity)
  } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Saved metadata read and close failed', { cause: errors[0] })
  assert.deepEqual(fullIdentity(lstatSync(path, { bigint: true })), identity)
  assert.equal(realpathSync(path), path)
  return { content, identity }
}

function readJsonPin(pin) {
  assert.ok(pin && typeof pin === 'object' && !Array.isArray(pin))
  assert.equal(pin.path, join(WORK, pin.name))
  const { content, identity } = readBoundedFile(pin.path, pin)
  return { value: JSON.parse(content.toString('utf8')), identity }
}

function nativeJsonRow(value) {
  const encoded = JSON.stringify(value)
  assert.ok(Buffer.byteLength(encoded) <= 65536, 'Saved namespace row exceeds its VM row bound')
  const row = JSON.parse(encoded)
  assert.ok(row && typeof row === 'object' && !Array.isArray(row))
  return row
}

function countRows(rows, originalPlan) {
  const totals = {
    roots: rows.length, entries: 0, files: 0, directories: 0, symlinks: 0,
    logicalFileBytes: 0, maxFileBytes: 0, metadataBytesPerPassSum: 0,
    legacyCaptureRecordsJsonBytesSum: 0, maxLegacyCaptureRecordsJsonBytes: 0,
    hashCallsPerActor: 0, hashBytesPerActor: 0, hashBytesCombined: 0,
    originalDirectories: originalPlan.originalDirectories.length,
    rootManifests: originalPlan.plans.length,
  }
  for (const { namespace } of rows) {
    totals.entries += namespace.entries
    totals.files += namespace.files
    totals.directories += namespace.directories
    totals.symlinks += namespace.symlinks
    totals.logicalFileBytes += namespace.logicalFileBytes
    totals.maxFileBytes = Math.max(totals.maxFileBytes, namespace.maxFileBytes)
    totals.metadataBytesPerPassSum += namespace.metadataBytesPerPass
    totals.legacyCaptureRecordsJsonBytesSum += namespace.legacyCaptureRecordsJsonBytes
    totals.maxLegacyCaptureRecordsJsonBytes = Math.max(totals.maxLegacyCaptureRecordsJsonBytes, namespace.legacyCaptureRecordsJsonBytes)
    totals.hashCallsPerActor += namespace.perPassPortCalls
    totals.hashBytesPerActor += namespace.logicalFileBytes
  }
  totals.hashBytesCombined = 2 * totals.hashBytesPerActor
  return totals
}

export async function makeToolPayloadPlanFixture() {
  const preflightFile = readBoundedFile(join(WORK, PREFLIGHT.name), PREFLIGHT)
  const preflight = JSON.parse(preflightFile.content.toString('utf8'))
  assert.equal(preflight.schema, 'launcher-package-tool-namespace-preflight/v1')
  const binderFile = readBoundedFile(join(WORK, BINDER.name), BINDER)
  const binding = JSON.parse(binderFile.content.toString('utf8'))
  assert.equal(binding.schema, 'launcher-package-tool-namespace-terminal-binding/v1')
  assert.equal(binding.finiteNamespaceObservationAccepted, true)
  assert.equal(binding.metadataOnly, true)
  assert.equal(binding.targetPayloadOpenedOrHashed, false)
  assert.deepEqual(binding.totals, {
    roots: 245, entries: 7529, files: 6627, directories: 902, symlinks: 0,
    logicalFileBytes: 68977346, maxFileBytes: 8589312,
    metadataBytesPerPassSum: 1561634, legacyCaptureRecordsJsonBytesSum: 2212550,
    maxLegacyCaptureRecordsJsonBytes: 308720, portCalls: 103168,
    originalDirectories: 762, rootManifests: 245,
  })

  const config = preflight.config
  for (const pin of [...preflight.readerPins, ...preflight.parserPins, config.plan]) readBoundedFile(pin.path, pin)
  const inputFile = readJsonPin(config.inputs)
  const index = inputFile.value
  const productionFile = readJsonPin(index.productionSource)
  const shards = index.shards.map(descriptor => readJsonPin(descriptor.pin).value)
  const productionRoots = productionFile.value

  const { loadPinnedJsonParser } = await import(pathToFileURL(preflight.readerPins[0].path).href)
  const { readPinnedJsonArray } = await import(pathToFileURL(preflight.readerPins[2].path).href)
  const { prepareToolNamespacePlan } = await import(pathToFileURL(config.plan.path).href)
  const originalPlan = prepareToolNamespacePlan({ index, shards, productionRoots })
  const Parser = loadPinnedJsonParser()
  const dataset = binding.outputs.find(output => output.name === 'launcher-package-tool-namespace-candidate-01.json')
  assert.ok(dataset)
  assert.equal(dataset.path, join(WORK, dataset.name))
  assert.equal(dataset.bytes, 91997)
  assert.equal(dataset.sha256, 'ad2e8d08df9866521060ce4f03ae6017e1eb613349711ab4ea321178bad47674')

  const namespaceRows = []
  const rowsSeal = await readPinnedJsonArray({
    source: dataset, Parser, arrayKey: 'rows', expectedCount: 245,
    onRow(value) {
      const row = nativeJsonRow(value)
      assert.deepEqual(Object.keys(row).sort(), ['namespace', 'sourceNodeIndex'])
      assert.equal(row.sourceNodeIndex, originalPlan.plans[namespaceRows.length].sourceNodeIndex)
      assert.deepEqual(Object.keys(row.namespace).sort(), [...ROW_FIELDS].sort())
      assert.match(row.namespace.metadataSha256, /^[a-f0-9]{64}$/)
      for (const key of ROW_FIELDS.filter(key => key !== 'metadataSha256')) {
        assert.ok(Number.isSafeInteger(row.namespace[key]) && row.namespace[key] >= 0)
      }
      namespaceRows.push(row)
    },
  })
  const controls = []
  const controlSeal = await readPinnedJsonArray({
    source: dataset, Parser, arrayKey: 'controls', expectedCount: 1,
    onRow(value) { controls.push(nativeJsonRow(value)) },
  })
  assert.equal(rowsSeal.complete, true)
  assert.equal(rowsSeal.rows, 245)
  assert.equal(controlSeal.complete, true)
  assert.equal(controlSeal.rows, 1)
  assert.equal(controls.length, 1)

  const digest = createHash('sha256')
  digest.update('[')
  let namespaceRowsJsonBytes = 2
  namespaceRows.forEach((row, index) => {
    const encoded = JSON.stringify(row)
    if (index) { digest.update(','); namespaceRowsJsonBytes++ }
    digest.update(encoded)
    namespaceRowsJsonBytes += Buffer.byteLength(encoded)
  })
  digest.update(']')
  const namespaceRowsSha256 = digest.digest('hex')
  assert.equal(namespaceRowsSha256, EXPECTED_ROWS_SHA)
  assert.equal(namespaceRowsJsonBytes, EXPECTED_ROWS_BYTES)
  const totals = countRows(namespaceRows, originalPlan)
  assert.deepEqual(totals, EXPECTED_TOTALS)

  const input = Object.freeze({ index, shards, productionRoots, namespaceRows })
  return Object.freeze({
    input, originalPlan, namespaceRows, namespaceRowsSha256, namespaceRowsJsonBytes,
    totals, controls, rowsSeal, controlSeal,
    candidateOnly: true, savedDataOnly: true,
    actualTargetFilesystemQueried: false, actualPayloadHashQueryGo: false,
    packageExecutionAdmitted: false, actualPackageOwnerGo: false, wholeGoalComplete: false,
  })
}
