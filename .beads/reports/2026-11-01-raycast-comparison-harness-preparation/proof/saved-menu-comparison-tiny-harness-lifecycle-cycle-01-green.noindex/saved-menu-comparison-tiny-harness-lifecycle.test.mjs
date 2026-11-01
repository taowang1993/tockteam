import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import test from 'node:test'

const sourceUrl = new URL('./saved-menu-comparison-tiny-harness.mjs', import.meta.url)
const sourcePath = fileURLToPath(sourceUrl)
const staticImportLines = [
  `import assert from 'node:assert/strict'`,
  `import { createHash, randomUUID } from 'node:crypto'`,
  `import fs, * as fsNamespace from 'node:fs'`,
  `import promises, * as promiseNamespace from 'node:fs/promises'`,
  `import { isAbsolute, join, resolve } from 'node:path'`,
  `import { pathToFileURL } from 'node:url'`,
  `import { createSavedMenuComparisonHarness } from './saved-menu-comparison-harness.mjs'`,
  `import { installFixtureMutationWitness } from './saved-menu-fixture-mutation-witness.mjs'`,
  `import { emitVariant } from './saved-menu-batch-variant.mjs'`,
  `import { captureRosterFixture, removeRosterFixture } from '/Users/taowang/projects/tockteam/scripts/user-raycast-roster-saved-state.mjs'`,
]
const dynamicImportReplacements = [
  [`await import(pathToFileURL(join(repo, 'src/user-raycast-catalog.ts')).href)`, `await loadModule('OriginalCatalog')`],
  [`await import(pathToFileURL(join(repo, 'src/user-raycast-desktop-menus.ts')).href)`, `await loadModule('createOriginalMenus')`],
  [`await import(pathToFileURL(join(repo, 'tests/fixtures/user-raycast-file-icon.ts')).href)`, `await loadModule('fileIconPNG')`],
  [`await import(pathToFileURL(join(sourceDirectory, 'user-raycast-catalog.ts')).href)`, `await loadModule('DerivedCatalog')`],
  [`await import(pathToFileURL(join(sourceDirectory, 'user-raycast-desktop-menus.ts')).href)`, `await loadModule('createDerivedMenus')`],
]

function replaceExactlyOnce(source, selected, replacement) {
  const count = source.split(selected).length - 1
  assert.equal(count, 1, `Expected one exact source anchor, found ${count}: ${selected}`)
  return source.replace(selected, replacement)
}

function observe(promise) {
  const record = { status: 'pending', value: undefined }
  record.done = promise.then(
    value => { record.status = 'fulfilled'; record.value = value },
    error => { record.status = 'rejected'; record.value = error },
  )
  return record
}

function snapshotNodes(nodes) {
  return [...nodes.entries()]
    .map(([path, node]) => [path, { ...node }])
    .sort((left, right) => left[0].localeCompare(right[0]))
}

function missingPath(path) {
  const error = new Error(`Synthetic path does not exist: ${path}`)
  error.code = 'ENOENT'
  return error
}

function statFor(node) {
  return {
    dev: node.dev,
    ino: node.ino,
    uid: node.uid,
    mode: node.mode,
    ctimeNs: node.ctimeNs,
    isDirectory: () => node.kind === 'directory',
    isFile: () => node.kind === 'file',
    isSymbolicLink: () => false,
  }
}

function makeSyntheticFixturePorts() {
  const parentDirectory = '/controlled-parent'
  const parentNode = { kind: 'directory', dev: 1, ino: 1, uid: 501, mode: 0o40700, ctimeNs: '101' }
  const nodes = new Map([[parentDirectory, parentNode]])
  const parentOnly = snapshotNodes(nodes)
  let nextInode = 2, nextCtime = 102, removeCalls = 0, restoreCalls = 0
  let captureCalls = 0, pendingOperations = 0, witnessState

  const failPort = name => (..._args) => { throw new Error(`Unexpected fake port reached: ${name}`) }
  function mkdirSync(path, options = {}) {
    assert.equal(options.mode, 0o700)
    assert.equal(nodes.has(path), false, `Synthetic path already exists: ${path}`)
    assert.equal(nodes.get(dirname(path))?.kind, 'directory', `Synthetic parent is missing: ${dirname(path)}`)
    nodes.set(path, { kind: 'directory', dev: 1, ino: nextInode++, uid: 501,
      mode: 0o40000 | options.mode, ctimeNs: String(nextCtime++) })
  }
  function lstatSync(path) {
    const node = nodes.get(path)
    if (!node) throw missingPath(path)
    return statFor(node)
  }
  function realpathSync(path) {
    if (!nodes.has(path)) throw missingPath(path)
    return path
  }
  function readdirSync(path) {
    if (nodes.get(path)?.kind !== 'directory') throw missingPath(path)
    return [...nodes.keys()].filter(candidate => candidate !== path && dirname(candidate) === path)
      .map(path => basename(path)).sort()
  }
  function receiptFor(root) {
    captureCalls++
    const rootNode = nodes.get(root)
    assert.equal(rootNode?.kind, 'directory', `Synthetic fixture root is missing: ${root}`)
    const ownedPaths = [...nodes.keys()].filter(path => path === root || path.startsWith(root + '/'))
      .sort((left, right) => left === root ? -1 : right === root ? 1 : left.localeCompare(right))
    const entries = ownedPaths.map(path => {
      const node = nodes.get(path)
      return {
        path: path === root ? '' : path.slice(root.length + 1),
        dev: String(node.dev), ino: String(node.ino), uid: String(node.uid), mode: Number(node.mode),
        ctimeNs: String(node.ctimeNs), kind: node.kind,
      }
    })
    const files = entries.filter(entry => entry.kind === 'file')
    const directories = entries.filter(entry => entry.kind === 'directory')
    return {
      root, canonical: root,
      owner: { path: root, canonical: root, dev: String(rootNode.dev), ino: String(rootNode.ino),
        uid: String(rootNode.uid), mode: Number(rootNode.mode) },
      entries,
      totals: { files: files.length, directories: directories.length,
        bytes: files.reduce((sum, entry) => sum + (entry.bytes ?? 0), 0), symlinks: 0 },
      sha256: createHash('sha256').update(JSON.stringify(entries)).digest('hex'),
    }
  }
  function removeRosterFixture(root, expected) {
    removeCalls++
    assert.equal(expected.root, root)
    const current = receiptFor(root)
    assert.deepEqual(current, expected, 'Synthetic removal requires the exact held receipt')
    const selected = expected.entries.map(entry => entry.path ? join(root, entry.path) : root).sort()
    const present = [...nodes.keys()].filter(path => path === root || path.startsWith(root + '/')).sort()
    assert.deepEqual(present, selected, 'Synthetic removal may touch only receipted fixture nodes')
    for (const path of [...selected].reverse()) nodes.delete(path)
    return { removed: true, verifiedIdentity: true, verifiedContents: true }
  }
  function installFixtureMutationWitness({ root, rootIdentity }) {
    assert.equal(rootIdentity.dev, 1); assert.equal(rootIdentity.ino >= 2, true)
    witnessState = { root, restored: false }
    return {
      fixtureIO: {
        mkdirSync,
        writeFileSync: failPort('witness.fixtureIO.writeFileSync'),
        captureRosterFixture: receiptFor,
      },
      snapshot() {
        return { failed: false, openDescriptors: 0, openFileHandles: 0, pendingOperations,
          restored: witnessState.restored, installed: !witnessState.restored }
      },
      drain() { return Promise.resolve() },
      restore() { restoreCalls++; witnessState.restored = true; return true },
      sealAndRestore: failPort('witness.sealAndRestore'),
    }
  }

  const syncNames = ['mkdirSync', 'chmodSync', 'openSync', 'fchmodSync', 'writeFileSync', 'fsyncSync', 'closeSync',
    'renameSync', 'unlinkSync', 'rmdirSync', 'rmSync', 'lstatSync', 'fstatSync', 'realpathSync', 'readdirSync', 'readSync']
  const promiseNames = ['mkdir', 'open', 'rename', 'chmod', 'rm']
  const fsValues = Object.fromEntries(syncNames.map(name => [name, failPort(`fs.${name}`)]))
  Object.assign(fsValues, { mkdirSync, lstatSync, realpathSync, readdirSync })
  const fakeFs = Object.fromEntries(syncNames.map(name => [name, fsValues[name]]))
  const fsNamespace = { default: fakeFs, ...Object.fromEntries(syncNames.map(name => [name, fakeFs[name]])) }
  const fakePromises = Object.fromEntries(promiseNames.map(name => [name, failPort(`fsPromises.${name}`)]))
  const promiseNamespace = { default: fakePromises, ...Object.fromEntries(promiseNames.map(name => [name, fakePromises[name]])) }
  const processPort = Object.freeze({ getuid: () => 501 })

  return {
    parentDirectory, nodes, parentOnly, fakeFs, fsNamespace, fakePromises, promiseNamespace, processPort,
    mkdirSync, lstatSync, realpathSync, readdirSync, receiptFor, removeRosterFixture, installFixtureMutationWitness,
    snapshot: () => snapshotNodes(nodes),
    get removeCalls() { return removeCalls }, get restoreCalls() { return restoreCalls },
    get captureCalls() { return captureCalls }, get pendingOperations() { return pendingOperations },
  }
}

test('tiny harness disposal rejects while setup is paused at its first module load', { timeout: 10000 }, async t => {
  t.diagnostic('Runs the extracted source body with fake ports only; this is not public harness, actual filesystem, IPC, native, resource, clock, or cleanup-authority proof.')

  let source = readFileSync(sourcePath, 'utf8')
  const actualImportLines = source.split('\n').filter(line => /^\s*import\b/.test(line))
  assert.equal(actualImportLines.length, 10, 'Tiny harness source import count changed')
  assert.deepEqual(actualImportLines, staticImportLines, 'Tiny harness static imports changed')
  for (const line of staticImportLines) source = replaceExactlyOnce(source, line + '\n', '')

  source = replaceExactlyOnce(source,
    'export function createTinySavedMenuHarness({ parentDirectory }) {',
    'function createTinySavedMenuHarness({ parentDirectory }) {')
  const actualDynamicImportCount = source.match(/\bimport\s*\(/g)?.length ?? 0
  assert.equal(actualDynamicImportCount, 5, 'Tiny harness dynamic import count changed')
  for (const [expression, replacement] of dynamicImportReplacements) {
    source = replaceExactlyOnce(source, expression, replacement)
  }
  assert.doesNotMatch(source, /\bimport\b/, 'Transformed source must contain no import keyword or expression')
  assert.doesNotMatch(source, /\bexport\b/, 'Transformed source must contain no export keyword')
  assert.equal(source.match(/\bloadModule\('/g)?.length ?? 0, 5)

  let reachedResolve
  const reached = new Promise(resolveReached => { reachedResolve = resolveReached })
  let rejectModuleGate
  const moduleGate = new Promise((_resolve, reject) => { rejectModuleGate = reject })
  const loadCalls = []
  const loadModule = label => {
    if (label !== 'OriginalCatalog') throw new Error(`Unexpected emitter or other module load: ${label}`)
    assert.equal(loadCalls.length, 0, 'Only the first OriginalCatalog load is allowed')
    loadCalls.push(label)
    reachedResolve()
    return moduleGate
  }
  const controlled = makeSyntheticFixturePorts()
  const failUnexecuted = name => (..._args) => { throw new Error(`Unexpected unexecuted port reached: ${name}`) }
  const createHarnessPort = failUnexecuted('createSavedMenuComparisonHarness')
  const emitVariantPort = failUnexecuted('emitVariant')
  const syntheticUUID = '10000000-0000-4000-8000-000000000001'
  const factory = new Function(
    'assert', 'createHash', 'randomUUID', 'fs', 'fsNamespace', 'promises', 'promiseNamespace',
    'isAbsolute', 'join', 'resolve', 'pathToFileURL', 'createSavedMenuComparisonHarness',
    'installFixtureMutationWitness', 'emitVariant', 'captureRosterFixture', 'removeRosterFixture',
    'process', 'loadModule',
    `'use strict';\n${source}\nreturn createTinySavedMenuHarness;`,
  )(
    assert, createHash, () => syntheticUUID, controlled.fakeFs, controlled.fsNamespace,
    controlled.fakePromises, controlled.promiseNamespace, isAbsolute, join, resolve, pathToFileURL,
    createHarnessPort, controlled.installFixtureMutationWitness, emitVariantPort,
    controlled.receiptFor, controlled.removeRosterFixture, controlled.processPort, loadModule,
  )
  const fixture = factory({ parentDirectory: controlled.parentDirectory })
  const setup = observe(fixture.setup())
  await reached

  const root = join(controlled.parentDirectory, `tockteam-user-raycast-roster-${syntheticUUID}.noindex`)
  const sourceDirectory = join(root, 'private-src')
  assert.equal(setup.status, 'pending')
  assert.deepEqual(loadCalls, ['OriginalCatalog'])
  assert.equal(controlled.captureCalls, 3, 'Setup must pause after captureKnown')
  assert.equal(controlled.pendingOperations, 0, 'No synthetic filesystem operation may remain pending')
  assert.deepEqual(controlled.snapshot().map(([path]) => path), [controlled.parentDirectory, root, sourceDirectory].sort())

  const beforeMap = controlled.snapshot()
  const beforeMapText = JSON.stringify(beforeMap)
  const beforeRestoreCalls = controlled.restoreCalls
  const beforeRemoveCalls = controlled.removeCalls
  const firstDispose = observe(fixture.dispose())
  await firstDispose.done
  const firstFacts = {
    status: firstDispose.status,
    error: firstDispose.value,
    setupStillPending: setup.status === 'pending',
    mapUnchanged: JSON.stringify(controlled.snapshot()) === beforeMapText,
    restoreCalls: controlled.restoreCalls - beforeRestoreCalls,
    removeCalls: controlled.removeCalls - beforeRemoveCalls,
  }

  const moduleLoadFailure = new Error('Controlled OriginalCatalog load rejection')
  rejectModuleGate(moduleLoadFailure)
  await setup.done
  assert.equal(setup.status, 'rejected', 'Setup must reject from the controlled module gate')
  assert.strictEqual(setup.value, moduleLoadFailure, 'Module gate error identity must pass through setup unchanged')

  const finalDispose = observe(fixture.dispose())
  await finalDispose.done
  assert.equal(finalDispose.status, 'fulfilled', 'Fake known fixture cleanup must succeed after setup settles')
  assert.deepEqual(finalDispose.value, { root, removed: true, bytes: 0 })
  assert.deepEqual(controlled.snapshot(), controlled.parentOnly, 'Final fake cleanup must leave only the owned synthetic parent')
  assert.equal(controlled.removeCalls, 1, 'The exact held fake receipt must be removed once')
  assert.equal(controlled.restoreCalls, 1, 'Fake witness hooks must be restored once after setup settles')
  assert.equal(controlled.pendingOperations, 0, 'Final fake cleanup must leave no pending operations')
  assert.equal(fixture.snapshot().witness.restored, true)
  assert.equal(fixture.snapshot().removed, true)

  assert.deepEqual({
    status: firstFacts.status,
    explicitError: firstFacts.status === 'rejected' && firstFacts.error instanceof Error,
    errorDistinctFromSetupFailure: firstFacts.status === 'rejected' && firstFacts.error !== moduleLoadFailure,
    setupStillPending: firstFacts.setupStillPending,
    restoreCalls: firstFacts.restoreCalls,
    removeCalls: firstFacts.removeCalls,
    mapUnchanged: firstFacts.mapUnchanged,
  }, {
    status: 'rejected', explicitError: true, errorDistinctFromSetupFailure: true,
    setupStillPending: true, restoreCalls: 0, removeCalls: 0, mapUnchanged: true,
  }, 'Active dispose must reject explicitly without changing fixture ownership')
})
