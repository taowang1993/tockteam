import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LAUNCHER_COMMAND_SHORTCUT_SETTING, type LauncherCommandShortcut } from '../src/launcher-command-shortcuts.ts'
import { createLauncherCommandShortcutStore } from '../src/launcher-command-shortcut-store.ts'

const first: LauncherCommandShortcut = { installationId: 'legacy', command: 'translate', accelerator: 'Command+Alt+T' }
const second: LauncherCommandShortcut = { installationId: 'a'.repeat(64), command: 'open', accelerator: 'Control+Shift+O' }
const third: LauncherCommandShortcut = { installationId: 'legacy', command: 'run', accelerator: 'Command+Shift+R' }

function fixture(initial: readonly LauncherCommandShortcut[] = []) {
  let saved: unknown = initial
  let writes = 0, changes = 0, queueCalls = 0, beforeWrite: (() => void) | undefined
  const store = createLauncherCommandShortcutStore({
    getSetting: <T>(key: string, fallback: T) => key === LAUNCHER_COMMAND_SHORTCUT_SETTING ? saved as T : fallback,
    updateSetting: async (key: string, value: unknown) => {
      assert.equal(key, LAUNCHER_COMMAND_SHORTCUT_SETTING)
      writes++
      beforeWrite?.()
      saved = value
    },
  }, {
    run: async operation => { queueCalls++; await operation() },
    signal: () => new AbortController().signal,
    changed: () => { changes++ },
  })
  return {
    store,
    counts: () => ({ writes, changes, queueCalls }),
    setSaved: (value: unknown) => { saved = value },
    setBeforeWrite: (callback: (() => void) | undefined) => { beforeWrite = callback },
  }
}

test('a queued write snapshots the complete next and prior shortcut rosters', async () => {
  const f = fixture([first])
  let release!: () => void
  let entered!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  const started = new Promise<void>(resolve => { entered = resolve })
  const store = createLauncherCommandShortcutStore({
    getSetting: <T>(key: string, fallback: T) => key === LAUNCHER_COMMAND_SHORTCUT_SETTING ? f.store.read() as T : fallback,
    updateSetting: async (key: string, value: unknown) => { assert.equal(key, LAUNCHER_COMMAND_SHORTCUT_SETTING); f.setSaved(value) },
  }, {
    run: async operation => { entered(); await gate; await operation() },
    signal: () => new AbortController().signal, changed: () => {},
  })
  const next = [{ ...second }], previous = [{ ...first }]
  const pending = store.write(next, () => true, previous)
  await started
  next[0]!.accelerator = 'Command+Shift+Q'
  previous[0]!.command = 'other'
  release()
  await pending
  assert.deepEqual(store.read(), [second])
})

test('a stale full prior roster rejects before writing or publishing changed settings', async () => {
  const imported = [third]
  const f = fixture(imported)
  await assert.rejects(f.store.write([second], () => true, [first]), /changed|reload/i)
  assert.deepEqual(f.counts(), { writes: 0, changes: 0, queueCalls: 1 })
  assert.deepEqual(f.store.read(), imported)
})

test('invalid, duplicate, and reserved bindings are rejected before entering the settings queue', async () => {
  const f = fixture()
  const cases: readonly LauncherCommandShortcut[][] = [
    [{ ...first, accelerator: 'Alt+Space' }],
    [first, { ...second, accelerator: first.accelerator }],
    [first, { ...first, accelerator: 'Command+Alt+Y' }],
    [{ ...first, accelerator: 'Command++K' }],
  ]
  for (const candidate of cases) await assert.rejects(f.store.write(candidate, () => true, []), /invalid|shortcut/i)
  assert.deepEqual(f.counts(), { writes: 0, changes: 0, queueCalls: 0 })
})

test('retired owner or aborted signal before queued dispatch causes no write', async () => {
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  let ownerCurrent = true
  const controller = new AbortController()
  let writes = 0, changes = 0
  const store = createLauncherCommandShortcutStore({
    getSetting: <T>(_key: string, fallback: T) => fallback,
    updateSetting: async () => { writes++ },
  }, {
    run: async operation => { await gate; await operation() }, signal: () => controller.signal, changed: () => { changes++ },
  })
  const retired = store.write([first], () => ownerCurrent, [])
  ownerCurrent = false
  release()
  await assert.rejects(retired, /editor changed/i)
  assert.deepEqual({ writes, changes }, { writes: 0, changes: 0 })

  ownerCurrent = true
  const aborted = new AbortController()
  const abortingStore = createLauncherCommandShortcutStore({
    getSetting: <T>(_key: string, fallback: T) => fallback,
    updateSetting: async () => { writes++ },
  }, {
    run: async operation => await operation(), signal: () => aborted.signal, changed: () => { changes++ },
  })
  aborted.abort()
  await assert.rejects(abortingStore.write([first], () => true, []), /editor changed/i)
  assert.deepEqual({ writes, changes }, { writes: 0, changes: 0 })
})

test('lost ownership after persistence reports uncertainty but retains the durable choice', async () => {
  const f = fixture([])
  let ownerCurrent = true
  f.setBeforeWrite(() => { ownerCurrent = false })
  await assert.rejects(f.store.write([first], () => ownerCurrent, []), /editor changed/i)
  assert.deepEqual(f.store.read(), [first])
  assert.deepEqual(f.counts(), { writes: 1, changes: 1, queueCalls: 1 })
})

test('failed persistence calls changed and preserves prior bindings; clearing one retains the rest', async () => {
  const initial = [first, second]
  let saved: unknown = initial, writes = 0, changes = 0, fail = true
  const store = createLauncherCommandShortcutStore({
    getSetting: <T>(_key: string, fallback: T) => saved as T ?? fallback,
    updateSetting: async (_key: string, value: unknown) => { writes++; if (fail) throw Error('Storage unavailable'); saved = value },
  }, { run: async operation => await operation(), signal: () => new AbortController().signal, changed: () => { changes++ } })
  await assert.rejects(store.write([second], () => true, initial), /storage unavailable/i)
  assert.deepEqual(store.read(), initial)
  assert.deepEqual({ writes, changes }, { writes: 1, changes: 1 })
  fail = false
  await store.write([second], () => true, initial)
  assert.deepEqual(store.read(), [second])
  assert.deepEqual({ writes, changes }, { writes: 2, changes: 2 })
})
