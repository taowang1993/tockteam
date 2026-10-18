import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'

const source = `let pending;exports.default=()=>{const [count,setCount]=React.useState(0);React.useEffect(()=>{pending=api.showToast({title:'Started 李',message:'Original 文',style:api.Toast.Style.Animated,primaryAction:{title:'Report',onAction:async toast=>api.updateCommandMetadata({subtitle:'Handle: '+toast.title})}})},[]);return React.createElement(api.List,null,React.createElement(api.List.Item,{title:'View '+count,actions:React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Update',onAction:async()=>{const toast=await pending;toast.title='Changed 李';toast.message='Updated 文';toast.style=api.Toast.Style.Success;setCount(1)}}),React.createElement(api.Action,{title:'Hide',onAction:async()=>{await(await pending).hide()}}),React.createElement(api.Action,{title:'Rerender',onAction:()=>setCount(value=>value+1)}))}))}`

test('the real child preserves one Toast handle through updates and hide operations', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t, source)
  await f.open()
  const initial: any = await f.waitRuntime(message => message.type === 'toast')
  assert.equal(initial.toastOperation, 'show'); assert.equal(typeof initial.toastId, 'string')
  assert.equal(initial.title, 'Started 李'); assert.equal(initial.message, 'Original 文'); assert.equal(initial.style, 'animated')
  await f.invoke('Update')
  const updated: any = await f.waitRuntime(message => message.type === 'toast' && message.style === 'success')
  assert.equal(updated.toastId, initial.toastId); assert.ok(updated.toastRevision > initial.toastRevision)
  assert.equal(updated.title, 'Changed 李'); assert.equal(updated.message, 'Updated 文')
  await f.waitRuntime(message => message.type === 'outcome')
  const latest = f.runtimeMessages.filter(message => message.type === 'patch').at(-1)!
  await f.owner.send({ webContentsId: 61 }, { sessionId: latest.sessionId, revision: latest.revision, kind: 'action', eventId: f.actions(latest).get('Hide')! })
  const hidden: any = await f.waitRuntime(message => message.type === 'toast' && (message as any).toastOperation === 'hide')
  assert.equal(hidden.toastId, initial.toastId); assert.ok(hidden.toastRevision > updated.toastRevision)
  assert.equal(hidden.primaryAction, undefined); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('Toast actions survive screen renders but reject foreign owners and revoked Toast versions', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t, source)
  await f.open(); const toast: any = await f.waitRuntime(message => message.type === 'toast')
  assert.equal(typeof toast.primaryAction?.eventId, 'string')
  await f.invoke('Rerender'); const patch = await f.waitRuntime(message => message.type === 'patch')
  await f.waitRuntime(message => message.type === 'outcome')
  const event = { sessionId: patch.sessionId, revision: patch.revision, kind: 'toastAction', eventId: toast.primaryAction.eventId, toastId: toast.toastId, toastRevision: toast.toastRevision } as unknown as UserRaycastEvent
  assert.throws(() => f.owner.send({ webContentsId: 62 }, event), /owner|stale/i)
  assert.throws(() => f.owner.send({ webContentsId: 61 }, { ...event, toastRevision: toast.toastRevision + 1 } as UserRaycastEvent), /toast|stale/i)
  await f.owner.send({ webContentsId: 61 }, event)
  const metadata = await f.wait(message => message.type === 'metadata')
  assert.equal(metadata.subtitle, 'Handle: Started 李')
  await f.waitRuntime(message => message.type === 'outcome' && message.eventId === event.eventId)
  const current = f.runtimeMessages.filter(message => message.type === 'patch').at(-1)!
  await f.owner.send({ webContentsId: 61 }, { sessionId: current.sessionId, revision: current.revision, kind: 'action', eventId: f.actions(current).get('Hide')! })
  await f.waitRuntime(message => message.type === 'toast' && (message as any).toastOperation === 'hide')
  await f.waitRuntime(message => message.type === 'outcome' && message.eventId !== event.eventId)
  assert.throws(() => f.owner.send({ webContentsId: 61 }, event), /toast|stale|busy/i)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('suppressed menu Toast handles still settle their API operations without forwarding actions', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=()=>{React.useEffect(()=>{void(async()=>{const toast=await api.showToast({title:'Hidden',primaryAction:{title:'Must Not Run',onAction:()=>{throw Error('Hidden action ran')}}});toast.title='Still Hidden';await toast.hide();await api.updateCommandMetadata({subtitle:'Handle settled'})})()},[]);return React.createElement(api.MenuBarExtra,{title:'Quiet'})}`, 'menu-bar')
  await f.open(); await f.wait(message => message.type === 'metadata' && message.subtitle === 'Handle settled')
  assert.equal(f.runtimeMessages.some(message => message.type === 'toast'), false); assert.deepEqual(f.errors, [])
})

test('a valid near-limit group of Toasts uses the same byte budget in the child and Host', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t, `const pending=Array.from({length:16},(_,i)=>api.showToast({title:'Toast '+i,message:'x'.repeat(3900)}));void Promise.all(pending).then(()=>api.updateCommandMetadata({subtitle:'All accepted'}));exports.default=()=>React.createElement(api.List)`)
  await f.open(); await f.wait(message => message.type === 'metadata' && message.subtitle === 'All accepted')
  await f.waitRuntime(message => message.type === 'toast' && message.title === 'Toast 15')
  assert.equal(f.runtimeMessages.filter(message => message.type === 'toast').length, 16)
  assert.deepEqual(f.errors, []); assert.equal(f.owner.liveCommandCount, 1)
})
