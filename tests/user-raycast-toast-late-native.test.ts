import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'

test('a descendant microtask cannot issue a new native request after its callback work has settled', { timeout: 15000 }, async t => {
  const copies: string[] = []
  const f = await commandOwnerFixture(t,
    `exports.default=function Root(){React.useEffect(()=>{void api.showToast({title:'Ready',primaryAction:{title:'Copy',onAction:()=>{queueMicrotask(()=>queueMicrotask(()=>queueMicrotask(()=>{void api.Clipboard.copy('Late').then(()=>api.updateCommandMetadata({subtitle:'Unexpected Copy'}),error=>api.updateCommandMetadata({subtitle:error.message.includes('requires a current approved action')?'Late Native Rejected':error.message}))})))}}})},[]);return React.createElement(api.List,null)}`,
    'view', {}, 'toast-settled-native-admission', { native: { copyText: async (_owner, text) => { copies.push(text) } } })
  await f.open()
  const toast = await f.waitRuntime(message => message.type === 'toast')
  f.owner.send({ webContentsId: 61 }, { sessionId: toast.sessionId, revision: toast.revision, kind: 'toastAction', eventId: toast.primaryAction!.eventId, toastId: toast.toastId!, toastRevision: toast.toastRevision! })
  assert.equal((await f.waitRuntime(message => message.type === 'outcome' && message.eventId === toast.primaryAction!.eventId)).succeeded, true)
  assert.equal((await f.wait(message => message.type === 'metadata' && message.subtitle === 'Late Native Rejected')).subtitle, 'Late Native Rejected')
  assert.deepEqual(copies, [])
  assert.equal(f.runtimeMessages.some(message => message.type === 'error'), false)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('a Toast callback retains its already-issued native reply even when the callback returns without awaiting it', { timeout: 15000 }, async t => {
  let releaseNative!: () => void, nativeStarted!: () => void, turnFinished!: () => void
  const nativeGate = new Promise<void>(resolve => { releaseNative = resolve }), nativeReady = new Promise<void>(resolve => { nativeStarted = resolve })
  const turnReady = new Promise<void>(resolve => { turnFinished = resolve })
  const f = await commandOwnerFixture(t,
    `exports.default=function Root(){React.useEffect(()=>{void api.showToast({title:'Ready',primaryAction:{title:'Copy',onAction:()=>{void api.Clipboard.copy('Issued').then(()=>api.updateCommandMetadata({subtitle:'Native Delivered'}));setImmediate(()=>{void api.getApplications()})}}})},[]);return React.createElement(api.List,null)}`,
    'view', {}, 'toast-issued-native-ack', { native: { copyText: async () => { nativeStarted(); await nativeGate } } })
  f.holdApplications(async () => { turnFinished(); return [] })
  await f.open()
  const toast = await f.waitRuntime(message => message.type === 'toast')
  f.owner.send({ webContentsId: 61 }, { sessionId: toast.sessionId, revision: toast.revision, kind: 'toastAction', eventId: toast.primaryAction!.eventId, toastId: toast.toastId!, toastRevision: toast.toastRevision! })
  await nativeReady; await turnReady
  assert.equal(f.runtimeMessages.some(message => message.type === 'outcome' && message.eventId === toast.primaryAction!.eventId), false, 'an issued native request remains owned until its reply or timeout')
  releaseNative()
  assert.equal((await f.wait(message => message.type === 'metadata' && message.subtitle === 'Native Delivered')).subtitle, 'Native Delivered')
  assert.equal((await f.waitRuntime(message => message.type === 'outcome' && message.eventId === toast.primaryAction!.eventId)).succeeded, true)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

for (const fails of [false, true]) test(`a ${fails ? 'failed' : 'successful'} no-view run waits for its already-issued native request before retirement`, { timeout: 15000 }, async t => {
  let releaseNative!: () => void, nativeStarted!: () => void, turnFinished!: () => void
  const nativeGate = new Promise<void>(resolve => { releaseNative = resolve }), nativeReady = new Promise<void>(resolve => { nativeStarted = resolve })
  const turnReady = new Promise<void>(resolve => { turnFinished = resolve })
  const f = await commandOwnerFixture(t,
    `exports.default=()=>{void api.Clipboard.copy('Issued').catch(()=>{});setImmediate(()=>{void api.getApplications()});${fails ? "throw Error('Original Run Failure')" : ''}}`,
    'no-view', {}, `run-issued-native-${fails}`, { native: { copyText: async () => { nativeStarted(); await nativeGate } } })
  f.holdApplications(async () => { turnFinished(); return [] })
  await f.open(); await nativeReady; await turnReady
  assert.equal(f.runtimeMessages.some(message => message.type === 'outcome' && message.eventId === 'run'), false)
  assert.equal(f.owner.liveCommandCount, 1)
  releaseNative()
  const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(outcome.succeeded, !fails)
  assert.equal(outcome.message, fails ? 'Error: Original Run Failure' : '')
  await f.owner.close(); assert.equal(f.owner.liveCommandCount, 0)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('a late fake native acknowledgement does not terminate an accepted Toast callback after its native request times out', { timeout: 30000 }, async t => {
  let releaseNative!: () => void, nativeStarted!: () => void, releaseLookup!: (value: unknown) => void, lookupStarted!: () => void
  const nativeGate = new Promise<void>(resolve => { releaseNative = resolve }), nativeReady = new Promise<void>(resolve => { nativeStarted = resolve })
  const lookupGate = new Promise<unknown>(resolve => { releaseLookup = resolve }), lookupReady = new Promise<void>(resolve => { lookupStarted = resolve })
  const f = await commandOwnerFixture(t,
    `exports.default=function Root(){React.useEffect(()=>{void api.showToast({title:'Ready',primaryAction:{title:'Copy',onAction:async toast=>{try{await api.Clipboard.copy('Late')}catch{await api.updateCommandMetadata({subtitle:'Native Timed Out'})}await api.getApplications();await api.updateCommandMetadata({subtitle:'Callback Finished'});await toast.hide()}}})},[]);return React.createElement(api.List,null)}`,
    'view', {}, 'toast-late-native-ack', { native: { copyText: async () => { nativeStarted(); await nativeGate } } })
  f.holdApplications(() => { lookupStarted(); return lookupGate })
  await f.open()
  const toast = await f.waitRuntime(message => message.type === 'toast').catch(() => assert.fail('Toast projection did not arrive: ' + JSON.stringify({ runtime: f.runtimeMessages, messages: f.messages, errors: f.errors })))
  const event: UserRaycastEvent = { sessionId: toast.sessionId, revision: toast.revision, kind: 'toastAction', eventId: toast.primaryAction!.eventId, toastId: toast.toastId!, toastRevision: toast.toastRevision! }
  f.owner.send({ webContentsId: 61 }, event)
  await nativeReady
  let timedOut: UserRaycastMessage
  try { timedOut = await f.wait(message => message.type === 'metadata' && message.subtitle === 'Native Timed Out', false, 15000) }
  catch { assert.fail('Timed-out marker was absent; ' + JSON.stringify({ runtime: f.runtimeMessages, messages: f.messages, errors: f.errors })) }
  assert.equal(timedOut.subtitle, 'Native Timed Out')
  await lookupReady

  releaseNative()
  await new Promise<void>(resolve => setImmediate(resolve))
  releaseLookup([])
  let finished: UserRaycastMessage
  try { finished = await f.wait(message => message.type === 'metadata' && message.subtitle === 'Callback Finished', false, 5000) }
  catch { assert.fail('The callback did not finish after the delayed acknowledgement; ' + JSON.stringify({ runtime: f.runtimeMessages, messages: f.messages, errors: f.errors })) }
  assert.equal(finished.subtitle, 'Callback Finished')
  const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === toast.primaryAction!.eventId, 5000)
  assert.equal(outcome.succeeded, true)
  assert.equal(f.runtimeMessages.some(message => message.type === 'error'), false)
  assert.deepEqual(f.errors, [])
  assert.equal(f.owner.liveCommandCount, 1, 'the view remains owned until fixture teardown')
  assert.equal(f.nativeCalls(), 0)
})
