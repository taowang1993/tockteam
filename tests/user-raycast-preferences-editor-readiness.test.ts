import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test, type TestContext } from 'node:test'
import { createUserRaycastPreferencesEditor } from '../src/launcher-user-raycast-preferences.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const request = { id: 'legacy', digest: 'a'.repeat(64), command: 'run' }
const view = { ...request, revision: null, definitions: [{ name: 'query', kind: 'textfield', required: false, options: [] }], values: { query: 'saved' }, passwords: [], missingRequired: [], invalidSaved: [] }
function fixture(t: TestContext, get: () => Promise<unknown>) {
  const dom = new JSDOM('<!doctype html><body></body>'), document = dom.window.document as Document
  const editor = createUserRaycastPreferencesEditor(document, { userRaycastPreferencesGet: get } as unknown as LauncherPreloadBridge, { busy: () => {}, saved: () => {}, closed: () => {} })
  document.body.append(editor.element)
  t.after(() => { editor.dispose(); dom.window.close() })
  return { editor, document, dom }
}

test('settings report loaded success only after their exact response has been drawn', async t => {
  const gate = Promise.withResolvers<unknown>(), f = fixture(t, () => gate.promise)
  const opening = f.editor.open(request), repeated = f.editor.open(request)
  let repeatedDone = false; void repeated.then(() => { repeatedDone = true })
  await Promise.resolve()
  assert.equal(repeatedDone, false, 'Repeated opens must wait for the actual form load')
  gate.resolve(view)
  assert.equal(await opening, true); assert.equal(await repeated, true)
  const field = f.document.querySelector<HTMLInputElement>('[data-preference-name="query"]')!
  assert.equal(field.value, 'saved')
  field.value = 'draft'; field.dispatchEvent(new f.dom.window.Event('input', { bubbles: true }))
  assert.equal(await f.editor.open(request), true); assert.equal(field.value, 'draft')
})

test('failed and closed loads cannot acknowledge a shown settings form', async t => {
  const f = fixture(t, async () => { throw Error('Private read failed') })
  assert.equal(await f.editor.open(request), false)
  assert.match(f.document.querySelector('[role="alert"]')!.textContent!, /could not be loaded/)
  const gate = Promise.withResolvers<unknown>(), g = fixture(t, () => gate.promise)
  const opening = g.editor.open(request)
  g.editor.close(); gate.resolve(view)
  assert.equal(await opening, false); assert.equal(g.editor.opened, false)
  assert.equal(g.document.querySelector('[data-preference-name]'), null)
})
