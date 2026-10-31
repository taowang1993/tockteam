import assert from 'node:assert/strict'
import { lstatSync, realpathSync } from 'node:fs'
import { join } from 'node:path'

export function selectBundledInventory(inventory, directory, id) {
  const roots = inventory.dist.filter(entry => entry.path === directory)
  assert.equal(roots.length, 1)
  const root = roots[0]
  assert.ok(root.directory === true && !Object.hasOwn(root, 'symlink') && !Object.hasOwn(root, 'sha256'))
  assert.ok(Number.isInteger(root.mode) && (root.mode & 0o170000) === 0o40000)
  const files = inventory.dist.filter(entry => entry.path.startsWith(directory + '/'))
  assert.deepEqual(files.map(entry => entry.path).sort(), ['artifact.tar', 'build.json', 'child.mjs', 'resolution.mjs', `${id}.png`].map(name => `${directory}/${name}`).sort())
  for (const entry of files) {
    assert.ok(!Object.hasOwn(entry, 'directory') && !Object.hasOwn(entry, 'symlink'))
    assert.ok(Number.isInteger(entry.mode) && (entry.mode & 0o170000) === 0o100000)
    assert.ok(Number.isSafeInteger(entry.bytes) && entry.bytes >= 0 && entry.bytes <= 16 * 1024 * 1024)
    assert.match(entry.sha256, /^[a-f0-9]{64}$/u)
  }
  return files
}

export function inspectBundleDirectory(repository, directory, expected) {
  const path = join(repository, directory)
  const stat = lstatSync(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid())
  assert.equal(stat.mode, expected.mode)
  assert.equal(realpathSync(path), path)
  return { path, dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode }
}
