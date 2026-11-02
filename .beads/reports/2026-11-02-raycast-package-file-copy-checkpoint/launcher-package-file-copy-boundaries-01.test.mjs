import test from 'node:test'
import assert from 'node:assert/strict'
import { copyPinnedFile } from './launcher-package-file-copy-01.mjs'
import { fileCopyFixture, identity } from './launcher-package-file-copy-fixture-01.mjs'

function rejected(f) {
  let error
  try { copyPinnedFile(f.options, f.io) } catch (value) { error = value }
  assert.ok(error instanceof Error, 'copy must reject')
  return error
}

function failed(f) {
  const error = rejected(f)
  assert.equal(error.receipt.status, 'failed')
  assert.equal(error.receipt.destinationBytesVerified, false)
  assert.equal(error.receipt.status === 'copied', false)
  return error
}

function assertNoOutput(f) {
  assert.equal(f.nodes.has(f.target), false)
  assert.equal(f.fds.size, 0)
}

function assertClosed(f) {
  assert.equal(f.fds.size, 0)
  assert.equal(f.closed.size, 2)
}

test('copies an empty source and preserves its exact mode', () => {
  const f = fileCopyFixture(Buffer.alloc(0))
  const result = copyPinnedFile(f.options, f.io)
  assert.equal(result.copied.bytes, 0)
  assert.equal(f.nodes.get(f.target).content.length, 0)
  assert.equal(Number(f.nodes.get(f.target).stat.mode), Number(f.options.source.identity.mode))
  assert.equal(result.receipt.destinationBytesVerified, false)
  assertClosed(f)
})

test('preserves an existing destination when exclusive creation fails', () => {
  const f = fileCopyFixture(Buffer.from('new source'))
  const oldBytes = Buffer.from('old destination')
  const oldStat = { ...f.nodes.get(f.source).stat, ino: 99n, size: BigInt(oldBytes.length) }
  f.nodes.set(f.target, { stat: oldStat, content: Buffer.from(oldBytes) })
  const oldIdentity = identity(oldStat)
  const error = failed(f)
  assert.equal(error.receipt.destinationCreateAttempted, true)
  assert.equal(error.receipt.created, false)
  assert.deepEqual(f.nodes.get(f.target).content, oldBytes)
  assert.deepEqual(identity(f.nodes.get(f.target).stat), oldIdentity)
  assert.equal(f.fds.size, 0)
})

test('rejects source identity drift before creating output', () => {
  const f = fileCopyFixture()
  const original = f.io.lstatSync
  f.io.lstatSync = path => {
    const stat = original(path)
    if (path === f.source) stat.ctimeNs += 1n
    return stat
  }
  failed(f)
  assertNoOutput(f)
})

test('rejects a source path with the wrong owner before creating output', () => {
  const f = fileCopyFixture()
  const original = f.io.lstatSync
  f.io.lstatSync = path => {
    const stat = original(path)
    if (path === f.source) stat.uid += 1n
    return stat
  }
  failed(f)
  assertNoOutput(f)
})

test('rejects a source path that is not a regular file before creating output', () => {
  const f = fileCopyFixture()
  const original = f.io.lstatSync
  f.io.lstatSync = path => {
    const stat = original(path)
    if (path === f.source) stat.mode = 0o120777n
    return stat
  }
  failed(f)
  assertNoOutput(f)
})

test('rejects a multiply linked source before creating output', () => {
  const f = fileCopyFixture()
  const original = f.io.lstatSync
  f.io.lstatSync = path => {
    const stat = original(path)
    if (path === f.source) stat.nlink = 2n
    return stat
  }
  failed(f)
  assertNoOutput(f)
})

test('rejects destination parent drift before creating output', () => {
  const f = fileCopyFixture()
  const guard = f.options.guardDestination
  let changed = false
  f.options.guardDestination = () => {
    guard()
    if (!changed) {
      changed = true
      f.nodes.get(f.parent).stat.mtimeNs += 1n
    }
  }
  failed(f)
  assert.equal(changed, true)
  assertNoOutput(f)
})

test('preserves provisional output and closes descriptors when source grows', () => {
  const f = fileCopyFixture()
  const read = f.io.readSync
  let changed = false
  f.io.readSync = (...args) => {
    if (!changed) {
      changed = true
      const node = f.nodes.get(f.source)
      node.content = Buffer.concat([node.content, Buffer.from('x')])
    }
    return read(...args)
  }
  const error = failed(f)
  assert.equal(changed, true)
  assert.ok(f.nodes.has(f.target), 'provisional output is preserved')
  assert.equal(error.receipt.destinationBytesVerified, false)
  assertClosed(f)
})

test('preserves provisional output and closes descriptors when source truncates', () => {
  const f = fileCopyFixture()
  const read = f.io.readSync
  let changed = false
  f.io.readSync = (...args) => {
    if (!changed) {
      changed = true
      const node = f.nodes.get(f.source)
      node.content = node.content.subarray(0, node.content.length - 1)
    }
    return read(...args)
  }
  const error = failed(f)
  assert.equal(changed, true)
  assert.ok(f.nodes.has(f.target), 'provisional output is preserved')
  assert.equal(error.receipt.destinationBytesVerified, false)
  assertClosed(f)
})

test('preserves provisional output when copied bytes do not match the pinned digest', () => {
  const f = fileCopyFixture()
  f.options.source.sha256 = '0'.repeat(64)
  const error = failed(f)
  assert.ok(f.nodes.has(f.target))
  assert.equal(error.receipt.writtenBytes, f.content.length)
  assert.equal(error.receipt.destinationBytesVerified, false)
  assertClosed(f)
})

test('rejects zero write progress and preserves the partial destination', () => {
  const f = fileCopyFixture()
  f.io.writeSync = () => 0
  const error = failed(f)
  assert.ok(f.nodes.has(f.target))
  assert.equal(error.receipt.writtenBytes, 0)
  assertClosed(f)
})

test('rejects impossible write counts and preserves the partial destination', () => {
  const f = fileCopyFixture()
  f.io.writeSync = (_fd, _buffer, _offset, length) => length + 1
  const error = failed(f)
  assert.ok(f.nodes.has(f.target))
  assert.equal(error.receipt.destinationBytesVerified, false)
  assertClosed(f)
})

test('rejects destination descriptor identity drift during copying', () => {
  const f = fileCopyFixture()
  const write = f.io.writeSync
  let changed = false
  f.io.writeSync = (...args) => {
    const count = write(...args)
    if (!changed) {
      changed = true
      f.nodes.get(f.target).stat.ino += 1n
    }
    return count
  }
  failed(f)
  assert.equal(changed, true)
  assert.ok(f.nodes.has(f.target))
  assertClosed(f)
})

test('rejects a destination path that stops resolving canonically', () => {
  const f = fileCopyFixture()
  const realpath = f.io.realpathSync
  let changed = false
  const write = f.io.writeSync
  f.io.writeSync = (...args) => {
    const count = write(...args)
    changed = true
    return count
  }
  f.io.realpathSync = path => path === f.target && changed ? '/other/copy' : realpath(path)
  failed(f)
  assert.ok(f.nodes.has(f.target))
  assertClosed(f)
})

test('rejects a multiply linked destination during copying', () => {
  const f = fileCopyFixture()
  const write = f.io.writeSync
  let changed = false
  f.io.writeSync = (...args) => {
    const count = write(...args)
    if (!changed) {
      changed = true
      f.nodes.get(f.target).stat.nlink = 2n
    }
    return count
  }
  failed(f)
  assert.equal(changed, true)
  assert.ok(f.nodes.has(f.target))
  assertClosed(f)
})

test('closes both descriptors after fsync failure and keeps the output provisional', () => {
  const f = fileCopyFixture()
  f.io.fsyncSync = () => { throw new Error('injected fsync failure') }
  const error = failed(f)
  assert.ok(f.nodes.has(f.target))
  assertClosed(f)
  assert.equal(error.receipt.destinationBytesVerified, false)
})

test('attempts both descriptor closes and reports their failures', () => {
  const f = fileCopyFixture()
  const close = f.io.closeSync
  f.io.closeSync = fd => {
    close(fd)
    throw new Error('injected close failure')
  }
  const error = failed(f)
  assert.equal(f.closed.size, 2)
  assert.equal(f.fds.size, 0)
  assert.ok(error.cause instanceof AggregateError)
  assert.ok(f.nodes.has(f.target))
})

test('rejects a synchronous ancestor guard error before creating output', () => {
  const f = fileCopyFixture()
  f.options.guardSource = () => { throw new Error('guard failed') }
  failed(f)
  assertNoOutput(f)
})

test('rejects and absorbs a rejected thenable from an ancestor guard', () => {
  const f = fileCopyFixture()
  f.options.guardSource = () => Promise.reject(new Error('async guard rejected'))
  failed(f)
  assertNoOutput(f)
})

test('rejects asynchronous ancestor guards before creating output', () => {
  const f = fileCopyFixture()
  f.options.guardSource = async () => {}
  rejected(f)
  assertNoOutput(f)
})

test('rejects a destination mode that differs from the pinned source mode', () => {
  const f = fileCopyFixture()
  f.options.destination.mode = 0o100600
  rejected(f)
  assertNoOutput(f)
})

test('snapshots caller options before guard callbacks can mutate them', () => {
  const f = fileCopyFixture()
  const guard = f.options.guardSource
  let changed = false
  f.options.guardSource = () => {
    guard()
    if (!changed) {
      changed = true
      f.options.source.path = '/attacker/source'
      f.options.source.bytes = 1
      f.options.source.sha256 = '0'.repeat(64)
      f.options.destination.path = '/attacker/output'
    }
  }
  const result = copyPinnedFile(f.options, f.io)
  assert.equal(changed, true)
  assert.equal(result.copied.path, f.target)
  assert.equal(result.copied.bytes, f.content.length)
  assert.ok(f.nodes.get(f.target).content.equals(f.content))
  assertClosed(f)
})
