import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PassThrough } from 'node:stream'
import { test } from 'node:test'
import type { ChildProcess } from 'node:child_process'
import * as sourceBuild from '../src/user-raycast-source-build.ts'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

test('a build tool owner records intent before launch and completion only after its owned child stops', async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-tool-owner-'))
  t.after(() => rmSync(root, { recursive: true, force: true }))
  const temporaryRoot = join(root, 'temporary'); mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot: join(root, 'registry'), temporaryRoot, ownerPid: process.pid })
  const lease = store.create({ digest: 'b'.repeat(64), command: 'run', title: 'Private Tool Owner Fixture' })
  const child = Object.assign(new EventEmitter(), { pid: 12345, exitCode: null as number | null, signalCode: null,
    stdout: new PassThrough(), stderr: new PassThrough() })
  const events: string[] = []
  const owner = sourceBuild.createUserRaycastBuildToolOwner({ lease,
    launch: () => {
      events.push('launch')
      assert.equal(store.readActivity(lease.id).tools[0]?.phase, 'pending')
      queueMicrotask(() => { child.exitCode = 0; child.emit('close', 0, null) })
      return child as unknown as ChildProcess
    },
    stop: async selected => {
      assert.equal(selected, child)
      events.push('stop')
      assert.equal(store.readActivity(lease.id).tools[0]?.phase, 'running')
    },
  })
  await owner.run({ stage: 'install', file: 'private-fake', args: [], cwd: lease.workspace, env: {}, timeout: 1_000 })
  assert.deepEqual(events, ['launch', 'stop'])
  assert.deepEqual(store.readActivity(lease.id).tools, [{ id: store.readActivity(lease.id).tools[0]!.id, stage: 'install', phase: 'stopped', pid: 12345, group: 12345 }])
  assert.equal(store.readActivity(lease.id).state, 'active')
  await owner.close()
  assert.equal(store.readActivity(lease.id).state, 'released')
  await owner.close()
  assert.deepEqual(events, ['launch', 'stop'])
  await assert.rejects(owner.run({ stage: 'build', file: 'never-launch', args: [], cwd: lease.workspace, env: {}, timeout: 1_000 }))
})
