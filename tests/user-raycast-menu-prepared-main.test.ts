import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'

async function until(predicate: () => boolean): Promise<void> {
  const deadline = Date.now() + 5000
  while (!predicate()) { if (Date.now() >= deadline) throw new Error('Prepared menu observation timed out'); await delay(20) }
}

test('prepared rows survive idle release and a click during cleanup waits for a fresh callback after ordinary menu closure', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=props=>React.createElement(api.MenuBarExtra,{title:'Prepared',tooltip:'Prepared Help'},React.createElement(api.MenuBarExtra.Section,{title:'Tools'},React.createElement(api.MenuBarExtra.Item,{title:'Run',subtitle:'Saved Row',shortcut:{modifiers:['cmd'],key:'r'},onAction:async event=>api.updateCommandMetadata({subtitle:process.pid+':'+props.launchType+':'+event.type})})))`, 'menu-bar')
  const cleanup = Promise.withResolvers<void>()
  await f.open(); const original = await f.ready(), oldPid = f.managers[0]!.childPid!, oldChild = f.captureChild(f.managers[0]!), originalFrame = f.menuSnapshots.at(-1)!
  f.menuTracking(true); f.delayNextClose(() => cleanup.promise); f.menuTracking(false)
  try {
    await until(() => f.menuSnapshots.at(-1)!.generation !== originalFrame.generation)
    const prepared = f.menuSnapshots.at(-1)!, row = prepared.rows.find(row => row.title === 'Run')
    assert.ok(row, 'Retiring a runtime preserves the settled native row appearance')
    assert.equal(prepared.placeholder, false); assert.equal(prepared.tooltip, 'Prepared Help'); assert.equal(row.subtitle, 'Saved Row')
    assert.equal(row.key, 'r'); assert.equal(row.modifiers, 1); assert.ok(row.eventId)
    f.menuClick(originalFrame.generation, originalFrame.rows.find(row => row.title === 'Run')!.eventId, 'left-click')
    f.menuTracking(true); f.menuClick(prepared.generation, row.eventId, 'right-click'); f.menuTracking(false)
    await delay(60); assert.equal(f.managers.length, 1)
    assert.equal(f.runtimeMessages.some(message => message.type === 'metadata'), false, 'No retired callback runs while cleanup is held')
    cleanup.resolve()
    const fresh = await f.waitRuntime(message => message.type === 'ready' && message.sessionId !== original.sessionId), freshPid = f.managers[1]!.childPid!
    assert.ok(freshPid); assert.notEqual(freshPid, oldPid); oldChild.assertRetired()
    await f.waitRuntime(message => message.type === 'metadata' && message.sessionId === fresh.sessionId && message.subtitle === freshPid+':userInitiated:right-click')
    await f.waitRuntime(message => message.type === 'outcome' && message.sessionId === fresh.sessionId)
    assert.equal(f.runtimeMessages.filter(message => message.type === 'metadata').length, 1)
    assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  } finally { cleanup.resolve() }
})

test('a real fresh child with changed row semantics refuses the prepared click and shows a reopen hint', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `const cache=new api.Cache(),seen=cache.get('seen');cache.set('seen','yes');exports.default=()=>React.createElement(api.MenuBarExtra,{title:'Changing'},React.createElement(api.MenuBarExtra.Item,{title:seen?'Changed':'Run',onAction:async()=>api.updateCommandMetadata({subtitle:'Must Not Run'})}))`, 'menu-bar')
  const cleanup = Promise.withResolvers<void>()
  await f.open(); const original = await f.ready(), before = f.menuSnapshots.at(-1)!
  f.menuTracking(true); f.delayNextClose(() => cleanup.promise); f.menuTracking(false)
  try {
    await until(() => f.menuSnapshots.at(-1)!.generation !== before.generation)
    const prepared = f.menuSnapshots.at(-1)!
    f.menuTracking(true); f.menuClick(prepared.generation, prepared.rows[0]!.eventId, 'left-click'); f.menuTracking(false)
    cleanup.resolve(); await f.waitRuntime(message => message.type === 'ready' && message.sessionId !== original.sessionId)
    await until(() => f.errors.length > 0)
    assert.equal(f.runtimeMessages.some(message => message.type === 'metadata'), false)
    const hint = f.menuSnapshots.at(-1)!.rows[0]!
    assert.equal(hint.title, 'Reopen the Menu'); assert.equal(hint.eventId, '')
    assert.equal(f.managers.length, 2); assert.equal(f.nativeCalls(), 0)
  } finally { cleanup.resolve() }
})
