import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, realpathSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { types } from 'node:util'

const identityFields = ['phase', 'childPid', 'parentPid', 'ownerSha256', 'rootDev', 'rootIno', 'rootUid']

function ownRecord(value, fields) {
  if (!value || typeof value !== 'object' || types.isProxy(value)) throw new TypeError('Require an own custody record')
  const prototype = Object.getPrototypeOf(value)
  if (prototype !== Object.prototype && prototype !== null) throw new TypeError('Require a plain custody record')
  const descriptors = Object.getOwnPropertyDescriptors(value), keys = Reflect.ownKeys(descriptors)
  if (keys.length !== fields.length || keys.some(key => !fields.includes(key))) throw new TypeError('Invalid custody fields')
  const result = Object.create(null)
  for (const field of fields) {
    const descriptor = descriptors[field]
    if (!descriptor || !Object.hasOwn(descriptor, 'value')) throw new TypeError('Require own custody data values')
    result[field] = descriptor.value
  }
  return result
}

function validIdentity(value) {
  if (!['success', 'failure', 'hold'].includes(value.phase)) return false
  if (!Number.isSafeInteger(value.childPid) || value.childPid <= 1 || !Number.isSafeInteger(value.parentPid) || value.parentPid <= 1 || value.childPid === value.parentPid) return false
  if (typeof value.ownerSha256 !== 'string' || !/^[0-9a-f]{64}$/u.test(value.ownerSha256)) return false
  for (const field of ['rootDev', 'rootIno', 'rootUid']) {
    const scalar = value[field]
    if (typeof scalar !== 'string' || !/^(?:0|[1-9][0-9]{0,19})$/u.test(scalar) || BigInt(scalar) > 18446744073709551615n) return false
  }
  return true
}

/** Pure envelope validation only. The caller supplies actual current identities; no PID authority. */
export function validateSnapshotCustodyRelease(message, expected) {
  const actual = ownRecord(message, ['type', ...identityFields]), original = ownRecord(expected, identityFields)
  if (actual.type !== 'captured' || !validIdentity(actual) || !validIdentity(original)) throw new TypeError('Invalid custody identity')
  for (const field of identityFields) if (actual[field] !== original[field]) throw new TypeError(`Custody ${field} does not match`)
  return Object.freeze({ ...actual })
}

const fileIdentity = stat => ({ dev: String(stat.dev), ino: String(stat.ino), uid: String(stat.uid), mode: String(stat.mode), size: String(stat.size), ctimeNs: String(stat.ctimeNs) })
export function readSnapshotCustodyOwner(path) {
  const selected = lstatSync(path, { bigint: true })
  assert.ok(selected.isFile() && !selected.isSymbolicLink() && selected.uid === BigInt(process.getuid()) && (Number(selected.mode) & 0o777) === 0o600 && selected.size <= 16384n)
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK), errors = []
  let bytes
  try {
    assert.deepEqual(fileIdentity(fstatSync(fd, { bigint: true })), fileIdentity(selected))
    const buffer = Buffer.alloc(Number(selected.size) + 1)
    let offset = 0
    while (offset < buffer.length) {
      const count = readSync(fd, buffer, offset, buffer.length - offset, null)
      if (!count) break
      offset += count
    }
    assert.equal(offset, Number(selected.size))
    assert.deepEqual(fileIdentity(fstatSync(fd, { bigint: true })), fileIdentity(selected))
    assert.deepEqual(fileIdentity(lstatSync(path, { bigint: true })), fileIdentity(selected))
    bytes = buffer.subarray(0, offset)
  } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Custody owner read and close failed')
  return Object.freeze({ bytes, identity: Object.freeze(fileIdentity(selected)) })
}

/** Closed inert CLI child for a separately reviewed future small custody run. */
async function main() {
  const repository = '/Users/taowang/projects/tockteam', workBase = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
  assert.equal(realpathSync(process.execPath), join(repository, '.stage/node-runtime/bin/node'))
  assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
  assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.equal(process.arch, 'arm64'); assert.equal(process.platform, 'darwin')
  assert.equal(process.argv.length, 3); assert.deepEqual(process.execArgv, [])
  for (const key of ['NODE_OPTIONS', 'NODE_PATH', 'ELECTRON_RUN_AS_NODE', 'NODE_V8_COVERAGE', 'NODE_COMPILE_CACHE']) assert.equal(process.env[key], undefined)
  assert.equal(process.env.NODE_DISABLE_COMPILE_CACHE, '1')
  assert.ok(typeof process.env.HOME === 'string' && process.env.HOME.length > 0)
  assert.ok(typeof process.send === 'function' && process.connected)
  const phase = process.argv[2], root = process.env.TOCKTEAM_SNAPSHOT_CUSTODY_ROOT, ownerSha256 = process.env.TOCKTEAM_SNAPSHOT_CUSTODY_OWNER_SHA256
  assert.ok(['success', 'failure', 'hold'].includes(phase))
  assert.ok(typeof root === 'string' && resolve(root) === root && dirname(root) === workBase)
  assert.match(basename(root), /^saved-menu-custody\.noindex-[A-Za-z0-9][A-Za-z0-9-]{0,63}$/u)
  assert.match(ownerSha256, /^[0-9a-f]{64}$/u)
  const pin = path => {
    const stat = lstatSync(path, { bigint: true })
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (Number(stat.mode) & 0o777) === 0o700)
    assert.equal(realpathSync(path), path)
    return { dev: String(stat.dev), ino: String(stat.ino), uid: String(stat.uid), mode: String(stat.mode) }
  }
  const rootPin = pin(root), temporary = join(root, `${phase}-tmp.noindex`), temporaryPin = pin(temporary)
  for (const key of ['TMPDIR', 'TMP', 'TEMP']) assert.equal(process.env[key], temporary)
  const verify = () => {
    assert.deepEqual(pin(root), rootPin); assert.deepEqual(pin(temporary), temporaryPin)
    assert.equal(createHash('sha256').update(readSnapshotCustodyOwner(join(root, 'owner.json')).bytes).digest('hex'), ownerSha256)
  }
  verify()
  const expected = { phase, childPid: process.pid, parentPid: process.ppid, ownerSha256, rootDev: rootPin.dev, rootIno: rootPin.ino, rootUid: rootPin.uid }
  let onMessage, onDisconnect
  const release = new Promise((resolveRelease, rejectRelease) => {
    onMessage = message => resolveRelease(message)
    onDisconnect = () => rejectRelease(new Error('Custody parent disconnected before release'))
    process.once('message', onMessage); process.once('disconnect', onDisconnect)
  })
  // A lost parent/channel cannot leave this inert child alive indefinitely.
  const fallback = setTimeout(() => { process.exitCode = 9; if (process.connected) process.disconnect() }, 10000)
  try {
    validateSnapshotCustodyRelease(await release, expected)
    process.removeListener('disconnect', onDisconnect)
    verify()
    await new Promise((resolveReady, rejectReady) => process.send({ type: 'ready', ...expected }, error => error ? rejectReady(error) : resolveReady()))
    process.stdout.write(JSON.stringify({ event: 'custody-ready', phase, pid: process.pid, parentPid: process.ppid }) + '\n')
    if (phase === 'hold') {
      await new Promise(resolveDisconnect => { if (process.connected) process.once('disconnect', resolveDisconnect); else resolveDisconnect() })
      process.exitCode = 9
    } else process.exitCode = phase === 'success' ? 0 : 7
  } finally {
    clearTimeout(fallback)
    process.removeListener('message', onMessage); process.removeListener('disconnect', onDisconnect)
    if (process.connected) process.disconnect()
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { await main() }
  catch (error) { process.stderr.write(String(error?.stack ?? error).slice(0, 8192) + '\n'); process.exitCode = 9 }
}
