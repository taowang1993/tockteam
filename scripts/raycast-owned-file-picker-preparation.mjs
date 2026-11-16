// File-only preparation state. Reading this data never grants permission to open a window.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, existsSync, fstatSync, fsyncSync, lstatSync, openSync, readSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { fingerprintMacBundleFile, snapshotMacBundle } from './raycast-private-bundle.mjs'
import { OWNED_FILE_PICKER_COMMAND, OWNED_FILE_PICKER_DIGEST, OWNED_FILE_PICKER_FIXTURE_ID } from './raycast-owned-file-picker-proof-scene.mjs'

const repo = resolve(import.meta.dirname, '..')
const schema = 'owned-file-picker-prepared-stage/v1'
const maximumManifestBytes = 256 * 1024, maximumProtectedBytes = 8 * 1024 * 1024
const directoryKeys = ['dev', 'ino', 'uid', 'mode'], fileKeys = [...directoryKeys, 'size', 'mtimeMs', 'ctimeMs']
const identity = (stat, keys = directoryKeys) => Object.fromEntries(keys.map(key => [key, stat[key]]))
const closed = (value, keys) => {
  assert.ok(value && Object.getPrototypeOf(value) === Object.prototype, 'Prepared FilePicker data requires a plain object')
  assert.deepEqual(Object.keys(value).sort(), [...keys].sort(), 'Unknown or missing prepared FilePicker fields')
}
const canonicalPath = path => {
  assert.ok(typeof path === 'string' && path.length > 0 && Buffer.byteLength(path) <= 4096 && isAbsolute(path) && resolve(path) === path, 'Prepared FilePicker path must be canonical and absolute')
}
const digest = value => assert.match(value ?? '', /^[a-f0-9]{64}$/u, 'Prepared FilePicker requires a canonical digest')
function directory(path) {
  canonicalPath(path)
  const stat = lstatSync(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid() && (stat.mode & 0o077) === 0, 'Prepared FilePicker directory must remain private and owned')
  assert.equal(realpathSync(path), path, 'Prepared FilePicker directory must not traverse links')
  return identity(stat)
}
function locations(root, profileRoot) {
  canonicalPath(root); canonicalPath(profileRoot)
  const outer = dirname(root)
  assert.equal(root, join(outer, 'transition.noindex'))
  assert.equal(dirname(outer), join(repo, '.cache'), 'Prepared FilePicker requires an owned installation root')
  assert.match(basename(outer), /^raycast-installed-proof\.noindex-[A-Za-z0-9]+$/u)
  assert.equal(dirname(profileRoot), realpathSync('/tmp'), 'Prepared FilePicker requires a disposable profile root')
  assert.match(basename(profileRoot), /^raycast-packaged-desktop\.noindex-[A-Za-z0-9]+$/u)
  return { outer, fixture: join(root, 'first-party-command'), output: join(root, 'unpublished'),
    directories: [outer, root, profileRoot, join(profileRoot, 'user-data'), join(root, 'first-party-command'), join(root, 'unpublished')] }
}
function bindingsShape(value) {
  const objectLike = value !== null && (typeof value === 'object' || typeof value === 'function')
  const hasNativeTimeout = objectLike && Object.hasOwn(value, 'nativeTimeout')
  const hasNativeInterruption = objectLike && Object.hasOwn(value, 'nativeInterruption')
  assert.ok(!(hasNativeTimeout && hasNativeInterruption), 'Prepared native timeout and interruption bindings are mutually exclusive')
  if (hasNativeTimeout) assert.equal(value.nativeTimeout, true, 'Prepared native timeout marker must be true')
  if (hasNativeInterruption) assert.ok(value.nativeInterruption === 'owner-close' || value.nativeInterruption === 'replacement' || value.nativeInterruption === 'both',
    'Prepared native interruption must name an owned interruption mode')
  const nativeMode = hasNativeTimeout || hasNativeInterruption
  closed(value, ['sourceRevision', 'packageProof', 'playwrightModule', 'extendedDisplay', 'home', 'node',
    ...(hasNativeTimeout ? ['nativeTimeout', 'nativeObserver'] : hasNativeInterruption ? ['nativeInterruption', 'nativeObserver'] : [])])
  assert.match(value.sourceRevision, /^[a-f0-9]{40}$/u)
  closed(value.packageProof, ['path', 'sha256']); canonicalPath(value.packageProof.path); digest(value.packageProof.sha256)
  assert.ok(value.playwrightModule === null || typeof value.playwrightModule === 'string')
  if (value.playwrightModule !== null) canonicalPath(value.playwrightModule)
  assert.equal(typeof value.extendedDisplay, 'boolean')
  canonicalPath(value.home); canonicalPath(value.node)
  if (nativeMode) {
    const observer = value.nativeObserver
    closed(observer, ['path', 'bytes', 'sha256', 'identity'])
    canonicalPath(observer.path); digest(observer.sha256)
    assert.equal(basename(observer.path), 'native-menu-observer.node', 'Prepared native observer basename changed')
    assert.ok(Number.isSafeInteger(observer.bytes) && observer.bytes > 0 && observer.bytes <= 8 * 1024 * 1024,
      'Prepared native observer exceeds its byte bound')
    const keys = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs']
    closed(observer.identity, keys)
    for (const key of keys) assert.match(observer.identity[key], /^(?:0|[1-9]\d*)$/u, 'Prepared native observer identity must be canonical')
    assert.equal(observer.identity.size, String(observer.bytes), 'Prepared native observer size binding changed')
  }
}
function inputsShape(inputs) {
  closed(inputs, ['id', 'command', 'digest', 'sourceRoot', 'source', 'staged'])
  assert.equal(inputs.id, OWNED_FILE_PICKER_FIXTURE_ID); assert.equal(inputs.command, OWNED_FILE_PICKER_COMMAND)
  assert.equal(inputs.digest, OWNED_FILE_PICKER_DIGEST); canonicalPath(inputs.sourceRoot)
  assert.ok(inputs.source && typeof inputs.source === 'object' && !Array.isArray(inputs.source))
  assert.ok(inputs.staged && typeof inputs.staged === 'object' && !Array.isArray(inputs.staged))
  assert.deepEqual(JSON.parse(JSON.stringify(inputs)), inputs, 'Prepared inputs must be JSON data')
}
function tree(path) {
  directory(path)
  const snapshot = snapshotMacBundle(path), entries = [...snapshot.entries]
  for (const [, row] of entries) {
    assert.notEqual(row.kind, 'symlink', 'Prepared FilePicker data must not contain links')
    assert.equal(row.uid, String(process.getuid()), 'Prepared FilePicker data must remain owned')
    if (row.kind === 'file') assert.equal(row.nlink, '1', 'Prepared FilePicker data must not contain hard links')
  }
  return { bundle: snapshot.bundle, entries }
}
function pin(path, maximumBytes) {
  canonicalPath(path)
  const before = lstatSync(path)
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.nlink === 1 && before.uid === process.getuid() && (before.mode & 0o7777) === 0o600, 'Prepared FilePicker state must be a private single-link regular file')
  assert.ok(before.size > 0 && before.size <= maximumBytes, 'Prepared FilePicker state exceeds its size bound')
  assert.equal(realpathSync(path), path, 'Prepared FilePicker state must not traverse links')
  const result = fingerprintMacBundleFile(path)
  assert.deepEqual(identity(lstatSync(path), fileKeys), identity(before, fileKeys), 'Prepared FilePicker file identity changed')
  return { path, bytes: result.bytes, sha256: result.sha256, identity: identity(before, fileKeys) }
}
function readPinnedJson(reference, maximumBytes) {
  closed(reference, ['path', 'bytes', 'sha256', 'identity'])
  const actual = pin(reference.path, maximumBytes)
  assert.deepEqual(actual, reference, 'Prepared FilePicker file reference changed')
  const fd = openSync(reference.path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  let bytes
  try {
    const check = stat => {
      assert.ok(stat.isFile() && stat.nlink === 1, 'Prepared FilePicker state changed type or links')
      assert.deepEqual(identity(stat, fileKeys), reference.identity, 'Prepared FilePicker state changed while reading')
    }
    check(fstatSync(fd))
    bytes = Buffer.alloc(reference.bytes + 1)
    let count = 0
    while (count < bytes.length) {
      const read = readSync(fd, bytes, count, bytes.length - count, count)
      if (!read) break
      count += read
    }
    assert.equal(count, reference.bytes, 'Prepared FilePicker state changed size')
    check(fstatSync(fd)); check(lstatSync(reference.path))
    bytes = bytes.subarray(0, count)
  } finally { closeSync(fd) }
  // Verify the same bounded read, as well as the descriptor/path identities.
  assert.equal(createHash('sha256').update(bytes).digest('hex'), reference.sha256, 'Prepared FilePicker state digest changed')
  return JSON.parse(bytes.toString('utf8'))
}
function protectedInventory(files, expectedPaths) {
  assert.ok(Array.isArray(files) && files.length > 0 && files.length <= 100000, 'Prepared protected-file inventory exceeds its bound')
  const paths = []
  for (const file of files) {
    closed(file, ['path', 'sha256']); canonicalPath(file.path); digest(file.sha256)
    assert.ok(file.path.startsWith(repo + '/'), 'Prepared protected file is outside the repository')
    paths.push(file.path)
  }
  assert.equal(new Set(paths).size, paths.length, 'Prepared protected-file inventory has duplicates')
  if (expectedPaths) assert.deepEqual(paths, expectedPaths, 'Prepared protected-file inventory changed')
  for (const file of files) assert.equal(fingerprintMacBundleFile(file.path).sha256, file.sha256, 'Protected file changed since preparation')
}
function installationReference(reference, root) {
  closed(reference, ['schema', 'path', 'sha256', 'identity'])
  assert.equal(reference.schema, 'private-mac-installation-prepared-reference/v1')
  assert.equal(reference.path, join(root, 'prepared-installation.json'))
  const actual = pin(reference.path, maximumManifestBytes)
  assert.equal(actual.sha256, reference.sha256, 'Prepared installation reference changed')
  assert.deepEqual(actual.identity, reference.identity, 'Prepared installation identity changed')
  assert.equal(existsSync(join(root, 'prepared-installation.claimed')), false, 'Prepared installation was already consumed')
}

export function writeOwnedFilePickerPreparation(options) {
  const { root, profileRoot, inputs, bindings, protectedFiles } = options
  const paths = locations(root, profileRoot)
  bindingsShape(bindings); inputsShape(inputs); installationReference(options.installationReference, root)
  const directories = paths.directories.map(path => ({ path, identity: directory(path) }))
  assert.deepEqual(readdirSync(paths.output), [], 'Prepared output must be empty')
  protectedInventory(protectedFiles)
  const protectedFileReference = pin(join(root, 'protected-files.json'), maximumProtectedBytes)
  assert.deepEqual(readPinnedJson(protectedFileReference, maximumProtectedBytes), protectedFiles, 'Prepared protected inventory differs from disk')
  const state = { schema, root, profileRoot, directories, inputs, installationReference: options.installationReference,
    bindings, profile: tree(profileRoot), fixture: tree(paths.fixture), protectedFileReference }
  const bytes = Buffer.from(JSON.stringify(state) + '\n'), path = join(root, 'prepared-file-picker.json')
  assert.ok(bytes.length <= maximumManifestBytes, 'Prepared FilePicker manifest exceeds its size bound')
  for (const row of directories) assert.deepEqual(directory(row.path), row.identity, 'Prepared FilePicker directory identity changed')
  const fd = openSync(path, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600)
  try { writeFileSync(fd, bytes); fsyncSync(fd) } finally { closeSync(fd) }
  const reference = pin(path, maximumManifestBytes)
  assert.deepEqual(readPinnedJson(reference, maximumManifestBytes), state, 'Prepared FilePicker manifest changed during publication')
  return { path, sha256: reference.sha256 }
}

export function readOwnedFilePickerPreparation(options) {
  canonicalPath(options.path); digest(options.sha256); bindingsShape(options.bindings)
  const reference = pin(options.path, maximumManifestBytes)
  assert.equal(reference.sha256, options.sha256, 'Prepared FilePicker manifest digest changed')
  const state = readPinnedJson(reference, maximumManifestBytes)
  closed(state, ['schema', 'root', 'profileRoot', 'directories', 'inputs', 'installationReference', 'bindings', 'profile', 'fixture', 'protectedFileReference'])
  assert.equal(state.schema, schema, 'Unknown prepared FilePicker schema')
  const paths = locations(state.root, state.profileRoot)
  assert.equal(options.path, join(state.root, 'prepared-file-picker.json'), 'Unexpected prepared FilePicker manifest path')
  bindingsShape(state.bindings); inputsShape(state.inputs)
  assert.deepEqual(state.bindings, options.bindings, 'Prepared FilePicker source or execution bindings changed')
  assert.equal(state.inputs.sourceRoot, options.inputRoot, 'Prepared FilePicker input root changed')
  assert.deepEqual(state.inputs.source, options.inputSnapshot, 'Prepared FilePicker input snapshot changed')
  assert.ok(Array.isArray(state.directories) && state.directories.length === paths.directories.length)
  assert.deepEqual(state.directories.map(row => row.path), paths.directories, 'Prepared FilePicker directory paths changed')
  for (const row of state.directories) { closed(row, ['path', 'identity']); assert.deepEqual(directory(row.path), row.identity, 'Prepared FilePicker directory identity changed') }
  assert.deepEqual(tree(state.profileRoot), state.profile, 'Prepared FilePicker profile changed')
  assert.deepEqual(tree(paths.fixture), state.fixture, 'Prepared FilePicker fixture changed')
  assert.deepEqual(readdirSync(paths.output), [], 'Prepared FilePicker output contains foreign entries')
  installationReference(state.installationReference, state.root)
  assert.equal(state.protectedFileReference?.path, join(state.root, 'protected-files.json'), 'Unexpected protected-file reference path')
  const protectedFiles = readPinnedJson(state.protectedFileReference, maximumProtectedBytes)
  assert.ok(Array.isArray(options.protectedPaths), 'Current protected-file paths are required')
  protectedInventory(protectedFiles, options.protectedPaths)
  return { ...state, protectedFiles }
}
