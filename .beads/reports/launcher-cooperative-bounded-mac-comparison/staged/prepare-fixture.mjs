import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomUUID } from 'node:crypto'
import fs, * as fsExports from 'node:fs'
import promises, * as promiseExports from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { fileURLToPath, pathToFileURL } from 'node:url'

const repo = '/Users/taowang/projects/tockteam'
const stage = dirname(fileURLToPath(import.meta.url)), work = dirname(stage)
const expectedHead = '9776c0522ff2ea61e8ea258a378a3add864c2d7a'
const cache = join(repo, '.cache')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const identities = ['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs']
const full = stat => Object.fromEntries(identities.map(key => [key, String(stat[key])]))
function directory(path, mode) {
  const stat = fs.lstatSync(path, { bigint: true })
  assert.ok(stat.isDirectory() && stat.uid === BigInt(process.getuid()) && (Number(stat.mode) & 0o777) === mode)
  assert.equal(fs.realpathSync(path), path)
  return { path, ...Object.fromEntries(identities.slice(0, 4).map(key => [key, Number(stat[key])])) }
}
assert.equal(process.cwd(), repo)
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0')
assert.equal(process.env.TMPDIR, stage)
assert.equal(process.argv.length, 2)
const stageOwner = directory(stage, 0o700)
assert.deepEqual([stageOwner.dev, stageOwner.ino, stageOwner.uid], [16777234, 577726521, 501])
const cacheOwner = directory(cache, 0o755)
assert.equal(cacheOwner.ino, 2089500)
const git = args => execFileSync('/usr/bin/git', ['--no-optional-locks', '-C', repo, '-c', 'core.fsmonitor=false', ...args],
  { encoding: 'utf8', maxBuffer: 65536, timeout: 10000 })
function checkout() {
  assert.equal(git(['rev-parse', 'HEAD']).trim(), expectedHead)
  assert.equal(git(['status', '--porcelain=v1', '--untracked-files=normal']), '')
}
checkout()
const trackedSources = ['src/user-raycast-install.ts', 'src/user-raycast-catalog.ts', 'scripts/user-raycast-roster-saved-state.mjs']
function trackedSourcePin(name) {
  const path = join(repo, name), before = fs.lstatSync(path, { bigint: true })
  assert.ok(before.isFile() && before.nlink === 1n)
  const bytes = fs.readFileSync(path), committed = execFileSync('/usr/bin/git', ['--no-optional-locks', '-C', repo, '-c', 'core.fsmonitor=false', 'show', `HEAD:${name}`], { maxBuffer: 16 * 1024 * 1024, timeout: 10000 })
  assert.deepEqual(bytes, committed)
  assert.deepEqual(full(fs.lstatSync(path, { bigint: true })), full(before))
  return { path, bytes: bytes.length, sha256: sha(bytes), identity: full(before) }
}
const trackedSourcePins = trackedSources.map(trackedSourcePin)
function checkTrackedSources() {
  checkout()
  for (const pin of trackedSourcePins) {
    const name = pin.path.slice(repo.length + 1)
    assert.deepEqual(trackedSourcePin(name), pin)
  }
}
const pins = {
  'saved-menu-comparison-full-recipe-01.mjs': '2c24d79d83f3e9254fe2f7825da93dea67450138098c0f9e73af2a964745dfde',
  'saved-menu-fixture-mutation-witness-bulk-policy.mjs': '3479237600aa6b8aaa9a2d00253b89fed63738d2f409447ae21e5eb855add5ea',
  'saved-menu-bulk-policy-profile-addon-gate.mjs': '71178f854340259159522146bf6b5828afaec81a2148a475eb34409b94b97ac9',
  'saved-menu-snapshot-custody-prepare.mjs': 'ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b',
  'saved-menu-snapshot-deadlines.mjs': 'edda9a441f0c43df637431d6eb663fbde79e3496d753e8dbb3fe9d2ca1c12b21',
  'saved-menu-snapshot-resources.mjs': 'c759518647650f56ae9c4b13ce83b891f4b638848a6d9391e481eda0ed244f28',
  'saved-menu-snapshot-system-sampler.mjs': '57bdccd26cb6b3ec37e1dbaaffd32b1b29c728f3d26686a3e21005587478e4ed',
  'saved-menu-snapshot-port-promises.mjs': 'c46de9f7f3c8c72fc5bf7999fa32d2b000ec97aa133ffaa37304a8903f8c255d',
  'saved-menu-readonly-file-url.mjs': 'dd780a195871f072a9798b6785b2c6f0a161b8c737e03bced288e895a8f6d30b',
  'saved-menu-fixture-fs-hooks.mjs': '8be917305d02682c7610be66499c19b45e5bc8466eebb928983c83c000356356',
  'saved-menu-fixture-file-handle-hooks.mjs': 'b41082dbea8cce1aeeabeb42272e15076e9818450c8fb4523bbf2ab877943909',
}
function pin(path, expected) {
  const before = fs.lstatSync(path, { bigint: true })
  assert.ok(before.isFile() && before.nlink === 1n && before.uid === BigInt(process.getuid()) && before.size <= 65536n)
  assert.equal(fs.realpathSync(path), path)
  const bytes = fs.readFileSync(path)
  assert.equal(BigInt(bytes.length), before.size)
  assert.equal(sha(bytes), expected)
  assert.deepEqual(full(fs.lstatSync(path, { bigint: true })), full(before))
  return { path, bytes: bytes.length, sha256: expected, identity: full(before) }
}
const helperPins = Object.entries(pins).map(([name, hash]) => pin(join(work, name), hash))
helperPins.push(pin(join(repo, 'scripts/user-raycast-roster-saved-state.mjs'), '0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0'))
const policyScope = pin(join(repo, '.beads/reports/launcher-bulk-policy-full-profile/scope/scope.json'),
  'd1b726c20692952327adc2a64b01c9dd3ecfbffe122ec0aa65afb5f777092db6')
const { binaries } = JSON.parse(fs.readFileSync(policyScope.path))
const { parent: addonParent, ...cacheAddon } = binaries.cache
const checkCacheAddon = () => {
  assert.equal(cacheAddon.path, join(work, 'descriptor-cache-adapter-runtime-01/adapter.node'))
  assert.equal(cacheAddon.sha256, 'ed4457ed0e82d10a511e2a751c1f8bb9aa3d25e3056de62d2c688405b0d56cc4')
  assert.deepEqual(pin(cacheAddon.path, cacheAddon.sha256), cacheAddon)
  assert.deepEqual(directory(dirname(cacheAddon.path), 0o700), addonParent)
}
checkCacheAddon()
const fromWork = name => import(pathToFileURL(join(work, name)).href)
const fromRepo = name => import(pathToFileURL(join(repo, name)).href)
const [
  { createFullSavedMenuFixture }, { installFixtureMutationWitness }, { createSnapshotDeadlines },
  { createSnapshotResourceBoundary }, { readSnapshotSystemResources }, { captureRosterFixture, removeRosterFixture },
  { installBulkPolicyProfileAddonGate },
] = await Promise.all([
  fromWork('saved-menu-comparison-full-recipe-01.mjs'), fromWork('saved-menu-fixture-mutation-witness-bulk-policy.mjs'),
  fromWork('saved-menu-snapshot-deadlines.mjs'), fromWork('saved-menu-snapshot-resources.mjs'),
  fromWork('saved-menu-snapshot-system-sampler.mjs'), fromRepo('scripts/user-raycast-roster-saved-state.mjs'),
  fromWork('saved-menu-bulk-policy-profile-addon-gate.mjs'),
])
const resources = createSnapshotResourceBoundary({ readResources() {
  const sample = readSnapshotSystemResources(cache)
  assert.deepEqual(sample.failures, [])
  return sample.values
} })
const beforeFixture = resources.check('before-fixture')
const minimumPreAdmissionAvailable = Math.ceil(10.4 * 1024 ** 3)
const minimumPreAdmissionFree = 4 * 1024 ** 3
const hostReadings = []
let consecutive = 0
for (let index = 0; index < 75 && consecutive < 3; index++) {
  const { freeMemory, availableMemory } = resources.check('pre-admission')
  consecutive = availableMemory >= minimumPreAdmissionAvailable && freeMemory >= minimumPreAdmissionFree ? consecutive + 1 : 0
  hostReadings.push({ freeMemory, availableMemory, consecutive })
  if (index < 74 && consecutive < 3) await new Promise(resolve => setTimeout(resolve, 1000))
}
const preAdmission = hostReadings.slice(-3)
console.log(JSON.stringify({ phase: 'fixture-host-admission', minimumAvailableBytes: minimumPreAdmissionAvailable,
  minimumFreeBytes: minimumPreAdmissionFree, readings: hostReadings,
  passed: consecutive === 3, fixtureStarted: false, appStarted: false }))
assert.equal(consecutive, 3, 'Three spaced host readings must each meet the 10.4 GiB available-memory and 4 GiB initial free-memory admission floors')
checkTrackedSources()
const deadlines = createSnapshotDeadlines({ now: () => performance.now() })
const started = performance.now()
const addons = installBulkPolicyProfileAddonGate(binaries)
const setNoCache = addons.loadCache()
let cacheCalls = 0
function applyBulkNoCache(fd, dev, ino) {
  cacheCalls++
  return Reflect.apply(setNoCache, undefined, [fd, dev, ino])
}
assert.deepEqual(directory(stage, 0o700), stageOwner)
assert.deepEqual(directory(cache, 0o755), cacheOwner)
const root = join(cache, 'tockteam-user-raycast-roster-' + randomUUID() + '.noindex')
fs.mkdirSync(root, { mode: 0o700 })
const owner = directory(root, 0o700)
const guard = () => {
  assert.deepEqual(directory(stage, 0o700), stageOwner)
  assert.deepEqual(directory(cache, 0o755), cacheOwner)
  assert.deepEqual(directory(root, 0o700), owner)
}
const ordinary = [
  [fs, fsExports, ['mkdirSync', 'openSync', 'closeSync', 'fchmodSync', 'writeFileSync', 'fsyncSync', 'renameSync', 'unlinkSync', 'rmdirSync', 'rmSync', 'chmodSync']],
  [promises, promiseExports, ['mkdir', 'open', 'rename', 'chmod', 'rm']],
].flatMap(([target, named, keys]) => keys.map(key => ({ target, named, key, descriptor: Object.getOwnPropertyDescriptor(target, key) })))
const assertOrdinary = () => {
  for (const { target, named, key, descriptor } of ordinary) {
    assert.deepEqual(Object.getOwnPropertyDescriptor(target, key), descriptor)
    assert.equal(named[key], descriptor.value)
  }
}
const emit = row => console.log(JSON.stringify(row))
function save(name, value, bound = 65536) {
  assert.deepEqual(directory(stage, 0o700), stageOwner)
  const path = join(stage, name), bytes = Buffer.from(JSON.stringify(value) + '\n')
  assert.ok(bytes.length <= bound)
  const fd = fs.openSync(path, 'wx', 0o600)
  try { fs.writeFileSync(fd, bytes); fs.fsyncSync(fd) } finally { fs.closeSync(fd) }
  return { path, bytes: bytes.length, sha256: sha(bytes), identity: full(fs.lstatSync(path, { bigint: true })) }
}
let receipt = captureRosterFixture(root), witness, signal, checks = 0, lastProgress = started
let failure, cleanupError, prepared = false
const term = () => { signal ??= 'SIGTERM' }, interrupt = () => { signal ??= 'SIGINT' }
process.on('SIGTERM', term); process.on('SIGINT', interrupt)
const advance = () => {
  assert.equal(signal, undefined)
  deadlines.check('setup-work')
  guard()
  if (++checks % 128 === 0) {
    resources.check('setup-work')
    const at = performance.now()
    if (at - lastProgress >= 45000) {
      emit({ phase: 'fixture-seeding', elapsedMs: Math.round(at - started), guardCalls: checks, liveFiles: witness.snapshot().liveFiles })
      lastProgress = at
    }
  }
}
try {
  assert.deepEqual(receipt.totals, { files: 0, directories: 1, bytes: 0, symlinks: 0 })
  assertOrdinary()
  emit({ phase: 'fixture-started', root, owner, pid: process.pid, beforeFixture, cacheAddon })
  witness = installFixtureMutationWitness({ root, rootIdentity: owner, ensureCurrent: guard, applyBulkNoCache })
  const { UserRaycastInstall } = await fromRepo('src/user-raycast-install.ts')
  const { UserRaycastInstallCatalog } = await fromRepo('src/user-raycast-catalog.ts')
  addons.ensureCurrent()
  const fixture = await createFullSavedMenuFixture({ createdRoot: root, rootIdentity: owner, UserRaycastInstall,
    UserRaycastInstallCatalog, ensureCurrent: advance, fixtureIO: witness.fixtureIO })
  await witness.drain()
  const drained = witness.snapshot()
  assert.deepEqual([drained.openDescriptors, drained.openFileHandles, drained.pendingOperations, drained.failed], [0, 0, 0, false])
  const sealed = witness.sealAndRestore(fixture.fixtureSnapshot)
  receipt = sealed.fixtureSnapshot
  assertOrdinary(); guard(); addons.ensureCurrent(); checkCacheAddon()
  assert.deepEqual(addons.snapshot(), { cacheLoads: 1, cacheOpened: true, hashLoads: 0, hashOpened: false, refused: 0 })
  const policy = witness.policySnapshot()
  assert.deepEqual([policy.enabled, policy.thresholdBytes, policy.attempts, policy.returnedUndefined, policy.errors, policy.unknownOutcomes],
    [true, 1024 ** 2, cacheCalls, cacheCalls, 0, 0])
  assert.ok(cacheCalls > 0)
  assert.equal(sealed.witness.restored, true)
  assert.deepEqual(receipt.totals, { files: 25415, directories: 329, bytes: 3292041188, symlinks: 0 })
  assert.deepEqual(fixture.privateMetadata, { subtitleRecords: 8125, subtitleBytesPerRecord: 510, preferenceNamespaces: 65, savedMenuRecords: 64, valuesVerified: true })
  assert.deepEqual(fixture.keyed.map(row => row.extensionId), Array.from({ length: 64 }, (_, index) => 'benchmark-' + String(index).padStart(3, '0')))
  assert.equal(signal, undefined)
  resources.check('after-seal')
  deadlines.completeSetup(); checkTrackedSources()
  for (const row of helperPins) assert.deepEqual(pin(row.path, row.sha256), row)
  const samples = resources.snapshots(), min = key => Math.min(...samples.map(row => row[key]))
  assert.ok(samples.length >= 100 && samples.every(row => row.passed))
  const resourceHistory = save('setup-resources.json', samples, 2 * 1024 * 1024)
  const inventory = save('roster-inventory.json', receipt, 16 * 1024 * 1024)
  const setup = { head: expectedHead, root, owner, totals: receipt.totals, inventory, inventoryEntrySha256: receipt.sha256,
    privateMetadata: fixture.privateMetadata, witness: sealed.witness, helperPins, resourceChecks: samples.length,
    resourceHistory, policy, policyScope, cacheAddon, addons: addons.snapshot(),
    trackedSourcePins, preAdmission: { minimumAvailableBytes: minimumPreAdmissionAvailable,
      minimumFreeBytes: minimumPreAdmissionFree, readings: preAdmission },
    minimumFree: min('freeMemory'), setupElapsedMs: Math.round(performance.now() - started), appStarted: false }
  const setupPin = save('fixture-setup.json', setup)
  prepared = true
  emit({ phase: 'fixture-sealed', setup: setupPin, root, totals: receipt.totals, policy, minimumFree: setup.minimumFree, elapsedMs: setup.setupElapsedMs })
} catch (error) {
  failure = error
} finally {
  if (!prepared) try {
    if (witness) {
      await witness.drain()
      const state = witness.snapshot()
      if (!state.restored && !state.failed) receipt = witness.sealAndRestore(witness.fixtureIO.captureRosterFixture(root)).fixtureSnapshot
      assert.equal(witness.restore(), true)
      assert.equal(witness.snapshot().failed, false)
    }
    assertOrdinary(); guard()
    const removal = removeRosterFixture(root, receipt)
    assert.throws(() => fs.lstatSync(root), { code: 'ENOENT' })
    emit({ phase: 'failed-fixture-retired', removal })
  } catch (error) { cleanupError = error }
  process.off('SIGTERM', term); process.off('SIGINT', interrupt)
}
if (!prepared) {
  emit({ phase: 'fixture-refused', root, signal, failure: String(failure?.stack).slice(0, 3800),
    cleanupError: cleanupError && String(cleanupError.stack).slice(0, 2000), resource: failure?.record, policy: witness?.policySnapshot() })
  process.exitCode = 1
}
