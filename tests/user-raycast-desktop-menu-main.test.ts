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

test('reopened menu clicks await earlier work and keep the callback captured before later React updates', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=()=>{const[state,setState]=React.useState(0);return React.createElement(api.MenuBarExtra,{title:String(state)},React.createElement(api.MenuBarExtra.Item,{title:'Run',onAction:async event=>{setState(state+1);await api.updateCommandMetadata({subtitle:'Start:'+state+':'+event.type});await api.getApplications();setState(state+2);await api.updateCommandMetadata({subtitle:'End:'+state+':'+event.type})}}))}`, 'menu-bar')
  const gate = Promise.withResolvers<unknown>(), started = Promise.withResolvers<void>(); let reads = 0
  f.holdApplications(() => { reads++; started.resolve(); return reads === 1 ? gate.promise : Promise.resolve([]) })
  await f.open(); await f.ready()
  const initial = f.menuSnapshots.at(-1)!, first = initial.rows[0]!
  f.menuClick(initial.generation, first.eventId, 'left-click')
  await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Start:0:left-click')
  await f.waitRuntime(message => message.type === 'patch' && (message.root as any)?.children[0]?.props.title === '1')
  await started.promise
  const reopened = f.menuSnapshots.at(-1)!
  assert.equal(reopened.title, '1')
  assert.equal(reopened.busy, false, 'A reopened menu keeps accepting clicks until its bounded queue is full')
  f.menuClick(reopened.generation, reopened.rows[0]!.eventId, 'right-click')
  f.menuClick(reopened.generation, reopened.rows[0]!.eventId, 'left-click')
  assert.equal(reads, 1, 'Accepted later clicks must wait for the running action')
  gate.resolve([])
  await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'End:1:left-click')
  await f.waitRuntime(message => message.type === 'outcome' && f.runtimeMessages.filter(entry => entry.type === 'outcome').length === 3)
  assert.deepEqual(f.runtimeMessages.filter(message => message.type === 'metadata').map(message => message.subtitle), [
    'Start:0:left-click', 'End:0:left-click', 'Start:1:right-click', 'End:1:right-click', 'Start:1:left-click', 'End:1:left-click',
  ])
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('Disable cancels the running and queued menu work before any later callback can publish metadata', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=()=>React.createElement(api.MenuBarExtra,{title:'Queue'},React.createElement(api.MenuBarExtra.Item,{title:'Run',onAction:async event=>{await api.getApplications();await api.updateCommandMetadata({subtitle:'Must Not Complete '+event.type})}}))`, 'menu-bar')
  const gate = Promise.withResolvers<unknown>(), started = Promise.withResolvers<void>()
  f.holdApplications(() => { started.resolve(); return gate.promise })
  await f.open(); await f.ready(); const initial = f.menuSnapshots.at(-1)!
  f.menuClick(initial.generation, initial.rows[0]!.eventId, 'left-click'); await started.promise
  f.menuClick(initial.generation, initial.rows[0]!.eventId, 'right-click')
  await f.mutate('disable'); gate.resolve([]); await Promise.resolve()
  assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.managers[0]!.childPid, undefined); assert.equal(f.menusClosed(), 1)
  assert.equal(f.runtimeMessages.some(message => message.type === 'metadata' || message.type === 'outcome'), false)
  f.menuClick(initial.generation, initial.rows[0]!.eventId, 'left-click'); assert.equal(f.owner.liveCommandCount, 0)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('accepted menu callbacks finish after a null render without restoring a stale native item', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=()=>{const[hidden,setHidden]=React.useState(false);return hidden?null:React.createElement(api.MenuBarExtra,{title:'Queue'},React.createElement(api.MenuBarExtra.Item,{title:'Hide',onAction:async event=>{setHidden(true);await api.getApplications();await api.updateCommandMetadata({subtitle:'Finished '+event.type})}}))}`, 'menu-bar')
  const gate = Promise.withResolvers<unknown>(), started = Promise.withResolvers<void>(); let reads = 0
  f.holdApplications(() => { started.resolve(); return ++reads === 1 ? gate.promise : Promise.resolve([]) })
  await f.open(); await f.ready(); const initial = f.menuSnapshots.at(-1)!
  f.menuClick(initial.generation, initial.rows[0]!.eventId, 'left-click')
  f.menuClick(initial.generation, initial.rows[0]!.eventId, 'right-click')
  await started.promise
  await f.waitRuntime(message => message.type === 'patch' && (message.root as any)?.children.length === 0)
  assert.equal(f.menusClosed(), 1); const published = f.menuSnapshots.length
  f.menuClick(initial.generation, initial.rows[0]!.eventId, 'left-click'); gate.resolve([])
  await f.waitRuntime(message => message.type === 'outcome' && f.runtimeMessages.filter(entry => entry.type === 'outcome').length === 2)
  assert.deepEqual(f.runtimeMessages.filter(message => message.type === 'metadata').map(message => message.subtitle), ['Finished left-click', 'Finished right-click'])
  assert.equal(f.menuSnapshots.length, published); assert.equal(f.owner.liveCommandCount, 1)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('production native tracking exempts an open settled menu and closure expires its overdue action', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=()=>React.createElement(api.MenuBarExtra,{title:'Open'},React.createElement(api.MenuBarExtra.Item,{title:'Wait',onAction:()=>new Promise(()=>{})}))`, 'menu-bar')
  await f.open(); await f.ready()
  const initial = f.menuSnapshots.at(-1)!, pid = f.managers[0]!.childPid!
  let now = 0
  t.mock.method(performance, 'now', () => now)
  t.mock.timers.enable({ apis: ['setTimeout'] })
  try {
    f.menuTracking(true)
    f.menuClick(initial.generation, initial.rows[0]!.eventId, 'left-click')
    now = 120000; t.mock.timers.tick(120000)
    assert.deepEqual(f.errors, []); assert.equal(f.owner.liveCommandCount, 1); assert.equal(f.menusClosed(), 0)
    f.menuTracking(false); t.mock.timers.tick(0)
    assert.ok(f.runtimeMessages.some(message => message.type === 'error' && message.message === 'Extension menu work timed out'))
    assert.equal(f.managers[0]!.menuActive, false)
  } finally { t.mock.timers.reset(); t.mock.restoreAll() }
  await f.owner.close()
  assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.menusClosed(), 1)
  assert.equal(f.managers[0]!.childPid, undefined); assert.throws(() => process.kill(-pid, 0), /ESRCH/)
  const retired = f.runtimeMessages.length
  f.menuTracking(true); f.menuClick(initial.generation, initial.rows[0]!.eventId, 'left-click')
  assert.equal(f.runtimeMessages.length, retired); assert.equal(f.nativeCalls(), 0)
})

test('the saved-color Electron menu forwards owned tracking without enabling the unsupported picker', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=()=>{const[title,setTitle]=React.useState('Colors');return React.createElement(api.MenuBarExtra,{title},React.createElement(api.MenuBarExtra.Item,{title:'Pick Color',onAction:()=>{throw Error('Unsupported picker ran')}}),React.createElement(api.MenuBarExtra.Section,{title:'Favorites'},React.createElement(api.MenuBarExtra.Item,{title:'#FF6363',onAction:()=>{setTitle('Updated Colors');return new Promise(()=>{})}})))}`, 'menu-bar', {}, 'color-picker')
  await f.open(); await f.ready()
  const menu = f.colorMenus.at(-1)!
  assert.equal(menu.template[0]!.enabled, false)
  assert.equal(f.menuSnapshots.length, 0, 'Saved-color restrictions stay on their existing Electron path')
  let now = 0
  t.mock.method(performance, 'now', () => now)
  t.mock.timers.enable({ apis: ['setTimeout'] })
  try {
    menu.emit('menu-will-show'); menu.template.find(row => row.label === 'Favorites')!.submenu![0]!.click!()
    await f.waitRuntime(message => message.type === 'patch')
    assert.equal(f.colorMenus.length, 2, 'A render may prepare another context menu while the old one is tracking')
    now = 120000; t.mock.timers.tick(120000)
    assert.deepEqual(f.errors, []); assert.equal(f.owner.liveCommandCount, 1)
    menu.emit('menu-will-close'); t.mock.timers.tick(0)
    assert.ok(f.runtimeMessages.some(message => message.type === 'error' && message.message === 'Extension menu work timed out'))
  } finally { t.mock.timers.reset(); t.mock.restoreAll() }
  await f.owner.close()
  assert.equal(f.menusClosed(), 1); assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.nativeCalls(), 0)
  menu.emit('menu-will-show'); assert.equal(f.owner.liveCommandCount, 0)
})
