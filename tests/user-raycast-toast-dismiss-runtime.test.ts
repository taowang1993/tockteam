import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'

test('dismissing a notification updates its original handle without running an extension callback', { timeout: 15000 }, async t => {
  const read = Promise.withResolvers<unknown>()
  const source = `exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Notification',actions:React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Show Toast',onAction:async()=>{const toast=await api.showToast({title:'Original',primaryAction:{title:'Must Not Run',onAction:()=>{throw Error('Dismissal ran callback')}}});await api.getApplications();toast.title='Changed While Hidden';await toast.hide();await toast.show();await api.updateCommandMetadata({subtitle:'Shown Again'})}}))}))`
  const f = await commandOwnerFixture(t, source, 'view', {}, 'toast-dismiss-handle')
  f.holdApplications(() => read.promise)
  await f.open(); await f.invoke('Show Toast')
  const original = await f.wait(message => message.type === 'toast' && message.title === 'Original')
  f.owner.send({ webContentsId: 61 }, { sessionId: original.sessionId, revision: original.revision, eventId: 'toast-dismiss', kind: 'toastDismiss', toastId: original.toastId, toastRevision: original.toastRevision } as unknown as UserRaycastEvent)
  await f.wait(message => message.type === 'toast-dismissed' && message.toastId === original.toastId)
  read.resolve([])
  await f.wait(message => message.type === 'metadata' && message.subtitle === 'Shown Again')
  assert.deepEqual(f.messages.filter(message => message.type === 'toast').map(message => [message.toastOperation, message.title]), [['show', 'Original'], ['show', 'Changed While Hidden']])
  assert.equal((await f.waitRuntime(message => message.type === 'outcome')).succeeded, true)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})
