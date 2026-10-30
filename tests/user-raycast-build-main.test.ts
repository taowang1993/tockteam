import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { createUserRaycastBuildMainFixture as fixture, tick } from './fixtures/user-raycast-build-main.ts'

test('Main tracks catalog import and owner cleanup as part of the entire build operation', { timeout: 5_000 }, async t => {
  const f = fixture(t), pending = f.build(f.owner, f.digest, () => true)
  const outcome = pending.then(value => ({ value }), error => ({ error }))
  try {
    await Promise.race([f.entered.promise, outcome.then(value => { throw 'error' in value ? value.error : Error('Build finished before import') })])
    assert.ok(f.context.userRaycastBuildDone)
    let done = false
    void f.context.userRaycastBuildDone.then(() => { done = true })
    await tick()
    assert.equal(done, false, 'Shutdown must not observe the build as finished while catalog import is still pending')
    assert.equal(f.context.userRaycastSourceBusy, true)
  } finally { f.imported.resolve(); await outcome }
  assert.deepEqual(f.counts(), { imports: 1, builds: 1, stores: 1 })
  assert.equal(f.context.userRaycastBuildOwners.size, 0)
  assert.equal(f.context.userRaycastSourceBusy, false)
  assert.equal(f.context.userRaycastBuildDone, undefined)
  assert.equal(existsSync(f.workspace()), true, 'Retain the recorded folder until custody-safe cleanup is available')
  assert.equal(f.context.userRaycastBuildWorkspaces.readActivity(f.leases[0]!.id).state, 'released')
  assert.equal(f.window.listenerCount('closed'), 0)
  for (const name of ['destroyed', 'render-process-gone', 'did-start-navigation']) assert.equal(f.contents.listenerCount(name), 0)
})
