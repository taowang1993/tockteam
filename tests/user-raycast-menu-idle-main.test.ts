import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'

async function until(predicate: () => boolean, label: string): Promise<void> {
  const deadline = Date.now() + 5000
  while (!predicate()) { if (Date.now() >= deadline) throw new Error(`Timed out: ${label}`); await delay(20) }
}
const source = `exports.default=props=>React.createElement(api.MenuBarExtra,{title:'Process '+process.pid,tooltip:'Owned Help'},React.createElement(api.MenuBarExtra.Item,{title:'Run',onAction:async event=>api.updateCommandMetadata({subtitle:process.pid+':'+props.launchType+':'+event.type})}))`

test('a settled closed menu releases its whole child group and reopens a fresh session on its retained button', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, source, 'menu-bar')
  await f.open(); const first = await f.ready(), pid = f.managers[0]!.childPid!, child = f.captureChild(f.managers[0]!), original = f.menuSnapshots.at(-1)!
  f.menuTracking(true); await delay(180); assert.equal(f.owner.liveCommandCount, 1, 'An open settled menu stays alive')
  f.menuTracking(false)
  await until(() => {
    assert.deepEqual(f.errors, [], 'Menu retirement reported an error before the child was released')
    return f.owner.liveCommandCount === 0
  }, 'idle child cleanup')
  assert.equal(f.managers[0]!.childPid, undefined); child.assertRetired()
  assert.equal(f.menusClosed(), 0); const idle = f.menuSnapshots.at(-1)!
  assert.notEqual(idle.generation, original.generation); assert.equal(idle.title, original.title); assert.equal(idle.tooltip, 'Owned Help')
  assert.equal(idle.placeholder, false); assert.deepEqual(idle.rows.map(row => row.title), original.rows.map(row => row.title))
  f.menuClick(original.generation, original.rows[0]!.eventId, 'left-click'); assert.equal(f.managers.length, 1)
  assert.throws(() => f.owner.send({ webContentsId: 61 }, { sessionId: first.sessionId, revision: first.revision, eventId: original.rows[0]!.eventId, kind: 'menuAction', clickType: 'left-click' }), /stale/)
  f.menuTracking(true)
  const second = await f.waitRuntime(message => message.type === 'ready' && message.sessionId !== first.sessionId), nextPid = f.managers[1]!.childPid!, fresh = f.menuSnapshots.at(-1)!
  assert.notEqual(second.sessionId, first.sessionId); assert.notEqual(nextPid, pid); assert.equal(fresh.title, 'Process '+nextPid); assert.equal(fresh.placeholder, false)
  assert.notEqual(fresh.generation, idle.generation, 'Fresh rows and callbacks publish while open; the native adapter owns deferring the button anchor')
  f.menuClick(fresh.generation, fresh.rows[0]!.eventId, 'right-click')
  await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === nextPid+':userInitiated:right-click')
  await f.waitRuntime(message => message.type === 'outcome' && message.sessionId === second.sessionId)
  await f.mutate('disable'); assert.equal(f.menusClosed(), 1); assert.equal(f.owner.liveCommandCount, 0)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('an effect Host read and its following React commit drain before a settled menu is released', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=()=>{const[title,setTitle]=React.useState('Reading');React.useEffect(()=>{void(async()=>{await api.getApplications();await api.updateCommandMetadata({subtitle:'Read Finished'});setTitle('Settled')})()},[]);return React.createElement(api.MenuBarExtra,{title})}`, 'menu-bar')
  const gate = Promise.withResolvers<unknown>(), started = Promise.withResolvers<void>()
  f.holdApplications(() => { started.resolve(); return gate.promise })
  await f.open(); await started.promise; await delay(180)
  assert.equal(f.owner.liveCommandCount, 1); assert.equal(f.managers[0]!.menuActive, true)
  gate.resolve([]); await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Read Finished')
  await f.waitRuntime(message => message.type === 'patch' && (message.root as any).children[0]?.props.title === 'Settled')
  const settled = f.menuSnapshots.at(-1)!
  await until(() => f.owner.liveCommandCount === 0, 'effect/read drain')
  const idle = f.menuSnapshots.at(-1)!
  assert.notEqual(idle.generation, settled.generation); assert.equal(idle.title, 'Settled'); assert.equal(idle.placeholder, false)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('loading and accepted closed-menu actions block idle release until their work settles', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=()=>{const[loading,setLoading]=React.useState(true);return React.createElement(api.MenuBarExtra,{title:'Work',isLoading:loading},React.createElement(api.MenuBarExtra.Item,{title:'Finish Loading',onAction:()=>setLoading(false)}),React.createElement(api.MenuBarExtra.Item,{title:'Wait',onAction:async()=>{await api.getApplications();await api.updateCommandMetadata({subtitle:'Action Finished'})}}))}`, 'menu-bar')
  const gate = Promise.withResolvers<unknown>(), started = Promise.withResolvers<void>()
  f.holdApplications(() => { started.resolve(); return gate.promise })
  await f.open(); await f.ready(); await delay(180); assert.equal(f.owner.liveCommandCount, 1, 'Loading is work even while closed')
  f.menuTracking(true); let frame = f.menuSnapshots.at(-1)!
  f.menuClick(frame.generation, frame.rows[0]!.eventId, 'left-click')
  await f.waitRuntime(message => message.type === 'patch' && (message.root as any).children[0]?.props.isLoading === false)
  frame = f.menuSnapshots.at(-1)!; f.menuClick(frame.generation, frame.rows[1]!.eventId, 'right-click')
  await started.promise; f.menuTracking(false); await delay(180)
  assert.equal(f.owner.liveCommandCount, 1)
  gate.resolve([]); await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Action Finished')
  const settled = f.menuSnapshots.at(-1)!
  await until(() => f.owner.liveCommandCount === 0, 'accepted action completion')
  const idle = f.menuSnapshots.at(-1)!
  assert.notEqual(idle.generation, settled.generation); assert.equal(idle.placeholder, false)
  assert.deepEqual(idle.rows.map(row => row.title), settled.rows.map(row => row.title))
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('an opening during idle cleanup waits for the full retired slot and Disable cancels it', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, source, 'menu-bar'), gate = Promise.withResolvers<void>()
  await f.open(); await f.ready(); f.menuTracking(true)
  f.delayNextClose(() => gate.promise); const beforeClose = f.menuSnapshots.at(-1)!; f.menuTracking(false)
  try {
    await until(() => f.menuSnapshots.at(-1)!.generation !== beforeClose.generation, 'native button suspension')
    f.menuTracking(true); await delay(60); assert.equal(f.managers.length, 1); assert.equal(f.owner.liveCommandCount, 1)
    const disabled = f.mutate('disable'); gate.resolve(); await disabled
    assert.equal(f.install.status().enabled, false); assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.managers.length, 1)
    assert.equal(f.menusClosed(), 1); f.menuTracking(false); f.menuTracking(true); await delay(60); assert.equal(f.managers.length, 1)
    assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  } finally { gate.resolve() }
})

test('an opening held by idle cleanup starts once after the old group stops and inherits native tracking', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, source, 'menu-bar'), gate = Promise.withResolvers<void>()
  await f.open(); const first = await f.ready(), pid = f.managers[0]!.childPid!, child = f.captureChild(f.managers[0]!)
  f.menuTracking(true); f.delayNextClose(() => gate.promise); const beforeClose = f.menuSnapshots.at(-1)!; f.menuTracking(false)
  try {
    await until(() => f.menuSnapshots.at(-1)!.generation !== beforeClose.generation, 'native suspension before queued open')
    f.menuTracking(true); f.menuTracking(false); f.menuTracking(true); await delay(60)
    assert.equal(f.managers.length, 1); assert.equal(f.owner.liveCommandCount, 1)
    gate.resolve(); await f.waitRuntime(message => message.type === 'ready' && message.sessionId !== first.sessionId)
    assert.equal(f.managers.length, 2); assert.equal(f.owner.liveCommandCount, 1); child.assertRetired()
    await delay(180); assert.equal(f.owner.liveCommandCount, 1, 'The new session inherits the currently open native menu')
    assert.equal(f.menusClosed(), 0); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  } finally { gate.resolve() }
})

test('failed idle cleanup retains custody and a retry stops the group before the old native handle is removed', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, source, 'menu-bar')
  await f.open(); await f.ready(); const child = f.captureChild(f.managers[0]!)
  f.failNextClose(); await until(() => f.errors.length > 0, 'injected idle stop failure')
  assert.equal(f.owner.liveCommandCount, 1); assert.equal(f.managers.length, 1)
  f.menuTracking(true); await delay(60); assert.equal(f.managers.length, 1)
  await f.owner.close(); assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.menusClosed(), 1)
  child.assertRetired(); assert.equal(f.nativeCalls(), 0)
})
