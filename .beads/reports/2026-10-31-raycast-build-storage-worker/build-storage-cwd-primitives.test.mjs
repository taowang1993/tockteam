import assert from 'node:assert/strict'
import { closeSync, constants, fstatSync, lstatSync, mkdirSync, mkdtempSync, openSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

const identity = stat => ['dev', 'ino', 'birthtimeNs', 'uid', 'mode'].map(key => String(stat[key]))
function fixture(t) {
  const originalCwd = process.cwd(), root = realpathSync(mkdtempSync(join(tmpdir(), 'tockteam-cwd-primitive-'))), fds = []
  const directory = name => { const path = join(root, name); mkdirSync(path, { mode: 0o700 }); return path }
  const open = path => { const fd = openSync(path, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW); fds.push(fd); return fd }
  const here = fd => {
    const current = lstatSync('.', { bigint: true }), opened = fstatSync(fd, { bigint: true })
    if (!current.isDirectory() || !opened.isDirectory() || JSON.stringify(identity(current)) !== JSON.stringify(identity(opened))) throw Error('Directory cursor changed')
  }
  t.after(() => { process.chdir(originalCwd); for (const fd of fds) closeSync(fd); rmSync(root, { recursive: true, force: true }) })
  return { root, directory, open, here }
}

test('relative reads remain on the opened directory after its original path becomes a symlink', { timeout: 2_000 }, t => {
  const f = fixture(t), owned = f.directory('owned'), outside = f.directory('outside')
  writeFileSync(join(owned, 'canary'), 'owned', { mode: 0o600 }); writeFileSync(join(outside, 'canary'), 'outside', { mode: 0o600 })
  const fd = f.open(owned)
  process.chdir(owned); f.here(fd)
  renameSync(owned, join(f.root, 'renamed-owned')); symlinkSync(outside, owned)
  f.here(fd)
  assert.equal(readFileSync('canary', 'utf8'), 'owned')
  assert.equal(readFileSync(join(outside, 'canary'), 'utf8'), 'outside')
})

test('a redirected child fails identity validation before any content traversal', { timeout: 2_000 }, t => {
  const f = fixture(t), parent = f.directory('parent'), outside = f.directory('outside')
  mkdirSync(join(parent, 'child'), { mode: 0o700 }); writeFileSync(join(outside, 'canary'), 'outside', { mode: 0o600 })
  process.chdir(parent)
  const child = f.open('child')
  renameSync('child', 'saved-child'); symlinkSync(outside, 'child')
  process.chdir('child')
  assert.throws(() => f.here(child), /Directory cursor changed/u)
  assert.equal(readFileSync(join(outside, 'canary'), 'utf8'), 'outside')
})

test('returning through a moved child fails the held parent identity check', { timeout: 2_000 }, t => {
  const f = fixture(t), parent = f.directory('parent'), outside = f.directory('outside')
  mkdirSync(join(parent, 'child'), { mode: 0o700 }); writeFileSync(join(outside, 'canary'), 'outside', { mode: 0o600 })
  process.chdir(parent)
  const parentFd = f.open('.'), childFd = f.open('child')
  process.chdir('child'); f.here(childFd)
  renameSync(join(parent, 'child'), join(outside, 'moved-child'))
  f.here(childFd)
  process.chdir('..')
  assert.throws(() => f.here(parentFd), /Directory cursor changed/u)
  assert.equal(readFileSync(join(outside, 'canary'), 'utf8'), 'outside')
})

test('opening an already-symlinked directory refuses its final component', { timeout: 2_000 }, t => {
  const f = fixture(t), parent = f.directory('parent'), outside = f.directory('outside')
  writeFileSync(join(outside, 'canary'), 'outside', { mode: 0o600 })
  symlinkSync(outside, join(parent, 'child'))
  process.chdir(parent)
  assert.throws(() => f.open('child'), error => ['ELOOP', 'ENOTDIR'].includes(error.code))
  assert.equal(readFileSync(join(outside, 'canary'), 'utf8'), 'outside')
})
