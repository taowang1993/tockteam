import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs'
import { join } from 'node:path'

export const repo = '/Users/taowang/projects/tockteam'
export const workBase = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
export const node = join(repo, '.stage/node-runtime/bin/node')
export const compiler = '/Library/Developer/CommandLineTools/usr/bin/clang++'
export const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
export function record(path) {
  const stat = lstatSync(path)
  assert.ok(!stat.isSymbolicLink() && (stat.isFile() || stat.isDirectory()), 'Only ordinary pinned files and directories are accepted')
  assert.equal(realpathSync(path), path)
  const common = { path, mode: stat.mode, dev: stat.dev, ino: stat.ino, uid: stat.uid, mtimeMs: stat.mtimeMs, ctimeMs: stat.ctimeMs }
  return stat.isDirectory() ? { ...common, directory: true } : { ...common, bytes: stat.size, sha256: sha256(readFileSync(path)) }
}
export function inventory(root) {
  const rows = []
  function visit(path) {
    const row = record(path)
    rows.push(row)
    if (row.directory) for (const name of readdirSync(path).sort()) visit(join(path, name))
  }
  visit(root)
  return rows
}
export function verifyPins(rows) { for (const row of rows) assert.deepEqual(record(row.path), row, `Pinned input changed: ${row.path}`) }
export function verifyTree(root, expected) { assert.deepEqual(inventory(root), expected, `Pinned tree changed: ${root}`) }
export function compareHistorical(actual, historical) {
  const expected = new Map(historical.map(row => [join(repo, row.path), row]))
  assert.equal(actual.length, expected.size)
  for (const row of actual) {
    const before = expected.get(row.path)
    assert.ok(before, `Unexpected input: ${row.path}`)
    assert.equal(row.mode, before.mode)
    assert.equal(!!row.directory, !!before.directory)
    if (!row.directory) { assert.equal(row.bytes, before.bytes); assert.equal(row.sha256, before.sha256) }
  }
}
