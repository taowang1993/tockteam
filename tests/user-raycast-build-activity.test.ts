import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

test('build activity is durable before a tool launches and releases only after every tool is terminal', t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-activity-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const temporaryRoot = join(root, 'temporary'), registryRoot = join(root, 'registry')
  mkdirSync(temporaryRoot, { mode: 0o700 })
  const options = { registryRoot, temporaryRoot, ownerPid: process.pid }
  const store = createUserRaycastBuildWorkspaceStore(options)
  const lease = store.create({ digest: 'a'.repeat(64), command: 'run', title: 'Private Activity Fixture' })
  const reopened = () => createUserRaycastBuildWorkspaceStore(options).readActivity(lease.id)
  assert.deepEqual(reopened(), { state: 'active', tools: [] })

  const install = lease.beginTool('install')
  assert.match(install.id, /^[a-f0-9]{32}$/u)
  assert.deepEqual(reopened(), { state: 'active', tools: [{ id: install.id, stage: 'install', phase: 'pending' }] })
  assert.throws(() => lease.release())
  assert.throws(() => lease.beginTool('build'))
  install.spawned(12345)
  assert.deepEqual(reopened(), { state: 'active', tools: [{ id: install.id, stage: 'install', phase: 'running', pid: 12345, group: 12345 }] })
  assert.throws(() => lease.release())
  install.stopped()
  const terminalInstall = { id: install.id, stage: 'install', phase: 'stopped', pid: 12345, group: 12345 }
  assert.deepEqual(reopened(), { state: 'active', tools: [terminalInstall] })

  const build = lease.beginTool('build')
  assert.notEqual(build.id, install.id)
  build.notStarted()
  const tools = [terminalInstall, { id: build.id, stage: 'build', phase: 'not-started' }]
  assert.deepEqual(reopened(), { state: 'active', tools })
  assert.throws(() => lease.beginTool('build'))
  lease.release()
  assert.deepEqual(reopened(), { state: 'released', tools })
  const released = readFileSync(join(registryRoot, 'entries', lease.id, 'released.json'))
  lease.release()
  assert.deepEqual(readFileSync(join(registryRoot, 'entries', lease.id, 'released.json')), released)
  assert.throws(() => lease.assertCurrent())
  assert.throws(() => lease.beginTool('install'))
  assert.equal(Object.isFrozen(reopened()), true)
  assert.equal(Object.isFrozen(reopened().tools), true)
  assert.equal(Object.isFrozen(reopened().tools[0]), true)
})
