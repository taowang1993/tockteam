import assert from 'node:assert/strict'
import { test } from 'node:test'
import { formatLauncherCommandSettingsRecoveryError, LauncherCommandSettingsRecoveryError, LAUNCHER_COMMAND_SETTINGS_RECOVERY_MESSAGE } from '../src/launcher-command-settings-retirement.ts'
import { registerUserRaycastIpcHandlers } from '../src/user-raycast-ipc.ts'
import { USER_RAYCAST_IPC } from '../src/user-raycast-contract.ts'

for (const mode of ['normal', 'retired-owner', 'failed-sink'] as const) {
  test(`${mode} recovery records Host diagnostics before sanitizing its IPC failure`, async () => {
    const handlers = new Map<string, (...args: any[]) => unknown>(), diagnostics: string[] = []
    const digest = 'a'.repeat(64), state = { installed: true, enabled: false, hasPrevious: false, digest, selectedId: 'legacy',
      installations: [{ id: 'legacy', digest, installed: true, enabled: false, hasPrevious: false, extension: { command: 'run', digest, extensionId: 'fixture', title: 'Fixture' } }] }
    let current = true
    const failure = new LauncherCommandSettingsRecoveryError([Error('/private/removal-cause'), new AggregateError([Error('/private/recovery-write'), Error('/private/notification-cause')], 'Recovery failed')])
    const dispose = registerUserRaycastIpcHandlers({
      guard: { assert() { if (!current) throw Error('Owner denied'); return { role: 'launcher', webContentsId: 42 } } } as any,
      ipcMain: { handle: (name: string, handler: (...args: any[]) => unknown) => { handlers.set(name, handler) }, removeHandler: (name: string) => { handlers.delete(name) } } as any,
      getState: () => state, choose: async () => undefined, sourcePrepare: async () => { throw Error('Unexpected source preparation') },
      sourceBuild: async () => state, approve: async () => state,
      mutate: async () => { if (mode === 'retired-owner') current = false; throw failure },
      reportCommandSettingsError: error => { assert.equal(error, failure); diagnostics.push(formatLauncherCommandSettingsRecoveryError(error)); if (mode === 'failed-sink') throw Error('/private/sink-cause') },
      open: async () => {}, send: () => {}, close: async () => {},
    })
    try {
      await assert.rejects(async () => await handlers.get(USER_RAYCAST_IPC.mutate)!({}, { action: 'remove', id: 'legacy', digest }), error => {
        assert.ok(error instanceof Error)
        assert.equal(error.message, mode === 'retired-owner' ? 'Owner denied' : LAUNCHER_COMMAND_SETTINGS_RECOVERY_MESSAGE)
        assert.doesNotMatch(error.message, /private|removal-cause|recovery-write|notification-cause|sink-cause/u)
        return true
      })
      assert.equal(diagnostics.length, 1)
      assert.match(diagnostics[0]!, /private\/removal-cause/u)
      assert.match(diagnostics[0]!, /private\/recovery-write/u)
      assert.match(diagnostics[0]!, /private\/notification-cause/u)
    } finally { dispose() }
    assert.equal(handlers.size, 0)
  })
}

test('Host error formatting is bounded and avoids accessors, custom inspection and cycles', () => {
  let getters = 0
  const hostile = Object.defineProperties({}, {
    message: { get() { getters++; return 'Unexpected getter' } },
    cause: { get() { getters++; return null } },
    errors: { get() { getters++; return [] } },
    toString: { value() { getters++; return 'Unexpected conversion' } },
    [Symbol.for('nodejs.util.inspect.custom')]: { value() { getters++; return 'Unexpected inspection' } },
  })
  const cycle = new AggregateError([], 'Cycle\nWith\tControls')
  cycle.errors.push(cycle)
  const error = new LauncherCommandSettingsRecoveryError([hostile, cycle, ...Array(10_000).fill(Error('Long'.repeat(10_000)))])
  const line = formatLauncherCommandSettingsRecoveryError(error)
  assert.equal(getters, 0)
  assert.ok(line.length <= 4096)
  assert.doesNotMatch(line, /[\u0000-\u001f\u007f-\u009f]/u)
  assert.match(line, /Repeated error/u)
  assert.match(line, /Unspecified error/u)
})

test('Host diagnostics retain nested causes and tolerate unreadable error descriptors', () => {
  const unreadable = new Proxy({}, { getOwnPropertyDescriptor() { throw Error('Unavailable descriptor') } })
  const underlying = Error('Top-level storage failure', { cause: Error('Underlying storage failure') })
  const line = formatLauncherCommandSettingsRecoveryError(new LauncherCommandSettingsRecoveryError([underlying, unreadable, 'Primitive rejection']))
  assert.match(line, /Underlying storage failure/u)
  assert.match(line, /Unreadable error/u)
  assert.match(line, /Primitive rejection/u)
})

test('unreadable descriptors cannot exceed the Host diagnostic record limit', () => {
  const errors = Array.from({ length: 8 }, (_, index) => new Proxy(Error(`Child ${index}`), {
    getOwnPropertyDescriptor(target, key) {
      if (key === 'cause') throw Error('Unavailable descriptor')
      return Reflect.getOwnPropertyDescriptor(target, key)
    },
  }))
  const line = formatLauncherCommandSettingsRecoveryError(new LauncherCommandSettingsRecoveryError(errors))
  assert.ok(line.split(' | ').length <= 8, 'An unreadable diagnostic must share the same eight-record bound')
})
