import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, fsyncSync, lstatSync, openSync, readdirSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, relative, resolve } from 'node:path'
import { checkedFile, directoryPin } from '/Users/taowang/Documents/Codex/2026-10-31/read/work/saved-menu-snapshot-custody-prepare.mjs'

const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
const benchmark = join(repo, 'scripts/user-raycast-roster-benchmark.mjs'), helper = join(repo, 'scripts/user-raycast-roster-saved-state.mjs')
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const pin = (path, digest) => { const file = checkedFile(path, 65536); assert.equal(file.sha256, digest); return { path, ...file } }
const publicPin = ({ path, bytes, sha256 }) => ({ path, bytes, sha256 })

/** Source-only adaptation. It never imports the benchmark or invokes the emitted full-size builder. */
export function emitFixtureVariant({ directory }) {
  assert.ok(typeof directory === 'string' && isAbsolute(directory) && resolve(directory) === directory)
  const below = relative(work, directory)
  assert.ok(below && !isAbsolute(below) && below.split('/').every(part => part && part !== '..'))
  const parent = directoryPin(work), output = directoryPin(directory, true)
  assert.deepEqual(readdirSync(directory), [])
  const guard = () => { assert.deepEqual(directoryPin(work), parent); assert.deepEqual(directoryPin(directory, true), output) }
  const sourcePin = pin(benchmark, '0c7ebecc74938d83bd8f530bfb1b795fab3f11eed5b50439265272510a272bd9')
  const helperPin = pin(helper, '0a8a3c904d841ad5e42266d2984c520648fdf60ee4f1411bc8854ed32a702fa0')
  const ioPin = pin(join(work, 'saved-menu-snapshot-custody-prepare.mjs'), 'ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b')
  const promisePin = pin(join(work, 'saved-menu-snapshot-port-promises.mjs'), 'c46de9f7f3c8c72fc5bf7999fa32d2b000ec97aa133ffaa37304a8903f8c255d')
  const source = sourcePin.content.toString('utf8')
  assert.ok(Buffer.from(source).equals(sourcePin.content))
  const between = (start, end) => {
    assert.equal(source.split(start).length, 2); assert.equal(source.split(end).length, 2)
    const from = source.indexOf(start), to = source.indexOf(end, from)
    assert.ok(to > from)
    return source.slice(from, to)
  }
  const blocks = {
    constants: between('  const MAX_BUNDLE_BYTES = ', '  const createdRoot = '),
    generator: between('  const manifestBytes = ', '  const scanOwnedTree = '),
    recipe: between('    const smoke = mode.startsWith(', '    const search = createUserRaycastLauncherSearch('),
  }
  const moduleSource = `import assert from 'node:assert/strict'
import { lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { types } from 'node:util'
import { createSnapshotPromiseObserver } from './saved-menu-snapshot-port-promises.mjs'
import { SAVED_VIEW_COMMAND, savedRosterPreferences, savedRosterCommands, seedSavedRosterState } from '${helper}'

// The caller supplies reviewed creator-bound filesystem custody. No raw write/removal fallback is provided.
export async function createFullSavedMenuFixture({ createdRoot, rootIdentity, UserRaycastInstall, UserRaycastInstallCatalog, ensureCurrent: advance, fixtureIO }) {
  const repoRoot = '${repo}'
  const mode = '--max-capacity-saved-menus'
${blocks.constants}  assert.equal(realpathSync(process.execPath), join(repoRoot, '.stage/node-runtime/bin/node'))
  assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
  assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.equal(process.platform, 'darwin'); assert.equal(process.arch, 'arm64')
  const synchronous = fn => typeof fn === 'function' && !types.isProxy(fn) && !types.isAsyncFunction(fn) && !types.isGeneratorFunction(fn)
  assert.ok([advance, UserRaycastInstall, UserRaycastInstallCatalog].every(synchronous))
  assert.ok(fixtureIO && typeof fixtureIO === 'object' && !types.isProxy(fixtureIO))
  assert.ok(Object.getPrototypeOf(fixtureIO) === Object.prototype || Object.getPrototypeOf(fixtureIO) === null)
  const portNames = ['mkdirSync', 'writeFileSync', 'captureRosterFixture', 'removeRosterFixture']
  const descriptors = Object.getOwnPropertyDescriptors(fixtureIO), ports = Object.create(null)
  assert.equal(Reflect.ownKeys(descriptors).length, portNames.length)
  for (const name of portNames) {
    const descriptor = descriptors[name]
    assert.ok(descriptor && Object.hasOwn(descriptor, 'value') && synchronous(descriptor.value))
    ports[name] = descriptor.value
  }
  const cache = join(repoRoot, '.cache')
  assert.ok(typeof createdRoot === 'string' && isAbsolute(createdRoot) && resolve(createdRoot) === createdRoot && dirname(createdRoot) === cache)
  assert.match(basename(createdRoot), /^tockteam-user-raycast-roster-[A-Za-z0-9-]+\\.noindex$/u)
  // Accept the existing directoryPin creator receipt and retain an immutable own-data snapshot.
  assert.ok(rootIdentity && typeof rootIdentity === 'object' && !types.isProxy(rootIdentity))
  assert.ok(Object.getPrototypeOf(rootIdentity) === Object.prototype || Object.getPrototypeOf(rootIdentity) === null)
  const rootFields = ['path', 'dev', 'ino', 'uid', 'mode'], rootDescriptors = Object.getOwnPropertyDescriptors(rootIdentity)
  const rootKeys = Reflect.ownKeys(rootDescriptors)
  assert.ok(rootKeys.length === rootFields.length && rootKeys.every(key => typeof key === 'string' && rootFields.includes(key)))
  const pathDescriptor = rootDescriptors.path
  assert.ok(pathDescriptor && Object.hasOwn(pathDescriptor, 'value') && pathDescriptor.value === createdRoot)
  const expectedRoot = { path: createdRoot }
  for (const key of ['dev', 'ino', 'uid', 'mode']) {
    const descriptor = rootDescriptors[key]
    assert.ok(descriptor && Object.hasOwn(descriptor, 'value') && Number.isSafeInteger(descriptor.value) && descriptor.value >= 0)
    expectedRoot[key] = descriptor.value
  }
  Object.freeze(expectedRoot)
  const directoryRecord = (path, privateMode = false) => {
    const stat = lstatSync(path, { bigint: true })
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (Number(stat.mode) & 0o022) === 0)
    if (privateMode) assert.equal(Number(stat.mode) & 0o777, 0o700)
    assert.equal(realpathSync(path), path)
    const record = { path }
    for (const key of ['dev', 'ino', 'uid', 'mode']) {
      const value = Number(stat[key]); assert.ok(Number.isSafeInteger(value) && value >= 0); record[key] = value
    }
    return record
  }
  const cacheIdentity = directoryRecord(cache)
  const guard = () => { assert.deepEqual(directoryRecord(cache), cacheIdentity); assert.deepEqual(directoryRecord(createdRoot, true), expectedRoot) }
  guard(); assert.deepEqual(readdirSync(createdRoot), [])
  const promises = createSnapshotPromiseObserver()
  const ensureCurrent = () => {
    guard()
    const value = advance()
    if (promises.observe(value) !== 'not-a-promise' || value !== undefined) {
      const error = new TypeError('Setup currentness must finish synchronously and return undefined')
      error.readerRejection = promises.snapshot
      throw error
    }
    guard()
  }
  const call = (name, args) => {
    ensureCurrent()
    const value = Reflect.apply(ports[name], fixtureIO, args)
    if (promises.observe(value) !== 'not-a-promise') {
      const error = new TypeError('Fixture custody ports must finish synchronously')
      error.readerRejection = promises.snapshot
      throw error
    }
    guard()
    return value
  }
  const mkdirSync = (...args) => { assert.equal(call('mkdirSync', args), undefined) }
  const writeFileSync = (...args) => { assert.equal(call('writeFileSync', args), undefined) }
  const captureRosterFixture = (...args) => call('captureRosterFixture', args)
  const removeRosterFixture = (...args) => call('removeRosterFixture', args)
  let fixtureSnapshot
${blocks.generator}${blocks.recipe}  guard()
  assert.equal(keyed.length, 64); assert.equal(seededPrivateStateFolders, 65)
  assert.deepEqual(privateMetadata, { subtitleRecords: 8125, subtitleBytesPerRecord: 510, preferenceNamespaces: 65, savedMenuRecords: 64, valuesVerified: true })
  return { catalog, keyed, legacyInstall, privateMetadata, seededPrivateStateFolders, fixtureSnapshot,
    requiresSeparateCustodyValidation: true, performanceMeasured: false }
}
`
  const bytes = Buffer.from(moduleSource), modulePath = join(directory, 'saved-menu-full-fixture.mjs')
  assert.ok(bytes.length <= 65536)
  guard(); assert.deepEqual(readdirSync(directory), []); assert.throws(() => lstatSync(modulePath), { code: 'ENOENT' })
  const fd = openSync(modulePath, 'wx', 0o600), errors = []
  try { writeFileSync(fd, bytes); fsyncSync(fd) } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Fixture source write and close failed', { cause: errors[0] })
  const emitted = checkedFile(modulePath, 65536)
  assert.equal(emitted.sha256, sha(bytes)); assert.equal(emitted.bytes, bytes.length)
  for (const original of [sourcePin, helperPin, ioPin, promisePin]) {
    const current = pin(original.path, original.sha256); assert.deepEqual(current.identity, original.identity)
  }
  guard(); assert.deepEqual(readdirSync(directory), ['saved-menu-full-fixture.mjs'])
  return { directory, modulePath, modulePin: { path: modulePath, bytes: emitted.bytes, sha256: emitted.sha256 },
    sourcePin: publicPin(sourcePin), helperPin: publicPin(helperPin), blocks,
    relativeDependencies: [{ name: 'saved-menu-snapshot-port-promises.mjs', ...publicPin(promisePin) }],
    transformation: 'Copy the exact constants, source generators and full saved-menu recipe into an exported fixed-profile builder. The worker must supply original public constructors, synchronous currentness, creator-bound filesystem custody, and frozen relative dependencies. No benchmark main or builder is invoked by this emitter.' }
}
