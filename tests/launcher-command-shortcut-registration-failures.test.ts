import assert from 'node:assert/strict'
import test from 'node:test'
import { createLauncherCommandShortcutRegistrations } from '../src/launcher-command-shortcut-registrations.ts'

const first = { installationId: 'legacy', command: 'translate', accelerator: 'Command+Alt+T' }
const second = { installationId: 'a'.repeat(64), command: 'open', accelerator: 'Control+Shift+O' }
const settle = async () => await new Promise<void>(resolve => setImmediate(resolve))

test('a false registration stays unavailable and never unregisters an unowned accelerator', async () => {
  const calls: string[] = [], callbacks = new Map<string, () => void>(), errors: unknown[] = []
  const registrations = createLauncherCommandShortcutRegistrations({
    globalShortcut: {
      isRegistered: key => { calls.push(`check:${key}`); return false },
      register: key => { calls.push(`register:${key}`); return false },
      unregister: key => { calls.push(`unregister:${key}`); callbacks.delete(key) },
    },
    execute: async () => { calls.push('execute') }, onError: error => errors.push(error),
  })
  try {
    assert.deepEqual(registrations.synchronize([first], () => true), [{ ...first, status: 'unavailable' }])
    await registrations.close()
    assert.deepEqual(calls, [`check:${first.accelerator}`, `register:${first.accelerator}`])
    assert.deepEqual(errors, [])
    assert.equal(callbacks.size, 0)
  } finally { await registrations.close().catch(() => {}) }
})

test('an accelerator already registered by this app is left untouched and cannot dispatch', async () => {
  let attemptedRegistration = 0, attemptedUnregistration = 0, executions = 0
  const existing = new Map([[first.accelerator, () => { executions++ }]])
  const registrations = createLauncherCommandShortcutRegistrations({
    globalShortcut: {
      isRegistered: key => existing.has(key),
      register: () => { attemptedRegistration++; return true },
      unregister: key => { attemptedUnregistration++; existing.delete(key) },
    },
    execute: async () => { executions++ },
  })
  try {
    assert.equal(registrations.synchronize([first], () => true)[0]?.status, 'unavailable')
    existing.get(first.accelerator)!()
    await settle()
    await registrations.close()
    assert.equal(attemptedRegistration, 0)
    assert.equal(attemptedUnregistration, 0)
    assert.equal(executions, 1, 'only the fake preexisting callback ran; this owner dispatched nothing')
  } finally { await registrations.close().catch(() => {}) }
})

test('thrown registration checks are reported safely and never expose a live callback', async () => {
  const errors: unknown[] = [], callbacks: Array<() => void> = []
  let mode: 'check' | 'register' = 'check', executions = 0
  const registrations = createLauncherCommandShortcutRegistrations({
    globalShortcut: {
      isRegistered: () => { if (mode === 'check') throw Error('check failed'); return false },
      register: (_key, callback) => { callbacks.push(callback); throw Error('register failed') },
      unregister: () => { throw Error('must not unregister') },
    },
    execute: async () => { executions++ },
    onError: error => { errors.push(error); throw Error('diagnostic failed') },
  })
  try {
    assert.equal(registrations.synchronize([first], () => true)[0]?.status, 'unavailable')
    mode = 'register'
    assert.equal(registrations.synchronize([first], () => true)[0]?.status, 'unavailable')
    callbacks[0]?.()
    callbacks[1]?.()
    await settle()
    assert.equal(executions, 0)
    assert.equal(errors.length, 2)
    assert.match((errors[0] as Error).message, /check failed/u)
    assert.match((errors[1] as Error).message, /register failed/u)
  } finally { await registrations.close().catch(() => {}) }
})

test('availability failures keep choices inactive and a later sync can register them', async () => {
  const active = new Map<string, () => void>(), errors: unknown[] = []
  let executions = 0
  const registrations = createLauncherCommandShortcutRegistrations({
    globalShortcut: {
      isRegistered: key => active.has(key),
      register: (key, callback) => { active.set(key, callback); return true },
      unregister: key => { active.delete(key) },
    },
    execute: async () => { executions++ }, onError: error => errors.push(error),
  })
  try {
    assert.equal(registrations.synchronize([first, second], binding => binding.command === 'translate' ? false : (() => { throw Error('not current') })())[0]?.status, 'inactive')
    assert.equal(registrations.states()[1]?.status, 'inactive')
    assert.equal(active.size, 0)
    assert.deepEqual(registrations.synchronize([first], () => true), [{ ...first, status: 'registered' }])
    active.get(first.accelerator)!(); await settle()
    assert.equal(executions, 1)
    assert.deepEqual(errors, [])
  } finally { await registrations.close() }
})

test('failed unregistration revokes callbacks immediately and close can retry cleanup', async () => {
  const callbacks = new Map<string, () => void>(), touched: string[] = [], errors: unknown[] = []
  let failUnregister = true, executions = 0
  const registrations = createLauncherCommandShortcutRegistrations({
    globalShortcut: {
      isRegistered: key => callbacks.has(key),
      register: (key, callback) => { callbacks.set(key, callback); return true },
      unregister: key => { touched.push(key); if (failUnregister) throw Error('unregister failed'); callbacks.delete(key) },
    },
    execute: async () => { executions++ }, onError: error => errors.push(error),
  })
  assert.equal(registrations.synchronize([first], () => true)[0]?.status, 'registered')
  const captured = callbacks.get(first.accelerator)!
  await assert.rejects(registrations.close(), /unregister failed/u)
  captured(); await settle()
  assert.equal(executions, 0, 'a captured callback is retired before cleanup is attempted')
  failUnregister = false
  await registrations.close()
  assert.equal(callbacks.has(first.accelerator), false)
  assert.deepEqual(touched, [first.accelerator, first.accelerator])
  assert.deepEqual(errors, [])
})

test('invalid snapshots retire callbacks without dispatching or persisting choices', async () => {
  const callbacks = new Map<string, () => void>()
  let executions = 0
  const registrations = createLauncherCommandShortcutRegistrations({
    globalShortcut: {
      isRegistered: key => callbacks.has(key),
      register: (key, callback) => { callbacks.set(key, callback); return true },
      unregister: key => { callbacks.delete(key) },
    },
    execute: async () => { executions++ },
  })
  try {
    registrations.synchronize([first], () => true)
    const oldCallback = callbacks.get(first.accelerator)!
    assert.throws(() => registrations.synchronize([{ ...first, accelerator: 'Option+Space' }], () => true), /Invalid command shortcuts/u)
    oldCallback(); await settle()
    assert.deepEqual(registrations.states(), [])
    assert.equal(executions, 0)
  } finally { await registrations.close() }
})

test('pause makes captured callbacks inert through unregister failure and retries cleanup', async () => {
  const callbacks = new Map<string, () => void>()
  let fail = true, executions = 0, unregisters = 0
  const registrations = createLauncherCommandShortcutRegistrations({
    globalShortcut: {
      isRegistered: key => callbacks.has(key),
      register: (key, callback) => { callbacks.set(key, callback); return true },
      unregister: key => { unregisters++; if (fail) throw Error('temporary failure'); callbacks.delete(key) },
    },
    execute: async () => { executions++ },
  })
  try {
    registrations.synchronize([first], () => true)
    const captured = callbacks.get(first.accelerator)!
    assert.throws(() => registrations.setPaused(true), /temporary failure/u)
    assert.equal(registrations.states()[0]?.status, 'paused')
    captured(); await settle()
    assert.equal(executions, 0)
    fail = false
    registrations.setPaused(true)
    assert.equal(callbacks.has(first.accelerator), false)
    registrations.setPaused(false)
    assert.equal(registrations.states()[0]?.status, 'registered')
  } finally { await registrations.close() }
  assert.equal(unregisters, 3)
})

test('synchronous register callbacks wait for success and closing cannot be undone', async () => {
  let savedCallback: (() => void) | undefined, executions = 0, registrationsCount = 0, unregisters = 0
  const registrations = createLauncherCommandShortcutRegistrations({
    globalShortcut: {
      isRegistered: () => false,
      register: (_key, callback) => { registrationsCount++; savedCallback = callback; callback(); return true },
      unregister: () => { unregisters++ },
    },
    execute: async () => { executions++ },
  })
  registrations.synchronize([first], () => true)
  await settle()
  assert.equal(executions, 0)
  await registrations.close()
  savedCallback?.()
  registrations.setPaused(false)
  assert.throws(() => registrations.synchronize([first], () => true), /closed/u)
  await registrations.close()
  assert.equal(executions, 0)
  assert.equal(registrationsCount, 1)
  assert.equal(unregisters, 1)
})
