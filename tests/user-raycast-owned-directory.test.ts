import assert from 'node:assert/strict'
import fs, { mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { canonicalSupportRoot } from '../src/user-raycast-owned-directory.ts'

function fixture(t: TestContext) {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'tockteam-owned-directory-'))
  const parent = join(root, 'parent'), child = join(parent, 'child')
  mkdirSync(child, { recursive: true })
  t.after(() => rmSync(root, { recursive: true }))
  return { root, parent, child }
}

test('a canonical support walk observes each ordinary ancestor before and after opening it', t => {
  const { parent, child } = fixture(t)
  const original = fs.lstatSync
  let ancestorReads = 0
  const lstat = t.mock.method(fs, 'lstatSync', ((path: fs.PathLike, ...args: unknown[]) => {
    if (path === parent) ancestorReads++
    return Reflect.apply(original, fs, [path, ...args])
  }) as typeof fs.lstatSync)
  syncBuiltinESMExports()
  try {
    const support = canonicalSupportRoot(child)
    assert.equal(support.path, child)
    const { dev, ino } = original(parent)
    assert.deepEqual(support.ancestors.find(entry => entry.path === parent), { path: parent, dev, ino })
    assert.equal(ancestorReads, 2)
  } finally {
    lstat.mock.restore()
    syncBuiltinESMExports()
  }
})

test('a canonical support walk refuses an ancestor replaced after the first directory observation', t => {
  const { root, parent, child } = fixture(t)
  const original = fs.lstatSync
  let replaced = false
  const lstat = t.mock.method(fs, 'lstatSync', ((path: fs.PathLike, ...args: unknown[]) => {
    const observed = Reflect.apply(original, fs, [path, ...args])
    if (path === parent && !replaced) {
      replaced = true
      renameSync(parent, join(root, 'retired-parent'))
      mkdirSync(child, { recursive: true })
    }
    return observed
  }) as typeof fs.lstatSync)
  syncBuiltinESMExports()
  try {
    assert.throws(() => canonicalSupportRoot(child), /changed during admission/u)
    assert.equal(replaced, true)
  } finally {
    lstat.mock.restore()
    syncBuiltinESMExports()
  }
})
