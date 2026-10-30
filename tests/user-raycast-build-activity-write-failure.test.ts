import assert from 'node:assert/strict'
import fs, { fstatSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-activity-failure-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const temporaryRoot = join(root, 'temporary'), registryRoot = join(root, 'registry')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot, temporaryRoot, ownerPid: process.pid })
  const lease = store.create({ digest: 'd'.repeat(64), command: 'run', title: 'Private Write-Failure Fixture' })
  return { store, lease, entry: join(registryRoot, 'entries', lease.id) }
}

function failSync(t: TestContext, target: string, ordinal: number, action: () => unknown) {
  const sync = fs.fsyncSync
  const parent = lstatSync(dirname(target), { bigint: true })
  let calls = 0
  const mocked = t.mock.method(fs, 'fsyncSync', (fd: number) => {
    const opened = fstatSync(fd, { bigint: true })
    const expected = opened.isFile() ? lstatSync(target, { bigint: true }) : parent
    // Inject at this receipt or its entry directory, independently of coordination-lock cleanup syncs.
    if (opened.dev === expected.dev && opened.ino === expected.ino && ++calls === ordinal) throw Object.assign(Error('Private fixture sync failed'), { code: 'EIO' })
    return sync(fd)
  })
  syncBuiltinESMExports()
  try { assert.throws(action); assert.equal(calls, ordinal) }
  finally { mocked.mock.restore(); syncBuiltinESMExports() }
}

test('a failed intent sync cannot grant a tool writer or be silently adopted by the retained lease', t => {
  for (const failedSync of [1, 2]) {
    const { store, lease, entry } = fixture(t)
    failSync(t, join(entry, 'tool-1-intent.json'), failedSync, () => lease.beginTool('install'))
    // The bytes can be visible without confirmed durability; no writer escaped the failed call.
    const pending = readFileSync(join(entry, 'tool-1-intent.json'))
    assert.equal(store.readActivity(lease.id).tools[0]?.phase, 'pending')
    assert.throws(() => lease.assertCurrent())
    assert.throws(() => lease.beginTool('install'))
    assert.throws(() => lease.release())
    assert.deepEqual(readFileSync(join(entry, 'tool-1-intent.json')), pending)
  }
})

test('a failed start or stop sync retains its visible evidence but revokes further journal use', t => {
  for (const phase of ['started', 'stopped'] as const) for (const failedSync of [1, 2]) {
    const { store, lease, entry } = fixture(t), tool = lease.beginTool('build')
    if (phase === 'stopped') tool.spawned(23456)
    failSync(t, join(entry, `tool-1-${phase}.json`), failedSync, () => phase === 'started' ? tool.spawned(23456) : tool.stopped())
    const receipt = readFileSync(join(entry, `tool-1-${phase}.json`))
    assert.equal(store.readActivity(lease.id).tools[0]?.phase, phase === 'started' ? 'running' : 'stopped')
    assert.throws(() => lease.assertCurrent())
    assert.throws(() => tool.stopped())
    assert.throws(() => lease.release())
    assert.deepEqual(readFileSync(join(entry, `tool-1-${phase}.json`)), receipt)
  }
})

test('release is not acknowledged when either its file or directory sync fails', t => {
  for (const failedSync of [1, 2]) {
    const { store, lease, entry } = fixture(t)
    failSync(t, join(entry, 'released.json'), failedSync, () => lease.release())
    const receipt = readFileSync(join(entry, 'released.json'))
    assert.equal(store.readActivity(lease.id).state, 'released')
    assert.throws(() => lease.release())
    assert.throws(() => lease.assertCurrent())
    assert.deepEqual(readFileSync(join(entry, 'released.json')), receipt)
  }
})
