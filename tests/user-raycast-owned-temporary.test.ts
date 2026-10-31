import assert from 'node:assert/strict'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
// @ts-expect-error First-party directory custody is shared with JavaScript compiler scripts.
import { createUserRaycastOwnedTemporary } from '../scripts/user-raycast-owned-temporary.mjs'

function fixture(t: TestContext) {
  const parent = mkdtempSync(join(tmpdir(), 'tockteam-owned-temporary-')), root = join(parent, 'root')
  mkdirSync(root, { mode: 0o700 }); writeFileSync(join(root, 'owned.txt'), 'Private fixture bytes')
  t.after(() => rmSync(parent, { recursive: true, force: true }))
  return { parent, root }
}

test('a pinned private temporary root can be removed once and later absence is harmless', t => {
  const f = fixture(t), owned = createUserRaycastOwnedTemporary(f.root)
  owned.pin()
  assert.throws(() => owned.pin(), /already checked/u)
  owned.remove()
  assert.equal(existsSync(f.root), false)
  owned.remove()
})

test('a missing pinned root keeps its moved original preserved and cleanup fenced', t => {
  const f = fixture(t), owned = createUserRaycastOwnedTemporary(f.root), moved = join(f.parent, 'moved')
  owned.pin(); renameSync(f.root, moved)
  assert.throws(() => owned.remove(), /ownership changed/u)
  assert.equal(readFileSync(join(moved, 'owned.txt'), 'utf8'), 'Private fixture bytes')
})

test('successful removal never adopts a later occupant at the retired path', t => {
  const f = fixture(t), owned = createUserRaycastOwnedTemporary(f.root)
  owned.pin(); owned.remove()
  mkdirSync(f.root, { mode: 0o700 }); writeFileSync(join(f.root, 'foreign.txt'), 'Later fixture bytes')
  owned.remove()
  assert.equal(readFileSync(join(f.root, 'foreign.txt'), 'utf8'), 'Later fixture bytes')
})

test('a replacement root preserves both the original tree and the new occupants', t => {
  const f = fixture(t), owned = createUserRaycastOwnedTemporary(f.root), moved = join(f.parent, 'moved')
  owned.pin(); renameSync(f.root, moved)
  mkdirSync(f.root, { mode: 0o700 }); writeFileSync(join(f.root, 'foreign.txt'), 'Replacement fixture bytes')
  assert.throws(() => owned.remove(), /ownership changed/u)
  assert.equal(readFileSync(join(moved, 'owned.txt'), 'utf8'), 'Private fixture bytes')
  assert.equal(readFileSync(join(f.root, 'foreign.txt'), 'utf8'), 'Replacement fixture bytes')
})

test('a canonical path change preserves the same inode reached through a retargeted parent alias', t => {
  const f = fixture(t), originalParent = join(f.parent, 'original'), movedParent = join(f.parent, 'moved'), alias = join(f.parent, 'alias')
  mkdirSync(originalParent); const root = join(originalParent, 'root'); mkdirSync(root, { mode: 0o700 })
  writeFileSync(join(root, 'owned.txt'), 'Canonical fixture bytes')
  symlinkSync(originalParent, alias)
  const owned = createUserRaycastOwnedTemporary(join(alias, 'root'))
  owned.pin(); renameSync(originalParent, movedParent); unlinkSync(alias); symlinkSync(movedParent, alias)
  assert.throws(() => owned.remove(), /ownership changed/u)
  assert.equal(readFileSync(join(movedParent, 'root', 'owned.txt'), 'utf8'), 'Canonical fixture bytes')
})

test('changed permissions and a symlink root cannot become removal authority', t => {
  const f = fixture(t), owned = createUserRaycastOwnedTemporary(f.root)
  owned.pin(); chmodSync(f.root, 0o755)
  assert.throws(() => owned.remove(), /ownership changed/u)
  assert.equal(readFileSync(join(f.root, 'owned.txt'), 'utf8'), 'Private fixture bytes')
  const alias = join(f.parent, 'alias'); symlinkSync(f.root, alias)
  const linked = createUserRaycastOwnedTemporary(alias)
  assert.throws(() => linked.pin(), /ownership changed/u)
  assert.throws(() => linked.remove(), /not confirmed/u)
  assert.equal(readFileSync(join(f.root, 'owned.txt'), 'utf8'), 'Private fixture bytes')
})

test('a failed ownership capture cannot later adopt a newly appearing directory', t => {
  const f = fixture(t), absent = join(f.parent, 'absent'), owned = createUserRaycastOwnedTemporary(absent)
  assert.throws(() => owned.pin(), { code: 'ENOENT' })
  mkdirSync(absent, { mode: 0o700 }); writeFileSync(join(absent, 'foreign.txt'), 'Later fixture bytes')
  assert.throws(() => owned.pin(), /already checked/u)
  assert.throws(() => owned.remove(), /not confirmed/u)
  assert.equal(readFileSync(join(absent, 'foreign.txt'), 'utf8'), 'Later fixture bytes')
})
