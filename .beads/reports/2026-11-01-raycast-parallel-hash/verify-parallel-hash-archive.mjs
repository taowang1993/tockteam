import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { gunzipSync } from 'node:zlib'

const archiveDir = resolve(import.meta.dirname)
const archiveRel = '.beads/reports/2026-11-01-raycast-parallel-hash'
const repoRoot = resolve(process.argv[2] ?? resolve(archiveDir, '../../..'))
const verifierName = 'verify-parallel-hash-archive.mjs'
const expectedSourceHead = 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f'
const expectedExecutionHead = '1e1f09c0f03dfdc767d04c72de2f0be842736d42'
const expectedEvidenceSha = 'c0c4a71c6578bee354c0f11893b703e08845b30f8aa7cc19234885e2478cf868'
const expectedRawEvidenceSha = 'd668693c1fa8496fa31249d77f02cc90bf213a48c9b6eb5bc56bb1ab4e069717'
const expectedPriorLedgerSha = 'a76e49e5aa948ff35d67377b7a4a5d058a19ddca5f65f9dba3e240c5d2eff569'
const expectedNativeSha = '394f999d3b7c0c3873712cfd60fa0288d326d517e5e7f0fc61f49f402635b599'
const expectedLimitedOwnerSha = 'fa0af068318459b38787dfbff50cba88bc80cbcdf30c14568f0283afc8403fa5'
const expectedAttempt3OwnerSha = 'a8ac44ae7fa88d2802efaa59b3cee7af6e5c088cb94547e33dbe6134c79bfb4b'
const expectedNativeSourceSha = '63c98f6e78caaa290209dcd63dfc6fbdb695b602e10bd29aea271d56e5afa5ad'
const expectedMedians = {
  'node-openssl': 46.65149999999994,
  'native-1': 46.34375,
  'native-4': 11.248041000000057,
}
const expectedRatio = 0.24110781003826398
const expectedMaximumNativeFour = 12.622499999999945
const expectedMethods = ['node-openssl', 'native-1', 'native-4']

function hash(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

function safeRelativePath(value, label) {
  assert.equal(typeof value, 'string', `${label} must be a string`)
  assert.ok(value.length > 0 && !value.includes('\0'), `${label} must be nonempty and contain no NUL`)
  assert.ok(!isAbsolute(value), `${label} must be relative`)
  assert.ok(!value.includes('\\'), `${label} must use forward slashes`)
  const parts = value.split('/')
  assert.ok(parts.every(part => part !== '' && part !== '.' && part !== '..'), `${label} must not traverse directories`)
  return parts
}

function assertPlainRoot(root, label) {
  const stat = lstatSync(root)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink(), `${label} must be a plain directory`)
}

function assertPlainDirectoryPath(root, relativePath, label) {
  const parts = safeRelativePath(relativePath, label)
  assertPlainRoot(root, 'directory root')
  let current = root
  for (const part of parts) {
    current = join(current, part)
    const stat = lstatSync(current)
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink(), `${label} contains a non-directory or symlink component`)
  }
}

function readPlainFile(root, relativePath, label = relativePath) {
  const parts = safeRelativePath(relativePath, label)
  assertPlainRoot(root, 'file root')
  let current = root
  for (let index = 0; index < parts.length; index += 1) {
    current = join(current, parts[index])
    const stat = lstatSync(current)
    assert.ok(!stat.isSymbolicLink(), `${label} has a symlink component`)
    if (index < parts.length - 1) assert.ok(stat.isDirectory(), `${label} parent must be a directory`)
    else assert.ok(stat.isFile(), `${label} must be a regular file`)
  }
  const before = lstatSync(current)
  const bytes = readFileSync(current)
  const after = lstatSync(current)
  assert.ok(after.isFile() && !after.isSymbolicLink(), `${label} changed into a non-file`)
  assert.equal(after.dev, before.dev, `${label} device changed during read`)
  assert.equal(after.ino, before.ino, `${label} inode changed during read`)
  assert.equal(after.size, before.size, `${label} size changed during read`)
  assert.equal(bytes.length, after.size, `${label} bytes differ from its size`)
  return bytes
}

function readPinned(root, row, label) {
  assert.ok(Number.isSafeInteger(row.bytes) && row.bytes >= 0, `${label} byte count is invalid`)
  assert.match(row.sha256, /^[0-9a-f]{64}$/, `${label} SHA-256 is invalid`)
  const bytes = readPlainFile(root, row.path, label)
  assert.equal(bytes.length, row.bytes, `${label} byte count changed`)
  assert.equal(hash(bytes), row.sha256, `${label} SHA-256 changed`)
  return bytes
}

function parseJson(bytes, label) {
  try {
    return JSON.parse(bytes.toString('utf8'))
  } catch (error) {
    throw new Error(`${label} is not valid JSON: ${error.message}`)
  }
}

function walkArchive(root) {
  const files = []
  const directories = []
  function visit(dir, prefix) {
    for (const name of readdirSync(dir)) {
      const absolute = join(dir, name)
      const stat = lstatSync(absolute)
      assert.ok(!stat.isSymbolicLink(), 'archive contains a symlink')
      const rel = prefix ? `${prefix}/${name}` : name
      if (stat.isDirectory()) {
        directories.push(rel)
        visit(absolute, rel)
      } else {
        assert.ok(stat.isFile(), 'archive contains a non-regular file')
        files.push(rel)
      }
    }
  }
  visit(root, '')
  return { files: files.sort(), directories: directories.sort() }
}

function impliedDirectories(filePaths) {
  const result = new Set()
  for (const filePath of filePaths) {
    const parts = filePath.split('/')
    for (let index = 1; index < parts.length; index += 1) result.add(parts.slice(0, index).join('/'))
  }
  return [...result].sort()
}

function packedFileBytes(byName, name) {
  const bytes = byName.get(name)
  assert.ok(bytes, `evidence is missing ${name}`)
  return bytes
}

function packedJson(byName, name) {
  return parseJson(packedFileBytes(byName, name), `packed ${name}`)
}

function verifyEvidenceArchive(artifactByPath, entry) {
  const gzipBytes = artifactByPath.get('evidence.json.gz')
  const receiptBytes = artifactByPath.get('evidence-receipt.json')
  assert.ok(gzipBytes && receiptBytes, 'evidence archive or receipt is absent')
  assert.equal(hash(gzipBytes), expectedEvidenceSha, 'evidence gzip pin changed')
  const receipt = parseJson(receiptBytes, 'evidence receipt')
  assert.equal(receipt.schemaVersion, 1, 'evidence receipt schema changed')
  assert.equal(receipt.fileCount, 123, 'evidence file count changed')
  assert.equal(receipt.rawBytes, 13552309, 'evidence raw byte count changed')
  assert.equal(receipt.rawSha256, expectedRawEvidenceSha, 'evidence raw SHA-256 changed')
  assert.equal(receipt.gzipBytes, gzipBytes.length, 'evidence gzip byte count changed')
  assert.equal(receipt.gzipSha256, expectedEvidenceSha, 'evidence gzip SHA-256 changed')

  const raw = gunzipSync(gzipBytes, { maxOutputLength: 32 * 1024 * 1024 })
  assert.equal(raw.length, receipt.rawBytes, 'decompressed evidence byte count changed')
  assert.equal(hash(raw), receipt.rawSha256, 'decompressed evidence SHA-256 changed')
  const pack = parseJson(raw, 'decompressed evidence')
  assert.ok(Array.isArray(pack.files) && pack.files.length === 123, 'evidence pack shape changed')
  assert.ok(Array.isArray(receipt.entries) && receipt.entries.length === pack.files.length, 'receipt entry count changed')

  const packed = new Map()
  for (let index = 0; index < pack.files.length; index += 1) {
    const row = pack.files[index]
    safeRelativePath(row.name, 'packed evidence name')
    assert.ok(!packed.has(row.name), 'evidence contains duplicate logical names')
    assert.ok(Number.isSafeInteger(row.bytes) && row.bytes >= 0, 'packed evidence byte count is invalid')
    assert.match(row.sha256, /^[0-9a-f]{64}$/, 'packed evidence SHA-256 is invalid')
    assert.ok(Number.isSafeInteger(row.mode) && row.mode >= 0, 'packed evidence mode is invalid')
    assert.equal(typeof row.base64, 'string', 'packed evidence bytes are missing')
    const bytes = Buffer.from(row.base64, 'base64')
    assert.equal(bytes.toString('base64'), row.base64, 'packed evidence base64 is not canonical')
    assert.equal(bytes.length, row.bytes, 'packed evidence byte count does not match its content')
    assert.equal(hash(bytes), row.sha256, 'packed evidence SHA-256 does not match its content')
    packed.set(row.name, bytes)

    const receiptRow = receipt.entries[index]
    assert.equal(receiptRow.name, row.name, 'receipt entry order/name changed')
    assert.equal(receiptRow.bytes, row.bytes, 'receipt entry byte count changed')
    assert.equal(receiptRow.sha256, row.sha256, 'receipt entry SHA-256 changed')
    assert.equal(receiptRow.mode, row.mode, 'receipt entry mode changed')
  }
  assert.equal(new Set(pack.files.map(row => row.name)).size, 123, 'evidence logical names are not unique')
  assert.equal(hash(artifactByPath.get('tools/pack-evidence.mjs')), receipt.scriptPin, 'evidence packer pin differs from the archived tool')
  assert.equal(hash(artifactByPath.get('evidence-config.json')), receipt.configPin, 'evidence config pin differs from the archived config')
  assert.equal(receipt.scope, 'Saved evidence only; no process/native/app execution', 'evidence receipt scope changed')

  const packedSummary = packedFileBytes(packed, 'preparation/parallel-hash-summary.json')
  const summaryBytes = artifactByPath.get('summary.json')
  assert.ok(packedSummary.equals(summaryBytes), 'published summary differs from its packed source copy')
  const packedMeasurement = packedFileBytes(packed, 'runs/limited/measurement.json')
  const measurementSha = hash(packedMeasurement)
  assert.equal(entry.evidence.files, pack.files.length, 'ledger evidence file count is wrong')
  assert.equal(entry.evidence.bytes, gzipBytes.length, 'ledger evidence byte count is wrong')
  assert.equal(entry.evidence.sha256, hash(gzipBytes), 'ledger evidence hash is wrong')
  assert.equal(entry.summary.sha256, hash(summaryBytes), 'ledger summary hash is wrong')
  assert.equal(entry.report.bytes, artifactByPath.get('report.md').length, 'ledger report byte count is wrong')
  assert.equal(entry.report.sha256, hash(artifactByPath.get('report.md')), 'ledger report hash is wrong')
  return { packed, receipt, pack, raw, measurementSha }
}

function validatePhase(byName, id, phase, code, ownerSha256) {
  const resultName = `runs/${id}/${phase}-result.json`
  const driverName = `runs/${id}/${phase}-driver.json`
  const resultBytes = packedFileBytes(byName, resultName)
  const result = parseJson(resultBytes, resultName)
  const driver = packedJson(byName, driverName)
  const passed = code === 0

  assert.equal(driver.phase, phase, `${id}/${phase} driver phase changed`)
  assert.equal(driver.ownerSha256, ownerSha256, `${id}/${phase} driver owner hash changed`)
  assert.equal(driver.inputsBefore, true, `${id}/${phase} driver precheck failed`)
  assert.equal(driver.inputsAfter, passed, `${id}/${phase} driver postcheck differs from terminal result`)
  assert.equal(driver.checksPassed, passed, `${id}/${phase} driver check differs from terminal result`)
  assert.equal(driver.productMutation, false, `${id}/${phase} driver reports a product mutation`)
  assert.equal(driver.guiOrAppRun, false, `${id}/${phase} driver reports GUI/app execution`)
  assert.equal(driver.homePreserved, true, `${id}/${phase} driver did not preserve HOME`)

  assert.deepEqual(result.terminal, { code, signal: null }, `${id}/${phase} terminal result changed`)
  assert.deepEqual(result.childTerminal, { code, signal: null }, `${id}/${phase} child terminal result changed`)
  assert.equal(result.checkPassed, passed, `${id}/${phase} supervisor check differs from terminal result`)
  for (const key of [
    'preflightCensusPassed', 'childClosed', 'finalCensusPassed', 'processCleanupPassed',
    'cleanupPassed', 'homePreserved', 'terminalInspectionPassed',
  ]) assert.equal(result[key], true, `${id}/${phase} supervisor ${key} failed`)
  for (const key of ['remainingOwned', 'unresolvedOwnership', 'unownedMarkerMatches', 'unownedGroupMatches']) {
    assert.deepEqual(result[key], [], `${id}/${phase} supervisor ${key} is not empty`)
  }
  assert.equal(result.tmpCleanup?.removed, true, `${id}/${phase} temporary root was not removed`)
  assert.equal(Object.hasOwn(result, 'securityAgent'), false, `${id}/${phase} observed SecurityAgent`)
  assert.ok(Array.isArray(result.observed), `${id}/${phase} observed actors are missing`)

  return {
    phase,
    code,
    observedActorRows: result.observed.length,
    checkPassed: result.checkPassed,
    cleanupPassed: true,
    inputsBefore: driver.inputsBefore,
    inputsAfter: driver.inputsAfter,
    resultSha256: hash(resultBytes),
  }
}

function checkOwnerSourcePins(owner, checksSources, label) {
  assert.ok(Array.isArray(owner.sources) && owner.sources.length === 1057, `${label} source pin count changed`)
  const sourceByPath = new Map(checksSources.map(row => [row.path, row]))
  assert.equal(sourceByPath.size, checksSources.length, 'source check paths are not unique')
  const seen = new Set()
  for (const pin of owner.sources) {
    assert.equal(typeof pin.path, 'string', `${label} source path is missing`)
    assert.ok(isAbsolute(pin.path), `${label} source path is not absolute metadata`)
    const candidates = checksSources.filter(row => pin.path.endsWith(`/${row.path}`))
    assert.equal(candidates.length, 1, `${label} source pin does not map to one checked repository-relative path`)
    const source = candidates[0]
    assert.ok(!seen.has(source.path), `${label} has a duplicate source pin`)
    seen.add(source.path)
    assert.equal(pin.bytes, source.bytes, `${label} source byte count differs from the checked source`)
    assert.equal(pin.sha256, source.sha256, `${label} source hash differs from the checked source`)
  }
  assert.equal(seen.size, checksSources.length, `${label} source pin set is incomplete`)
}

function validateOwnersAndRuns(packed, checksSources, summary, measurement) {
  const runSpecs = [
    { id: 'attempt1', phases: [['compile', 1]] },
    { id: 'attempt2', phases: [['compile', 1]] },
    { id: 'attempt3', phases: [['compile', 0], ['small', 0], ['measure', 1]] },
    { id: 'limited', phases: [['measure', 0]] },
  ]
  const owners = new Map()
  const runs = []
  const observedActorRows = []

  for (const spec of runSpecs) {
    const ownerName = `runs/${spec.id}/owner.json`
    const ownerBytes = packedFileBytes(packed, ownerName)
    const ownerSha256 = hash(ownerBytes)
    const owner = parseJson(ownerBytes, ownerName)
    assert.equal(owner.head, expectedExecutionHead, `${spec.id} execution head changed`)
    assert.ok(typeof owner.root === 'string' && isAbsolute(owner.root), `${spec.id} owner root is not recorded as absolute data`)
    checkOwnerSourcePins(owner, checksSources, spec.id)

    const frozen = owner.frozenProofPins
    assert.ok(Array.isArray(frozen), `${spec.id} frozen proof pins are missing`)
    const mappedFrozenNames = new Set()
    for (const pin of frozen) {
      assert.equal(typeof pin.path, 'string', `${spec.id} frozen pin path is missing`)
      const prefix = owner.root.endsWith('/') ? owner.root : `${owner.root}/`
      assert.ok(pin.path.startsWith(prefix), `${spec.id} frozen pin is outside its recorded owner prefix`)
      const relativeFrozen = pin.path.slice(prefix.length)
      const logicalName = `runs/${spec.id}/${relativeFrozen}`
      safeRelativePath(logicalName, `${spec.id} frozen logical name`)
      assert.ok(!mappedFrozenNames.has(logicalName), `${spec.id} frozen pin is duplicated`)
      mappedFrozenNames.add(logicalName)
      const savedBytes = packedFileBytes(packed, logicalName)
      assert.equal(pin.bytes, savedBytes.length, `${spec.id} frozen pin byte count changed`)
      assert.equal(pin.sha256, hash(savedBytes), `${spec.id} frozen pin hash changed`)
    }
    const actualFrozenNames = [...packed.keys()].filter(name => name.startsWith(`runs/${spec.id}/frozen/`)).sort()
    assert.deepEqual([...mappedFrozenNames].sort(), actualFrozenNames, `${spec.id} packed frozen files differ from owner proof pins`)
    owners.set(spec.id, { owner, ownerBytes, ownerSha256 })

    const phases = spec.phases.map(([phase, code]) => {
      const row = validatePhase(packed, spec.id, phase, code, ownerSha256)
      observedActorRows.push(row.observedActorRows)
      return row
    })
    runs.push({ id: spec.id, root: owner.root, ownerSha256, phases })
  }

  assert.equal(owners.get('attempt3').ownerSha256, expectedAttempt3OwnerSha, 'final compiled owner hash changed')
  assert.equal(owners.get('limited').ownerSha256, expectedLimitedOwnerSha, 'limited owner hash changed')
  assert.equal(observedActorRows.reduce((sum, count) => sum + count, 0), 10, 'captured actor row count changed')
  assert.equal(summary.capturedActorRows, 10, 'summary captured actor row count changed')

  const attempt3 = owners.get('attempt3').owner
  const limited = owners.get('limited').owner
  assert.equal(attempt3.sources.length, 1057, 'final owner source pins changed')
  assert.equal(attempt3.dist.length, 225, 'final owner distribution count changed')
  assert.equal(attempt3.headers.length, 3428, 'final owner Node header count changed')
  assert.equal(attempt3.cppHeaders.length, 1774, 'final owner C++ header count changed')
  assert.equal(limited.dist.length, 225, 'limited owner distribution count changed')
  assert.equal(limited.headers.length, 3428, 'limited owner Node header count changed')
  assert.equal(limited.cppHeaders.length, 1774, 'limited owner C++ header count changed')
  assert.equal(limited.modulePin.bytes, 80784, 'limited native module byte count changed')
  assert.equal(limited.modulePin.sha256, expectedNativeSha, 'limited native module pin changed')
  assert.equal(hash(packedFileBytes(packed, 'runs/attempt3/parallel-hash.node')), expectedNativeSha, 'final native module copy changed')
  assert.equal(hash(packedFileBytes(packed, 'runs/limited/parallel-hash.node')), expectedNativeSha, 'limited native module copy changed')
  assert.equal(limited.reuse?.ownerSha256, expectedAttempt3OwnerSha, 'limited run no longer reuses the reviewed owner')
  assert.equal(limited.reuse?.moduleSha256, expectedNativeSha, 'limited run reused a different module')
  assert.equal(limited.reuse?.nativeSourceSha256, expectedNativeSourceSha, 'limited run native source pin changed')
  assert.equal(limited.reuse?.boundaryChecksPassed, 89, 'limited run boundary-check reuse count changed')
  assert.equal(hash(packedFileBytes(packed, 'runs/limited/frozen/parallel-hash.cc')), expectedNativeSourceSha, 'limited frozen native source changed')

  const compiled = packedJson(packed, 'runs/attempt3/compiled.json')
  assert.equal(compiled.modulePin.bytes, 80784, 'compile receipt native module byte count changed')
  assert.equal(compiled.modulePin.sha256, expectedNativeSha, 'compile receipt native module hash changed')

  const smallChecks = packedJson(packed, 'runs/attempt3/small-checks.json')
  assert.equal(smallChecks.checks, 89, 'private boundary-check count changed')
  assert.equal(smallChecks.passed, 89, 'private boundary checks did not all pass')
  assert.equal(smallChecks.failed, 0, 'private boundary checks include failures')
  assert.equal(smallChecks.rows.length, 89, 'private boundary-check rows are incomplete')
  assert.ok(smallChecks.rows.every(row => row.passed === true), 'a private boundary-check row did not pass')

  assert.equal(packed.has('runs/attempt3/measurement.json'), false, 'declined 1 GiB attempt unexpectedly has a measurement')
  const failedMeasureDriver = packedJson(packed, 'runs/attempt3/measure-driver.json')
  assert.match(failedMeasureDriver.failure, /memory fixture/i, 'declined attempt does not preserve its memory-guard failure')
  assert.match(failedMeasureDriver.failure, /1GiB/i, 'declined attempt failure does not name the 1 GiB fixture')
  assert.equal(failedMeasureDriver.inputsBefore, true, 'declined attempt lacks its pre-measure input check')
  assert.equal(failedMeasureDriver.inputsAfter, false, 'declined attempt unexpectedly passed its postcheck')
  assert.equal(failedMeasureDriver.checksPassed, false, 'declined attempt unexpectedly passed')
  assert.equal(failedMeasureDriver.productMutation, false, 'declined attempt reports a product mutation')
  assert.equal(failedMeasureDriver.guiOrAppRun, false, 'declined attempt reports GUI/app execution')

  const limitedDriver = packedJson(packed, 'runs/limited/measure-driver.json')
  assert.equal(limitedDriver.reusedBoundaryChecks, 89, 'limited run did not reuse the 89 saved boundary checks')
  assert.equal(limitedDriver.reusedFrom, attempt3.root, 'limited run reuse points to a different saved owner')
  assert.equal(limitedDriver.oneGiBMeasurementComplete, false, 'limited run claims a 1 GiB measurement')

  const expectedSummary = {
    schemaVersion: 1,
    scope: 'Saved filesystem/JSON analysis only; no process queries or native/benchmark replay',
    runs,
    capturedActorRows: 10,
    boundaryChecks: 89,
    measuredBytesPerPass: 133730964,
    medians: expectedMedians,
    ratio: expectedRatio,
    speedup: 1 / expectedRatio,
    maxNativeFourBatchMs: expectedMaximumNativeFour,
    materialGain: true,
    sourcePins: limited.sources.length,
    distEntries: limited.dist.length,
    nodeHeaderEntries: limited.headers.length,
    cppHeaderEntries: limited.cppHeaders.length,
    nativeModuleSha256: limited.modulePin.sha256,
    measurementSha256: hash(packedFileBytes(packed, 'runs/limited/measurement.json')),
    oneGiBMeasurementComplete: false,
    existingSaved64MaximumMs: 735.324,
    productIntegration: false,
    fullGoalComplete: false,
  }
  for (const [key, value] of Object.entries(expectedSummary)) {
    if (key === 'runs') assert.deepEqual(summary[key], value, 'summary run records differ from packed owners and phase receipts')
    else assert.deepEqual(summary[key], value, `summary ${key} differs from saved evidence`)
  }
  assert.ok(typeof summary.checkedAt === 'string' && !Number.isNaN(Date.parse(summary.checkedAt)), 'summary timestamp is invalid')

  const expectedMeasurementFields = {
    jobCount: 8,
    fileCountPerJob: 128,
    totalFileCount: 1024,
    aggregateFileBytes: 133706816,
    aggregateSpanBytes: 133730964,
  }
  for (const [key, value] of Object.entries(expectedMeasurementFields)) {
    assert.equal(measurement.summary[key], value, `measurement ${key} changed`)
  }
  assert.equal(measurement.summary.perJob.length, 8, 'measurement per-job rows are incomplete')
  assert.deepEqual(measurement.framingDistribution, { ordinary: 4, executable: 4 }, 'measurement framing balance changed')
  assert.equal(measurement.expected.length, 8, 'measurement expected digest count changed')
  assert.equal(new Set(measurement.expected).size, 8, 'measurement expected digests are not unique')
  assert.ok(measurement.expected.every(value => /^[0-9a-f]{64}$/.test(value)), 'measurement expected digest format changed')

  let totalFileBytes = 0
  let totalSpanBytes = 0
  const spanCounts = { 256: 0, 385: 0 }
  const jobIndices = new Set()
  for (const row of measurement.summary.perJob) {
    assert.equal(row.fileCount, 128, 'measurement job file count changed')
    assert.equal(row.fileBytes, 16713352, 'measurement job file bytes changed')
    assert.ok(Object.hasOwn(spanCounts, row.spanCount), 'measurement job span count changed')
    spanCounts[row.spanCount] += 1
    totalFileBytes += row.fileBytes
    totalSpanBytes += row.spanBytes
    jobIndices.add(row.index)
  }
  assert.equal(totalFileBytes, 133706816, 'measurement aggregate file bytes do not reconcile')
  assert.equal(totalSpanBytes, 133730964, 'measurement aggregate span bytes do not reconcile')
  assert.deepEqual(spanCounts, { 256: 4, 385: 4 }, 'measurement span framing distribution changed')
  assert.equal(jobIndices.size, 8, 'measurement job indices are not unique')

  assert.equal(measurement.samples.length, 9, 'measurement sample count changed')
  const sampleKeys = new Set()
  const medians = {}
  const sampleRowsByMethod = new Map(expectedMethods.map(method => [method, []]))
  const sampleOrders = new Map()
  const expectedRotations = [
    expectedMethods,
    [expectedMethods[1], expectedMethods[2], expectedMethods[0]],
    [expectedMethods[2], expectedMethods[0], expectedMethods[1]],
  ]
  for (const row of measurement.samples) {
    assert.ok(row.sample >= 1 && row.sample <= 3, 'measurement sample index is invalid')
    assert.ok(sampleRowsByMethod.has(row.method), 'measurement method is unexpected')
    const key = `${row.sample}/${row.method}`
    assert.ok(!sampleKeys.has(key), 'measurement repeats a sample/method pair')
    sampleKeys.add(key)
    assert.deepEqual(row.order, expectedRotations[row.sample - 1], 'measurement order is not balanced and rotated')
    const priorOrder = sampleOrders.get(row.sample)
    if (priorOrder) assert.deepEqual(row.order, priorOrder, 'measurement order differs within a sample')
    else sampleOrders.set(row.sample, row.order)
    assert.equal(row.hashes, 8, 'measurement hashes per batch changed')
    assert.equal(row.bytes, 133730964, 'measurement bytes per batch changed')
    assert.equal(row.batches.length, 1, 'measurement batches per sample changed')
    assert.equal(row.batches[0].hashes, 8, 'measurement batch hash count changed')
    assert.equal(row.batches[0].elapsedMs, row.callMs, 'measurement batch time differs from call time')
    assert.equal(row.maximumBatchMs, row.callMs, 'one-batch sample maximum differs from call time')
    sampleRowsByMethod.get(row.method).push(row)
  }
  for (const method of expectedMethods) {
    const rows = sampleRowsByMethod.get(method)
    assert.equal(rows.length, 3, `measurement sample count for ${method} changed`)
    medians[method] = rows.map(row => row.callMs).sort((left, right) => left - right)[1]
  }
  assert.deepEqual(medians, expectedMedians, 'recomputed measurement medians changed')
  assert.deepEqual(measurement.medians, expectedMedians, 'saved measurement medians changed')

  const nativeFourRows = sampleRowsByMethod.get('native-4')
  const nativeOneRows = sampleRowsByMethod.get('native-1')
  for (const [method, rows, threads] of [['native-1', nativeOneRows, 1], ['native-4', nativeFourRows, 4]]) {
    for (const row of rows) {
      const batch = row.batches[0]
      assert.equal(batch.threadsStarted, threads, `${method} thread start count changed`)
      assert.equal(batch.threadsJoined, threads, `${method} thread join count changed`)
      assert.equal(batch.pendingThreads, 0, `${method} has pending threads`)
      assert.equal(batch.peakActive, threads, `${method} peak active thread count changed`)
      assert.equal(batch.spanBytes, 133730964, `${method} span bytes changed`)
      assert.equal(batch.backingBytes, 133824512, `${method} backing-store bytes changed`)
    }
  }
  const nativeFourMaximum = Math.max(...nativeFourRows.map(row => row.maximumBatchMs))
  const ratio = medians['native-4'] / medians['node-openssl']
  const everyPairFaster = nativeFourRows.every(row => {
    const nodeRow = measurement.samples.find(other => other.sample === row.sample && other.method === 'node-openssl')
    return row.callMs < nodeRow.callMs
  })
  assert.equal(ratio, expectedRatio, 'recomputed native/Node ratio changed')
  assert.equal(nativeFourMaximum, expectedMaximumNativeFour, 'recomputed four-thread maximum changed')
  assert.equal(measurement.fractionOfNode, expectedRatio, 'saved native/Node ratio changed')
  assert.equal(measurement.maximumNativeFourBatchMs, expectedMaximumNativeFour, 'saved four-thread maximum changed')
  assert.equal(measurement.everyNativeFourSampleFasterThanNode, true, 'saved paired comparison failed')
  assert.equal(everyPairFaster, true, 'a native four-thread sample was not faster than its Node pair')
  assert.deepEqual(measurement.threshold, {
    nativeFourMedianAtMostFractionOfNode: 0.6,
    everyNativeFourSampleFasterThanNode: true,
    maximumNativeFourBatchMs: 50,
  }, 'limited measurement gate changed')
  assert.ok(ratio <= 0.6 && nativeFourMaximum <= 50 && everyPairFaster, 'limited measurement gate did not pass')
  assert.equal(measurement.materialGain, true, 'limited measurement material-gain field changed')
  assert.equal(measurement.productIntegration, false, 'measurement claims product integration')
  assert.equal(measurement.oneGiBMeasurementComplete, false, 'measurement claims a 1 GiB run')
  assert.equal(measurement.fullGoalComplete, false, 'measurement claims the full goal')
  assert.equal(measurement.existingSaved64MaximumMs, 735.324, 'existing saved-menu maximum changed')

  assert.equal(summary.measurementSha256, hash(packedFileBytes(packed, 'runs/limited/measurement.json')), 'summary measurement pin changed')
  return { observedActorRows: observedActorRows.reduce((sum, count) => sum + count, 0), measurementSha: hash(packedFileBytes(packed, 'runs/limited/measurement.json')) }
}

assertPlainRoot(repoRoot, 'repository root')
assertPlainRoot(archiveDir, 'archive root')
assert.equal(resolve(repoRoot, archiveRel), archiveDir, 'archive is not at the prescribed repository path')
assertPlainDirectoryPath(repoRoot, archiveRel, 'archive path')

const checksBytes = readPlainFile(archiveDir, 'checks.json', 'checks.json')
const checks = parseJson(checksBytes, 'checks.json')
assert.equal(checks.schemaVersion, 1, 'checks schema version changed')
assert.equal(checks.report, archiveRel, 'checks report path changed')
assert.equal(checks.sourceHead, expectedSourceHead, 'source head pin changed')
assert.equal(checks.executionHead, expectedExecutionHead, 'execution head pin changed')
assert.ok(Array.isArray(checks.artifacts) && checks.artifacts.length > 0, 'artifact list is missing')
assert.ok(Array.isArray(checks.sources) && checks.sources.length === 1057, 'source pin list changed')
assert.ok(Array.isArray(checks.references) && checks.references.length === 1, 'reference list changed')

const artifactByPath = new Map()
for (const row of checks.artifacts) {
  safeRelativePath(row.path, 'artifact path')
  assert.ok(!artifactByPath.has(row.path), 'artifact paths are duplicated')
  artifactByPath.set(row.path, readPinned(archiveDir, row, `artifact ${row.path}`))
}
assert.ok(artifactByPath.has(verifierName), 'verifier does not pin itself')
assert.ok(artifactByPath.has('checks.json') === false, 'checks.json must be the sole separately named root metadata file')
for (const required of [
  'report.md', 'summary.json', 'evidence.json.gz', 'evidence-receipt.json',
  'compatibility-ledger.json', 'tools/pack-evidence.mjs', 'evidence-config.json',
]) assert.ok(artifactByPath.has(required), `required artifact ${required} is missing`)

const expectedFiles = [...artifactByPath.keys(), 'checks.json'].sort()
const expectedDirectories = impliedDirectories(expectedFiles)
const archiveTree = walkArchive(archiveDir)
assert.deepEqual(archiveTree.files, expectedFiles, 'archive contains missing or unlisted files')
assert.deepEqual(archiveTree.directories, expectedDirectories, 'archive contains missing or unlisted directories')

const counts = {
  groups: 37,
  clauses: 131,
  exclusions: 3,
  invariants: 6,
  sourcePins: 1057,
  previousVerifications: 275,
  verifications: 276,
  boundaryChecks: 89,
  measuredJobs: 8,
  measuredFiles: 1024,
  measuredSpanBytes: 133730964,
  capturedActorRows: 10,
}
assert.deepEqual(checks.counts, counts, 'checks summary counts changed')
const flags = {
  privateCpuPrototypeChecked: true,
  limitedCpuGatePassed: true,
  oneGiBMeasurementComplete: false,
  savedMenuPauseFixed: false,
  productIntegrated: false,
  appLaunched: false,
  nativeAcceptance: false,
  visualAcceptance: false,
  installedAcceptance: false,
  providerAcceptance: false,
  humanAcceptance: false,
  fullAcceptance: false,
  goalComplete: false,
}
assert.deepEqual(checks.flags, flags, 'checks acceptance flags changed')

const checksSources = []
const seenSourcePaths = new Set()
for (const row of checks.sources) {
  safeRelativePath(row.path, 'source path')
  assert.ok(!seenSourcePaths.has(row.path), 'source paths are duplicated')
  seenSourcePaths.add(row.path)
  const bytes = readPinned(repoRoot, row, `source ${row.path}`)
  checksSources.push({ path: row.path, bytes: bytes.length, sha256: row.sha256 })
}

const reference = checks.references[0]
assert.equal(reference.path, '.beads/reports/2026-11-01-raycast-reconciled-source-mac-package/compatibility-ledger.json', 'previous ledger reference path changed')
assert.equal(reference.sha256, expectedPriorLedgerSha, 'previous ledger SHA-256 pin changed')
const oldLedgerBytes = readPinned(repoRoot, reference, 'previous compatibility ledger')
const oldLedger = parseJson(oldLedgerBytes, 'previous compatibility ledger')
const ledgerBytes = artifactByPath.get('compatibility-ledger.json')
assert.ok(ledgerBytes, 'new compatibility ledger is missing')
const ledger = parseJson(ledgerBytes, 'new compatibility ledger')
assert.equal(Object.keys(oldLedger.verification).length, 275, 'previous verification count changed')
assert.equal(Object.hasOwn(oldLedger.verification, 'boundedParallelHashProbe'), false, 'previous ledger already has the new verification')
assert.equal(Object.hasOwn(oldLedger, 'currentParallelHashProbe'), false, 'previous ledger already has the current-probe pointer')
assert.equal(Object.keys(ledger.verification).length, 276, 'new verification count changed')
assert.deepEqual(ledger.sourcePins, oldLedger.sourcePins, 'new ledger changed inherited source pins')
assert.equal(ledger.sourcePins.length, 1057, 'new ledger source pin count changed')
assert.deepEqual(ledger.requirements, oldLedger.requirements, 'new ledger changed inherited requirement groups')
assert.equal(ledger.requirements.length, 37, 'new ledger requirement group count changed')
assert.equal(ledger.requirements.reduce((sum, row) => sum + row.members.length, 0), 131, 'new ledger requirement clause count changed')
assert.deepEqual(ledger.explicitExceptions, oldLedger.explicitExceptions, 'new ledger changed inherited exclusions')
assert.equal(ledger.explicitExceptions.length, 3, 'new ledger exclusion count changed')
assert.deepEqual(ledger.invariants, oldLedger.invariants, 'new ledger changed inherited invariants')
assert.equal(ledger.invariants.length, 6, 'new ledger invariant count changed')
const inheritedOnly = structuredClone(ledger)
delete inheritedOnly.verification.boundedParallelHashProbe
delete inheritedOnly.currentParallelHashProbe
assert.deepEqual(inheritedOnly, oldLedger, 'new ledger changed fields beyond the two parallel-hash entries')
for (const key of ['sourceIndexComplete', 'requirementAuditComplete', 'fullAcceptance', 'goalComplete']) {
  assert.equal(ledger[key], false, `inherited ${key} flag changed`)
}

const oldSourcePins = oldLedger.sourcePins.map(row => ({ path: row.path, sha256: row.sha256 }))
const currentSourcePins = checks.sources.map(row => ({ path: row.path, sha256: row.sha256 }))
assert.deepEqual(currentSourcePins, oldSourcePins, 'checked source pins differ from the previous ledger')

const summaryBytes = artifactByPath.get('summary.json')
const summary = parseJson(summaryBytes, 'summary.json')
const evidence = verifyEvidenceArchive(artifactByPath, ledger.verification.boundedParallelHashProbe)
const analyzed = validateOwnersAndRuns(evidence.packed, checksSources, summary, packedJson(evidence.packed, 'runs/limited/measurement.json'))

const entry = ledger.verification.boundedParallelHashProbe
const currentEntry = ledger.currentParallelHashProbe
assert.deepEqual(currentEntry, entry, 'current parallel-hash pointer differs from the verification entry')
assert.equal(entry.state, 'passed-limited-private-cpu-probe-only', 'ledger probe state changed')
assert.equal(entry.sourceHead, checks.sourceHead, 'ledger source head differs from checks')
assert.equal(entry.executionHead, checks.executionHead, 'ledger execution head differs from checks')
assert.deepEqual(entry.inputLedger, { path: reference.path, bytes: oldLedgerBytes.length, sha256: hash(oldLedgerBytes) }, 'ledger input reference differs from saved prior ledger')
assert.deepEqual(entry.report, { path: `${archiveRel}/report.md`, bytes: artifactByPath.get('report.md').length, sha256: hash(artifactByPath.get('report.md')) }, 'ledger report pointer differs from the archived report')
assert.deepEqual(entry.summary, { path: `${archiveRel}/summary.json`, sha256: hash(summaryBytes) }, 'ledger summary pointer differs from the archived summary')
assert.equal(entry.privateBoundaryChecksPassed, 89, 'ledger private boundary-check count changed')
assert.equal(entry.measuredJobs, 8, 'ledger measured job count changed')
assert.equal(entry.measuredFiles, 1024, 'ledger measured file count changed')
assert.equal(entry.measuredSpanBytes, 133730964, 'ledger measured span byte count changed')
assert.equal(entry.samplesPerMethod, 3, 'ledger samples per method changed')
assert.equal(entry.batchesPerSample, 1, 'ledger batches per sample changed')
assert.deepEqual(entry.medians, expectedMedians, 'ledger medians differ from recomputed measurement')
assert.equal(entry.nativeFourToNodeRatio, expectedRatio, 'ledger ratio differs from recomputed measurement')
assert.equal(entry.nativeFourMaximumBatchMs, expectedMaximumNativeFour, 'ledger maximum differs from recomputed measurement')
assert.equal(entry.limitedGatePassed, true, 'ledger limited gate did not pass')
assert.equal(entry.capturedActorRows, analyzed.observedActorRows, 'ledger actor count differs from saved phases')
assert.equal(entry.allPhaseActorsTerminal, true, 'ledger does not mark all phase actors terminal')
assert.equal(entry.allPhaseCleanupPassed, true, 'ledger does not mark all phase cleanup passed')
assert.deepEqual(entry.preservedFailures, [
  'missing SDK standard headers',
  'Node registration macro function-pointer cast',
  'planned1GiB memory guard declined',
], 'ledger preserved failure labels changed')
assert.equal(entry.experimentalCpuNativeAddonLoaded, true, 'ledger prototype addon field changed')
assert.equal(entry.productNativeAddonLoaded, false, 'ledger claims a product native addon')
assert.equal(entry.oneGiBMeasurementComplete, false, 'ledger claims a 1 GiB measurement')
assert.equal(entry.saved64MaximumMs, 735.324, 'ledger saved-menu maximum changed')
for (const key of [
  'productIntegrated', 'productBuilt', 'appLaunched', 'installedAcceptance', 'nativeAcceptance',
  'visualAcceptance', 'providerAcceptance', 'humanAcceptance', 'semanticAcceptance',
  'fullAcceptance', 'sourceIndexComplete', 'requirementAuditComplete', 'goalComplete',
]) assert.equal(entry[key], false, `ledger acceptance flag ${key} changed`)
assert.equal(entry.savedMenuPauseFixed, false, 'ledger claims the saved-menu pause was fixed')
assert.deepEqual(entry.limitations, [
  '128MiB warmed preframed memory-only comparison; not1GiB, filesystem or restoration timing',
  'Same-UID/no-concurrent-writer custody; captured rows are not exhaustive global-process proof',
  'Exact Node/V8 prototype only; full Apple SDK/system dependency provenance and full stage integrity were not established',
], 'ledger limitations changed')
assert.deepEqual(entry.evidence, {
  path: `${archiveRel}/evidence.json.gz`,
  files: 123,
  bytes: artifactByPath.get('evidence.json.gz').length,
  sha256: expectedEvidenceSha,
}, 'ledger evidence pointer differs from the archived evidence')

const reportText = artifactByPath.get('report.md').toString('utf8')
for (const phrase of [
  '# Bounded Parallel Hash Experiment',
  '46.6515 ms to 11.248041 ms',
  '12.6225 ms',
  'planned 1 GiB working-set measurement is unverified',
  'saved-menu restoration maximum remains 735.324 ms',
  'no product integration is approved or implemented',
  '1,024 synthetic files, 133,706,816 file bytes and 133,730,964 framed bytes',
  '0.24110781003826398',
  '89/89 private checks',
  '1,057 source pins',
  '10 captured actor rows',
  '123 files',
]) assert.ok(reportText.includes(phrase), `report does not state ${phrase}`)

console.log(JSON.stringify({
  ok: true,
  archiveArtifacts: artifactByPath.size,
  sourcePinsVerified: checksSources.length,
  priorLedgerReferencesVerified: 1,
  packedEvidenceFilesVerified: evidence.pack.files.length,
  frozenOwnerProofPinSetsVerified: 4,
  capturedActorRowsVerified: analyzed.observedActorRows,
  privateBoundaryRowsPassed: 89,
  limitedJobs: 8,
  measuredFiles: 1024,
  measuredSpanBytes: 133730964,
  previousVerificationsPreserved: 275,
  newVerificationCount: 276,
  oneGiBMeasurementComplete: false,
  productIntegration: false,
  fullGoalComplete: false,
}))
