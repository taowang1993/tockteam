import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test, type TestContext } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastSelection, UserRaycastStatus } from '../src/user-raycast-contract.ts'
const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))
const digest = 'a'.repeat(64), targetDigest = 'b'.repeat(64), targetId = 'c'.repeat(64)
const first = { id: 'legacy', digest, enabled: true, installed: true, hasPrevious: false, extension: { extensionId: 'first-extension', command: 'run', title: 'First Extension', digest }, ownerOrAuthorName: 'First Author' }
const target = { ...first, id: targetId, digest: targetDigest, enabled: false, extension: { ...first.extension, extensionId: 'second-extension', title: 'Second Extension 李', digest: targetDigest }, ownerOrAuthorName: 'Second Author' }
async function fixture(t: TestContext, initial?: UserRaycastStatus) {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let state: UserRaycastStatus = initial ?? { digest, enabled: true, installed: true, hasPrevious: false, selectedId: first.id, installations: [first, target], launch: { digest, command: 'run', title: 'Primary Command', arguments: [{ name: 'query', type: 'text', placeholder: 'Primary Query', required: false }] } }
  let emit: (message: UserRaycastMessage) => void = () => {}, choose = async (_request: UserRaycastSelection) => {}, replyFailure: Error | undefined
  const selections: UserRaycastSelection[] = [], mutations: unknown[] = [], opens: unknown[] = []
  const bridge = { userRaycastState: async () => state,
    userRaycastSelect: async (request: UserRaycastSelection) => { selections.push(request); await choose(request); state = { ...state, selectedId: target.id, digest: target.digest, installed: target.installed, hasPrevious: target.hasPrevious, enabled: target.enabled, launch: { digest: target.digest, command: 'run', title: 'Second Command', arguments: [] } }; if (replyFailure) throw replyFailure; return state },
    userRaycastMutate: async (action: string, selection: UserRaycastSelection) => { mutations.push({ action, selection }); return state },
    userRaycastOpen: async (request: unknown) => { opens.push(request) }, userRaycastClose: async () => {},
    onUserRaycastView: (callback: typeof emit) => { emit = callback; return () => { emit = () => {} } },
  } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element)
  t.after(() => { view.dispose(); dom.window.close() }); await flush()
  const picker = () => document.querySelector<HTMLSelectElement>('select[aria-label="Installed Extension"]')
  const button = () => document.querySelector<HTMLButtonElement>('button[data-user-raycast-action="select-installation"]')
  return { dom, document, view, selections, mutations, opens, picker, button, state: () => state, choose: (callback: typeof choose) => { choose = callback }, failReply: (error: Error) => { replyFailure = error }, emit: (message: UserRaycastMessage) => emit(message) }
}

test('the installed-extension picker needs an explicit selection and never enables or runs a selected installation', async t => {
  const f = await fixture(t), picker = f.picker(); assert.ok(picker, 'The app has no installed-extension picker')
  assert.equal(picker.value, 'legacy'); assert.equal(picker.options.length, 2); assert.equal(f.button()!.disabled, true)
  assert.match(picker.options[1]!.textContent!, /Second Extension 李.*Second Author.*Disabled/)
  picker.value = targetId; picker.dispatchEvent(new f.dom.window.Event('change', { bubbles: true }))
  assert.deepEqual(f.selections, []); assert.equal(f.button()!.disabled, false)
  f.button()!.click(); await flush()
  assert.deepEqual(f.selections, [{ id: targetId, digest: targetDigest }]); assert.deepEqual(f.mutations, []); assert.deepEqual(f.opens, [])
  assert.equal(f.picker()!.value, targetId); assert.equal(f.document.querySelector('[data-user-raycast-action="open"]'), null)
  f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="enable"]')!.click(); await flush()
  assert.deepEqual(f.mutations, [{ action: 'enable', selection: { id: targetId, digest: targetDigest } }])
})

test('pending selection is single-flight and a failed switch preserves the primary argument draft and current selection', async t => {
  const f = await fixture(t), picker = f.picker(); assert.ok(picker)
  const draft = f.document.querySelector<HTMLInputElement>('input[aria-label="Primary Query"]')!; draft.value = 'Keep My Draft 李'; draft.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  const gate = Promise.withResolvers<void>(); f.choose(() => gate.promise)
  picker.value = targetId; picker.dispatchEvent(new f.dom.window.Event('change', { bubbles: true })); f.button()!.click()
  assert.equal(f.picker(), picker); assert.equal(picker.disabled, true); assert.equal(f.button()!.disabled, true); f.button()!.click(); assert.equal(f.selections.length, 1)
  gate.reject(new Error('Could not finish switching extensions.')); await flush()
  assert.equal(f.picker()!.value, 'legacy'); assert.equal(f.document.querySelector<HTMLInputElement>('input[aria-label="Primary Query"]')!.value, 'Keep My Draft 李')
  assert.ok(Array.from(f.document.querySelectorAll<HTMLElement>('[role="alert"]')).some(alert => !alert.hidden && /switching/.test(alert.textContent!))); assert.deepEqual(f.mutations, []); assert.deepEqual(f.opens, [])
})

test('a selection published before a failed reply retires the old view when refresh reveals another installation', async t => {
  const f = await fixture(t), root = (title: string) => ({ type: 'root' as const, props: {}, children: [{ type: 'raycast-list' as const, props: {}, children: [{ type: 'raycast-list-item' as const, props: { title }, children: [] }] }] })
  f.emit({ type: 'ready', extensionId: 'first-extension', sessionId: 'retired-source', revision: 0, root: root('Original Source Content') })
  assert.match(f.view.element.textContent!, /Original Source Content/)
  f.failReply(new Error('Selection details could not be read after publication.'))
  f.picker()!.value = targetId; f.picker()!.dispatchEvent(new f.dom.window.Event('change', { bubbles: true })); f.button()!.click(); await flush()
  assert.equal(f.picker()!.value, targetId); assert.doesNotMatch(f.view.element.textContent!, /Original Source Content/)
  f.emit({ type: 'ready', extensionId: 'first-extension', sessionId: 'retired-source', revision: 1, root: root('Late Retired Content') })
  assert.doesNotMatch(f.view.element.textContent!, /Original Source Content|Late Retired Content/)
  assert.deepEqual(f.mutations, []); assert.deepEqual(f.opens, [])
})

test('an empty legacy selection does not silently choose or enable another retained installation', async t => {
  const f = await fixture(t, { digest: '', enabled: false, installed: false, hasPrevious: false, selectedId: 'legacy', installations: [target] })
  assert.ok(f.picker()); assert.equal(f.picker()!.value, ''); assert.equal(f.button()!.disabled, true)
  assert.equal(f.picker()!.options[0]!.textContent, 'Select an Installed Extension')
  f.picker()!.value = targetId; f.picker()!.dispatchEvent(new f.dom.window.Event('change', { bubbles: true })); assert.equal(f.button()!.disabled, false)
  f.button()!.click(); await flush(); assert.deepEqual(f.selections, [{ id: targetId, digest: targetDigest }]); assert.deepEqual(f.mutations, []); assert.deepEqual(f.opens, [])
})

test('a failed switch from an empty legacy selection restores its visible placeholder and permits an explicit retry', async t => {
  const f = await fixture(t, { digest: '', enabled: false, installed: false, hasPrevious: false, selectedId: 'legacy', installations: [target] })
  f.choose(async () => { throw new Error('Could not finish switching extensions.') })
  f.picker()!.value = targetId; f.picker()!.dispatchEvent(new f.dom.window.Event('change', { bubbles: true })); f.button()!.click(); await flush()
  assert.equal(f.picker()!.selectedIndex, 0); assert.equal(f.picker()!.selectedOptions[0]!.textContent, 'Select an Installed Extension'); assert.equal(f.button()!.disabled, true)
  f.choose(async () => {})
  f.picker()!.value = targetId; f.picker()!.dispatchEvent(new f.dom.window.Event('change', { bubbles: true })); f.button()!.click(); await flush()
  assert.equal(f.picker()!.value, targetId); assert.equal(f.selections.length, 2); assert.deepEqual(f.mutations, []); assert.deepEqual(f.opens, [])
})

test('management and primary launch carry the rendered installation ID and digest', async t => {
  const f = await fixture(t)
  f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="open"]')!.click(); await flush()
  assert.deepEqual(f.opens, [{ installationId: 'legacy', digest, arguments: { query: '' } }])
  f.document.querySelector<HTMLButtonElement>('[data-user-raycast-action="disable"]')!.click(); await flush()
  assert.deepEqual(f.mutations, [{ action: 'disable', selection: { id: 'legacy', digest } }])
})

test('old session frames cannot repaint an independently selected extension after its source has been drained', async t => {
  const f = await fixture(t), picker = f.picker(); assert.ok(picker)
  f.emit({ type: 'ready', extensionId: 'first-extension', sessionId: 'retired-source', revision: 0, root: { type: 'root', props: {}, children: [{ type: 'raycast-list', props: {}, children: [{ type: 'raycast-list-item', props: { title: 'Original Source Content' }, children: [] }] }] } })
  assert.match(f.view.element.textContent!, /Original Source Content/)
  picker.value = targetId; picker.dispatchEvent(new f.dom.window.Event('change', { bubbles: true })); f.button()!.click(); await flush()
  f.emit({ type: 'ready', extensionId: 'first-extension', sessionId: 'retired-source', revision: 1, root: { type: 'root', props: {}, children: [{ type: 'raycast-list', props: {}, children: [{ type: 'raycast-list-item', props: { title: 'Late Retired Content' }, children: [] }] }] } })
  assert.doesNotMatch(f.view.element.textContent!, /Original Source Content|Late Retired Content/)
  assert.equal(f.picker()!.value, targetId); assert.deepEqual(f.opens, [])
})
