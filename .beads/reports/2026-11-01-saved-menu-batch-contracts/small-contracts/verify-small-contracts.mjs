import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs'
import path from 'node:path'
import { gunzipSync } from 'node:zlib'

const MAX_FILE_BYTES = 1024 * 1024
const MAX_RAW_BYTES = 8 * 1024 * 1024
const EXPECTED_INVENTORY_SHA = '1f02160c327bc3e4ff23385d02caf373d8d0e673c8c375e3e578e25a35b65ffc'
const EXPECTED_ADDENDUM_SHA = '2b5e364c87a8ea9f76fcce31245dac3890f441b66649e744b493dbe27a9b5574'
const EXPECTED_REVIEW_SHA = '338ce55f44095bbb089b78a59a3321c44ef0b3908fabee78127d419268578445'
const LEDGER_KEY = 'repo/.beads/reports/2026-11-01-raycast-full-parallel-hash-attempt/compatibility-ledger.json'
const LEDGER_SHA = '09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257'

const SOURCE_PINS = [
  ['repo/src/user-raycast-install.ts', '85dbef9d7b68cd779828157d3522bffc44e3dec023bdea07c9183f330f7ab010'],
  ['repo/src/user-raycast-catalog.ts', '6f5edc7f1d36ff2fd21b7384b842c1edae74ed0137cb6d5661393a6d2b754aa4'],
  ['repo/src/user-raycast-desktop-menus.ts', '2b639a8e1fda509a5526d4d0705d7dfe3f99d71044028db5bc87c20211ed5a69'],
  ['repo/src/trusted-raycast-artifact-admission.ts', '7138044ad8a726ded76601351169caac1ab246c7986ea012ac586dce95b504b5'],
  ['repo/src/user-raycast-file-modes.ts', 'a64e9d5b51600db55dc929aabb4dfdc99c1417fa095c502527a9b7abf68549af'],
  ['repo/scripts/user-raycast-roster-saved-state.mjs', '0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0'],
  ['repo/tests/fixtures/user-raycast-file-icon.ts', 'ba9a85c1cfd9d65ef8713106f4fd3f63db00e840856b885ca17943256c384a46'],
]

const FINAL = {
  tests: 41,
  passed: 41,
  failed: 0,
  skipped: 0,
  cancelled: 0,
  nativeAddonLoaded: false,
  measuredSamples: 0,
  performanceGainEvaluated: false,
  productSourceChanged: false,
  fullGoalComplete: false,
  largeLaunchAllowed: false,
  openSmallReviewFindings: 0,
}

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const textDecoder = new TextDecoder('utf-8', { fatal: true })
const exactKeys = (value, keys, label) => {
  assert.ok(value && typeof value === 'object' && !Array.isArray(value), `${label} must be an object`)
  assert.deepEqual(Object.keys(value).sort(), [...keys].sort(), `${label} keys`)
}
const safeRelative = value => typeof value === 'string'
  && value.length > 0
  && !value.includes('\\')
  && !path.posix.isAbsolute(value)
  && !/^[A-Za-z]:/.test(value)
  && value.split('/').every(part => part !== '' && part !== '.' && part !== '..')

function readOutputFile(base, relativePath) {
  assert.ok(safeRelative(relativePath), `Unsafe artifact path: ${relativePath}`)
  const target = path.resolve(base, ...relativePath.split('/'))
  assert.ok(target.startsWith(`${base}${path.sep}`), `Artifact escapes report directory: ${relativePath}`)

  let current = base
  const parts = relativePath.split('/')
  for (let index = 0; index < parts.length; index += 1) {
    current = path.join(current, parts[index])
    const stat = lstatSync(current)
    assert.ok(!stat.isSymbolicLink(), `Artifact path contains a symlink: ${relativePath}`)
    if (index < parts.length - 1) assert.ok(stat.isDirectory(), `Artifact parent is not a directory: ${relativePath}`)
    else {
      assert.ok(stat.isFile(), `Artifact is not a plain file: ${relativePath}`)
      assert.ok(stat.size <= MAX_FILE_BYTES, `Artifact exceeds its byte bound: ${relativePath}`)
    }
  }

  assert.equal(realpathSync(target), target, `Artifact is not canonical: ${relativePath}`)
  return readFileSync(target)
}

function parseJson(bytes, label) {
  try {
    return JSON.parse(textDecoder.decode(bytes))
  } catch (error) {
    throw new Error(`${label} is not valid UTF-8 JSON: ${error.message}`)
  }
}

function objectFromRecord(records, key) {
  const bytes = records.get(key)
  assert.ok(bytes, `Missing packed record: ${key}`)
  return parseJson(bytes, key)
}

function recordBytes(records, key) {
  const bytes = records.get(key)
  assert.ok(bytes, `Missing packed record: ${key}`)
  return bytes
}

function assertHash(records, key, expected, expectedBytes) {
  const bytes = recordBytes(records, key)
  assert.equal(sha256(bytes), expected, `${key} SHA-256`)
  if (expectedBytes !== undefined) assert.equal(bytes.length, expectedBytes, `${key} byte count`)
  return bytes
}

function parseTap(output, label) {
  const result = {}
  for (const field of ['tests', 'pass', 'fail', 'cancelled', 'skipped']) {
    const matches = [...output.matchAll(new RegExp(`^# ${field} (\\d+)\\s*$`, 'gm'))]
    assert.ok(matches.length > 0, `${label} TAP summary is missing ${field}`)
    result[field] = Number(matches.at(-1)[1])
  }
  return result
}

function assertTap(output, expected, label) {
  const actual = parseTap(output, label)
  assert.equal(actual.tests, expected.tests, `${label} test count`)
  assert.equal(actual.pass, expected.passed, `${label} pass count`)
  assert.equal(actual.fail, expected.failed, `${label} fail count`)
  assert.equal(actual.cancelled, 0, `${label} canceled count`)
  assert.equal(actual.skipped, 0, `${label} skipped count`)
  return actual
}

const baseArgument = process.argv[2] ?? import.meta.dirname
const requestedBase = path.resolve(baseArgument)
const base = realpathSync(requestedBase)
assert.ok(lstatSync(base).isDirectory(), 'Report base must be a directory')

const expectedDirectoryEntries = [
  'archive.mjs',
  'checks.json',
  'evidence-index.json',
  'evidence.json.gz',
  'report.md',
  'verify-small-contracts.mjs',
].sort()
assert.deepEqual(readdirSync(base).sort(), expectedDirectoryEntries, 'Report directory file set')

const checksBytes = readOutputFile(base, 'checks.json')
const checks = parseJson(checksBytes, 'checks.json')
exactKeys(checks, ['schema', 'issue', 'originalProductSourceHead', 'pack', 'artifacts', 'sourcePins', 'final', 'inheritedLedger'], 'checks')
assert.equal(checks.schema, 1)
assert.equal(checks.originalProductSourceHead, 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f')
assert.ok(typeof checks.issue === 'string' && checks.issue.length > 0, 'checks.issue must identify the tracked work')
exactKeys(checks.pack, ['path', 'gzipBytes', 'gzipSha256', 'rawBytes', 'rawSha256', 'fileCount', 'rawLimitBytes'], 'checks.pack')
assert.equal(checks.pack.path, 'evidence.json.gz')
assert.equal(checks.pack.rawLimitBytes, MAX_RAW_BYTES)
assert.equal(checks.pack.fileCount, 126)
exactKeys(checks.final, Object.keys(FINAL), 'checks.final')
assert.deepEqual(checks.final, FINAL, 'Final report state must retain the bounded, non-acceptance flags')
exactKeys(checks.inheritedLedger, ['key', 'sha256', 'verificationCount'], 'checks.inheritedLedger')
assert.deepEqual(checks.inheritedLedger, { key: LEDGER_KEY, sha256: LEDGER_SHA, verificationCount: 277 })

const expectedArtifactPaths = [
  'archive.mjs',
  'evidence-index.json',
  'evidence.json.gz',
  'report.md',
  'verify-small-contracts.mjs',
].sort()
assert.ok(Array.isArray(checks.artifacts), 'checks.artifacts must be an array')
assert.equal(checks.artifacts.length, expectedArtifactPaths.length)
const actualArtifactPaths = checks.artifacts.map(artifact => artifact.path).sort()
assert.deepEqual(actualArtifactPaths, expectedArtifactPaths, 'Artifact path set')
for (const artifact of checks.artifacts) {
  exactKeys(artifact, ['path', 'bytes', 'sha256'], `artifact ${artifact.path}`)
  assert.ok(safeRelative(artifact.path), `Unsafe artifact path: ${artifact.path}`)
  assert.ok(Number.isSafeInteger(artifact.bytes) && artifact.bytes >= 0, `Invalid artifact byte count: ${artifact.path}`)
  assert.match(artifact.sha256, /^[a-f0-9]{64}$/, `Invalid artifact SHA: ${artifact.path}`)
  const bytes = readOutputFile(base, artifact.path)
  assert.equal(bytes.length, artifact.bytes, `${artifact.path} byte count`)
  assert.equal(sha256(bytes), artifact.sha256, `${artifact.path} SHA-256`)
}

const gzipBytes = readOutputFile(base, checks.pack.path)
assert.equal(gzipBytes.length, checks.pack.gzipBytes, 'Gzip byte count')
assert.equal(sha256(gzipBytes), checks.pack.gzipSha256, 'Gzip SHA-256')
assert.ok(gzipBytes.length <= MAX_FILE_BYTES, 'Compressed evidence exceeds the 1 MiB archive bound')
const rawBytes = gunzipSync(gzipBytes, { maxOutputLength: MAX_RAW_BYTES })
assert.equal(rawBytes.length, checks.pack.rawBytes, 'Inflated evidence byte count')
assert.ok(rawBytes.length <= MAX_RAW_BYTES, 'Inflated evidence exceeds the 8 MiB limit')
assert.equal(sha256(rawBytes), checks.pack.rawSha256, 'Inflated evidence SHA-256')

const packed = parseJson(rawBytes, 'evidence.json.gz payload')
exactKeys(packed, ['schema', 'files'], 'evidence pack')
assert.equal(packed.schema, 1)
assert.ok(Array.isArray(packed.files), 'evidence files must be an array')
assert.equal(packed.files.length, 126, 'packed file count')
assert.equal(packed.files.length, checks.pack.fileCount, 'checks file count')

const records = new Map()
let packedFileBytes = 0
let previousKey = ''
for (const [index, item] of packed.files.entries()) {
  exactKeys(item, ['key', 'bytes', 'sha256', 'base64'], `packed file ${index}`)
  assert.ok(safeRelative(item.key), `Unsafe packed key: ${item.key}`)
  assert.ok(item.key.startsWith('work/') || item.key.startsWith('repo/'), `Unknown packed origin: ${item.key}`)
  assert.ok(Number.isSafeInteger(item.bytes) && item.bytes >= 0 && item.bytes <= MAX_FILE_BYTES, `Invalid packed byte count: ${item.key}`)
  assert.match(item.sha256, /^[a-f0-9]{64}$/, `Invalid packed SHA: ${item.key}`)
  assert.ok(typeof item.base64 === 'string' && item.base64.length > 0, `Missing base64 payload: ${item.key}`)
  assert.match(item.base64, /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/, `Invalid base64 syntax: ${item.key}`)
  const bytes = Buffer.from(item.base64, 'base64')
  assert.equal(bytes.toString('base64'), item.base64, `Noncanonical base64: ${item.key}`)
  assert.equal(bytes.length, item.bytes, `${item.key} byte count`)
  assert.equal(sha256(bytes), item.sha256, `${item.key} SHA-256`)
  assert.ok(!records.has(item.key), `Duplicate packed key: ${item.key}`)
  assert.ok(item.key > previousKey, 'Packed records must use sorted unique keys')
  previousKey = item.key
  packedFileBytes += item.bytes
  records.set(item.key, bytes)
}
assert.ok(packedFileBytes <= MAX_RAW_BYTES, 'Packed source bytes exceed the archive limit')

const index = parseJson(readOutputFile(base, 'evidence-index.json'), 'evidence-index.json')
exactKeys(index, ['schema', 'files', 'totals'], 'evidence index')
assert.equal(index.schema, 1)
assert.deepEqual(index.files, packed.files.map(({ key, bytes, sha256: fileSha }) => ({ key, bytes, sha256: fileSha })))
assert.deepEqual(index.totals, { files: packed.files.length, bytes: packedFileBytes })

const inventoryKey = 'work/saved-menu-batch-evidence-inventory.json'
const inventoryBytes = assertHash(records, inventoryKey, EXPECTED_INVENTORY_SHA, 31334)
const inventory = parseJson(inventoryBytes, inventoryKey)
assert.equal(inventory.counts.files, 116)
assert.equal(inventory.counts.bytes, 1462246)
assert.equal(inventory.counts.workFiles, 85)
assert.equal(inventory.counts.repoFiles, 31)
assert.equal(inventory.files.length, 116)
let inventoryBytesTotal = 0
const inventoryKeys = new Set()
for (const item of inventory.files) {
  exactKeys(item, ['origin', 'relativePath', 'bytes', 'sha256'], 'inventory item')
  assert.ok(item.origin === 'work' || item.origin === 'repo', `Unknown inventory origin: ${item.origin}`)
  assert.ok(safeRelative(item.relativePath), `Unsafe inventory path: ${item.relativePath}`)
  const key = `${item.origin}/${item.relativePath}`
  assert.ok(!inventoryKeys.has(key), `Duplicate inventory key: ${key}`)
  inventoryKeys.add(key)
  const bytes = recordBytes(records, key)
  assert.equal(bytes.length, item.bytes, `${key} inventory byte count`)
  assert.equal(sha256(bytes), item.sha256, `${key} inventory SHA-256`)
  inventoryBytesTotal += item.bytes
}
assert.equal(inventoryBytesTotal, inventory.counts.bytes)

const addendumKey = 'work/saved-menu-batch-small-contract-review-addendum.md'
const addendumBytes = assertHash(records, addendumKey, EXPECTED_ADDENDUM_SHA, 4038)
const addendum = textDecoder.decode(addendumBytes)
const reviewKey = 'work/saved-menu-batch-small-contract-review.md'
const reviewBytes = assertHash(records, reviewKey, EXPECTED_REVIEW_SHA, 4793)
const review = textDecoder.decode(reviewBytes)

const ledgerBytes = assertHash(records, LEDGER_KEY, LEDGER_SHA, 880735)
const ledger = parseJson(ledgerBytes, LEDGER_KEY)
assert.equal(Object.keys(ledger.verification).length, 277, 'Inherited verification count')
for (const flag of ['sourceIndexComplete', 'requirementAuditComplete', 'fullAcceptance', 'goalComplete', 'currentRootSelectionMembershipEstablished']) {
  assert.equal(ledger[flag], false, `Inherited ledger ${flag}`)
}

const expectedSourcePinRows = SOURCE_PINS.map(([key, sourceSha]) => ({ key, sha256: sourceSha }))
assert.ok(Array.isArray(checks.sourcePins))
assert.equal(checks.sourcePins.length, SOURCE_PINS.length)
for (const sourcePin of checks.sourcePins) exactKeys(sourcePin, ['key', 'sha256'], `source pin ${sourcePin.key}`)
assert.deepEqual(
  [...checks.sourcePins].sort((a, b) => a.key.localeCompare(b.key)),
  [...expectedSourcePinRows].sort((a, b) => a.key.localeCompare(b.key)),
  'Current first-party source pins',
)
for (const { key, sha256: sourceSha } of SOURCE_PINS.map(([key, sourceSha]) => ({ key, sha256: sourceSha }))) {
  assertHash(records, key, sourceSha)
}

const expectedExtraKeys = [
  inventoryKey,
  addendumKey,
  ...SOURCE_PINS.map(([key]) => key),
  LEDGER_KEY,
]
const expectedPackedKeys = [...new Set([...inventoryKeys, ...expectedExtraKeys])].sort()
assert.equal(expectedPackedKeys.length, 126)
assert.deepEqual([...records.keys()].sort(), expectedPackedKeys, 'Packed file set must equal inventory plus the approved additions')

const originalFiles = [
  ['repo/.beads/reports/2026-11-01-saved-menu-batch-contracts/cycles-01-02/cycle-01-green/originals/user-raycast-install.ts', '85dbef9d7b68cd779828157d3522bffc44e3dec023bdea07c9183f330f7ab010'],
  ['repo/.beads/reports/2026-11-01-saved-menu-batch-contracts/cycles-01-02/cycle-01-green/originals/user-raycast-catalog.ts', '6f5edc7f1d36ff2fd21b7384b842c1edae74ed0137cb6d5661393a6d2b754aa4'],
  ['repo/.beads/reports/2026-11-01-saved-menu-batch-contracts/cycles-01-02/cycle-01-green/originals/user-raycast-desktop-menus.ts', '2b639a8e1fda509a5526d4d0705d7dfe3f99d71044028db5bc87c20211ed5a69'],
]
for (const [key, expectedSha] of originalFiles) assertHash(records, key, expectedSha)
assert.equal(
  recordBytes(records, originalFiles[0][0]).toString('utf8').includes("import { UserRaycastFiles, userRaycastFileMode, writeUserRaycastFiles } from './user-raycast-file-modes.ts'"),
  true,
  'Original install source retains the original mode-module import',
)

const privateCopyHashes = {
  'user-raycast-install.ts': 'f9bdd8ddca2cea09ebbeb242e8d8c3950c7109e78d9f933122693454e80b796b',
  'user-raycast-catalog.ts': '873268ec3b2892d6955f1e1dd454aff6144b4cb4b53f42d1d4f7c5eff094ca6a',
  'user-raycast-desktop-menus.ts': '8897422fa372f18abb6a086f3b5415db9ce8c66ffbf2e1862c2c814e3607be33',
}
for (const [filename, expectedSha] of Object.entries(privateCopyHashes)) {
  const coverage02Key = `work/saved-menu-batch-small-coverage-02.noindex/reviewed-src/${filename}`
  const coverage04Key = `work/saved-menu-batch-small-coverage-04.noindex/reviewed-src/${filename}`
  const coverage02Bytes = assertHash(records, coverage02Key, expectedSha)
  const coverage04Bytes = assertHash(records, coverage04Key, expectedSha)
  assert.ok(coverage02Bytes.equals(coverage04Bytes), `${filename} differs between coverage 02 and 04`)
}

const finalEmitterKey = 'work/saved-menu-batch-small-coverage-04.noindex/saved-menu-batch-variant.mjs'
const finalTestKey = 'work/saved-menu-batch-small-coverage-04.noindex/saved-menu-batch-results.test.mjs'
assertHash(records, finalEmitterKey, '9ee5ad8cab9def9b1f119e43182a24b3dccf50ce8374e40e90ce5f566f66131f')
assertHash(records, finalTestKey, '06931b00a87bab26312fc304a6eff57f134598030a3df7bdaa6d0097cb73c1fd')

for (const coverage of ['02', '04']) {
  const frozenKey = `work/saved-menu-batch-small-coverage-${coverage}.noindex/frozen.json`
  const frozen = objectFromRecord(records, frozenKey)
  assert.equal(frozen.nativeAddonLoaded, false, `${frozenKey} native addon state`)
  assert.equal(frozen.variant.mode, 'batch', `${frozenKey} variant mode`)
  assert.equal(frozen.variant.files.length, 3, `${frozenKey} private source count`)
  assert.equal(frozen.variant.originals.length, 3, `${frozenKey} original source count`)
  const variants = new Map(frozen.variant.files.map(file => [path.posix.basename(file.path), file]))
  const originals = new Map(frozen.variant.originals.map(file => [path.posix.basename(file.path), file]))
  for (const [filename, expectedSha] of Object.entries(privateCopyHashes)) {
    assert.equal(variants.get(filename)?.sha256, expectedSha, `${frozenKey} ${filename} variant pin`)
    assert.ok(Number.isSafeInteger(variants.get(filename)?.bytes), `${frozenKey} ${filename} variant bytes`)
    assert.ok(originals.has(filename), `${frozenKey} missing original ${filename}`)
  }
  assert.equal(originals.get('user-raycast-install.ts').sha256, SOURCE_PINS[0][1])
  assert.equal(originals.get('user-raycast-catalog.ts').sha256, SOURCE_PINS[1][1])
  assert.equal(originals.get('user-raycast-desktop-menus.ts').sha256, SOURCE_PINS[2][1])
  if (coverage === '04') {
    const finalFiles = new Map(frozen.files.map(file => [file.name, file]))
    assert.equal(finalFiles.get('saved-menu-batch-variant.mjs')?.sha256, '9ee5ad8cab9def9b1f119e43182a24b3dccf50ce8374e40e90ce5f566f66131f')
    assert.equal(finalFiles.get('saved-menu-batch-results.test.mjs')?.sha256, '06931b00a87bab26312fc304a6eff57f134598030a3df7bdaa6d0097cb73c1fd')
  }
}

const framingKey = 'work/saved-menu-batch-small-coverage-04.noindex/saved-menu-batch-framing.test.mjs'
const framingText = textDecoder.decode(recordBytes(records, framingKey))
assert.ok(framingText.includes('assert.equal(cases.length, 8)'), 'Framing test must retain eight small cases')
assert.ok(framingText.includes('originalModes.UserRaycastFiles'), 'Framing test must use the original mode class')
assert.ok(framingText.includes('originalModes.userRaycastFileMode'), 'Framing test must check original file modes')
assert.ok(framingText.includes('originalInstall.digestFiles'), 'Framing test must compare with original digestFiles')

const runtimeCycles = [
  {
    name: 'cycle 01 batch failure',
    red: 'repo/.beads/reports/2026-11-01-saved-menu-batch-contracts/cycles-01-02/cycle-01-red/exec-result.json',
    green: 'repo/.beads/reports/2026-11-01-saved-menu-batch-contracts/cycles-01-02/cycle-01-green/exec-result.json',
    title: 'a later batch hash failure rejects before any saved menu is published',
    redMarker: '9 !== 0',
    greenTests: 1,
  },
  {
    name: 'cycle 02 ordered outcome',
    red: 'repo/.beads/reports/2026-11-01-saved-menu-batch-contracts/cycles-01-02/cycle-02-red/exec-result.json',
    green: 'repo/.beads/reports/2026-11-01-saved-menu-batch-contracts/cycles-01-02/cycle-02-green/exec-result.json',
    title: 'an earlier disabled saved menu keeps its result when a later member fails',
    redMarker: 'Injected later member failure',
    greenTests: 2,
  },
  {
    name: 'cycle 03 proxy digest result',
    red: 'work/saved-menu-batch-cycle-03-red.noindex/exec-result.json',
    green: 'work/saved-menu-batch-cycle-03-green.noindex/exec-result.json',
    title: 'a proxied digest result cannot publish saved menus or run result traps',
    redMarker: '2 !== 0',
    greenTests: 4,
  },
  {
    name: 'cycle 04 array erasure',
    red: 'work/saved-menu-batch-cycle-04-red.noindex/exec-result.json',
    green: 'work/saved-menu-batch-cycle-04-green.noindex/exec-result.json',
    title: 'a hasher cannot erase submitted jobs to bypass digest completion or frame release',
    redMarker: '2 !== 0',
    greenTests: 1,
  },
]
for (const cycle of runtimeCycles) {
  const red = objectFromRecord(records, cycle.red)
  const green = objectFromRecord(records, cycle.green)
  assert.equal(red.exit_code, 1, `${cycle.name} RED exit`)
  assert.equal(green.exit_code, 0, `${cycle.name} GREEN exit`)
  assertTap(red.output, { tests: 1, passed: 0, failed: 1 }, `${cycle.name} RED`)
  assertTap(green.output, { tests: cycle.greenTests, passed: cycle.greenTests, failed: 0 }, `${cycle.name} GREEN`)
  assert.ok(red.output.includes(`# Subtest: ${cycle.title}`), `${cycle.name} RED must exercise its named behavior`)
  assert.ok(red.output.includes("code: 'ERR_ASSERTION'"), `${cycle.name} RED must be the intended assertion failure`)
  assert.ok(red.output.includes(cycle.redMarker), `${cycle.name} RED must retain the observed behavior`)
  assert.ok(green.output.includes(` - ${cycle.title}`), `${cycle.name} GREEN must exercise the same behavior`)
}

function terminalOutput(startKey, terminalKey, label) {
  const start = objectFromRecord(records, startKey)
  const terminal = objectFromRecord(records, terminalKey)
  assert.ok(Number.isSafeInteger(start.session_id), `${label} start receipt must retain its session reference`)
  assert.equal(terminal.exit_code, 0, `${label} terminal exit`)
  return `${start.output ?? ''}\n${terminal.output ?? ''}`
}

const coverage01Output = terminalOutput(
  'work/saved-menu-batch-small-coverage-01.noindex/exec-result.json',
  'work/saved-menu-batch-small-coverage-01.noindex/exec-terminal.json',
  'coverage 01',
)
const coverage02Output = terminalOutput(
  'work/saved-menu-batch-small-coverage-02.noindex/exec-start.json',
  'work/saved-menu-batch-small-coverage-02.noindex/exec-terminal.json',
  'coverage 02',
)
const coverage03Start = objectFromRecord(records, 'work/saved-menu-batch-small-coverage-03.noindex/exec-start.json')
const coverage03Terminal = objectFromRecord(records, 'work/saved-menu-batch-small-coverage-03.noindex/exec-terminal.json')
assert.ok(Number.isSafeInteger(coverage03Start.session_id), 'coverage 03 start receipt must retain its session reference')
assert.equal(coverage03Terminal.exit_code, 1, 'coverage 03 preserved fixture failure exit')
const coverage03Output = `${coverage03Start.output ?? ''}\n${coverage03Terminal.output ?? ''}`
const coverage04Output = terminalOutput(
  'work/saved-menu-batch-small-coverage-04.noindex/exec-start.json',
  'work/saved-menu-batch-small-coverage-04.noindex/exec-terminal.json',
  'coverage 04',
)
assertTap(coverage01Output, { tests: 21, passed: 21, failed: 0 }, 'coverage 01')
assertTap(coverage02Output, { tests: 38, passed: 38, failed: 0 }, 'coverage 02')
assertTap(coverage03Output, { tests: 41, passed: 40, failed: 1 }, 'coverage 03 preserved fixture failure')
assertTap(coverage04Output, { tests: 41, passed: 41, failed: 0 }, 'coverage 04 final')
assert.ok(coverage03Output.includes('a live menu accepted before final publication keeps its current rows'), 'coverage 03 failure must remain bound to the live-menu fixture')

const initialTypecheck = objectFromRecord(records, 'work/saved-menu-batch-typecheck-01-end.json')
assert.equal(initialTypecheck.exit_code, 2, 'Initial strict typecheck exit')
const typeErrors = [...initialTypecheck.output.matchAll(/error TS\d+:/g)]
assert.equal(typeErrors.length, 3, 'Initial strict typecheck must retain exactly three private-copy diagnostics')
assert.ok(initialTypecheck.output.includes("separate declarations of a private property 'root'"))
assert.ok(initialTypecheck.output.includes('UserRaycastSavedMenuOutcome | undefined'))
for (const coverage of ['01', '02']) {
  const startKey = `work/saved-menu-batch-small-coverage-${coverage}.noindex/typecheck-start.json`
  const terminalKey = `work/saved-menu-batch-small-coverage-${coverage}.noindex/typecheck-terminal.json`
  const start = objectFromRecord(records, startKey)
  const terminal = objectFromRecord(records, terminalKey)
  assert.ok(Number.isSafeInteger(start.session_id), `coverage ${coverage} typecheck start reference`)
  assert.equal(terminal.exit_code, 0, `coverage ${coverage} strict typecheck terminal exit`)
}

const fixtureProbe = objectFromRecord(records, 'work/saved-menu-batch-live-fixture-probe.json')
assert.equal(fixtureProbe.exit_code, 0)
const probeResult = JSON.parse(fixtureProbe.output)
assert.deepEqual(probeResult, {
  invalidFixtureAccepted: false,
  originalTestIdentifierAccepted: true,
  nativeLoaded: false,
  extensionExecuted: false,
})

assert.ok(review.includes('0 confirmed open findings'), 'Parent review must report zero open findings')
assert.ok(addendum.includes('Current confirmed open findings: 0'), 'Final addendum must report zero open findings')
assert.ok(addendum.includes('40/41'), 'Final addendum must retain the 40/41 fixture-run history')
assert.ok(addendum.includes("actionEventId: 'live-action'"), 'Addendum must identify the invalid live-action fixture')
assert.ok(addendum.includes('action-1'), 'Addendum must record the accepted fixture identifier')
assert.ok(addendum.includes('not a product regression'), 'Addendum must classify the 40/41 fixture issue accurately')
assert.ok(addendum.includes('No product source changed.'), 'Addendum must retain the no-product-source-change boundary')
assert.ok(review.includes('The tests use the original `UserRaycastFiles` mode-module instance'))
assert.ok(review.includes('Framing parity uses eight small cases'))
for (const text of [review, addendum]) {
  assert.match(text, /native addon load/i)
  assert.match(text, /large.fixture/i)
  assert.match(text, /performance/i)
}

const checkpoint = objectFromRecord(records, 'repo/.beads/reports/2026-11-01-saved-menu-batch-contracts/cycles-01-02/checkpoint.json')
assert.equal(checkpoint.nativeAddonLoaded, false)
assert.equal(checkpoint.timedSamples, 0)
assert.equal(checkpoint.largeFixtureLaunchAllowed, false)
assert.equal(checkpoint.fullGoalComplete, false)
const preprototypeDecision = objectFromRecord(records, 'repo/.beads/reports/2026-11-01-saved-menu-batch-preprototype/decision.json')
assert.equal(preprototypeDecision.largeFixtureLaunchAllowed, false)
assert.equal(preprototypeDecision.actualAddonLoadAllowed, false)
assert.equal(preprototypeDecision.timingRunAllowed, false)

let cleanupDiagnostics = 0
function verifyCleanupDiagnostic(diagnostic, label) {
  assert.ok(diagnostic && typeof diagnostic === 'object' && !Array.isArray(diagnostic), `${label} must be JSON object data`)
  assert.equal(diagnostic.removed, true, `${label} must report removal`)
  if (diagnostic.bytes !== undefined) {
    assert.ok(Number.isSafeInteger(diagnostic.bytes) && diagnostic.bytes >= 0, `${label} cleanup byte count`)
    assert.ok(diagnostic.bytes < MAX_FILE_BYTES, `${label} cleanup exceeded 1 MiB`)
  }
  for (const key of ['closed', 'derivedClosed', 'controllersClosed']) {
    if (diagnostic[key] !== undefined) assert.ok(Number.isSafeInteger(diagnostic[key]) && diagnostic[key] >= 0, `${label} ${key} count`)
  }
  for (const key of ['published', 'derivedPublishedButtons']) {
    if (diagnostic[key] !== undefined) assert.ok(Number.isSafeInteger(diagnostic[key]) && diagnostic[key] >= 0, `${label} ${key} count`)
  }
  if (diagnostic.closed !== undefined && diagnostic.published !== undefined) {
    assert.equal(diagnostic.closed, diagnostic.published, `${label} published controllers must close`)
  }
  if (diagnostic.derivedClosed !== undefined && diagnostic.derivedPublishedButtons !== undefined) {
    assert.equal(diagnostic.derivedClosed, diagnostic.derivedPublishedButtons, `${label} derived controllers must close`)
  }
  cleanupDiagnostics += 1
}

for (const item of packed.files) {
  if (!item.key.endsWith('.json')) continue
  const value = objectFromRecord(records, item.key)
  if (typeof value.output !== 'string') continue
  for (const line of value.output.split(/\r?\n/)) {
    if (!line.includes('"event"') || !line.toLowerCase().includes('cleanup')) continue
    const firstBrace = line.indexOf('{')
    const lastBrace = line.lastIndexOf('}')
    assert.ok(firstBrace >= 0 && lastBrace > firstBrace, `Malformed cleanup diagnostic in ${item.key}`)
    const diagnostic = JSON.parse(line.slice(firstBrace, lastBrace + 1))
    if (typeof diagnostic.event === 'string' && diagnostic.event.toLowerCase().includes('cleanup')) {
      verifyCleanupDiagnostic(diagnostic, `${item.key} ${diagnostic.event}`)
    }
  }
}
assert.ok(cleanupDiagnostics > 0, 'Saved outputs must retain parsed cleanup diagnostics')

const report = textDecoder.decode(readOutputFile(base, 'report.md'))
assert.ok(report.includes('41/41 focused checks'))
assert.ok(report.includes('current open small-contract findings: **0**'))
assert.ok(report.includes('No native addon was loaded and no performance sample was collected.'))
assert.ok(report.includes('735.324 ms saved-menu pause remains unresolved'))
assert.ok(report.includes('Product source stays at e78fb59dd37f3c8fab007af59a57cff6dcfd633f'))
assert.match(report, /\bfour genuine runtime RED\/GREEN cycles\b/i)
assert.ok(report.includes('40/41 run'))
assert.ok(report.includes('not a product regression'))
assert.ok(report.includes('The archive holds 126 exact source/receipt/review files'))
assert.ok(report.includes('These checks establish neither an end-to-end speedup'))

process.stdout.write(`${JSON.stringify({
  ok: true,
  packedFiles: packed.files.length,
  inventoryRows: inventory.files.length,
  packedFileBytes,
  runtimeRedGreenCycles: runtimeCycles.length,
  coverage: { '01': '21/21', '02': '38/38', '03': '40/41 fixture failure preserved', '04': '41/41' },
  initialTypecheckErrors: typeErrors.length,
  cleanupDiagnostics,
  inheritedLedgerVerifications: Object.keys(ledger.verification).length,
  nativeAddonLoaded: false,
  measuredSamples: 0,
  performanceGainEvaluated: false,
  largeLaunchAllowed: false,
  fullGoalComplete: false,
})}\n`)
