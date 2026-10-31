import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import { basename, isAbsolute, join, resolve } from 'node:path'
import { gunzipSync } from 'node:zlib'

const reportRelative = '.beads/reports/2026-11-01-raycast-full-parallel-hash-attempt'
const verifierName = 'verify-full-parallel-hash-attempt.mjs'
const repoRoot = resolve(process.argv[2] ?? resolve(import.meta.dirname, '../../..'))
const reportDir = resolve(repoRoot, reportRelative)
const expectedSourceHead = 'e78fb59dd37f3c8fab007af59a57cff6dcfd633f'
const expectedExecutionHead = '01a3564e3194475c54ac5abb683c8837db602184'
const expectedPriorLedgerPath = '.beads/reports/2026-11-01-raycast-parallel-hash/compatibility-ledger.json'
const expectedPriorLedgerSha = 'e2fffde6a3b2b0d81d2aeb12595166004444499ec08655d1f77b22326bcf0867'
const expectedOldProbeOwnerSha = 'a8ac44ae7fa88d2802efaa59b3cee7af6e5c088cb94547e33dbe6134c79bfb4b'
const expectedOwnerSha = 'abc6de82f73bda756bb03045bcc6e073e398f6e864e952c5c1c91508301bab8f'
const expectedModuleSha = '394f999d3b7c0c3873712cfd60fa0288d326d517e5e7f0fc61f49f402635b599'
const expectedNativeSourceSha = '63c98f6e78caaa290209dcd63dfc6fbdb695b602e10bd29aea271d56e5afa5ad'
const expectedMeasurementSourceSha = '409617da63b1332f36bd6479dfd401dcef3f9d2a74b6795e6191e6f2cb608db1'
const expectedEvidenceSha = '0d89e2b5ffd6b690b28d45357ec279c11a6101ff7bff7b9af342e3d1c939f088'
const expectedEvidenceRawSha = '06008945783dac58e6c1a2b6dd91a245ebe3632c295d3675404b651c4920d9a7'
const expectedGibBytes = 1024 ** 3
const expectedMibBytes = 1024 ** 2
const expectedMinimumFree = 512 * expectedMibBytes
const expectedMaxSpanBytes = 64 * 17 * expectedMibBytes

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex')
}

function safeRelativePath(value, label) {
  assert.equal(typeof value, 'string', `${label} must be a string`)
  assert.ok(value.length > 0 && !value.includes('\0'), `${label} must be nonempty and contain no NUL`)
  assert.ok(!isAbsolute(value) && !value.includes('\\'), `${label} must be a relative slash path`)
  const parts = value.split('/')
  assert.ok(parts.every(part => part.length > 0 && part !== '.' && part !== '..'), `${label} must not traverse directories`)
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
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink(), `${label} has a non-directory or symlink component`)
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

function readPinnedFile(root, row, label) {
  assert.ok(Number.isSafeInteger(row.bytes) && row.bytes >= 0, `${label} byte count is invalid`)
  assert.match(row.sha256, /^[0-9a-f]{64}$/, `${label} SHA-256 is invalid`)
  const bytes = readPlainFile(root, row.path, label)
  assert.equal(bytes.length, row.bytes, `${label} byte count changed`)
  assert.equal(sha256(bytes), row.sha256, `${label} SHA-256 changed`)
  return bytes
}

function parseJson(bytes, label) {
  try {
    return JSON.parse(bytes.toString('utf8'))
  } catch (error) {
    throw new Error(`${label} is not valid JSON: ${error.message}`)
  }
}

function walkFiles(root) {
  const files = []
  const directories = []
  function visit(dir, prefix) {
    for (const name of readdirSync(dir)) {
      const absolute = join(dir, name)
      const stat = lstatSync(absolute)
      assert.ok(!stat.isSymbolicLink(), 'report archive contains a symlink')
      const child = prefix ? `${prefix}/${name}` : name
      if (stat.isDirectory()) {
        directories.push(child)
        visit(absolute, child)
      } else {
        assert.ok(stat.isFile(), 'report archive contains a non-regular file')
        files.push(child)
      }
    }
  }
  visit(root, '')
  return { files: files.sort(), directories: directories.sort() }
}

function impliedDirectories(paths) {
  const result = new Set()
  for (const filePath of paths) {
    const parts = filePath.split('/')
    for (let index = 1; index < parts.length; index += 1) result.add(parts.slice(0, index).join('/'))
  }
  return [...result].sort()
}

function assertPin(pin, label) {
  assert.ok(pin && typeof pin === 'object', `${label} pin is missing`)
  assert.equal(typeof pin.path, 'string', `${label} path is missing`)
  assert.ok(Number.isSafeInteger(pin.bytes) && pin.bytes >= 0, `${label} byte count is invalid`)
  assert.match(pin.sha256, /^[0-9a-f]{64}$/, `${label} SHA-256 is invalid`)
}

function comparePinToBytes(pin, bytes, label) {
  assertPin(pin, label)
  assert.equal(pin.bytes, bytes.length, `${label} byte count differs from saved bytes`)
  assert.equal(pin.sha256, sha256(bytes), `${label} SHA-256 differs from saved bytes`)
}

function validatePackedEvidence(artifacts) {
  const gzipBytes = artifacts.get('evidence.json.gz')
  const receiptBytes = artifacts.get('evidence-receipt.json')
  const configBytes = artifacts.get('pack-config.json')
  const packScriptBytes = artifacts.get('pack-evidence.mjs')
  assert.ok(gzipBytes && receiptBytes && configBytes && packScriptBytes, 'packed evidence support files are missing')
  assert.equal(sha256(gzipBytes), expectedEvidenceSha, 'full-attempt evidence gzip pin changed')

  const receipt = parseJson(receiptBytes, 'evidence receipt')
  assert.equal(receipt.schemaVersion, 1, 'evidence receipt schema changed')
  assert.equal(receipt.fileCount, 92, 'evidence entry count changed')
  assert.equal(receipt.rawBytes, 7745577, 'evidence raw byte count changed')
  assert.equal(receipt.rawSha256, expectedEvidenceRawSha, 'evidence raw hash changed')
  assert.equal(receipt.gzipBytes, 1249204, 'evidence gzip byte count changed')
  assert.equal(receipt.gzipSha256, expectedEvidenceSha, 'evidence gzip hash changed')
  assert.equal(receipt.checksPassed, true, 'evidence packing receipt did not pass')
  assert.equal(receipt.scope, 'Saved evidence only; no process/native/app execution', 'evidence scope changed')
  assert.equal(receipt.configPin, sha256(configBytes), 'evidence configuration pin differs from archived config')
  assert.equal(receipt.scriptPin, sha256(packScriptBytes), 'evidence packer pin differs from archived packer')

  const raw = gunzipSync(gzipBytes, { maxOutputLength: 16 * 1024 * 1024 })
  assert.equal(raw.length, receipt.rawBytes, 'decompressed evidence byte count changed')
  assert.equal(sha256(raw), receipt.rawSha256, 'decompressed evidence hash changed')
  const container = parseJson(raw, 'decompressed evidence')
  assert.equal(container.schemaVersion, 1, 'packed evidence schema changed')
  assert.equal(container.scope, receipt.scope, 'packed evidence scope differs from receipt')
  assert.ok(Array.isArray(container.files) && container.files.length === 92, 'packed evidence files are incomplete')
  assert.ok(Array.isArray(receipt.entries) && receipt.entries.length === container.files.length, 'receipt index length changed')

  const byName = new Map()
  const byOrigin = new Map()
  for (let index = 0; index < container.files.length; index += 1) {
    const row = container.files[index]
    safeRelativePath(row.name, 'evidence logical name')
    assert.ok(!byName.has(row.name), 'evidence logical names are duplicated')
    assert.equal(typeof row.originPath, 'string', 'evidence origin metadata is missing')
    assert.ok(isAbsolute(row.originPath) && resolve(row.originPath) === row.originPath, 'evidence origin metadata is not a normalized absolute string')
    assert.ok(!byOrigin.has(row.originPath), 'evidence origin metadata is duplicated')
    assert.ok(Number.isSafeInteger(row.bytes) && row.bytes >= 0, 'evidence byte count is invalid')
    assert.match(row.sha256, /^[0-9a-f]{64}$/, 'evidence SHA-256 is invalid')
    assert.ok(Number.isSafeInteger(row.mode) && row.mode >= 0, 'evidence mode is invalid')
    assert.equal(typeof row.base64, 'string', 'evidence payload is missing')
    const bytes = Buffer.from(row.base64, 'base64')
    assert.equal(bytes.toString('base64'), row.base64, 'evidence base64 is not canonical')
    comparePinToBytes({ path: row.name, bytes: row.bytes, sha256: row.sha256 }, bytes, `packed ${row.name}`)
    const indexRow = receipt.entries[index]
    assert.equal(indexRow.name, row.name, 'receipt logical index differs from packed data')
    assert.equal(indexRow.originPath, row.originPath, 'receipt origin index differs from packed data')
    assert.equal(indexRow.bytes, row.bytes, 'receipt byte index differs from packed data')
    assert.equal(indexRow.sha256, row.sha256, 'receipt SHA-256 index differs from packed data')
    assert.equal(indexRow.mode, row.mode, 'receipt mode index differs from packed data')
    byName.set(row.name, { ...row, bytes })
    byOrigin.set(row.originPath, { ...row, bytes })
  }

  const packedConfig = byName.get('preparation/parallel-hash-full-pack-config.json')
  const packedScript = byName.get('preparation/parallel-hash-pack-evidence.mjs')
  assert.ok(packedConfig && packedScript, 'pack configuration or packer is absent from evidence')
  assert.ok(packedConfig.bytes.equals(configBytes), 'archive pack config differs from the packed config copy')
  assert.ok(packedScript.bytes.equals(packScriptBytes), 'archive packer differs from the packed packer copy')

  const config = parseJson(packedConfig.bytes, 'packed evidence configuration')
  assert.ok(Array.isArray(config.roots) && config.roots.length === 2, 'configured evidence roots changed')
  assert.deepEqual(config.roots.map(root => root.id), ['attempt3', 'full'], 'evidence root identifiers changed')
  assert.ok(Array.isArray(config.extras), 'configured evidence extras are missing')
  const expectedNames = []
  for (const rootRecord of config.roots) {
    assert.ok(isAbsolute(rootRecord.path) && resolve(rootRecord.path) === rootRecord.path, 'configured root path is not normalized metadata')
    const ownerRecord = parseJson(byName.get(`runs/${rootRecord.id}/owner.json`).bytes, `${rootRecord.id} owner`)
    assert.equal(ownerRecord.root, rootRecord.path, `${rootRecord.id} root metadata differs from owner`)
    assert.equal(sha256(byName.get(`runs/${rootRecord.id}/owner.json`).bytes), rootRecord.ownerSha256, `${rootRecord.id} owner hash differs from config`)
    assert.ok(Array.isArray(rootRecord.topEntries), `${rootRecord.id} configured entries are missing`)
    for (const topEntry of rootRecord.topEntries) {
      assert.equal(typeof topEntry, 'string', `${rootRecord.id} configured entry is invalid`)
      assert.ok(topEntry.length > 0 && !topEntry.includes('/') && !topEntry.includes('\\') && topEntry !== '.' && topEntry !== '..', `${rootRecord.id} configured entry is unsafe`)
      if (topEntry === 'frozen') {
        assert.ok(Array.isArray(ownerRecord.frozenProofPins), `${rootRecord.id} frozen proof pins are missing`)
        const frozenNames = ownerRecord.frozenProofPins.map(pin => basename(pin.path))
        assert.equal(new Set(frozenNames).size, frozenNames.length, `${rootRecord.id} frozen names are duplicated`)
        for (const frozenName of frozenNames) expectedNames.push(`runs/${rootRecord.id}/frozen/${frozenName}`)
      } else {
        expectedNames.push(`runs/${rootRecord.id}/${topEntry}`)
      }
    }
  }
  for (const extra of config.extras) {
    assert.ok(extra && typeof extra.name === 'string' && typeof extra.path === 'string', 'configured extra is malformed')
    safeRelativePath(extra.name, 'configured extra logical name')
    assert.ok(isAbsolute(extra.path) && resolve(extra.path) === extra.path, 'configured extra origin is not normalized metadata')
    assert.equal(extra.name, `preparation/${basename(extra.path)}`, 'configured extra name no longer binds to its source basename')
    expectedNames.push(extra.name)
  }
  assert.deepEqual(container.files.map(row => row.name), expectedNames, 'evidence file index differs from configured roots and extras')

  for (const rootRecord of config.roots) {
    const owner = parseJson(byName.get(`runs/${rootRecord.id}/owner.json`).bytes, `${rootRecord.id} owner`)
    for (const topEntry of rootRecord.topEntries) {
      if (topEntry === 'frozen') {
        for (const pin of owner.frozenProofPins) {
          const prefix = owner.root.endsWith('/') ? `${owner.root}frozen/` : `${owner.root}/frozen/`
          assert.ok(pin.path.startsWith(prefix), `${rootRecord.id} frozen pin is outside its owner root`)
          const name = `runs/${rootRecord.id}/frozen/${pin.path.slice(prefix.length)}`
          const row = byName.get(name)
          assert.ok(row, `${rootRecord.id} frozen pin is absent from evidence`)
          assert.equal(row.originPath, pin.path, `${rootRecord.id} frozen origin mapping changed`)
          comparePinToBytes(pin, row.bytes, `${rootRecord.id} frozen pin`)
          if (Number.isInteger(pin.mode)) assert.equal(row.mode, pin.mode & 0o777, `${rootRecord.id} frozen mode changed`)
        }
      } else {
        const name = `runs/${rootRecord.id}/${topEntry}`
        const row = byName.get(name)
        assert.ok(row, `${rootRecord.id} configured file is absent`)
        assert.equal(row.originPath, join(rootRecord.path, topEntry), `${rootRecord.id} root entry origin mapping changed`)
      }
    }
  }
  for (const extra of config.extras) {
    const row = byName.get(extra.name)
    assert.ok(row, 'configured extra is absent from evidence')
    assert.equal(row.originPath, extra.path, 'configured extra origin mapping changed')
  }

  return { receipt, raw, container, byName, byOrigin, config }
}

function packedJson(evidence, name) {
  const row = evidence.byName.get(name)
  assert.ok(row, `evidence is missing ${name}`)
  return parseJson(row.bytes, `packed ${name}`)
}

function assertMappedOwnerPin(evidence, pin, label) {
  assertPin(pin, label)
  const row = evidence.byOrigin.get(pin.path)
  assert.ok(row, `${label} has no matching archived origin`)
  comparePinToBytes(pin, row.bytes, label)
  if (Number.isInteger(pin.mode)) assert.equal(row.mode, pin.mode & 0o777, `${label} mode differs from the archived origin`)
  return row
}

function checkSourcePins(repoRootPath, checksSourcePins, previousLedger) {
  assert.ok(Array.isArray(checksSourcePins) && checksSourcePins.length === 1057, 'checks source pin count changed')
  assert.deepEqual(checksSourcePins, previousLedger.sourcePins, 'checks source pins differ from the referenced ledger')
  assert.equal(new Set(checksSourcePins.map(row => row.path)).size, checksSourcePins.length, 'source pin paths are duplicated')
  for (const pin of checksSourcePins) {
    safeRelativePath(pin.path, 'source pin path')
    assert.match(pin.sha256, /^[0-9a-f]{64}$/, 'source pin hash is invalid')
    const bytes = readPlainFile(repoRootPath, pin.path, `source ${pin.path}`)
    assert.equal(sha256(bytes), pin.sha256, `source pin changed: ${pin.path}`)
  }
}

function validateResources(decision, preOwner, measurement) {
  const resource = decision.measurement.resources
  assert.equal(resource.minimumAvailableBytes, 4 * expectedGibBytes, 'available-memory floor changed')
  assert.equal(resource.minimumUnusedFreeBytes, expectedMinimumFree, 'free-memory floor changed')
  assert.equal(resource.minimumTotalBytes, 8 * expectedGibBytes, 'total-memory floor changed')
  assert.equal(resource.minimumNonzeroConstraintBytes, 4 * expectedGibBytes, 'constrained-memory floor changed')
  assert.equal(resource.maximumRssBytes, 2 * expectedGibBytes, 'RSS cap changed')
  assert.equal(decision.measurement.maxCorpusFileBytes, expectedGibBytes, 'file-byte cap changed')
  assert.equal(decision.measurement.maxCorpusSpanBytes, expectedMaxSpanBytes, 'span-byte cap changed')
  assert.deepEqual(measurement.resourceCaps, {
    minimumAvailableBytes: resource.minimumAvailableBytes,
    minimumUnusedFreeBytes: resource.minimumUnusedFreeBytes,
    minimumTotalBytes: resource.minimumTotalBytes,
    minimumNonzeroConstraintBytes: resource.minimumNonzeroConstraintBytes,
    maximumRssBytes: resource.maximumRssBytes,
    maxCorpusFileBytes: decision.measurement.maxCorpusFileBytes,
    maxCorpusSpanBytes: decision.measurement.maxCorpusSpanBytes,
  }, 'measurement resource policy differs from decision')

  assert.equal(preOwner.stage, 'before-owner-creation', 'pre-owner resource stage changed')
  assert.equal(preOwner.passed, true, 'pre-owner resource check did not pass')
  assert.deepEqual(preOwner.issues, [], 'pre-owner resource check recorded issues')
  assert.equal(preOwner.availableMemory, 24552374272, 'pre-owner available-memory reading changed')
  assert.equal(preOwner.freeMemory, 965705728, 'pre-owner free-memory reading changed')
  assert.equal(preOwner.totalMemory, 68719476736, 'pre-owner total-memory reading changed')
  assert.equal(preOwner.rss, 399540224, 'pre-owner RSS reading changed')
  assert.equal(preOwner.constrainedMemory, 0, 'pre-owner constrained-memory reading changed')
  assert.equal(preOwner.constrainedMemoryState, 'unknown-zero', 'pre-owner constrained-memory interpretation changed')
  for (const key of ['availableMemory', 'totalMemory']) assert.ok(preOwner[key] >= resource[key === 'availableMemory' ? 'minimumAvailableBytes' : 'minimumTotalBytes'], `pre-owner ${key} floor failed`)
  assert.ok(preOwner.freeMemory >= resource.minimumUnusedFreeBytes, 'pre-owner free-memory floor failed')
  assert.ok(preOwner.rss <= resource.maximumRssBytes, 'pre-owner RSS cap failed')

  const expectedSnapshots = [
    { stage: 'before-allocation', available: 24844746752, free: 1335672832, total: 68719476736, rss: 451608576 },
    { stage: 'after-fixture', available: 24844746752, free: 1335672832, total: 68719476736, rss: 1523548160 },
    { stage: 'after-parity', available: 24634556416, free: 85245952, total: 68719476736, rss: 1523679232 },
  ]
  assert.equal(measurement.resourceSnapshots.length, expectedSnapshots.length, 'resource snapshot count changed')
  for (let index = 0; index < expectedSnapshots.length; index += 1) {
    const snapshot = measurement.resourceSnapshots[index]
    const expected = expectedSnapshots[index]
    assert.equal(snapshot.stage, expected.stage, 'resource snapshot order changed')
    assert.equal(snapshot.availableMemory, expected.available, `${expected.stage} available-memory reading changed`)
    assert.equal(snapshot.freeMemory, expected.free, `${expected.stage} free-memory reading changed`)
    assert.equal(snapshot.totalMemory, expected.total, `${expected.stage} total-memory reading changed`)
    assert.equal(snapshot.memoryUsage?.rss, expected.rss, `${expected.stage} RSS reading changed`)
    assert.equal(snapshot.constrainedMemory, 0, `${expected.stage} constrained-memory reading changed`)
    assert.equal(snapshot.constrainedMemoryState, 'unknown-zero', `${expected.stage} constrained-memory interpretation changed`)
    assert.deepEqual(snapshot.issues, [], `${expected.stage} resource snapshot recorded issues`)
    assert.ok(snapshot.availableMemory >= resource.minimumAvailableBytes, `${expected.stage} available-memory floor failed`)
    assert.ok(snapshot.totalMemory >= resource.minimumTotalBytes, `${expected.stage} total-memory floor failed`)
    assert.ok(snapshot.memoryUsage.rss <= resource.maximumRssBytes, `${expected.stage} RSS cap failed`)
    if (index < expectedSnapshots.length - 1) assert.ok(snapshot.freeMemory >= resource.minimumUnusedFreeBytes, `${expected.stage} free-memory floor failed`)
    else assert.ok(snapshot.freeMemory < resource.minimumUnusedFreeBytes, 'after-parity did not cross the configured free-memory floor')
  }
  assert.equal(measurement.resourceSnapshots.at(-1).freeMemory, 85245952, 'after-parity free-memory value changed')
  return resource
}

function validateMeasurement(measurement, decision, resource) {
  assert.equal(measurement.checksPassed, false, 'declined measurement claims all checks passed')
  assert.equal(measurement.complete, false, 'declined measurement claims completeness')
  assert.equal(measurement.materialGain, false, 'declined measurement claims material gain')
  assert.equal(measurement.oneGiBWorkingSetMeasured, false, 'declined measurement claims a completed 1 GiB measurement')
  assert.equal(measurement.productIntegration, false, 'measurement claims product integration')
  assert.equal(measurement.fullGoalComplete, false, 'measurement claims full goal completion')
  assert.equal(measurement.existingSaved64MaximumMs, 735.324, 'saved-menu maximum changed')
  assert.deepEqual(measurement.samples, [], 'measurement unexpectedly contains timed samples')
  assert.equal(Object.hasOwn(measurement, 'medians'), false, 'declined measurement unexpectedly has medians')
  assert.equal(measurement.errors.length, 2, 'resource refusal error count changed')
  assert.deepEqual(measurement.errors.map(error => error.stage), ['after-parity', 'measurement'], 'resource refusal error stages changed')
  for (const error of measurement.errors) {
    assert.equal(error.name, 'AssertionError', 'resource refusal error type changed')
    assert.equal(error.message, 'after-parity: free memory below 512 MiB', 'resource refusal message changed')
  }
  assert.equal(measurement.resourceSnapshots.length, 3, 'a timed-method resource stage was unexpectedly recorded')
  assert.equal(measurement.reusedBoundaryChecks, 89, 'reused boundary-check count changed')

  assert.equal(decision.measurement.jobs, 64, 'planned job count changed')
  assert.equal(decision.measurement.batchJobs, 8, 'planned batch job count changed')
  assert.equal(decision.measurement.batches, 8, 'planned batch count changed')
  assert.equal(decision.measurement.samples, 3, 'planned sample count changed')
  assert.deepEqual(decision.measurement.methods, ['node-openssl', 'native-1', 'native-4'], 'planned methods changed')
  assert.equal(decision.measurement.materialGainThreshold.nativeFourMedianAtMostFractionOfNode, 0.6, 'planned speedup threshold changed')
  assert.equal(decision.measurement.materialGainThreshold.everyNativeFourSampleFasterThanNode, true, 'planned paired-sample gate changed')
  assert.equal(decision.measurement.materialGainThreshold.maximumNativeFourBatchMs, 50, 'planned maximum-batch gate changed')

  assert.equal(measurement.summary.jobCount, 64, 'prepared job count changed')
  assert.equal(measurement.summary.fileCountPerJob, 128, 'prepared per-job file count changed')
  assert.equal(measurement.summary.totalFileCount, 8192, 'prepared file count changed')
  assert.equal(measurement.summary.aggregateFileBytes, 1069661386, 'prepared file-byte total changed')
  assert.equal(measurement.summary.aggregateSpanBytes, 1069854570, 'prepared framed-span total changed')
  assert.equal(measurement.summary.perJob.length, 64, 'prepared per-job rows are incomplete')
  assert.deepEqual(measurement.framingDistribution, { ordinary: 32, executable: 32 }, 'prepared framing counts changed')
  assert.equal(measurement.expected.length, 64, 'reference-parity digest count changed')
  assert.equal(new Set(measurement.expected).size, 64, 'reference-parity digests are not unique')
  assert.ok(measurement.expected.every(value => /^[0-9a-f]{64}$/.test(value)), 'reference-parity digest format changed')

  let fileBytes = 0
  let spanBytes = 0
  for (let index = 0; index < measurement.summary.perJob.length; index += 1) {
    const job = measurement.summary.perJob[index]
    assert.equal(job.index, index, 'prepared job ordering changed')
    assert.equal(job.fileCount, 128, 'prepared job file count changed')
    assert.equal(job.spanCount, index % 2 === 1 ? 385 : 256, 'prepared job span count changed')
    assert.ok(job.fileBytes <= 16 * expectedMibBytes, 'prepared job exceeds per-job file-byte bound')
    fileBytes += job.fileBytes
    spanBytes += job.spanBytes
  }
  assert.equal(fileBytes, measurement.summary.aggregateFileBytes, 'prepared file-byte sum does not reconcile')
  assert.equal(spanBytes, measurement.summary.aggregateSpanBytes, 'prepared span-byte sum does not reconcile')
  assert.ok(fileBytes <= decision.measurement.maxCorpusFileBytes, 'prepared corpus exceeds the configured file-byte cap')
  assert.ok(spanBytes <= decision.measurement.maxCorpusSpanBytes, 'prepared corpus exceeds the configured span-byte cap')
  return { fileBytes, spanBytes }
}

function validateControlChecks(controlReceipt, packedScriptBytes, measurementSourceBytes) {
  assert.equal(controlReceipt.scope, 'Small synthetic control-flow checks only; all workload/native/resource/digest/clock imports stubbed; no large corpus or addon', 'control receipt scope changed')
  assert.equal(controlReceipt.result?.exit_code, 0, 'control-flow command did not exit successfully')
  const result = parseJson(Buffer.from(controlReceipt.result.output, 'utf8'), 'control-flow result output')
  assert.equal(result.label, 'CONTROL-FLOW ONLY; not native, parity, benchmark, or resource proof', 'control-flow-only label changed')
  assert.equal(result.sourceSha256, sha256(measurementSourceBytes), 'control harness source pin differs from saved measurement source')
  assert.equal(result.controlPayloadBytes, 65, 'control fixture payload byte count changed')
  assert.ok(Array.isArray(result.scenarios) && result.scenarios.length === 8, 'control scenario count changed')
  const selected = result.scenarios.map(row => ({
    mode: row.mode,
    checksPassed: row.checksPassed,
    complete: row.complete,
    materialGain: row.materialGain,
    samples: row.samples,
    batches: row.batches,
    errorCount: row.errorCount,
    checkpointCount: row.checkpointCount,
    terminalCheckpoint: row.terminalCheckpoint,
  }))
  assert.deepEqual(selected, [
    { mode: 'preallocation-floor-refusal', checksPassed: false, complete: false, materialGain: false, samples: 0, batches: 0, errorCount: 1, checkpointCount: 1, terminalCheckpoint: 'terminal' },
    { mode: 'postfixture-rss-refusal', checksPassed: false, complete: false, materialGain: false, samples: 0, batches: 0, errorCount: 1, checkpointCount: 2, terminalCheckpoint: 'terminal' },
    { mode: 'parity-mismatch', checksPassed: false, complete: false, materialGain: false, samples: 0, batches: 0, errorCount: 1, checkpointCount: 4, terminalCheckpoint: 'terminal' },
    { mode: 'native-failure', checksPassed: false, complete: false, materialGain: false, samples: 2, batches: 12, errorCount: 1, checkpointCount: 20, terminalCheckpoint: 'terminal' },
    { mode: 'after-method-resource-failure', checksPassed: false, complete: false, materialGain: false, samples: 1, batches: 8, errorCount: 2, checkpointCount: 14, terminalCheckpoint: 'terminal' },
    { mode: 'complete', checksPassed: true, complete: true, materialGain: true, samples: 9, batches: 72, errorCount: 0, checkpointCount: 94, terminalCheckpoint: 'terminal' },
    { mode: 'checkpoint-failure', checksPassed: false, complete: false, materialGain: false, samples: 1, batches: 1, errorCount: 1, checkpointCount: 6, terminalCheckpoint: 'terminal' },
    { mode: 'terminal-checkpoint-failure', checksPassed: false, complete: false, materialGain: false, samples: 9, batches: 72, errorCount: 1, checkpointCount: 94, terminalCheckpoint: 'terminal' },
  ], 'control-flow scenario results changed')
  assert.ok(packedScriptBytes.length > 0, 'control-flow script is missing')
  return result
}

function validateSavedExecutions(artifacts, evidence, summary, owner, measurement) {
  const creation = parseJson(artifacts.get('create-owner-execution.json'), 'owner creation execution receipt')
  assert.equal(creation.result?.exit_code, 0, 'owner creation command did not exit successfully')
  const locator = parseJson(Buffer.from(creation.result.output, 'utf8'), 'owner creation output')
  assert.equal(locator.ownerPin?.sha256, expectedOwnerSha, 'owner creation output hash differs from archived owner')
  assert.equal(locator.moduleSha256, expectedModuleSha, 'owner creation output module hash changed')
  assert.equal(locator.root, owner.root, 'owner creation output root differs from saved owner data')

  const measureExecution = parseJson(artifacts.get('measure-execution.json'), 'measure execution receipt')
  assert.ok(Array.isArray(measureExecution.chunks) && measureExecution.chunks.length === 2, 'measure execution chunk count changed')
  assert.equal(measureExecution.chunks[1].exit_code, 1, 'supervised measurement terminal code changed')
  const terminalOutput = parseJson(Buffer.from(measureExecution.chunks[1].output, 'utf8'), 'measure execution terminal output')
  assert.equal(terminalOutput.phase, 'terminal', 'measure execution did not record a terminal receipt')
  assert.deepEqual(terminalOutput.terminal, { code: 1, signal: null }, 'measure execution terminal status changed')
  assert.equal(terminalOutput.processCleanupPassed, true, 'measure execution cleanup record changed')
  assert.equal(terminalOutput.cleanupPassed, true, 'measure execution final cleanup record changed')
  assert.equal(terminalOutput.tmpCleanup?.removed, true, 'measure execution temporary-root cleanup record changed')

  const analysisExecution = parseJson(artifacts.get('analysis-execution.json'), 'saved analysis execution receipt')
  assert.equal(analysisExecution.result?.exit_code, 0, 'saved analysis command did not exit successfully')
  const analyzed = parseJson(Buffer.from(analysisExecution.result.output, 'utf8'), 'saved analysis output')
  assert.deepEqual(analyzed, summary, 'saved analysis output differs from archived summary')
  assert.equal(analyzed.rootOwnerSha256, expectedOwnerSha, 'saved analysis output owner hash changed')
  assert.equal(analyzed.measurementSha256, sha256(evidence.byName.get('runs/full/measurement.json').bytes), 'saved analysis measurement hash changed')

  const packExecution = parseJson(artifacts.get('pack-execution.json'), 'evidence pack execution receipt')
  assert.equal(packExecution.result?.exit_code, 0, 'evidence pack command did not exit successfully')
  const packed = parseJson(Buffer.from(packExecution.result.output, 'utf8'), 'evidence pack execution output')
  assert.equal(packed.fileCount, 92, 'evidence pack execution file count changed')
  assert.equal(packed.rawBytes, 7745577, 'evidence pack execution raw size changed')
  assert.equal(packed.gzipBytes, 1249204, 'evidence pack execution gzip size changed')
  assert.equal(packed.gzipSha256, expectedEvidenceSha, 'evidence pack execution hash changed')
  assert.equal(packed.scope, 'Saved evidence only; no process/native/app execution', 'evidence pack execution scope changed')

  const controlReceipt = parseJson(artifacts.get('control-checks-result.json'), 'control-flow execution receipt')
  const controlScriptBytes = artifacts.get('control-checks.mjs')
  const measurementSourceBytes = evidence.byName.get('runs/full/frozen/parallel-hash-full-measure.mjs')?.bytes
  assert.ok(measurementSourceBytes, 'frozen full measurement source is missing')
  const control = validateControlChecks(controlReceipt, controlScriptBytes, measurementSourceBytes)
  assert.equal(control.controlPayloadBytes, 65, 'control-flow payload is not a small stub fixture')
  assert.equal(measurement.samples.length, 0, 'saved full run unexpectedly includes timing rows')
}

assertPlainRoot(repoRoot, 'repository root')
assertPlainRoot(reportDir, 'report archive root')
assert.equal(resolve(repoRoot, reportRelative), reportDir, 'report archive path is not canonical')
assertPlainDirectoryPath(repoRoot, reportRelative, 'report archive path')
assert.equal(resolve(import.meta.dirname), reportDir, 'verifier must be run from its archived report directory')

const checksBytes = readPlainFile(reportDir, 'checks.json', 'checks.json')
const checks = parseJson(checksBytes, 'checks.json')
assert.equal(checks.schemaVersion, 1, 'checks schema changed')
assert.equal(checks.scope, 'Saved artifact/source verification only; full-size attempt declined before timing', 'checks scope changed')
assert.deepEqual(Object.keys(checks).sort(), [
  'artifacts', 'exclusions', 'fullGoalComplete', 'groups', 'inheritedVerificationCount', 'invariants',
  'members', 'oneGiBMeasurementComplete', 'references', 'savedMenuPauseFixed', 'schemaVersion', 'scope',
  'sourcePins', 'verificationCount',
].sort(), 'checks fields changed')
assert.equal(checks.groups, 37, 'checks group count changed')
assert.equal(checks.members, 131, 'checks member count changed')
assert.equal(checks.exclusions, 3, 'checks exclusion count changed')
assert.equal(checks.invariants, 6, 'checks invariant count changed')
assert.equal(checks.inheritedVerificationCount, 276, 'inherited verification count changed')
assert.equal(checks.verificationCount, 277, 'new verification count changed')
assert.equal(checks.oneGiBMeasurementComplete, false, 'checks claim a completed 1 GiB measurement')
assert.equal(checks.savedMenuPauseFixed, false, 'checks claim the saved-menu pause is fixed')
assert.equal(checks.fullGoalComplete, false, 'checks claim full goal completion')
assert.ok(Array.isArray(checks.artifacts) && checks.artifacts.length === 25, 'checks artifact count changed')
assert.ok(Array.isArray(checks.references) && checks.references.length === 1, 'checks reference count changed')
assert.ok(Array.isArray(checks.sourcePins) && checks.sourcePins.length === 1057, 'checks source pin count changed')

const expectedArtifactPaths = [
  'report.md', 'measurement.json', 'driver-receipt.json', 'supervisor-receipt.json', 'summary.json',
  'decision.json', 'pre-owner-resources.json', 'control-checks.mjs', 'control-checks-result.json',
  'memory-pre-review.md', 'measure-pre-review.md', 'launch-pre-review.md', 'post-review.md',
  'evidence.json.gz', 'evidence-receipt.json', 'pack-config.json', 'pack-execution.json',
  'analysis-execution.json', 'create-owner-execution.json', 'measure-execution.json', 'analyze-saved.mjs',
  'pack-evidence.mjs', 'assemble-report.mjs', verifierName, 'compatibility-ledger.json',
].sort()
const artifactBytes = new Map()
for (const row of checks.artifacts) {
  safeRelativePath(row.path, 'artifact path')
  assert.ok(!artifactBytes.has(row.path), 'artifact paths are duplicated')
  const bytes = readPinnedFile(reportDir, row, `artifact ${row.path}`)
  artifactBytes.set(row.path, bytes)
}
assert.deepEqual([...artifactBytes.keys()].sort(), expectedArtifactPaths, 'archive artifact set changed')
assert.ok(artifactBytes.has(verifierName), 'verifier does not pin itself')
const expectedFiles = [...expectedArtifactPaths, 'checks.json'].sort()
const tree = walkFiles(reportDir)
assert.deepEqual(tree.files, expectedFiles, 'archive contains missing or unlisted files')
assert.deepEqual(tree.directories, impliedDirectories(expectedFiles), 'archive contains unexpected directories')

const priorReference = checks.references[0]
assert.deepEqual(priorReference, {
  path: expectedPriorLedgerPath,
  bytes: priorReference.bytes,
  sha256: expectedPriorLedgerSha,
}, 'previous ledger reference changed')
const previousLedgerBytes = readPinnedFile(repoRoot, priorReference, 'previous parallel-hash compatibility ledger')
assert.equal(sha256(previousLedgerBytes), expectedPriorLedgerSha, 'previous ledger SHA-256 changed')
const previousLedger = parseJson(previousLedgerBytes, 'previous parallel-hash compatibility ledger')
assert.equal(Object.keys(previousLedger.verification).length, 276, 'previous ledger verification count changed')
assert.deepEqual(checks.sourcePins, previousLedger.sourcePins, 'checks source pins differ from previous ledger')
assert.equal(previousLedger.sourcePins.length, 1057, 'previous ledger source pin count changed')
checkSourcePins(repoRoot, checks.sourcePins, previousLedger)

const ledgerBytes = artifactBytes.get('compatibility-ledger.json')
const ledger = parseJson(ledgerBytes, 'new compatibility ledger')
assert.equal(Object.keys(ledger.verification).length, 277, 'new ledger verification count changed')
assert.equal(Object.hasOwn(previousLedger.verification, 'boundedFullParallelHashAttempt'), false, 'previous ledger already has the new attempt')
assert.equal(Object.hasOwn(previousLedger, 'currentFullParallelHashAttempt'), false, 'previous ledger already has the new current-attempt pointer')
assert.deepEqual(ledger.sourcePins, previousLedger.sourcePins, 'new ledger changed inherited source pins')
assert.deepEqual(ledger.requirements, previousLedger.requirements, 'new ledger changed inherited requirement groups')
assert.deepEqual(ledger.explicitExceptions, previousLedger.explicitExceptions, 'new ledger changed inherited exclusions')
assert.deepEqual(ledger.invariants, previousLedger.invariants, 'new ledger changed inherited invariants')
assert.equal(ledger.requirements.length, 37, 'ledger requirement group count changed')
assert.equal(ledger.requirements.reduce((sum, row) => sum + row.members.length, 0), 131, 'ledger requirement member count changed')
assert.equal(ledger.explicitExceptions.length, 3, 'ledger exclusion count changed')
assert.equal(ledger.invariants.length, 6, 'ledger invariant count changed')
const inheritedLedger = structuredClone(ledger)
delete inheritedLedger.verification.boundedFullParallelHashAttempt
delete inheritedLedger.currentFullParallelHashAttempt
assert.deepEqual(inheritedLedger, previousLedger, 'new ledger changed fields beyond the full-attempt entries')

const evidence = validatePackedEvidence(artifactBytes)
const attempt3OwnerBytes = evidence.byName.get('runs/attempt3/owner.json')?.bytes
const fullOwnerBytes = evidence.byName.get('runs/full/owner.json')?.bytes
assert.ok(attempt3OwnerBytes && fullOwnerBytes, 'evidence owner records are missing')
const attempt3Owner = parseJson(attempt3OwnerBytes, 'reused 89-check owner')
const owner = parseJson(fullOwnerBytes, 'full-attempt owner')
assert.equal(sha256(attempt3OwnerBytes), expectedOldProbeOwnerSha, 'reused owner hash changed')
assert.equal(sha256(fullOwnerBytes), expectedOwnerSha, 'full-attempt owner hash changed')
assert.equal(owner.sourceHead, expectedSourceHead, 'full-attempt source head changed')
assert.equal(owner.head, expectedExecutionHead, 'full-attempt execution head changed')
assert.deepEqual(owner.sources, attempt3Owner.sources, 'full-attempt owner changed inherited source pins')
assert.deepEqual(owner.dist, attempt3Owner.dist, 'full-attempt owner changed inherited distribution pins')
assert.deepEqual(owner.headers, attempt3Owner.headers, 'full-attempt owner changed inherited Node header pins')
assert.deepEqual(owner.cppHeaders, attempt3Owner.cppHeaders, 'full-attempt owner changed inherited C++ header pins')
assert.deepEqual(owner.nodePin, attempt3Owner.nodePin, 'full-attempt owner changed the reused Node pin')
assert.deepEqual(owner.supportPins, attempt3Owner.supportPins, 'full-attempt owner changed inherited support pins')
assert.deepEqual(owner.sdkLinks, attempt3Owner.sdkLinks, 'full-attempt owner changed inherited SDK link records')
assert.equal(owner.sources.length, 1057, 'full-attempt owner source pin count changed')
assert.equal(owner.dist.length, 225, 'full-attempt owner distribution count changed')
assert.equal(owner.headers.length, 3428, 'full-attempt owner Node header count changed')
assert.equal(owner.cppHeaders.length, 1774, 'full-attempt owner C++ header count changed')
assert.equal(owner.modulePin.bytes, 80784, 'full-attempt module byte count changed')
assert.equal(owner.modulePin.sha256, expectedModuleSha, 'full-attempt module hash changed')

for (const pin of owner.proofPins) assertMappedOwnerPin(evidence, pin, 'full-attempt proof pin')
for (const pin of owner.reusePins) assertMappedOwnerPin(evidence, pin, 'reused-owner evidence pin')
assert.equal(owner.proofPins.length, 19, 'full-attempt original proof pin count changed')
assert.equal(owner.reusePins.length, 12, 'reused-owner pin count changed')
assert.equal(owner.frozenProofPins.length, 19, 'full-attempt frozen proof pin count changed')
const fullModuleRow = evidence.byName.get('runs/full/parallel-hash.node')
assert.ok(fullModuleRow, 'full-attempt module copy is missing')
assert.equal(fullModuleRow.originPath, owner.modulePin.path, 'full-attempt module path mapping changed')
comparePinToBytes(owner.modulePin, fullModuleRow.bytes, 'full-attempt module pin')
assert.equal(fullModuleRow.mode, owner.modulePin.mode & 0o777, 'full-attempt module mode changed')

assert.equal(owner.reuse.ownerSha256, expectedOldProbeOwnerSha, 'full owner reused a different earlier owner')
assert.equal(owner.reuse.root, attempt3Owner.root, 'full owner reuse root differs from archived earlier owner')
assert.equal(owner.reuse.executionHead, attempt3Owner.head, 'full owner reuse execution head changed')
assert.equal(owner.reuse.moduleSha256, expectedModuleSha, 'full owner reused a different native module')
assert.equal(owner.reuse.nativeSourceSha256, expectedNativeSourceSha, 'full owner reused a different native source')
assert.equal(owner.reuse.boundaryChecksPassed, 89, 'full owner reused a different boundary-check result')
const oldLocator = packedJson(evidence, 'preparation/parallel-hash-root-v3.json')
assert.equal(oldLocator.root, attempt3Owner.root, 'reused-owner locator root changed')
assert.equal(oldLocator.ownerPin.sha256, expectedOldProbeOwnerSha, 'reused-owner locator pin changed')
const oldChecks = packedJson(evidence, 'runs/attempt3/small-checks.json')
assert.deepEqual({ checks: oldChecks.checks, passed: oldChecks.passed, failed: oldChecks.failed }, { checks: 89, passed: 89, failed: 0 }, 'reused boundary-check receipt changed')
const oldCompiled = packedJson(evidence, 'runs/attempt3/compiled.json')
assert.equal(oldCompiled.modulePin.sha256, expectedModuleSha, 'reused compile receipt module changed')
assert.equal(sha256(evidence.byName.get('runs/attempt3/parallel-hash.node').bytes), expectedModuleSha, 'reused native module bytes changed')
assert.equal(sha256(evidence.byName.get('runs/full/frozen/parallel-hash-full-measure.mjs').bytes), expectedMeasurementSourceSha, 'frozen full-measure source changed')
assert.equal(sha256(evidence.byName.get('runs/full/frozen/parallel-hash.cc').bytes), expectedNativeSourceSha, 'frozen native source changed')

const decisionBytes = artifactBytes.get('decision.json')
const decision = parseJson(decisionBytes, 'full-attempt decision')
assert.ok(evidence.byName.get('preparation/parallel-hash-full-decision.json').bytes.equals(decisionBytes), 'decision artifact differs from packed proof source')
assert.deepEqual(owner.decision, decision, 'owner decision differs from archived decision')
assert.equal(decision.sourceHead, expectedSourceHead, 'decision source head changed')
assert.equal(decision.executionHead, expectedExecutionHead, 'decision execution head changed')
assert.deepEqual(decision.reuse, owner.reuse, 'decision reuse pins differ from owner')
assert.equal(decision.productIntegration, false, 'decision claims product integration')
assert.equal(decision.restorationMeasured, false, 'decision claims restoration timing')
assert.equal(decision.fullGoalComplete, false, 'decision claims full goal completion')

const preOwnerEvidence = parseJson(artifactBytes.get('pre-owner-resources.json'), 'pre-owner resources')
assert.ok(evidence.byName.get('preparation/parallel-hash-full-preflight.json').bytes.equals(artifactBytes.get('pre-owner-resources.json')), 'pre-owner resource copy differs from packed proof source')
assert.equal(preOwnerEvidence.decisionSha256, sha256(decisionBytes), 'pre-owner resource decision hash changed')
assert.deepEqual(owner.resourcePreflight, preOwnerEvidence.resources, 'owner preflight differs from saved pre-owner reading')

const measurementBytes = artifactBytes.get('measurement.json')
const driverBytes = artifactBytes.get('driver-receipt.json')
const supervisorBytes = artifactBytes.get('supervisor-receipt.json')
assert.ok(evidence.byName.get('runs/full/measurement.json').bytes.equals(measurementBytes), 'measurement artifact differs from raw full-run evidence')
assert.ok(evidence.byName.get('runs/full/measure-driver.json').bytes.equals(driverBytes), 'driver artifact differs from raw full-run evidence')
assert.ok(evidence.byName.get('runs/full/measure-result.json').bytes.equals(supervisorBytes), 'supervisor artifact differs from raw full-run evidence')
const measurement = parseJson(measurementBytes, 'full-attempt measurement')
const driver = parseJson(driverBytes, 'full-attempt driver receipt')
const supervisor = parseJson(supervisorBytes, 'full-attempt supervisor receipt')
const resource = validateResources(decision, preOwnerEvidence.resources, measurement)
const prepared = validateMeasurement(measurement, decision, resource)

assert.equal(driver.phase, 'measure', 'driver receipt phase changed')
assert.equal(driver.ownerSha256, expectedOwnerSha, 'driver receipt owner hash changed')
assert.equal(driver.inputsBefore, true, 'driver pre-input check failed')
assert.equal(driver.inputsAfter, true, 'driver post-input check failed')
assert.equal(driver.checksPassed, false, 'driver claims the declined measurement passed')
assert.equal(driver.oneGiBMeasurementComplete, false, 'driver claims a completed 1 GiB measurement')
assert.equal(driver.measurementSaved, true, 'driver did not save partial measurement data')
assert.equal(driver.checkpointsWritten, 5, 'driver checkpoint count changed')
assert.equal(driver.reusedBoundaryChecks, 89, 'driver reused boundary-check count changed')
assert.equal(driver.reusedFrom, owner.reuse.root, 'driver reused a different owner')
assert.equal(driver.experimentalCpuNativeAddonLoadAttempted, true, 'driver addon-load attempt field changed')
assert.equal(driver.experimentalCpuNativeAddonLoaded, true, 'driver did not record experimental addon initialization')
assert.equal(driver.productNativeAddonLoaded, false, 'driver claims the product addon was loaded')
assert.equal(driver.productMutation, false, 'driver reports a product mutation')
assert.equal(driver.productIntegration, false, 'driver claims product integration')
assert.equal(driver.guiOrAppRun, false, 'driver reports GUI/app execution')
assert.equal(driver.fullGoalComplete, false, 'driver claims full goal completion')
assert.match(driver.failure, /false !== true/, 'driver failure does not match the saved incomplete-result guard')
assert.deepEqual(driver.measurement.errors, measurement.errors, 'driver and measurement refusal errors differ')
assert.equal(Object.hasOwn(driver.measurement, 'medians'), false, 'driver saved unexpected timed medians')
assert.equal(driver.measurement.materialGain, false, 'driver measurement claims material gain')
assert.equal(driver.measurement.complete, false, 'driver measurement claims completion')
assert.equal(driver.measurement.checksPassed, false, 'driver measurement claims checks passed')

assert.deepEqual(supervisor.terminal, { code: 1, signal: null }, 'supervisor terminal status changed')
assert.deepEqual(supervisor.childTerminal, { code: 1, signal: null }, 'supervisor child terminal status changed')
assert.equal(supervisor.checkPassed, false, 'supervisor claims the declined measurement passed')
for (const key of ['preflightCensusPassed', 'childClosed', 'finalCensusPassed', 'processCleanupPassed', 'cleanupPassed', 'homePreserved', 'terminalInspectionPassed']) {
  assert.equal(supervisor[key], true, `supervisor ${key} failed`)
}
for (const key of ['remainingOwned', 'unresolvedOwnership', 'unownedMarkerMatches', 'unownedGroupMatches']) {
  assert.deepEqual(supervisor[key], [], `supervisor ${key} is not empty`)
}
assert.equal(supervisor.tmpCleanup?.removed, true, 'supervisor did not remove its temporary root')
assert.equal(Object.hasOwn(supervisor, 'securityAgent'), false, 'supervisor observed SecurityAgent')
assert.equal(Object.hasOwn(supervisor, 'securityAgentReceipt'), false, 'supervisor recorded a SecurityAgent receipt')
assert.equal(supervisor.observed.length, 1, 'captured supervisor actor count changed')
assert.equal(supervisor.failures.length, 1, 'supervisor phase failure count changed')
assert.equal(supervisor.failures[0].stage, 'phase', 'supervisor failure stage changed')
assert.match(supervisor.failures[0].error, /Driver phase measure exited unsuccessfully/, 'supervisor failure message changed')

const checkpointStages = ['before-native-load', 'before-allocation', 'after-fixture', 'after-parity', 'terminal']
const checkpointNames = checkpointStages.map((_, index) => `runs/full/measure-checkpoint-${String(index).padStart(3, '0')}.json`)
const checkpoints = checkpointNames.map((name, index) => {
  const row = evidence.byName.get(name)
  assert.ok(row, `checkpoint ${index} is missing`)
  assert.equal(row.mode, 0o600, `checkpoint ${index} mode changed`)
  assert.ok(row.bytes.length <= 512 * 1024, `checkpoint ${index} exceeds its byte limit`)
  const checkpoint = parseJson(row.bytes, `checkpoint ${index}`)
  assert.equal(checkpoint.schemaVersion, 1, `checkpoint ${index} schema changed`)
  assert.equal(checkpoint.sequence, index, `checkpoint ${index} sequence changed`)
  assert.equal(checkpoint.stage, checkpointStages[index], `checkpoint ${index} stage changed`)
  assert.equal(checkpoint.ownerSha256, expectedOwnerSha, `checkpoint ${index} owner hash changed`)
  return checkpoint
})
assert.equal(checkpoints[0].result.experimentalCpuNativeAddonLoadAttempted, false, 'first checkpoint was not before addon initialization')
assert.equal(checkpoints[0].result.experimentalCpuNativeAddonLoaded, false, 'first checkpoint claims addon initialization')
assert.equal(checkpoints[3].result.samples.length, 0, 'after-parity checkpoint contains timed samples')
assert.equal(checkpoints[3].result.expected.length, 64, 'after-parity checkpoint lacks 64 parity digests')
assert.deepEqual(checkpoints[3].result.errors.map(error => error.stage), ['after-parity'], 'after-parity checkpoint error changed')
const terminalCheckpointMeasurement = structuredClone(measurement)
delete terminalCheckpointMeasurement.reusedBoundaryChecks
assert.deepEqual(checkpoints[4].result, terminalCheckpointMeasurement, 'terminal checkpoint differs from final saved measurement except reused-boundary annotation')
assert.deepEqual(checkpoints[4].result.errors.map(error => error.stage), ['after-parity', 'measurement'], 'terminal checkpoint errors changed')

const summaryBytes = artifactBytes.get('summary.json')
const summary = parseJson(summaryBytes, 'full-attempt summary')
assert.ok(evidence.byName.get('preparation/parallel-hash-full-summary.json').bytes.equals(summaryBytes), 'summary artifact differs from packed analyzer result')
const measurementSha = sha256(measurementBytes)
const driverSha = sha256(driverBytes)
const supervisorSha = sha256(supervisorBytes)
assert.deepEqual(summary, {
  schemaVersion: 1,
  status: 'resource-guard-declined-after-reference-parity',
  scope: 'Saved filesystem/JSON analysis only; no process queries, native replay, or benchmark replay',
  root: owner.root,
  rootOwnerSha256: expectedOwnerSha,
  old89Receipt: { root: attempt3Owner.root, checks: 89, passed: 89, failed: 0 },
  checkpointFiles: 5,
  oneGiBWorkingSetMeasured: false,
  referenceParityHashes: 64,
  timedSamples: 0,
  preparedFileCount: 8192,
  preparedFileBytes: prepared.fileBytes,
  preparedSpanBytes: prepared.spanBytes,
  afterParityFreeMemory: 85245952,
  requiredFreeMemory: expectedMinimumFree,
  framingDistribution: { ordinary: 32, executable: 32 },
  resourceGuardStage: 'after-parity',
  resourceGuardMessage: 'after-parity: free memory below 512 MiB',
  materialGainEvaluated: false,
  materialGain: null,
  nativeModuleSha256: expectedModuleSha,
  boundaryChecks: 89,
  sourcePins: 1057,
  distEntries: 225,
  nodeHeaderEntries: 3428,
  cppHeaderEntries: 1774,
  measurementSha256: measurementSha,
  measureDriverSha256: driverSha,
  measureSupervisorSha256: supervisorSha,
  productIntegration: false,
  fullGoalComplete: false,
  existingSaved64MaximumMs: 735.324,
  checkedAt: summary.checkedAt,
}, 'summary values differ from saved owner, measurement, and supervisor data')
assert.ok(typeof summary.checkedAt === 'string' && !Number.isNaN(Date.parse(summary.checkedAt)), 'summary timestamp is invalid')

for (const [artifactName, packedName] of [
  ['decision.json', 'preparation/parallel-hash-full-decision.json'],
  ['pre-owner-resources.json', 'preparation/parallel-hash-full-preflight.json'],
  ['control-checks.mjs', 'preparation/parallel-hash-full-control-checks.mjs'],
  ['control-checks-result.json', 'preparation/parallel-hash-full-control-checks-result.json'],
  ['memory-pre-review.md', 'preparation/parallel-hash-available-memory-pre-review.md'],
  ['measure-pre-review.md', 'preparation/parallel-hash-full-measure-pre-review.md'],
  ['launch-pre-review.md', 'preparation/parallel-hash-full-launch-pre-review.md'],
  ['post-review.md', 'preparation/parallel-hash-full-post-review.md'],
  ['pack-config.json', 'preparation/parallel-hash-full-pack-config.json'],
  ['pack-evidence.mjs', 'preparation/parallel-hash-pack-evidence.mjs'],
  ['analyze-saved.mjs', 'preparation/parallel-hash-full-analyze-saved.mjs'],
  ['create-owner-execution.json', 'preparation/parallel-hash-full-create-owner-result.json'],
  ['measure-execution.json', 'preparation/parallel-hash-full-measure-exec-result.json'],
  ['analysis-execution.json', 'preparation/parallel-hash-full-analysis-exec-result.json'],
]) assert.ok(artifactBytes.get(artifactName).equals(evidence.byName.get(packedName).bytes), `${artifactName} differs from its packed source copy`)

validateSavedExecutions(artifactBytes, evidence, summary, owner, measurement)

const reportText = artifactBytes.get('report.md').toString('utf8')
for (const phrase of [
  '# Full-Size Parallel Hash Attempt',
  'It produced no timed samples and no full-size throughput result.',
  'no native `digestJobs` call occurred',
  '85,245,952 free bytes',
  '536,870,912-byte floor',
  '8,192 files, 1,069,661,386 file bytes, and 1,069,854,570 framed bytes',
  'All 64 product-reference digests matched',
  'The control checks used 65 actual payload bytes',
  'not native, full-size, throughput, or crash-durability tests',
  '735.324 ms',
  'The full-size throughput question and the 735.324 ms saved-menu pause remain open.',
  '92 exact raw files',
  expectedEvidenceSha,
]) assert.ok(reportText.includes(phrase), `report is missing its required evidence statement: ${phrase}`)

const reportPin = {
  path: `${reportRelative}/report.md`,
  bytes: artifactBytes.get('report.md').length,
  sha256: sha256(artifactBytes.get('report.md')),
}
const previousLedgerPin = {
  path: expectedPriorLedgerPath,
  bytes: previousLedgerBytes.length,
  sha256: expectedPriorLedgerSha,
}
const evidencePin = {
  path: `${reportRelative}/evidence.json.gz`,
  bytes: evidence.receipt.gzipBytes,
  sha256: expectedEvidenceSha,
  files: 92,
  rawBytes: 7745577,
  rawSha256: expectedEvidenceRawSha,
}
const summaryPin = {
  path: `${reportRelative}/summary.json`,
  bytes: summaryBytes.length,
  sha256: sha256(summaryBytes),
}
const attempt = {
  state: 'resource-guard-declined-before-timing',
  sourceHead: expectedSourceHead,
  executionHead: expectedExecutionHead,
  inputLedger: previousLedgerPin,
  report: reportPin,
  evidence: evidencePin,
  summary: summaryPin,
  measurementSha256: measurementSha,
  experimentalCpuNativeAddonLoaded: true,
  productNativeAddonLoaded: false,
  boundaryChecksReused: 89,
  allocatedFixture: true,
  fixtureParityComplete: true,
  preparedJobs: 64,
  preparedFiles: 8192,
  preparedFileBytes: prepared.fileBytes,
  preparedSpanBytes: prepared.spanBytes,
  measuredSamples: 0,
  materialGainEvaluated: false,
  materialGain: null,
  afterParityFreeMemory: 85245952,
  minimumFreeMemory: expectedMinimumFree,
  phaseTerminal: { code: 1, signal: null },
  checkpointFiles: 5,
  capturedActorRows: 1,
  allPhaseActorsTerminal: true,
  allPhaseCleanupPassed: true,
  oneGiBMeasurementComplete: false,
  saved64MaximumMs: 735.324,
  savedMenuPauseFixed: false,
  productIntegrated: false,
  productBuilt: false,
  appLaunched: false,
  installedAcceptance: false,
  nativeAcceptance: false,
  visualAcceptance: false,
  providerAcceptance: false,
  humanAcceptance: false,
  semanticAcceptance: false,
  fullAcceptance: false,
  sourceIndexComplete: false,
  requirementAuditComplete: false,
  goalComplete: false,
  limitations: [
    'No timed64-job sample or native digestJobs call; speedup gate unevaluated',
    'Dynamic memory estimates are not reservations; the cause of the free-page drop was not established',
    'Exact Node/V8 CPU prototype only; no product/native UI integration or complete system dependency provenance',
  ],
}
assert.equal(Object.hasOwn(ledger.verification, 'boundedFullParallelHashAttempt'), true, 'new verification entry is missing')
assert.equal(Object.hasOwn(ledger, 'currentFullParallelHashAttempt'), true, 'new current-attempt pointer is missing')
const entry = ledger.verification.boundedFullParallelHashAttempt
assert.deepEqual(entry, attempt, 'new ledger attempt entry differs from saved evidence')
assert.deepEqual(ledger.currentFullParallelHashAttempt, attempt, 'current-attempt pointer differs from new verification entry')

console.log(JSON.stringify({
  ok: true,
  artifactsVerified: artifactBytes.size,
  sourcePinsVerified: checks.sourcePins.length,
  priorLedgerReferencesVerified: 1,
  evidenceFilesVerified: evidence.container.files.length,
  ownerPinMappingsVerified: owner.proofPins.length + owner.reusePins.length + owner.frozenProofPins.length,
  checkpointFilesVerified: checkpoints.length,
  referenceParityDigests: measurement.expected.length,
  timedSamples: measurement.samples.length,
  preparedFiles: measurement.summary.totalFileCount,
  preparedFileBytes: prepared.fileBytes,
  preparedSpanBytes: prepared.spanBytes,
  afterParityFreeMemory: measurement.resourceSnapshots.at(-1).freeMemory,
  priorVerificationCount: 276,
  newVerificationCount: 277,
  oneGiBMeasurementComplete: false,
  fullGoalComplete: false,
}))
