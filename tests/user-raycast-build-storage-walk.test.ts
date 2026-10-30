import assert from 'node:assert/strict'
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { measureUserRaycastBuildStorage } from '../src/user-raycast-build-storage-walk.ts'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-storage-walk-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const temporaryRoot = join(root, 'temporary'), registryRoot = join(root, 'registry')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  let id = 0
  const options = { registryRoot, temporaryRoot, ownerPid: process.pid, randomId: () => (++id).toString(16).padStart(32, '0') }
  const store = createUserRaycastBuildWorkspaceStore(options)
  const create = () => store.create({ digest: 'f'.repeat(64), command: 'build', title: 'Storage Walk Fixture' })
  const request = (lease: ReturnType<typeof create>, limits = { depth: 64, entries: 100_000, bytes: 1_099_511_627_776, milliseconds: 15_000 }) => ({
    version: 1 as const, nonce: 'b'.repeat(32), registryRoot, temporaryRoot, targets: [store.inspect(lease.id).pin], limits,
  })
  return { root, registryRoot, temporaryRoot, store, create, request }
}
const tick = () => new Promise<void>(resolve => setImmediate(resolve))

test('walk measures lstat metadata sizes only and never follows a directory symlink', { timeout: 5_000 }, async t => {
  const f = fixture(t), lease = f.create(), outside = join(f.root, 'outside'), file = join(lease.workspace, 'small.txt'), link = join(lease.workspace, 'outside-link')
  mkdirSync(outside, { mode: 0o700 }); writeFileSync(join(outside, 'secret.bin'), Buffer.alloc(128, 0x61))
  writeFileSync(file, 'sample'); symlinkSync(outside, link)
  const marker = join(lease.workspace, '.tockteam-build-workspace.json')
  const expectedBytes = lstatSync(marker, { bigint: true }).size + lstatSync(file, { bigint: true }).size + lstatSync(link, { bigint: true }).size
  const originalCwd = process.cwd()
  try {
    const measured = await measureUserRaycastBuildStorage(f.request(lease), { signal: new AbortController().signal })
    assert.deepEqual(measured.results, [{ id: lease.id, state: 'measured', bytes: Number(expectedBytes), files: 3, directories: 1 }])
    assert.equal(measured.nonce, 'b'.repeat(32))
    assert.deepEqual(readFileSync(join(outside, 'secret.bin')), Buffer.alloc(128, 0x61))
  } finally { assert.equal(process.cwd(), originalCwd) }
})

test('root replacement after opening returns unavailable without following the replacement', { timeout: 5_000 }, async t => {
  const f = fixture(t), lease = f.create(), outside = join(f.root, 'outside'), saved = join(f.root, 'saved-workspace')
  mkdirSync(outside, { mode: 0o700 }); writeFileSync(join(outside, 'canary'), 'preserve')
  const originalCwd = process.cwd(), result = await measureUserRaycastBuildStorage(f.request(lease), {
    signal: new AbortController().signal,
    checkpoint: event => { if (event.phase === 'root-opened') { renameSync(lease.workspace, saved); symlinkSync(outside, lease.workspace) } },
  })
  assert.deepEqual(result.results, [{ id: lease.id, state: 'unavailable' }])
  assert.equal(process.cwd(), originalCwd)
  assert.equal(readFileSync(join(outside, 'canary'), 'utf8'), 'preserve')
})

test('child replacement immediately after open returns unavailable and leaves the outside target untouched', { timeout: 5_000 }, async t => {
  const f = fixture(t), lease = f.create(), child = join(lease.workspace, 'nested'), outside = join(f.root, 'outside'), moved = join(f.root, 'saved-child')
  mkdirSync(child, { mode: 0o700 }); writeFileSync(join(child, 'inside'), 'safe')
  mkdirSync(outside, { mode: 0o700 }); writeFileSync(join(outside, 'canary'), 'not traversed')
  const originalCwd = process.cwd(), result = await measureUserRaycastBuildStorage(f.request(lease), {
    signal: new AbortController().signal,
    checkpoint: event => { if (event.phase === 'child-opened' && event.name === 'nested') { renameSync(child, moved); symlinkSync(outside, child) } },
  })
  assert.deepEqual(result.results, [{ id: lease.id, state: 'unavailable' }])
  assert.equal(process.cwd(), originalCwd)
  assert.equal(readFileSync(join(outside, 'canary'), 'utf8'), 'not traversed')
  assert.equal(readFileSync(join(moved, 'inside'), 'utf8'), 'safe')
})

test('moving a child after traversal but before returning is detected as unavailable', { timeout: 5_000 }, async t => {
  const f = fixture(t), lease = f.create(), child = join(lease.workspace, 'nested'), moved = join(f.root, 'moved-child')
  mkdirSync(child, { mode: 0o700 }); writeFileSync(join(child, 'entry'), 'private')
  const originalCwd = process.cwd(), result = await measureUserRaycastBuildStorage(f.request(lease), {
    signal: new AbortController().signal,
    checkpoint: event => { if (event.phase === 'returning' && event.name === 'nested') { renameSync(child, moved); mkdirSync(child, { mode: 0o700 }) } },
  })
  assert.deepEqual(result.results, [{ id: lease.id, state: 'unavailable' }])
  assert.equal(process.cwd(), originalCwd)
  assert.equal(readFileSync(join(moved, 'entry'), 'utf8'), 'private')
})

test('a paired base-record edit at a yield invalidates the walk and preserves the changed pair', { timeout: 5_000 }, async t => {
  const f = fixture(t), lease = f.create(), info = join(f.registryRoot, 'entries', lease.id, 'identity.json'), marker = join(lease.workspace, '.tockteam-build-workspace.json')
  for (let index = 0; index < 31; index++) writeFileSync(join(lease.workspace, `file-${index.toString().padStart(2, '0')}`), 'x')
  const originalCwd = process.cwd(), result = await measureUserRaycastBuildStorage(f.request(lease), {
    signal: new AbortController().signal,
    checkpoint: event => {
      if (event.phase !== 'yield') return
      const metadata = JSON.parse(readFileSync(info, 'utf8')) as Record<string, unknown>
      metadata.title = 'Storage Walk Ficture' // Same-length edit makes the paired record differ at the yield.
      const changed = `${JSON.stringify(metadata)}\n`
      writeFileSync(info, changed); writeFileSync(marker, changed)
    },
  })
  assert.deepEqual(result.results, [{ id: lease.id, state: 'unavailable' }])
  assert.equal(process.cwd(), originalCwd)
  assert.deepEqual(readFileSync(info), readFileSync(marker))
})

test('depth, entry and aggregate-byte budgets return limited', { timeout: 5_000 }, async t => {
  const f = fixture(t), lease = f.create(), nested = join(lease.workspace, 'nested')
  mkdirSync(nested, { mode: 0o700 }); writeFileSync(join(nested, 'leaf'), 'data')
  const base = { depth: 64, entries: 100_000, bytes: 1_099_511_627_776, milliseconds: 15_000 }
  const shallow = await measureUserRaycastBuildStorage(f.request(lease, { ...base, depth: 1 }), { signal: new AbortController().signal })
  assert.deepEqual(shallow.results, [{ id: lease.id, state: 'limited' }])

  const entries = await measureUserRaycastBuildStorage(f.request(lease, { ...base, entries: 1 }), { signal: new AbortController().signal })
  assert.deepEqual(entries.results, [{ id: lease.id, state: 'limited' }])

  const markerBytes = Number(lstatSync(join(lease.workspace, '.tockteam-build-workspace.json'), { bigint: true }).size)
  writeFileSync(join(lease.workspace, 'extra'), '0123456789')
  const total = await measureUserRaycastBuildStorage(f.request(lease, { ...base, bytes: markerBytes + 2 }), { signal: new AbortController().signal })
  assert.deepEqual(total.results, [{ id: lease.id, state: 'limited' }])
})

test('a single metadata entry above the byte budget is limited rather than unavailable', async t => {
  const f = fixture(t), lease = f.create()
  const result = await measureUserRaycastBuildStorage(f.request(lease, { depth: 64, entries: 100_000, bytes: 1, milliseconds: 15_000 }), { signal: new AbortController().signal })
  assert.deepEqual(result.results, [{ id: lease.id, state: 'limited' }])
})

test('abort at an owned checkpoint rejects and restores the caller working directory', { timeout: 5_000 }, async t => {
  const f = fixture(t), lease = f.create(), controller = new AbortController(), originalCwd = process.cwd()
  await assert.rejects(measureUserRaycastBuildStorage(f.request(lease), {
    signal: controller.signal,
    checkpoint: event => { if (event.phase === 'root-opened') controller.abort() },
  }), /AbortError|aborted/iu)
  assert.equal(process.cwd(), originalCwd)
  const moved = join(f.root, 'after-abort')
  renameSync(lease.workspace, moved)
  assert.equal(readFileSync(join(moved, '.tockteam-build-workspace.json')).length > 0, true)
})
