import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import {
  closeSync, constants, fstatSync, fsyncSync, lstatSync, mkdirSync,
  openSync, readSync, readdirSync, realpathSync, writeFileSync,
} from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const repository = '/Users/taowang/projects/tockteam'
const destination = join(repository, '.beads/reports/2026-11-01-saved-menu-batch-contracts/comparison-core')
const inventoryRelative = 'saved-menu-comparison-core-inventory-01.json'
const inventorySHA256 = '24b12ff4bb5b4a501fc67a3a8240c46e5d528f62ed1676a9b18036fb6a290e40'
const inventoryBytesExpected = 119563
const reportRelative = 'saved-menu-comparison-core-report.md'
const REPORT_SHA256 = '44439ff4b374e55264d06860aa8d6a2a51b5529e0c03c79927c56ed4273fa958'
const reviewRelative = 'saved-menu-comparison-dispatch-review-addendum.md'
const REVIEW_SHA256 = '9639d0b038bf43dfdc5c6c99235f9db69b28443ebef739bf706724f8d63cb098'
const selfRelative = 'archive-saved-menu-comparison-core.mjs'
const selfSHA256 = process.env.TOCKTEAM_ARCHIVE_CORE_SHA256

assert.match(inventorySHA256, /^[0-9a-f]{64}$/u)
assert.match(REPORT_SHA256, /^[0-9a-f]{64}$/u)
assert.match(REVIEW_SHA256, /^[0-9a-f]{64}$/u)
assert.match(selfSHA256 ?? '', /^[0-9a-f]{64}$/u, 'Root must supply the external archiver SHA-256 pin before execution')

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const safeRelative = value => typeof value === 'string' && value.length > 0 && !value.startsWith('/') && !value.includes('\\') && value.split('/').every(part => part && part !== '.' && part !== '..')
const identityOf = stat => ({
  dev: String(stat.dev), ino: String(stat.ino), uid: String(stat.uid), mode: String(stat.mode),
  size: String(stat.size), mtimeNs: String(stat.mtimeNs), ctimeNs: String(stat.ctimeNs),
})
const sameIdentity = (actual, expected, path) => assert.deepEqual(actual, expected, `${path} identity`)
const stableDirectoryIdentity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(stat[key])]))

function withDescriptor(descriptor, operation) {
  const errors = []
  let value
  try { value = operation() } catch (error) { errors.push(error) }
  try { closeSync(descriptor) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Archive read/write and descriptor close failed', { cause: errors[0] })
  return value
}

function readPinnedFile(path, { expectedIdentity, expectedSHA256, expectedBytes, maxBytes, ownerUid }) {
  const beforePath = lstatSync(path, { bigint: true })
  assert.ok(beforePath.isFile() && !beforePath.isSymbolicLink(), `not a regular source file: ${path}`)
  assert.equal(realpathSync(path), path, `noncanonical source: ${path}`)
  const before = identityOf(beforePath)
  assert.equal(before.uid, ownerUid, `source UID mismatch: ${path}`)
  assert.equal(Number(before.mode) & 0o022, 0, `source is group or world writable: ${path}`)
  if (expectedIdentity) sameIdentity(before, expectedIdentity, path)
  const declaredSize = Number(before.size)
  assert.ok(Number.isSafeInteger(declaredSize) && declaredSize >= 0 && declaredSize <= maxBytes, `source exceeds byte limit: ${path}`)
  if (expectedBytes !== undefined) assert.equal(declaredSize, expectedBytes, `source byte count mismatch: ${path}`)
  const descriptor = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  const bytes = withDescriptor(descriptor, () => {
    sameIdentity(identityOf(fstatSync(descriptor, { bigint: true })), before, `${path} descriptor before read`)
    const chunks = [], buffer = Buffer.alloc(Math.min(65536, maxBytes + 1))
    let total = 0
    while (true) {
      const length = Math.min(buffer.length, maxBytes + 1 - total)
      const count = readSync(descriptor, buffer, 0, length, null)
      if (count === 0) break
      total += count
      assert.ok(total <= maxBytes, `source grew beyond byte limit: ${path}`)
      chunks.push(Buffer.from(buffer.subarray(0, count)))
    }
    sameIdentity(identityOf(fstatSync(descriptor, { bigint: true })), before, `${path} descriptor after read`)
    sameIdentity(identityOf(lstatSync(path, { bigint: true })), before, `${path} path after read`)
    return Buffer.concat(chunks, total)
  })
  assert.equal(bytes.length, declaredSize)
  if (expectedSHA256) assert.equal(sha256(bytes), expectedSHA256, `source SHA-256 mismatch: ${path}`)
  return { bytes, identity: before }
}

const actualUid = String(process.getuid())
const selfPath = fileURLToPath(import.meta.url)
assert.equal(selfPath, join(work, selfRelative))
const selfSource = readPinnedFile(selfPath, { expectedSHA256: selfSHA256, maxBytes: 65536, ownerUid: actualUid })
const inventoryPath = join(work, inventoryRelative)
const inventorySource = readPinnedFile(inventoryPath, { expectedSHA256: inventorySHA256, expectedBytes: inventoryBytesExpected, maxBytes: 262144, ownerUid: actualUid })
const inventoryBytes = inventorySource.bytes
const inventory = JSON.parse(inventoryBytes.toString('utf8'))
assert.deepEqual(Object.keys(inventory).sort(), ['executionReceipts', 'files', 'roots', 'schemaVersion', 'scope', 'totals'])
assert.equal(inventory.schemaVersion, 1)
assert.equal(inventory.scope, 'Saved Comparison Core Evidence Inventory Only')
assert.equal(inventory.roots.length, 11)
assert.equal(inventory.files.length, 63)
assert.deepEqual(inventory.totals, { rootCount: 11, rootFileCount: 58, extraFileCount: 5, fileCount: 63, bytes: 265817 })
assert.equal(inventory.files.reduce((sum, row) => sum + row.bytes, 0), 265817)

const expectedRootNames = [
  'saved-menu-comparison-assessment-cycle-01-red.noindex',
  'saved-menu-comparison-assessment-cycle-01-green.noindex',
  'saved-menu-comparison-assessment-cycle-02-red.noindex',
  'saved-menu-comparison-assessment-cycle-02-green.noindex',
  'saved-menu-comparison-assessment-cycle-03-red.noindex',
  'saved-menu-comparison-assessment-cycle-03-green.noindex',
  'saved-menu-comparison-dispatch-cycle-01-red.noindex',
  'saved-menu-comparison-dispatch-cycle-01-green.noindex',
  'saved-menu-comparison-dispatch-cycle-01-green-02.noindex',
  'saved-menu-comparison-dispatch-cycle-01-green-03.noindex',
  'saved-menu-comparison-dispatch-boundaries-01.noindex',
]
const expectedExtras = [
  'saved-menu-comparison-boundaries-draft-01.test.mjs',
  'saved-menu-comparison-dispatch-draft-01.test.mjs',
  'saved-menu-comparison-dispatch-draft-02.test.mjs',
  'saved-menu-comparison-assessment-review.md',
  'saved-menu-comparison-dispatch-review.md',
]
assert.deepEqual(inventory.roots.map(root => root.relative).sort(), [...expectedRootNames].sort())
assert.equal(new Set(inventory.roots.map(root => root.path)).size, expectedRootNames.length)

const filesByRelative = new Map()
const rowsByRoot = new Map(expectedRootNames.map(name => [name, []]))
const extras = []
for (const row of inventory.files) {
  assert.deepEqual(Object.keys(row).sort(), ['bytes', 'identity', 'path', 'relative', 'sha256'])
  assert.ok(safeRelative(row.relative), `unsafe inventory relative path: ${row.relative}`)
  assert.match(row.sha256, /^[0-9a-f]{64}$/u)
  assert.ok(Number.isSafeInteger(row.bytes) && row.bytes >= 0 && row.bytes <= 65536)
  assert.equal(row.path, join(work, ...row.relative.split('/')))
  assert.equal(filesByRelative.has(row.relative), false, `duplicate inventory leaf: ${row.relative}`)
  assert.deepEqual(Object.keys(row.identity).sort(), ['ctimeNs', 'dev', 'ino', 'mode', 'mtimeNs', 'size', 'uid'])
  assert.equal(row.identity.uid, actualUid)
  assert.equal(row.identity.size, String(row.bytes))
  filesByRelative.set(row.relative, row)
  const rootName = row.relative.split('/')[0]
  if (rowsByRoot.has(rootName)) rowsByRoot.get(rootName).push(row)
  else {
    assert.ok(!row.relative.includes('/') && expectedExtras.includes(row.relative), `unexpected standalone input: ${row.relative}`)
    extras.push(row.relative)
  }
}
assert.deepEqual(extras.sort(), [...expectedExtras].sort())

const rootRecords = new Map()
for (const root of inventory.roots) {
  assert.deepEqual(Object.keys(root).sort(), ['entryCount', 'entryNames', 'entries', 'identity', 'path', 'relative'].sort())
  const expectedPath = join(work, root.relative)
  assert.equal(root.path, expectedPath)
  assert.equal(basename(root.path), root.relative)
  assert.deepEqual(Object.keys(root.identity).sort(), ['ctimeNs', 'dev', 'ino', 'mode', 'mtimeNs', 'size', 'uid'])
  assert.equal(root.identity.uid, actualUid)
  assert.equal(root.entryCount, root.entryNames.length)
  assert.deepEqual(root.entryNames, root.entryNames.toSorted())
  assert.deepEqual(root.entries.map(entry => entry.name).sort(), root.entryNames)
  assert.deepEqual(root.entries.map(entry => Object.keys(entry).sort()), Array(root.entryCount).fill(['identity', 'name']))
  for (const entry of root.entries) {
    const row = filesByRelative.get(`${root.relative}/${entry.name}`)
    assert.ok(row, `root entry has no inventory row: ${root.relative}/${entry.name}`)
    assert.deepEqual(entry.identity, row.identity)
  }
  assert.deepEqual(root.entryNames, rowsByRoot.get(root.relative).map(row => basename(row.path)).sort())
  rootRecords.set(root.relative, root)
}
assert.equal(rowsByRoot.size, 11)
assert.equal([...rowsByRoot.values()].reduce((sum, rows) => sum + rows.length, 0), 58)

const inputRows = []
const sourceSnapshots = new Map()
const outputNames = new Set()
let sourceBytesTotal = 0
const addSource = (sourceRelative, archivePath, { sha256: expectedSHA256, bytes: expectedBytes, identity: expectedIdentity, maxBytes = 65536 } = {}) => {
  assert.ok(safeRelative(sourceRelative) && safeRelative(archivePath), `unsafe source or archive path: ${sourceRelative}`)
  assert.equal(outputNames.has(archivePath), false, `duplicate archive target: ${archivePath}`)
  outputNames.add(archivePath)
  const absolute = join(work, ...sourceRelative.split('/'))
  const read = readPinnedFile(absolute, { expectedIdentity, expectedSHA256, expectedBytes, maxBytes, ownerUid: actualUid })
  sourceBytesTotal += read.bytes.length
  assert.ok(sourceBytesTotal < 2 * 1024 * 1024, 'archive artifact bytes must remain below 2 MiB')
  const record = { sourceRelative, archivePath, bytes: read.bytes, identity: read.identity }
  inputRows.push(record)
  sourceSnapshots.set(sourceRelative, record)
  return record.bytes
}

const rootsAtCapture = new Map()
const captureAndCheckRoot = root => {
  const st = lstatSync(root.path, { bigint: true })
  assert.ok(st.isDirectory() && !st.isSymbolicLink(), `root must be a real flat directory: ${root.path}`)
  assert.equal(realpathSync(root.path), root.path, `root must be canonical: ${root.path}`)
  sameIdentity(identityOf(st), root.identity, root.path)
  const names = readdirSync(root.path).sort()
  assert.deepEqual(names, root.entryNames, `root entry set mismatch: ${root.path}`)
  const actualEntries = []
  for (const name of names) {
    const path = join(root.path, name)
    const leaf = lstatSync(path, { bigint: true })
    assert.ok(leaf.isFile() && !leaf.isSymbolicLink(), `only regular flat leaves are accepted: ${path}`)
    const identity = identityOf(leaf)
    const saved = root.entries.find(entry => entry.name === name)
    assert.ok(saved, `unrecorded root leaf: ${path}`)
    sameIdentity(identity, saved.identity, path)
    actualEntries.push({ name, identity })
  }
  assert.deepEqual(actualEntries.map(entry => entry.name), root.entryNames)
  rootsAtCapture.set(root.path, { identity: identityOf(st), names, entries: actualEntries })
}

for (const root of inventory.roots) captureAndCheckRoot(root)
for (const row of inventory.files) addSource(row.relative, `artifacts/${row.relative}`, row)
const inventoryCopy = addSource(inventoryRelative, 'inventory.json', { sha256: inventorySHA256, bytes: inventoryBytesExpected, identity: inventorySource.identity, maxBytes: 262144 })
assert.ok(inventoryCopy.equals(inventoryBytes))
addSource(reportRelative, 'report.md', { sha256: REPORT_SHA256, maxBytes: 65536 })
addSource(reviewRelative, 'reviews/final-dispatch-review.md', { sha256: REVIEW_SHA256, maxBytes: 65536 })
addSource(selfRelative, 'tools/archive-core.mjs', { sha256: selfSHA256, identity: selfSource.identity, bytes: selfSource.bytes.length, maxBytes: 65536 })
assert.equal(inputRows.length, 67)
assert.ok(sourceBytesTotal < 2 * 1024 * 1024)

const expectedTestReceipts = [
  ['saved-menu-comparison-assessment-cycle-01-red.noindex', '5c069c', 1, 1, 0, 'human'],
  ['saved-menu-comparison-assessment-cycle-01-green.noindex', 'da468a', 0, 1, 1, 'human'],
  ['saved-menu-comparison-assessment-cycle-02-red.noindex', 'b53b2b', 1, 2, 1, 'human'],
  ['saved-menu-comparison-assessment-cycle-02-green.noindex', '407ccf', 0, 2, 2, 'human'],
  ['saved-menu-comparison-assessment-cycle-03-red.noindex', '4a530d', 1, 15, 7, 'tap'],
  ['saved-menu-comparison-assessment-cycle-03-green.noindex', '578718', 0, 15, 15, 'tap'],
  ['saved-menu-comparison-dispatch-cycle-01-red.noindex', '4772df', 1, 1, 0, 'tap'],
  ['saved-menu-comparison-dispatch-cycle-01-green.noindex', '9bfdfd', 1, 1, 0, 'tap'],
  ['saved-menu-comparison-dispatch-cycle-01-green-02.noindex', '749887', 0, 1, 1, 'tap'],
  ['saved-menu-comparison-dispatch-cycle-01-green-03.noindex', '56f7a3', 0, 1, 1, 'tap'],
  ['saved-menu-comparison-dispatch-boundaries-01.noindex', 'd3255a', 0, 5, 5, 'tap'],
]
const parseReporter = (output, style) => {
  const prefix = style === 'human' ? 'ℹ' : '#'
  const labels = ['tests', 'suites', 'pass', 'fail', 'cancelled', 'skipped', 'todo']
  const counts = {}
  const exactLines = []
  for (const label of labels) {
    const matches = [...output.matchAll(new RegExp(`^${prefix} ${label} ([0-9]+)$`, 'gm'))]
    assert.equal(matches.length, 1, `receipt reporter has one ${label} line`)
    counts[label] = Number(matches[0][1])
    exactLines.push(`${prefix} ${label} ${matches[0][1]}`)
  }
  return { kind: style === 'human' ? 'node-human' : 'tap', counts, exactLines }
}
const diagnosticsFrom = output => output.split(/\r?\n/u).filter(line => line.startsWith('# {')).map(line => {
  const exact = line.slice(2)
  return { exact, value: JSON.parse(exact) }
})
const executionReceiptRows = []
for (const [root, chunk, exitCode, tests, passed, style] of expectedTestReceipts) {
  const relativePath = `${root}/exec-result.json`
  const raw = sourceSnapshots.get(relativePath)?.bytes
  assert.ok(raw, `missing saved test receipt: ${relativePath}`)
  const receipt = JSON.parse(raw.toString('utf8'))
  assert.deepEqual([receipt.chunk_id, receipt.exit_code], [chunk, exitCode])
  assert.equal(Object.hasOwn(receipt, 'session_id'), false)
  const output = receipt.output
  const reporter = parseReporter(output, style)
  assert.deepEqual(reporter.counts, { tests, suites: 0, pass: passed, fail: tests - passed, cancelled: 0, skipped: 0, todo: 0 })
  const inventoryReceipt = inventory.executionReceipts.find(row => row.path === relativePath)
  assert.ok(inventoryReceipt)
  assert.deepEqual([inventoryReceipt.chunk_id, inventoryReceipt.exit_code], [chunk, exitCode])
  assert.equal(inventoryReceipt.session_id_field_present, false)
  assert.equal(inventoryReceipt.output, output, `inventory preserves raw receipt output: ${relativePath}`)
  assert.deepEqual(inventoryReceipt.reporter.kind, reporter.kind)
  assert.deepEqual(inventoryReceipt.reporter.counts, reporter.counts)
  const diagnostics = diagnosticsFrom(output)
  assert.deepEqual(inventoryReceipt.diagnostics.map(row => row.line), diagnostics.map(row => `# ${row.exact}`))
  if (chunk === '4772df') assert.ok(output.includes('Expected values to be strictly deep-equal'), 'order RED remains the recorded failure')
  if (chunk === '9bfdfd') {
    assert.equal(receipt.original_token_count, 4136)
    assert.equal(Buffer.byteLength(output), 8107)
    assert.ok(output.includes('small-fixture-cleanup'))
    assert.ok(output.includes('All comparators publish identical button snapshots'))
  }
  executionReceiptRows.push({ root, chunkId: chunk, exitCode, reporter, diagnostics, ...(chunk === '9bfdfd' ? { recordedClassification: 'harness failure; not a new RED', savedToolOutputTruncated: true, rawOutputPreservedInArtifact: `artifacts/${relativePath}` } : {}) })
}

const expectedExternalReceipts = [
  ['saved-menu-comparison-dispatch-cycle-01-red.noindex', '38659e', 9],
  ['saved-menu-comparison-dispatch-cycle-01-green.noindex', '254387', 9],
  ['saved-menu-comparison-dispatch-cycle-01-green-02.noindex', '86e68c', 10],
  ['saved-menu-comparison-dispatch-cycle-01-green-03.noindex', 'f70a37', 10],
]
const externalReceiptRows = []
for (const [root, chunk, expectedLines] of expectedExternalReceipts) {
  const relativePath = `${root}/external-preflight-exec-result.json`
  const receipt = JSON.parse(sourceSnapshots.get(relativePath).bytes.toString('utf8'))
  assert.deepEqual([receipt.chunk_id, receipt.exit_code], [chunk, 0])
  assert.equal(Object.hasOwn(receipt, 'session_id'), false)
  const hashes = receipt.output.split(/\r?\n/u).filter(line => /^[0-9a-f]{64}  /u.test(line))
  assert.equal(hashes.length, expectedLines)
  const saved = inventory.executionReceipts.find(row => row.path === relativePath)
  assert.ok(saved)
  assert.deepEqual([saved.chunk_id, saved.exit_code, saved.session_id_field_present], [chunk, 0, false])
  assert.equal(saved.output, receipt.output)
  assert.deepEqual(saved.reporter, { kind: 'saved-hash-lines', lineCount: expectedLines })
  externalReceiptRows.push({ root, chunkId: chunk, exitCode: 0, shaLineCount: hashes.length })
}
assert.equal(inventory.executionReceipts.length, 15)

const receiptFacts = {
  tests: executionReceiptRows,
  externalHashPreflights: externalReceiptRows,
  dispatchOrderRed: { chunkId: '4772df', classification: 'recorded comparator-order RED' },
  dispatchHarnessFailure: { chunkId: '9bfdfd', classification: 'harness failure; not a new RED', savedToolOutputTruncated: true, cleanupDiagnosticsRetained: true },
  finalDispatchGreen: { chunkId: '56f7a3', cases: 9, restoredButtons: 81, simulatedControllersClosed: 81, fixtureRemoved: true },
  characterization: { chunkId: 'd3255a', tests: 5, passed: 5 },
}

const parentPath = dirname(destination)
assert.equal(realpathSync(parentPath), parentPath, 'archive parent must be canonical')
let destinationBefore
try { destinationBefore = lstatSync(destination, { bigint: true }) } catch (error) { if (error.code !== 'ENOENT') throw error }
assert.equal(destinationBefore, undefined, 'archive destination must be absent')

const recheckSource = source => {
  const path = join(work, ...source.sourceRelative.split('/'))
  const reread = readPinnedFile(path, {
    expectedIdentity: source.identity,
    expectedSHA256: sha256(source.bytes),
    expectedBytes: source.bytes.length,
    maxBytes: source.sourceRelative === inventoryRelative ? 262144 : 65536,
    ownerUid: actualUid,
  })
  assert.ok(reread.bytes.equals(source.bytes), `source bytes changed: ${source.sourceRelative}`)
}
const recheckRootSets = () => {
  for (const root of inventory.roots) {
    const captured = rootsAtCapture.get(root.path)
    assert.ok(captured, `missing root capture: ${root.path}`)
    const st = lstatSync(root.path, { bigint: true })
    assert.ok(st.isDirectory() && !st.isSymbolicLink())
    sameIdentity(identityOf(st), captured.identity, root.path)
    assert.equal(realpathSync(root.path), root.path)
    const names = readdirSync(root.path).sort()
    assert.deepEqual(names, captured.names, `flat root entry set changed: ${root.path}`)
    for (const entry of captured.entries) {
      const path = join(root.path, entry.name)
      const leaf = lstatSync(path, { bigint: true })
      assert.ok(leaf.isFile() && !leaf.isSymbolicLink())
      sameIdentity(identityOf(leaf), entry.identity, path)
    }
  }
}
const recheckAllSources = () => {
  recheckRootSets()
  for (const source of inputRows) recheckSource(source)
}
recheckAllSources()

const parentStat = lstatSync(parentPath, { bigint: true })
assert.ok(parentStat.isDirectory() && !parentStat.isSymbolicLink())
assert.equal(String(parentStat.uid), actualUid)
assert.equal(Number(parentStat.mode) & 0o022, 0)
const parentIdentity = stableDirectoryIdentity(parentStat)
mkdirSync(destination, { mode: 0o700 })
const archiveOwner = lstatSync(destination, { bigint: true })
const createdDirectories = new Map([[destination, stableDirectoryIdentity(archiveOwner)]])
const guard = () => {
  const parent = lstatSync(parentPath, { bigint: true })
  assert.ok(parent.isDirectory() && !parent.isSymbolicLink())
  sameIdentity(stableDirectoryIdentity(parent), parentIdentity, parentPath)
  assert.equal(realpathSync(parentPath), parentPath)
  const root = lstatSync(destination, { bigint: true })
  assert.ok(root.isDirectory() && !root.isSymbolicLink() && (Number(root.mode) & 0o777) === 0o700)
  assert.equal(String(root.uid), actualUid)
  assert.equal(String(root.dev), String(archiveOwner.dev))
  assert.equal(String(root.ino), String(archiveOwner.ino))
  assert.equal(realpathSync(destination), destination)
}
const ensureDirectory = path => {
  if (path !== destination) ensureDirectory(dirname(path))
  guard()
  const expected = createdDirectories.get(path)
  if (expected) {
    const current = lstatSync(path, { bigint: true })
    assert.ok(current.isDirectory() && !current.isSymbolicLink())
    sameIdentity(stableDirectoryIdentity(current), expected, path)
    assert.equal(realpathSync(path), path)
    return
  }
  mkdirSync(path, { mode: 0o700 })
  const stat = lstatSync(path, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && (Number(stat.mode) & 0o777) === 0o700)
  assert.equal(String(stat.uid), actualUid)
  assert.equal(realpathSync(path), path)
  createdDirectories.set(path, stableDirectoryIdentity(stat))
}
const writeExclusive = (relativePath, bytes) => {
  assert.ok(safeRelative(relativePath))
  guard()
  const path = join(destination, ...relativePath.split('/'))
  ensureDirectory(dirname(path))
  const descriptor = openSync(path, 'wx', 0o600)
  withDescriptor(descriptor, () => { writeFileSync(descriptor, bytes); fsyncSync(descriptor) })
  const stat = lstatSync(path, { bigint: true })
  assert.ok(stat.isFile() && !stat.isSymbolicLink())
  assert.equal(String(stat.uid), actualUid)
  assert.equal(Number(stat.mode) & 0o777, 0o600)
  assert.equal(realpathSync(path), path)
  const written = readPinnedFile(path, { expectedIdentity: identityOf(stat), expectedSHA256: sha256(bytes), expectedBytes: bytes.length, maxBytes: bytes.length, ownerUid: actualUid })
  assert.ok(written.bytes.equals(bytes))
  guard()
}

const artifacts = []
for (const source of inputRows) {
  writeExclusive(source.archivePath, source.bytes)
  artifacts.push({ path: source.archivePath, source: source.sourceRelative, bytes: source.bytes.length, sha256: sha256(source.bytes) })
}
assert.equal(artifacts.length, 67)
recheckAllSources()
for (const artifact of artifacts) {
  const path = join(destination, ...artifact.path.split('/'))
  const stat = lstatSync(path, { bigint: true })
  assert.ok(stat.isFile() && !stat.isSymbolicLink())
  const copy = readPinnedFile(path, { expectedIdentity: identityOf(stat), expectedSHA256: artifact.sha256, expectedBytes: artifact.bytes, maxBytes: artifact.bytes, ownerUid: actualUid })
  assert.equal(copy.bytes.length, artifact.bytes)
}

const checks = {
  schemaVersion: 1,
  scope: 'Saved comparison core evidence only; no performance or full-goal conclusion',
  inventory: { source: inventoryRelative, sha256: inventorySHA256, bytes: inventoryBytesExpected, roots: 11, rows: 63, sourceBytes: 265817 },
  receipts: receiptFacts,
  sourceReferences: {
    sourceHead: '860ef1a7f1e23a32bfff3588f5db045ce1455e85',
    productSourceCommit: 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f',
    compatibilityLedgerSha256: '09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257',
    requiresExternalRepositoryPinAuthentication: true,
    ledgerUnchanged: true,
  },
  artifacts,
  counts: { inventoryRows: 63, supplements: 4, artifacts: 67, filesIncludingChecksAndSums: 69, totalArtifactBytes: sourceBytesTotal },
  flags: {
    actualChildLaunched: false,
    actualOsProcessQuery: false,
    actualOsSignal: false,
    actualHostResourcesRead: false,
    nativeAddonLoaded: false,
    largeFixtureCreated: false,
    performanceMeasured: false,
    materialGainClaim: false,
    launchApproved: false,
    fullGoalComplete: false,
  },
}
const checksBytes = Buffer.from(JSON.stringify(checks, null, 2) + '\n')
writeExclusive('checks.json', checksBytes)
const sumsBytes = Buffer.from([...artifacts, { path: 'checks.json', sha256: sha256(checksBytes) }]
  .sort((left, right) => left.path.localeCompare(right.path, 'en'))
  .map(row => `${row.sha256}  ${row.path}\n`).join(''))
writeExclusive('SHA256SUMS', sumsBytes)

const expectedLeafPaths = [...artifacts.map(row => row.path), 'checks.json', 'SHA256SUMS'].sort()
const actualLeafPaths = []
const walkArchive = (directory, prefix = '') => {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    const stat = lstatSync(path, { bigint: true })
    assert.ok(!stat.isSymbolicLink(), `archive symlink refused: ${path}`)
    assert.equal(String(stat.uid), actualUid)
    const relativePath = prefix ? `${prefix}/${entry.name}` : entry.name
    if (stat.isDirectory()) {
      assert.equal(Number(stat.mode) & 0o777, 0o700)
      sameIdentity(stableDirectoryIdentity(stat), createdDirectories.get(path), path)
      assert.equal(realpathSync(path), path)
      walkArchive(path, relativePath)
    } else if (stat.isFile()) {
      assert.equal(Number(stat.mode) & 0o777, 0o600)
      actualLeafPaths.push(relativePath)
    } else assert.fail(`unexpected archive entry type: ${path}`)
  }
}
walkArchive(destination)
assert.deepEqual(actualLeafPaths.sort(), expectedLeafPaths, 'archive has an unexpected or missing file')
guard()
recheckAllSources()
for (const artifact of artifacts) {
  const path = join(destination, ...artifact.path.split('/'))
  const stat = lstatSync(path, { bigint: true })
  const copied = readPinnedFile(path, { expectedIdentity: identityOf(stat), expectedSHA256: artifact.sha256, expectedBytes: artifact.bytes, maxBytes: artifact.bytes, ownerUid: actualUid })
  assert.equal(copied.bytes.length, artifact.bytes)
}
assert.ok(readPinnedFile(join(destination, 'checks.json'), { expectedSHA256: sha256(checksBytes), expectedBytes: checksBytes.length, maxBytes: checksBytes.length, ownerUid: actualUid }).bytes.equals(checksBytes))
assert.ok(readPinnedFile(join(destination, 'SHA256SUMS'), { expectedSHA256: sha256(sumsBytes), expectedBytes: sumsBytes.length, maxBytes: sumsBytes.length, ownerUid: actualUid }).bytes.equals(sumsBytes))
console.log(JSON.stringify({ destination, artifacts: artifacts.length, files: actualLeafPaths.length, artifactBytes: sourceBytesTotal, checksSha256: sha256(checksBytes), sumsSha256: sha256(sumsBytes), fullGoalComplete: false }))
