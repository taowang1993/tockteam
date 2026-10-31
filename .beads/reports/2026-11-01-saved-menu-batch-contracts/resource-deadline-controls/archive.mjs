import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import {
  closeSync, existsSync, fsyncSync, lstatSync, mkdirSync, openSync,
  readFileSync, realpathSync, writeFileSync,
} from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const expectedHead = 'a3b01e30101544aaaab8f4e68df82cada952f0d5'
const target = join(repo, '.beads/reports/2026-11-01-saved-menu-batch-contracts/resource-deadline-controls')
const inventoryPath = join(work, 'saved-menu-boundaries-inventory.json')
const inventorySHA = '57e00eed9763fe63ca13633632eb325b73d80a2958163eb0c3eb0b695c9a25a5'
const finalReviewPath = join(work, 'saved-menu-boundaries-final-review.md')
const finalReviewSHA = '9f32cc3023689e6d68f9bb95a208d6e04eead7ab1b79a13f7b24014382669833'
const reportPath = join(work, 'saved-menu-boundaries-report.md')
const ledgerPath = join(repo, '.beads/reports/2026-11-01-raycast-full-parallel-hash-attempt/compatibility-ledger.json')
const ledgerSHA = '09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const git = args => execFileSync('/usr/bin/git', args, { cwd: repo, encoding: 'utf8' }).trim()

function checkedRead(path) {
  const before = lstatSync(path)
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === process.getuid() && before.size <= 1024 * 1024, `unsafe or oversized input: ${path}`)
  assert.equal(realpathSync(path), path, `noncanonical input: ${path}`)
  const bytes = readFileSync(path)
  const after = lstatSync(path)
  assert.equal(bytes.length, before.size)
  for (const key of ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeMs', 'ctimeMs']) assert.equal(after[key], before[key], `${key} changed while reading ${path}`)
  return bytes
}

assert.equal(git(['rev-parse', 'HEAD']), expectedHead)
assert.equal(git(['status', '--porcelain=v1', '--untracked-files=normal']), '')
const inventoryBytes = checkedRead(inventoryPath)
assert.equal(sha(inventoryBytes), inventorySHA)
const inventory = JSON.parse(inventoryBytes)
assert.deepEqual(Object.keys(inventory).sort(), ['files', 'schemaVersion', 'scope'])
assert.equal(inventory.schemaVersion, 1)
assert.equal(inventory.scope, 'Private Resource and Deadline Controls Only')
assert.equal(inventory.files.length, 81)

const artifactInputs = new Map()
const sourceInputs = new Map()
const addInput = (targetPath, sourcePath, expectedSHA, expectedBytes) => {
  const bytes = checkedRead(sourcePath)
  assert.equal(sha(bytes), expectedSHA ?? sha(bytes))
  if (expectedBytes !== undefined) assert.equal(bytes.length, expectedBytes)
  assert.ok(!artifactInputs.has(targetPath), `duplicate archive path: ${targetPath}`)
  artifactInputs.set(targetPath, bytes)
  sourceInputs.set(sourcePath, bytes)
  return bytes
}

const expectedRoots = [
  ['resources', 'cycle-01-red', 'saved-menu-resources-cycle-01-red.noindex', 2, '5d5e1d', 1, 1],
  ['resources', 'cycle-01-green', 'saved-menu-resources-cycle-01-green.noindex', 2, '67d24d', 0, 1],
  ['resources', 'cycle-02-red', 'saved-menu-resources-cycle-02-red.noindex', 3, '267938', 1, 1],
  ['resources', 'cycle-02-green', 'saved-menu-resources-cycle-02-green.noindex', 3, '23691f', 0, 1],
  ['resources', 'cycle-03-red', 'saved-menu-resources-cycle-03-red.noindex', 2, 'c22d60', 1, null],
  ['resources', 'cycle-03-green', 'saved-menu-resources-cycle-03-green.noindex', 2, 'f5d12d', 0, null],
  ['resources', 'coverage-01', 'saved-menu-resources-coverage-01.noindex', 5, 'fd85f6', 0, 8],
  ['resources', 'coverage-02', 'saved-menu-resources-coverage-02.noindex', 6, '4aef47', 0, 13],
  ['deadlines', 'cycle-01-red', 'saved-menu-deadlines-cycle-01-red.noindex', 2, '73536a', 1, 1],
  ['deadlines', 'cycle-01-green', 'saved-menu-deadlines-cycle-01-green.noindex', 2, '57b66b', 0, 1],
  ['deadlines', 'cycle-02-red', 'saved-menu-deadlines-cycle-02-red.noindex', 2, 'a37522', 1, null],
  ['deadlines', 'cycle-02-green', 'saved-menu-deadlines-cycle-02-green.noindex', 3, 'b7c3b8', 0, null],
  ['deadlines', 'coverage-01', 'saved-menu-deadlines-coverage-01.noindex', 3, 'd3eab3', 0, 9],
  ['combined', 'coverage-01', 'saved-menu-boundaries-coverage-01.noindex', 13, '4d6982', 0, 25],
]

const histories = []
const rootInventoryPaths = new Set()
for (const [family, label, rootName, frozenCount, chunkId, exitCode, testCount] of expectedRoots) {
  const root = join(work, rootName)
  const rootStat = lstatSync(root)
  assert.ok(rootStat.isDirectory() && !rootStat.isSymbolicLink() && rootStat.uid === process.getuid())
  assert.equal(realpathSync(root), root)
  const artifactRoot = family === 'combined' ? 'runs/combined-coverage-01' : `runs/${family}/${label}`
  const inventoryPrefix = `${artifactRoot}/`
  const inventoryRows = inventory.files.filter(row => row.path.startsWith(inventoryPrefix))
  for (const row of inventoryRows) rootInventoryPaths.add(row.path)
  const frozenBytes = addInput(`${artifactRoot}/frozen.json`, join(root, 'frozen.json'),
    inventoryRows.find(row => row.path === `${artifactRoot}/frozen.json`)?.sha256,
    inventoryRows.find(row => row.path === `${artifactRoot}/frozen.json`)?.bytes)
  const frozen = JSON.parse(frozenBytes)
  assert.equal(frozen.schemaVersion, 1)
  assert.equal(frozen.nativeAddonLoaded, false)
  assert.equal(frozen.largeFixtureCreated, false)
  for (const key of ['actualHostResourcesRead', 'actualHostClockOrJobRun']) {
    if (Object.hasOwn(frozen, key)) assert.equal(frozen[key], false)
  }
  assert.equal(frozen.files.length, frozenCount)
  const declaredNames = new Set()
  for (const file of frozen.files) {
    const name = file.name
    assert.ok(typeof name === 'string' && name.length > 0 && !name.includes('/') && !name.includes('\\') && name !== '.' && name !== '..')
    assert.ok(!declaredNames.has(name), `duplicate frozen source name: ${name}`)
    declaredNames.add(name)
    const path = `${artifactRoot}/${name}`
    const row = inventoryRows.find(candidate => candidate.path === path)
    assert.ok(row, `missing inventory row: ${path}`)
    const bytes = addInput(path, join(root, name), file.sha256, file.bytes)
    assert.equal(sha(bytes), row.sha256)
    assert.equal(bytes.length, row.bytes)
  }
  const expectedListed = new Set([...declaredNames, 'frozen.json', 'exec-result.json'])
  if (family === 'combined') expectedListed.add('resource-cli-exec-result.json')
  assert.deepEqual(inventoryRows.map(row => row.path.slice(inventoryPrefix.length)).sort(), [...expectedListed].sort())
  const receiptPath = `${artifactRoot}/exec-result.json`
  const receiptRow = inventoryRows.find(row => row.path === receiptPath)
  assert.ok(receiptRow)
  const receipt = JSON.parse(addInput(receiptPath, join(root, 'exec-result.json'), receiptRow.sha256, receiptRow.bytes))
  assert.equal(receipt.chunk_id, chunkId)
  assert.equal(receipt.exit_code, exitCode)
  assert.equal(receipt.session_id, undefined)
  const output = receipt.output
  assert.equal(typeof output, 'string')
  if (exitCode === 1) {
    assert.match(output, /ERR_ASSERTION/u)
    assert.doesNotMatch(output, /ERR_MODULE_NOT_FOUND|SyntaxError/u)
  } else {
    assert.doesNotMatch(output, /ERR_MODULE_NOT_FOUND|SyntaxError/u)
  }
  if (testCount !== null) {
    const passed = exitCode === 1 ? 0 : testCount
    const failed = testCount - passed
    for (const [key, expected] of [['tests', testCount], ['pass', passed], ['fail', failed], ['skipped', 0], ['cancelled', 0]]) {
      const matches = [...output.matchAll(new RegExp(`^(?:#|ℹ) ${key} ([0-9]+)$`, 'gm'))]
      assert.equal(matches.length, 1, `${rootName} ${key} count`)
      assert.equal(Number(matches[0][1]), expected)
    }
  }
  if (family === 'resources' && label === 'cycle-03-green' || family === 'deadlines' && label === 'cycle-02-green') {
    const control = JSON.parse(output)
    assert.equal(control.checksPassed, true)
    assert.equal(control.unhandledRejections, 0)
    assert.equal(control.rejectionRetained, true)
    assert.equal(control.resourceReads ?? control.clockReads, 1)
    assert.equal(control.actualHostResourcesRead ?? control.actualHostClockOrJobRun, false)
    assert.equal(control.actorCustodyEstablished, false)
    assert.equal(control.fullGoalComplete, false)
  }
  histories.push({ family, label, actualChunkId: chunkId, exitCode, tests: testCount,
    passed: testCount === null ? null : exitCode === 0 ? testCount : 0,
    failed: testCount === null ? null : exitCode === 0 ? 0 : testCount, skipped: 0, cancelled: 0 })
}

const combinedRoot = join(work, 'saved-menu-boundaries-coverage-01.noindex')
const combinedReceiptRow = inventory.files.find(row => row.path === 'runs/combined-coverage-01/resource-cli-exec-result.json')
assert.ok(combinedReceiptRow)
const cliBytes = addInput('runs/combined-coverage-01/resource-cli-exec-result.json', join(combinedRoot, 'resource-cli-exec-result.json'), combinedReceiptRow.sha256, combinedReceiptRow.bytes)
const cliReceipt = JSON.parse(cliBytes)
assert.equal(cliReceipt.chunk_id, 'd5619d')
assert.equal(cliReceipt.exit_code, 0)
assert.equal(cliReceipt.session_id, undefined)
const cli = JSON.parse(cliReceipt.output)
assert.equal(cli.checksPassed, true)
assert.equal(cli.unhandledRejections, 0)
assert.equal(cli.rejectionRetained, true)
assert.equal(cli.resourceReads, 1)
assert.equal(cli.actualHostResourcesRead, false)
assert.equal(cli.actorCustodyEstablished, false)
assert.equal(cli.fullGoalComplete, false)

const d2Root = join(work, 'saved-menu-deadlines-cycle-02-green.noindex')
const d2Frozen = JSON.parse(checkedRead(join(d2Root, 'frozen.json')))
const d2Pins = new Map(d2Frozen.files.map(file => [file.name, file]))
const combinedFrozen = JSON.parse(checkedRead(join(combinedRoot, 'frozen.json')))
const combinedPins = new Map(combinedFrozen.files.map(file => [file.name, file]))
for (const [name, expectedSHA] of [
  ['saved-menu-snapshot-port-promises.mjs', 'c46de9f7f3c8c72fc5bf7999fa32d2b000ec97aa133ffaa37304a8903f8c255d'],
  ['saved-menu-snapshot-resources.mjs', 'c759518647650f56ae9c4b13ce83b891f4b638848a6d9391e481eda0ed244f28'],
  ['saved-menu-snapshot-deadlines.mjs', 'edda9a441f0c43df637431d6eb663fbde79e3496d753e8dbb3fe9d2ca1c12b21'],
  ['saved-menu-snapshot-progress.mjs', '8e3e4a9bfcbd63e15bedec1e25c36da9c398d51824c54ff1a69b89591f3a8d2e'],
]) {
  assert.equal(combinedPins.get(name)?.sha256, expectedSHA)
  const combinedBytes = checkedRead(join(combinedRoot, name))
  assert.equal(sha(combinedBytes), expectedSHA)
  if (name === 'saved-menu-snapshot-port-promises.mjs' || name === 'saved-menu-snapshot-deadlines.mjs') {
    assert.equal(d2Pins.get(name)?.sha256, expectedSHA)
    assert.ok(combinedBytes.equals(checkedRead(join(d2Root, name))))
  }
}
for (const name of ['saved-menu-clock-rejection-check.mjs']) {
  assert.ok(combinedPins.has(name) && d2Pins.has(name))
  const combinedBytes = checkedRead(join(combinedRoot, name))
  assert.ok(combinedBytes.equals(checkedRead(join(d2Root, name))))
  assert.equal(sha(combinedBytes), d2Pins.get(name).sha256)
}

for (const row of inventory.files) {
  const artifactPath = row.path
  let sourcePath
  if (artifactPath.startsWith('runs/resources/')) {
    const [, , label, ...tail] = artifactPath.split('/')
    sourcePath = join(work, `saved-menu-resources-${label}.noindex`, ...tail)
  } else if (artifactPath.startsWith('runs/deadlines/')) {
    const [, , label, ...tail] = artifactPath.split('/')
    sourcePath = join(work, `saved-menu-deadlines-${label}.noindex`, ...tail)
  } else if (artifactPath.startsWith('runs/combined-coverage-01/')) {
    sourcePath = join(combinedRoot, artifactPath.slice('runs/combined-coverage-01/'.length))
  } else if (artifactPath === 'reviews/resources-initial.md') {
    sourcePath = join(work, 'saved-menu-snapshot-resources-review.md')
  } else if (artifactPath === 'reviews/resources-addendum.md') {
    sourcePath = join(work, 'saved-menu-snapshot-resources-review-addendum.md')
  } else assert.fail(`unmapped inventory destination: ${artifactPath}`)
  assert.equal(row.source, sourcePath, `inventory source mapping: ${artifactPath}`)
  const bytes = checkedRead(sourcePath)
  assert.equal(bytes.length, row.bytes)
  assert.equal(sha(bytes), row.sha256)
  if (!artifactInputs.has(artifactPath)) addInput(artifactPath, sourcePath, row.sha256, row.bytes)
}
assert.equal(rootInventoryPaths.size, 79)
assert.equal(artifactInputs.size, 81)
assert.equal([...artifactInputs.values()].reduce((total, bytes) => total + bytes.length, 0), 190564)

const finalReview = addInput('reviews/final.md', finalReviewPath, finalReviewSHA)
const report = addInput('report.md', reportPath)
const inventoryArtifact = addInput('inventory.json', inventoryPath, inventorySHA)
const reviewText = finalReview.toString('utf8')
for (const reference of ['Code simplification', 'Security and hardening', 'Performance optimization']) assert.ok(reviewText.includes(reference), `missing final review reference: ${reference}`)
const self = fileURLToPath(import.meta.url)
assert.equal(self, join(work, 'archive-saved-menu-boundaries.mjs'))
const selfBytes = addInput('archive.mjs', self)
assert.equal(artifactInputs.size, 85)
assert.ok([...artifactInputs.values()].reduce((total, bytes) => total + bytes.length, 0) < 1024 * 1024)
assert.ok(finalReview.length > 0 && report.length > 0 && inventoryArtifact.equals(inventoryBytes) && selfBytes.length > 0)

const ledgerBytes = checkedRead(ledgerPath)
assert.equal(sha(ledgerBytes), ledgerSHA)
const ledger = JSON.parse(ledgerBytes)
assert.equal(Object.keys(ledger.verification).length, 277)
assert.equal(Object.keys(ledger.sourcePins).length, 1057)
for (const key of ['goalComplete', 'requirementAuditComplete', 'fullAcceptance']) assert.equal(ledger[key], false)

const finalOutput = JSON.parse(artifactInputs.get('runs/combined-coverage-01/exec-result.json'))
const testRows = [...finalOutput.output.matchAll(/^# (\{.*\})$/gmu)].map(match => JSON.parse(match[1])).filter(row => row.event === 'resource-boundary-control-only')
assert.equal(testRows.length, 1)
assert.equal(testRows[0].readings, 1)
assert.equal(testRows[0].actualHostResourcesRead, false)

const checks = {
  schemaVersion: 1,
  scope: inventory.scope,
  executionHead: expectedHead,
  originalProductSourceHead: 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f',
  histories,
  currentTests: 25,
  currentTestsSkipped: 0,
  currentTestsCancelled: 0,
  genuineRedGreenCycles: 5,
  historicalP2PortPromiseFamily: { count: 1, ports: ['resource', 'clock'], resolvedForSupportedSynchronousPorts: true, universalPromiseContainment: false },
  currentConfirmedFindings: 0,
  reviewReferencesApplied: { codeSimplification: true, securityAndHardening: true, performanceOptimization: true },
  policy: {
    resourceBytes: { minimumAvailable: 4294967296, minimumUnusedFree: 536870912, minimumTotal: 8589934592, maximumRss: 2147483648, minimumNonzeroConstraint: 4294967296, minimumDiskFree: 12884901888 },
    deadlineMilliseconds: { setup: 2700000, overall: 3600000, source: 'fake numeric clock only' },
    supportedPromiseObservation: 'verified ordinary same-realm native Promise shape only',
  },
  currentResourcePromiseControl: { chunkId: 'd5619d', exitCode: 0, unhandledRejections: 0, rejectionRetained: true, reads: 1, purpose: 'Verify changed shared-helper source after refactoring' },
  sharedClockPromiseControl: { chunkId: 'b7c3b8', exitCode: 0, unhandledRejections: 0, rejectionRetained: true, sourceBytesMatch: true, reusedWithoutRerun: true },
  inheritedLedger: { path: ledgerPath, bytes: ledgerBytes.length, sha256: ledgerSHA, verificationEntries: 277, sourcePins: 1057, unchangedBeforeAndAfter: true },
  experimentDriverPrepared: false,
  actorCustodyEstablished: false,
  realResourceSampling: false,
  realClockSampling: false,
  actualDeadlineEnforcement: false,
  abruptTerminationTested: false,
  actualCollectorRun: false,
  actualWorkloadRun: false,
  largeFixtureCreated: false,
  nativeAddonLoaded: false,
  benchmarkRun: false,
  productIntegration: false,
  fullGoalComplete: false,
  artifacts: [...artifactInputs].sort(([a], [b]) => a.localeCompare(b, 'en')).map(([path, bytes]) => ({ path, bytes: bytes.length, sha256: sha(bytes) })),
}

assert.equal(existsSync(target), false)
let targetStat
try { targetStat = lstatSync(target) } catch (error) { if (error.code !== 'ENOENT') throw error }
assert.equal(targetStat, undefined, 'archive target already has a filesystem entry')
assert.equal(realpathSync(dirname(target)), dirname(target))
mkdirSync(target, { mode: 0o700 })
const owner = lstatSync(target)
const created = new Set([target])
const guard = () => {
  const current = lstatSync(target)
  assert.ok(current.isDirectory() && !current.isSymbolicLink() && current.uid === process.getuid() && (current.mode & 0o777) === 0o700)
  assert.equal(current.dev, owner.dev)
  assert.equal(current.ino, owner.ino)
  assert.equal(realpathSync(target), target)
  assert.equal(git(['rev-parse', 'HEAD']), expectedHead)
}
const ensureParent = path => {
  if (created.has(path)) return
  ensureParent(dirname(path))
  guard()
  mkdirSync(path, { mode: 0o700 })
  created.add(path)
}
const writeOwned = (path, bytes) => {
  guard()
  const destination = join(target, path)
  ensureParent(dirname(destination))
  const fd = openSync(destination, 'wx', 0o600)
  try { writeFileSync(fd, bytes); fsyncSync(fd) } finally { closeSync(fd) }
  assert.ok(checkedRead(destination).equals(bytes))
  guard()
}

const artifacts = []
for (const [path, bytes] of [...artifactInputs].sort(([a], [b]) => a.localeCompare(b, 'en'))) {
  writeOwned(path, bytes)
  artifacts.push({ path, bytes: bytes.length, sha256: sha(bytes) })
}
for (const [sourcePath, bytes] of sourceInputs) assert.ok(checkedRead(sourcePath).equals(bytes), `source changed before archive completion: ${sourcePath}`)
assert.ok(checkedRead(inventoryPath).equals(inventoryBytes))
assert.ok(checkedRead(finalReviewPath).equals(finalReview))
assert.ok(checkedRead(reportPath).equals(report))
assert.ok(checkedRead(ledgerPath).equals(ledgerBytes))
const checksBytes = Buffer.from(JSON.stringify({ ...checks, artifacts }, null, 2) + '\n')
writeOwned('checks.json', checksBytes)
const sumsBytes = Buffer.from([...artifacts, { path: 'checks.json', sha256: sha(checksBytes) }].map(row => `${row.sha256}  ${row.path}\n`).join(''))
writeOwned('SHA256SUMS', sumsBytes)
guard()
console.log(JSON.stringify({ target, artifacts: artifacts.length, files: artifacts.length + 2, artifactBytes: artifacts.reduce((total, row) => total + row.bytes, 0), checksSha256: sha(checksBytes), sumsSha256: sha(sumsBytes), currentTests: 25, genuineRedGreenCycles: 5, fullGoalComplete: false }))
