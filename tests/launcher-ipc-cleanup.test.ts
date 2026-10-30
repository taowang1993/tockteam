import assert from 'node:assert/strict'
import { test } from 'node:test'
import { registerLauncherOwnedIpcHandlers, type LauncherIpcHandler } from '../src/launcher-window-ipc.ts'

const causes = (error: unknown): unknown[] => error instanceof AggregateError ? error.errors.flatMap(causes) : [error]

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
