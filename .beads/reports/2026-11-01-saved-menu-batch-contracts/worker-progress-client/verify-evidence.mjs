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
const inventorySha = 'c3ab2ed19a4f93a0f56da11fa3c724131ccadd769b3fe2cde47ddea6881515cc'
const expectedRootNames = Object.freeze([
  'saved-menu-worker-progress-client-cycle-01-red.noindex',
  'saved-menu-worker-progress-client-cycle-01-green.noindex',
  'saved-menu-worker-progress-client-cycle-02-red.noindex',
  'saved-menu-worker-progress-client-cycle-02-red-02.noindex',
  'saved-menu-worker-progress-client-cycle-02-green.noindex',
  'saved-menu-worker-progress-client-cycle-03-red.noindex',
  'saved-menu-worker-progress-client-cycle-03-green.noindex',
  'saved-menu-worker-progress-writer-01.noindex',
  'saved-menu-worker-progress-regression-01.noindex',
])
const expectedTotals = Object.freeze({
  roots: 9, rootFiles: 114, extras: 1, files: 115, sourceBytes: 813634,
  tests: 138, pass: 106, fail: 32, cancelled: 0, skipped: 0, todo: 0,
  actualFixturePaths: 4, pureRootFixturePaths: 0, cleanupBytes: 2522, unhandledRejectionWarnings: 1,
})
const expectedFinal = Object.freeze({ tests: 37, pass: 37, fail: 0, cancelled: 0, skipped: 0, todo: 0 })
const expectedFinalRoot = 'saved-menu-worker-progress-regression-01.noindex'
const expectedFinalChunkId = '2e607f'
const expectedFinalModuleSha = '0fcfe9e4254b71ae6924cf5921f48dbac286ff4e97696dd4bf1aaeaab3e28fd5'
const expectedFinalTestShas = Object.freeze({
  'saved-menu-worker-progress.test.mjs': '18da6e4e2a31ff1bbf859e0d9d0305d0566d580bbb000fee6310ce9159aef4a6',
  'saved-menu-worker-progress-client.test.mjs': 'd0abd78e80606011de535c229a181b643643de553b7db81afc091d37a9a36d71',
  'saved-menu-worker-progress-writer.test.mjs': '8c830818373e2daebd2390a399e8a40ba04097c411a3cbf63e54d5e134a4fff0',
})
const expectedExternalHelperSha = '0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0'
const requiredEntries = Object.freeze([
  'tools/pack-evidence.mjs',
  'tools/pack-config.json',
  'tools/verify-original-inventory.mjs',
  'tools/saved-menu-snapshot-custody-prepare.mjs',
  'tools/original-fixture-helper.mjs',
  'tools/verify-evidence.mjs',
  'documents/report.md',
  'origin/verification.json',
  'reviews/client-review.md',
  'reviews/writer-review.md',
  'reviews/server-review.md',
  'reviews/packing-review.md',
])
const expectedOtherPaths = Object.freeze([...requiredEntries, 'drafts/verify-evidence-01.mjs'])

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

function integer(value, label, minimum = 0, maximum = Number.MAX_SAFE_INTEGER) {
  assert.ok(Number.isSafeInteger(value) && value >= minimum && value <= maximum, `${label} must be a bounded integer`)
  return value
}

function summary(output) {
  assert.equal(typeof output, 'string', 'Recorded test output must be text')
  return Object.fromEntries(['tests', 'pass', 'fail', 'cancelled', 'skipped', 'todo'].map(key => {
    const match = new RegExp(`^ℹ ${key} (\\d+)$`, 'mu').exec(output)
    assert.ok(match, `Missing historical test total: ${key}`)
    return [key, Number(match[1])]
  }))
}

function testTitles(output) {
  const passed = new Set(), failed = new Set()
  for (const [, mark, title] of output.matchAll(/^(✔|✖) (.+) \([^)]*\)$/gmu)) {
    ;(mark === '✔' ? passed : failed).add(title)
  }
  return { passed: sorted(passed), failed: sorted(failed) }
}

function terminalReturn(value, label) {
  assert.ok(value && typeof value === 'object' && !Array.isArray(value), `${label} must retain a tool return object`)
  assert.equal(typeof value.chunk_id, 'string', `${label} must retain a chunk ID`)
  assert.ok(value.chunk_id.length > 0 && value.chunk_id.length <= 128)
  assert.ok(Number.isSafeInteger(value.exit_code), `${label} must retain a terminal integer exit code`)
  assert.equal(Object.hasOwn(value, 'session_id'), false, `${label} must be terminal without a running session`)
  assert.equal(typeof value.output, 'string', `${label} output must be text`)
  assert.ok(Buffer.byteLength(value.output, 'utf8') <= 65536, `${label} output exceeds its retained bound`)
}

function decimalIdentity(value, label) {
  exactKeys(value, fields, label)
  for (const key of fields) {
    assert.equal(typeof value[key], 'string', `${label}.${key} must be retained as text`)
    assert.match(value[key], /^(?:0|[1-9][0-9]*)$/u, `${label}.${key} must be a decimal identity value`)
  }
  return value
}

function archivedModeMatchesIdentity(source, file, label) {
  const identityValue = decimalIdentity(source.identity, `${label} identity`)
  assert.equal(BigInt(identityValue.size), BigInt(file.bytes), `${label} retained size changed`)
  const mode = BigInt(identityValue.mode)
  assert.equal(mode & 0o170000n, 0o100000n, `${label} recorded source must be a regular file`)
  assert.equal(Number(mode & 0o777n), file.mode, `${label} archived source mode changed`)
}

function directoryIdentity(value, label) {
  exactKeys(value, ['path', 'dev', 'ino', 'uid', 'mode'], label)
  assert.equal(typeof value.path, 'string') // Historical path text only; never opened or resolved.
  for (const key of ['dev', 'ino', 'uid', 'mode']) integer(value[key], `${label}.${key}`)
  assert.equal(value.mode & 0o170000, 0o040000, `${label} must record a directory`)
  assert.equal(value.mode & 0o022, 0, `${label} recorded directory must not be group/world writable`)
  return value
}

function assertUniqueNames(names, label) {
  const unique = new Set()
  for (const value of names) {
    logicalName(value)
    assert.equal(unique.has(value), false, `${label} names must be unique`)
    unique.add(value)
  }
  return unique
}

function sorted(values) {
  return [...values].sort()
}

function assertSet(actual, expected, label) {
  assert.deepEqual(sorted(actual), sorted(expected), `${label} namespace changed`)
}

function main() {
  assert.ok(process.argv.length <= 3, 'Pass at most one report folder')
  const folder = process.argv[2] ?? resolve(fileURLToPath(new URL('.', import.meta.url)))
  assert.ok(folder.startsWith('/'), 'Report folder must be absolute')
  const pin = directoryPin(folder)

  // These are the only filesystem entries this portable checker opens.
  const receiptBytes = readSibling(folder, pin, 'proof-index.json', maxIndexBytes).bytes
  const receipt = json(receiptBytes, 'proof-index.json')
  exactKeys(receipt, ['schemaVersion', 'configPin', 'scriptPin', 'fileCount', 'rawBytes', 'rawSha256', 'gzipBytes', 'gzipSha256', 'entries', 'checksPassed', 'scope'], 'Receipt')
  assert.equal(receipt.schemaVersion, 1)
  // checksPassed is recorded packer metadata, not an authenticated execution result.
  assert.equal(typeof receipt.checksPassed, 'boolean')
  assert.equal(typeof receipt.scope, 'string')
  assert.ok(receipt.scope.length > 0)
  integer(receipt.fileCount, 'Receipt fileCount', 1, maxFiles)
  integer(receipt.rawBytes, 'Receipt rawBytes', 1, maxRawBytes)
  integer(receipt.gzipBytes, 'Receipt gzipBytes', 1, maxGzipBytes)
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
  assert.equal(container.scope, receipt.scope)
  assert.ok(Array.isArray(container.files) && container.files.length === receipt.fileCount)
  assert.ok(raw.equals(Buffer.from(`${JSON.stringify(container)}\n`, 'utf8')), 'Evidence JSON is not canonical JSON with one final newline')

  const archived = new Map()
  let decodedBytes = 0
  for (const file of container.files) {
    exactKeys(file, ['name', 'originPath', 'bytes', 'sha256', 'mode', 'base64'], 'Archived file')
    logicalName(file.name)
    assert.equal(typeof file.originPath, 'string') // Inert metadata; never opened or resolved.
    integer(file.bytes, `${file.name} bytes`, 0, maxFileBytes)
    digest(file.sha256, `${file.name} SHA-256`)
    integer(file.mode, `${file.name} mode`, 0, 0o777)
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
    integer(entry.bytes, `${entry.name} receipt bytes`, 0, maxFileBytes)
    digest(entry.sha256, `${entry.name} receipt SHA-256`)
    integer(entry.mode, `${entry.name} receipt mode`, 0, 0o777)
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
  for (const name of requiredEntries) assert.ok(archived.has(name), `Missing required packed evidence entry ${name}`)

  const inventoryFile = archived.get('inventories/index.json')
  assert.ok(inventoryFile)
  assert.equal(inventoryFile.sha256, inventorySha)
  const inventory = json(inventoryFile.bytesValue, 'inventories/index.json')
  exactKeys(inventory, ['schemaVersion', 'purpose', 'sourceHead', 'files', 'sourceBytes', 'roots', 'extras', 'totals', 'flags'], 'Inventory index')
  assert.equal(inventory.schemaVersion, 1)
  assert.equal(typeof inventory.purpose, 'string')
  assert.equal(typeof inventory.sourceHead, 'string')
  assert.equal(inventory.files, 115)
  assert.equal(inventory.sourceBytes, expectedTotals.sourceBytes)
  exactKeys(inventory.flags, ['requiresExternalExecutionOriginAuthentication', 'fullGoalComplete'], 'Inventory flags')
  assert.equal(inventory.flags.requiresExternalExecutionOriginAuthentication, true)
  assert.equal(inventory.flags.fullGoalComplete, false)
  assert.deepEqual(inventory.totals, expectedTotals)
  assert.ok(Array.isArray(inventory.roots) && inventory.roots.length === expectedRootNames.length)
  assert.deepEqual(inventory.roots.map(row => row.name), expectedRootNames, 'Inventory root order changed')
  assert.ok(Array.isArray(inventory.extras) && inventory.extras.length === 1)

  const expectedInventoryPaths = ['inventories/index.json']
  const expectedArtifactPaths = new Set()
  const rootDocuments = []
  let rootLeafCount = 0, sourceBytes = 0
  const accumulated = { tests: 0, pass: 0, fail: 0, cancelled: 0, skipped: 0, todo: 0 }
  let actualFixturePaths = 0, pureRootFixturePaths = 0, cleanupBytes = 0, unhandledRejectionWarnings = 0

  for (let index = 0; index < inventory.roots.length; index++) {
    const row = inventory.roots[index]
    exactKeys(row, ['name', 'path', 'bytes', 'sha256', 'fileCount', 'sourceBytes', 'recordedTestSummary'], 'Inventory root')
    const rootName = expectedRootNames[index]
    assert.equal(row.name, rootName)
    logicalName(row.name)
    assert.equal(row.path, `roots/${row.name}.json`)
    integer(row.bytes, `${row.name} inventory bytes`, 1, maxFileBytes)
    digest(row.sha256, `${row.name} inventory SHA-256`)
    integer(row.fileCount, `${row.name} fileCount`, 1, maxFiles)
    integer(row.sourceBytes, `${row.name} sourceBytes`)
    const inventoryPath = `inventories/${row.path}`
    expectedInventoryPaths.push(inventoryPath)
    const rootEntry = archived.get(inventoryPath)
    assert.ok(rootEntry, `Missing root inventory ${inventoryPath}`)
    assert.equal(rootEntry.bytes, row.bytes)
    assert.equal(rootEntry.sha256, row.sha256)
    const root = json(rootEntry.bytesValue, inventoryPath)
    exactKeys(root, ['schemaVersion', 'purpose', 'sourceHead', 'rootName', 'rootPath', 'proofRootIdentity', 'entryNames', 'files', 'sourceBytes', 'frozen', 'recordedTestSummary', 'diagnosticFlags', 'diagnosticEvents', 'recordedFixtureEvents', 'fixturePaths', 'cleanup'], `Root inventory ${row.name}`)
    assert.equal(root.schemaVersion, 1)
    assert.equal(typeof root.purpose, 'string')
    assert.equal(root.sourceHead, inventory.sourceHead)
    assert.equal(root.rootName, rootName)
    assert.equal(root.rootPath, rootName)
    const proofRootIdentity = directoryIdentity(root.proofRootIdentity, `${row.name} proofRootIdentity`)
    assert.ok(Array.isArray(root.entryNames))
    assert.ok(Array.isArray(root.files) && root.files.length === row.fileCount)
    assert.equal(root.files.length, root.entryNames.length)
    assert.deepEqual(sorted(root.files.map(item => item.path.split('/').at(-1))), sorted(root.entryNames), `${row.name} inventory leaf names changed`)
    assert.equal(root.sourceBytes, row.sourceBytes)

    const entryNames = assertUniqueNames(root.entryNames, `${row.name} entry`)
    const sourceFiles = new Map()
    let rowSourceBytes = 0
    for (const item of root.files) {
      exactKeys(item, ['path', 'bytes', 'sha256', 'identity'], `${row.name} file metadata`)
      logicalName(item.path)
      assert.ok(item.path.startsWith(`${rootName}/`), `${row.name} file path escaped its logical root`)
      const baseName = item.path.slice(rootName.length + 1)
      assert.equal(baseName.includes('/'), false, 'Root proof leaves must be direct children')
      assert.equal(entryNames.has(baseName), true)
      const packedName = `artifacts/${item.path}`
      assert.equal(expectedArtifactPaths.has(packedName), false, 'Root artifact paths must be unique')
      expectedArtifactPaths.add(packedName)
      const source = archived.get(packedName)
      assert.ok(source, `Missing packed proof leaf ${item.path}`)
      assert.equal(source.bytes, item.bytes)
      assert.equal(source.sha256, item.sha256)
      archivedModeMatchesIdentity(item, source, `${row.name}/${baseName}`)
      sourceFiles.set(baseName, { item, source })
      sourceBytes += source.bytes
      rowSourceBytes += source.bytes
      rootLeafCount++
    }
    assert.equal(sourceFiles.size, entryNames.size)
    assert.ok(rootLeafCount <= 114)
    assert.equal(rowSourceBytes, row.sourceBytes)

    exactKeys(root.frozen, ['path', 'bytes', 'sha256', 'object'], `${row.name} frozen metadata`)
    logicalName(root.frozen.path)
    assert.equal(root.frozen.path, `${rootName}/frozen.json`)
    const frozenEntry = archived.get(`artifacts/${root.frozen.path}`)
    assert.ok(frozenEntry, `Missing packed frozen.json for ${rootName}`)
    assert.equal(frozenEntry.bytes, root.frozen.bytes)
    assert.equal(frozenEntry.sha256, root.frozen.sha256)
    assert.deepEqual(json(frozenEntry.bytesValue, `${rootName}/frozen.json`), root.frozen.object,
      `${rootName} frozen object differs from its packed frozen.json`)
    const frozen = root.frozen.object
    assert.ok(frozen && typeof frozen === 'object' && !Array.isArray(frozen))
    assert.equal(frozen.schemaVersion, 1)
    assert.equal(Object.hasOwn(frozen, 'fullGoalComplete'), true)
    assert.equal(frozen.fullGoalComplete, false)
    assert.equal(Object.hasOwn(frozen, 'flags'), false)
    assert.equal(Object.hasOwn(frozen, 'scopeFlags'), false)
    assert.equal(frozen.executionStateAtFreeze, 'Not yet invoked')
    assert.deepEqual(directoryIdentity(frozen.proofRoot, `${rootName} frozen proofRoot`), proofRootIdentity)
    assert.ok(Array.isArray(frozen.sources))
    const frozenSourceNames = assertUniqueNames(frozen.sources.map(item => item.name), `${rootName} frozen source`)
    for (const source of frozen.sources) {
      exactKeys(source, ['name', 'originalPath', 'bytes', 'sha256', 'originalIdentity', 'copyIdentity'], `${rootName} frozen source`)
      logicalName(source.name)
      assert.equal(source.name.includes('/'), false)
      assert.equal(typeof source.originalPath, 'string') // Historical path text only; never opened or resolved.
      integer(source.bytes, `${rootName}/${source.name} frozen bytes`, 0, maxFileBytes)
      digest(source.sha256, `${rootName}/${source.name} frozen SHA-256`)
      const copied = sourceFiles.get(source.name)
      assert.ok(copied, `Frozen source is missing from the packed proof root: ${rootName}/${source.name}`)
      assert.equal(copied.source.bytes, source.bytes)
      assert.equal(copied.source.sha256, source.sha256)
      decimalIdentity(source.originalIdentity, `${rootName}/${source.name} originalIdentity`)
      decimalIdentity(source.copyIdentity, `${rootName}/${source.name} copyIdentity`)
      assert.deepEqual(source.copyIdentity, copied.item.identity, `${rootName}/${source.name} retained copy identity changed`)
    }
    assert.equal(frozenSourceNames.size, frozen.sources.length)
    if (index >= 7) {
      assert.ok(Array.isArray(frozen.externalInputs) && frozen.externalInputs.length === 1)
      const external = frozen.externalInputs[0]
      exactKeys(external, ['path', 'bytes', 'sha256', 'identity'], `${rootName} external input`)
      assert.equal(typeof external.path, 'string') // Historical path text only; never opened or resolved.
      integer(external.bytes, `${rootName} external input bytes`)
      digest(external.sha256, `${rootName} external input SHA-256`)
      decimalIdentity(external.identity, `${rootName} external input identity`)
      assert.equal(BigInt(external.identity.size), BigInt(external.bytes))
      const helper = archived.get('tools/original-fixture-helper.mjs')
      assert.ok(helper)
      assert.equal(helper.bytes, external.bytes)
      assert.equal(helper.sha256, expectedExternalHelperSha)
      assert.equal(external.sha256, helper.sha256)
    }

    const recorded = root.recordedTestSummary
    exactKeys(recorded, ['receiptPath', 'chunkId', 'exitCode', 'summary', 'testTitles'], `${rootName} recorded test summary`)
    assert.equal(recorded.receiptPath, `${rootName}/exec-result.json`)
    assert.equal(typeof recorded.chunkId, 'string')
    assert.match(recorded.chunkId, /^[a-f0-9]{6}$/u)
    assert.ok(Number.isSafeInteger(recorded.exitCode))
    exactKeys(recorded.summary, ['tests', 'pass', 'fail', 'cancelled', 'skipped', 'todo'], `${rootName} recorded summary`)
    for (const key of ['tests', 'pass', 'fail', 'cancelled', 'skipped', 'todo']) integer(recorded.summary[key], `${rootName} ${key}`)
    assert.equal(recorded.summary.tests,
      recorded.summary.pass + recorded.summary.fail + recorded.summary.cancelled + recorded.summary.skipped + recorded.summary.todo)
    exactKeys(recorded.testTitles, ['passed', 'failed'], `${rootName} test titles`)
    assert.ok(Array.isArray(recorded.testTitles.passed) && Array.isArray(recorded.testTitles.failed))
    assert.equal(recorded.testTitles.passed.length, recorded.summary.pass)
    assert.equal(recorded.testTitles.failed.length, recorded.summary.fail)
    assert.deepEqual(row.recordedTestSummary, recorded.summary)

    const executionFile = archived.get(`artifacts/${recorded.receiptPath}`)
    assert.ok(executionFile, `Missing recorded execution receipt for ${rootName}`)
    const execution = json(executionFile.bytesValue, `${rootName}/exec-result.json`)
    assert.equal(execution.chunk_id, recorded.chunkId)
    assert.equal(execution.exit_code, recorded.exitCode)
    const actualSummary = summary(execution.output)
    assert.deepEqual(actualSummary, recorded.summary, `${rootName} execution receipt summary changed`)
    assert.deepEqual(testTitles(execution.output), {
      passed: sorted(recorded.testTitles.passed), failed: sorted(recorded.testTitles.failed),
    }, `${rootName} named test results differ from the recorded output`)
    for (const key of Object.keys(accumulated)) accumulated[key] += recorded.summary[key]

    const diagnosticFlags = root.diagnosticFlags
    assert.ok(diagnosticFlags && typeof diagnosticFlags === 'object' && !Array.isArray(diagnosticFlags))
    assert.equal(typeof diagnosticFlags.unhandledRejectionWarning, 'boolean')
    assert.equal(diagnosticFlags.unhandledRejectionWarning, execution.output.includes('unhandledRejection'),
      `${rootName} warning flag differs from the recorded output`)
    assert.equal(diagnosticFlags.unhandledRejectionWarning, index === 2, 'Only the historical test draft has an unhandled rejection warning')
    if (diagnosticFlags.unhandledRejectionWarning) unhandledRejectionWarnings++

    assert.ok(root.fixturePaths && typeof root.fixturePaths === 'object' && !Array.isArray(root.fixturePaths))
    for (const [key, aggregate] of [['actual', 'actualFixturePaths'], ['pureRoot', 'pureRootFixturePaths']]) {
      assert.ok(Array.isArray(root.fixturePaths[key]))
      for (const path of root.fixturePaths[key]) assert.equal(typeof path, 'string') // Inert recorded path; never opened or resolved.
      if (key === 'actual') actualFixturePaths += root.fixturePaths[key].length
      else pureRootFixturePaths += root.fixturePaths[key].length
    }
    assert.ok(root.cleanup && typeof root.cleanup === 'object' && !Array.isArray(root.cleanup))
    integer(root.cleanup.cleanupBytes, `${rootName} cleanupBytes`)
    assert.ok(Array.isArray(root.cleanup.fixtureCleanupEvents))
    let rootCleanupBytes = 0
    for (const event of root.cleanup.fixtureCleanupEvents) {
      assert.ok(event && typeof event === 'object' && !Array.isArray(event))
      assert.equal(typeof event.event, 'string')
      assert.equal(typeof event.label, 'string')
      assert.equal(typeof event.root, 'string') // Historical path text only; never opened or resolved.
      assert.equal(event.removed, true)
      rootCleanupBytes += integer(event.bytes, `${rootName} cleanup event bytes`)
    }
    assert.equal(rootCleanupBytes, root.cleanup.cleanupBytes)
    cleanupBytes += rootCleanupBytes
    rootDocuments.push({ row, root, frozen, recorded, execution })
  }

  assert.equal(rootLeafCount, 114)

  let extraSourceBytes = 0
  for (const item of inventory.extras) {
    exactKeys(item, ['name', 'path', 'bytes', 'sha256', 'identity'], 'Inventory extra')
    logicalName(item.name)
    logicalName(item.path)
    assert.equal(item.name, item.path)
    const packedName = `artifacts/${item.path}`
    assert.equal(expectedArtifactPaths.has(packedName), false, 'Extra artifact path collides with a root leaf')
    expectedArtifactPaths.add(packedName)
    const extra = archived.get(packedName)
    assert.ok(extra, `Missing packed extra ${item.path}`)
    assert.equal(extra.bytes, item.bytes)
    assert.equal(extra.sha256, item.sha256)
    archivedModeMatchesIdentity(item, extra, `extra ${item.path}`)
    extraSourceBytes += extra.bytes
  }
  assert.equal(extraSourceBytes, 2077)
  assert.equal(sourceBytes + extraSourceBytes, inventory.sourceBytes)
  assert.equal(inventory.roots.reduce((sum, row) => sum + row.fileCount, 0), inventory.totals.rootFiles)
  assert.equal(inventory.totals.files, inventory.totals.rootFiles + inventory.totals.extras)
  assert.equal(inventory.totals.files, inventory.files)
  assert.deepEqual(accumulated, {
    tests: inventory.totals.tests,
    pass: inventory.totals.pass,
    fail: inventory.totals.fail,
    cancelled: inventory.totals.cancelled,
    skipped: inventory.totals.skipped,
    todo: inventory.totals.todo,
  })
  assert.equal(actualFixturePaths, inventory.totals.actualFixturePaths)
  assert.equal(pureRootFixturePaths, inventory.totals.pureRootFixturePaths)
  assert.equal(cleanupBytes, inventory.totals.cleanupBytes)
  assert.equal(unhandledRejectionWarnings, inventory.totals.unhandledRejectionWarnings)

  const inventoryNamespace = [...archived.keys()].filter(name => name === 'inventories/index.json' || name.startsWith('inventories/'))
  assertSet(inventoryNamespace, expectedInventoryPaths, 'Inventory')
  const artifactNamespace = [...archived.keys()].filter(name => name.startsWith('artifacts/'))
  assertSet(artifactNamespace, expectedArtifactPaths, 'Artifact')
  assert.equal(artifactNamespace.length, 115)

  const expectedApiPaths = []
  let joined = 0
  for (let index = 0; index < expectedRootNames.length; index++) {
    const rootName = expectedRootNames[index]
    const docName = `origin/original-api/root-${String(index + 1).padStart(2, '0')}.json`
    expectedApiPaths.push(docName)
    const docFile = archived.get(docName)
    assert.ok(docFile, `Missing original API document ${docName}`)
    const doc = json(docFile.bytesValue, docName)
    exactKeys(doc, ['rootName', 'originalApiReturns'], docName)
    assert.equal(doc.rootName, rootName)
    assert.ok(Array.isArray(doc.originalApiReturns))
    assert.equal(doc.originalApiReturns.length, index < 7 ? 3 : 4, `${docName} original API return count changed`)
    const receiptNames = assertUniqueNames(doc.originalApiReturns.map(pair => {
      assert.ok(Array.isArray(pair) && pair.length === 2)
      return pair[0]
    }), `${docName} return`)
    assertSet(receiptNames, [
      'freeze-exec-result.json', 'external-preflight-exec-result.json', 'exec-result.json',
      ...(index >= 7 ? ['source-postflight-exec-result.json'] : []),
    ], `${docName} original API return`)
    for (const [receiptName, value] of doc.originalApiReturns) {
      assert.equal(receiptName.includes('/'), false)
      terminalReturn(value, `${rootName}/${receiptName}`)
      const returned = archived.get(`artifacts/${rootName}/${receiptName}`)
      assert.ok(returned, `Missing original API receipt ${rootName}/${receiptName}`)
      assert.ok(returned.bytesValue.equals(Buffer.from(`${JSON.stringify(value, null, 2)}\n`, 'utf8')),
        `Saved original API return differs: ${rootName}/${receiptName}`)
      joined++
    }
    assert.equal(receiptNames.size, doc.originalApiReturns.length)
  }
  assert.equal(joined, 29)
  const apiNamespace = [...archived.keys()].filter(name => name.startsWith('origin/original-api/'))
  assertSet(apiNamespace, expectedApiPaths, 'Original API')
  assertSet([...archived.keys()], [
    ...expectedArtifactPaths, ...expectedInventoryPaths, ...expectedApiPaths, ...expectedOtherPaths,
  ], 'Complete archive')
  assert.equal(archived.size, 147)

  const final = rootDocuments.at(-1)
  assert.ok(final)
  assert.equal(final.row.name, expectedFinalRoot)
  assert.equal(final.recorded.chunkId, expectedFinalChunkId)
  assert.equal(final.recorded.exitCode, 0)
  assert.deepEqual(final.recorded.summary, expectedFinal)
  assert.equal(final.execution.chunk_id, expectedFinalChunkId)
  assert.equal(final.execution.exit_code, 0)
  assert.deepEqual(summary(final.execution.output), expectedFinal)
  assert.equal(/unhandledRejection|asynchronous activity|truncated/iu.test(final.execution.output), false,
    'Final test output must not contain async warnings or truncation')
  const finalModule = archived.get(`artifacts/${expectedFinalRoot}/saved-menu-worker-progress.mjs`)
  assert.ok(finalModule)
  assert.equal(finalModule.sha256, expectedFinalModuleSha)
  for (const [name, sha] of Object.entries(expectedFinalTestShas)) {
    const testFile = archived.get(`artifacts/${expectedFinalRoot}/${name}`)
    assert.ok(testFile, `Missing final regression test source ${name}`)
    assert.equal(testFile.sha256, sha)
  }
  assert.equal(final.frozen.fullGoalComplete, false)
  assert.equal(final.frozen.executionStateAtFreeze, 'Not yet invoked')

  return {
    verifiedPackedFiles: archived.size,
    inventoriedFiles: inventory.files,
    originalApiReturnsJoined: joined,
    finalTests: expectedFinal.tests,
    finalPass: expectedFinal.pass,
    finalFail: expectedFinal.fail,
    finalCancelled: expectedFinal.cancelled,
    finalSkipped: expectedFinal.skipped,
    finalTodo: expectedFinal.todo,
    recordedActualWriterCoverage: true,
    actualEvidenceExecuted: false,
    requiresExternalExecutionOriginAuthentication: true,
    requiresSeparateCustodyValidation: true,
    fullGoalComplete: false,
  }
}

try { console.log(JSON.stringify(main())) } catch (error) {
  console.error(error?.stack ?? String(error))
  process.exitCode = 1
}
