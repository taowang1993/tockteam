import assert from 'node:assert/strict'
import test from 'node:test'
// @ts-expect-error First-party JavaScript proof helper has no declaration file.
import { detailLinkFixture } from '../scripts/user-raycast-detail-link-proof.mjs'
const base = { type: 'root', props: {}, children: [{ type: 'raycast-detail', props: { markdown: '# Body' }, children: [{ type: 'raycast-detail-metadata', props: {}, children: [{ type: 'raycast-detail-link', props: { title: 'Website', text: 'Website', actionEventId: 'action-0' }, children: [] }] }] }] }
function scene() {
  let bridge: any; const messages: any[] = [], window: any = {}, document = { querySelector: () => ({ append() {} }), body: { dataset: {} } }
  const createView = (_document: unknown, current: any) => { bridge = current; current.onUserRaycastView((message: unknown) => messages.push(message)); return { element: {}, dispose() {} } }
  const fixture = detailLinkFixture(base).replace("import { createUserRaycastView } from './src/user-raycast-renderer.ts';", '')
  new Function('createUserRaycastView', 'window', 'document', fixture)(createView, window, document)
  return { bridge, proof: window.detailLinkProof, messages, document }
}
test('the Link component fixture keeps pending outcomes on their originating frame and executes no native adapter', async () => {
  const s = scene(); await s.bridge.userRaycastOpen(); const event = { kind: 'action', sessionId: 'fixture-session', revision: 0, eventId: 'action-0' }
  await s.bridge.userRaycastEvent(event); assert.equal(s.messages.length, 1); assert.deepEqual(s.proof.events, [event])
  await assert.rejects(s.bridge.userRaycastEvent(event), /duplicate/); s.proof.patch(); assert.equal(s.messages.at(-1).revision, 1)
  s.proof.complete(false); assert.deepEqual(s.messages.at(-1), { type: 'outcome', extensionId: 'detail-links', sessionId: 'fixture-session', revision: 0, eventId: 'action-0', succeeded: false, message: 'Fixture Browser Unavailable' })
  await assert.rejects(s.bridge.userRaycastEvent(event), /Stale/); assert.throws(() => s.proof.complete(true), /No pending Link/)
  assert.equal('openWebURL' in s.bridge, false); assert.equal('url' in s.proof.events[0], false)
  s.proof.dispose(); assert.equal(s.proof.disposed, true)
})
test('the Link component fixture distinguishes selected-row handles and returns to its standalone frame', async () => {
  const s = scene(); await s.bridge.userRaycastOpen(); s.proof.items(); const list = s.messages.at(-1).root.children[0]
  assert.equal(list.props.isShowingDetail, true)
  assert.deepEqual(list.children.map((item: any) => item.children[0].children[0].children.at(-1).props.actionEventId), ['action-10', 'action-20'])
  s.proof.standalone(); assert.equal(s.messages.at(-1).root.children[0].children[0].children.at(-1).props.actionEventId, 'action-0')
  assert.equal((s.document.body.dataset as Record<string, string>).proofMode, 'isolated-detail-links')
})
