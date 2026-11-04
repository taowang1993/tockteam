import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { constants, openSync, closeSync, writeFileSync, fsyncSync, fstatSync, lstatSync, realpathSync, mkdtempSync, symlinkSync, linkSync, ftruncateSync, fchmodSync, readdirSync } from 'node:fs'
import { join, dirname } from 'node:path'

const WORK = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const KEYS = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs']
const full = stat => Object.freeze(Object.fromEntries(KEYS.map(key => [key, String(stat[key])])))
const stable = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(stat[key])]))
let files = 0, totalBytes = 0
const integer = value => Number.isSafeInteger(value) && value >= 0 && !Object.is(value, -0)
function reserve(bytes) {
  assert.ok(integer(bytes) && files < 8 && totalBytes + bytes <= 1048576, 'Fixture budget exceeded')
  files++; totalBytes += bytes
}
function throwErrors(errors) {
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Fixture operation and close failed', { cause: errors[0] })
}
function closeOwned(fd, errors) {
  if (fd !== undefined) try { closeSync(fd) } catch (error) { errors.push(error) }
}
function fillPattern(buffer, start, length) {
  for (let i = 0; i < length; i++) buffer[i] = (start + i) % 251
}
function assertSpan(start, bytes, limit) {
  assert.ok(integer(start) && integer(bytes) && BigInt(start) + BigInt(bytes) <= BigInt(limit), 'Invalid fixture span')
}

export function createPinnedSpanFixture(bytes = 64) {
  assert.ok(integer(bytes) && bytes <= 262144)
  assert.equal(process.cwd(), WORK); assert.equal(realpathSync(WORK), WORK)
  for (const key of ['O_NOFOLLOW', 'O_NONBLOCK']) assert.ok(Number.isInteger(constants[key]))
  const uid = BigInt(process.getuid()), workStat = lstatSync(WORK, { bigint: true })
  assert.ok(workStat.isDirectory() && !workStat.isSymbolicLink() && workStat.uid === uid && (workStat.mode & 0o022n) === 0n)
  const workIdentity = stable(workStat)
  reserve(bytes)
  const root = mkdtempSync(join(WORK, 'launcher-pinned-span-fixture-'))
  assert.equal(dirname(root), WORK); assert.equal(realpathSync(root), root)
  const initialRoot = lstatSync(root, { bigint: true })
  assert.ok(initialRoot.isDirectory() && !initialRoot.isSymbolicLink() && initialRoot.uid === uid)
  assert.equal(initialRoot.mode & 0o777n, 0o700n)
  console.log(JSON.stringify({ fixtureRootCreated: root, fixtureRetained: true }))
  const sourcePath = join(root, 'fixture.bin'), buffer = Buffer.alloc(65536), digest = createHash('sha256'), errors = []
  let fd, identity
  try {
    fd = openSync(sourcePath, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW | constants.O_NONBLOCK, 0o600)
    const first = fstatSync(fd, { bigint: true })
    assert.ok(first.isFile() && first.uid === uid && first.nlink === 1n)
    for (let offset = 0; offset < bytes;) {
      const length = Math.min(buffer.length, bytes - offset)
      fillPattern(buffer, offset, length); writeFileSync(fd, buffer.subarray(0, length)); digest.update(buffer.subarray(0, length)); offset += length
    }
    fsyncSync(fd)
    const last = fstatSync(fd, { bigint: true })
    assert.equal(last.size, BigInt(bytes)); assert.equal(last.dev, first.dev); assert.equal(last.ino, first.ino)
    assert.ok(last.isFile() && last.uid === uid && last.nlink === 1n && (last.mode & 0o777n) === 0o600n)
    identity = full(last)
  } catch (error) { errors.push(error) }
  finally { closeOwned(fd, errors); fd = undefined }
  throwErrors(errors)
  assert.deepEqual(full(lstatSync(sourcePath, { bigint: true })), identity)
  const sourcePin = Object.freeze({ path: sourcePath, bytes, sha256: digest.digest('hex'), identity })
  let rootIdentity = full(lstatSync(root, { bigint: true })), ownedIdentity = identity, ownedBytes = bytes
  const knownPaths = new Set([sourcePath]), mutations = []
  function guardSource() {
    assert.equal(realpathSync(WORK), WORK)
    const currentWork = lstatSync(WORK, { bigint: true })
    assert.ok(currentWork.isDirectory() && !currentWork.isSymbolicLink())
    assert.deepEqual(stable(currentWork), workIdentity)
    assert.equal(realpathSync(root), root)
    const currentRoot = lstatSync(root, { bigint: true })
    assert.ok(currentRoot.isDirectory() && !currentRoot.isSymbolicLink() && currentRoot.uid === uid)
    assert.equal(currentRoot.mode & 0o777n, 0o700n); assert.deepEqual(full(currentRoot), rootIdentity)
  }
  function target() {
    guardSource(); assert.equal(realpathSync(sourcePath), sourcePath)
    const stat = lstatSync(sourcePath, { bigint: true })
    assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.uid === uid)
    assert.deepEqual(full(stat), ownedIdentity); return stat
  }
  function expectedSha256(start, length) {
    assertSpan(start, length, bytes)
    const hash = createHash('sha256'), chunk = Buffer.alloc(65536)
    for (let done = 0; done < length;) {
      const count = Math.min(chunk.length, length - done); fillPattern(chunk, start + done, count); hash.update(chunk.subarray(0, count)); done += count
    }
    return hash.digest('hex')
  }
  function currentPin() {
    return Object.freeze({ path: sourcePath, bytes: ownedBytes, sha256: expectedSha256(0, ownedBytes), identity: ownedIdentity })
  }
  function mutateFile(kind, value) {
    const before = target(); assert.equal(before.nlink, 1n)
    const failures = []; let writer, after
    try {
      writer = openSync(sourcePath, constants.O_WRONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
      assert.deepEqual(full(fstatSync(writer, { bigint: true })), ownedIdentity)
      if (kind === 'truncate') { assert.ok(ownedBytes > 0); ftruncateSync(writer, ownedBytes - 1) }
      else { assert.ok([0o600, 0o620, 0o602, 0o622].includes(value)); fchmodSync(writer, value) }
      fsyncSync(writer); const changed = fstatSync(writer, { bigint: true })
      assert.ok(changed.isFile() && changed.uid === uid && changed.nlink === 1n)
      assert.equal(changed.dev, before.dev); assert.equal(changed.ino, before.ino)
      if (kind === 'truncate') { assert.equal(changed.size, BigInt(ownedBytes - 1)); assert.equal(changed.mode, before.mode) }
      else { assert.equal(changed.size, before.size); assert.equal(changed.mtimeNs, before.mtimeNs); assert.equal(changed.mode & 0o777n, BigInt(value)); assert.equal(changed.mode & 0o170000n, before.mode & 0o170000n) }
      after = full(changed)
    } catch (error) { failures.push(error) }
    finally { closeOwned(writer, failures); writer = undefined }
    throwErrors(failures); assert.deepEqual(full(lstatSync(sourcePath, { bigint: true })), after)
    guardSource(); ownedIdentity = after; ownedBytes = Number(after.size); mutations.push({ kind, value: value ?? null, before: full(before), after })
    return currentPin()
  }
  function alias(kind) {
    const before = target(); assert.equal(before.nlink, 1n)
    const aliasPath = join(root, kind === 'symlink' ? 'link.bin' : 'hardlink.bin')
    assert.ok(!knownPaths.has(aliasPath)); assert.throws(() => lstatSync(aliasPath), { code: 'ENOENT' })
    reserve(kind === 'symlink' ? Buffer.byteLength('fixture.bin') : ownedBytes)
    if (kind === 'symlink') symlinkSync('fixture.bin', aliasPath)
    else linkSync(sourcePath, aliasPath)
    knownPaths.add(aliasPath)
    assert.deepEqual(readdirSync(root).sort(), [...knownPaths].map(p => p.slice(root.length + 1)).sort(), 'Unknown fixture path appeared')
    const changedRoot = lstatSync(root, { bigint: true })
    assert.ok(changedRoot.isDirectory() && !changedRoot.isSymbolicLink() && changedRoot.uid === uid)
    for (const key of ['dev', 'ino', 'uid', 'mode']) assert.equal(String(changedRoot[key]), rootIdentity[key])
    rootIdentity = full(changedRoot)
    const aliasStat = lstatSync(aliasPath, { bigint: true }), after = lstatSync(sourcePath, { bigint: true })
    assert.ok(kind === 'symlink' ? aliasStat.isSymbolicLink() : aliasStat.isFile())
    if (kind === 'symlink') assert.deepEqual(full(after), full(before))
    else { for (const key of ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs']) assert.equal(after[key], before[key]); assert.equal(after.nlink, before.nlink + 1n); assert.deepEqual(full(aliasStat), full(after)) }
    ownedIdentity = full(after); mutations.push({ kind, path: aliasPath, identity: full(aliasStat), sourceAfter: ownedIdentity })
    guardSource()
    return kind === 'symlink' ? Object.freeze({ ...currentPin(), path: aliasPath }) : currentPin()
  }
  return {
    root, sourcePin, guardSource,
    expectedContent(start, length) { assertSpan(start, length, bytes); assert.ok(length <= 65536); const output = Buffer.alloc(length); fillPattern(output, start, length); return output },
    expectedSha256,
    truncateOwnedByOne() { return mutateFile('truncate') },
    setOwnedMode(mode) { return mutateFile('mode', mode) },
    makeSymlinkPin() { return alias('symlink') },
    makeHardlinkPin() { return alias('hardlink') },
    manifest() { target(); return { root, rootIdentity, sourcePin, currentOwnedPin: currentPin(), knownPaths: [...knownPaths], mutations: [...mutations], fileCount: files, totalSyntheticBytes: totalBytes } },
  }
}
