import assert from 'node:assert/strict'
import { existsSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'
import { classifyUserRaycastBuildRecovery } from '../src/user-raycast-build-recovery.ts'

function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-inventory-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const temporaryRoot = join(root, 'temporary'), registryRoot = join(root, 'registry')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  let nextId = 0
  const options = { registryRoot, temporaryRoot, ownerPid: process.pid, randomId: () => (++nextId).toString(16).padStart(32, '0') }
  return { root, registryRoot, options, store: createUserRaycastBuildWorkspaceStore(options) }
}

test('recorded build inventory is read-only when missing and pages fresh ownership/activity records', { timeout: 5_000 }, async t => {
  const f = fixture(t)
  assert.deepEqual(await f.store.list(), { state: 'missing', entries: [], unknownEntries: 0, truncated: false })
  assert.equal(existsSync(f.registryRoot), false)
  const first = f.store.create({ digest: 'a'.repeat(64), command: 'run', title: 'First Private Build' })
  const second = f.store.create({ digest: 'b'.repeat(64), command: 'build', title: 'Second Private Build' })
  const tool = first.beginTool('install'); tool.spawned(12345); tool.stopped(); first.release()
  second.beginTool('build')
  const page = await f.store.list({ limit: 1 })
  assert.equal(page.state, 'available')
  assert.equal(page.entries.length, 1)
  assert.equal(page.entries[0]?.id, first.id)
  assert.equal(page.next, first.id)
  const known = page.entries[0]!
  assert.equal(known.state, 'known')
  if (known.state !== 'known') throw Error('Expected owned record')
  const calls: unknown[] = []
  assert.equal(await classifyUserRaycastBuildRecovery({ ownerPid: known.info.ownerPid, activity: known.activity, probe: query => { calls.push(query); return 'absent' } }), 'ready')
  assert.deepEqual(calls, [{ pid: 12345, group: false }, { pid: 12345, group: true }])
  const rest = await createUserRaycastBuildWorkspaceStore(f.options).list({ after: page.next, limit: 1 })
  assert.equal(rest.entries[0]?.id, second.id)
  assert.equal(rest.next, undefined)
  const pending = rest.entries[0]!
  assert.equal(pending.state, 'known')
  if (pending.state !== 'known') throw Error('Expected pending owned record')
  assert.equal(await classifyUserRaycastBuildRecovery({ ownerPid: pending.info.ownerPid, activity: pending.activity, probe: () => { throw Error('Pending activity must not probe') } }), 'unknown')
  assert.equal(Object.isFrozen(page), true)
  assert.equal(Object.isFrozen(page.entries), true)
  assert.equal(Object.isFrozen(known), true)
})
