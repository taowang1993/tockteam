import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'

const MAX_HASH_BYTES = 137_954_692
const MAX_PORT_CALLS = 4_000_000
const UID = '501'
const IDENTITY_FIELDS = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs']
const sha256 = value => createHash('sha256').update(value).digest('hex')

function safeInteger(value, minimum, maximum, label) {
  assert.ok(Number.isSafeInteger(value) && value >= minimum && value <= maximum, `Invalid ${label}`)
}

function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freeze(child)
    Object.freeze(value)
  }
  return value
}

function syntheticIdentity(serial, mode, size) {
  const id = BigInt(serial)
  const identity = {
    dev: (40_000n + id % 100n).toString(),
    ino: (900_000n + id).toString(),
    uid: UID,
    mode: BigInt(mode).toString(),
    size: BigInt(size).toString(),
    mtimeNs: (1_700_000_000_000_000_000n + id).toString(),
    ctimeNs: (1_700_000_001_000_000_000n + id).toString(),
  }
  assert.deepEqual(Object.keys(identity).sort(), [...IDENTITY_FIELDS].sort())
  return Object.freeze(identity)
}

function addIdentity(map, path, identity) {
  const previous = map.get(path)
  if (previous) assert.deepEqual(previous, identity, `Conflicting saved identity at ${path}`)
  else map.set(path, identity)
}

function addRecord(records, row, identity, sourceRootIndex) {
  const record = Object.freeze({ row: Object.freeze(row), identity })
  records.push(record)
  return Object.freeze({ sourceRootIndex, ...record })
}

function orderedNames(names) {
  return names.sort((a, b) => a < b ? -1 : a > b ? 1 : 0)
}

export function createSyntheticToolPayloadSessionFixture(plan) {
  assert.ok(plan && typeof plan === 'object' && !Array.isArray(plan))
  assert.ok(Array.isArray(plan.plans) && plan.plans.length === 245)
  assert.ok(Array.isArray(plan.originalDirectories) && plan.originalDirectories.length === 762)
  assert.equal(plan.totals.roots, 245)
  assert.equal(plan.totals.entries, 7529)
  assert.equal(plan.totals.files, 6627)
  assert.equal(plan.totals.directories, 902)
  assert.equal(plan.totals.symlinks, 0)
  assert.equal(plan.totals.logicalFileBytes, 68977346)

  const expectedRecords = []
  const bySourceRoot = new Map()
  const recordsByBase = new Map()
  const childrenByBase = new Map()
  const identityByAbsolutePath = new Map()
  let serial = 0

  for (const directory of plan.originalDirectories) addIdentity(identityByAbsolutePath, directory.path, directory.identity)

  for (const sourcePlan of plan.plans) {
    const request = sourcePlan.request
    assert.equal(request.sourceRootIndex, sourcePlan.sourceNodeIndex)
    assert.equal(request.root, sourcePlan.root)
    assert.deepEqual(request.rootIdentity, sourcePlan.identity)
    assert.deepEqual(request.manifestIdentity, sourcePlan.manifest.identity)
    const namespace = request.namespace
    const records = []
    const base = sourcePlan.sourceBase
    let baseRecords = recordsByBase.get(base)
    if (!baseRecords) recordsByBase.set(base, baseRecords = new Map())
    let baseChildren = childrenByBase.get(base)
    if (!baseChildren) childrenByBase.set(base, baseChildren = new Map())

    const rootIdentity = sourcePlan.identity
    records.push(Object.freeze({
      row: Object.freeze({ path: sourcePlan.root, directory: true, mode: Number(rootIdentity.mode) }),
      identity: rootIdentity,
    }))
    addIdentity(identityByAbsolutePath, sourcePlan.sourcePackageRoot, rootIdentity)

    const manifestIdentity = sourcePlan.manifest.identity
    records.push(Object.freeze({
      row: Object.freeze({
        path: `${sourcePlan.root}/package.json`, bytes: sourcePlan.manifest.bytes,
        sha256: sourcePlan.manifest.sha256, mode: Number(manifestIdentity.mode),
      }),
      identity: manifestIdentity,
    }))
    addIdentity(identityByAbsolutePath, sourcePlan.manifest.path, manifestIdentity)

    const extraDirectoryCount = namespace.directories - 1
    for (let index = 0; index < extraDirectoryCount; index++) {
      const path = `${sourcePlan.root}/synthetic-dir-${String(index).padStart(4, '0')}`
      const identity = syntheticIdentity(serial++, 0o040755, 4096)
      records.push(Object.freeze({ row: Object.freeze({ path, directory: true, mode: Number(identity.mode) }), identity }))
    }

    let remainingBytes = namespace.logicalFileBytes - sourcePlan.manifest.bytes
    const extraFileCount = namespace.files - 1
    assert.ok(remainingBytes >= 0)
    if (extraFileCount === 0) assert.equal(remainingBytes, 0)
    for (let index = 0; index < extraFileCount; index++) {
      const path = `${sourcePlan.root}/synthetic-file-${String(index).padStart(4, '0')}`
      const bytes = Math.min(namespace.maxFileBytes, remainingBytes)
      remainingBytes -= bytes
      const identity = syntheticIdentity(serial++, 0o100644, bytes)
      const digest = sha256(`synthetic-file-label\n${sourcePlan.sourceNodeIndex}\n${path}\n${bytes}`)
      records.push(Object.freeze({
        row: Object.freeze({ path, bytes, sha256: digest, mode: Number(identity.mode) }), identity,
      }))
    }
    assert.equal(remainingBytes, 0, 'Synthetic file sizes do not cover the saved logical byte count')
    assert.equal(records.length, namespace.entries)
    assert.equal(records.filter(record => Object.hasOwn(record.row, 'directory')).length, namespace.directories)
    assert.equal(records.filter(record => Object.hasOwn(record.row, 'bytes')).length, namespace.files)
    for (const record of records) {
      assert.ok(!baseRecords.has(record.row.path), `Duplicate synthetic path under ${base}`)
      baseRecords.set(record.row.path, record)
      const separator = record.row.path.lastIndexOf('/')
      const parent = separator < 0 ? '' : record.row.path.slice(0, separator)
      const name = separator < 0 ? record.row.path : record.row.path.slice(separator + 1)
      let names = baseChildren.get(parent)
      if (!names) baseChildren.set(parent, names = [])
      names.push(name)
      if (Object.hasOwn(record.row, 'directory')) baseChildren.set(record.row.path, baseChildren.get(record.row.path) ?? [])
      expectedRecords.push(addRecord([], record.row, record.identity, request.sourceRootIndex))
    }
    bySourceRoot.set(request.sourceRootIndex, Object.freeze({ sourcePlan, request, records: Object.freeze(records) }))
  }

  for (const namesByDirectory of childrenByBase.values()) {
    for (const [directory, names] of namesByDirectory) namesByDirectory.set(directory, Object.freeze(orderedNames(names)))
  }

  assert.equal(expectedRecords.length, 7529)
  assert.equal(new Set(plan.plans.map(item => item.sourceBase)).size, recordsByBase.size)
  const observations = {
    expectedSyntheticCaptureProvider: true,
    syntheticDataOnly: true,
    rawMetadataProvenanceAttested: false,
    realPayloadHashProvenance: false,
    originalIdentityCalls: 0,
    syntheticPortCalls: 0,
    capturePortCalls: 0,
    postCapturePortCalls: 0,
    statCalls: 0,
    namesCalls: 0,
    readLinkCalls: 0,
    hashFileCalls: 0,
    hashBytes: 0,
  }
  let activeSyntheticCaptureDepth = 0

  function normalizePath(base, path) {
    assert.equal(typeof path, 'string')
    if (path.startsWith(`${base}/`)) return path.slice(base.length + 1)
    return path
  }

  function portCall(method, base, path, ...args) {
    observations.syntheticPortCalls++
    observations[`${method}Calls`]++
    if (activeSyntheticCaptureDepth > 0) observations.capturePortCalls++
    else observations.postCapturePortCalls++
    const relative = normalizePath(base, path)
    const record = recordsByBase.get(base)?.get(relative)
    assert.ok(record, `Unknown synthetic ${method} path: ${path}`)
    if (method === 'stat') return record.identity
    if (method === 'names') {
      assert.ok(Object.hasOwn(record.row, 'directory'), `Names requested for a synthetic file: ${path}`)
      const names = childrenByBase.get(base).get(relative) ?? []
      const countLimit = args[0], byteLimit = args[1]
      safeInteger(countLimit, 0, 300000, 'synthetic names count limit')
      safeInteger(byteLimit, 0, 16 * 1024 * 1024, 'synthetic names byte limit')
      assert.ok(names.length <= countLimit, 'Synthetic names exceed their count bound')
      assert.ok(names.reduce((sum, name) => sum + Buffer.byteLength(name), 0) <= byteLimit, 'Synthetic names exceed their byte bound')
      return Object.freeze({ complete: true, names })
    }
    if (method === 'readLink') assert.fail('Synthetic payload trees contain no symlinks')
    if (method === 'hashFile') {
      assert.ok(Object.hasOwn(record.row, 'bytes'), `Hash requested for a synthetic directory: ${path}`)
      const [expectedBytes, expectedIdentity] = args
      assert.equal(expectedBytes, record.row.bytes)
      assert.deepEqual(expectedIdentity, record.identity)
      observations.hashBytes += expectedBytes
      return Object.freeze({ sha256: record.row.sha256, identity: record.identity })
    }
    assert.fail(`Unknown synthetic port: ${method}`)
  }

  const callbacks = Object.freeze({
    identity(absolutePath) {
      assert.equal(typeof absolutePath, 'string')
      const identity = identityByAbsolutePath.get(absolutePath)
      assert.ok(identity, `Unknown original identity path: ${absolutePath}`)
      observations.originalIdentityCalls++
      return identity
    },
    ports(base) {
      assert.ok(recordsByBase.has(base), `Unknown synthetic source base: ${base}`)
      return Object.freeze({
        stat: path => portCall('stat', base, path),
        names: (path, countLimit, byteLimit) => portCall('names', base, path, countLimit, byteLimit),
        readLink: path => portCall('readLink', base, path),
        hashFile: (path, bytes, identity) => portCall('hashFile', base, path, bytes, identity),
      })
    },
    clock: () => 0,
    createCaptureSession(options) {
      assert.ok(options && typeof options === 'object' && !Array.isArray(options))
      safeInteger(options.maxPortCalls, 1, MAX_PORT_CALLS, 'synthetic port call limit')
      safeInteger(options.maxHashBytes, 0, MAX_HASH_BYTES, 'synthetic hash byte limit')
      safeInteger(options.deadlineMs, 1, 180000, 'synthetic deadline')
      assert.equal(typeof options.now, 'function')
      let completedRoots = 0, portCalls = 0, hashCalls = 0, hashBytes = 0, failed = false, failure
      const seen = new Set()
      function capture(request, ports) {
        if (failed) throw failure
        try {
          const item = bySourceRoot.get(request?.sourceRootIndex)
          assert.ok(item, 'Unknown synthetic source root')
          assert.deepEqual(request, item.request, 'Synthetic capture request differs from the prepared plan')
          assert.ok(!seen.has(request.sourceRootIndex), 'Synthetic source root already captured')
          assert.ok(completedRoots < 245, 'Synthetic root count exceeds its bound')
          assert.ok(request.namespace.logicalFileBytes <= Math.floor((options.maxHashBytes - hashBytes) / 2), 'Synthetic hash budget cannot cover two passes')
          for (const method of ['stat', 'hashFile']) assert.equal(typeof ports?.[method], 'function', `Missing synthetic wrapped port ${method}`)
          const records = item.records
          activeSyntheticCaptureDepth++
          try {
            for (let pass = 0; pass < 2; pass++) {
              for (const record of records) {
                assert.ok(portCalls < options.maxPortCalls, 'Synthetic port call limit exceeded')
                const identity = ports.stat(record.row.path)
                portCalls++
                assert.deepEqual(identity, record.identity)
                if (Object.hasOwn(record.row, 'bytes')) {
                  assert.ok(portCalls < options.maxPortCalls, 'Synthetic port call limit exceeded')
                  const measured = ports.hashFile(record.row.path, record.row.bytes, record.identity)
                  portCalls++
                  hashCalls++
                  hashBytes += record.row.bytes
                  assert.equal(hashBytes <= options.maxHashBytes, true, 'Synthetic hash byte limit exceeded')
                  assert.equal(measured.sha256, record.row.sha256)
                  assert.deepEqual(measured.identity, record.identity)
                }
              }
            }
          } finally { activeSyntheticCaptureDepth-- }
          seen.add(request.sourceRootIndex)
          completedRoots++
          const returnedRecords = records.map(record => Object.freeze({ row: record.row, identity: record.identity }))
          const digest = createHash('sha256')
          for (const record of returnedRecords) {
            digest.update(JSON.stringify({
              kind: Object.hasOwn(record.row, 'directory') ? 'directory' : 'file',
              path: record.row.path, identity: record.identity,
            }) + '\n')
          }
          return Object.freeze({
            sourceRootIndex: request.sourceRootIndex,
            namespace: request.namespace,
            records: Object.freeze(returnedRecords),
            treeMetadataSha256: digest.digest('hex'),
            captureComplete: true,
            atomicSnapshot: false,
            sourcePayloadProvenanceAttested: false,
            packageExecutionAdmitted: false,
            noTotalHeapBoundClaim: true,
          })
        } catch (error) { failed = true; failure = error; throw error }
      }
      function summary() { return Object.freeze({ completedRoots, portCalls, hashCalls, hashBytes, failed }) }
      return Object.freeze({ capture, summary })
    },
  })

  return Object.freeze({ callbacks, expectedRecords: Object.freeze(expectedRecords), observations })
}
