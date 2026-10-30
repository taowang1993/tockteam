import assert from 'node:assert/strict'
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-inventory-boundary-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const temporaryRoot = join(root, 'temporary'), registryRoot = join(root, 'registry')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  let id = 0
  const options = { registryRoot, temporaryRoot, ownerPid: process.pid, randomId: () => (++id).toString(16).padStart(32, '0') }
  const store = createUserRaycastBuildWorkspaceStore(options)
  const create = (title: string) => store.create({ digest: 'e'.repeat(64), command: 'build', title })
  return { root, registryRoot, temporaryRoot, options, store, create, entries: () => join(registryRoot, 'entries') }
}
const canceled = /Build storage inspection was canceled/u

test('invalid cursors and limits reject; pre-canceled and missing inspections never create storage', { timeout: 5_000 }, async t => {
  const f = fixture(t), controller = new AbortController()
  for (const options of [{ after: 'bad' }, { after: 'A'.repeat(32) }, { limit: 0 }, { limit: 129 }, { limit: 1.5 }]) {
    await assert.rejects(f.store.list(options as never), /Build workspace ownership changed or is unavailable/u)
  }
  controller.abort()
  await assert.rejects(f.store.list({ signal: controller.signal }), canceled)
  assert.deepEqual(await f.store.list(), { state: 'missing', entries: [], unknownEntries: 0, truncated: false })
  assert.equal(existsSync(f.registryRoot), false)

  const g = fixture(t); g.create('Private First Entry')
  const active = new AbortController(), inFlight = g.store.list({ signal: active.signal })
  active.abort()
  await assert.rejects(inFlight, canceled)
})

test('unknown names and one unreadable member do not hide or rewrite healthy records', { timeout: 5_000 }, async t => {
  const f = fixture(t), healthy = f.create('Healthy Workspace'), malformed = f.create('Unsafe Workspace')
  const outside = join(f.root, 'outside-canary'); mkdirSync(outside, { mode: 0o700 }); writeFileSync(join(outside, 'canary'), 'preserve')
  const badPath = join(f.entries(), malformed.id)
  renameSync(badPath, join(f.root, 'moved-member')); symlinkSync(outside, badPath)
  writeFileSync(join(f.entries(), 'not-an-owned-id'), 'leave')
  const namesBefore = readdirSync(f.entries()).sort(), canaryBefore = readFileSync(join(outside, 'canary'))
  const page = await f.store.list()
  assert.equal(page.state, 'available')
  assert.equal(page.unknownEntries, 1)
  const rows = new Map(page.entries.map(row => [row.id, row]))
  assert.equal(rows.get(healthy.id)?.state, 'known')
  assert.equal(rows.get(malformed.id)?.state, 'unknown')
  assert.deepEqual(readdirSync(f.entries()).sort(), namesBefore)
  assert.deepEqual(readFileSync(join(outside, 'canary')), canaryBefore)
  assert.equal(lstatSync(badPath).isSymbolicLink(), true)
})

test('namespace and entries-root replacement return unavailable without recreating or following canaries', { timeout: 5_000 }, async t => {
  const f = fixture(t), lease = f.create('Namespace Fixture'), outside = join(f.root, 'outside')
  mkdirSync(outside, { mode: 0o700 }); writeFileSync(join(outside, 'canary'), 'untouched')
  const savedRegistry = join(f.root, 'saved-registry')
  renameSync(f.registryRoot, savedRegistry); symlinkSync(outside, f.registryRoot)
  const page = await f.store.list()
  assert.deepEqual(page, { state: 'unavailable', entries: [], unknownEntries: 0, truncated: false })
  assert.equal(readFileSync(join(outside, 'canary'), 'utf8'), 'untouched')
  assert.equal(lstatSync(f.registryRoot).isSymbolicLink(), true)
  assert.equal(existsSync(join(savedRegistry, 'entries', lease.id)), true)

  const g = fixture(t), second = g.create('Entries Fixture'), out = join(g.root, 'outside-entries')
  mkdirSync(out, { mode: 0o700 }); writeFileSync(join(out, 'canary'), 'keep')
  const savedEntries = join(g.root, 'saved-entries')
  renameSync(g.entries(), savedEntries); symlinkSync(out, g.entries())
  assert.deepEqual(await g.store.list(), { state: 'unavailable', entries: [], unknownEntries: 0, truncated: false })
  assert.equal(readFileSync(join(out, 'canary'), 'utf8'), 'keep')
  assert.equal(existsSync(join(savedEntries, second.id)), true)
})

test('a fresh list observes a changed but consistent title pair rather than a prior read cache', { timeout: 5_000 }, async t => {
  const f = fixture(t), lease = f.create('Initial Private Title'), entry = join(f.entries(), lease.id)
  const identityPath = join(entry, 'identity.json'), markerPath = join(lease.workspace, '.tockteam-build-workspace.json')
  const metadata = JSON.parse(readFileSync(identityPath, 'utf8')) as Record<string, unknown>
  metadata.title = 'Consistent Updated Title'
  const updated = `${JSON.stringify(metadata)}\n`
  writeFileSync(identityPath, updated); writeFileSync(markerPath, updated)
  const fresh = createUserRaycastBuildWorkspaceStore(f.options)
  const page = await fresh.list()
  const row = page.entries.find(candidate => candidate.id === lease.id)
  assert.equal(row?.state, 'known')
  if (row?.state === 'known') assert.equal(row.info.title, 'Consistent Updated Title')
})

test('oversized directory listing is bounded and non-mutating', { timeout: 5_000 }, async t => {
  const f = fixture(t)
  f.create('Bounded Listing Fixture')
  for (let index = 0; index < 2_049; index++) writeFileSync(join(f.entries(), `stray-${index.toString().padStart(4, '0')}`), `canary-${index}`, { mode: 0o600 })
  const namesBefore = readdirSync(f.entries()).sort()
  const canaries = new Map(namesBefore.filter(name => name.startsWith('stray-')).map(name => [name, readFileSync(join(f.entries(), name), 'utf8')]))
  const page = await f.store.list({ limit: 1 })
  assert.equal(page.state, 'available')
  assert.equal(page.truncated, true)
  assert.deepEqual(readdirSync(f.entries()).sort(), namesBefore)
  for (const [name, value] of canaries) assert.equal(readFileSync(join(f.entries(), name), 'utf8'), value)
})
