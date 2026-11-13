import assert from 'node:assert/strict'
import { constants as fsConstants, closeSync, fstatSync, fsyncSync, ftruncateSync, lstatSync, openSync, realpathSync, writeSync } from 'node:fs'
import { join, resolve } from 'node:path'

const RECEIPT_NAME = 'prelaunch-ownership.json'
const MAX_ROOTS = 16
const MAX_PATH_BYTES = 1024
const MAX_RECEIPT_BYTES = 32 * 1024
const identity = stat => ({ dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode })
const fileVersion = stat => [stat.dev, stat.ino, stat.uid, stat.mode, stat.nlink, stat.size, stat.mtimeMs, stat.ctimeMs]
const sameIdentity = (actual, expected) => actual.dev === expected.dev && actual.ino === expected.ino
  && actual.uid === expected.uid && actual.mode === expected.mode

function directoryIdentity(path, label) {
  assert.equal(resolve(path), path, `${label} must be canonical`)
  const stat = lstatSync(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid?.()
    && (stat.mode & 0o077) === 0, `${label} must be an owned private directory`)
  assert.equal(realpathSync(path), path, `${label} must not resolve through a symlink`)
  return identity(stat)
}

function writeAll(fd, bytes) {
  let offset = 0
  while (offset < bytes.length) {
    const written = writeSync(fd, bytes, offset, bytes.length - offset, null)
    assert.ok(written > 0, 'Could not persist the bounded ownership receipt')
    offset += written
  }
}

export function createOwnedFilePickerSetupOwnership({ root, receiptName = RECEIPT_NAME } = {}) {
  assert.ok([RECEIPT_NAME, 'runtime-prelaunch-ownership.json'].includes(receiptName), 'Unexpected FilePicker ownership receipt name')
  const rootIdentity = directoryIdentity(root, 'FilePicker setup receipt root')
  const receiptPath = join(root, receiptName)
  const roots = [{ path: root, purpose: 'profile-and-proof-root', identity: rootIdentity, status: 'owned' }]
  let receiptIdentity
  let receiptVersion
  let phase = 'prelaunch-setup'
  let transferred = false
  let failure

  const assertReceiptRoot = () => {
    assert.ok(sameIdentity(directoryIdentity(root, 'FilePicker setup receipt root'), rootIdentity),
      'FilePicker setup receipt root identity changed')
  }
  const assertReceiptFile = () => {
    const stat = lstatSync(receiptPath)
    assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.nlink === 1 && stat.uid === process.getuid?.()
      && (stat.mode & 0o077) === 0, 'FilePicker ownership receipt must remain private and regular')
    assert.ok(receiptIdentity && sameIdentity(identity(stat), receiptIdentity), 'FilePicker ownership receipt identity changed')
    assert.deepEqual(fileVersion(stat), receiptVersion, 'FilePicker ownership receipt contents changed')
    return stat
  }
  const payload = () => ({
    schema: 'owned-file-picker-prelaunch-ownership/v1',
    phase,
    root,
    roots,
    appSpawned: false,
    failure,
  })
  const publish = () => {
    assertReceiptRoot()
    const bytes = Buffer.from(JSON.stringify(payload(), null, 2) + '\n')
    assert.ok(bytes.length <= MAX_RECEIPT_BYTES, 'FilePicker ownership receipt exceeded its bound')
    let fd
    try {
      if (receiptIdentity === undefined) {
        fd = openSync(receiptPath, fsConstants.O_WRONLY | fsConstants.O_CREAT | fsConstants.O_EXCL
          | fsConstants.O_NOFOLLOW | fsConstants.O_NONBLOCK, 0o600)
        const stat = fstatSync(fd)
        assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.nlink === 1 && stat.uid === process.getuid?.()
          && (stat.mode & 0o077) === 0, 'FilePicker ownership receipt must be a private regular file')
        receiptIdentity = identity(stat)
      } else {
        assertReceiptFile()
        fd = openSync(receiptPath, fsConstants.O_WRONLY | fsConstants.O_NOFOLLOW | fsConstants.O_NONBLOCK)
        const stat = fstatSync(fd)
        assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.nlink === 1
          && sameIdentity(identity(stat), receiptIdentity), 'FilePicker ownership receipt changed before update')
        assert.deepEqual(fileVersion(stat), receiptVersion, 'FilePicker ownership receipt contents changed before update')
        ftruncateSync(fd, 0)
      }
      writeAll(fd, bytes)
      fsyncSync(fd)
      const after = fstatSync(fd)
      assert.ok(after.isFile() && !after.isSymbolicLink() && after.nlink === 1
        && sameIdentity(identity(after), receiptIdentity), 'FilePicker ownership receipt changed while writing')
      receiptVersion = fileVersion(after)
      assertReceiptFile()
      assertReceiptRoot()
    } finally {
      if (fd !== undefined) closeSync(fd)
    }
    return receiptPath
  }
  const record = () => ({ schema: 'owned-file-picker-prelaunch-ownership/v1', phase, root, receiptPath, roots: roots.map(row => ({ ...row })), appSpawned: false, failure })

  return Object.freeze({
    root,
    receiptPath,
    publish,
    registerDirectory(path, purpose) {
      assert.ok(!transferred, 'FilePicker setup ownership already transferred to the supervisor')
      assert.ok(typeof purpose === 'string' && purpose.length > 0 && purpose.length <= 80)
      assert.ok(typeof path === 'string' && Buffer.byteLength(path) <= MAX_PATH_BYTES)
      assert.ok(roots.length < MAX_ROOTS, 'Too many FilePicker setup roots')
      assert.ok(!roots.some(row => row.path === path), 'FilePicker setup root was already registered')
      const row = { path, purpose, identity: undefined, status: 'identity-unverified' }
      roots.push(row)
      try {
        row.identity = directoryIdentity(path, `FilePicker ${purpose}`)
        row.status = 'owned'
        publish()
        return path
      } catch (error) {
        row.identityError = String(error?.message ?? error).slice(0, 256)
        try { publish() } catch { /* The original tracked parent remains the fallback record. */ }
        throw error
      }
    },
    transferToSupervisor() {
      assert.ok(!transferred, 'FilePicker setup ownership was already transferred')
      for (const row of roots) {
        assert.ok(sameIdentity(directoryIdentity(row.path, `FilePicker ${row.purpose}`), row.identity),
          `FilePicker ${row.purpose} identity changed before supervisor handoff`)
      }
      phase = 'supervisor-owns-runtime-cleanup'
      publish()
      for (const row of roots) {
        assert.ok(sameIdentity(directoryIdentity(row.path, `FilePicker ${row.purpose}`), row.identity),
          `FilePicker ${row.purpose} identity changed during supervisor handoff`)
      }
      transferred = true
      return record()
    },
    recordFailure(error) {
      if (transferred) return Object.freeze({ ...record(), status: 'already-transferred' })
      phase = 'prelaunch-setup-failed-held'
      failure = String(error?.message ?? error).slice(0, 2000)
      for (const row of roots) {
        try {
          const current = directoryIdentity(row.path, `FilePicker ${row.purpose}`)
          row.status = row.identity === undefined ? 'held-identity-unverified'
            : sameIdentity(current, row.identity) ? 'held-identity-confirmed' : 'held-identity-changed'
        } catch (identityError) {
          row.status = 'held-identity-unverified'
          row.identityError = String(identityError?.message ?? identityError).slice(0, 256)
        }
      }
      let receiptWritten = false
      try { publish(); receiptWritten = true }
      catch (receiptError) { failure = `${failure}; receipt update failed: ${String(receiptError?.message ?? receiptError).slice(0, 512)}` }
      return Object.freeze({ ...record(), status: 'held-for-review', receiptWritten })
    },
  })
}
