import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { types } from 'node:util'
import { planRuntimeRowCandidate } from './launcher-package-runtime-row-candidate-01.mjs'

const isProxy = types.isProxy
const countKeys = ['entries', 'files', 'directories', 'symlinks', 'fileBytes']
const identityKeys = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs']
const digestKeys = ['logicalRowsSha256', 'logicalWireSha256', 'metadataWireSha256', 'metadataSha256']
const ceilings = Object.freeze({ entries: 292383, files: 232813, directories: 40739, symlinks: 18831, fileBytes: Number.MAX_SAFE_INTEGER })
const defaults = Object.freeze({ maxDepth: 18, maxChildrenPerDirectory: 3508, maxImmediateNameBytes: 56586 })
const hash = value => createHash('sha256').update(value).digest('hex')

function dataRecord(value, keySets) {
  assert.ok(value !== null && typeof value === 'object' && !isProxy(value), 'Plain data record required')
  const prototype = Object.getPrototypeOf(value)
  assert.ok(prototype === Object.prototype || prototype === null, 'Plain data record required')
  const keys = Reflect.ownKeys(value)
  assert.ok(keys.every(key => typeof key === 'string'), 'Symbol fields are not data')
  assert.ok(keySets.some(expected => keys.length === expected.length && expected.every(key => keys.includes(key))), 'Unexpected record fields')
  const copy = Object.create(null)
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    assert.ok(descriptor && Object.hasOwn(descriptor, 'value') && descriptor.enumerable, 'Enumerable data fields required')
    copy[key] = descriptor.value
  }
  return copy
}

function dataArray(value, length) {
  assert.ok(value !== null && typeof value === 'object' && !isProxy(value), 'Ordinary data array required')
  assert.ok(Array.isArray(value) && Object.getPrototypeOf(value) === Array.prototype, 'Ordinary data array required')
  assert.ok(Object.getOwnPropertyDescriptor(value, 'length').value === length, 'Array length differs')
  const keys = Reflect.ownKeys(value)
  assert.ok(keys.length === length + 1 && keys.includes('length'), 'Unexpected array fields')
  const copy = []
  for (let index = 0; index < length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index))
    assert.ok(descriptor && Object.hasOwn(descriptor, 'value') && descriptor.enumerable, 'Dense data array required')
    copy.push(descriptor.value)
  }
  return copy
}

function integer(value, maximum) {
  assert.ok(Number.isSafeInteger(value) && value >= 0 && !Object.is(value, -0) && value <= maximum, 'Bounded nonnegative integer required')
  return value
}

function countsSnapshot(value, runtimeRoot) {
  const group = arguments.length === 2
  const row = dataRecord(value, [group ? ['runtimeRoot', ...countKeys] : countKeys])
  if (group) assert.ok(row.runtimeRoot === runtimeRoot, 'Runtime group order differs')
  const copy = group ? { runtimeRoot } : {}
  for (const key of countKeys) copy[key] = integer(row[key], ceilings[key])
  assert.ok(BigInt(copy.entries) === BigInt(copy.files) + BigInt(copy.directories) + BigInt(copy.symlinks), 'Count partition differs')
  assert.ok(copy.files !== 0 || copy.fileBytes === 0, 'Bytes without files')
  return Object.freeze(copy)
}

function emptyCounts(runtimeRoot) {
  const value = { entries: 0, files: 0, directories: 0, symlinks: 0, fileBytes: 0 }
  return arguments.length ? { runtimeRoot, ...value } : value
}

function bounded(value) {
  assert.ok(Buffer.byteLength(JSON.stringify(value), 'utf8') <= 65536, 'Metadata result exceeds retained limit')
  return Object.freeze(value)
}

// Every returned candidate stays provisional until finish succeeds. These
// computations join supplied metadata; they never read payloads or resolve links.
export function createRuntimeInventoryJoiner(input) {
  assert.ok(arguments.length === 1, 'One constructor request required')
  const request = dataRecord(input, [['expected'], ['expected', 'limits']])
  const rawExpected = dataRecord(request.expected, [['counts', 'groups', ...digestKeys]])
  const expectedCounts = countsSnapshot(rawExpected.counts)
  const rawGroups = dataArray(rawExpected.groups, 3)
  const expectedGroups = [0, 1, null].map((root, index) => countsSnapshot(rawGroups[index], root))
  for (const key of countKeys) assert.ok(expectedGroups.reduce((sum, group) => sum + BigInt(group[key]), 0n) === BigInt(expectedCounts[key]), 'Group aggregate differs')
  assert.ok(expectedGroups[0].directories >= 1 && expectedGroups[1].directories >= 1, 'Both runtime containers required')
  const structural = expectedGroups[2]
  assert.ok(structural.entries === 1 && structural.directories === 1 && structural.files === 0 && structural.symlinks === 0 && structural.fileBytes === 0, 'One structural stage directory required')
  const expectedDigests = {}
  for (const key of digestKeys) {
    const value = rawExpected[key]
    assert.ok(typeof value === 'string' && value.length === 64 && /^[a-f0-9]{64}$/.test(value), 'SHA256 metadata required')
    expectedDigests[key] = value
  }
  const limits = { ...defaults }
  if (Object.hasOwn(request, 'limits')) {
    const values = dataRecord(request.limits, [Object.keys(defaults)])
    for (const key of Object.keys(defaults)) limits[key] = integer(values[key], defaults[key])
    assert.ok(limits.maxDepth >= 1, 'Positive depth required')
  }

  const counts = emptyCounts(), groups = [0, 1, null].map(root => emptyCounts(root))
  const stack = [], rootSeen = [0, 0]
  const logicalRowsHash = createHash('sha256'), logicalWireHash = createHash('sha256')
  const metadataWireHash = createHash('sha256'), metadataHash = createHash('sha256')
  let state = 'active', directoryCloses = 0, logicalRecords = 0, metadataRecords = 0, maxDepthSeen = 0

  function operation(action) {
    assert.ok(state === 'active', 'Joiner is terminal')
    try { return action() } catch (error) { state = 'failed'; throw error }
  }
  function addCounts(target, expected, tag, bytes) {
    const key = tag === 0 ? 'files' : tag === 1 ? 'directories' : 'symlinks'
    assert.ok(target.entries < expected.entries && target[key] < expected[key], 'Expected entry count exceeded')
    assert.ok(bytes <= expected.fileBytes - target.fileBytes, 'Expected file byte count exceeded')
    target.entries++
    target[key]++
    target.fileBytes += bytes
  }
  function addChild(parent, path, identity, literal) {
    const slash = path.lastIndexOf('/'), name = path.slice(slash + 1)
    assert.ok(parent && parent.path === path.slice(0, slash), 'Active parent differs')
    assert.ok(parent.last === null || parent.last < name, 'Child order differs')
    assert.ok(parent.childCount < limits.maxChildrenPerDirectory, 'Child limit exceeded')
    const bytes = Buffer.byteLength(name, 'utf8')
    assert.ok(bytes <= limits.maxImmediateNameBytes - parent.namesBytes, 'Immediate name byte limit exceeded')
    if (parent.childCount) parent.namesArray.update(',')
    parent.namesArray.update(JSON.stringify(name))
    parent.namesLine.update(JSON.stringify(name) + '\n')
    parent.children.update(JSON.stringify({ name, identity, symlink: literal }) + '\n')
    parent.last = name
    parent.childCount++
    parent.namesBytes += bytes
  }

  function push(input) {
    const arity = arguments.length
    return operation(() => {
      assert.ok(arity === 1, 'One row request required')
      const request = dataRecord(input, [['record', 'identityRecord'], ['record', 'identityRecord', 'linkRecord']])
      const record = dataRecord(request.record, [['kind', 'stageRecordIndex', 'runtimeRoot', 'row']])
      record.row = dataRecord(record.row, [['path', 'bytes', 'sha256', 'mode'], ['path', 'directory', 'mode'], ['path', 'symlink', 'mode']])
      const identityRecord = dataArray(request.identityRecord, 9), normalized = { record, identityRecord }
      if (Object.hasOwn(request, 'linkRecord')) normalized.linkRecord = dataArray(request.linkRecord, 3)
      const candidate = planRuntimeRowCandidate(normalized)
      const [tag, index, root, relative, identityValues, suffix] = candidate
      assert.ok(index === counts.entries, 'Entry index differs')
      const path = record.row.path, identity = Object.fromEntries(identityKeys.map((key, index) => [key, identityValues[index]]))
      if (path === '.stage') {
        assert.ok(index === 0 && stack.length === 0 && tag === 1 && root === null, 'Structural stage must be first')
      } else {
        addChild(stack.at(-1), path, identity, tag === 2 ? suffix : undefined)
        if (path === '.stage/dsh-runtime' || path === '.stage/node-runtime') {
          assert.ok(tag === 1 && root !== null && rootSeen[root] === 0, 'Runtime container differs')
          rootSeen[root]++
        }
      }
      if (tag === 1) {
        assert.ok(stack.length < limits.maxDepth, 'Depth limit exceeded')
        stack.push({ path, index, root, relative, identity, last: null, childCount: 0, namesBytes: 0, namesArray: createHash('sha256').update('['), namesLine: createHash('sha256'), children: createHash('sha256') })
        maxDepthSeen = Math.max(maxDepthSeen, stack.length)
      }
      const bytes = tag === 0 ? record.row.bytes : 0, group = root === null ? 2 : root
      addCounts(counts, expectedCounts, tag, bytes)
      addCounts(groups[group], expectedGroups[group], tag, bytes)
      logicalRowsHash.update(JSON.stringify(record.row) + '\n')
      logicalWireHash.update(JSON.stringify(record) + '\n')
      metadataWireHash.update(JSON.stringify([0, index, ...identityValues]) + '\n')
      logicalRecords++
      metadataRecords++
      if (tag === 2) {
        metadataWireHash.update(JSON.stringify([2, index, suffix]) + '\n')
        metadataRecords++
      }
      return candidate
    })
  }

  function close(input) {
    const arity = arguments.length
    return operation(() => {
      assert.ok(arity === 1, 'One close request required')
      const request = dataRecord(input, [['record', 'metadataRecord']])
      const record = dataRecord(request.record, [['kind', 'path', 'runtimeRoot', 'children', 'namesArraySha256', 'physicalEnumerationPerformed']])
      const tuple = dataArray(request.metadataRecord, 9), frame = stack.at(-1)
      assert.ok(frame, 'No active directory')
      assert.ok(record.kind === 'logical-directory' && record.path === frame.path && record.runtimeRoot === frame.root && record.physicalEnumerationPerformed === false, 'Logical directory differs')
      assert.ok(record.children === frame.childCount, 'Child count differs')
      const namesArraySha256 = frame.namesArray.update(']').digest('hex')
      const namesSha256 = frame.namesLine.digest('hex'), metadataSha256 = frame.children.digest('hex')
      assert.ok(record.namesArraySha256 === namesArraySha256, 'Names array digest differs')
      const summary = { path: frame.path, identity: frame.identity, childCount: frame.childCount, namesBytes: frame.namesBytes, namesSha256, metadataSha256 }
      const line = JSON.stringify(summary) + '\n', summarySha256 = hash(line)
      const expected = [1, frame.index, frame.path, frame.childCount, frame.namesBytes, namesArraySha256, namesSha256, metadataSha256, summarySha256]
      assert.ok(tuple.every((value, index) => value === expected[index]), 'Directory metadata tuple differs')
      assert.ok(directoryCloses < expectedCounts.directories, 'Directory close count exceeded')
      stack.pop()
      directoryCloses++
      logicalRecords++
      metadataRecords++
      logicalWireHash.update(JSON.stringify(record) + '\n')
      metadataWireHash.update(JSON.stringify(expected) + '\n')
      metadataHash.update(line)
      return bounded([3, frame.index, frame.root, frame.relative, frame.childCount, frame.namesBytes, namesArraySha256, namesSha256, metadataSha256, summarySha256])
    })
  }

  function finish() {
    const arity = arguments.length
    return operation(() => {
      assert.ok(arity === 0, 'Finish takes no arguments')
      assert.ok(stack.length === 0 && rootSeen[0] === 1 && rootSeen[1] === 1, 'Incomplete directory stream')
      for (const key of countKeys) {
        assert.ok(counts[key] === expectedCounts[key], 'Final aggregate differs')
        for (let index = 0; index < 3; index++) assert.ok(groups[index][key] === expectedGroups[index][key], 'Final group aggregate differs')
      }
      assert.ok(directoryCloses === counts.directories && logicalRecords === counts.entries + directoryCloses && metadataRecords === logicalRecords + counts.symlinks, 'Final record counts differ')
      const digests = { logicalRowsSha256: logicalRowsHash.digest('hex'), logicalWireSha256: logicalWireHash.digest('hex'), metadataWireSha256: metadataWireHash.digest('hex'), metadataSha256: metadataHash.digest('hex') }
      for (const key of digestKeys) assert.ok(digests[key] === expectedDigests[key], 'Final digest differs')
      const summary = bounded({ schema: 'runtime-inventory-join-summary/v1', counts: Object.freeze({ ...counts }), groups: Object.freeze(groups.map(group => Object.freeze({ ...group }))), ...digests, directoryCloses, logicalRecords, metadataRecords, maxDepthSeen, metadataCandidateOnly: true, allExpectedOwnMetadataJoined: true, aliasesResolved: false, copyEligible: false, packageExecutionAdmitted: false, actualPackageOwnerGo: false, wholeGoalComplete: false })
      state = 'finished'
      return summary
    })
  }

  return Object.freeze({ push, close, finish })
}
