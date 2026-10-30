import assert from 'node:assert/strict'
import { existsSync, linkSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, symlinkSync, writeFileSync, chmodSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { basename, join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

const source = { digest: 'a'.repeat(64), command: 'build', title: 'Private Build Fixture' }
let sequence = 0
function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-workspace-boundary-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const temporaryRoot = join(root, 'temporary'), registryRoot = join(root, 'registry')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const options = { registryRoot, temporaryRoot, ownerPid: process.pid, now: () => 1_234, randomId: () => (++sequence).toString(16).padStart(32, '0') }
  return { root, temporaryRoot, registryRoot, options, store: createUserRaycastBuildWorkspaceStore(options) }
}
function reject(action: () => unknown) { assert.throws(action, /Build workspace ownership changed or is unavailable/u) }

test('unknown existing registry files and registry symlinks are preserved and refused', t => {
  const f = fixture(t)
  mkdirSync(f.registryRoot, { mode: 0o700 })
  const canary = Buffer.from('unowned registry data')
  writeFileSync(join(f.registryRoot, 'identity.json'), canary, { mode: 0o600 })
  reject(() => f.store.read('a'.repeat(32)))
  reject(() => f.store.create(source))
  assert.deepEqual(readFileSync(join(f.registryRoot, 'identity.json')), canary)

  const g = fixture(t), outside = join(g.root, 'outside-registry')
  mkdirSync(outside, { mode: 0o700 }); writeFileSync(join(outside, 'canary'), 'keep')
  symlinkSync(outside, g.registryRoot)
  reject(() => g.store.read('b'.repeat(32)))
  reject(() => g.store.create(source))
  assert.equal(readFileSync(join(outside, 'canary'), 'utf8'), 'keep')
  assert.equal(lstatSync(g.registryRoot).isSymbolicLink(), true)
})

test('a removed or replaced cached registry is never recreated or adopted', t => {
  const f = fixture(t), lease = f.store.create(source), moved = join(f.root, 'old-registry')
  renameSync(f.registryRoot, moved)
  reject(() => f.store.read(lease.id))
  reject(() => f.store.create(source))
  assert.equal(existsSync(f.registryRoot), false)
  assert.equal(existsSync(join(moved, 'identity.json')), true)

  const g = fixture(t), other = g.store.create(source), replaced = join(g.root, 'replaced-registry')
  renameSync(g.registryRoot, replaced)
  mkdirSync(g.registryRoot, { mode: 0o700 })
  reject(() => g.store.read(other.id))
  reject(() => g.store.create(source))
  assert.equal(existsSync(join(g.registryRoot, 'identity.json')), false)
  assert.equal(existsSync(join(replaced, 'identity.json')), true)
})

test('entries and individual entry directories are identity-bound', t => {
  const f = fixture(t), lease = f.store.create(source), entries = join(f.registryRoot, 'entries')
  renameSync(entries, join(f.root, 'old-entries')); mkdirSync(entries, { mode: 0o700 })
  reject(() => f.store.read(lease.id))
  assert.equal(existsSync(join(f.registryRoot, 'entries', lease.id)), false)

  const g = fixture(t), second = g.store.create(source), entry = join(g.registryRoot, 'entries', second.id)
  renameSync(entry, join(g.root, 'old-entry')); mkdirSync(entry, { mode: 0o700 })
  reject(() => g.store.read(second.id))
  assert.equal(existsSync(join(g.root, 'old-entry', 'identity.json')), true)
})

test('workspace replacement and symlink redirection cannot adopt another target', t => {
  const f = fixture(t), lease = f.store.create(source), moved = join(f.root, 'owned-workspace')
  renameSync(lease.workspace, moved)
  const outside = join(f.root, 'outside-workspace'); mkdirSync(outside, { mode: 0o700 }); writeFileSync(join(outside, 'canary'), 'keep')
  symlinkSync(outside, lease.workspace)
  reject(() => f.store.read(lease.id))
  assert.equal(readFileSync(join(outside, 'canary'), 'utf8'), 'keep')
  assert.equal(lstatSync(lease.workspace).isSymbolicLink(), true)
  assert.equal(existsSync(join(moved, '.tockteam-build-workspace.json')), true)
})

test('marker and entry identity tampering or absence refuse ownership without touching canaries', t => {
  for (const field of ['marker', 'entry', 'missing-marker', 'missing-entry'] as const) {
    const f = fixture(t), lease = f.store.create(source)
    const marker = join(lease.workspace, '.tockteam-build-workspace.json'), identity = join(f.registryRoot, 'entries', lease.id, 'identity.json')
    const canary = join(f.root, 'outside-canary'); writeFileSync(canary, 'untouched')
    if (field === 'marker') writeFileSync(marker, '{"tampered":true}\n')
    if (field === 'entry') writeFileSync(identity, '{"tampered":true}\n')
    if (field === 'missing-marker') rmSync(marker)
    if (field === 'missing-entry') rmSync(identity)
    reject(() => f.store.read(lease.id))
    reject(() => lease.assertCurrent())
    assert.equal(readFileSync(canary, 'utf8'), 'untouched')
  }
})

test('ownership records reject links, oversized files and non-private modes', t => {
  for (const record of ['entry', 'marker'] as const) for (const corruption of ['symlink', 'hardlink', 'oversized', 'mode'] as const) {
    const f = fixture(t), lease = f.store.create(source)
    const path = record === 'entry' ? join(f.registryRoot, 'entries', lease.id, 'identity.json') : join(lease.workspace, '.tockteam-build-workspace.json')
    const saved = join(f.root, `saved-${record}`)
    if (corruption === 'symlink') { renameSync(path, saved); symlinkSync(saved, path) }
    if (corruption === 'hardlink') linkSync(path, join(f.root, `${record}-link`))
    if (corruption === 'oversized') writeFileSync(path, Buffer.alloc(16_385, 0x20))
    if (corruption === 'mode') chmodSync(path, 0o644)
    reject(() => f.store.read(lease.id))
    if (corruption === 'hardlink') assert.equal(existsSync(join(f.root, `${record}-link`)), true)
    if (corruption === 'symlink') assert.equal(lstatSync(path).isSymbolicLink(), true)
  }
})

test('malformed IDs, source records and identity factories fail before creating registry state', t => {
  const f = fixture(t)
  for (const id of ['', 'A'.repeat(32), 'g'.repeat(32), 'a'.repeat(31), 'a'.repeat(33), '../' + 'a'.repeat(29)]) reject(() => f.store.read(id))
  for (const value of [
    { ...source, digest: 'A'.repeat(64) }, { ...source, command: '../build' }, { ...source, title: ' '.repeat(3) },
    { ...source, extra: true },
  ]) reject(() => f.store.create(value))
  let getterCalls = 0
  const accessor = { digest: 'a'.repeat(64), command: 'build', get title() { getterCalls++; return 'Unsafe' } }
  reject(() => f.store.create(accessor))
  assert.equal(getterCalls, 0)
  assert.equal(existsSync(f.registryRoot), false)

  const badClock = createUserRaycastBuildWorkspaceStore({ ...f.options, now: () => Number.NaN })
  reject(() => badClock.create(source)); assert.equal(existsSync(f.registryRoot), false)
  const badRandom = createUserRaycastBuildWorkspaceStore({ ...f.options, randomId: () => '../outside' })
  reject(() => badRandom.create(source)); assert.equal(existsSync(f.registryRoot), false)
})

test('a retained lease rejects a consistently rewritten pair instead of accepting new metadata', t => {
  const f = fixture(t), lease = f.store.create(source)
  const identity = join(f.registryRoot, 'entries', lease.id, 'identity.json'), marker = join(lease.workspace, '.tockteam-build-workspace.json')
  const original = readFileSync(identity), changed = JSON.parse(original.toString('utf8'))
  changed.title = 'Changed by Another Owner'
  const bytes = Buffer.from(`${JSON.stringify(changed)}\n`)
  writeFileSync(identity, bytes); writeFileSync(marker, bytes)
  // A fresh consistency read can inspect the pair; an existing capability cannot silently change.
  assert.equal(createUserRaycastBuildWorkspaceStore(f.options).read(lease.id).title, changed.title)
  reject(() => lease.assertCurrent())
  assert.deepEqual(readFileSync(identity), bytes)
  assert.deepEqual(readFileSync(marker), bytes)
})

test('a valid relocated pair cannot bless the original lease path after it becomes a symlink', t => {
  const f = fixture(t), lease = f.store.create(source), identity = join(f.registryRoot, 'entries', lease.id, 'identity.json')
  const parent = join(f.root, 'moved-parent'), outside = join(f.root, 'outside')
  mkdirSync(parent, { mode: 0o700 }); mkdirSync(outside, { mode: 0o700 }); writeFileSync(join(outside, 'canary'), 'keep')
  const moved = join(parent, basename(lease.workspace))
  renameSync(lease.workspace, moved); symlinkSync(outside, lease.workspace)
  const metadata = JSON.parse(readFileSync(identity, 'utf8')), stat = lstatSync(parent, { bigint: true })
  metadata.temporaryRoot = realpathSync(parent)
  metadata.parent = { dev: String(stat.dev), ino: String(stat.ino), birth: String(stat.birthtimeNs), uid: String(stat.uid), mode: String(stat.mode) }
  const bytes = Buffer.from(`${JSON.stringify(metadata)}\n`)
  writeFileSync(identity, bytes); writeFileSync(join(moved, '.tockteam-build-workspace.json'), bytes)
  assert.equal(createUserRaycastBuildWorkspaceStore(f.options).read(lease.id).workspace, realpathSync(moved))
  reject(() => lease.assertCurrent())
  assert.equal(readFileSync(join(outside, 'canary'), 'utf8'), 'keep')
  assert.equal(lstatSync(lease.workspace).isSymbolicLink(), true)
})
