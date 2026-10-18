import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'

test('production Main routes an explicitly activated generic menu into current native alternate rows and drains it on Disable', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=()=>{const[state,setState]=React.useState('Ready');return React.createElement(api.MenuBarExtra,{title:state,tooltip:'Menu Fixture'},React.createElement(api.MenuBarExtra.Item,{title:'Primary',shortcut:{modifiers:['cmd'],key:'r'},onAction:async()=>{setState('left-click')}}),React.createElement(api.MenuBarExtra.Item,{title:'Alternate',isAlternate:true,shortcut:{modifiers:['cmd','opt'],key:'r'},onAction:async event=>{await new Promise(resolve=>setTimeout(resolve,20));setState(event.type)}}))}`, 'menu-bar')
  assert.equal(f.menuSnapshots.length, 0, 'Approval and enablement cannot create a native menu')
  await f.open(); const ready = await f.ready(), snapshot = f.menuSnapshots.at(-1)!
  assert.ok(snapshot, 'The generic native menu must be connected by production Main')
  const alternate = snapshot.rows.find(row => row.alternate)!
  assert.equal(alternate.title, 'Alternate'); assert.equal(alternate.modifiers, 5)
  f.menuClick(snapshot.generation, alternate.eventId, 'right-click')
  await f.waitRuntime(message => message.type === 'outcome' && message.eventId === alternate.eventId && message.revision === ready.revision)
  assert.equal(f.menuSnapshots.at(-1)!.title, 'right-click'); assert.equal(f.menuSnapshots.at(-1)!.busy, false)
  await f.owner.closeOwner({ webContentsId: 61 }); assert.equal(f.owner.liveCommandCount, 1); assert.equal(f.menusClosed(), 0, 'Dismissing the launcher is not menu disablement')
  await f.mutate('disable'); assert.equal(f.menusClosed(), 1); assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.install.status().enabled, false)
  f.menuClick(snapshot.generation, alternate.eventId, 'left-click'); assert.equal(f.owner.liveCommandCount, 0); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})
