import assert from 'node:assert/strict'
import { chmodSync, linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

const source = { digest: 'c'.repeat(64), command: 'build', title: 'Activity Boundary Fixture' }
let nextId = 100
function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-activity-boundary-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const temporaryRoot = join(root, 'temporary'), registryRoot = join(root, 'registry')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const options = { registryRoot, temporaryRoot, ownerPid: process.pid, now: () => 4_321, randomId: () => (++nextId).toString(16).padStart(32, '0') }
  const store = createUserRaycastBuildWorkspaceStore(options), lease = store.create(source)
  const entry = join(registryRoot, 'entries', lease.id)
  return { root, options, store, lease, entry, activity: () => store.readActivity(lease.id), names: () => readdirSync(entry).sort(), bytes: (name: string) => readFileSync(join(entry, name)) }
}
const failure = /Build workspace ownership changed or is unavailable/u
const canonical = (value: unknown) => `${JSON.stringify(value)}\n`

test('rejected tool transitions leave the private journal unchanged', t => {
  const f = fixture(t), writer = f.lease.beginTool('install'), before = f.names().map(name => [name, f.bytes(name).toString('hex')])
  assert.throws(() => f.lease.beginTool('other' as never), failure)
  for (const pid of [0, -1, 1.5, Number.MAX_SAFE_INTEGER, 2_147_483_648, Number.NaN] as number[]) assert.throws(() => writer.spawned(pid), failure)
  assert.throws(() => writer.stopped(), failure)
  assert.deepEqual(f.names().map(name => [name, f.bytes(name).toString('hex')]), before)

  writer.spawned(321)
  const running = f.names().map(name => [name, f.bytes(name).toString('hex')])
  assert.throws(() => writer.spawned(322), failure)
  assert.throws(() => writer.notStarted(), failure)
  assert.deepEqual(f.names().map(name => [name, f.bytes(name).toString('hex')]), running)
  writer.stopped()
  const stopped = f.bytes('tool-1-stopped.json')
  writer.stopped()
  assert.deepEqual(f.bytes('tool-1-stopped.json'), stopped)
  assert.throws(() => writer.notStarted(), failure)
})

test('release works with no tools, is idempotent, and sequential tool IDs are unique', t => {
  const f = fixture(t)
  assert.deepEqual(f.activity(), { state: 'active', tools: [] })
  assert.equal(Object.isFrozen(f.activity()), true); assert.equal(Object.isFrozen(f.activity().tools), true)
  f.lease.release()
  const released = f.bytes('released.json')
  f.lease.release()
  assert.deepEqual(f.bytes('released.json'), released)
  assert.deepEqual(f.activity(), { state: 'released', tools: [] })
  assert.throws(() => f.lease.beginTool('build'), failure)
  assert.deepEqual(f.bytes('released.json'), released)

  const g = fixture(t), install = g.lease.beginTool('install'); install.notStarted()
  const build = g.lease.beginTool('build'); build.notStarted()
  assert.notEqual(install.id, build.id)
  assert.deepEqual(g.activity().tools.map(row => row.phase), ['not-started', 'not-started'])
  g.lease.release()
})

test('a journal append from another writer invalidates the retained writer without overwriting it', t => {
  const f = fixture(t), originalNames = f.names(), identity = JSON.parse(f.bytes('identity.json').toString('utf8')) as { id: string; namespace: string }
  const externallyAppended = { version: 1, kind: 'tockteam-build-tool', namespace: identity.namespace, workspace: identity.id,
    id: 'e'.repeat(32), stage: 'install', event: 'intent' }
  const externalPath = join(f.entry, 'tool-1-intent.json')
  writeFileSync(externalPath, canonical(externallyAppended), { mode: 0o600 })
  const retained = f.bytes('tool-1-intent.json')
  assert.throws(() => f.lease.beginTool('build'), failure)
  assert.deepEqual(f.bytes('tool-1-intent.json'), retained)
  assert.deepEqual(f.names().filter(name => name !== 'tool-1-intent.json'), originalNames)
  assert.deepEqual(f.activity(), { state: 'active', tools: [{ id: externallyAppended.id, stage: 'install', phase: 'pending' }] })
})

test('malformed, linked, oversized, noncanonical, partial and conflicting journals report unknown', t => {
  for (const corruption of ['name', 'mode', 'symlink', 'hardlink', 'oversized', 'noncanonical', 'partial', 'conflict'] as const) {
    const f = fixture(t), writer = f.lease.beginTool('install')
    writer.notStarted()
    const eventPath = join(f.entry, 'tool-1-not-started.json')
    if (corruption === 'name') writeFileSync(join(f.entry, 'surprise.json'), '{}\n', { mode: 0o600 })
    if (corruption === 'mode') chmodSync(eventPath, 0o644)
    if (corruption === 'symlink') { rmSync(eventPath); symlinkSync(join(f.entry, 'identity.json'), eventPath) }
    if (corruption === 'hardlink') linkSync(eventPath, join(f.root, 'activity-link'))
    if (corruption === 'oversized') writeFileSync(eventPath, Buffer.alloc(16_385, 0x20))
    if (corruption === 'noncanonical') writeFileSync(eventPath, Buffer.from(f.bytes('tool-1-intent.json').toString('utf8').replace('{', '{ ')))
    if (corruption === 'partial' || corruption === 'conflict') writeFileSync(join(f.entry, corruption === 'partial' ? 'tool-2-started.json' : 'tool-1-started.json'), canonical({ version: 1, kind: 'tockteam-build-tool',
      namespace: JSON.parse(f.bytes('identity.json').toString('utf8')).namespace, workspace: f.lease.id,
      id: corruption === 'partial' ? 'd'.repeat(32) : writer.id, stage: 'install', event: 'started', pid: 123, group: 123 }), { mode: 0o600 })
    assert.deepEqual(f.activity(), { state: 'unknown', tools: [] }, corruption)
    assert.throws(() => f.lease.assertCurrent(), failure, corruption)
  }
})

test('missing or malformed base ownership still throws, while deleted release history becomes unknown', t => {
  const f = fixture(t)
  assert.throws(() => f.store.readActivity('f'.repeat(32)), failure)
  f.lease.release()
  rmSync(join(f.entry, 'released.json'))
  assert.deepEqual(f.activity(), { state: 'active', tools: [] }, 'Without a release summary a fresh reader cannot distinguish this from an unreleased empty journal')
  assert.throws(() => f.lease.assertCurrent(), failure)
  assert.throws(() => f.lease.release(), failure)

  const g = fixture(t)
  writeFileSync(join(g.entry, 'identity.json'), '{"broken":true}\n')
  assert.throws(() => g.store.readActivity(g.lease.id), failure)

  const h = fixture(t), writer = h.lease.beginTool('build')
  writer.notStarted(); h.lease.release()
  rmSync(join(h.entry, 'tool-1-intent.json'))
  assert.deepEqual(h.activity(), { state: 'unknown', tools: [] }, 'A retained release summary whose referenced tool history is missing is inconsistent')
})

test('valid-looking receipts cannot change tool identity, process group or sequential ownership', t => {
  for (const corruption of ['workspace', 'namespace', 'id', 'stage', 'pid', 'group', 'extra', 'overlap', 'count'] as const) {
    const f = fixture(t), writer = f.lease.beginTool('install')
    writer.spawned(321)
    const path = join(f.entry, 'tool-1-started.json'), started = JSON.parse(f.bytes('tool-1-started.json').toString('utf8'))
    if (corruption === 'workspace' || corruption === 'namespace' || corruption === 'id') started[corruption] = 'f'.repeat(32)
    if (corruption === 'stage') started.stage = 'build'
    if (corruption === 'pid') started.pid = 0
    if (corruption === 'group') started.group = 322
    if (corruption === 'extra') started.unexpected = true
    if (corruption === 'overlap') {
      const intent = JSON.parse(f.bytes('tool-1-intent.json').toString('utf8')); intent.id = 'f'.repeat(32)
      writeFileSync(join(f.entry, 'tool-2-intent.json'), canonical(intent), { mode: 0o600 })
    } else if (corruption === 'count') {
      for (let index = 0; index < 9; index++) writeFileSync(join(f.entry, `unexpected-${index}`), 'keep', { mode: 0o600 })
    } else writeFileSync(path, canonical(started))
    const before = f.names().map(name => [name, f.bytes(name).toString('hex')])
    assert.deepEqual(f.activity(), { state: 'unknown', tools: [] }, corruption)
    assert.throws(() => writer.stopped(), failure, corruption)
    assert.deepEqual(f.names().map(name => [name, f.bytes(name).toString('hex')]), before, corruption)
  }
})

test('new activity operations remain pinned to the original ownership pair', t => {
  const f = fixture(t), writer = f.lease.beginTool('install')
  const identity = JSON.parse(f.bytes('identity.json').toString('utf8'))
  identity.title = 'Changed by Another Owner'
  const changed = canonical(identity)
  writeFileSync(join(f.entry, 'identity.json'), changed)
  writeFileSync(join(f.lease.workspace, '.tockteam-build-workspace.json'), changed)
  assert.equal(createUserRaycastBuildWorkspaceStore(f.options).read(f.lease.id).title, identity.title)
  for (const action of [() => writer.spawned(321), () => writer.notStarted(), () => f.lease.beginTool('build'), () => f.lease.release()]) assert.throws(action, failure)
  assert.deepEqual(f.names(), ['identity.json', 'tool-1-intent.json'])
})
