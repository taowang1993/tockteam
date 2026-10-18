// Data-only capture preparation. Never launches an app or modifies source inputs.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'

const inside = (root, file) => {
  const value = relative(root, file)
  return value === '' || value !== '..' && !value.startsWith(`..${sep}`) && !isAbsolute(value)
}
const identity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'gid', 'mode', 'nlink', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))

export function readCaptureFile(input, { links = 1, maxBytes = 32 * 1024 ** 2, expectedIdentity } = {}) {
  const path = resolve(input)
  assert.ok(Number.isSafeInteger(maxBytes) && maxBytes > 0 && [1, 2, 3].includes(links), 'Finite bounded read-only input contract required')
  assert.equal(fs.realpathSync.native(path), path, 'Use a canonical regular input')
  const before = fs.lstatSync(path, { bigint: true })
  if (expectedIdentity) assert.deepEqual(identity(before), expectedIdentity, `Pinned original changed: ${path}`)
  assert.ok(before.isFile() && before.uid === BigInt(process.getuid()) && before.nlink === BigInt(links), `Regular input fence: ${path}`)
  assert.ok(before.size <= BigInt(maxBytes), `FILE_BYTE_CAP: ${path}`)
  const descriptor = fs.openSync(path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK)
  try {
    assert.deepEqual(identity(fs.fstatSync(descriptor, { bigint: true })), identity(before), `Input changed: ${path}`)
    const bytes = Buffer.alloc(Number(before.size))
    let offset = 0
    while (offset < bytes.length) {
      const count = fs.readSync(descriptor, bytes, offset, bytes.length - offset, null)
      assert.ok(count > 0, `Incomplete input: ${path}`)
      offset += count
    }
    assert.deepEqual(identity(fs.fstatSync(descriptor, { bigint: true })), identity(before), `Input changed: ${path}`)
    assert.deepEqual(identity(fs.lstatSync(path, { bigint: true })), identity(before), `Input changed: ${path}`)
    assert.equal(fs.realpathSync.native(path), path, `Input changed: ${path}`)
    return { path, identity: identity(before), sha256: createHash('sha256').update(bytes).digest('hex'), bytes }
  } finally { fs.closeSync(descriptor) }
}

// Metadata-only closure for an exact user-owned runtime leaf. No policy is applied.
export function inspectCaptureReadAliases(input) {
  assert.ok(typeof input === 'string' && isAbsolute(input) && input.length <= 4096, 'Exact absolute runtime leaf required')
  const started = Date.now(), seen = new Map(), paths = new Set([resolve(input)])
  let pending = resolve(input), aliases = 0, canonical
  const tuple = stat => stat.isDirectory()
    ? Object.fromEntries(['dev', 'ino', 'uid', 'gid', 'mode'].map(key => [key, String(stat[key])])) : identity(stat)
  while (!canonical) {
    assert.ok(Date.now() - started < 5000 && aliases <= 40, 'Runtime alias bound exceeded')
    const parts = pending.split(sep).filter(Boolean)
    let prefix = sep, redirected = false
    for (let index = 0; index < parts.length; index++) {
      assert.ok(Date.now() - started < 5000, 'Runtime alias deadline exceeded')
      prefix = join(prefix, parts[index])
      const stat = fs.lstatSync(prefix, { bigint: true }), key = tuple(stat)
      paths.add(prefix)
      if (seen.has(prefix)) assert.deepEqual(key, seen.get(prefix), 'Runtime alias identity changed')
      else seen.set(prefix, key)
      if (stat.isSymbolicLink()) {
        assert.equal(stat.uid, BigInt(process.getuid()), 'Foreign runtime alias')
        pending = resolve(dirname(prefix), fs.readlinkSync(prefix), ...parts.slice(index + 1))
        paths.add(pending); aliases++; redirected = true; break
      }
      if (index + 1 < parts.length) assert.ok(stat.isDirectory(), 'Runtime ancestor must be a directory')
      else {
        assert.ok(stat.isFile() && stat.uid === BigInt(process.getuid()) && stat.nlink === 1n, 'Owned singleton runtime leaf required')
        canonical = prefix
      }
    }
    assert.ok(redirected || canonical, 'Runtime leaf required')
  }
  assert.equal(fs.realpathSync.native(input), canonical, 'Runtime alias resolution changed')
  for (const [path, before] of seen) {
    assert.ok(Date.now() - started < 5000, 'Runtime alias deadline exceeded')
    assert.deepEqual(tuple(fs.lstatSync(path, { bigint: true })), before, 'Runtime alias identity changed')
  }
  assert.ok(Date.now() - started < 5000, 'Runtime alias deadline exceeded')
  return { declared: resolve(input), canonical, literalReadPaths: [...paths].sort(), observations: [...seen].map(([path, identity]) => ({ path, identity })) }
}

export function inspectCaptureTree(input, options = {}) {
  const { originalInputs = {}, ...bounds } = options
  const root = resolve(input), limits = { maxEntries: 1000000, maxBytes: 16 * 1024 ** 3, maxFileBytes: 128 * 1024 ** 2, timeoutMs: 60000, ...bounds }
  for (const key of ['maxEntries', 'maxBytes', 'maxFileBytes', 'timeoutMs']) assert.ok(Number.isSafeInteger(limits[key]) && limits[key] > 0, `Finite positive ${key} required`)
  assert.equal(fs.realpathSync.native(root), root, 'Capture source must be a canonical directory')
  const entries = [], started = Date.now()
  let files = 0, bytes = 0
  const walk = file => {
    assert.ok(entries.length < limits.maxEntries, `INVENTORY_ENTRY_CAP: ${file}; inspected=${entries.length}; limit=${limits.maxEntries}`)
    assert.ok(Date.now() - started < limits.timeoutMs, `INVENTORY_DEADLINE: ${file}`)
    const stat = fs.lstatSync(file, { bigint: true }), entry = { path: relative(root, file), identity: identity(stat) }
    assert.equal(stat.uid, BigInt(process.getuid()), `Foreign-owned input: ${file}`)
    if (stat.isSymbolicLink()) {
      const target = fs.realpathSync.native(file)
      assert.ok(inside(root, target), `Alias escapes source: ${file}`)
      assert.ok(fs.lstatSync(target).isDirectory(), `Content-leaf alias refused: ${file}`)
      Object.assign(entry, { kind: 'alias', target: relative(root, target), rawTarget: fs.readlinkSync(file) })
    } else if (stat.isDirectory()) entry.kind = 'directory'
    else {
      assert.ok(stat.isFile(), `Regular input required: ${file}`)
      if (originalInputs[file]) {
        assert.ok([1n, 2n, 3n].includes(stat.nlink), `Unsupported named link count: ${file}`)
        assert.deepEqual(identity(stat), originalInputs[file], `Pinned original changed: ${file}`)
      } else assert.equal(stat.nlink, 1n, `Regular singleton input required: ${file}`)
      assert.ok(stat.size <= BigInt(limits.maxFileBytes), `FILE_BYTE_CAP: ${file}`)
      files++; bytes += Number(stat.size)
      assert.ok(bytes <= limits.maxBytes, `INVENTORY_BYTE_CAP: ${file}`)
      entry.kind = 'file'
    }
    entries.push(entry)
    if (entry.kind === 'directory') for (const name of fs.readdirSync(file).sort()) walk(join(file, name))
  }
  walk(root)
  assert.equal(entries[0].kind, 'directory', 'Capture source must be a direct directory')
  return { root, entries, files, bytes, limits, elapsedMs: Date.now() - started }
}

function ownedPath(ownedRoot, file) {
  const root = fs.realpathSync.native(ownedRoot), stat = fs.lstatSync(root)
  assert.ok(inside(fs.realpathSync.native(tmpdir()), root) && stat.isDirectory() && stat.uid === process.getuid() && (stat.mode & 0o777) === 0o700, 'Use an owned 0700 temporary root')
  assert.ok(file !== root && inside(root, resolve(file)), 'Destination is outside owned root')
  let parent = dirname(resolve(file))
  while (parent !== root) {
    const metadata = fs.lstatSync(parent)
    assert.ok(metadata.isDirectory() && !metadata.isSymbolicLink() && metadata.uid === process.getuid(), `Unsafe destination parent: ${parent}`)
    parent = dirname(parent)
  }
  return root
}

function unchanged(inventory, entry) {
  const file = join(inventory.root, entry.path), stat = fs.lstatSync(file, { bigint: true })
  assert.deepEqual(identity(stat), entry.identity, `Input changed: ${file}`)
  if (entry.kind === 'alias') {
    assert.equal(fs.readlinkSync(file), entry.rawTarget, `Input changed: ${file}`)
    assert.equal(fs.realpathSync.native(file), join(inventory.root, entry.target), `Input changed: ${file}`)
  }
}

export function verifyCaptureInventory(inventory, budget = () => {}) {
  budget()
  assert.equal(fs.realpathSync.native(inventory.root), inventory.root, 'Input root changed')
  for (const entry of inventory.entries) { budget(); unchanged(inventory, entry) }
  budget()
}

export function copyCaptureTree(inventory, destination, { ownedRoot, timeoutMs = 180000 }) {
  destination = resolve(destination)
  ownedPath(ownedRoot, destination)
  assert.ok(!inside(inventory.root, resolve(destination)) && !inside(resolve(destination), inventory.root), 'Source and destination must be disjoint')
  assert.ok(Number.isSafeInteger(timeoutMs) && timeoutMs > 0, 'Finite positive copy deadline required')
  const started = Date.now(), budget = () => assert.ok(Date.now() - started < timeoutMs, 'CAPTURE_COPY_DEADLINE')
  const buffer = Buffer.alloc(1024 * 1024)
  fs.mkdirSync(destination, { mode: 0o700 }) // Exclusive; never reuse a prior artifact.
  for (const entry of inventory.entries) {
    budget(); unchanged(inventory, entry)
    const source = join(inventory.root, entry.path), target = join(destination, entry.path)
    if (entry.kind === 'directory') {
      if (entry.path) fs.mkdirSync(target, { mode: 0o700 })
    } else if (entry.kind === 'file') {
      const input = fs.openSync(source, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK)
      let output
      try {
        assert.deepEqual(identity(fs.fstatSync(input, { bigint: true })), entry.identity, `Input changed: ${source}`)
        const mode = Number(entry.identity.mode) & 0o111 ? 0o700 : 0o600
        output = fs.openSync(target, fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_EXCL | fs.constants.O_NOFOLLOW, mode)
        let copied = 0
        while (copied < Number(entry.identity.size)) {
          budget()
          const count = fs.readSync(input, buffer, 0, Math.min(buffer.length, Number(entry.identity.size) - copied), null)
          assert.ok(count > 0, `Incomplete input: ${source}`)
          let written = 0
          while (written < count) {
            budget()
            const countWritten = fs.writeSync(output, buffer, written, count - written, null)
            assert.ok(countWritten > 0, `Incomplete output: ${target}`)
            written += countWritten
          }
          copied += count
        }
        assert.deepEqual(identity(fs.fstatSync(input, { bigint: true })), entry.identity, `Input changed: ${source}`)
        const copiedStat = fs.fstatSync(output)
        assert.ok(copiedStat.isFile() && copiedStat.nlink === 1 && copiedStat.uid === process.getuid() && copiedStat.size === copied, `Unsafe copied file: ${target}`)
      } finally {
        fs.closeSync(input)
        if (output !== undefined) fs.closeSync(output)
      }
      unchanged(inventory, entry)
    }
  }
  for (const entry of inventory.entries.filter(entry => entry.kind === 'alias')) {
    budget(); unchanged(inventory, entry)
    const alias = join(destination, entry.path), target = join(destination, entry.target)
    assert.ok(fs.lstatSync(target).isDirectory() && fs.realpathSync.native(target) === target, 'Alias target is not a copied physical directory')
    fs.symlinkSync(relative(dirname(alias), target), alias)
  }
  verifyCaptureInventory(inventory, budget)
  budget()
  return { destination, files: inventory.files, bytes: inventory.bytes, aliases: inventory.entries.filter(entry => entry.kind === 'alias').length, elapsedMs: Date.now() - started }
}

export function verifyCaptureCopies(inputs, sourceRoot, targetRoot, { ownedRoot }) {
  sourceRoot = resolve(sourceRoot); targetRoot = resolve(targetRoot)
  ownedPath(ownedRoot, join(targetRoot, 'boundary-check'))
  assert.equal(fs.realpathSync.native(targetRoot), targetRoot)
  for (const input of inputs) {
    assert.ok(input.path !== sourceRoot && inside(sourceRoot, input.path), 'Original file outside admitted source root')
    const target = join(targetRoot, relative(sourceRoot, input.path))
    assert.equal(readCaptureFile(target).sha256, input.sha256, `Copied bytes changed: ${target}`)
  }
  return { files: inputs.length }
}

// Frozen preparers use cpSync's non-verbatim symlinks. Rebase only their newly
// owned directory aliases; source trees and content-leaf aliases remain untouched.
export function rebaseCaptureAliases(inventory, inputRoot, artifactRoot, { ownedRoot }) {
  ownedPath(ownedRoot, join(inputRoot, 'boundary-check'))
  ownedPath(ownedRoot, join(artifactRoot, 'boundary-check'))
  assert.equal(fs.realpathSync.native(inputRoot), inputRoot)
  assert.equal(fs.realpathSync.native(artifactRoot), artifactRoot)
  const aliases = inventory.entries.filter(entry => entry.kind === 'alias')
  for (const entry of aliases) {
    const alias = join(artifactRoot, entry.path), target = join(artifactRoot, entry.target)
    assert.ok(fs.lstatSync(alias).isSymbolicLink(), `Expected owned directory alias: ${alias}`)
    assert.equal(fs.realpathSync.native(alias), join(inputRoot, entry.target), `Unexpected alias target: ${alias}`)
    assert.ok(fs.lstatSync(target).isDirectory() && fs.realpathSync.native(target) === target, `Unsafe copied directory target: ${target}`)
  }
  for (const entry of aliases) {
    const alias = join(artifactRoot, entry.path), target = join(artifactRoot, entry.target)
    fs.unlinkSync(alias); fs.symlinkSync(relative(dirname(alias), target), alias)
    assert.equal(fs.realpathSync.native(alias), target)
  }
  return { aliases: aliases.length }
}
