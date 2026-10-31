import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const id = 'a'.repeat(32)
const waitFor = async (predicate: () => boolean) => {
  const deadline = Date.now() + 2_000
  while (!predicate() && Date.now() < deadline) await new Promise(resolve => setImmediate(resolve))
  assert.ok(predicate(), 'Storage management did not settle')
}

test('recorded build files remain manageable while extensions are disabled and no extension is installed', async t => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  const calls: Array<{ mode: string; request: unknown }> = []
  let reads = 0
  const state = { installed: false, enabled: false, hasPrevious: false, digest: '' }
  const bridge = {
    userRaycastState: async () => { reads++; return state }, onUserRaycastView: () => () => {}, userRaycastClose: async () => {},
    userRaycastBuildStorageList: async (request: unknown) => { calls.push({ mode: 'list', request }); return {
      state: 'available', entries: [{ id, state: 'known', title: 'Fixture Build', command: 'run', createdAt: 1, activity: 'released' }], unknownEntries: 0, truncated: false,
    } },
    userRaycastBuildStorageMeasure: async (request: unknown) => { calls.push({ mode: 'measure', request }); return [{ id, state: 'measured', bytes: 1024, files: 2, directories: 1 }] },
    userRaycastBuildStorageRemove: async (request: unknown) => { calls.push({ mode: 'remove', request }); return { id, state: 'removed' } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element)
  t.after(() => { view.dispose(); dom.window.close() })
  await new Promise(resolve => setImmediate(resolve))
  const storage = view.element.querySelector<HTMLElement>('[aria-label="Build Storage"]')
  assert.ok(storage, 'Build Storage must be reachable outside the enabled-extension group')
  assert.equal(storage.hidden, false)
  assert.equal(calls.length, 0, 'Opening management must not silently scan or remove files')
  const input = view.element.querySelector<HTMLInputElement>('[aria-label="Public Extension"]')!
  input.value = 'unfinished-source-draft'
  const check = storage.querySelector<HTMLButtonElement>('[data-build-storage-action="check"]')!
  assert.equal(check.disabled, false); check.click()
  await waitFor(() => storage.textContent!.includes('Fixture Build') && storage.getAttribute('aria-busy') === 'false')
  assert.equal(storage.textContent!.includes(id), false)
  const measure = storage.querySelector<HTMLButtonElement>('[data-build-storage-action="measure"]')!
  measure.click()
  await waitFor(() => storage.textContent!.includes('1 KiB') && storage.getAttribute('aria-busy') === 'false')
  const remove = storage.querySelector<HTMLButtonElement>('[aria-label="Remove Build Files for Fixture Build"]')!
  assert.equal(remove.disabled, false); remove.click()
  assert.equal(calls.filter(call => call.mode === 'remove').length, 0)
  storage.querySelector<HTMLButtonElement>('[data-build-storage-action="cancel"]')!.click()
  assert.equal(calls.filter(call => call.mode === 'remove').length, 0)
  remove.click()
  storage.querySelector<HTMLButtonElement>('[data-build-storage-action="confirm"]')!.click()
  await waitFor(() => calls.some(call => call.mode === 'remove') && storage.getAttribute('aria-busy') === 'false')
  assert.deepEqual(calls, [{ mode: 'list', request: {} }, { mode: 'measure', request: { ids: [id] } }, { mode: 'remove', request: { id } }])
  assert.equal(input.value, 'unfinished-source-draft')
  assert.equal(reads, 1, 'Storage does not depend on another extension-state refresh')
  assert.equal(state.enabled, false); assert.equal(state.installed, false)
})
