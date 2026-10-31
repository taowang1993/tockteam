import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, fsyncSync, lstatSync, openSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, resolve, sep } from 'node:path'
import { gunzipSync, gzipSync } from 'node:zlib'

const workBase = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const maxFiles = 256
const maxFileBytes = 5 * 1024 * 1024
const maxTotalBytes = 32 * 1024 * 1024
const scope = 'Saved evidence only; no process/native/app execution'

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const sameSet = (left, right) => assert.deepEqual([...left].sort(), [...right].sort())

function assertLogicalName(name) {
  assert.equal(typeof name, 'string')
  assert.ok(name.length > 0 && !name.startsWith('/') && !name.includes('\\'))
  const segments = name.split('/')
  assert.ok(segments.every(segment => segment.length > 0 && segment !== '.' && segment !== '..'))
  return name
}

function identity(stat) {
  return {
    dev: stat.dev,
    ino: stat.ino,
    uid: stat.uid,
    size: stat.size,
    mode: stat.mode & 0o777n,
    mtimeNs: stat.mtimeNs,
    ctimeNs: stat.ctimeNs,
  }
}

function assertSameIdentity(actual, expected, message) {
  assert.deepEqual(identity(actual), expected, message)
}

function checkedPath(value, label) {
  assert.equal(typeof value, 'string', `${label} must be a path string`)
  assert.ok(isAbsolute(value), `${label} must be absolute`)
  assert.equal(resolve(value), value, `${label} must be normalized`)
  assert.equal(realpathSync(value), value, `${label} must be canonical`)
  return value
}

function readPinnedFile(path, expectedUid = BigInt(process.getuid())) {
  checkedPath(path, 'Source path')
  const before = lstatSync(path, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink(), 'Evidence source must be an ordinary file')
  assert.equal(before.uid, expectedUid, 'Evidence source owner changed')
  assert.ok(before.size <= BigInt(maxFileBytes), 'Evidence file exceeds its byte bound')
  const beforeIdentity = identity(before)
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW)
  let bytes
  let descriptorAfter
  try {
    const descriptorBefore = fstatSync(fd, { bigint: true })
    assert.ok(descriptorBefore.isFile())
    assertSameIdentity(descriptorBefore, beforeIdentity, 'Evidence source changed while opening')
    bytes = readFileSync(fd)
    descriptorAfter = fstatSync(fd, { bigint: true })
    assertSameIdentity(descriptorAfter, beforeIdentity, 'Evidence source changed while reading')
  } finally {
    closeSync(fd)
  }
  const after = lstatSync(path, { bigint: true })
  assert.ok(after.isFile() && !after.isSymbolicLink(), 'Evidence source changed type while reading')
  assertSameIdentity(after, beforeIdentity, 'Evidence source changed after reading')
  assert.equal(BigInt(bytes.length), before.size, 'Evidence source byte count changed')
  return { path, bytes, sha256: sha256(bytes), mode: Number(beforeIdentity.mode), pin: beforeIdentity }
}

function assertRootIdentity(rootRecord, rootPin, ownerRecord, ownerBytes) {
  const rootPath = rootRecord.path
  assert.equal(ownerRecord.root, rootPath, 'Owner record root path does not match its configured root')
  const currentRoot = lstatSync(rootPath, { bigint: true })
  assert.ok(currentRoot.isDirectory() && !currentRoot.isSymbolicLink(), 'Evidence root changed type')
  assertSameIdentity(currentRoot, rootPin, 'Evidence root identity changed')
  assert.equal(currentRoot.mode & 0o777n, 0o700n, 'Evidence root permissions changed')
  assert.equal(currentRoot.uid, BigInt(process.getuid()), 'Evidence root owner changed')
  assert.equal(realpathSync(rootPath), rootPath, 'Evidence root is no longer canonical')
  assert.equal(BigInt(ownerRecord.dev), currentRoot.dev, 'Owner record device does not match its root')
  assert.equal(BigInt(ownerRecord.ino), currentRoot.ino, 'Owner record inode does not match its root')
  assert.equal(BigInt(ownerRecord.uid), currentRoot.uid, 'Owner record uid does not match its root')
  const currentOwner = readPinnedFile(join(rootPath, 'owner.json'))
  assert.ok(currentOwner.bytes.equals(ownerBytes), 'Owner record bytes changed')
  return currentOwner
}

function frozenNames(owner) {
  assert.ok(Array.isArray(owner.frozenProofPins), 'Owner record has no frozen proof pins')
  const names = owner.frozenProofPins.map(pin => {
    const pinnedPath = typeof pin === 'string' ? pin : pin?.path
    assert.equal(typeof pinnedPath, 'string', 'Frozen proof pin must include a path')
    assert.ok(!pinnedPath.includes('\\') && !pinnedPath.split('/').includes('..'), 'Frozen proof pin path is unsafe')
    const name = basename(pinnedPath)
    assert.ok(name.length > 0 && name !== '.' && name !== '..' && !name.includes('/'))
    return name
  })
  assert.equal(new Set(names).size, names.length, 'Frozen proof pin names must be unique')
  return names
}

function assertRootEntries(rootRecord, owner, rootPin) {
  const rootPath = rootRecord.path
  const configured = rootRecord.topEntries
  assert.ok(Array.isArray(configured) && configured.every(name => typeof name === 'string'))
  assert.ok(configured.every(name => name.length > 0 && !name.includes('/') && name !== '.' && name !== '..'))
  assert.equal(new Set(configured).size, configured.length, 'Configured root entries must be unique')
  assert.ok(configured.includes('owner.json'), 'Configured root entries must include owner.json')
  assert.ok(configured.includes('frozen'), 'Configured root entries must include frozen/')
  const actual = readdirSync(rootPath)
  sameSet(actual, configured)

  const frozenPinNames = frozenNames(owner)
  for (const name of configured) {
    const source = join(rootPath, name)
    const stat = lstatSync(source, { bigint: true })
    if (name === 'frozen') {
      assert.ok(stat.isDirectory() && !stat.isSymbolicLink(), 'Frozen proof directory must be an ordinary directory')
      assert.equal(stat.uid, BigInt(process.getuid()), 'Frozen proof directory owner changed')
      sameSet(readdirSync(source), frozenPinNames)
      for (const pinnedName of frozenPinNames) {
        const frozenStat = lstatSync(join(source, pinnedName), { bigint: true })
        assert.ok(frozenStat.isFile() && !frozenStat.isSymbolicLink(), 'Frozen proof entry must be an ordinary file')
      }
    } else {
      assert.ok(stat.isFile() && !stat.isSymbolicLink(), `Configured root entry ${name} must be an ordinary file`)
    }
  }
  assertSameIdentity(lstatSync(rootPath, { bigint: true }), rootPin, 'Evidence root changed while checking entries')
  return frozenPinNames
}

function appendFile(records, logicalName, path, expectedUid) {
  assertLogicalName(logicalName)
  assert.ok(records.length < maxFiles, 'Evidence file count exceeds its bound')
  assert.ok(!records.some(record => record.name === logicalName), 'Evidence logical names must be unique')
  const record = readPinnedFile(path, expectedUid)
  const total = records.reduce((sum, item) => sum + item.bytes.length, 0) + record.bytes.length
  assert.ok(total <= maxTotalBytes, 'Evidence sources exceed their total byte bound')
  records.push({ name: logicalName, ...record })
  return records.at(-1)
}

function pinConfiguredRoot(rootRecord, allRecords) {
  assert.ok(rootRecord && typeof rootRecord.id === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/u.test(rootRecord.id))
  checkedPath(rootRecord.path, 'Evidence root')
  assert.ok(Array.isArray(rootRecord.topEntries) && rootRecord.topEntries.every(name => typeof name === 'string'))
  assert.ok(rootRecord.topEntries.includes('owner.json') && rootRecord.topEntries.includes('frozen'))
  assert.ok(rootRecord.topEntries.every(name => name.length > 0 && !name.includes('/') && !name.includes('\\') && name !== '.' && name !== '..'))
  assert.equal(new Set(rootRecord.topEntries).size, rootRecord.topEntries.length)
  const rootStat = lstatSync(rootRecord.path, { bigint: true })
  assert.ok(rootStat.isDirectory() && !rootStat.isSymbolicLink(), 'Evidence root must be a real directory')
  assert.equal(rootStat.uid, BigInt(process.getuid()), 'Evidence root must be owned by this user')
  assert.equal(rootStat.mode & 0o777n, 0o700n, 'Evidence root must have mode 0700')
  const rootPin = identity(rootStat)
  const ownerRecordFile = readPinnedFile(join(rootRecord.path, 'owner.json'))
  assert.equal(ownerRecordFile.sha256, rootRecord.ownerSha256, 'Owner record SHA-256 does not match configuration')
  const owner = JSON.parse(ownerRecordFile.bytes.toString('utf8'))
  assertRootIdentity(rootRecord, rootPin, owner, ownerRecordFile.bytes)
  const pinnedNames = assertRootEntries(rootRecord, owner, rootPin)
  const firstRecord = allRecords.length
  for (const name of rootRecord.topEntries) {
    if (name === 'frozen') {
      for (const frozenName of pinnedNames) {
        const file = appendFile(allRecords, `runs/${rootRecord.id}/frozen/${frozenName}`, join(rootRecord.path, 'frozen', frozenName), BigInt(process.getuid()))
        const pin = owner.frozenProofPins.find(item => basename(typeof item === 'string' ? item : item.path) === frozenName)
        if (pin && typeof pin === 'object' && typeof pin.sha256 === 'string') assert.equal(file.sha256, pin.sha256, `Frozen proof ${frozenName} does not match its owner pin`)
      }
    } else {
      const file = appendFile(allRecords, `runs/${rootRecord.id}/${name}`, join(rootRecord.path, name), BigInt(process.getuid()))
      if (name === 'owner.json') assert.equal(file.sha256, rootRecord.ownerSha256)
    }
  }
  assertRootIdentity(rootRecord, rootPin, owner, ownerRecordFile.bytes)
  return { rootRecord, rootPin, owner, ownerBytes: ownerRecordFile.bytes, records: allRecords.slice(firstRecord), frozenNames: pinnedNames }
}

function recheckRoot(state) {
  const { rootRecord, rootPin, owner, ownerBytes, frozenNames: expectedFrozenNames } = state
  const ownerFile = assertRootIdentity(rootRecord, rootPin, owner, ownerBytes)
  sameSet(readdirSync(rootRecord.path), rootRecord.topEntries)
  sameSet(assertRootEntries(rootRecord, owner, rootPin), expectedFrozenNames)
  return ownerFile
}

function recheckSources(rootStates, records) {
  for (const state of rootStates) recheckRoot(state)
  for (const record of records) {
    const current = readPinnedFile(record.path)
    assert.deepEqual(current.pin, record.pin, `Evidence source metadata changed: ${record.path}`)
    assert.equal(current.sha256, record.sha256, `Evidence source bytes changed: ${record.path}`)
    assert.ok(current.bytes.equals(record.bytes), `Evidence source content changed: ${record.path}`)
  }
  for (const state of rootStates) recheckRoot(state)
}

function writeExclusive(path, bytes) {
  checkedPath(dirname(path), 'Output directory')
  assert.equal(dirname(path), workBase, 'Outputs must be direct children of the task work directory')
  assert.equal(resolve(path), path, 'Output path must be normalized')
  const fd = openSync(path, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600)
  try {
    writeFileSync(fd, bytes)
    fsyncSync(fd)
  } finally {
    closeSync(fd)
  }
  const stat = lstatSync(path, { bigint: true })
  assert.ok(stat.isFile() && !stat.isSymbolicLink())
  assert.equal(stat.uid, BigInt(process.getuid()))
  assert.equal(stat.mode & 0o777n, 0o600n)
  const written = readFileSync(path)
  assert.ok(written.equals(bytes), `Written output bytes changed: ${path}`)
  return { bytes: written.length, sha256: sha256(written) }
}

function main() {
  assert.equal(typeof process.argv[2], 'string', 'Pass the configuration file path as argv[2]')
  const configPath = checkedPath(process.argv[2], 'Configuration file')
  assert.ok(configPath.startsWith(`${workBase}${sep}`), 'Configuration file must be under the task work directory')
  const configFile = readPinnedFile(configPath)
  const config = JSON.parse(configFile.bytes.toString('utf8'))
  assert.ok(Array.isArray(config.roots) && config.roots.length > 0)
  assert.ok(Array.isArray(config.extras))
  assert.equal(new Set(config.roots.map(root => root.id)).size, config.roots.length, 'Run ids must be unique')
  checkedPath(workBase, 'Task work directory')
  const outputGzip = config.outputGzip
  const outputReceipt = config.outputReceipt
  assert.ok(typeof outputGzip === 'string' && typeof outputReceipt === 'string')
  assert.ok(outputGzip !== outputReceipt, 'Output paths must be distinct')
  assert.equal(dirname(outputGzip), workBase, 'Gzip output must be in the task work directory')
  assert.equal(dirname(outputReceipt), workBase, 'Receipt output must be in the task work directory')
  assert.ok(basename(outputGzip).length > 0 && basename(outputReceipt).length > 0)

  const records = []
  const rootStates = config.roots.map(root => pinConfiguredRoot(root, records))
  for (const extra of config.extras) {
    assert.ok(extra && typeof extra.name === 'string')
    assertLogicalName(extra.name)
    assert.ok(typeof extra.path === 'string')
    appendFile(records, extra.name, extra.path, BigInt(process.getuid()))
  }
  assert.ok(records.length <= maxFiles)
  assert.ok(new Set(records.map(record => record.name)).size === records.length)
  const configuredCopy = records.filter(record => record.path === configPath)
  assert.equal(configuredCopy.length, 1, 'Configuration file must be included once as an extra evidence source')
  assert.deepEqual(configuredCopy[0].pin, configFile.pin, 'Configuration file changed while collecting evidence')
  assert.equal(configuredCopy[0].sha256, configFile.sha256, 'Configuration file bytes changed while collecting evidence')

  const scriptBytes = readFileSync(process.argv[1])
  const scriptPin = sha256(scriptBytes)
  const container = {
    schemaVersion: 1,
    scope,
    files: records.map(({ name, path, bytes, sha256: digest, mode }) => ({
      name,
      originPath: path,
      bytes: bytes.length,
      sha256: digest,
      mode,
      base64: bytes.toString('base64'),
    })),
  }
  const raw = Buffer.from(`${JSON.stringify(container)}\n`, 'utf8')
  const compressed = gzipSync(raw)
  assert.ok(gunzipSync(compressed).equals(raw), 'Gzip roundtrip must preserve exact raw bytes')
  const configPin = configFile.sha256

  recheckSources(rootStates, records)
  const gzipReceipt = writeExclusive(outputGzip, compressed)
  const writtenGzip = readPinnedFile(outputGzip)
  assert.ok(gunzipSync(writtenGzip.bytes).equals(raw), 'Written gzip output must preserve exact raw bytes')
  assert.equal(writtenGzip.sha256, gzipReceipt.sha256, 'Written gzip output SHA-256 changed')
  recheckSources(rootStates, records)

  const receipt = {
    schemaVersion: 1,
    configPin,
    scriptPin,
    fileCount: records.length,
    rawBytes: raw.length,
    rawSha256: sha256(raw),
    gzipBytes: gzipReceipt.bytes,
    gzipSha256: gzipReceipt.sha256,
    entries: records.map(({ name, path, bytes, sha256: digest, mode }) => ({ name, originPath: path, bytes: bytes.length, sha256: digest, mode })),
    checksPassed: true,
    scope,
  }
  const receiptBytes = Buffer.from(`${JSON.stringify(receipt)}\n`, 'utf8')
  const receiptWrite = writeExclusive(outputReceipt, receiptBytes)
  const writtenReceipt = readPinnedFile(outputReceipt)
  const finalGzip = readPinnedFile(outputGzip)
  assert.equal(writtenReceipt.sha256, receiptWrite.sha256, 'Written receipt SHA-256 changed')
  assert.equal(finalGzip.sha256, gzipReceipt.sha256, 'Written gzip output SHA-256 changed')
  recheckSources(rootStates, records)
  return { outputGzip, outputReceipt, fileCount: receipt.fileCount, rawBytes: receipt.rawBytes, gzipBytes: receipt.gzipBytes, gzipSha256: receipt.gzipSha256, scope: receipt.scope }
}

try {
  console.log(JSON.stringify(main()))
} catch (error) {
  console.error(error?.stack ?? String(error))
  process.exitCode = 1
}
