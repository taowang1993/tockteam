import assert from 'node:assert/strict'
import { test } from 'node:test'
import { actionSource, commandOwnerFixture, sourceAction } from './fixtures/user-raycast-command-owner.ts'

const link = (extension: string, command = 'source', fallbackText = 'Internal Target') => `raycast://extensions/Fixture%20Author/${extension}/${command}?fallbackText=${encodeURIComponent(fallbackText)}`

test('SDK open keeps palette URLs internal and waits for the current Host acknowledgement', { timeout: 20000 }, async t => {
  const shown: number[] = [], gate = Promise.withResolvers<void>()
  const f = await commandOwnerFixture(t, actionSource(sourceAction('Reopen', `await api.open('raycast://');await api.updateCommandMetadata({subtitle:'Palette Acknowledged'})`)), 'view', {
    foregroundOwner: async (owner, current) => { assert.ok(current); assert.equal(current(), true); shown.push(owner.webContentsId); await gate.promise; assert.ok(current); assert.equal(current(), true); return owner },
  })
  await f.open(); const source = await f.ready(); const pending = f.invoke('Reopen')
  try {
    const end = performance.now() + 2000
    while (!shown.length && performance.now() < end) await new Promise(resolve => setTimeout(resolve, 5))
    assert.deepEqual(shown, [61]); assert.equal(f.messages.some(message => message.subtitle === 'Palette Acknowledged'), false)
  } finally { gate.resolve() }
  await pending; await f.wait(message => message.subtitle === 'Palette Acknowledged')
  assert.equal(f.managers.length, 1); assert.equal(f.owner.liveCommandCount, 1); assert.equal((await f.ready()).sessionId, source.sessionId)
  assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
})

test('SDK command URLs use the existing foreground handoff without resuming the retired source', { timeout: 20000 }, async t => {
  const target = link('owner-fixture')
  const source = `exports.default=props=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:props.fallbackText||'Initial Source',actions:React.createElement(api.ActionPanel,null,${sourceAction('Open Link', `await api.open(${JSON.stringify(target)});throw Error('Retired caller resumed')`)})}));`
  const f = await commandOwnerFixture(t, source); await f.open(); const original = await f.ready(), pid = f.managers[0]!.childPid!
  await f.invoke('Open Link'); const next = await f.wait(message => message.type === 'ready' && message.sessionId !== original.sessionId)
  assert.match(JSON.stringify(next.root), /Internal Target/); assert.equal(f.owner.liveCommandCount, 1)
  assert.throws(() => process.kill(-pid, 0), /ESRCH/); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
})

test('unknown Raycast routes and missing installed targets reopen the palette without dispatching another command', { timeout: 20000 }, async t => {
  let shown = 0
  const urls = ['raycast://unknown/path', link('missing-extension'), link('owner-fixture', 'absent')]
  const f = await commandOwnerFixture(t, actionSource(urls.map((url, i) => sourceAction(`Open ${i}`, `await api.open(${JSON.stringify(url)})`)).join(',')), 'view', {
    foregroundOwner: async (owner, current) => { assert.ok(current); assert.equal(current(), true); shown++; return owner },
  })
  await f.open(); await f.ready()
  for (let i = 0; i < urls.length; i++) { await f.invoke(`Open ${i}`); await f.wait(message => message.type === 'outcome' && message.eventId === `action-${i}` && message.succeeded === true) }
  assert.equal(shown, 3); assert.equal(f.managers.length, 1); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
})

test('cross-extension command URLs retain fresh approval and cancellation never falls back to a palette show', { timeout: 25000 }, async t => {
  const target = await commandOwnerFixture(t, `exports.default=props=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:props.fallbackText||'Target'}))`, 'view', {}, 'target-fixture')
  let approvals = 0, shows = 0
  const f = await commandOwnerFixture(t, actionSource(sourceAction('Cross Link', `let refused=false;try{await api.open(${JSON.stringify(link('target-fixture'))})}catch(e){refused=e.message.includes('not approved')}if(!refused)throw Error('Expected cancellation')`)), 'view', {
    resolveInstall: () => target.install,
    approveLaunch: async () => { approvals++; return false },
    foregroundOwner: async owner => { shows++; return owner },
  })
  await f.open(); const source = await f.ready()
  for (let i = 0; i < 2; i++) { const prior = f.messages.length; await f.invoke('Cross Link'); await f.wait(message => f.messages.indexOf(message) >= prior && message.type === 'outcome' && message.succeeded === true) }
  assert.equal(approvals, 2); assert.equal(shows, 2, 'the existing handoff shows the approval owner once per request, with no fallback show'); assert.equal((await f.ready()).sessionId, source.sessionId)
  assert.equal(f.managers.length, 1); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
})

test('command-link window preparation receives cancellation ownership and cannot outlive its source', { timeout: 20000 }, async t => {
  let lease: (() => boolean) | undefined, signal: AbortSignal | undefined
  const entered = Promise.withResolvers<void>(), gate = Promise.withResolvers<void>()
  const f = await commandOwnerFixture(t, actionSource(sourceAction('Prepare Target', `await api.open(${JSON.stringify(link('owner-fixture'))})`)), 'view', {
    foregroundOwner: async (owner, current, abort) => { lease = current; signal = abort; entered.resolve(); await gate.promise; return owner },
  })
  await f.open(); await f.ready(); await f.invoke('Prepare Target'); await entered.promise
  try {
    assert.equal(typeof lease, 'function'); assert.equal(lease!(), true); assert.equal(signal?.aborted, false)
    f.loseWindow(); await f.owner.closeOwner({ webContentsId: 61 }); assert.equal(lease!(), false); assert.equal(signal?.aborted, true)
  } finally { gate.resolve() }
  assert.equal(f.managers.length, 1); assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.nativeCalls(), 0)
})

test('background no-view commands cannot bring the palette forward through an internal URL', { timeout: 20000 }, async t => {
  let shown = 0
  const f = await commandOwnerFixture(t, `exports.default=async()=>{let refused=false;try{await api.open('raycast://')}catch{refused=true}if(!refused)throw Error('Background showed palette');await api.updateCommandMetadata({subtitle:'Background Link Suppressed'})}`, 'no-view', {
    foregroundOwner: async owner => { shown++; return owner },
  })
  await f.owner.startInstalledCommand({ webContentsId: 61 }, f.install, 'source', { launchType: 'background' }, f.selected.digest)
  await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run' && message.succeeded === true)
  assert.equal(shown, 0); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
})

test('a disabled link target fails explicitly without becoming a successful palette fallback', { timeout: 20000 }, async t => {
  const target = await commandOwnerFixture(t, actionSource(sourceAction('Unused', '')), 'view', {}, 'target-fixture'); target.install.disable()
  let shown = 0, approvals = 0
  const f = await commandOwnerFixture(t, actionSource(sourceAction('Disabled Link', `let refused=false;try{await api.open(${JSON.stringify(link('target-fixture'))})}catch(e){refused=e.message.includes('disabled')}if(!refused)throw Error('Disabled target silently reopened palette')`)), 'view', {
    resolveInstall: () => target.install,
    approveLaunch: async () => { approvals++; return true },
    foregroundOwner: async owner => { shown++; return owner },
  })
  await f.open(); await f.invoke('Disabled Link'); await f.wait(message => message.type === 'outcome' && message.succeeded === true)
  assert.equal(shown, 0); assert.equal(approvals, 0); assert.equal(f.managers.length, 1); assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
})
