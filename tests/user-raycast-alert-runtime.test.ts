import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture, sourceAction } from './fixtures/user-raycast-command-owner.ts'

test('a view keeps its accepted action while awaiting a confirmation and the selected callback retains its original effect', { timeout: 15000 }, async t => {
  const started = Promise.withResolvers<void>(), answer = Promise.withResolvers<{ confirmed: boolean; remember: boolean }>(), closed = Promise.withResolvers<void>(), cleanup = Promise.withResolvers<void>()
  const copied: string[] = [], seen: any[] = []
  const f = await commandOwnerFixture(t,
    `exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Question',actions:React.createElement(api.ActionPanel,null,${sourceAction('Ask Question', `const value=await api.confirmAlert({title:'Keep the Command Open?',primaryAction:{title:'Continue',onAction:async()=>{await api.Clipboard.copy('Original Confirmation Actor');await api.updateCommandMetadata({subtitle:'Callback Finished'})}},dismissAction:{title:'Cancel',onAction:()=>{throw Error('Wrong Callback')}}});if(!value)throw Error('Wrong Answer');await api.updateCommandMetadata({subtitle:'Answer Finished'})`)})}))`,
    'view', {}, 'alert-original-action', { alert: async (owner: any, request: any, current: any, signal: any) => {
      assert.equal(owner.webContentsId, 61); assert.ok(current()); assert.equal(signal.aborted, false); seen.push(request); started.resolve()
      return { result: answer.promise, closed: closed.promise, close: async () => { await cleanup.promise; closed.resolve() } }
    }, native: { copyText: async (_owner, text) => { copied.push(text) } } })
  try {
    await f.open(); await f.invoke('Ask Question')
    const first = await Promise.race([started.promise.then(() => 'question'), f.waitRuntime(message => message.type === 'outcome').then(() => 'outcome')])
    assert.equal(first, 'question', 'the command must reach its Host question provider before completing')
    assert.equal(seen[0].title, 'Keep the Command Open?'); assert.equal(seen[0].origin.sessionId, (await f.ready()).sessionId)
    assert.equal(JSON.stringify(seen[0]).includes('onAction'), false); assert.deepEqual(copied, [])
    answer.resolve({ confirmed: true, remember: false }); await new Promise<void>(resolve => setImmediate(resolve))
    assert.deepEqual(copied, [], 'the accepted callback cannot run before dialog cleanup is confirmed')
    cleanup.resolve(); await f.wait(message => message.type === 'metadata' && message.subtitle === 'Callback Finished')
    await f.wait(message => message.type === 'metadata' && message.subtitle === 'Answer Finished')
    const outcome = await f.waitRuntime(message => message.type === 'outcome')
    assert.equal(outcome.succeeded, true); assert.deepEqual(copied, ['Original Confirmation Actor']); assert.equal(f.owner.liveCommandCount, 1)
    assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  } finally { answer.resolve({ confirmed: false, remember: false }); cleanup.resolve(); closed.resolve(); await f.owner.close() }
})

test('a module-startup confirmation gets its answer before ready and dismisses only the question', { timeout: 15000 }, async t => {
  const started = Promise.withResolvers<void>(), answer = Promise.withResolvers<{ confirmed: boolean; remember: boolean }>(), closed = Promise.withResolvers<void>()
  const f = await commandOwnerFixture(t, { module: `let dismissed=false;const answer=await api.confirmAlert({title:'Startup Question',dismissAction:{title:'Keep Working',onAction:()=>{dismissed=true}}});if(answer||!dismissed)throw Error('Incorrect Startup Answer');export default()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Original Command'}))` }, 'view', {}, 'alert-startup-answer', {
    alert: async (_owner, request) => { assert.equal(request.origin.revision, 0); started.resolve(); return { result: answer.promise, closed: closed.promise, close: () => { closed.resolve() } } },
  })
  try {
    const opening = f.open(); await started.promise
    assert.equal(f.runtimeMessages.some(message => message.type === 'ready'), false, 'startup cannot wait for the command screen before showing its question')
    answer.resolve({ confirmed: false, remember: false }); await opening
    const ready = await f.ready(); assert.ok(JSON.stringify(ready.root).includes('Original Command'))
    assert.equal(f.owner.liveCommandCount, 1); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  } finally { answer.resolve({ confirmed: false, remember: false }); closed.resolve(); await f.owner.close() }
})

test('a refused question rejects the command without pretending the user dismissed it', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=async()=>{await api.confirmAlert({title:'Unavailable',dismissAction:{title:'Cancel',onAction:async()=>{await api.updateCommandMetadata({subtitle:'Must Not Dismiss'})}}});await api.updateCommandMetadata({subtitle:'Must Not Finish'})}`, 'no-view', {}, 'alert-refused-answer', {
    alert: async () => { throw undefined },
  })
  await f.open()
  const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(run.succeeded, false); assert.match(run.message!, /Confirmation failed/)
  assert.equal(f.messages.some(message => message.type === 'metadata'), false)
  await f.owner.close(); assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.nativeCalls(), 0)
})
