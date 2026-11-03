import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { test } from 'node:test'
import { lstatSync, mkdirSync, mkdtempSync, readlinkSync, readdirSync, realpathSync, rmdirSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { collectDeclaredSiblingGraph } from './launcher-package-declared-graph-01.mjs'
import { createDeclaredSiblingNodePorts } from './launcher-package-declared-graph-node-ports-01.mjs'

const full = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const hash = bytes => createHash('sha256').update(bytes).digest('hex')

test('reads one declared dependency from a private sibling-package fixture', () => {
  let fixtureRoot
  const created = [], directories = [], leaves = [], expectedChildren = new Map(), pins = new Map(), linkTargets = new Map()
  function refreshPins() {
    for (const entry of created) {
      const identity = full(lstatSync(entry.path, { bigint: true }))
      const old = pins.get(entry.path)
      if (old && entry.kind !== 'directory') assert.deepEqual(identity, old)
      if (old && entry.kind === 'directory') for (const key of ['dev', 'ino', 'uid', 'mode']) assert.equal(identity[key], old[key])
      pins.set(entry.path, identity)
    }
  }
  function addChild(parent, child) { expectedChildren.get(parent).add(basename(child)) }
  function trackDirectory(path, alreadyCreated = false) {
    if (!alreadyCreated) mkdirSync(path, { mode: 0o700 })
    const entry = { path, kind: 'directory' }
    created.push(entry); directories.push(entry); expectedChildren.set(path, new Set())
    if (!alreadyCreated) addChild(dirname(path), path)
    refreshPins()
    return path
  }
  function trackFile(path, bytes) {
    writeFileSync(path, bytes, { flag: 'wx', mode: 0o600 })
    const entry = { path, kind: 'file' }
    created.push(entry); leaves.push(entry); addChild(dirname(path), path); refreshPins()
  }
  function trackLink(path, target) {
    symlinkSync(target, path)
    const entry = { path, kind: 'symlink' }
    created.push(entry); leaves.push(entry); linkTargets.set(path, target); addChild(dirname(path), path); refreshPins()
  }
  function verifyAllCreated() {
    for (const entry of created) {
      const stat = lstatSync(entry.path, { bigint: true })
      assert.deepEqual(full(stat), pins.get(entry.path))
      if (entry.kind === 'directory') {
        assert.ok(stat.isDirectory() && !stat.isSymbolicLink())
        assert.equal(realpathSync(entry.path), entry.path)
        assert.deepEqual(readdirSync(entry.path).sort(), [...expectedChildren.get(entry.path)].sort())
      } else if (entry.kind === 'file') assert.ok(stat.isFile() && !stat.isSymbolicLink())
      else {
        assert.ok(stat.isSymbolicLink())
        assert.equal(readlinkSync(entry.path), linkTargets.get(entry.path))
      }
    }
  }
  function cleanupKnownFixture() {
    if (!created.length) return
    verifyAllCreated()
    for (const entry of leaves) {
      const parent = dirname(entry.path)
      assert.deepEqual(full(lstatSync(parent, { bigint: true })), pins.get(parent))
      assert.deepEqual(readdirSync(parent).sort(), [...expectedChildren.get(parent)].sort())
      assert.deepEqual(full(lstatSync(entry.path, { bigint: true })), pins.get(entry.path))
      if (entry.kind === 'symlink') assert.equal(readlinkSync(entry.path), linkTargets.get(entry.path))
      unlinkSync(entry.path)
      expectedChildren.get(parent).delete(basename(entry.path))
      assert.deepEqual(readdirSync(parent).sort(), [...expectedChildren.get(parent)].sort())
      pins.set(parent, full(lstatSync(parent, { bigint: true })))
    }
    for (const entry of [...directories].reverse()) {
      assert.deepEqual(full(lstatSync(entry.path, { bigint: true })), pins.get(entry.path))
      assert.deepEqual(readdirSync(entry.path).sort(), [...expectedChildren.get(entry.path)].sort())
      assert.equal(expectedChildren.get(entry.path).size, 0)
      rmdirSync(entry.path)
      const parent = dirname(entry.path)
      if (expectedChildren.has(parent)) {
        expectedChildren.get(parent).delete(basename(entry.path))
        assert.deepEqual(readdirSync(parent).sort(), [...expectedChildren.get(parent)].sort())
        pins.set(parent, full(lstatSync(parent, { bigint: true })))
      }
    }
    assert.throws(() => lstatSync(fixtureRoot), { code: 'ENOENT' })
  }

  try {
    fixtureRoot = mkdtempSync(join(realpathSync(tmpdir()), 'launcher-declared-node-ports-'))
    trackDirectory(fixtureRoot, true)
    assert.equal(realpathSync(fixtureRoot), fixtureRoot)
    const nodeModules = trackDirectory(join(fixtureRoot, 'node_modules'))
    const rootPrefix = trackDirectory(join(nodeModules, '.pnpm'))
    const parentPackage = trackDirectory(join(rootPrefix, 'parent@1.0.0'))
    const parentModules = trackDirectory(join(parentPackage, 'node_modules'))
    const parentRoot = trackDirectory(join(parentModules, 'parent'))
    const leafPackage = trackDirectory(join(rootPrefix, 'leaf@1.0.0'))
    const leafModules = trackDirectory(join(leafPackage, 'node_modules'))
    const leafRoot = trackDirectory(join(leafModules, 'leaf'))
    const parentBytes = Buffer.from(JSON.stringify({ name: 'parent', version: '1.0.0', dependencies: { leaf: '1.0.0' } }))
    const leafBytes = Buffer.from(JSON.stringify({ name: 'leaf', version: '1.0.0' }))
    const parentManifest = join(parentRoot, 'package.json'), leafManifest = join(leafRoot, 'package.json')
    trackFile(parentManifest, parentBytes); trackFile(leafManifest, leafBytes)
    const literalTarget = '../../leaf@1.0.0/node_modules/leaf', aliasPath = join(parentModules, 'leaf')
    trackLink(aliasPath, literalTarget)

    const parentRootIdentity = full(lstatSync(parentRoot, { bigint: true }))
    const leafRootIdentity = full(lstatSync(leafRoot, { bigint: true }))
    const parentManifestIdentity = full(lstatSync(parentManifest, { bigint: true }))
    const leafManifestIdentity = full(lstatSync(leafManifest, { bigint: true }))
    const aliasIdentity = full(lstatSync(aliasPath, { bigint: true }))
    const ports = createDeclaredSiblingNodePorts({ rootPrefix })
    const result = collectDeclaredSiblingGraph(ports, { rootPrefix, roots: [parentRoot] })

    assert.equal(result.nodes.length, 2)
    assert.deepEqual(result.nodes.map(node => node.path), [parentRoot, leafRoot])
    assert.deepEqual(result.nodes.map(node => node.rootIdentity), [parentRootIdentity, leafRootIdentity])
    assert.deepEqual(result.nodes.map(node => node.manifest.path), [parentManifest, leafManifest])
    assert.deepEqual(result.nodes.map(node => node.manifest.bytes), [parentBytes.length, leafBytes.length])
    assert.deepEqual(result.nodes.map(node => node.manifest.sha256), [hash(parentBytes), hash(leafBytes)])
    assert.deepEqual(result.nodes.map(node => node.manifest.identity), [parentManifestIdentity, leafManifestIdentity])
    assert.deepEqual(result.nodes[0].declarations, { name: 'parent', version: '1.0.0', dependencies: { leaf: '1.0.0' } })
    assert.deepEqual(result.nodes[1].declarations, { name: 'leaf', version: '1.0.0' })
    assert.equal(result.edges.length, 1)
    assert.equal(result.edges[0].parent, parentRoot)
    assert.equal(result.edges[0].dependency, 'leaf')
    assert.deepEqual(result.edges[0].declarations, [{ kind: 'dependencies', specifier: '1.0.0' }])
    assert.equal(result.edges[0].status, 'present')
    assert.equal(result.edges[0].alias.path, aliasPath)
    assert.deepEqual(result.edges[0].alias.identity, aliasIdentity)
    assert.equal(result.edges[0].alias.literalTarget, literalTarget)
    assert.deepEqual(result.edges[0].target, { path: leafRoot, identity: leafRootIdentity })
    assert.equal(result.sourceSeal.complete, true)
    assert.equal(result.traversalComplete, true)
    assert.equal(result.actualDependencyResolution, false)
    assert.equal(result.dependencyGraphAdmitted, false)
    assert.equal(result.toolExecutionAdmitted, false)
  } finally {
    cleanupKnownFixture()
  }
})
