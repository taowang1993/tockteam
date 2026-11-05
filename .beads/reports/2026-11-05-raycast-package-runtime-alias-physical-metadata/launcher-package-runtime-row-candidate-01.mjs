import assert from 'node:assert/strict'
import { types } from 'node:util'

const isProxy = types.isProxy
const identityFieldLimit = 64

function dataObject(value, keySets) {
  assert.ok(value !== null && typeof value === 'object' && !isProxy(value), 'Plain data record required')
  const prototype = Object.getPrototypeOf(value)
  assert.ok(prototype === Object.prototype || prototype === null, 'Plain data record required')
  const keys = Reflect.ownKeys(value)
  assert.ok(keys.every(key => typeof key === 'string'))
  assert.ok(keySets.some(expected => expected.length === keys.length && expected.every(key => keys.includes(key))), 'Unexpected record fields')
  const copy = Object.create(null)
  for (const key of keys) {
    const descriptor = Object.getOwnPropertyDescriptor(value, key)
    assert.ok(descriptor && Object.hasOwn(descriptor, 'value'), 'Accessors are not data')
    copy[key] = descriptor.value
  }
  return copy
}

function dataArray(value, length) {
  assert.ok(value !== null && typeof value === 'object' && !isProxy(value), 'Ordinary data array required')
  assert.ok(Array.isArray(value) && Object.getPrototypeOf(value) === Array.prototype, 'Ordinary data array required')
  assert.equal(Object.getOwnPropertyDescriptor(value, 'length').value, length)
  const keys = Reflect.ownKeys(value)
  assert.ok(keys.every(key => typeof key === 'string'))
  const expected = ['length', ...Array.from({ length }, (_, index) => String(index))]
  assert.ok(keys.length === expected.length && expected.every(key => keys.includes(key)), 'Unexpected array fields')
  const copy = []
  for (let index = 0; index < length; index++) {
    const descriptor = Object.getOwnPropertyDescriptor(value, String(index))
    assert.ok(descriptor && Object.hasOwn(descriptor, 'value'), 'Array accessors are not data')
    copy.push(descriptor.value)
  }
  return copy
}

function nonnegativeInteger(value, maximum = Number.MAX_SAFE_INTEGER) {
  assert.ok(Number.isSafeInteger(value) && value >= 0 && value <= maximum && !Object.is(value, -0), 'Nonnegative safe integer required')
  return value
}

function boundedText(value, maximumBytes) {
  assert.ok(typeof value === 'string' && value.length > 0 && value.length <= maximumBytes, 'Bounded text required')
  assert.ok(!value.includes('\0'), 'NUL is not permitted')
  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index)
    if (code >= 0xd800 && code <= 0xdbff) {
      const next = value.charCodeAt(++index)
      assert.ok(next >= 0xdc00 && next <= 0xdfff, 'Well-formed Unicode required')
    } else {
      assert.ok(code < 0xdc00 || code > 0xdfff, 'Well-formed Unicode required')
    }
  }
  const bytes = Buffer.byteLength(value, 'utf8')
  assert.ok(bytes <= maximumBytes, 'UTF-8 byte limit exceeded')
  return bytes
}

// These detached arrays contain metadata expectations only. They do not verify
// source bodies, resolve symlinks, or admit any destination or copy operation.
export function planRuntimeRowCandidate(input) {
  const request = dataObject(input, [['record', 'identityRecord'], ['record', 'identityRecord', 'linkRecord']])
  const record = dataObject(request.record, [['kind', 'stageRecordIndex', 'runtimeRoot', 'row']])
  assert.equal(record.kind, 'logical-row')
  const index = nonnegativeInteger(record.stageRecordIndex)
  const row = dataObject(record.row, [
    ['path', 'bytes', 'sha256', 'mode'],
    ['path', 'directory', 'mode'],
    ['path', 'symlink', 'mode'],
  ])
  const identityRecord = dataArray(request.identityRecord, 9)
  assert.equal(identityRecord[0], 0)
  assert.equal(identityRecord[1], index)
  const identity = identityRecord.slice(2)
  for (let field = 0; field < identity.length; field++) {
    const value = identity[field]
    assert.ok(typeof value === 'string' && value.length > 0 && value.length <= identityFieldLimit)
    assert.ok((field >= 5 ? /^-?(?:0|[1-9][0-9]*)$/ : /^(?:0|[1-9][0-9]*)$/).test(value))
    assert.notEqual(value, '-0')
  }
  assert.equal(identity[2], '501')
  const mode = nonnegativeInteger(row.mode, 0o177777)
  assert.equal(identity[3], String(mode))
  const tag = Object.hasOwn(row, 'directory') ? 1 : Object.hasOwn(row, 'symlink') ? 2 : 0
  assert.equal(mode & 0o170000, tag === 1 ? 0o040000 : tag === 2 ? 0o120000 : 0o100000)
  if (tag !== 2) assert.equal(mode & 0o022, 0)
  if (tag === 1) assert.equal(row.directory, true)

  boundedText(row.path, 335)
  assert.ok(row.path.split('/').every(part => part !== '' && part !== '.' && part !== '..'))
  let runtimeRoot, relative
  if (row.path === '.stage') {
    assert.equal(tag, 1)
    runtimeRoot = null
    relative = ''
  } else {
    const dsh = '.stage/dsh-runtime', node = '.stage/node-runtime'
    if (row.path === dsh || row.path.startsWith(dsh + '/')) runtimeRoot = 0
    else if (row.path === node || row.path.startsWith(node + '/')) runtimeRoot = 1
    else assert.fail('Path is outside the two literal runtime roots')
    relative = row.path.slice('.stage/'.length)
  }
  assert.equal(record.runtimeRoot, runtimeRoot)

  let suffix
  if (tag === 2) {
    assert.ok(Object.hasOwn(request, 'linkRecord'), 'Literal alias witness required')
    const link = dataArray(request.linkRecord, 3)
    assert.equal(link[0], 2)
    assert.equal(link[1], index)
    assert.equal(link[2], row.symlink)
    const bytes = boundedText(row.symlink, 196)
    assert.equal(identity[4], String(bytes))
    suffix = row.symlink
  } else {
    assert.ok(!Object.hasOwn(request, 'linkRecord'), 'Unexpected alias witness')
    if (tag === 0) {
      const bytes = nonnegativeInteger(row.bytes)
      assert.equal(identity[4], String(bytes))
      assert.ok(typeof row.sha256 === 'string' && /^[a-f0-9]{64}$/.test(row.sha256))
      suffix = row.sha256
    }
  }
  Object.freeze(identity)
  const candidate = [tag, index, runtimeRoot, relative, identity]
  if (tag !== 1) candidate.push(suffix)
  assert.ok(Buffer.byteLength(JSON.stringify(candidate), 'utf8') <= 65536)
  return Object.freeze(candidate)
}
