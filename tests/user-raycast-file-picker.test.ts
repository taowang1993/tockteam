import assert from 'node:assert/strict'
import { test } from 'node:test'
import { requestUserRaycastFileSelection } from '../src/user-raycast-file-picker.ts'

const signal = () => new AbortController().signal

test('the file Host maps only finite flags and copies the bounded private result', async () => {
  const selected = ['/private/fixture-only/Étude 李.md'], calls: unknown[] = []
  const paths = await requestUserRaycastFileSelection({ canChooseFiles: false, canChooseDirectories: true, allowMultipleSelection: false }, { signal: signal(), isCurrent: () => true, choose: async options => { calls.push(options); return { canceled: false, filePaths: selected } } })
  assert.deepEqual(calls, [{ title: 'Choose Folders', properties: ['openDirectory', 'dontAddToRecent'] }]); assert.deepEqual(paths, selected); assert.equal(Object.isFrozen(paths), true)
  selected[0] = '/private/provider-changed.md'; assert.equal(paths![0], '/private/fixture-only/Étude 李.md')
  const options: unknown[] = []
  for (const flags of [{}, { canChooseFiles: true, canChooseDirectories: true, showHiddenFiles: true }, { canChooseFiles: false, canChooseDirectories: false }]) assert.equal(await requestUserRaycastFileSelection(flags, { signal: signal(), isCurrent: () => true, choose: async option => { options.push(option); return { canceled: true, filePaths: [] } } }), null)
  assert.deepEqual(options, [{ title: 'Choose Files', properties: ['openFile', 'multiSelections', 'dontAddToRecent'] }, { title: 'Choose Files or Folders', properties: ['openFile', 'openDirectory', 'showHiddenFiles', 'multiSelections', 'dontAddToRecent'] }])
})

test('invalid values and callback accessors fail without truncation, coercion or path disclosure', async () => {
  let reads = 0, calls = 0
  const accessor = Object.defineProperty({ filePaths: [] }, 'canceled', { enumerable: true, get() { reads++; return false } })
  for (const result of [null, [], {}, accessor, { canceled: false, filePaths: ['relative'] }, { canceled: false, filePaths: ['/a', '/b'] }, { canceled: false, filePaths: Array(1) }, { canceled: false, filePaths: ['/a\0b'] }, { canceled: false, filePaths: ['/' + '字'.repeat(1366)] }]) await assert.rejects(requestUserRaycastFileSelection({ allowMultipleSelection: false }, { signal: signal(), isCurrent: () => true, choose: async () => { calls++; return result } }), /Invalid|oversized/)
  assert.equal(reads, 0)
  const before = calls
  for (const options of [null, { filters: [] }, { canChooseFiles: 'true' }]) await assert.rejects(requestUserRaycastFileSelection(options, { signal: signal(), isCurrent: () => true, choose: async () => { calls++; return {} } }), /Invalid file picker options/)
  assert.equal(calls, before)
})

test('aborted and retired file selections cannot publish late paths or open a stale dialog', async () => {
  let calls = 0
  const aborted = new AbortController(); aborted.abort()
  for (const deps of [{ signal: aborted.signal, isCurrent: () => true }, { signal: signal(), isCurrent: () => false }]) await assert.rejects(requestUserRaycastFileSelection({}, { ...deps, choose: async () => { calls++; return {} } }), /unavailable/)
  assert.equal(calls, 0)
  const controller = new AbortController(), started = Promise.withResolvers<void>(), result = Promise.withResolvers<unknown>()
  const pending = requestUserRaycastFileSelection({}, { signal: controller.signal, isCurrent: () => true, choose: async () => { started.resolve(); return result.promise } })
  await started.promise; controller.abort(); await assert.rejects(pending, /cancelled/); result.resolve({ canceled: false, filePaths: ['/private/late.md'] }); await new Promise(resolve => setImmediate(resolve))
  let current = true
  await assert.rejects(requestUserRaycastFileSelection({}, { signal: signal(), isCurrent: () => current, choose: async () => { current = false; return { canceled: false, filePaths: ['/private/retired.md'] } } }), /unavailable/)
})
