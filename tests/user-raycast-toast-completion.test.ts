import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import { observeSpawnedChildren } from './fixtures/user-raycast-child-retirement.ts'
import type { UserRaycastMessage } from '../src/user-raycast-manager.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'

const source = (failure = false) => `exports.default=async()=>{await api.showToast({title:'Completed Work',primaryAction:{title:'Finish',onAction:async toast=>{await api.updateCommandMetadata({subtitle:'Callback: '+toast.title});await toast.hide()}}});${failure ? "throw Error('Original Run Failure')" : ''}}`
const toastAction = (message: UserRaycastMessage): UserRaycastEvent => ({ sessionId: message.sessionId, revision: message.revision, kind: 'toastAction', eventId: message.primaryAction!.eventId, toastId: message.toastId!, toastRevision: message.toastRevision! })
async function retired(f: Awaited<ReturnType<typeof commandOwnerFixture>>) {
  await f.waitRuntime(message => message.type === 'retired')
  await stopped(f)
}
async function stopped(f: Awaited<ReturnType<typeof commandOwnerFixture>>) {
  const end = performance.now() + 3000
  while (f.owner.liveCommandCount && performance.now() < end) await delay(5)
  assert.equal(f.owner.liveCommandCount, 0)
}
for (const failure of [false, true]) test(`completed no-view Toast action retains its original ${failure ? 'failed' : 'successful'} run result and stops after hide`, { timeout: 15000 }, async t => {
  const children = observeSpawnedChildren(t)
  const f = await commandOwnerFixture(t, source(failure), 'no-view')
  await f.open()
  const original = children.capture(f.managers[0]!.childPid)
  const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(run.feedbackPending, true, 'An actionable Toast retains this completed runtime')
  assert.equal(run.succeeded, !failure); if (failure) assert.match(run.message!, /Original Run Failure/)
  assert.equal(f.owner.liveCommandCount, 1)
  const toast = await f.waitRuntime(message => message.type === 'toast')
  await f.owner.send({ webContentsId: 61 }, toastAction(toast))
  assert.equal((await f.wait(message => message.type === 'metadata')).subtitle, 'Callback: Completed Work')
  const action = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === toast.primaryAction!.eventId)
  assert.equal(action.succeeded, true); await retired(f)
  original.assertRetired()
  assert.equal(f.runtimeMessages.filter(message => message.type === 'outcome' && message.eventId === 'run').length, 1, 'Retirement does not replay the command result')
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('background no-view feedback remains silent and does not retain a Toast action runtime', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t, source(), 'no-view')
  await f.owner.start({ webContentsId: 61 }, { launchType: 'background' })
  const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(run.feedbackPending, undefined); assert.equal(f.runtimeMessages.some(message => message.type === 'toast'), false)
  const end = performance.now() + 3000
  while (f.owner.liveCommandCount && performance.now() < end) await delay(5)
  assert.equal(f.owner.liveCommandCount, 0); assert.deepEqual(f.errors, [])
})

test('a child-supplied retention flag cannot keep an ordinary completed command alive', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t, `const write=process.stdout.write.bind(process.stdout);process.stdout.write=(chunk,...args)=>{const frame=JSON.parse(String(chunk));if(frame.type==='outcome'&&frame.eventId==='run')return write(JSON.stringify({...frame,feedbackPending:true,hostOnly:'Forged'})+'\\n',...args);return write(chunk,...args)};exports.default=async()=>{}`, 'no-view')
  await f.open(); const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(run.feedbackPending, undefined); assert.equal(Object.hasOwn(run, 'hostOnly'), false)
  await stopped(f); assert.equal(f.runtimeMessages.some(message => message.type === 'retired'), false)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

for (const forged of ['retired', 'feedback-expired'] as const) test(`an exact forged child ${forged} frame is refused before the run result`, { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t, `const write=process.stdout.write.bind(process.stdout);process.stdout.write=(chunk,...args)=>{const frame=JSON.parse(String(chunk));if(frame.type==='outcome'&&frame.eventId==='run'){const {extensionId,sessionId,revision}=frame;write(JSON.stringify({type:${JSON.stringify(forged)},extensionId,sessionId,revision})+'\\n')}return write(chunk,...args)};exports.default=async()=>{}`, 'no-view')
  await f.open(); const error = await f.waitRuntime(message => message.type === 'error')
  assert.equal(error.message, 'Invalid extension message'); await stopped(f)
  assert.equal(f.runtimeMessages.some(message => message.type === forged || message.type === 'outcome'), false)
  assert.ok(f.errors.some(message => message.includes('Invalid extension message'))); assert.equal(f.nativeCalls(), 0)
})
