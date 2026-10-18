import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import type { UserRaycastHudRequest } from '../src/user-raycast-hud-contract.ts'

test('a post-ready HUD call awaits its exact Host presenter instead of its transport admission', { timeout: 15000 }, async t => {
  const showing = Promise.withResolvers<void>(), closed = Promise.withResolvers<void>(), observed = Promise.withResolvers<void>()
  const seen: UserRaycastHudRequest[] = []
  const f = await commandOwnerFixture(t,
    `exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'HUD',actions:React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Show HUD',onAction:async()=>{const pending=api.showHUD('Saved 李',{clearRootSearch:true,popToRootType:api.PopToRootType.Suspended});setImmediate(()=>{void api.getApplications()});await pending;await api.updateCommandMetadata({subtitle:'HUD Shown'})}}))}))`,
    'view', {}, 'hud-presentation-wait', { hud: async (owner, request, current, signal) => {
      assert.equal(owner.webContentsId, 61); assert.ok(current()); assert.equal(signal.aborted, false)
      seen.push(request); await showing.promise
      return { closed: closed.promise, close: () => { closed.resolve() } }
    } })
  f.holdApplications(async () => { observed.resolve(); return [] })
  try {
    await f.open(); await f.invoke('Show HUD')
    const frame = await f.waitRuntime(message => message.type === 'toast' && message.feedbackKind === 'hud')
    await observed.promise; await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(f.messages.some(message => message.type === 'metadata' && message.subtitle === 'HUD Shown'), false, 'sending HUD feedback cannot complete presentation')
    assert.equal(seen.length, 1); assert.equal(seen[0]!.title, 'Saved 李')
    assert.deepEqual(seen[0]!.options, { clearRootSearch: true, popToRootType: 'suspended' })
    showing.resolve(); await f.wait(message => message.type === 'metadata' && message.subtitle === 'HUD Shown')
    assert.equal((await f.waitRuntime(message => message.type === 'outcome')).succeeded, true)
    assert.equal(frame.title, 'Saved 李'); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
  } finally { showing.resolve(); closed.resolve(); await f.owner.close() }
})

test('a completed no-view command retains its shown HUD until the presenter confirms cleanup', { timeout: 15000 }, async t => {
  const closed = Promise.withResolvers<void>()
  const f = await commandOwnerFixture(t, `exports.default=async()=>{await api.showHUD('Saved Successfully')}`, 'no-view', {}, 'hud-retained', {
    hud: async () => ({ closed: closed.promise, close: () => { closed.resolve() } }),
  })
  try {
    await f.open()
    const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
    assert.equal(run.succeeded, true); assert.equal(run.feedbackPending, true); assert.equal(f.owner.liveCommandCount, 1)
    closed.resolve(); await f.waitRuntime(message => message.type === 'retired')
    await f.owner.close(); assert.equal(f.owner.liveCommandCount, 0)
    assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  } finally { closed.resolve(); await f.owner.close() }
})

test('awaited startup HUD uses bounded admission, then retains real presentation and cleanup ownership', { timeout: 15000 }, async t => {
  const showing = Promise.withResolvers<void>(), closed = Promise.withResolvers<void>(), started = Promise.withResolvers<void>()
  const f = await commandOwnerFixture(t, { module: `await api.showHUD('Startup HUD');export default async()=>{}` }, 'no-view', {}, 'hud-startup', {
    hud: async () => { started.resolve(); await showing.promise; return { closed: closed.promise, close: () => { closed.resolve() } } },
  })
  try {
    await f.open(); await started.promise
    const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
    assert.equal(run.succeeded, true); assert.equal(run.feedbackPending, true); assert.equal(f.owner.liveCommandCount, 1)
    assert.deepEqual(f.runtimeMessages.filter(message => message.type === 'ready' || message.feedbackKind === 'hud').map(message => message.type === 'ready' ? 'Ready' : message.title), ['Ready', 'Startup HUD'])
    showing.resolve(); await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(f.owner.liveCommandCount, 1)
    closed.resolve(); await f.waitRuntime(message => message.type === 'retired'); await f.owner.close()
    assert.equal(f.owner.liveCommandCount, 0); assert.deepEqual(f.errors, [])
  } finally { showing.resolve(); closed.resolve(); await f.owner.close() }
})

test('a refused HUD rejects its original API await without creating a successful command outcome', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=async()=>{await api.showHUD('Unavailable');await api.updateCommandMetadata({subtitle:'Must Not Run'})}`, 'no-view', {}, 'hud-refusal', {
    hud: async () => { throw Error('HUD Not Shown') },
  })
  await f.open()
  const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(run.succeeded, false); assert.match(run.message!, /HUD Not Shown/)
  assert.equal(f.messages.some(message => message.type === 'metadata' && message.subtitle === 'Must Not Run'), false)
  await f.owner.close(); assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.nativeCalls(), 0)
})

test('an undefined presenter rejection cannot continue the real command as though the HUD was shown', { timeout: 15000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=async()=>{await api.showHUD('Refused');await api.updateCommandMetadata({subtitle:'Must Not Run'})}`, 'no-view', {}, 'hud-undefined-refusal', {
    hud: async () => { throw undefined },
  })
  await f.open()
  const run = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
  assert.equal(run.succeeded, false); assert.match(run.message!, /HUD presentation failed/)
  assert.equal(f.messages.some(message => message.type === 'metadata' && message.subtitle === 'Must Not Run'), false)
  await f.owner.close(); assert.equal(f.owner.liveCommandCount, 0)
})

test('failed HUD cleanup still stops the real child and retains owner custody until retry succeeds', { timeout: 15000 }, async t => {
  const closed = Promise.withResolvers<void>(); let closes = 0
  const f = await commandOwnerFixture(t, `exports.default=async()=>{await api.showHUD('Held Cleanup')}`, 'no-view', {}, 'hud-cleanup-retry', {
    hud: async () => ({ closed: closed.promise, close: () => { if (++closes === 1) throw Error('Controlled HUD Close Failure'); closed.resolve() } }),
  })
  try {
    await f.open(); await f.waitRuntime(message => message.type === 'outcome' && message.feedbackPending === true)
    const pid = f.managers[0]!.childPid!
    assert.ok(pid)
    await assert.rejects(f.owner.close(), /Command teardown could not be completed/)
    assert.equal(closes, 1); assert.equal(f.owner.liveCommandCount, 1)
    assert.throws(() => process.kill(-pid, 0), /ESRCH/, 'failed HUD cleanup must not skip child cleanup')
    await assert.rejects(f.open(), /busy|cleanup|closed/i)
    assert.equal(f.managers.length, 1, 'failed cleanup cannot admit a replacement child')
    await f.owner.close(); assert.equal(closes, 2); assert.equal(f.owner.liveCommandCount, 0)
  } finally { closed.resolve(); await f.owner.close() }
})

test('HUD presentation preserves the original accepted action allowance without granting another effect', { timeout: 15000 }, async t => {
  const copied: string[] = []
  const f = await commandOwnerFixture(t,
    `exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'HUD',actions:React.createElement(api.ActionPanel,null,React.createElement(api.Action,{title:'Show and Copy',onAction:async()=>{await api.showHUD('Ready');await api.Clipboard.copy('Original Allowance');try{await api.Clipboard.copy('Must Not Copy');throw Error('Second Effect Accepted')}catch(error){if(error.message==='Second Effect Accepted')throw error}await api.updateCommandMetadata({subtitle:'One Original Effect'})}}))}))`,
    'view', {}, 'hud-action-allowance', { native: { copyText: async (_owner, text) => { copied.push(text) } } })
  await f.open(); await f.invoke('Show and Copy')
  const refusal = await f.waitRuntime(message => message.type === 'error')
  assert.match(refusal.message!, /Unowned native extension request/)
  await f.owner.close()
  assert.deepEqual(copied, ['Original Allowance']); assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.nativeCalls(), 0)
  assert.equal(f.messages.some(message => message.type === 'metadata' && message.subtitle === 'One Original Effect'), false)
})
