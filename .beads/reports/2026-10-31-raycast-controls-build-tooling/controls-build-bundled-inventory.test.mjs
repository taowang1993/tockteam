import assert from 'node:assert/strict'
import test from 'node:test'
import { lstatSync, mkdirSync, mkdtempSync, readlinkSync, readdirSync, rmdirSync, symlinkSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { inspectBundleDirectory, selectBundledInventory } from './controls-build-bundled-inventory.mjs'

const directory = 'dist/trusted-raycast'
const id = 'google-translate'
const fixture = () => ({ dist: [...['artifact.tar', 'build.json', 'child.mjs', 'resolution.mjs', `${id}.png`].map(name => ({ path: `${directory}/${name}`, bytes: 1, mode: 0o100644, sha256: 'a'.repeat(64) })), { path: directory, directory: true, mode: 0o40755 }] })
test('static admission selects exactly the five regular direct bundle files', () => {
  const inventory = fixture()
  inventory.dist.push({ path: 'dist/other', directory: true, mode: 0o40755 })
  assert.equal(selectBundledInventory(inventory, directory, id).length, 5)
  assert.equal(inventory.dist.length, 7)
})
for (const [name, entry] of [
  ['an extra directory', { path: `${directory}/nested`, directory: true, mode: 0o40755 }],
  ['an extra symbolic link', { path: `${directory}/foreign`, symlink: '/private/foreign', mode: 0o120777 }],
  ['an extra nested file', { path: `${directory}/nested/other`, bytes: 1, mode: 0o100644, sha256: 'b'.repeat(64) }],
  ['a traversal path', { path: `${directory}/../../private/foreign`, bytes: 1, mode: 0o100644, sha256: 'b'.repeat(64) }],
]) test(`static admission rejects ${name}`, () => {
  const inventory = fixture()
  inventory.dist.push(entry)
  assert.throws(() => selectBundledInventory(inventory, directory, id))
})

function directoryFixture(t) {
  const root = mkdtempSync('/Users/taowang/Documents/Codex/2026-10-31/read/work/controls-build-inventory-fixture.noindex-')
  const identity = path => {
    const stat = lstatSync(path)
    assert.equal(stat.uid, process.getuid())
    return { dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
  }
  const rootIdentity = identity(root)
  const created = new Map()
  t.after(() => {
    assert.deepEqual(identity(root), rootIdentity)
    const actual = []
    const visit = path => {
      for (const name of readdirSync(path)) {
        const child = join(path, name)
        actual.push(child)
        if (lstatSync(child).isDirectory()) visit(child)
      }
    }
    visit(root)
    assert.deepEqual(actual.sort(), [...created.keys()].sort(), 'Unknown fixture contents are preserved')
    for (const [path, owned] of created) assert.deepEqual(identity(path), owned.identity)
    for (const [path, owned] of [...created].reverse()) {
      if (owned.target !== undefined) {
        assert.equal(readlinkSync(path), owned.target)
        unlinkSync(path)
      } else rmdirSync(path)
    }
    assert.deepEqual(identity(root), rootIdentity)
    rmdirSync(root)
  })
  return {
    root,
    directory(name) {
      const path = join(root, name)
      mkdirSync(path, { mode: 0o700 })
      created.set(path, { identity: identity(path) })
      return path
    },
    link(name, target) {
      const path = join(root, name)
      symlinkSync(target, path, 'dir')
      created.set(path, { identity: identity(path), target })
      return path
    },
  }
}

test('live inspection returns the current owned canonical bundle directory identity', t => {
  const fixture = directoryFixture(t)
  fixture.directory('dist')
  const path = fixture.directory(directory)
  const mode = lstatSync(path).mode
  const snapshot = inspectBundleDirectory(fixture.root, directory, { mode })
  assert.equal(snapshot.path, path)
  assert.equal(snapshot.ino, lstatSync(path).ino)
  assert.equal(snapshot.uid, process.getuid())
})
test('live inspection rejects a symlink at the bundle root', t => {
  const fixture = directoryFixture(t)
  fixture.directory('dist')
  const target = fixture.directory('target')
  fixture.link(directory, target)
  assert.throws(() => inspectBundleDirectory(fixture.root, directory, { mode: lstatSync(target).mode }))
})
test('live inspection rejects a symlink in the bundle directory ancestry', t => {
  const fixture = directoryFixture(t)
  const actual = fixture.directory('actual')
  const target = fixture.directory('actual/trusted-raycast')
  fixture.link('dist', actual)
  assert.throws(() => inspectBundleDirectory(fixture.root, directory, { mode: lstatSync(target).mode }))
})
test('live inspection rejects a directory mode that differs from the pinned inventory', t => {
  const fixture = directoryFixture(t)
  fixture.directory('dist')
  const path = fixture.directory(directory)
  assert.throws(() => inspectBundleDirectory(fixture.root, directory, { mode: lstatSync(path).mode ^ 0o020 }))
})
for (const [name, mutate] of [
  ['a missing bundle directory', inventory => inventory.dist.pop()],
  ['a symbolic link at the bundle root', inventory => { inventory.dist[inventory.dist.length - 1] = { path: directory, symlink: '../foreign', mode: 0o120777 } }],
  ['a non-directory bundle root', inventory => { inventory.dist.at(-1).mode = 0o100644 }],
  ['a duplicate entry', inventory => inventory.dist.push({ ...inventory.dist[0] })],
  ['a missing digest', inventory => { delete inventory.dist[0].sha256 }],
  ['a malformed digest', inventory => { inventory.dist[0].sha256 = 'not-a-digest' }],
  ['an oversized file', inventory => { inventory.dist[0].bytes = 16 * 1024 * 1024 + 1 }],
  ['a fractional size', inventory => { inventory.dist[0].bytes = 0.5 }],
  ['a nonregular mode', inventory => { inventory.dist[0].mode = 0o120777 }],
  ['a false regular-file claim', inventory => { inventory.dist[0].symlink = '/private/foreign' }],
]) test(`static admission rejects ${name}`, () => {
  const inventory = fixture()
  mutate(inventory)
  assert.throws(() => selectBundledInventory(inventory, directory, id))
})
