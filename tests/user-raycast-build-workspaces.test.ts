import assert from 'node:assert/strict'
import { lstatSync, mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

test('a new private build folder can be reopened only through its durable ownership record', t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-workspace-owner-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const temporaryRoot = join(root, 'temporary'), registryRoot = join(root, 'registry')
  mkdirSync(temporaryRoot)
  const options = { registryRoot, temporaryRoot, ownerPid: process.pid, now: () => 1_000 }
  const store = createUserRaycastBuildWorkspaceStore(options)
  const source = { digest: 'a'.repeat(64), command: 'run', title: 'Private Fixture' }
  const lease = store.create(source)
  assert.match(lease.id, /^[a-f0-9]{32}$/u)
  assert.equal(dirname(lease.workspace), realpathSync(temporaryRoot))
  assert.equal(lstatSync(lease.workspace).mode & 0o777, 0o700)
  assert.equal(lstatSync(registryRoot).mode & 0o777, 0o700)
  assert.deepEqual(store.read(lease.id), { ...source, id: lease.id, workspace: lease.workspace, ownerPid: process.pid, createdAt: 1_000 })
  assert.deepEqual(createUserRaycastBuildWorkspaceStore(options).read(lease.id), store.read(lease.id))
})

test('a shared system temp parent still creates an exclusively owned private workspace', t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-workspace-shared-'))
  let workspace: string | undefined
  t.after(() => { if (workspace) rmSync(workspace, { recursive: true, force: true }); rmSync(root, { recursive: true, force: true }) })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot: join(root, 'registry'), temporaryRoot: realpathSync('/tmp'), ownerPid: process.pid })
  const lease = store.create({ digest: 'b'.repeat(64), command: 'run', title: 'Private Shared-Temp Fixture' })
  workspace = lease.workspace
  assert.equal(lstatSync(workspace).mode & 0o777, 0o700)
  assert.equal(lstatSync(workspace).uid, process.getuid!())
  lease.assertCurrent()
})
