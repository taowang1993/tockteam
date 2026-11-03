import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, fsyncSync, lstatSync, mkdirSync, openSync, readSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const repository = '/Users/taowang/projects/tockteam'
const work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const node = join(repository, '.stage/node-runtime/bin/node')
const expectedHead = '96552b573b87e7f7a39ff9202a7fdf7f4f3ed9d6'
const runtimeSha256 = '9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a'
const runtimeBytes = 121911744
export const sourcePins = Object.freeze({
  'current-compatibility-build-process-custody.mjs': '0bbfa58a44d160f305938784a7567827c095bb8da874db41ec3f9022dcb3da41',
  'saved-menu-snapshot-custody-child.mjs': 'f1ee9a97215862be5ef335f1f4520090294618ef6c7adb7ab03e227fb417f5ec',
  'saved-menu-snapshot-custody-supervisor.mjs': 'a86d086d3915305f03a7cdcb5464a09f294e951a3dfee6ba6ae2452c25679701',
  'saved-menu-snapshot-deadlines.mjs': 'edda9a441f0c43df637431d6eb663fbde79e3496d753e8dbb3fe9d2ca1c12b21',
  'saved-menu-snapshot-lifecycle.mjs': 'ec28f8d21ef253bddddb423d4970c1bcab9574854eba4ccc5e6a5142668b47bb',
  'saved-menu-snapshot-port-promises.mjs': 'c46de9f7f3c8c72fc5bf7999fa32d2b000ec97aa133ffaa37304a8903f8c255d',
  'saved-menu-snapshot-progress.mjs': '8e3e4a9bfcbd63e15bedec1e25c36da9c398d51824c54ff1a69b89591f3a8d2e',
  'saved-menu-snapshot-progress-writer.mjs': '438c1f4891775cf8111bf2b55620a8db4d051531436405fe585cfbcb945bba0d',
  'saved-menu-snapshot-resources.mjs': 'c759518647650f56ae9c4b13ce83b891f4b638848a6d9391e481eda0ed244f28',
  'saved-menu-snapshot-supervision.mjs': '0349fd200751b2724ba476d63a3016becf1ca4723293ece098448224e0e994bf',
  'saved-menu-snapshot-system-sampler.mjs': '57bdccd26cb6b3ec37e1dbaaffd32b1b29c728f3d26686a3e21005587478e4ed',
})
const self = fileURLToPath(import.meta.url)
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const fileIdentity = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))

function usingDescriptor(fd, operation) {
  const errors = []
  let value
  try { value = operation() } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Preparation operation and close failed', { cause: errors[0] })
  return value
}

// Runtime bytes are streamed. Only the small reviewed module/owner bytes are retained.
export function checkedFile(path, maximum, retain = true) {
  assert.equal(realpathSync(path), path)
  const before = lstatSync(path, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === BigInt(process.getuid()) && (Number(before.mode) & 0o022) === 0)
  assert.ok(before.size >= 0n && before.size <= BigInt(maximum))
  if (retain) assert.ok(maximum <= 65536)
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  return usingDescriptor(fd, () => {
    const identity = fileIdentity(before)
    assert.deepEqual(fileIdentity(fstatSync(fd, { bigint: true })), identity)
    const buffer = Buffer.alloc(65536), chunks = [], digest = createHash('sha256')
    let total = 0
    while (true) {
      const count = readSync(fd, buffer, 0, Math.min(buffer.length, maximum + 1 - total), null)
      if (count === 0) break
      total += count; assert.ok(total <= maximum)
      digest.update(buffer.subarray(0, count))
      if (retain) chunks.push(Buffer.from(buffer.subarray(0, count)))
    }
    assert.equal(total, Number(before.size))
    assert.deepEqual(fileIdentity(fstatSync(fd, { bigint: true })), identity)
    assert.deepEqual(fileIdentity(lstatSync(path, { bigint: true })), identity)
    return { bytes: total, sha256: digest.digest('hex'), identity, ...(retain ? { content: Buffer.concat(chunks, total) } : {}) }
  })
}

export function directoryPin(path, privateMode = false) {
  const stat = lstatSync(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid() && (stat.mode & 0o022) === 0)
  if (privateMode) assert.equal(stat.mode & 0o777, 0o700)
  assert.equal(realpathSync(path), path)
  for (const key of ['dev', 'ino', 'uid', 'mode']) assert.ok(Number.isSafeInteger(stat[key]) && stat[key] >= 0)
  return { path, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
}

function writeExclusive(path, bytes) {
  const fd = openSync(path, 'wx', 0o600)
  const identity = usingDescriptor(fd, () => {
    writeFileSync(fd, bytes); fsyncSync(fd)
    return fileIdentity(fstatSync(fd, { bigint: true }))
  })
  const saved = checkedFile(path, 65536)
  assert.deepEqual(saved.identity, identity)
  assert.equal(Number(saved.identity.mode) & 0o777, 0o600)
  assert.ok(saved.content.equals(bytes))
  return saved
}

let root, rootMayExist = false, lastSample, resourceRecord, resourceReads = 0

/** Setup only. It never starts a child and never removes a partial root. */
async function main() {
  assert.equal(self, join(work, 'saved-menu-snapshot-custody-prepare.mjs'))
  assert.equal(realpathSync(process.execPath), node)
  assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
  assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.equal(process.arch, 'arm64'); assert.equal(process.platform, 'darwin')
  assert.deepEqual(process.execArgv, []); assert.equal(process.argv.length, 3)
  const phase = process.argv[2]
  assert.ok(['success', 'failure', 'hold'].includes(phase))
  const environmentNames = new Set(['HOME', 'PATH', 'LANG', 'LC_ALL', 'NODE_DISABLE_COMPILE_CACHE', '__CF_USER_TEXT_ENCODING'])
  assert.ok(Object.keys(process.env).every(key => environmentNames.has(key)))
  assert.equal(process.env.PATH, '/usr/bin:/bin'); assert.equal(process.env.LANG, 'C'); assert.equal(process.env.LC_ALL, 'C')
  assert.equal(process.env.NODE_DISABLE_COMPILE_CACHE, '1')
  assert.ok(typeof process.env.HOME === 'string' && process.env.HOME.length > 0 && resolve(process.env.HOME) === process.env.HOME)
  if (process.env.__CF_USER_TEXT_ENCODING !== undefined) assert.match(process.env.__CF_USER_TEXT_ENCODING, /^0x[0-9a-f]{1,16}:0x[0-9a-f]{1,16}:0x[0-9a-f]{1,16}$/iu)
  const git = args => execFileSync('/usr/bin/git', args, { cwd: repository, encoding: 'utf8', timeout: 5000, maxBuffer: 1024 * 1024,
    env: { HOME: process.env.HOME, PATH: '/usr/bin:/bin:/usr/sbin:/sbin', LANG: 'C', LC_ALL: 'C' } })
  const repositoryGuard = () => { assert.equal(git(['rev-parse', 'HEAD']).trim(), expectedHead); assert.equal(git(['status', '--porcelain=v1', '-z', '--untracked-files=all']), '') }
  repositoryGuard()
  const volume = directoryPin(work), runtime = checkedFile(node, runtimeBytes, false), preparer = checkedFile(self, 65536)
  assert.equal(runtime.bytes, runtimeBytes); assert.equal(runtime.sha256, runtimeSha256)
  const names = Object.keys(sourcePins).sort()
  assert.equal(names.length, 11)
  const sources = names.map(name => {
    const source = checkedFile(join(work, name), 65536)
    assert.equal(source.sha256, sourcePins[name])
    return { name, ...source }
  })
  const sourceGuard = () => {
    assert.deepEqual(directoryPin(work), volume)
    const current = checkedFile(self, 65536); assert.equal(current.sha256, preparer.sha256); assert.deepEqual(current.identity, preparer.identity)
    for (const source of sources) {
      const selected = checkedFile(join(work, source.name), 65536)
      assert.equal(selected.sha256, source.sha256); assert.deepEqual(selected.identity, source.identity)
    }
  }
  // All resource modules and their sole relative dependency are pinned before evaluation.
  const { readSnapshotSystemResources } = await import(pathToFileURL(join(work, 'saved-menu-snapshot-system-sampler.mjs')).href)
  const { createSnapshotResourceBoundary } = await import(pathToFileURL(join(work, 'saved-menu-snapshot-resources.mjs')).href)
  sourceGuard()
  root = join(work, `saved-menu-custody.noindex-${randomUUID()}`)
  assert.equal(dirname(root), work)
  process.stdout.write(JSON.stringify({ event: 'custody-root-planned', phase, root, rootCreated: false, actualChildLaunched: false }) + '\n')
  const resources = createSnapshotResourceBoundary({ readResources() { resourceReads++; lastSample = readSnapshotSystemResources(work); return lastSample.values } })
  resourceRecord = resources.check('before-custody-setup')
  assert.equal(resourceReads, 1)
  sourceGuard(); repositoryGuard()
  // No fixture/owner mutation precedes the resource decision. Failure preserves any partial setup.
  rootMayExist = true
  mkdirSync(root, { mode: 0o700 })
  const rootIdentity = directoryPin(root, true)
  process.stdout.write(JSON.stringify({ event: 'custody-root-created', phase, rootIdentity, actualChildLaunched: false }) + '\n')
  const frozen = join(root, 'frozen')
  mkdirSync(frozen, { mode: 0o700 })
  const frozenIdentity = directoryPin(frozen, true), savedSources = []
  for (const source of sources) {
    assert.deepEqual(directoryPin(root, true), rootIdentity); assert.deepEqual(directoryPin(frozen, true), frozenIdentity)
    const saved = writeExclusive(join(frozen, source.name), source.content)
    assert.equal(saved.sha256, source.sha256)
    savedSources.push({ name: source.name, bytes: saved.bytes, sha256: saved.sha256, identity: saved.identity })
  }
  assert.deepEqual(readdirSync(frozen).sort(), names)
  const owner = { schemaVersion: 1, purpose: 'snapshot-custody-control', phase, home: process.env.HOME, head: expectedHead,
    root: rootIdentity, frozen: frozenIdentity, files: savedSources.map(({ name, bytes, sha256 }) => ({ name, bytes, sha256 })),
    preparedAt: new Date().toISOString(), preparer: { path: self, bytes: preparer.bytes, sha256: preparer.sha256, identity: preparer.identity },
    runtime: { path: node, bytes: runtime.bytes, sha256: runtime.sha256, identity: runtime.identity },
    resourceTarget: volume, resourceReads, resourceRecord, resourceSample: lastSample }
  const ownerBytes = Buffer.from(JSON.stringify(owner) + '\n')
  assert.ok(ownerBytes.length <= 16384)
  const savedOwner = writeExclusive(join(root, 'owner.json'), ownerBytes), ownerSha256 = sha(ownerBytes)
  assert.equal(savedOwner.sha256, ownerSha256)
  sourceGuard(); repositoryGuard()
  assert.deepEqual(directoryPin(root, true), rootIdentity); assert.deepEqual(directoryPin(frozen, true), frozenIdentity)
  assert.deepEqual(readdirSync(root).sort(), ['frozen', 'owner.json'])
  assert.deepEqual(readdirSync(frozen).sort(), names)
  for (const source of savedSources) {
    const saved = checkedFile(join(frozen, source.name), 65536)
    assert.equal(saved.sha256, source.sha256); assert.deepEqual(saved.identity, source.identity)
  }
  const ownerAfter = checkedFile(join(root, 'owner.json'), 16384)
  assert.deepEqual(ownerAfter.identity, savedOwner.identity); assert.ok(ownerAfter.content.equals(ownerBytes))
  const environment = { HOME: owner.home, PATH: '/usr/bin:/bin', LANG: 'C', LC_ALL: 'C', NODE_DISABLE_COMPILE_CACHE: '1',
    TOCKTEAM_SNAPSHOT_CUSTODY_ROOT: root, TOCKTEAM_SNAPSHOT_CUSTODY_OWNER_SHA256: ownerSha256 }
  process.stdout.write(JSON.stringify({ event: 'custody-prepared', phase, root, ownerSha256, ownerIdentity: savedOwner.identity,
    sourceFiles: savedSources.length, head: expectedHead, resourceReads, resourceTarget: volume, resourceRecord,
    command: { executable: node, args: [join(frozen, 'saved-menu-snapshot-custody-supervisor.mjs'), phase], cwd: repository, environment },
    actualChildLaunched: false, nativeAddonLoaded: false, largeFixtureCreated: false, performanceMeasured: false, launchApproved: false, fullGoalComplete: false }) + '\n')
}

if (process.argv[1] && resolve(process.argv[1]) === self) {
  try { await main() }
  catch (error) {
    process.stderr.write(JSON.stringify({ event: 'custody-preparation-failed', root, rootMayExist, resourceReads,
      error: String(error?.stack ?? error).slice(0, 8192), resourceRecord: error?.record ?? resourceRecord ?? null, resourceSample: lastSample ?? null,
      partialSetupPreserved: true, actualChildLaunched: false, fullGoalComplete: false }) + '\n')
    process.exitCode = 1
  }
}
