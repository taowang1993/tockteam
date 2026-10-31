import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fsyncSync, fstatSync, lstatSync, openSync, readSync, realpathSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, resolve } from 'node:path'
import { encodeSnapshotCheckpoint } from './saved-menu-snapshot-progress.mjs'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const fileIdentity = stat => ({ dev: String(stat.dev), ino: String(stat.ino), uid: String(stat.uid), mode: String(stat.mode), size: String(stat.size), ctimeNs: String(stat.ctimeNs) })

function useDescriptor(fd, operation) {
  const errors = []
  let result
  try { result = operation() } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Checkpoint operation and descriptor close failed')
  return result
}

function readOwner(path) {
  const selected = lstatSync(path, { bigint: true })
  assert.ok(selected.isFile() && !selected.isSymbolicLink() && selected.uid === BigInt(process.getuid()) && (Number(selected.mode) & 0o777) === 0o600)
  assert.ok(selected.size <= 512n * 1024n)
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  return useDescriptor(fd, () => {
    assert.deepEqual(fileIdentity(fstatSync(fd, { bigint: true })), fileIdentity(selected))
    const bytes = Buffer.allocUnsafe(Number(selected.size) + 1)
    let offset = 0
    while (offset < bytes.length) {
      const count = readSync(fd, bytes, offset, bytes.length - offset, null)
      if (!count) break
      offset += count
    }
    assert.equal(offset, Number(selected.size))
    assert.deepEqual(fileIdentity(fstatSync(fd, { bigint: true })), fileIdentity(selected))
    assert.deepEqual(fileIdentity(lstatSync(path, { bigint: true })), fileIdentity(selected))
    return { bytes: bytes.subarray(0, offset), identity: fileIdentity(selected) }
  })
}

/** Private writer for a creator-supplied directory identity; no cleanup authority. */
export function createSnapshotProgress({ directory, rootIdentity, ownerSha256 }) {
  assert.ok(isAbsolute(directory) && resolve(directory) === directory)
  assert.match(ownerSha256, /^[0-9a-f]{64}$/u)
  for (const key of ['dev', 'ino', 'uid']) assert.ok(Number.isSafeInteger(rootIdentity[key]) && rootIdentity[key] >= 0)
  const expectedRoot = { dev: rootIdentity.dev, ino: rootIdentity.ino, uid: rootIdentity.uid }
  const rootGuard = () => {
    const now = lstatSync(directory)
    assert.ok(now.isDirectory() && !now.isSymbolicLink() && (now.mode & 0o777) === 0o700 && now.uid === process.getuid())
    assert.deepEqual({ dev: now.dev, ino: now.ino, uid: now.uid }, expectedRoot)
    assert.equal(realpathSync(directory), directory)
  }
  rootGuard()
  const ownerPath = join(directory, 'owner.json'), original = readOwner(ownerPath)
  assert.equal(sha(original.bytes), ownerSha256)
  const guard = () => {
    rootGuard()
    const current = readOwner(ownerPath)
    assert.deepEqual(current.identity, original.identity)
    assert.ok(current.bytes.equals(original.bytes))
    rootGuard()
  }
  guard()
  let sequence = 0, failed = false, failure
  return Object.freeze({
    write(stage, metadata) {
      if (failed) throw new Error('Checkpoint writer is failed', { cause: failure })
      const bytes = encodeSnapshotCheckpoint({ sequence, stage, ownerSha256, metadata })
      try {
        guard()
        const selected = sequence, path = join(directory, `snapshot-progress-${String(selected).padStart(3, '0')}.json`)
        const fd = openSync(path, 'wx', 0o600)
        sequence++
        useDescriptor(fd, () => { writeFileSync(fd, bytes); fsyncSync(fd) })
        guard()
        return Object.freeze({ path, sequence: selected, bytes: bytes.length, sha256: sha(bytes) })
      } catch (error) {
        failed = true;failure = error
        throw error
      }
    },
  })
}
