import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'

function gate<T = void>() {
  return Promise.withResolvers<T>()
}
const toastAction = (message: UserRaycastMessage): UserRaycastEvent => ({
  sessionId: message.sessionId, revision: message.revision, kind: 'toastAction', eventId: message.primaryAction!.eventId,
  toastId: message.toastId!, toastRevision: message.toastRevision!,
})
async function stopped(f: Awaited<ReturnType<typeof commandOwnerFixture>>) {
  const end = performance.now() + 3000
  while (f.owner.liveCommandCount && performance.now() < end) await new Promise(resolve => setTimeout(resolve, 5))
  assert.equal(f.owner.liveCommandCount, 0)
}
async function observeRuntime(f: Awaited<ReturnType<typeof commandOwnerFixture>>, predicate: (message: UserRaycastMessage) => boolean, t: { diagnostic(message: string): void }) {
  try { return await f.waitRuntime(predicate) }
  catch (error) { t.diagnostic(JSON.stringify({ runtime: f.runtimeMessages, messages: f.messages, errors: f.errors })); throw error }
}
function copyProvider() {
  const calls: string[] = [], starts = new Map<string, ReturnType<typeof gate<void>>>(), releases = new Map<string, ReturnType<typeof gate<void>>>()
  for (const name of ['Run', 'Toast', 'Late Run', 'Late Toast', 'Toast First', 'Toast Second']) {
    starts.set(name, gate()); releases.set(name, gate())
  }
  return {
    calls, starts, releases,
    copyText: async (_owner: unknown, text: string) => {
      calls.push(text); starts.get(text)?.resolve(); await releases.get(text)?.promise
    },
  }
}
const simpleSource = `exports.default=async()=>{const toast=await api.showToast({title:'Ready',primaryAction:{title:'Copy Toast',onAction:async toast=>{await api.Clipboard.copy('Toast');await toast.hide()}}});await api.Clipboard.copy('Run')}`

for (const first of ['Run', 'Toast'] as const) test(`independent run and Toast copy actions retain ownership when ${first} completes first`, { timeout: 20000 }, async t => {
  const native = copyProvider(), f = await commandOwnerFixture(t, simpleSource, 'no-view', {}, `toast-native-order-${first.toLowerCase()}`, { native })
  void f.open().catch(() => {})
  await native.starts.get('Run')!.promise
  const toast = await f.waitRuntime(message => message.type === 'toast')
  f.owner.send({ webContentsId: 61 }, toastAction(toast))
  await native.starts.get('Toast')!.promise

  if (first === 'Run') {
    native.releases.get('Run')!.resolve()
    const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
    assert.equal(run.succeeded, true); assert.equal(f.owner.liveCommandCount, 1, 'a finished run does not close an active Toast callback')
    native.releases.get('Toast')!.resolve()
  } else {
    native.releases.get('Toast')!.resolve()
    const callback = await observeRuntime(f, message => message.type === 'outcome' && message.eventId === toast.primaryAction!.eventId, t)
    assert.equal(callback.succeeded, true); assert.equal(f.owner.liveCommandCount, 1, 'a finished Toast callback does not close the running command')
    native.releases.get('Run')!.resolve()
  }
  const run = await observeRuntime(f, message => message.type === 'outcome' && message.eventId === 'run', t)
  const callback = await observeRuntime(f, message => message.type === 'outcome' && message.eventId === toast.primaryAction!.eventId, t)
  assert.equal(run.succeeded, true); assert.equal(callback.succeeded, true)
  if (first === 'Run') {
    assert.equal(run.feedbackPending, true)
    await f.waitRuntime(message => message.type === 'retired')
  } else assert.equal(run.feedbackPending, undefined, 'a hidden Toast does not request post-run retention')
  await stopped(f)
  assert.deepEqual(native.calls, ['Run', 'Toast'])
  assert.equal(f.runtimeMessages.filter(message => message.type === 'outcome' && message.eventId === 'run').length, 1)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('a completed run continuation cannot spend its native effect after a Toast action starts', { timeout: 20000 }, async t => {
  const native = copyProvider(), application = gate<unknown>(), lookupStarted = gate<void>(), f = await commandOwnerFixture(t,
    `exports.default=async()=>{await api.showToast({title:'Ready',primaryAction:{title:'Copy Toast',onAction:async toast=>{await api.Clipboard.copy('Toast');await toast.hide()}}});void(async()=>{await api.getApplications();try{await api.Clipboard.copy('Late Run')}catch{await api.updateCommandMetadata({subtitle:'Run Copy Refused'})}})()}`,
    'no-view', {}, 'toast-native-stale-run', { native })
  f.holdApplications(() => { lookupStarted.resolve(); return application.promise })
  void f.open().catch(() => {})
  await lookupStarted.promise
  const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(run.feedbackPending, true)
  const toast = await f.waitRuntime(message => message.type === 'toast')
  f.owner.send({ webContentsId: 61 }, toastAction(toast))
  await native.starts.get('Toast')!.promise
  application.resolve([])
  const metadata = await f.wait(message => message.type === 'metadata' && message.subtitle === 'Run Copy Refused')
  assert.equal(metadata.subtitle, 'Run Copy Refused'); assert.deepEqual(native.calls, ['Toast'])
  native.releases.get('Toast')!.resolve()
  await f.waitRuntime(message => message.type === 'retired'); await stopped(f)
  assert.deepEqual(native.calls, ['Toast']); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('a completed Toast continuation cannot borrow the still-running command native effect slot', { timeout: 20000 }, async t => {
  const native = copyProvider(), firstRead = gate<unknown>(), secondRead = gate<unknown>(), firstStarted = gate<void>(), secondStarted = gate<void>()
  let reads = 0
  const f = await commandOwnerFixture(t,
    `exports.default=async()=>{await api.showToast({title:'Ready',primaryAction:{title:'Copy Toast',onAction:async toast=>{void(async()=>{await api.getApplications();try{await api.Clipboard.copy('Late Toast')}catch{await api.updateCommandMetadata({subtitle:'Toast Copy Refused'})}})();await toast.hide()}}});await api.getApplications();await api.Clipboard.copy('Run')}`,
    'no-view', {}, 'toast-native-stale-toast', { native })
  f.holdApplications(() => { reads++; if (reads === 1) { firstStarted.resolve(); return firstRead.promise }; secondStarted.resolve(); return secondRead.promise })
  void f.open().catch(() => {})
  await firstStarted.promise
  const toast = await f.waitRuntime(message => message.type === 'toast')
  f.owner.send({ webContentsId: 61 }, toastAction(toast))
  await secondStarted.promise
  await observeRuntime(f, message => message.type === 'outcome' && message.eventId === toast.primaryAction!.eventId, t)
  secondRead.resolve([])
  let metadata: UserRaycastMessage
  try { metadata = await f.wait(message => message.type === 'metadata' && message.subtitle === 'Toast Copy Refused') }
  catch (error) { t.diagnostic(JSON.stringify({ runtime: f.runtimeMessages, messages: f.messages, errors: f.errors })); throw error }
  assert.equal(metadata.subtitle, 'Toast Copy Refused'); assert.deepEqual(native.calls, [])
  firstRead.resolve([])
  await native.starts.get('Run')!.promise
  assert.deepEqual(native.calls, ['Run'])
  native.releases.get('Run')!.resolve()
  const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(run.feedbackPending, undefined, 'the already hidden Toast leaves no Host retention to retire')
  await stopped(f)
  assert.deepEqual(native.calls, ['Run']); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('a Toast callback cannot use a second native effect while the command effect slot is unused', { timeout: 20000 }, async t => {
  const native = copyProvider(), read = gate<unknown>(), readStarted = gate<void>()
  const f = await commandOwnerFixture(t,
    `exports.default=async()=>{await api.showToast({title:'Ready',primaryAction:{title:'Copy Twice',onAction:async()=>{await api.Clipboard.copy('Toast First');await api.Clipboard.copy('Toast Second')}}});await api.getApplications()}`,
    'no-view', {}, 'toast-native-second-effect', { native })
  f.holdApplications(() => { readStarted.resolve(); return read.promise })
  void f.open().catch(() => {})
  await readStarted.promise
  const toast = await f.waitRuntime(message => message.type === 'toast')
  f.owner.send({ webContentsId: 61 }, toastAction(toast))
  await native.starts.get('Toast First')!.promise
  native.releases.get('Toast First')!.resolve()
  const error = await f.waitRuntime(message => message.type === 'error')
  assert.match(error.message!, /Unowned native extension request/)
  await stopped(f); read.resolve([])
  assert.deepEqual(native.calls, ['Toast First']); assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.nativeCalls(), 0)
})
