import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'

const click = (toast: UserRaycastMessage, revision = toast.revision): UserRaycastEvent => ({ sessionId: toast.sessionId, revision, eventId: toast.primaryAction!.eventId, kind: 'toastAction', toastId: toast.toastId!, toastRevision: toast.toastRevision! })

test('a view action waiting for its Toast reply can complete through the original action lane', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Choice',actions:React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Ask',onAction:async()=>{let release;const chosen=new Promise(resolve=>release=resolve);await api.showToast({title:'View Choice',primaryAction:{title:'Choose',onAction:async toast=>{await toast.hide();release()}}});await chosen;await api.updateCommandMetadata({subtitle:'Origin Finished'})}}))}))`)
  await f.open(); const ready = await f.ready(), origin = f.actions(ready).get('Ask')!
  await f.invoke('Ask'); const toast = await f.waitRuntime(message => message.type === 'toast')
  assert.equal(f.runtimeMessages.some(message => message.type === 'outcome' && message.eventId === origin), false)
  assert.doesNotThrow(() => f.owner.send({ webContentsId: 61 }, click(toast)))
  const callback = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === toast.primaryAction!.eventId)
  const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === origin)
  assert.equal(callback.succeeded, true); assert.equal(outcome.succeeded, true)
  assert.equal((await f.wait(message => message.type === 'metadata')).subtitle, 'Origin Finished')
  assert.equal(f.owner.liveCommandCount, 1, 'the original view remains open')
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('a field callback can receive its Toast reply before its field acknowledgement', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t, `
    exports.default = () => {
      const [title, setTitle] = React.useState('Choice')
      return React.createElement(api.Form, null, React.createElement(api.Form.TextField, {
        id: 'choice', title,
        onChange: async () => {
          let release
          const chosen = new Promise(resolve => release = resolve)
          await api.showToast({ title: 'Field Choice', primaryAction: {
            title: 'Choose', onAction: async toast => { await toast.hide(); release() }
          } })
          setTitle('Waiting for Choice')
          await chosen
          await api.updateCommandMetadata({ subtitle: 'Field Finished' })
        }
      }))
    }
  `)
  await f.open(); const ready = await f.ready()
  const fields: any[] = [], walk = (node: any): void => { if (!node || typeof node === 'string') return; if (node.props.fieldEventId) fields.push(node); for (const child of node.children) walk(child) }; walk(ready.root)
  assert.equal(fields.length, 1)
  const pending = Promise.resolve(f.owner.send({ webContentsId: 61 }, { sessionId: ready.sessionId, revision: ready.revision, eventId: fields[0].props.fieldEventId, kind: 'fieldChanged', requestId: 'field-choice-1', value: 'Choose' })); void pending.catch(() => {})
  const toast = await f.waitRuntime(message => message.type === 'toast')
  const active = await f.wait(message => message.type === 'patch' && message.sessionId === toast.sessionId && JSON.stringify(message.root).includes('Waiting for Choice'))
  assert.ok(active.revision > toast.revision)
  assert.throws(() => f.owner.send({ webContentsId: 61 }, click(toast)), /stale or busy/)
  // The renderer uses the current view revision and the original Toast identity.
  assert.doesNotThrow(() => f.owner.send({ webContentsId: 61 }, click(toast, active.revision)))
  await pending
  assert.equal((await f.wait(message => message.type === 'metadata')).subtitle, 'Field Finished')
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('a Toast callback awaiting a second Toast reply does not block that second owned callback', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=async()=>{let done;const finished=new Promise(resolve=>done=resolve);await api.showToast({title:'First Choice',primaryAction:{title:'Continue',onAction:async first=>{let choose;const chosen=new Promise(resolve=>choose=resolve);await api.showToast({title:'Second Choice',primaryAction:{title:'Confirm',onAction:async second=>{await second.hide();choose()}}});await chosen;await first.hide();done()}}});await finished}`, 'no-view')
  await f.open(); const first = await f.waitRuntime(message => message.type === 'toast' && message.title === 'First Choice')
  f.owner.send({ webContentsId: 61 }, click(first))
  const second = await f.waitRuntime(message => message.type === 'toast' && message.title === 'Second Choice')
  assert.doesNotThrow(() => f.owner.send({ webContentsId: 61 }, click(second)))
  for (const toast of [first, second]) assert.equal((await f.waitRuntime(message => message.type === 'outcome' && message.eventId === toast.primaryAction!.eventId)).succeeded, true)
  const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(run.succeeded, true)
  await f.owner.close(); assert.equal(f.owner.liveCommandCount, 0)
  assert.equal(f.runtimeMessages.filter(message => message.type === 'outcome' && message.eventId === 'run').length, 1)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})
