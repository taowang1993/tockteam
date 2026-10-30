import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLauncherCommandVisibilityStore, snapshotLauncherExcludedItems } from '../src/launcher-command-visibility-store.ts'

const request = { id: 'legacy', digest: 'a'.repeat(64), command: 'run', visible: false, previousVisible: true }

test('a queued visibility edit preserves a newer settings snapshot', async () => {
  let saved = ['other:old'], writes = 0, changes = 0
  const gate = Promise.withResolvers<void>()
  const store = createLauncherCommandVisibilityStore({
    getSetting: <T>() => saved as T,
    updateSetting: async (_key, value) => { writes++; saved = value as string[] },
  }, { run: async operation => { await gate.promise; await operation() }, signal: () => new AbortController().signal, changed: () => { changes++ } })
  const pending = store.write(request, () => true, store.read())
  saved = ['other:imported']
  const rejected = assert.rejects(pending, /visibility changed/i)
  gate.resolve(); await rejected
  assert.deepEqual(store.read(), ['other:imported'])
  assert.equal(writes, 0)
  assert.equal(changes, 0)
})

test('visibility writes snapshot the request and retain unrelated exclusion keys', async () => {
  let saved = ['other:kept']
  const gate = Promise.withResolvers<void>(), input = { ...request }
  const store = createLauncherCommandVisibilityStore({ getSetting: <T>() => saved as T, updateSetting: async (_key, value) => { saved = value as string[] } },
    { run: async operation => { await gate.promise; await operation() }, signal: () => new AbortController().signal, changed: () => {} })
  const previous = [...saved]
  const pending = store.write(input, () => true, previous)
  input.command = 'another'; input.visible = true; previous.push('caller:changed')
  gate.resolve(); await pending
  assert.deepEqual(store.read(), ['other:kept', 'user-raycast:legacy:run'])
  await store.write({ ...request, visible: true, previousVisible: false }, () => true, store.read())
  assert.deepEqual(store.read(), ['other:kept'])
})

for (const mode of ['owner', 'signal'] as const) {
  test(`a retired ${mode} cannot start a queued visibility write`, async () => {
    const gate = Promise.withResolvers<void>(), signal = new AbortController()
    let current = true, writes = 0
    const store = createLauncherCommandVisibilityStore({ getSetting: <T>() => [] as T, updateSetting: async () => { writes++ } },
      { run: async operation => { await gate.promise; await operation() }, signal: () => signal.signal, changed: () => {} })
    const pending = store.write(request, () => current, [])
    if (mode === 'owner') current = false
    else signal.abort()
    const rejected = assert.rejects(pending, /editor changed/i)
    gate.resolve(); await rejected
    assert.equal(writes, 0)
  })
}

test('failed persistence synchronizes the actual settings without claiming a saved result', async () => {
  let saved: readonly string[] = [], observed: readonly string[] = [], committed = false
  const store = createLauncherCommandVisibilityStore({ getSetting: <T>() => saved as T,
    updateSetting: async (_key, value) => { if (committed) saved = value as string[]; throw Error('Storage operation failed') },
  }, { run: async operation => await operation(), signal: () => new AbortController().signal, changed: () => { observed = store.read() } })
  await assert.rejects(store.write(request, () => true, []), /Storage operation failed/u)
  assert.deepEqual(observed, [])
  committed = true
  await assert.rejects(store.write(request, () => true, []), /Storage operation failed/u)
  assert.deepEqual(observed, ['user-raycast:legacy:run'], 'A lost confirmation must synchronize the real saved value')
})

test('exclusion snapshots reject sparse or accessor arrays and oversized values without reading getters', () => {
  let invoked = 0
  const accessor: unknown[] = []
  Object.defineProperty(accessor, '0', { enumerable: true, get: () => { invoked++; return 'other' } })
  assert.equal(snapshotLauncherExcludedItems(accessor), undefined)
  assert.equal(invoked, 0)
  assert.equal(snapshotLauncherExcludedItems(Array(1)), undefined)
  assert.equal(snapshotLauncherExcludedItems(['line\nbreak']), undefined)
  assert.equal(snapshotLauncherExcludedItems(Array(50_001).fill('a')), undefined)
  assert.equal(snapshotLauncherExcludedItems(Array(1_000).fill('a'.repeat(512))), undefined)
  assert.ok(Object.isFrozen(snapshotLauncherExcludedItems(['other'])))
})

test('a mismatched prior visibility is rejected before queue admission', async () => {
  let runs = 0
  const store = createLauncherCommandVisibilityStore({ getSetting: <T>() => [] as T, updateSetting: async () => {} },
    { run: async operation => { runs++; await operation() }, signal: () => new AbortController().signal, changed: () => {} })
  await assert.rejects(store.write({ ...request, previousVisible: false }, () => true, []), /visibility changed/i)
  assert.equal(runs, 0)
})
