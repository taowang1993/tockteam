import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

const source = { digest: 'a'.repeat(64), command: 'build', title: 'Inspection Fixture' }
let nextId = 0
function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-inspection-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const temporaryRoot = join(root, 'temporary'), registryRoot = join(root, 'registry')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const options = { registryRoot, temporaryRoot, ownerPid: process.pid, randomId: () => (++nextId).toString(16).padStart(32, '0') }
  const store = createUserRaycastBuildWorkspaceStore(options), lease = store.create(source)
  return { root, options, store, lease, entry: join(registryRoot, 'entries', lease.id), marker: join(lease.workspace, '.tockteam-build-workspace.json') }
}
const ownershipError = /Build workspace ownership changed or is unavailable/u

test('inspection returns a frozen stable base-record and workspace-root pin without creating missing storage', t => {
  const f = fixture(t), inspected = f.store.inspect(f.lease.id), stat = lstatSync(f.lease.workspace, { bigint: true })
  assert.deepEqual(inspected.info, f.store.read(f.lease.id))
  assert.match(inspected.pin.namespaceDigest, /^[a-f0-9]{64}$/u)
  assert.match(inspected.pin.recordDigest, /^[a-f0-9]{64}$/u)
  assert.deepEqual(inspected.pin, {
    id: f.lease.id,
    namespaceDigest: inspected.pin.namespaceDigest,
    recordDigest: inspected.pin.recordDigest,
    root: { dev: String(stat.dev), ino: String(stat.ino), birth: String(stat.birthtimeNs), uid: String(stat.uid), mode: String(stat.mode) },
  })
  assert.equal(Object.isFrozen(inspected), true); assert.equal(Object.isFrozen(inspected.info), true)
  assert.equal(Object.isFrozen(inspected.pin), true); assert.equal(Object.isFrozen(inspected.pin.root), true)
  inspected.assertCurrent()
  const fresh = createUserRaycastBuildWorkspaceStore(f.options).inspect(f.lease.id)
  assert.deepEqual(fresh.pin, inspected.pin)
  fresh.assertCurrent()

  const missingRoot = join(f.root, 'absent'), missing = createUserRaycastBuildWorkspaceStore({ ...f.options, registryRoot: missingRoot })
  assert.throws(() => missing.inspect('f'.repeat(32)), ownershipError)
  for (const id of ['', 'A'.repeat(32), 'a'.repeat(31), 'a'.repeat(33), '../' + 'a'.repeat(29), null, 7]) {
    assert.throws(() => missing.inspect(id as never), ownershipError)
  }
  assert.equal(existsSync(missingRoot), false)
})

test('inspection pins paired complete bytes even when an edit retains the same file size', t => {
  const f = fixture(t), inspected = f.store.inspect(f.lease.id), infoPath = join(f.entry, 'identity.json')
  const original = readFileSync(infoPath), marker = readFileSync(f.marker)
  const metadata = JSON.parse(original.toString('utf8')) as Record<string, unknown>
  metadata.title = 'Inspection Ficture'
  const edited = Buffer.from(`${JSON.stringify(metadata)}\n`)
  assert.equal(edited.length, original.length)
  writeFileSync(infoPath, edited); writeFileSync(f.marker, edited)
  assert.throws(() => inspected.assertCurrent(), ownershipError)
  assert.equal(f.store.read(f.lease.id).title, 'Inspection Ficture')
  assert.deepEqual(readFileSync(infoPath), edited); assert.deepEqual(readFileSync(f.marker), edited)
  assert.deepEqual(original, marker, 'Both ownership records must remain an identical complete pair')
})

test('inspection and retained writers reject replaced namespaces while preserving the displaced records', t => {
  const f = fixture(t), inspected = f.store.inspect(f.lease.id), original = readFileSync(join(f.root, 'registry', 'identity.json'))
  const displaced = join(f.root, 'saved-registry')
  renameSync(join(f.root, 'registry'), displaced)
  assert.throws(() => inspected.assertCurrent(), ownershipError)
  assert.throws(() => f.lease.assertCurrent(), ownershipError)
  assert.deepEqual(readFileSync(join(displaced, 'identity.json')), original)

  const g = fixture(t), old = g.store.inspect(g.lease.id), outside = join(g.root, 'outside')
  mkdirSync(outside, { mode: 0o700 }); writeFileSync(join(outside, 'canary'), 'do not follow')
  const saved = join(g.root, 'saved-registry')
  renameSync(join(g.root, 'registry'), saved); symlinkSync(outside, join(g.root, 'registry'))
  assert.throws(() => old.assertCurrent(), ownershipError)
  assert.deepEqual(readFileSync(join(outside, 'canary'), 'utf8'), 'do not follow')
})

test('inspection pins exact namespace bytes across a same-size canonical replacement', t => {
  const f = fixture(t), inspected = f.store.inspect(f.lease.id), namespacePath = join(f.root, 'registry', 'identity.json')
  const original = readFileSync(namespacePath), metadata = JSON.parse(original.toString('utf8')) as Record<string, unknown>
  metadata.id = 'f'.repeat(32)
  const edited = Buffer.from(`${JSON.stringify(metadata)}\n`)
  assert.equal(edited.length, original.length)
  assert.notDeepEqual(edited, original)
  writeFileSync(namespacePath, edited)
  assert.throws(() => inspected.assertCurrent(), ownershipError)
  assert.deepEqual(readFileSync(namespacePath), edited, 'Refusal must preserve the externally changed namespace record')
})

test('inspection rejects replacement of the selected workspace root without following a symlink', t => {
  const f = fixture(t), inspected = f.store.inspect(f.lease.id), saved = join(f.root, 'saved-workspace'), outside = join(f.root, 'outside-workspace')
  renameSync(f.lease.workspace, saved); mkdirSync(outside, { mode: 0o700 }); writeFileSync(join(outside, 'canary'), 'untouched')
  symlinkSync(outside, f.lease.workspace)
  assert.throws(() => inspected.assertCurrent(), ownershipError)
  assert.deepEqual(readFileSync(join(outside, 'canary'), 'utf8'), 'untouched')
})

test('released records remain inspectable, but their original writer is retired', t => {
  const f = fixture(t), writer = f.lease.beginTool('build'); writer.notStarted(); f.lease.release()
  const inspected = f.store.inspect(f.lease.id)
  assert.equal(inspected.info.id, f.lease.id)
  inspected.assertCurrent()
  assert.deepEqual(f.store.read(f.lease.id), inspected.info)
  assert.throws(() => f.lease.assertCurrent(), ownershipError)
})

test('an unmatched marker or registry member invalidates inspection without repairing either copy', t => {
  for (const selected of ['marker', 'member'] as const) {
    const f = fixture(t), inspected = f.store.inspect(f.lease.id), member = join(f.entry, 'identity.json')
    const original = readFileSync(member), edited = Buffer.from(original.toString('utf8').replace('Inspection Fixture', 'Inspection Ficture'))
    const changed = selected === 'marker' ? f.marker : member, unchanged = selected === 'marker' ? member : f.marker
    writeFileSync(changed, edited)
    assert.throws(() => inspected.assertCurrent(), ownershipError)
    assert.throws(() => f.store.inspect(f.lease.id), ownershipError)
    assert.deepEqual(readFileSync(changed), edited); assert.deepEqual(readFileSync(unchanged), original)
  }
})
