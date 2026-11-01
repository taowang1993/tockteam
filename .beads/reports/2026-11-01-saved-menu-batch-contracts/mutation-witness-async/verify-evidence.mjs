import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, realpathSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gunzipSync } from 'node:zlib'

const maxIndexBytes = 65536, maxGzipBytes = 4 * 1024 * 1024, maxRawBytes = 64 * 1024 * 1024
const maxFiles = 256, maxFileBytes = 5 * 1024 * 1024, maxTotalBytes = 32 * 1024 * 1024
const fields = Object.freeze(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'])
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const inventorySha = '071bf5b7e0b3b8b221ebee16d327636a7a917242ca6c92e0f0e752af40154cb9'
const latestRootName = 'saved-menu-comparison-mutation-witness-async-regression-03.noindex'
const witnessSha = '8608f130427cb9a0e647f02a8f3c1acccbd9e87194c17c03e15f950846010bf1'
const scope = 'Saved evidence only; no product code, native addon, or application execution'

function directoryPin(path) {
  assert.equal(resolve(path), path, 'Report folder must be normalized')
  assert.equal(requireRealpath(path), path, 'Report folder must be canonical')
  const stat = lstatSync(path, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
  assert.equal(stat.uid, BigInt(process.getuid()))
  assert.equal(stat.mode & 0o022n, 0n)
  return { dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
}

function requireRealpath(path) {
  return realpathSync(path)
}

function assertDirectoryPin(path, expected) {
  assert.deepEqual(directoryPin(path), expected, 'Report folder creator identity changed during read')
}

function identity(stat) {
  return Object.fromEntries(fields.map(key => [key, stat[key]]))
}

function readRegular(path, maximum) {
  const before = lstatSync(path, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink(), 'Report entry must be an ordinary file')
  assert.equal(before.uid, BigInt(process.getuid()))
  assert.equal(before.mode & 0o022n, 0n)
  assert.equal(requireRealpath(path), path, 'Report entry must be canonical')
  assert.ok(before.size >= 0n && before.size <= BigInt(maximum), 'Report entry exceeds its read bound')
  const pin = identity(before), limit = Math.min(Number(before.size), maximum) + 1
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  const parts = []
  let total = 0, primary, primaryFailed = false
  try {
    assert.deepEqual(identity(fstatSync(fd, { bigint: true })), pin, 'Report entry changed while opening')
    const buffer = Buffer.alloc(Math.min(65536, limit))
    while (total < limit) {
      const count = readSync(fd, buffer, 0, Math.min(buffer.length, limit - total), null)
      if (count === 0) break
      total += count
      assert.ok(total <= Number(before.size) && total <= maximum, 'Report entry grew beyond its pinned size')
      parts.push(Buffer.from(buffer.subarray(0, count)))
    }
    assert.equal(total, Number(before.size), 'Report entry byte count changed')
    assert.deepEqual(identity(fstatSync(fd, { bigint: true })), pin, 'Report entry changed while reading')
    assert.deepEqual(identity(lstatSync(path, { bigint: true })), pin, 'Report entry changed after reading')
    assert.equal(requireRealpath(path), path)
  } catch (error) { primaryFailed = true; primary = error }
  try { closeSync(fd) } catch (error) {
    if (primaryFailed) throw new AggregateError([primary, error], 'Report read and close failed', { cause: primary })
    throw error
  }
  if (primaryFailed) throw primary
  return { bytes: Buffer.concat(parts, total), identity: pin }
}

function readSibling(folder, pin, name, maximum) {
  let result, primary, primaryFailed = false
  try {
    assertDirectoryPin(folder, pin)
    result = readRegular(join(folder, name), maximum)
  } catch (error) { primaryFailed = true; primary = error }
  try { assertDirectoryPin(folder, pin) } catch (error) {
    if (primaryFailed) throw new AggregateError([primary, error], 'Report read and folder verification failed', { cause: primary })
    throw error
  }
  if (primaryFailed) throw primary
  return result
}

function json(bytes, label) {
  try { return JSON.parse(bytes.toString('utf8')) } catch (error) { throw new Error(`Invalid JSON in ${label}`, { cause: error }) }
}

function logicalName(name) {
  assert.equal(typeof name, 'string')
  assert.ok(name.length > 0 && name.length <= 4096 && !name.startsWith('/') && !name.includes('\\') && !name.includes('\0'))
  assert.ok(name.split('/').every(part => part.length > 0 && part !== '.' && part !== '..'))
  return name
}

function exactKeys(value, keys, label) {
  assert.ok(value && typeof value === 'object' && !Array.isArray(value), `${label} must be an object`)
  assert.deepEqual(Object.keys(value).sort(), [...keys].sort(), `${label} fields changed`)
}

function digest(value, label) {
  assert.equal(typeof value, 'string')
  assert.match(value, /^[a-f0-9]{64}$/u, `${label} must be a SHA-256 digest`)
}

function summary(output) {
  return Object.fromEntries(['tests', 'pass', 'fail', 'cancelled', 'skipped', 'todo'].map(key => {
    const match = new RegExp(`^ℹ ${key} (\\d+)$`, 'mu').exec(output)
    assert.ok(match, `Missing historical test total: ${key}`)
    return [key, Number(match[1])]
  }))
}

function main() {
  assert.ok(process.argv.length <= 3, 'Pass at most one report folder')
  const folder = process.argv[2] ?? resolve(fileURLToPath(new URL('.', import.meta.url)))
  assert.ok(folder.startsWith('/'), 'Report folder must be absolute')
  const pin = directoryPin(folder)
  const receiptBytes = readSibling(folder, pin, 'proof-index.json', maxIndexBytes).bytes
  const receipt = json(receiptBytes, 'proof-index.json')
  exactKeys(receipt, ['schemaVersion', 'configPin', 'scriptPin', 'fileCount', 'rawBytes', 'rawSha256', 'gzipBytes', 'gzipSha256', 'entries', 'checksPassed', 'scope'], 'Receipt')
  assert.equal(receipt.schemaVersion, 1)
  assert.equal(receipt.checksPassed, true)
  assert.equal(receipt.scope, scope)
  assert.ok(Number.isSafeInteger(receipt.fileCount) && receipt.fileCount >= 1 && receipt.fileCount <= maxFiles)
  assert.ok(Number.isSafeInteger(receipt.rawBytes) && receipt.rawBytes >= 1 && receipt.rawBytes <= maxRawBytes)
  assert.ok(Number.isSafeInteger(receipt.gzipBytes) && receipt.gzipBytes >= 1 && receipt.gzipBytes <= maxGzipBytes)
  for (const key of ['configPin', 'scriptPin', 'rawSha256', 'gzipSha256']) digest(receipt[key], key)
  assert.ok(Array.isArray(receipt.entries) && receipt.entries.length === receipt.fileCount)
  const compressed = readSibling(folder, pin, 'proof.json.gz', maxGzipBytes).bytes
  assert.equal(compressed.length, receipt.gzipBytes)
  assert.equal(hash(compressed), receipt.gzipSha256)
  const raw = gunzipSync(compressed, { maxOutputLength: maxRawBytes })
  assert.equal(raw.length, receipt.rawBytes)
  assert.equal(hash(raw), receipt.rawSha256)
  const container = json(raw, 'proof.json.gz payload')
  exactKeys(container, ['schemaVersion', 'scope', 'files'], 'Evidence container')
  assert.equal(container.schemaVersion, 1)
  assert.equal(container.scope, scope)
  assert.ok(Array.isArray(container.files) && container.files.length === receipt.fileCount)
  assert.ok(raw.equals(Buffer.from(`${JSON.stringify(container)}\n`, 'utf8')), 'Evidence JSON is not canonical JSON with one final newline')

  const archived = new Map()
  let decodedBytes = 0
  for (const file of container.files) {
    exactKeys(file, ['name', 'originPath', 'bytes', 'sha256', 'mode', 'base64'], 'Archived file')
    logicalName(file.name)
    assert.equal(typeof file.originPath, 'string') // Inert metadata; never opened or resolved.
    assert.ok(Number.isSafeInteger(file.bytes) && file.bytes >= 0 && file.bytes <= maxFileBytes)
    digest(file.sha256, `${file.name} SHA-256`)
    assert.ok(Number.isSafeInteger(file.mode) && file.mode >= 0 && file.mode <= 0o777)
    assert.equal(file.mode & 0o022, 0, 'Archived source mode must not be group/world writable')
    assert.equal(typeof file.base64, 'string')
    assert.equal(file.base64.length, 4 * Math.ceil(file.bytes / 3))
    const bytes = Buffer.from(file.base64, 'base64')
    assert.ok(bytes.length <= maxFileBytes)
    assert.equal(bytes.length, file.bytes)
    assert.equal(bytes.toString('base64'), file.base64)
    assert.equal(hash(bytes), file.sha256)
    decodedBytes += bytes.length
    assert.ok(decodedBytes <= maxTotalBytes)
    assert.equal(archived.has(file.name), false, 'Archived logical names must be unique')
    archived.set(file.name, { ...file, bytesValue: bytes })
  }

  const receiptEntries = new Map()
  for (const entry of receipt.entries) {
    exactKeys(entry, ['name', 'bytes', 'sha256', 'mode'], 'Receipt entry')
    logicalName(entry.name)
    digest(entry.sha256, `${entry.name} receipt SHA-256`)
    assert.equal(receiptEntries.has(entry.name), false, 'Receipt logical names must be unique')
    receiptEntries.set(entry.name, entry)
  }
  assert.equal(receiptEntries.size, archived.size)
  for (const [name, file] of archived) {
    const entry = receiptEntries.get(name)
    assert.ok(entry)
    assert.deepEqual({ bytes: entry.bytes, sha256: entry.sha256, mode: entry.mode }, { bytes: file.bytes, sha256: file.sha256, mode: file.mode })
  }
  const config = archived.get('tools/pack-config.json')
  const packer = archived.get('tools/pack-evidence.mjs')
  assert.ok(config && packer)
  assert.equal(config.sha256, receipt.configPin)
  assert.equal(packer.sha256, receipt.scriptPin)

  const inventoryFile = archived.get('inventories/index.json')
  assert.ok(inventoryFile)
  assert.equal(inventoryFile.sha256, inventorySha)
  const inventory = json(inventoryFile.bytesValue, 'inventories/index.json')
  assert.equal(inventory.schemaVersion, 1)
  assert.equal(inventory.scopeFlags.fullMutationWitnessComplete, false)
  assert.equal(inventory.roots.length, 9)
  assert.equal(inventory.extras.length, 9)
  assert.deepEqual(inventory.totals, {
    rootCount: 9, rootLeafCount: 124, extraFileCount: 9, fileCount: 133, sourceBytes: 1550929,
    executedTests: 56, executedPass: 53, executedFail: 3, skipped: 0, cancelled: 0, todo: 0,
    plannedFixturePaths: 56, plannedFixturesAbsent: 56, cleanupRemovedTrue: 56, cleanupBytes: 39017,
  })
  assert.ok(Array.isArray(inventory.plannedFixtures) && inventory.plannedFixtures.length === 56)
  let plannedCleanupBytes = 0
  for (const fixture of inventory.plannedFixtures) {
    assert.equal(fixture.absentNow, true) // Historical inventory data only; never stat this path.
    assert.ok(fixture.cleanup && fixture.cleanup.removed === true && Number.isSafeInteger(fixture.cleanup.bytes) && fixture.cleanup.bytes >= 0)
    plannedCleanupBytes += fixture.cleanup.bytes
  }
  assert.equal(plannedCleanupBytes, 39017)

  const rootNames = new Set()
  let rootLeafCount = 0, sourceBytes = 0
  for (const row of inventory.roots) {
    logicalName(row.name)
    assert.equal(rootNames.has(row.name), false)
    rootNames.add(row.name)
    assert.equal(row.path, `roots/${row.name}.json`)
    const rootEntry = archived.get(`inventories/${row.path}`)
    assert.ok(rootEntry)
    assert.equal(rootEntry.bytes, row.bytes)
    assert.equal(rootEntry.sha256, row.sha256)
    const root = json(rootEntry.bytesValue, row.path)
    assert.equal(root.schemaVersion, 1)
    assert.equal(root.proofRoot.relative, row.name)
    assert.equal(root.files.length, row.fileCount)
    assert.equal(root.files.length, root.proofRoot.entryCount)
    assert.deepEqual(root.files.map(item => item.path.split('/').at(-1)).sort(), [...root.proofRoot.entryNames].sort())
    const prefix = `artifacts/${row.name}/`
    assert.deepEqual([...archived.keys()].filter(name => name.startsWith(prefix)).map(name => name.slice(prefix.length)).sort(),
      [...root.proofRoot.entryNames].sort(), 'Packed proof root must have exactly its recorded leaves')
    for (const item of root.files) {
      logicalName(item.path)
      assert.ok(item.path.startsWith(`${row.name}/`))
      const source = archived.get(`artifacts/${item.path}`)
      assert.ok(source, `Missing packed proof leaf ${item.path}`)
      assert.equal(source.bytes, item.bytes)
      assert.equal(source.sha256, item.sha256)
      sourceBytes += source.bytes
      rootLeafCount++
    }
    assert.equal(root.frozen.path, `${row.name}/frozen.json`)
    const frozenEntry = archived.get(`artifacts/${root.frozen.path}`)
    assert.ok(frozenEntry)
    assert.equal(frozenEntry.bytes, root.frozen.bytes)
    assert.equal(frozenEntry.sha256, root.frozen.sha256)
    const frozen = json(frozenEntry.bytesValue, root.frozen.path)
    assert.equal(frozen.sources.length, root.frozen.sourceCount)
    for (const item of frozen.sources) {
      logicalName(item.name)
      assert.equal(item.name.includes('/'), false)
      const source = archived.get(`artifacts/${row.name}/${item.name}`)
      assert.ok(source)
      assert.equal(source.bytes, item.bytes)
      assert.equal(source.sha256, item.sha256)
    }
  }
  assert.equal(rootLeafCount, 124)
  for (const item of inventory.extras) {
    logicalName(item.path)
    const extra = archived.get(`artifacts/${item.path}`)
    assert.ok(extra)
    assert.equal(extra.bytes, item.bytes)
    assert.equal(extra.sha256, item.sha256)
    sourceBytes += extra.bytes
  }
  assert.equal(sourceBytes, 1550929)

  let joined = 0
  const originalDocs = []
  for (let i = 1; i <= 9; i++) {
    const docName = `origin/original-api/root-${String(i).padStart(2, '0')}.json`
    const docFile = archived.get(docName)
    assert.ok(docFile, `Missing original API document ${docName}`)
    const doc = json(docFile.bytesValue, docName)
    assert.equal(rootNames.has(doc.rootName), true)
    assert.equal(typeof doc.executed, 'boolean')
    assert.equal(doc.executed, inventory.roots.find(row => row.name === doc.rootName).execution.executed)
    if (!doc.executed) assert.equal(archived.has(`artifacts/${doc.rootName}/exec-result.json`), false)
    assert.ok(Array.isArray(doc.originalApiReturns))
    originalDocs.push(doc)
    for (const pair of doc.originalApiReturns) {
      assert.ok(Array.isArray(pair) && pair.length === 2)
      const [receiptName, record] = pair
      logicalName(receiptName)
      assert.equal(receiptName.includes('/'), false)
      assert.ok(record && typeof record === 'object' && !Array.isArray(record))
      const returned = archived.get(`artifacts/${doc.rootName}/${receiptName}`)
      assert.ok(returned)
      assert.ok(returned.bytesValue.equals(Buffer.from(`${JSON.stringify(record, null, 2)}\n`, 'utf8')),
        `Saved original API return differs: ${doc.rootName}/${receiptName}`)
      joined++
    }
  }
  assert.equal(joined, 34)
  assert.equal(new Set(originalDocs.map(doc => doc.rootName)).size, 9)
  for (const name of rootNames) assert.ok(originalDocs.some(doc => doc.rootName === name))

  const latest = inventory.roots.find(row => row.name === latestRootName)
  assert.ok(latest)
  assert.equal(latest.execution.chunkId, 'b0cd37')
  assert.equal(latest.execution.exitCode, 0)
  assert.deepEqual(latest.execution.summary, { tests: 17, pass: 17, fail: 0, cancelled: 0, skipped: 0, todo: 0 })
  const executionFile = archived.get(`artifacts/${latestRootName}/exec-result.json`)
  assert.ok(executionFile)
  const witnessFile = archived.get(`artifacts/${latestRootName}/saved-menu-fixture-mutation-witness.mjs`)
  assert.ok(witnessFile)
  assert.equal(witnessFile.sha256, witnessSha)
  const latestRootEntry = archived.get(`inventories/roots/${latestRootName}.json`)
  assert.ok(latestRootEntry)
  const latestRoot = json(latestRootEntry.bytesValue, `inventories/roots/${latestRootName}.json`)
  assert.equal(latestRoot.frozen.flags.fullGoalComplete, false)
  const latestFrozen = archived.get(`artifacts/${latestRootName}/frozen.json`)
  assert.ok(latestFrozen)
  assert.equal(json(latestFrozen.bytesValue, 'latest frozen.json').fullGoalComplete, false)
  const execution = json(executionFile.bytesValue, 'latest exec-result.json')
  assert.equal(execution.chunk_id, 'b0cd37')
  assert.equal(execution.exit_code, 0)
  const actualSummary = summary(execution.output)
  assert.deepEqual(actualSummary, { tests: 17, pass: 17, fail: 0, cancelled: 0, skipped: 0, todo: 0 })
  assert.deepEqual(latest.execution.summary, actualSummary)

  return {
    verifiedPackedFiles: archived.size,
    originalApiReturnsJoined: joined,
    finalTests: actualSummary.tests,
    finalPass: actualSummary.pass,
    finalFail: actualSummary.fail,
    requiresExternalExecutionOriginAuthentication: true,
    requiresSeparateCustodyValidation: true,
    fullGoalComplete: false,
  }
}

try { console.log(JSON.stringify(main())) } catch (error) {
  console.error(error?.stack ?? String(error))
  process.exitCode = 1
}
