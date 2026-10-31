import assert from 'node:assert/strict'

export function selectBundledInventory(inventory, directory, id) {
  const files = inventory.dist.filter(entry => entry.path.startsWith(directory + '/') && entry.sha256)
  assert.deepEqual(files.map(entry => entry.path).sort(), ['artifact.tar', 'build.json', 'child.mjs', 'resolution.mjs', `${id}.png`].map(name => `${directory}/${name}`).sort())
  for (const entry of files) {
    assert.ok(!Object.hasOwn(entry, 'directory') && !Object.hasOwn(entry, 'symlink'))
    assert.ok(Number.isInteger(entry.mode) && (entry.mode & 0o170000) === 0o100000)
    assert.ok(Number.isSafeInteger(entry.bytes) && entry.bytes >= 0 && entry.bytes <= 16 * 1024 * 1024)
    assert.match(entry.sha256, /^[a-f0-9]{64}$/u)
  }
  return files
}
