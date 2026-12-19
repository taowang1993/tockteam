// Run only in an owned temporary test folder with the three measured binaries.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, symlinkSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { test } from 'node:test'
import { canonicalSupportRoot } from '../../../src/user-raycast-owned-directory.ts'
import { createUserRaycastOwnedTemporary } from '../../../scripts/user-raycast-owned-temporary.mjs'

const variants = JSON.parse(process.env.BRIDGES)
assert.deepEqual(Object.keys(variants).sort(), ['current', 'four', 'relative'])
for (const [name, { path, hash }] of Object.entries(variants)) {
  assert.equal(createHash('sha256').update(readFileSync(path)).digest('hex'), hash)
  const { walkSavedMenuDirectory: walk } = createRequire(import.meta.url)(path)
  test(name + ' returns ordered identities from the root to the 64th folder and refuses a 65th', t => {
    const root = folder(t), depth = root.split('/').length - 1
    let deepest = join(root, 'Café 資料')
    for (let i = depth + 1; i < 64; ++i) deepest = join(deepest, 'd')
    mkdirSync(join(deepest, 'extra'), { recursive: true })
    for (const path of ['/', root, deepest]) assert.deepEqual(canonicalSupportRoot(path, walk), canonicalSupportRoot(path))
    assert.throws(() => walk(join(deepest, 'extra')), /Too many directory components/)
  })
  test(name + ' rejects a link, missing folder and plain file, then accepts a real directory', t => {
    const root = folder(t), child = join(root, 'child')
    mkdirSync(child)
    symlinkSync(root, join(root, 'alias'), 'dir')
    writeFileSync(join(root, 'file'), 'fixture')
    for (const leaf of ['alias', 'alias/child', 'absent', 'file']) assert.throws(() => walk(join(root, leaf)))
    assert.deepEqual(canonicalSupportRoot(child, walk), canonicalSupportRoot(child))
  })
  test(name + ' refuses a changed folder before the last open and reads its new identity on retry', t => {
    const root = folder(t), child = join(root, 'child')
    mkdirSync(child)
    const original = canonicalSupportRoot(child, walk)
    assert.throws(() => canonicalSupportRoot(child, path => {
      const result = walk(path)
      renameSync(child, join(root, 'old'))
      mkdirSync(child)
      return result
    }), /unchanged real directory/)
    assert.notDeepEqual(canonicalSupportRoot(child, walk).identity, original.identity)
    assert.deepEqual(canonicalSupportRoot(child, walk), canonicalSupportRoot(child))
  })
}

function folder(t) {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'menus-'))
  const owner = createUserRaycastOwnedTemporary(root)
  owner.pin()
  t.after(owner.remove)
  return root
}
