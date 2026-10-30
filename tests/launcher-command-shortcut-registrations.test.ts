import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLauncherCommandShortcutRegistrations } from '../src/launcher-command-shortcut-registrations.ts'

const first = { installationId: 'legacy', command: 'translate', accelerator: 'Command+Alt+T' }
const second = { installationId: 'a'.repeat(64), command: 'open', accelerator: 'Control+Alt+O' }
const tick = () => new Promise<void>(resolve => setImmediate(resolve))

function fixture(execute: Parameters<typeof createLauncherCommandShortcutRegistrations>[0]['execute']) {
  const rootCallback = () => {}, callbacks = new Map<string, () => void>([['Option+Space', rootCallback]])
  const registrations = createLauncherCommandShortcutRegistrations({
    globalShortcut: {
      isRegistered: accelerator => callbacks.has(accelerator),
      register: (accelerator, callback) => { if (callbacks.has(accelerator)) return false; callbacks.set(accelerator, callback); return true },
      unregister: accelerator => { callbacks.delete(accelerator) },
    }, execute,
  })
  return { callbacks, registrations, rootCallback }
}

test('a configured available shortcut registers and dispatches its immutable choice', async () => {
  const callbacks = new Map<string, () => void>(), runs: unknown[] = []
  const registrations = createLauncherCommandShortcutRegistrations({
    globalShortcut: {
      isRegistered: accelerator => callbacks.has(accelerator),
      register: (accelerator, callback) => { callbacks.set(accelerator, callback); return true },
      unregister: accelerator => { callbacks.delete(accelerator) },
    },
    execute: async (binding, isCurrent, signal) => {
      assert.equal(isCurrent(), true)
      assert.equal(signal.aborted, false)
      assert.equal(Object.isFrozen(binding), true)
      runs.push(binding)
    },
  })
  try {
    assert.deepEqual(registrations.synchronize([first], () => true), [{ ...first, status: 'registered' }])
    assert.equal(callbacks.has(first.accelerator), true)
    callbacks.get(first.accelerator)!()
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.deepEqual(runs, [first])
  } finally { await registrations.close() }
  assert.equal(callbacks.size, 0)
})

test('edits replace only the changed binding and retained callbacks cannot acquire a new command', async () => {
  const runs: string[] = [], f = fixture(async binding => { runs.push(binding.command) })
  try {
    const input = [{ ...first }, { ...second }]
    const states = f.registrations.synchronize(input, () => true)
    assert.equal(Object.isFrozen(states), true)
    assert.equal(states.every(Object.isFrozen), true)
    input[0]!.command = 'mutated-after-sync'
    const oldFirst = f.callbacks.get(first.accelerator)!, oldSecond = f.callbacks.get(second.accelerator)!
    f.registrations.synchronize([second, first], () => true)
    assert.equal(f.callbacks.get(first.accelerator), oldFirst)
    assert.equal(f.callbacks.get(second.accelerator), oldSecond)
    const edited = { ...first, command: 'replacement' }
    f.registrations.synchronize([edited, second], () => true)
    oldFirst()
    await tick()
    assert.deepEqual(runs, [])
    f.callbacks.get(first.accelerator)!()
    await tick()
    oldSecond()
    await tick()
    assert.deepEqual(runs, ['replacement', 'open'])
    f.registrations.synchronize([], () => true)
    oldFirst(); oldSecond()
    await tick()
    assert.deepEqual(runs, ['replacement', 'open'])
  } finally { await f.registrations.close() }
  assert.deepEqual([...f.callbacks], [['Option+Space', f.rootCallback]])
})

test('inactive choices remain configured and availability changes retire only their owned registrations', async () => {
  const runs: string[] = [], f = fixture(async binding => { runs.push(binding.command) })
  try {
    f.registrations.synchronize([first, second], () => true)
    const retired = f.callbacks.get(first.accelerator)!
    assert.deepEqual(f.registrations.synchronize([first, second], binding => binding.command !== first.command), [
      { ...first, status: 'inactive' }, { ...second, status: 'registered' },
    ])
    assert.equal(f.callbacks.has(first.accelerator), false)
    retired()
    await tick()
    assert.deepEqual(runs, [])
    f.registrations.synchronize([first, second], () => true)
    f.callbacks.get(first.accelerator)!()
    await tick()
    assert.deepEqual(runs, ['translate'])
  } finally { await f.registrations.close() }
})

test('one admitted dispatch coalesces repeated shortcuts and changing its binding aborts its owner', async () => {
  const gate = Promise.withResolvers<void>(), started = Promise.withResolvers<void>()
  const runs: string[] = []
  let activeSignal: AbortSignal | undefined, activeCurrent: (() => boolean) | undefined
  const f = fixture(async (binding, isCurrent, signal) => {
    runs.push(binding.command)
    if (runs.length === 1) { activeSignal = signal; activeCurrent = isCurrent; started.resolve(); await gate.promise }
  })
  try {
    f.registrations.synchronize([first, second], () => true)
    const retired = f.callbacks.get(first.accelerator)!
    retired(); retired(); f.callbacks.get(second.accelerator)!()
    await started.promise
    assert.deepEqual(runs, ['translate'])
    const replacement = { ...first, command: 'replacement' }
    f.registrations.synchronize([replacement, second], () => true)
    assert.equal(activeSignal?.aborted, true)
    assert.equal(activeCurrent?.(), false)
    f.callbacks.get(first.accelerator)!()
    await tick()
    assert.deepEqual(runs, ['translate'], 'the retired dispatch still owns its cleanup until its promise settles')
    gate.resolve()
    await tick()
    retired()
    f.callbacks.get(first.accelerator)!()
    await tick()
    assert.deepEqual(runs, ['translate', 'replacement'])
  } finally { gate.resolve(); await f.registrations.close() }
})

test('a callback retired before its queued dispatch starts cannot invoke the command owner', async () => {
  let runs = 0
  const f = fixture(async () => { runs++ })
  try {
    f.registrations.synchronize([first], () => true)
    f.callbacks.get(first.accelerator)!()
    f.registrations.synchronize([], () => true)
    await tick()
    assert.equal(runs, 0)
  } finally { await f.registrations.close() }
})

test('pause releases only owned keys and resume creates fresh callbacks without changing saved choices', async () => {
  let runs = 0
  const f = fixture(async () => { runs++ })
  try {
    const saved = [first, second]
    f.registrations.synchronize(saved, () => true)
    const retired = f.callbacks.get(first.accelerator)!
    f.registrations.setPaused(true)
    assert.deepEqual(f.registrations.states(), saved.map(binding => ({ ...binding, status: 'paused' })))
    assert.deepEqual([...f.callbacks], [['Option+Space', f.rootCallback]])
    retired()
    await tick()
    assert.equal(runs, 0)
    f.registrations.setPaused(false)
    assert.deepEqual(f.registrations.states(), saved.map(binding => ({ ...binding, status: 'registered' })))
    assert.notEqual(f.callbacks.get(first.accelerator), retired)
    assert.deepEqual(saved, [first, second])
  } finally { await f.registrations.close() }
})

test('close revokes keys immediately and awaits the cancelled admitted dispatch', async () => {
  const gate = Promise.withResolvers<void>(), started = Promise.withResolvers<void>()
  let signal: AbortSignal | undefined
  const f = fixture(async (_binding, _current, ownedSignal) => { signal = ownedSignal; started.resolve(); await gate.promise })
  try {
    f.registrations.synchronize([first], () => true)
    const retired = f.callbacks.get(first.accelerator)!
    retired()
    await started.promise
    let settled = false
    const closing = f.registrations.close()
    assert.equal(f.registrations.close(), closing)
    void closing.then(() => { settled = true })
    assert.equal(signal?.aborted, true)
    assert.deepEqual([...f.callbacks], [['Option+Space', f.rootCallback]])
    await tick()
    assert.equal(settled, false)
    retired()
    gate.resolve()
    await closing
    assert.deepEqual(f.registrations.states(), [])
    assert.throws(() => f.registrations.synchronize([first], () => true), /closed/i)
  } finally { gate.resolve(); await f.registrations.close() }
})

test('a pending input intent remains bound to its exact registration after dispatch and cannot revive after replacement', async () => {
  const f = fixture(async () => {})
  try {
    f.registrations.synchronize([first, second], () => true)
    const current = f.registrations.captureBinding(first)
    assert.equal(typeof current, 'function')
    f.callbacks.get(first.accelerator)!()
    await tick()
    assert.equal(current!(), true, 'a completed dispatch can leave a current form awaiting input')
    f.registrations.synchronize([second, first], () => true)
    assert.equal(current!(), true)
    f.registrations.synchronize([second], () => true)
    assert.equal(current!(), false)
    f.registrations.synchronize([first, second], () => true)
    assert.equal(current!(), false, 'readding the same spelling creates another registration owner')
    const fresh = f.registrations.captureBinding(first)!
    assert.equal(fresh(), true)
    f.registrations.setPaused(true)
    assert.equal(fresh(), false)
    f.registrations.setPaused(false)
    assert.equal(fresh(), false)
    assert.equal(f.registrations.captureBinding({ ...first, command: 'unregistered' }), undefined)
    assert.equal(f.registrations.captureBinding({ ...first, accelerator: 'cmd+alt+t' }), undefined)
  } finally { await f.registrations.close() }
})
