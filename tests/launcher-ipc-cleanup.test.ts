import assert from 'node:assert/strict'
import { test } from 'node:test'
import { registerLauncherOwnedIpcHandlers, type LauncherIpcHandler } from '../src/launcher-window-ipc.ts'

const causes = (error: unknown): unknown[] => error instanceof AggregateError ? error.errors.flatMap(causes) : [error]

test('failed batch registration revokes an acquired callback when rollback removal fails before deleting it', () => {
  const registration = Error('registration failed'), cleanup = Error('removal failed')
  const handlers = new Map<string, LauncherIpcHandler>()
  let calls = 0
  const ipc = {
    handle: (channel: string, handler: LauncherIpcHandler) => { if (channel === 'blocked') throw registration; handlers.set(channel, handler) },
    removeHandler: () => { throw cleanup },
  }
  assert.throws(() => registerLauncherOwnedIpcHandlers(ipc, [['acquired', () => { calls++ }], ['blocked', () => {}]]), error => {
    assert.deepEqual(causes(error), [registration, cleanup]); return true
  })
  const retained = handlers.get('acquired')
  assert.ok(retained, 'the injected removal failure really leaves the callback registered')
  assert.throws(() => retained(), /closed and unavailable/)
  assert.equal(calls, 0, 'a failed registration cannot retain operation authority')
})

test('retired callbacks stay revoked after successful or failed removal without affecting another batch', () => {
  for (const failRemoval of [false, true]) {
    const handlers = new Map<string, LauncherIpcHandler>()
    let calls = 0, otherCalls = 0, failure = failRemoval
    const ipc = {
      handle: (channel: string, handler: LauncherIpcHandler) => { handlers.set(channel, handler) },
      removeHandler: (channel: string) => { if (failure) throw Error('removal failed'); handlers.delete(channel) },
    }
    const dispose = registerLauncherOwnedIpcHandlers(ipc, [['first', () => { calls++; return 'first' }]])
    const other = registerLauncherOwnedIpcHandlers(ipc, [['other', () => { otherCalls++; return 'other' }]])
    const retained = handlers.get('first')!
    assert.equal(retained(), 'first')
    if (failRemoval) assert.throws(dispose, /removal failed/)
    else dispose()
    assert.throws(() => retained(), /closed and unavailable/)
    assert.equal(calls, 1)
    assert.equal(handlers.get('other')!(), 'other'); assert.equal(otherCalls, 1)
    failure = false
    if (!failRemoval) {
      const replacement = registerLauncherOwnedIpcHandlers(ipc, [['first', () => 'replacement']])
      assert.equal(handlers.get('first')!(), 'replacement')
      assert.throws(() => retained(), /closed and unavailable/)
      replacement()
    }
    other()
  }
})

test('a registration that throws after retaining a callback cannot leave it callable', () => {
  const registration = Error('registration failed')
  let retained: LauncherIpcHandler | undefined, calls = 0
  const ipc = {
    handle: (_channel: string, handler: LauncherIpcHandler) => { retained = handler; throw registration },
    removeHandler: () => { throw Error('an unconfirmed registration cannot remove a channel') },
  }
  assert.throws(() => registerLauncherOwnedIpcHandlers(ipc, [['uncertain', () => { calls++ }]]), error => error === registration)
  assert.ok(retained)
  assert.throws(() => retained!(), /closed and unavailable/)
  assert.equal(calls, 0)
})

test('declared async handlers retain Promise replies and reject retired entry before side effects', async () => {
  const handlers = new Map<string, LauncherIpcHandler>(), payload = {}, reply = {}
  let calls = 0
  const dispose = registerLauncherOwnedIpcHandlers({
    handle: (channel, handler) => { handlers.set(channel, handler) },
    removeHandler: channel => { handlers.delete(channel) },
  }, [['async', async (event, value) => { assert.equal(event, 'event'); assert.equal(value, payload); calls++; return reply }]])
  const retained = handlers.get('async')!
  assert.equal(await retained('event', payload), reply)
  dispose()
  const rejected = retained('event', payload)
  assert.ok(rejected instanceof Promise, 'a declared async handler still returns a Promise when retired')
  await assert.rejects(rejected, /closed and unavailable/)
  assert.equal(calls, 1)
})

test('a batch attempts every owned removal while preserving each failure and leaving another batch alone', () => {
  const handlers = new Map<string, LauncherIpcHandler>(), removed: string[] = [], failures = new Map([['first', Error('first failure')], ['second', Error('second failure')]])
  const ipc = {
    handle: (channel: string, handler: LauncherIpcHandler) => { handlers.set(channel, handler) },
    removeHandler: (channel: string) => { removed.push(channel); handlers.delete(channel); if (failures.has(channel)) throw failures.get(channel) },
  }
  const first = registerLauncherOwnedIpcHandlers(ipc, [['first', () => {}], ['second', () => {}]])
  const other = registerLauncherOwnedIpcHandlers(ipc, [['other', () => {}]])
  assert.throws(first, error => { assert.deepEqual(causes(error), [...failures.values()]); return true })
  assert.deepEqual(removed, ['first', 'second']); assert.deepEqual([...handlers.keys()], ['other'])
  first(); assert.equal(removed.length, 2)
  other(); assert.deepEqual(removed, ['first', 'second', 'other']); assert.equal(handlers.size, 0)
})

test('failed registration rolls back every acquired handler and preserves the original and cleanup causes', () => {
  const registration = Error('registration failure'), first = Error('first cleanup'), second = Error('second cleanup')
  const handlers = new Map<string, LauncherIpcHandler>(), removed: string[] = []
  let fail = true
  const ipc = {
    handle: (channel: string, handler: LauncherIpcHandler) => { if (channel === 'third') throw registration; handlers.set(channel, handler) },
    removeHandler: (channel: string) => { removed.push(channel); handlers.delete(channel); if (fail) throw channel === 'first' ? first : second },
  }
  assert.throws(() => registerLauncherOwnedIpcHandlers(ipc, [['first', () => {}], ['second', () => {}], ['third', () => {}]]), error => {
    assert.deepEqual(causes(error), [registration, second, first]); return true
  })
  assert.deepEqual(removed, ['second', 'first']); assert.equal(handlers.size, 0)
  fail = false
  const dispose = registerLauncherOwnedIpcHandlers(ipc, [['first', () => {}]])
  dispose(); assert.equal(handlers.size, 0)
})
