// File-only preparation state. Reading this data never grants permission to open a window.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, existsSync, fstatSync, fsyncSync, lstatSync, openSync, readSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { fingerprintMacBundle, fingerprintMacBundleFile, snapshotMacBundle } from './raycast-private-bundle.mjs'
import { adoptPrivateMacInstallation } from './raycast-private-installation.mjs'
import { LAUNCHER_OWNED_PREFERENCE_PICKERS_FIXTURE } from '../src/launcher-proof-mode.ts'
import {
  PREFERENCE_PICKER_EXPECTED_APPLICATION,
  PREFERENCE_PICKER_FIXTURE_MANIFEST,
  PREFERENCE_PICKER_PACKAGE_JSON,
  PREFERENCE_PICKER_SAMPLE_LAYOUT,
  PREFERENCE_PICKER_COMMAND_SOURCE,
} from './raycast-preference-picker-fixture.mjs'

const repo = resolve(import.meta.dirname, '..')
const schema = 'owned-preference-picker-prepared-stage/v1'
const maximumManifestBytes = 256 * 1024, maximumProtectedBytes = 8 * 1024 * 1024
const directoryKeys = ['dev', 'ino', 'uid', 'mode'], fileKeys = [...directoryKeys, 'size', 'mtimeMs', 'ctimeMs']
const identity = (stat, keys = directoryKeys) => Object.fromEntries(keys.map(key => [key, stat[key]]))
const packageManifest = JSON.parse(PREFERENCE_PICKER_PACKAGE_JSON)
const expectedSampleRootName = 'preference-picker-samples'
const expectedMissingRequired = ['fixtureFile', 'fixtureFolder', 'fixtureApplication']
const closed = (value, keys) => {
  assert.ok(value && Object.getPrototypeOf(value) === Object.prototype, 'Prepared preference-picker data requires a plain object')
  assert.deepEqual(Object.keys(value).sort(), [...keys].sort(), 'Unknown or missing prepared preference-picker fields')
}
const canonicalPath = path => {
  assert.ok(typeof path === 'string' && path.length > 0 && Buffer.byteLength(path) <= 4096 && isAbsolute(path) && resolve(path) === path, 'Prepared preference-picker path must be canonical and absolute')
}
const digest = value => assert.match(value ?? '', /^[a-f0-9]{64}$/u, 'Prepared preference-picker state requires a canonical digest')
function directory(path) {
  canonicalPath(path)
  const stat = lstatSync(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid() && (stat.mode & 0o077) === 0, 'Prepared preference-picker directory must remain private and owned')
  assert.equal(realpathSync(path), path, 'Prepared preference-picker directory must not traverse links')
  return identity(stat)
}
function locations(root, profileRoot) {
  canonicalPath(root); canonicalPath(profileRoot)
  const outer = dirname(root)
  assert.equal(root, join(outer, 'transition.noindex'))
  assert.equal(dirname(outer), join(repo, '.cache'), 'Prepared preference pickers require an owned installation root')
  assert.match(basename(outer), /^raycast-installed-proof\.noindex-[A-Za-z0-9]+$/u)
  assert.equal(dirname(profileRoot), realpathSync('/tmp'), 'Prepared preference pickers require a disposable profile root')
  assert.match(basename(profileRoot), /^raycast-packaged-desktop\.noindex-[A-Za-z0-9]+$/u)
  return { outer, fixture: join(root, 'first-party-command'), output: join(root, 'unpublished'),
    directories: [outer, root, profileRoot, join(profileRoot, 'user-data'), join(root, 'first-party-command'), join(root, 'unpublished')] }
}
function bindingsShape(value) {
  closed(value, ['sourceRevision', 'packageProof', 'playwrightModule', 'home', 'node'])
  assert.match(value.sourceRevision, /^[a-f0-9]{40}$/u)
  closed(value.packageProof, ['path', 'sha256']); canonicalPath(value.packageProof.path); digest(value.packageProof.sha256)
  assert.ok(value.playwrightModule === null || typeof value.playwrightModule === 'string')
  if (value.playwrightModule !== null) canonicalPath(value.playwrightModule)
  canonicalPath(value.home); canonicalPath(value.node)
}
function expectedExtensionSourceDigest() {
  const hash = createHash('sha256')
  for (const file of PREFERENCE_PICKER_SAMPLE_LAYOUT.extension.files) {
    const name = Buffer.from(file.relativePath, 'utf8'), content = Buffer.from(file.text, 'utf8')
    hash.update(`${name.length}:`).update(name).update(`${content.length}:`).update(content)
  }
  return hash.digest('hex')
}
function expectedSampleDigests() {
  const hash = value => createHash('sha256').update(value).digest('hex')
  return {
    visibleFile: hash(PREFERENCE_PICKER_SAMPLE_LAYOUT.visibleFile.text),
    infoPlist: hash(PREFERENCE_PICKER_SAMPLE_LAYOUT.application.infoPlist),
    executable: hash(PREFERENCE_PICKER_SAMPLE_LAYOUT.application.executableText),
    packageJson: hash(PREFERENCE_PICKER_PACKAGE_JSON),
    commandSource: hash(PREFERENCE_PICKER_COMMAND_SOURCE),
  }
}
function assertSampleLayout(profileRoot) {
  const sampleRoot = join(profileRoot, 'user-data', 'launcher', expectedSampleRootName)
  const appRoot = join(PREFERENCE_PICKER_SAMPLE_LAYOUT.application.relativePath)
  const extensionRoot = PREFERENCE_PICKER_SAMPLE_LAYOUT.extension.relativePath
  const directories = [
    '',
    PREFERENCE_PICKER_SAMPLE_LAYOUT.directory.relativePath,
    appRoot,
    join(appRoot, 'Contents'),
    join(appRoot, 'Contents', 'MacOS'),
    extensionRoot,
  ]
  const hash = value => createHash('sha256').update(value).digest('hex')
  const files = new Map([
    [PREFERENCE_PICKER_SAMPLE_LAYOUT.visibleFile.relativePath, { sha256: hash(PREFERENCE_PICKER_SAMPLE_LAYOUT.visibleFile.text), mode: 0o600 }],
    [join(appRoot, 'Contents', 'Info.plist'), { sha256: hash(PREFERENCE_PICKER_SAMPLE_LAYOUT.application.infoPlist), mode: 0o600 }],
    [join(appRoot, PREFERENCE_PICKER_SAMPLE_LAYOUT.application.executableRelativePath), { sha256: hash(PREFERENCE_PICKER_SAMPLE_LAYOUT.application.executableText), mode: 0o700 }],
    ...PREFERENCE_PICKER_SAMPLE_LAYOUT.extension.files.map(file => [
      join(extensionRoot, file.relativePath), { sha256: hash(file.text), mode: 0o600 },
    ]),
  ])
  const snapshot = snapshotMacBundle(sampleRoot)
  assert.deepEqual([...snapshot.entries.keys()].sort(), [...directories, ...files.keys()].sort(),
    'Preference-picker sample tree has unknown or missing entries')
  for (const path of directories) {
    const row = snapshot.entries.get(path)
    assert.equal(row?.kind, 'directory', 'Preference-picker sample directory changed type')
    assert.equal(row?.mode, 0o700, 'Preference-picker sample directory permissions changed')
  }
  for (const [path, expected] of files) {
    const row = snapshot.entries.get(path)
    assert.equal(row?.kind, 'file', 'Preference-picker sample file changed type')
    assert.equal(row?.mode, expected.mode, 'Preference-picker sample file permissions changed')
    assert.equal(row?.sha256, expected.sha256, 'Preference-picker sample file content changed')
    assert.equal(row?.nlink, '1', 'Preference-picker sample file has a hard link')
  }
  return { sampleRoot, appRoot: join(sampleRoot, appRoot), extensionRoot: join(sampleRoot, extensionRoot), bundle: snapshot.bundle }
}
function inputsShape(inputs, profileRoot) {
  closed(inputs, ['identity', 'initial'])
  const candidate = inputs.identity, userData = join(profileRoot, 'user-data')
  const sampleRoot = join(userData, 'launcher', expectedSampleRootName)
  const applicationPath = join(sampleRoot, PREFERENCE_PICKER_SAMPLE_LAYOUT.application.relativePath)
  const sampleLayout = assertSampleLayout(profileRoot)
  closed(candidate, ['id', 'extensionId', 'command', 'digest', 'mode', 'title', 'fixtureTitle', 'sourceDigest',
    'sampleDigests', 'application', 'sourceSeal', 'sampleSeal'])
  assert.equal(candidate.id, createHash('sha256').update(JSON.stringify([LAUNCHER_OWNED_PREFERENCE_PICKERS_FIXTURE.extensionId, null])).digest('hex'),
    'Prepared preference-picker catalog id changed')
  assert.equal(candidate.extensionId, LAUNCHER_OWNED_PREFERENCE_PICKERS_FIXTURE.extensionId, 'Preference-picker extension id changed')
  assert.equal(candidate.command, LAUNCHER_OWNED_PREFERENCE_PICKERS_FIXTURE.command, 'Preference-picker command changed')
  assert.equal(candidate.digest, LAUNCHER_OWNED_PREFERENCE_PICKERS_FIXTURE.digest, 'Preference-picker command digest changed')
  assert.equal(candidate.mode, PREFERENCE_PICKER_FIXTURE_MANIFEST.mode)
  assert.equal(candidate.title, PREFERENCE_PICKER_FIXTURE_MANIFEST.commandTitle)
  assert.equal(candidate.fixtureTitle, packageManifest.title)
  assert.equal(candidate.sourceDigest, expectedExtensionSourceDigest(), 'Preference-picker extension source changed')
  closed(candidate.sampleDigests, ['visibleFile', 'infoPlist', 'executable', 'packageJson', 'commandSource'])
  assert.deepEqual(candidate.sampleDigests, expectedSampleDigests(), 'Preference-picker sample digest changed')
  closed(candidate.application, ['name', 'path', 'bundleId', 'pathSuffix'])
  assert.deepEqual(candidate.application, {
    name: PREFERENCE_PICKER_EXPECTED_APPLICATION.name,
    path: applicationPath,
    bundleId: PREFERENCE_PICKER_EXPECTED_APPLICATION.bundleId,
    pathSuffix: PREFERENCE_PICKER_EXPECTED_APPLICATION.pathSuffix,
  }, 'Preference-picker application path or identity changed')
  assert.deepEqual(candidate.sourceSeal, fingerprintMacBundle(sampleLayout.extensionRoot),
    'Preference-picker extension source seal changed')
  assert.deepEqual(candidate.sampleSeal, sampleLayout.bundle, 'Preference-picker sample seal changed')
  const initial = inputs.initial
  closed(initial, ['missingRequired', 'values', 'revision'])
  assert.deepEqual(initial, {
    missingRequired: expectedMissingRequired,
    values: { fixtureFile: '', fixtureFolder: '', retainedDraft: 'Retained Draft' },
    revision: null,
  }, 'Preference-picker initial value snapshot changed')
  assert.deepEqual(JSON.parse(JSON.stringify(inputs)), inputs, 'Prepared inputs must be JSON data')
}
function tree(path) {
  directory(path)
  const snapshot = snapshotMacBundle(path), entries = [...snapshot.entries]
  for (const [, row] of entries) {
    assert.notEqual(row.kind, 'symlink', 'Prepared preference-picker data must not contain links')
    assert.equal(row.uid, String(process.getuid()), 'Prepared preference-picker data must remain owned')
    if (row.kind === 'file') assert.equal(row.nlink, '1', 'Prepared preference-picker data must not contain hard links')
  }
  return { bundle: snapshot.bundle, entries }
}
function pin(path, maximumBytes) {
  canonicalPath(path)
  const before = lstatSync(path)
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.nlink === 1 && before.uid === process.getuid() && (before.mode & 0o7777) === 0o600, 'Prepared preference-picker state must be a private single-link regular file')
  assert.ok(before.size > 0 && before.size <= maximumBytes, 'Prepared preference-picker state exceeds its size bound')
  assert.equal(realpathSync(path), path, 'Prepared preference-picker state must not traverse links')
  const result = fingerprintMacBundleFile(path)
  assert.deepEqual(identity(lstatSync(path), fileKeys), identity(before, fileKeys), 'Prepared preference-picker file identity changed')
  return { path, bytes: result.bytes, sha256: result.sha256, identity: identity(before, fileKeys) }
}
function readPinnedJson(reference, maximumBytes) {
  closed(reference, ['path', 'bytes', 'sha256', 'identity'])
  const actual = pin(reference.path, maximumBytes)
  assert.deepEqual(actual, reference, 'Prepared preference-picker file reference changed')
  const fd = openSync(reference.path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  let bytes
  try {
    const check = stat => {
      assert.ok(stat.isFile() && stat.nlink === 1, 'Prepared preference-picker state changed type or links')
      assert.deepEqual(identity(stat, fileKeys), reference.identity, 'Prepared preference-picker state changed while reading')
    }
    check(fstatSync(fd))
    bytes = Buffer.alloc(reference.bytes + 1)
    let count = 0
    while (count < bytes.length) {
      const read = readSync(fd, bytes, count, bytes.length - count, count)
      if (!read) break
      count += read
    }
    assert.equal(count, reference.bytes, 'Prepared preference-picker state changed size')
    check(fstatSync(fd)); check(lstatSync(reference.path))
    bytes = bytes.subarray(0, count)
  } finally { closeSync(fd) }
  // Verify the same bounded read, as well as the descriptor/path identities.
  assert.equal(createHash('sha256').update(bytes).digest('hex'), reference.sha256, 'Prepared preference-picker state digest changed')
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

/** Own the file-only installation until its sealed stage is returned to the caller. */
export async function prepareOwnedPreferencePickerStage(options) {
  const { root, profileRoot, privateInstall, installationOptions, prepare, bindings, protectedFiles, signal } = options
  const paths = locations(root, profileRoot)
  bindingsShape(bindings)
  assert.equal(privateInstall.root, root)
  assert.equal(installationOptions.root, paths.outer)
  assert.equal(typeof prepare, 'function')
  const directories = paths.directories.map(path => ({ path, identity: directory(path) }))
  const assertOwned = () => {
    for (const row of directories) assert.deepEqual(directory(row.path), row.identity, 'Preference-picker preparation directory identity changed')
  }
  const saveReceipt = (name, value) => {
    assertOwned()
    const bytes = Buffer.from(JSON.stringify(value) + '\n'), path = join(root, name)
    assert.ok(bytes.length <= maximumManifestBytes, 'Preference-picker preparation receipt exceeds its size bound')
    const fd = openSync(path, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600)
    try { writeFileSync(fd, bytes); fsyncSync(fd) } finally { closeSync(fd) }
    assertOwned()
    return pin(path, maximumManifestBytes)
  }
  const owner = { schema: 'owned-preference-picker-preparation-owner/v1', root, profileRoot, directories, bindings,
    appSpawned: false, approvalAsserted: false, profileDisposition: 'retained-as-private-evidence' }
  const ownerReference = saveReceipt('preference-picker-preparation-owner.json', owner)
  const assertOwner = () => {
    assertOwned()
    assert.deepEqual(readPinnedJson(ownerReference, maximumManifestBytes), owner, 'Preference-picker preparation ownership receipt changed')
  }
  let installationReference
  try {
    signal?.throwIfAborted(); assertOwner()
    await privateInstall.install(signal)
    signal?.throwIfAborted(); assertOwner()
    const prepared = await prepare()
    signal?.throwIfAborted(); assertOwner()
    installationReference = await privateInstall.prepareForHandoff(signal)
    assertOwner()
    return writeOwnedPreferencePickerPreparation({ root, profileRoot, inputs: { identity: prepared.identity, initial: prepared.initial },
      installationReference, bindings, protectedFiles })
  } catch (error) {
    await privateInstall.settle()
    let removal, profile, cleanupFailure
    try {
      assertOwner()
      profile = tree(profileRoot)
      // A completed handoff seals the first API. Reuse the real one-consumer
      // adopter to validate and retire that same copy after publication failure.
      const cleanup = installationReference
        ? await adoptPrivateMacInstallation({ ...installationOptions, prepared: installationReference }) : privateInstall
      removal = await cleanup.removeOwnedCopies()
      assertOwner()
      assert.deepEqual(tree(profileRoot), profile, 'Private profile changed during failed-stage copy removal')
    } catch (failure) { cleanupFailure = failure }
    try {
      assertOwner()
      saveReceipt('preference-picker-preparation-failure.json', {
        schema: 'owned-preference-picker-preparation-failure/v1', root, profileRoot, ownerReference,
        appSpawned: false, approvalAsserted: false, failure: String(error),
        sealedHandoffAdoptedForCleanup: Boolean(installationReference && removal), removal,
        profileRetained: true, profile, cleanupFailure: cleanupFailure ? String(cleanupFailure) : null,
      })
    } catch (failure) {
      throw new AggregateError([error, ...(cleanupFailure ? [cleanupFailure] : []), failure],
        'Preference-picker preparation failed; changed or unrecordable owned state is held')
    }
    if (cleanupFailure) throw new AggregateError([error, cleanupFailure], 'Preference-picker preparation failed; owned state is held')
    throw error
  } finally { await privateInstall.settle() }
}

/** Retire an adopted copy if setup fails before any app launch or runtime supervision. */
export async function retireUnlaunchedPreferencePickerStage({ state, reference, privateInstall }, error) {
  const { root, profileRoot, protectedFiles: _protectedFiles, ...stored } = state
  const paths = locations(root, profileRoot)
  const assertOwner = () => {
    assert.equal(reference.path, join(root, 'prepared-preference-pickers.json'))
    const actual = pin(reference.path, maximumManifestBytes)
    assert.equal(actual.sha256, reference.sha256, 'Prepared preference-picker manifest changed before prelaunch cleanup')
    assert.deepEqual(readPinnedJson(actual, maximumManifestBytes), { root, profileRoot, ...stored })
    assert.deepEqual(state.directories.map(row => row.path), paths.directories)
    for (const row of state.directories) assert.deepEqual(directory(row.path), row.identity, 'Preference-picker prelaunch directory identity changed')
  }
  let removal, profile, cleanupFailure
  try {
    assertOwner()
    profile = tree(profileRoot)
    assert.deepEqual(profile, state.profile, 'Prepared preference-picker profile changed before launch')
    assert.ok(privateInstall, 'Installation adoption did not return a cleanup handle; the copy is held')
    assert.equal(privateInstall.root, root)
    await privateInstall.settle()
    removal = await privateInstall.removeOwnedCopies()
    assertOwner()
    assert.deepEqual(tree(profileRoot), profile, 'Private profile changed during prelaunch copy removal')
  } catch (failure) { cleanupFailure = failure }
  try {
    assertOwner()
    const path = join(root, 'preference-picker-prelaunch-failure.json')
    const bytes = Buffer.from(JSON.stringify({ schema: 'owned-preference-picker-prelaunch-failure/v1',
      root, profileRoot, preparedStage: reference, appSpawned: false, failure: String(error), removal,
      profileRetained: true, profile, cleanupFailure: cleanupFailure ? String(cleanupFailure) : null }) + '\n')
    assert.ok(bytes.length <= maximumManifestBytes)
    const fd = openSync(path, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600)
    try { writeFileSync(fd, bytes); fsyncSync(fd) } finally { closeSync(fd) }
    assertOwner()
    if (cleanupFailure) throw cleanupFailure
    return pin(path, maximumManifestBytes)
  } catch (failure) {
    throw new AggregateError([error, ...(cleanupFailure && cleanupFailure !== failure ? [cleanupFailure] : []), failure],
      'Preference-picker prelaunch failed; changed or unrecordable owned state is held')
  }
}

export function writeOwnedPreferencePickerPreparation(options) {
  const { root, profileRoot, inputs, bindings, protectedFiles } = options
  const paths = locations(root, profileRoot)
  bindingsShape(bindings); inputsShape(inputs, profileRoot); installationReference(options.installationReference, root)
  const directories = paths.directories.map(path => ({ path, identity: directory(path) }))
  assert.deepEqual(readdirSync(paths.fixture), [], 'Prepared preference-picker fixture destination must remain empty')
  assert.deepEqual(readdirSync(paths.output), [], 'Prepared output must be empty')
  protectedInventory(protectedFiles)
  const protectedFileReference = pin(join(root, 'protected-files.json'), maximumProtectedBytes)
  assert.deepEqual(readPinnedJson(protectedFileReference, maximumProtectedBytes), protectedFiles, 'Prepared protected inventory differs from disk')
  const state = { schema, root, profileRoot, directories, inputs, installationReference: options.installationReference,
    bindings, profile: tree(profileRoot), fixture: tree(paths.fixture), protectedFileReference }
  const bytes = Buffer.from(JSON.stringify(state) + '\n'), path = join(root, 'prepared-preference-pickers.json')
  assert.ok(bytes.length <= maximumManifestBytes, 'Prepared preference-picker manifest exceeds its size bound')
  for (const row of directories) assert.deepEqual(directory(row.path), row.identity, 'Prepared preference-picker directory identity changed')
  const fd = openSync(path, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600)
  try { writeFileSync(fd, bytes); fsyncSync(fd) } finally { closeSync(fd) }
  const reference = pin(path, maximumManifestBytes)
  assert.deepEqual(readPinnedJson(reference, maximumManifestBytes), state, 'Prepared preference-picker manifest changed during publication')
  return { path, sha256: reference.sha256 }
}

export function readOwnedPreferencePickerPreparation(options) {
  canonicalPath(options.path); digest(options.sha256); bindingsShape(options.bindings)
  const reference = pin(options.path, maximumManifestBytes)
  assert.equal(reference.sha256, options.sha256, 'Prepared preference-picker manifest digest changed')
  const state = readPinnedJson(reference, maximumManifestBytes)
  closed(state, ['schema', 'root', 'profileRoot', 'directories', 'inputs', 'installationReference', 'bindings', 'profile', 'fixture', 'protectedFileReference'])
  assert.equal(state.schema, schema, 'Unknown prepared preference-picker schema')
  const paths = locations(state.root, state.profileRoot)
  assert.equal(options.path, join(state.root, 'prepared-preference-pickers.json'), 'Unexpected prepared preference-picker manifest path')
  bindingsShape(state.bindings); inputsShape(state.inputs, state.profileRoot)
  assert.deepEqual(state.bindings, options.bindings, 'Prepared preference-picker source or execution bindings changed')
  assert.ok(Array.isArray(state.directories) && state.directories.length === paths.directories.length)
  assert.deepEqual(state.directories.map(row => row.path), paths.directories, 'Prepared preference-picker directory paths changed')
  for (const row of state.directories) { closed(row, ['path', 'identity']); assert.deepEqual(directory(row.path), row.identity, 'Prepared preference-picker directory identity changed') }
  assert.deepEqual(tree(state.profileRoot), state.profile, 'Prepared preference-picker profile changed')
  assert.deepEqual(tree(paths.fixture), state.fixture, 'Prepared preference-picker fixture changed')
  assert.deepEqual(readdirSync(paths.fixture), [], 'Prepared preference-picker fixture contains foreign entries')
  assert.deepEqual(readdirSync(paths.output), [], 'Prepared preference-picker output contains foreign entries')
  installationReference(state.installationReference, state.root)
  assert.equal(state.protectedFileReference?.path, join(state.root, 'protected-files.json'), 'Unexpected protected-file reference path')
  const protectedFiles = readPinnedJson(state.protectedFileReference, maximumProtectedBytes)
  assert.ok(Array.isArray(options.protectedPaths), 'Current protected-file paths are required')
  protectedInventory(protectedFiles, options.protectedPaths)
  return { ...state, protectedFiles }
}
