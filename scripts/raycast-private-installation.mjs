import assert from 'node:assert/strict'
import { constants, existsSync, lstatSync, mkdirSync, readdirSync, realpathSync } from 'node:fs'
import { cp, rm } from 'node:fs/promises'
import { basename, dirname, join, resolve } from 'node:path'
import { replaceMacBundle, validateMacBundle } from './install-mac.mjs'
import { fingerprintMacBundle, fingerprintMacBundleFile } from './raycast-private-bundle.mjs'

const repo = resolve(import.meta.dirname, '..')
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

/** An opt-in proof adapter over the real installer; every mutation stays in one fresh owned cache root. */
export function createPrivateMacInstallation(options) {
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
  mkdirSync(root, { mode: 0o700 })
  mkdirSync(applications, { mode: 0o700 }); mkdirSync(backupDirectory, { mode: 0o700 })
  const parents = new Map([outer, root, applications, backupDirectory].map(path => [path, identity(path)]))
  const destination = join(applications, 'TockTeam Desktop.app'), backups = new Map()
  let installed, active = Promise.resolve(), busy = false
  const transaction = (run, busyMessage = 'Private install transaction is already active') => {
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
  return {
    installationRoot: outer, root, destination, backupDirectory,
    install: signal => transaction(() => replace(false, signal)),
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
}
