import assert from 'node:assert/strict'
import { spawn, type ChildProcess } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { createUserRaycastBuildToolOwner } from '../src/user-raycast-build-tools.ts'
import { createUserRaycastBuildWorkspaceStore } from '../src/user-raycast-build-workspaces.ts'

test('the real owner cancels its private first-party Node child and releases only after group cleanup', { timeout: 10_000 }, async t => {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-build-tool-process-'))
  const temporaryRoot = join(root, 'temporary'); mkdirSync(temporaryRoot, { mode: 0o700 })
  const store = createUserRaycastBuildWorkspaceStore({ registryRoot: join(root, 'registry'), temporaryRoot, ownerPid: process.pid })
  const lease = store.create({ digest: 'e'.repeat(64), command: 'run', title: 'Private First-Party Child Fixture' })
  const controller = new AbortController()
  let actualChild: ChildProcess | undefined, ready = false, recordedBeforeReady = false
  const owner = createUserRaycastBuildToolOwner({ lease, launch: (file, args, options) => {
    const child = actualChild = spawn(file, args, options)
    child.stdout?.once('data', () => {
      ready = true
      const row = store.readActivity(lease.id).tools[0]
      recordedBeforeReady = row?.phase === 'running' && row.pid === child.pid
      controller.abort()
    })
    return child
  } })
  t.after(async () => { await owner.close(); rmSync(root, { recursive: true, force: true }) })
  await assert.rejects(owner.run({ stage: 'build', file: process.execPath,
    args: ['-e', 'process.stdout.write("Private fixture ready\\n"); setInterval(() => {}, 1000)'],
    cwd: lease.workspace, env: { ...process.env }, timeout: 5_000, signal: controller.signal }), /canceled/u)
  assert.equal(ready, true)
  assert.equal(recordedBeforeReady, true)
  assert.ok(actualChild?.pid)
  assert.ok(actualChild.exitCode !== null || actualChild.signalCode !== null)
  assert.equal(store.readActivity(lease.id).tools[0]?.phase, 'stopped')
  await owner.close()
  assert.equal(store.readActivity(lease.id).state, 'released')
})
