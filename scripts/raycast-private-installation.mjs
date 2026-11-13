import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, existsSync, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { cp, rm } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { replaceMacBundle, validateMacBundle } from './install-mac.mjs'
import { fingerprintMacBundle, fingerprintMacBundleFile } from './raycast-private-bundle.mjs'

const repo = resolve(import.meta.dirname, '..')
const preparedName = 'prepared-installation.json', claimName = 'prepared-installation.claimed'
const preparedSchema = 'private-mac-installation-prepared-state/v1'
const referenceSchema = 'private-mac-installation-prepared-reference/v1'
const maximumPreparedBytes = 256 * 1024
const directoryKeys = ['dev', 'ino', 'uid', 'mode']
const fileKeys = [...directoryKeys, 'size', 'mtimeMs', 'ctimeMs']
const fileIdentity = stat => Object.fromEntries(fileKeys.map(key => [key, stat[key]]))
const assertClosed = (value, keys) => {
  assert.ok(value && Object.getPrototypeOf(value) === Object.prototype, 'Prepared state requires a plain object')
  assert.deepEqual(Object.keys(value).sort(), [...keys].sort(), 'Unknown or missing prepared state fields')
}
const assertIdentity = (value, keys = directoryKeys) => {
  assertClosed(value, keys)
  for (const key of keys) assert.ok(Number.isFinite(value[key]) && value[key] >= 0 &&
    (key.endsWith('Ms') || Number.isSafeInteger(value[key])), 'Invalid prepared state identity')
}
const assertBundleSeal = bundle => {
  assert.ok(bundle, 'Preparation requires a full bundle seal')
  assertClosed(bundle, ['schemaVersion', 'sha256', 'files', 'directories', 'symlinks', 'bytes'])
  assert.equal(bundle.schemaVersion, 1, 'Unknown prepared bundle schema')
  assert.match(bundle.sha256, /^[a-f0-9]{64}$/u)
  for (const key of ['files', 'directories', 'symlinks', 'bytes'])
    assert.ok(Number.isSafeInteger(bundle[key]) && bundle[key] >= 0, 'Invalid prepared bundle seal')
}
const identity = (path, canonical = true) => {
  const stat = lstatSync(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid(), 'Private install directory is unavailable')
  if (canonical) assert.equal(realpathSync(path), path, 'Private install directory must not traverse links')
  return { dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
}
const asarDigest = app => {
  const path = join(app, 'Contents/Resources/app.asar'), stat = lstatSync(path)
  assert.ok(stat.isFile() && !stat.isSymbolicLink(), 'Private install ASAR must be a regular file')
  assert.equal(realpathSync(path), path, 'Private install ASAR must not traverse links')
  return fingerprintMacBundleFile(path).sha256
}

// Read only a bounded, canonical, owner-only, single-link regular file through an
// unchanged descriptor. The reference is data supplied by the preparation owner.
function readPrepared(reference, root) {
  assertClosed(reference, ['schema', 'path', 'sha256', 'identity'])
  assert.equal(reference.schema, referenceSchema, 'Unknown prepared reference schema')
  assert.equal(reference.path, join(root, preparedName), 'Unexpected prepared state path')
  assert.match(reference.sha256, /^[a-f0-9]{64}$/u)
  assertIdentity(reference.identity, fileKeys)
  const assertFile = stat => {
    assert.ok(stat.isFile() && !stat.isSymbolicLink() && stat.nlink === 1, 'Prepared state must be a single-link regular file')
    assert.equal(stat.uid, process.getuid(), 'Prepared state must be owned')
    assert.equal(stat.mode & 0o7777, 0o600, 'Prepared state must be private')
    assert.ok(stat.size > 0 && stat.size <= maximumPreparedBytes, 'Prepared state exceeds its size bound')
    assert.deepEqual(fileIdentity(stat), reference.identity, 'Prepared state identity changed')
  }
  assertFile(lstatSync(reference.path)); assert.equal(realpathSync(reference.path), reference.path, 'Prepared state must not traverse links')
  const fd = openSync(reference.path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  let bytes
  try {
    assertFile(fstatSync(fd))
    bytes = Buffer.alloc(reference.identity.size)
    let offset = 0
    while (offset < bytes.length) {
      const count = readSync(fd, bytes, offset, bytes.length - offset, offset)
      assert.ok(count > 0, 'Prepared state changed while reading'); offset += count
    }
    assert.equal(readSync(fd, Buffer.alloc(1), 0, 1, offset), 0, 'Prepared state grew while reading')
    assertFile(fstatSync(fd)); assertFile(lstatSync(reference.path))
    assert.equal(realpathSync(reference.path), reference.path, 'Prepared state path changed')
  } finally { closeSync(fd) }
  assert.equal(createHash('sha256').update(bytes).digest('hex'), reference.sha256, 'Prepared state hash changed')
  const state = JSON.parse(bytes.toString('utf8'))
  assertClosed(state, ['schema', 'outer', 'source', 'asarSha256', 'bundle', 'sourceIdentity', 'parents', 'installed'])
  assert.equal(state.schema, preparedSchema, 'Unknown prepared state schema')
  assertBundleSeal(state.bundle); assertIdentity(state.sourceIdentity)
  assert.ok(Array.isArray(state.parents) && state.parents.length === 4, 'Invalid prepared parent identities')
  for (const parent of state.parents) { assertClosed(parent, ['path', 'identity']); assertIdentity(parent.identity) }
  assertClosed(state.installed, ['path', 'identity']); assertIdentity(state.installed.identity)
  return state
}

/** An opt-in proof adapter over the real installer; every mutation stays in one fresh owned cache root. */
export function createPrivateMacInstallation(options) {
  return privateMacInstallation(options).api
}

/** Adopt one sealed copy in place; preparation never grants permission to launch it. */
export async function adoptPrivateMacInstallation(options) {
  const outer = resolve(options.root)
  assert.equal(options.root, outer)
  assert.equal(dirname(outer), join(repo, '.cache'), 'Prepared install requires a direct owned cache root')
  assert.match(basename(outer), /^raycast-installed-proof\.noindex-[A-Za-z0-9]+$/u)
  assert.equal(identity(outer).mode & 0o077, 0, 'Prepared install root must be owner-only')
  const root = join(outer, 'transition.noindex')
  for (const path of [root, join(root, 'Applications'), join(root, 'Backups')]) identity(path)
  options.signal?.throwIfAborted()
  const state = readPrepared(options.prepared, root)
  const installation = privateMacInstallation(options, state)
  await installation.claim(options.prepared, options.signal)
  return installation.api
}

function privateMacInstallation(options, prepared) {
  const outer = resolve(options.root), source = resolve(options.source)
  assert.equal(options.root, outer)
  assert.equal(dirname(outer), join(repo, '.cache'), 'Private installs require a direct owned cache root')
  assert.match(basename(outer), /^raycast-installed-proof\.noindex-[A-Za-z0-9]+$/u)
  const outerIdentity = identity(outer)
  assert.equal(outerIdentity.mode & 0o077, 0, 'Private install root must be owner-only')
  assert.equal(options.source, source)
  const sourceIdentity = identity(source)
  assert.match(options.asarSha256, /^[a-f0-9]{64}$/u)
  assert.equal(asarDigest(source), options.asarSha256, 'Source package changed')
  if (options.bundle) assert.deepEqual(fingerprintMacBundle(source), options.bundle, 'Source bundle differs from its producer seal')
  const root = join(outer, 'transition.noindex'), applications = join(root, 'Applications'), backupDirectory = join(root, 'Backups')
  assert.ok(source !== root && !source.startsWith(root + '/') && !root.startsWith(source + '/'), 'Source and installed roots must be separate')
  if (!prepared) {
    mkdirSync(root, { mode: 0o700 })
    mkdirSync(applications, { mode: 0o700 }); mkdirSync(backupDirectory, { mode: 0o700 })
  }
  const parents = new Map([outer, root, applications, backupDirectory].map(path => [path, identity(path)]))
  const destination = join(applications, 'TockTeam Desktop.app'), backups = new Map()
  if (prepared) {
    assertBundleSeal(options.bundle)
    assert.equal(prepared.outer, outer, 'Prepared root changed'); assert.equal(prepared.source, source, 'Prepared source changed')
    assert.equal(prepared.asarSha256, options.asarSha256, 'Prepared payload changed')
    assert.deepEqual(prepared.bundle, options.bundle, 'Prepared bundle seal changed')
    assert.deepEqual(prepared.sourceIdentity, sourceIdentity, 'Prepared source identity changed')
    assert.deepEqual(prepared.parents, [...parents].map(([path, identity]) => ({ path, identity })), 'Prepared directory identities changed')
    assert.equal(prepared.installed.path, destination, 'Prepared destination changed')
  }
  let installed = prepared?.installed.identity, active = Promise.resolve(), busy = false, handedOff = false
  const transaction = (run, busyMessage = 'Private install transaction is already active') => {
    assert.equal(handedOff, false, 'Private installation has been sealed for handoff')
    assert.equal(busy, false, busyMessage)
    busy = true
    active = (async () => { try { return await run() } finally { busy = false } })()
    return active
  }
  const validate = options.validateBundle ?? validateMacBundle
  const assertParents = (entry = false) => {
    let outer = true
    for (const [path, expected] of parents) {
      // Every descendant is a direct owned child. A canonical outer root plus each
      // non-symlink directory identity establishes the same ancestry on every entry.
      assert.deepEqual(identity(path, !entry || outer), expected, 'Private install directory changed')
      outer = false
    }
  }
  const assertSource = () => { assert.deepEqual(identity(source), sourceIdentity, 'Source package identity changed'); assert.equal(asarDigest(source), options.asarSha256, 'Source package changed') }
  const assertBundle = (path, expected) => { assert.deepEqual(identity(path), expected, 'Owned installed bundle changed'); assert.equal(asarDigest(path), options.asarSha256, 'Owned installed payload changed'); if (options.bundle) assert.deepEqual(fingerprintMacBundle(path), options.bundle, 'Owned installed bundle differs from its producer seal') }
  const assertInventory = () => {
    assertParents(); assertSource()
    assert.deepEqual(readdirSync(applications).sort(), installed ? [basename(destination)] : [], 'Private Applications contains unowned entries')
    assert.deepEqual(readdirSync(backupDirectory).sort(), [...backups.keys()].map(path => basename(path)).sort(), 'Private Backups contains unowned entries')
    if (installed) assertBundle(destination, installed)
    for (const [path, expected] of backups) assertBundle(path, expected)
  }
  const copy = options.copyBundle ?? (async (from, pending, signal) => {
    await cp(from, pending, { recursive: true, dereference: false, verbatimSymlinks: true, force: false, errorOnExist: true,
      mode: constants.COPYFILE_FICLONE, filter: () => { signal?.throwIfAborted(); assertParents(true); return true } })
  })
  const replace = async (forceFailure, signal) => {
    signal?.throwIfAborted(); assertInventory()
    const result = await replaceMacBundle({ source, destination, backupDirectory,
      copyBundle: async (from, pending) => {
        signal?.throwIfAborted(); assertParents(); assertSource(); assert.equal(from, source); assert.equal(dirname(pending), applications)
        assert.equal(existsSync(pending), false, 'Pending installation must be fresh')
        await copy(from, pending, signal)
        signal?.throwIfAborted(); assertParents(); assertSource()
      },
      validateBundle: async path => {
        signal?.throwIfAborted(); assertParents(); assertSource()
        assert.ok(path === source || path === destination || dirname(path) === applications && basename(path).startsWith('.TockTeam Desktop.app.install-'), 'Unexpected installation target')
        await validate(path)
        signal?.throwIfAborted(); assertParents(); assert.equal(asarDigest(path), options.asarSha256, 'Copied payload differs from the approved package')
        if (options.bundle) assert.deepEqual(fingerprintMacBundle(path), options.bundle, 'Copied bundle differs from its producer seal')
        if (forceFailure && path === destination) throw new Error('Private proof final validation failure')
      },
    })
    installed = identity(destination)
    if (result.backup) backups.set(result.backup, identity(result.backup))
    assertInventory()
    return { ...result, asarSha256: options.asarSha256 }
  }
  const api = {
    installationRoot: outer, root, destination, backupDirectory,
    ...(prepared ? { adoptedPreparedCopy: true } : {}),
    install: signal => transaction(() => replace(false, signal)),
    prepareForHandoff: signal => transaction(async () => {
      signal?.throwIfAborted(); assertInventory()
      assert.ok(installed, 'Preparation requires an installed copy')
      assertBundleSeal(options.bundle)
      assert.equal(backups.size, 0, 'Preparation requires a single installed copy without backups')
      await validate(destination)
      signal?.throwIfAborted(); assertInventory()
      const state = { schema: preparedSchema, outer, source, asarSha256: options.asarSha256, bundle: options.bundle,
        sourceIdentity, parents: [...parents].map(([path, identity]) => ({ path, identity })), installed: { path: destination, identity: installed } }
      const bytes = Buffer.from(JSON.stringify(state) + '\n'), path = join(root, preparedName)
      assert.ok(bytes.length <= maximumPreparedBytes, 'Prepared state exceeds its size bound')
      assert.equal(existsSync(join(root, claimName)), false, 'Prepared installation was already claimed')
      const fd = openSync(path, constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600)
      let reference
      try {
        writeFileSync(fd, bytes); fsyncSync(fd)
        reference = { schema: referenceSchema, path, sha256: createHash('sha256').update(bytes).digest('hex'), identity: fileIdentity(fstatSync(fd)) }
      } finally { closeSync(fd) }
      readPrepared(reference, root); assertInventory()
      handedOff = true
      return reference
    }),
    // A failed capture must drain the transaction before checking or removing its copies.
    settle: async () => { await active.catch(() => {}) },
    forceRollback: signal => transaction(async () => {
      assertInventory(); assert.ok(installed, 'Rollback requires an owned installed copy')
      const before = installed
      await assert.rejects(replace(true, signal), /Private proof final validation failure/u)
      assertBundle(destination, before); assertInventory(); await validate(destination)
      return { validationFailureRecovered: true, preservedAsarSha256: asarDigest(destination) }
    }),
    removeOwnedCopies: async () => transaction(async () => {
      assertInventory()
      // Validate the whole removal set before deleting any owned bundle.
      if (installed) await validate(destination)
      for (const path of backups.keys()) await validate(path)
      assertInventory()
      if (installed) { await rm(destination, { recursive: true }); installed = undefined }
      for (const path of backups.keys()) await rm(path, { recursive: true })
      backups.clear(); assertInventory()
      return { temporaryInstallRemoved: true, backupsRemoved: true, sourcePreserved: true }
    }, 'Drain the private install transaction before removal'),
  }
  return { api, claim: async (reference, signal) => {
    assertInventory(); signal?.throwIfAborted()
    await validate(destination)
    signal?.throwIfAborted(); assertInventory()
    assert.deepEqual(readPrepared(reference, root), prepared, 'Prepared state changed before adoption')
    assert.equal(existsSync(join(root, claimName)), false, 'Prepared installation was already claimed')
    const fd = openSync(join(root, claimName), constants.O_WRONLY | constants.O_CREAT | constants.O_EXCL | constants.O_NOFOLLOW, 0o600)
    try { writeFileSync(fd, reference.sha256 + '\n'); fsyncSync(fd) } finally { closeSync(fd) }
    assertParents()
  } }
}
