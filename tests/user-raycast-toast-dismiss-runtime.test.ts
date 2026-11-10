import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import type { CapturedChildRetirement } from './fixtures/user-raycast-child-retirement.ts'
import type { UserRaycastEvent } from '../src/user-raycast-contract.ts'
import { UserRaycastManager, type UserRaycastMessage } from '../src/user-raycast-manager.ts'
import { writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import type { TestContext } from 'node:test'
import type { UserRaycastFeedbackClock } from '../src/user-raycast-toast-contract.ts'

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

test('a completed no-view notification without actions remains dismissible within the owned feedback window', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=async()=>{await api.showToast({title:'Finished'})}`, 'no-view', {}, 'toast-dismiss-passive')
  await f.open()
  const frame = await f.wait(message => message.type === 'toast')
  const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(run.feedbackPending, true, 'a visible passive Toast still needs an owner for its dismiss control')
  f.owner.send({ webContentsId: 61 }, { sessionId: frame.sessionId, revision: frame.revision, eventId: 'toast-dismiss', kind: 'toastDismiss', toastId: frame.toastId!, toastRevision: frame.toastRevision! })
  await f.wait(message => message.type === 'toast-dismissed' && message.disposition === 'dismissed')
  await f.waitRuntime(message => message.type === 'retired')
  await f.owner.close(); assert.equal(f.owner.liveCommandCount, 0)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

async function withDelayedDismiss(t: TestContext, mode: 'cross' | 'hold', run: (f: {
  manager: UserRaycastManager; messages: UserRaycastMessage[]; errors: Error[]; release: () => void;
  wait: (predicate: (message: UserRaycastMessage) => boolean) => Promise<UserRaycastMessage>;
}) => Promise<void>, feedbackClock?: UserRaycastFeedbackClock, code = `exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Notification',actions:React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Show Toast',onAction:async()=>{const toast=await api.showToast({title:'Original',primaryAction:{title:'Continue',onAction:async()=>{await api.updateCommandMetadata({subtitle:'Replacement Callback'})}}});await api.getApplications();toast.title='Replacement';await api.updateCommandMetadata({subtitle:'Replacement Ready'})}}))}))`) {
  const f = await commandOwnerFixture(t, code, 'view', {}, 'toast-dismiss-pipe')
  let original: CapturedChildRetirement | undefined
  const wrapper = join(f.root, 'delayed-dismiss.cjs'), read = Promise.withResolvers<unknown>(), messages: UserRaycastMessage[] = [], errors: Error[] = []
  // The real child inherits this wrapper's owned process group. Hold only the dismissal input.
  writeFileSync(wrapper, `#!${process.execPath}
const {spawn}=require('node:child_process'),readline=require('node:readline');
const child=spawn(${JSON.stringify(process.execPath)},process.argv.slice(2),{stdio:['pipe','pipe','pipe']});const held=[];
readline.createInterface({input:process.stdin}).on('line',line=>{if(JSON.parse(line).type==='toast-dismiss'){held.push(line);return}child.stdin.write(line+'\\n')});
readline.createInterface({input:child.stdout}).on('line',line=>{process.stdout.write(line+'\\n');const message=JSON.parse(line);if(${JSON.stringify(mode)}==='cross'&&message.type==='toast'&&message.toastOperation==='update'){for(const input of held.splice(0))child.stdin.write(input+'\\n')}});
child.stderr.pipe(process.stderr);process.stdin.on('end',()=>child.stdin.end());child.on('error',error=>{process.stderr.write(String(error));process.exit(1)});child.on('exit',code=>process.exit(code??1));
`, { mode: 0o700 })
  const manager = new UserRaycastManager({ install: f.install, runtime: join(f.root, 'user-raycast'), nodePath: wrapper, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'), applicationLookup: () => read.promise, ...(feedbackClock ? { feedbackClock } : {}),
    onSession: () => { original = f.registerChild(manager) },
    onMessage: (_owner, message) => {
      messages.push(message)
      if (message.type === 'toast' && message.toastId) manager.send({ webContentsId: 61 }, { sessionId: message.sessionId, revision: message.revision, eventId: 'toast-presentation', kind: 'toastApplied', toastId: message.toastId, toastRevision: message.toastRevision!, toastOperation: message.toastOperation!, disposition: 'applied' })
    }, onError: (_owner, error) => { errors.push(error) } })
  const wait = async (predicate: (message: UserRaycastMessage) => boolean): Promise<UserRaycastMessage> => {
    const end = performance.now() + 4000
    while (!messages.some(predicate) && performance.now() < end && !errors.length) await new Promise(resolve => setTimeout(resolve, 5))
    const found = messages.find(predicate); assert.ok(found, errors.map(String).join('; ') || 'Owned pipe observation timed out'); return found
  }
  try {
    await manager.start({ webContentsId: 61 })
    const ready = await wait(message => message.type === 'ready'), eventId = f.actions(ready).get('Show Toast')!
    assert.ok(eventId); manager.send({ webContentsId: 61 }, { sessionId: ready.sessionId, revision: ready.revision, eventId, kind: 'action' })
    await run({ manager, messages, errors, wait, release: () => read.resolve([]) })
  } finally {
    await manager.close()
    if (original) {
      original.assertRetired()
      t.diagnostic(`Retired SDK fixture child: ${original.pid}`)
    }
  }
}

test('a dismissal crossing an already published update preserves the replacement and its callback', { timeout: 15000 }, async t => {
  await withDelayedDismiss(t, 'cross', async f => {
    const original = await f.wait(message => message.type === 'toast' && message.title === 'Original')
    const dismiss = { sessionId: original.sessionId, revision: original.revision, eventId: 'toast-dismiss', kind: 'toastDismiss', toastId: original.toastId!, toastRevision: original.toastRevision! } as const
    f.manager.send({ webContentsId: 61 }, dismiss)
    assert.throws(() => f.manager.send({ webContentsId: 61 }, dismiss), /stale|busy/)
    assert.throws(() => f.manager.send({ webContentsId: 61 }, { ...dismiss, kind: 'toastAction', eventId: original.primaryAction!.eventId }), /busy/)
    f.release()
    const replacement = await f.wait(message => message.type === 'toast' && message.title === 'Replacement')
    const confirmation = await f.wait(message => message.type === 'toast-dismissed')
    assert.equal(confirmation.disposition, 'superseded'); assert.equal(confirmation.toastRevision, original.toastRevision)
    assert.throws(() => f.manager.send({ webContentsId: 61 }, { ...dismiss, kind: 'toastAction', eventId: original.primaryAction!.eventId }), /stale/)
    f.manager.send({ webContentsId: 61 }, { sessionId: replacement.sessionId, revision: replacement.revision, eventId: replacement.primaryAction!.eventId, kind: 'toastAction', toastId: replacement.toastId!, toastRevision: replacement.toastRevision! })
    await f.wait(message => message.type === 'metadata' && message.subtitle === 'Replacement Callback')
    assert.deepEqual(f.errors, [])
  })
})

test('a missing dismissal confirmation reaches its fixed deadline and old timer callbacks stay inert', { timeout: 15000 }, async t => {
  const timers: Array<{ callback: () => void; cleared: boolean }> = []
  const clock: UserRaycastFeedbackClock = { setTimer(callback) { const timer = { callback, cleared: false }; timers.push(timer); return timer as unknown as ReturnType<typeof setTimeout> }, clearTimer(id) { (id as unknown as { cleared: boolean }).cleared = true } }
  await withDelayedDismiss(t, 'hold', async f => {
    const original = await f.wait(message => message.type === 'toast')
    f.manager.send({ webContentsId: 61 }, { sessionId: original.sessionId, revision: original.revision, eventId: 'toast-dismiss', kind: 'toastDismiss', toastId: original.toastId!, toastRevision: original.toastRevision! })
    const deadline = timers.find(timer => !timer.cleared); assert.ok(deadline)
    deadline.callback()
    assert.equal(f.messages.at(-1)!.message, 'Toast dismissal timed out')
    await f.manager.close()
    assert.ok(timers.every(timer => timer.cleared))
    const count = f.messages.length; deadline.callback(); assert.equal(f.messages.length, count)
    assert.equal(f.errors.length, 1); assert.match(f.errors[0]!.message, /Toast dismissal timed out/)
  }, clock)
})

test('32 held dismissal confirmations keep their own bounded slots even when one row is hidden and replaced', { timeout: 20000 }, async t => {
  const timers: Array<{ delay: number; cleared: boolean }> = []
  const clock: UserRaycastFeedbackClock = { setTimer(_callback, delay) { const timer = { delay, cleared: false }; timers.push(timer); return timer as unknown as ReturnType<typeof setTimeout> }, clearTimer(id) { (id as unknown as { cleared: boolean }).cleared = true } }
  const code = `exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Notifications',actions:React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Show Toast',onAction:async()=>{const toasts=[];for(let i=0;i<32;i++)toasts.push(await api.showToast({title:'Item '+i}));await api.updateCommandMetadata({subtitle:'All Shown'});await api.getApplications();await toasts[0].hide();await api.showToast({title:'New Item'});await api.updateCommandMetadata({subtitle:'Replacement Shown'})}}))}))`
  await withDelayedDismiss(t, 'hold', async f => {
    await f.wait(message => message.type === 'metadata' && message.subtitle === 'All Shown')
    const frames = f.messages.filter(message => message.type === 'toast' && message.toastOperation === 'show')
    assert.equal(frames.length, 32)
    for (const frame of frames) f.manager.send({ webContentsId: 61 }, { sessionId: frame.sessionId, revision: frame.revision, eventId: 'toast-dismiss', kind: 'toastDismiss', toastId: frame.toastId!, toastRevision: frame.toastRevision! })
    assert.equal(timers.filter(timer => timer.delay === 10_000 && !timer.cleared).length, 32)
    f.release()
    await f.wait(message => message.type === 'metadata' && message.subtitle === 'Replacement Shown')
    const replacement = await f.wait(message => message.type === 'toast' && message.title === 'New Item')
    assert.throws(() => f.manager.send({ webContentsId: 61 }, { sessionId: replacement.sessionId, revision: replacement.revision, eventId: 'toast-dismiss', kind: 'toastDismiss', toastId: replacement.toastId!, toastRevision: replacement.toastRevision! }), /busy/)
    assert.equal(timers.filter(timer => !timer.cleared).length, 32)
    assert.deepEqual(f.errors, [])
  }, clock, code)
  assert.ok(timers.every(timer => timer.cleared), 'closing clears all held dismissal deadlines')
})
