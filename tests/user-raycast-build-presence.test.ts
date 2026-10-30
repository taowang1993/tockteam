import assert from 'node:assert/strict'
import { test } from 'node:test'
import * as recovery from '../src/user-raycast-build-recovery.ts'

test('presence checks use validated process or group numbers with only signal zero', () => {
  const calls: Array<[number, number]> = []
  const probe = recovery.createUserRaycastBuildPresenceProbe((pid, signal) => { calls.push([pid, signal]); return true })
  assert.equal(probe({ pid: 123, group: false }), 'present')
  assert.equal(probe({ pid: 123, group: true }), 'present')
  assert.deepEqual(calls, [[123, 0], [-123, 0]])
})

test('the default adapter captures its callback without an automatic process check', () => {
  const original = process.kill, calls: Array<[number, unknown]> = []
  let probe: ReturnType<typeof recovery.createUserRaycastBuildPresenceProbe>
  process.kill = ((pid: number, signal: unknown) => { calls.push([pid, signal]); return true }) as typeof process.kill
  try { probe = recovery.createUserRaycastBuildPresenceProbe(); assert.deepEqual(calls, []) }
  finally { process.kill = original }
  // The captured local stub receives this query; the real OS method has already been restored.
  assert.equal(probe({ pid: 2_147_483_647, group: true }), 'present')
  assert.deepEqual(calls, [[-2_147_483_647, 0]])
})

test('only an own ESRCH result means absent; refused, reused and malformed results preserve uncertainty', () => {
  const absent = recovery.createUserRaycastBuildPresenceProbe(() => { throw Object.assign(Error('gone'), { code: 'ESRCH' }) })
  assert.equal(absent({ pid: 123, group: true }), 'absent')
  for (const code of ['EPERM', 'EINVAL', 'ENOSYS', undefined]) {
    assert.equal(recovery.createUserRaycastBuildPresenceProbe(() => { throw Object.assign(Error('refused'), { code }) })({ pid: 123, group: false }), 'unknown')
  }
  for (const result of [false, undefined, 1, 'true']) assert.equal(recovery.createUserRaycastBuildPresenceProbe(() => result as never)({ pid: 123, group: false }), 'unknown')
  const inherited = recovery.createUserRaycastBuildPresenceProbe(() => { throw Object.create({ code: 'ESRCH' }) })
  assert.equal(inherited({ pid: 123, group: false }), 'unknown')
})

test('invalid targets, getters and inherited fields never reach the presence callback', () => {
  let calls = 0, getters = 0
  const probe = recovery.createUserRaycastBuildPresenceProbe(() => { calls++; return true })
  for (const value of [null, {}, { pid: 0, group: false }, { pid: -1, group: true }, { pid: 2_147_483_648, group: false }, { pid: 1.1, group: false },
    { pid: 1, group: 0 }, { pid: 1, group: false, extra: true }, Object.create({ pid: 1, group: false }),
    Object.defineProperty({ group: false }, 'pid', { enumerable: true, get: () => { getters++; return 1 } }),
    Object.defineProperty({ pid: 1 }, 'group', { enumerable: true, get: () => { getters++; return true } })]) assert.equal(probe(value as never), 'unknown')
  assert.equal(calls, 0); assert.equal(getters, 0)
})

test('an error-code getter is never invoked as absence evidence', () => {
  let reads = 0
  const probe = recovery.createUserRaycastBuildPresenceProbe(() => { throw Object.defineProperty(Error('uncertain'), 'code', { get: () => { reads++; return 'ESRCH' } }) })
  assert.equal(probe({ pid: 123, group: false }), 'unknown'); assert.equal(reads, 0)
})

test('the pure classifier composes with the adapter without signaling or adopting recovered identifiers', async () => {
  const calls: Array<[number, number]> = [], probe = recovery.createUserRaycastBuildPresenceProbe((pid, signal) => { calls.push([pid, signal]); throw Object.assign(Error('absent fixture'), { code: 'ESRCH' }) })
  assert.equal(await recovery.classifyUserRaycastBuildRecovery({ ownerPid: 111, activity: { state: 'active', tools: [
    { id: 'a'.repeat(32), stage: 'build', phase: 'stopped', pid: 222, group: 222 },
  ] }, probe }), 'ready')
  assert.deepEqual(calls, [[111, 0], [222, 0], [-222, 0]])
  const busy = recovery.createUserRaycastBuildPresenceProbe(() => true)
  assert.equal(await recovery.classifyUserRaycastBuildRecovery({ ownerPid: 111, activity: { state: 'active', tools: [] }, probe: busy }), 'busy')
})
