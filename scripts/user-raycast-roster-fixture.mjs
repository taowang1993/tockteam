import assert from 'node:assert/strict'
import { lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { SAVED_VIEW_COMMAND, savedRosterPreferences, savedRosterCommands, seedSavedRosterState, captureRosterFixture, removeRosterFixture } from './user-raycast-roster-saved-state.mjs'

export const MAX_BUNDLE_BYTES = 16 * 1024 * 1024 - 4096
export const MAX_MANIFEST_BYTES = 128 * 1024
export const MAX_SOURCE_FILES = 127
export const MAX_COMMANDS = 128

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
  const icon = menuProfile ? readFileSync(new URL('../assets/icon.png', import.meta.url)) : undefined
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

/** Build the benchmark data through the ordinary catalog and install APIs in a fresh owned directory. */
export async function prepareRosterFixture(root, { keyedCount, largeTarget, savedMenus, existingState,
  ensureCurrent: checkCurrent, onSeedProgress = () => {},
}) {
  checkCurrent()
  assert.ok(Number.isInteger(keyedCount) && keyedCount > 0 && keyedCount <= 64, 'Invalid roster size')
  const rootStat = lstatSync(root)
  assert.ok(rootStat.isDirectory() && rootStat.uid === process.getuid() && (rootStat.mode & 0o077) === 0, 'Require an owned roster fixture directory')
  assert.equal(readdirSync(root).length, 0, 'Require an empty roster fixture directory')
  const initial = captureRosterFixture(root)
  assert.deepEqual(initial.totals, { files: 0, directories: 1, bytes: 0, symlinks: 0 })
  const ensureCurrent = () => {
    checkCurrent()
    const stat = lstatSync(root, { bigint: true })
    assert.ok(stat.isDirectory() && String(stat.dev) === initial.owner.dev && String(stat.ino) === initial.owner.ino
      && String(stat.uid) === initial.owner.uid && Number(stat.mode) === initial.owner.mode
      && realpathSync(root) === initial.owner.canonical, 'Roster fixture directory changed')
  }
  const catalogRoot = join(root, 'catalog')
  const legacyRoot = join(root, 'legacy')
  const catalog = new UserRaycastInstallCatalog({ root: catalogRoot, legacyRoot })
  const keyed = []
  for (let index = 0; index < keyedCount; index++) {
    ensureCurrent()
    const extensionId = `benchmark-${String(index).padStart(3, '0')}`
    const owner = `Benchmark Owner ${String(index).padStart(3, '0')}`
    const folder = join(root, `source-${String(index).padStart(3, '0')}`)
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
    onSeedProgress(index + 1)
  }

  const legacyExtensionId = 'benchmark-legacy'
  const legacyOwner = 'Benchmark Legacy Owner'
  const legacySource = join(root, 'source-legacy')
  const legacyConfig = largeTarget
    ? { extensionId: legacyExtensionId, owner: legacyOwner, commandCount: MAX_COMMANDS, builtCount: savedMenus ? 125 : 126, maxBundle: true, menuProfile: savedMenus }
    : { extensionId: legacyExtensionId, owner: legacyOwner, commandCount: savedMenus ? 2 : 1, builtCount: savedMenus ? 2 : 1, menuProfile: savedMenus }
  ensureCurrent()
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

  ensureCurrent()
  const fixtureSnapshot = captureRosterFixture(root)
  assert.deepEqual(fixtureSnapshot.owner, initial.owner)
  return { catalog, keyed, privateMetadata, seededPrivateStateFolders, fixtureSnapshot }
}
