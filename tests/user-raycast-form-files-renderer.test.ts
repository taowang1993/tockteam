import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { test } from 'node:test'
import { createUserRaycastView } from '../src/user-raycast-renderer.ts'
import type { LauncherPreloadBridge } from '../src/launcher-preload-bridge.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { createUserRaycastMediaQueries } from './fixtures/user-raycast-media-queries.ts'

const { JSDOM } = createRequire(new URL('../plugins/tocktutor/packages/tockteam-tocktutor-workbench/package.json', import.meta.url))('jsdom')
const flush = () => new Promise(resolve => setImmediate(resolve))

test('a file field chooses through one owned request, renders only names and retains its input through acknowledgement', async t => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>'), document = dom.window.document as Document
  let listener: (message: UserRaycastMessage) => void = () => {}, release: (() => void) | undefined, revision = -1, closes = 0
  const events: any[] = []
  const bridge = { userRaycastState: async () => ({ installed: true, enabled: true, digest: 'a'.repeat(64), hasPrevious: false }), onUserRaycastView: (callback: typeof listener) => { listener = callback; return () => {} }, userRaycastClose: async () => { closes++ }, userRaycastEvent: async (event: any) => { events.push(event); if (event.kind === 'fileRequested') await new Promise<void>(resolve => { release = resolve }) } } as unknown as LauncherPreloadBridge
  const view = createUserRaycastView(document, bridge, () => {}); document.body.append(view.element); const media = createUserRaycastMediaQueries(document); t.after(() => { view.dispose(); dom.window.close() }); await flush()
  const emit = (names: string[]) => listener({ type: revision < 0 ? 'ready' : 'patch', extensionId: 'file-fixture', sessionId: 'file-session', revision: ++revision, root: { type: 'root', props: {}, children: [{ type: 'raycast-form', props: { formId: 'files-form' }, children: [
    { type: 'raycast-text-field', props: { fieldKind: 'file', fieldEventId: 'files-1', id: 'attachments', title: 'Attachments', value: null, fileNames: JSON.stringify(names), canChooseFiles: true, canChooseDirectories: false, showHiddenFiles: false, allowMultipleSelection: true, focusRequest: 0 }, children: [] },
  ] }] } })
  emit(['Old.md']); await flush()
  const input = document.querySelector<HTMLButtonElement>('button[aria-label="Attachments"]')!
  assert.ok(input, 'A FilePicker must be a labeled native button, not an editable path input'); assert.equal(input.type, 'button')
  assert.match(view.element.textContent!, /Old\.md/); input.focus(); await flush()
  assert.equal(events.find(event => event.kind === 'fieldFocused')?.value, null, 'Focus carries no private selected paths')
  const backspace = new dom.window.KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true }); input.dispatchEvent(backspace); await flush(); assert.equal(closes, 0, 'Backspace in a Form control must not leave the command')
  input.click(); await flush(); assert.equal(input.disabled, true); assert.equal(input.getAttribute('aria-busy'), 'true'); assert.equal(input.textContent, 'Choosing Files…'); input.click(); await flush()
  const requests = events.filter(event => event.kind === 'fileRequested'); assert.equal(requests.length, 1)
  assert.deepEqual(Object.keys(requests[0]).sort(), ['eventId', 'kind', 'requestId', 'revision', 'sessionId'])
  assert.equal(requests[0].sessionId, 'file-session'); assert.equal(requests[0].eventId, 'files-1')
  emit(['New 李.md', '<img src=x>']); release!(); await flush()
  assert.equal(document.querySelector('button[aria-label="Attachments"]'), input); assert.equal(input.disabled, false); assert.equal(input.getAttribute('aria-busy'), 'false'); assert.equal(input.textContent, 'Choose Files'); assert.equal(document.activeElement, input, 'Acknowledgement preserves the current control and DOM focus')
  assert.match(view.element.textContent!, /New 李\.md/); assert.match(view.element.textContent!, /<img src=x>/); assert.equal(media.querySelector('img'), null)
  emit([]); await flush(); assert.match(view.element.textContent!, /No Files Selected/)
  input.click(); await flush(); const outside = document.createElement('button'); outside.textContent = 'Other Control'; document.body.append(outside); outside.focus(); release!(); await flush(); assert.equal(document.activeElement, outside, 'Selection completion must not steal an intentional new focus')
  view.dispose(); const count = events.length; input.click(); await flush(); assert.equal(events.length, count)
})
