import assert from 'node:assert/strict'
import { lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { types } from 'node:util'
import { createSnapshotPromiseObserver } from './saved-menu-snapshot-port-promises.mjs'
import { SAVED_VIEW_COMMAND, savedRosterPreferences, savedRosterCommands, seedSavedRosterState } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'

// The caller supplies reviewed creator-bound filesystem custody. No raw write/removal fallback is provided.
export async function createFullSavedMenuFixture({ createdRoot, rootIdentity, UserRaycastInstall, UserRaycastInstallCatalog, ensureCurrent: advance, fixtureIO }) {
  const repoRoot = '/Users/taowang/projects/tockteam'
  const mode = '--max-capacity-saved-menus'
  const MAX_BUNDLE_BYTES = 16 * 1024 * 1024 - 4096
  const MAX_MANIFEST_BYTES = 128 * 1024
  const MAX_SOURCE_FILES = 127
  const MAX_COMMANDS = 128
  assert.equal(realpathSync(process.execPath), join(repoRoot, '.stage/node-runtime/bin/node'))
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
  assert.match(basename(createdRoot), /^tockteam-user-raycast-roster-[A-Za-z0-9-]+\.noindex$/u)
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
  const manifestBytes = ({ extensionId, title, owner, commands, version, padToLimit = false, menuProfile = false }) => {
    const data = { name: extensionId, title, author: owner, version, commands, ...(menuProfile ? { preferences: savedRosterPreferences } : {}), ...(padToLimit ? { padding: '' } : {}) }
    if (padToLimit) {
      const empty = Buffer.byteLength(JSON.stringify(data))
      if (empty > MAX_MANIFEST_BYTES) throw Error(`Manifest metadata exceeds ${MAX_MANIFEST_BYTES} bytes before inert padding`)
      data.padding = 'x'.repeat(MAX_MANIFEST_BYTES - empty)
    }
    const output = Buffer.from(JSON.stringify(data))
    if (padToLimit) assert.equal(output.length, MAX_MANIFEST_BYTES)
    return output
  }
  const commandList = (count, builtCount = count, longMetadata = false) => Array.from({ length: count }, (_, index) => {
    const name = `bench${String(index).padStart(3, '0')}`
    const built = index < builtCount
    return {
      name,
      mode: 'view',
      ...(longMetadata ? { title: 'T'.repeat(512), subtitle: 'S'.repeat(400) } : {}),
      ...(built ? {} : { description: 'Declared but intentionally unbuilt' }),
    }
  })
  const jsContents = (totalBytes, count = 126, guarded = false) => {
    const sentinel = guarded ? Buffer.from("\nthrow Error('Benchmark extension JavaScript must never execute')\n") : Buffer.alloc(0)
    const minimum = 4 + sentinel.length
    return Array.from({ length: count }, (_, index) => {
      const length = index === 0 ? totalBytes - (count - 1) * minimum : minimum
      return Buffer.concat([Buffer.from('/*'), Buffer.alloc(length - minimum, 0x78), Buffer.from('*/'), sentinel])
    })
  }
  const writeSource = (folder, { extensionId, owner, commandCount = 1, builtCount = commandCount, version = '1', maxBundle = false, menuProfile = false }) => {
    mkdirSync(folder, { mode: 0o700 })
    const compiledCount = maxBundle ? menuProfile ? 125 : 126 : builtCount
    const rawCommands = maxBundle ? commandList(MAX_COMMANDS, compiledCount, true) : commandList(commandCount, builtCount)
    const commands = menuProfile ? savedRosterCommands(rawCommands) : rawCommands
    const icon = menuProfile ? readFileSync(join(repoRoot, 'assets/icon.png')) : undefined
    const title = 'B'.repeat(maxBundle ? 128 : 64)
    const manifest = manifestBytes({ extensionId, owner, title, commands, version, padToLimit: maxBundle, menuProfile })
    writeFileSync(join(folder, 'package.json'), manifest, { flag: 'wx', mode: 0o600 })
    if (icon) writeFileSync(join(folder, 'icon.png'), icon, { flag: 'wx', mode: 0o600 })
    if (maxBundle) {
      const contents = jsContents(MAX_BUNDLE_BYTES - manifest.length - (icon?.length ?? 0), compiledCount, menuProfile)
      contents.forEach((content, index) => writeFileSync(join(folder, `${commands[index].name}.js`), content, { flag: 'wx', mode: 0o600 }))
      const inputBytes = manifest.length + (icon?.length ?? 0) + contents.reduce((sum, content) => sum + content.length, 0)
      assert.equal(inputBytes, MAX_BUNDLE_BYTES)
      assert.equal(contents.length + 1 + (icon ? 1 : 0), MAX_SOURCE_FILES)
    } else {
      for (let index = 0; index < builtCount; index++) {
        const name = commands[index].name
        writeFileSync(join(folder, `${name}.js`), menuProfile ? "throw Error('Benchmark extension JavaScript must never execute')" : `/* inert benchmark fixture ${extensionId} ${name} */`, { flag: 'wx', mode: 0o600 })
      }
    }
    return Object.freeze({ commands, builtCount: compiledCount, inputBytes: manifest.length + (icon?.length ?? 0) + commands.slice(0, compiledCount).reduce((sum, command) => {
      try { return sum + readFileSync(join(folder, `${command.name}.js`)).length } catch { return sum }
    }, 0), manifestBytes: manifest.length, sourceSnapshot: captureRosterFixture(folder) })
  }
    const smoke = mode.startsWith('--smoke')
    const savedMenus = mode.endsWith('-saved-menus')
    const existingState = savedMenus || mode === '--smoke-existing-state' || mode === '--max-capacity-existing-state'
    const keyedCount = smoke ? 2 : 64
    const largeTarget = !smoke || mode === '--smoke-near-capacity-saved-menus'
    const catalogRoot = join(createdRoot, 'catalog')
    const legacyRoot = join(createdRoot, 'legacy')
    const catalog = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot })
    const keyed = []
    for (let index = 0; index < keyedCount; index++) {
      ensureCurrent()
      const extensionId = `benchmark-${String(index).padStart(3, '0')}`
      const owner = `Benchmark Owner ${String(index).padStart(3, '0')}`
      const folder = join(createdRoot, `source-${String(index).padStart(3, '0')}`)
      const config = largeTarget
        ? { extensionId, owner, commandCount: MAX_COMMANDS, builtCount: savedMenus ? 125 : 126, maxBundle: true, menuProfile: savedMenus }
        : { extensionId, owner, commandCount: index === 0 ? 3 : savedMenus ? 2 : 1, builtCount: index === 0 ? 3 : savedMenus ? 2 : 1, menuProfile: savedMenus }
      const first = writeSource(folder, { ...config, version: '1' })
      const candidate = await catalog.prepare(folder, 'bench000')
      ensureCurrent()
      const installed = await catalog.approve(candidate.digest)
      ensureCurrent()
      installed.install.enable()
      let finalDigest = candidate.digest
      if (largeTarget) {
        // Re-stage the same bounded input with distinct inert bytes to retain a full previous version.
        removeRosterFixture(folder, first.sourceSnapshot)
        const version2 = writeSource(folder, { ...config, version: '2' })
        assert.equal(version2.inputBytes, first.inputBytes)
        const updated = await catalog.prepare(folder, 'bench000')
        ensureCurrent()
        const refreshed = await catalog.approve(updated.digest)
        ensureCurrent()
        refreshed.install.enable()
        assert.equal(refreshed.id, installed.id)
        assert.equal(refreshed.install.status().hasPrevious, true)
        finalDigest = updated.digest
      }
      keyed.push(Object.freeze({ id: installed.id, install: installed.install, extensionId, owner, command: savedMenus ? SAVED_VIEW_COMMAND : 'bench000', builtCount: first.builtCount, digest: finalDigest }))
      if ((index + 1) % 8 === 0 || smoke) console.log(JSON.stringify({ event: 'seed-progress', keyedInstallations: index + 1 }))
    }

    const legacyExtensionId = 'benchmark-legacy'
    const legacyOwner = 'Benchmark Legacy Owner'
    const legacySource = join(createdRoot, 'source-legacy')
    const legacyConfig = largeTarget
      ? { extensionId: legacyExtensionId, owner: legacyOwner, commandCount: MAX_COMMANDS, builtCount: savedMenus ? 125 : 126, maxBundle: true, menuProfile: savedMenus }
      : { extensionId: legacyExtensionId, owner: legacyOwner, commandCount: savedMenus ? 2 : 1, builtCount: savedMenus ? 2 : 1, menuProfile: savedMenus }
    const legacySourceInfo = writeSource(legacySource, legacyConfig)
    const legacyInstall = new UserRaycastInstall(legacyRoot)
    ensureCurrent()
    const legacyCandidate = legacyInstall.prepare(legacySource, 'bench000')
    legacyInstall.approve(legacyCandidate.digest)
    legacyInstall.enable()
    let legacyDigest = legacyCandidate.digest
    if (largeTarget) {
      removeRosterFixture(legacySource, legacySourceInfo.sourceSnapshot)
      writeSource(legacySource, { ...legacyConfig, version: '2' })
      const updated = legacyInstall.prepare(legacySource, 'bench000')
      legacyInstall.approve(updated.digest)
      legacyInstall.enable()
      assert.equal(legacyInstall.status().hasPrevious, true)
      legacyDigest = updated.digest
    }

    let seededPrivateStateFolders = 0, privateMetadata
    if (savedMenus) {
      privateMetadata = await seedSavedRosterState([...keyed, { install: legacyInstall, extensionId: legacyExtensionId, digest: legacyDigest, builtCount: legacySourceInfo.builtCount }], keyedCount, ensureCurrent)
      seededPrivateStateFolders = keyedCount + 1
    } else if (existingState) {
      for (const { installation, extensionId } of [...keyed.map(item => ({ installation: item.install, extensionId: item.extensionId })), { installation: legacyInstall, extensionId: legacyExtensionId }]) {
        installation.statePath(extensionId)
        assert.equal(installation.mayHaveSavedMenuState(), true)
        seededPrivateStateFolders++
      }
    }

    fixtureSnapshot = captureRosterFixture(createdRoot)
  guard()
  assert.equal(keyed.length, 64); assert.equal(seededPrivateStateFolders, 65)
  assert.deepEqual(privateMetadata, { subtitleRecords: 8125, subtitleBytesPerRecord: 510, preferenceNamespaces: 65, savedMenuRecords: 64, valuesVerified: true })
  return { catalog, keyed, legacyInstall, privateMetadata, seededPrivateStateFolders, fixtureSnapshot,
    requiresSeparateCustodyValidation: true, performanceMeasured: false }
}
