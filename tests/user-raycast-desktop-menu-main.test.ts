import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync, writeFileSync } from 'node:fs'
import fs from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { join } from 'node:path'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'
import { actionSource, sourceAction } from './fixtures/user-raycast-command-owner.ts'

const savedRoot = { type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props: { title: 'Saved Button', tooltip: 'Saved Help', icon: 'Circle' }, children: [] }] }

test('production restoration is cold and native opening starts a fresh owned session with the saved launch unchanged', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=props=>{if(props.arguments.query!==' Saved 李 '||props.launchType!=='background'||props.fallbackText!=='Saved Fallback'||props.launchContext.nested[0]!=='文'||!Object.isFrozen(props.launchContext.nested))throw Error('Saved launch changed');return React.createElement(api.MenuBarExtra,{title:'Fresh '+props.arguments.query},React.createElement(api.MenuBarExtra.Item,{title:'Fresh Action',onAction:async event=>api.updateCommandMetadata({subtitle:event.type+':'+props.launchType})}))}`, 'menu-bar')
  const source = join(f.root, 'source'), manifest = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8'))
  manifest.commands[0].arguments = [{ name: 'query', type: 'text', required: true }]
  writeFileSync(join(source, 'package.json'), JSON.stringify(manifest))
  const installed = f.install.prepare(source, 'source'); f.install.approve(installed.digest); f.install.enable()
  const launch = { launchType: 'background' as const, arguments: { query: ' Saved 李 ' }, launchContext: { nested: ['文'] }, fallbackText: 'Saved Fallback' }
  f.install.activateMenu('source', launch, installed.digest)
  f.install.updateMenuButton(installed.extensionId, 'source', installed.digest, launch, savedRoot)
  await f.restoreMenus(); await f.restoreMenus()
  assert.equal(f.menuSnapshots.length, 1); assert.equal(f.menuSnapshots[0]!.title, 'Saved Button')
  assert.equal(f.menuSnapshots[0]!.rows[0]!.eventId, ''); assert.equal(f.managers.length, 0); assert.equal(f.owner.busy, false); assert.deepEqual(f.runtimeMessages, [])
  f.loseWindow(); f.menuTracking(true); f.menuTracking(false); f.menuTracking(true)
  await f.waitRuntime(message => message.type === 'ready')
  assert.equal(f.managers.length, 1); assert.equal(f.owner.liveCommandCount, 1); assert.equal(f.menusClosed(), 0)
  const live = f.menuSnapshots.at(-1)!; assert.equal(live.title, 'Fresh  Saved 李 ')
  f.menuClick(live.generation, live.rows[0]!.eventId, 'right-click')
  await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'right-click:background')
  await f.waitRuntime(message => message.type === 'outcome')
  assert.deepEqual(f.install.menuRecords()[0]!.launch, launch)
  await f.owner.close(); f.destroyMenus(); assert.equal(f.managers[0]!.childPid, undefined)
  f.menuTracking(true); assert.equal(f.managers.length, 1); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('Disable removes a restored cold button and re-enabling restores it without starting code', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `throw Error('Cold restore must never import this module')`, 'menu-bar')
  const launch = { launchType: 'userInitiated' as const, arguments: {} }
  f.install.activateMenu('source', launch, f.selected.digest); f.install.updateMenuButton(f.selected.extensionId, 'source', f.selected.digest, launch, savedRoot)
  await f.restoreMenus(); assert.equal(f.menuSnapshots.length, 1)
  await f.mutate('disable'); assert.equal(f.menusClosed(), 1); assert.equal(f.owner.busy, false)
  f.menuTracking(true); assert.equal(f.managers.length, 0)
  await f.mutate('enable'); assert.equal(f.menuSnapshots.length, 2); assert.equal(f.managers.length, 0)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('a saved launch changed after restoration cannot start or silently reactivate its old command', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `throw Error('Stale restore must never import this module')`, 'menu-bar')
  const launch = { launchType: 'userInitiated' as const, arguments: {} }
  f.install.activateMenu('source', launch, f.selected.digest); f.install.updateMenuButton(f.selected.extensionId, 'source', f.selected.digest, launch, savedRoot)
  await f.restoreMenus(); f.install.activateMenu('source', { ...launch, fallbackText: 'Changed' }, f.selected.digest)
  f.menuTracking(true); await Promise.resolve(); await Promise.resolve()
  assert.equal(f.managers.length, 0); assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.errors.length, 1)
  assert.equal(f.install.menuRecords()[0]!.launch.fallbackText, 'Changed'); assert.equal(f.nativeCalls(), 0)
})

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

test('an explicit Desktop menu activation saves only its settled button and null keeps an inert cold activation', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=()=>{const[phase,setPhase]=React.useState('Settled');return phase==='Hidden'?null:React.createElement(api.MenuBarExtra,{title:phase,tooltip:'Owned Help',icon:'Circle',isLoading:phase==='Loading'},React.createElement(api.MenuBarExtra.Item,{title:'Load',onAction:()=>setPhase('Loading')}),React.createElement(api.MenuBarExtra.Item,{title:'Hide',onAction:()=>setPhase('Hidden')}))}`, 'menu-bar')
  assert.deepEqual(f.install.menuRecords(), [])
  await f.open(); await f.ready()
  assert.deepEqual(f.install.menuRecords(), [{ command: 'source', digest: f.selected.digest, launch: { launchType: 'userInitiated', arguments: {} }, button: { title: 'Settled', tooltip: 'Owned Help', icon: 'Circle' } }])
  const state = join(f.root, 'installed', 'state', 'owner-fixture.json.menu-commands.v1.json'), before = readFileSync(state)
  const initial = f.menuSnapshots.at(-1)!
  f.menuClick(initial.generation, initial.rows[0]!.eventId, 'left-click')
  await f.waitRuntime(message => message.type === 'outcome')
  await f.waitRuntime(message => message.type === 'patch' && JSON.stringify(message.root).includes('Loading'))
  assert.deepEqual(readFileSync(state), before, 'Loading cannot replace the last settled button')
  const loading = f.menuSnapshots.at(-1)!
  f.menuClick(loading.generation, loading.rows[1]!.eventId, 'left-click')
  await f.waitRuntime(message => message.type === 'patch' && (message.root as any)?.children.length === 0)
  const cold = new UserRaycastInstall(join(f.root, 'installed'))
  assert.equal(cold.menuRecords().length, 1); assert.equal(cold.menuRecords()[0]!.button, undefined)
  await f.owner.close(); assert.equal(f.managers[0]!.childPid, undefined)
  assert.equal(cold.menuRecords().length, 1); assert.equal(f.owner.liveCommandCount, 0); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

const sdkLaunchTypes = ['userInitiated', 'background'] as const

function installSdkMenu(f: Awaited<ReturnType<typeof commandOwnerFixture>>) {
  const source = join(f.root, 'source'), manifest = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8'))
  manifest.commands.push({ name: 'menu', mode: 'menu-bar', arguments: [{ name: 'query', type: 'text', required: true }] })
  writeFileSync(join(source, 'package.json'), JSON.stringify(manifest))
  writeFileSync(join(source, 'icon.png'), readFileSync(new URL('../assets/icon.png', import.meta.url)))
  writeFileSync(join(source, 'menu.js'), `const React=require('react'),api=require('@raycast/api');exports.default=props=>React.createElement(api.MenuBarExtra,{title:'SDK '+props.arguments.query},React.createElement(api.MenuBarExtra.Item,{title:'SDK Action',onAction:async event=>api.updateCommandMetadata({subtitle:'SDK '+event.type})}))`)
  const selected = f.install.prepare(source, 'source'); f.install.approve(selected.digest); f.install.enable()
  return selected
}

for (const launchType of sdkLaunchTypes) {
  test(`an SDK ${launchType} menu is usable but does not return after restart unless enabled in Settings`, { timeout: 20000 }, async t => {
    const f = await commandOwnerFixture(t, actionSource(sourceAction('Open Menu', `await api.launchCommand(${sdkMenuRequest(launchType)})`)))
    installSdkMenu(f)
    await f.open(); await f.invoke('Open Menu')
    await f.waitRuntime(message => message.type === 'ready' && JSON.stringify(message.root).includes('SDK ' + launchType))
    assert.deepEqual(f.install.menuRecords(), [])
    assert.equal(f.owner.liveCommandCount, 2)
    const live = f.menuSnapshots.at(-1)!, native = f.nativeMenus.at(-1)!
    assert.equal(live.title, 'SDK SDK ' + launchType)
    assert.equal(live.rows[0]!.title, 'SDK Action', 'The opened SDK menu must expose a usable action')
    f.menuClick(live.generation, live.rows[0]!.eventId, 'left-click')
    await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'SDK left-click')
    assert.deepEqual(f.install.menuRecords(), [])
    assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)

    await f.owner.close(); f.destroyMenus()
    assert.equal(native.closed, true, 'Shutdown must close the SDK menu native handle')
    const cold = new UserRaycastInstall(join(f.root, 'installed'))
    assert.deepEqual(cold.menuRecords(), [], 'An SDK launch cannot persist saved activation')
    const managers = f.managers.length, messages = f.runtimeMessages.length, snapshots = f.menuSnapshots.length
    await f.restoreMenus()
    assert.equal(f.menuSnapshots.length, snapshots, 'Cold restore must not recreate an SDK-only menu')
    assert.equal(f.managers.length, managers, 'Cold restore must not execute the extension')
    assert.equal(f.runtimeMessages.length, messages)
    assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  })

  test(`an SDK ${launchType} launch preserves a Settings-enabled menu's saved launch and button`, { timeout: 20000 }, async t => {
    const sourceLaunch = `await api.launchCommand(${sdkMenuRequest(launchType)})`
    const f = await commandOwnerFixture(t, actionSource(sourceAction('Open Menu', sourceLaunch)))
    const selected = installSdkMenu(f)
    const savedLaunch = { launchType: 'background' as const, arguments: { query: 'Saved 李' }, launchContext: { source: 'Settings', nested: ['保存'] }, fallbackText: 'Saved Fallback' }
    f.install.activateMenu('menu', savedLaunch, selected.digest)
    f.install.updateMenuButton(selected.extensionId, 'menu', selected.digest, savedLaunch, savedRoot)
    const state = join(f.root, 'installed', 'state', 'owner-fixture.json.menu-commands.v1.json'), before = readFileSync(state)

    await f.open(); await f.invoke('Open Menu')
    await f.waitRuntime(message => message.type === 'ready' && JSON.stringify(message.root).includes('SDK ' + launchType))
    assert.equal(f.menuSnapshots.at(-1)!.title, 'SDK SDK ' + launchType, 'The SDK launch should show its live title')
    assert.deepEqual(readFileSync(state), before, 'An SDK launch must preserve the saved menu file byte for byte')
    assert.deepEqual(f.install.menuRecords(), [{ command: 'menu', digest: selected.digest, launch: savedLaunch, button: { title: 'Saved Button', tooltip: 'Saved Help', icon: 'Circle' } }])
    assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)

    const native = f.nativeMenus.at(-1)!
    await f.owner.close(); f.destroyMenus()
    assert.equal(native.closed, true, 'Shutdown must close the SDK menu native handle')
    const cold = new UserRaycastInstall(join(f.root, 'installed'))
    assert.deepEqual(cold.menuRecords()[0]!.launch, savedLaunch)
    assert.deepEqual(cold.menuRecords()[0]!.button, { title: 'Saved Button', tooltip: 'Saved Help', icon: 'Circle' })
    const managers = f.managers.length, messages = f.runtimeMessages.length
    await f.restoreMenus()
    assert.equal(f.menuSnapshots.at(-1)!.title, 'Saved Button', 'Restart must restore the explicitly enabled button')
    assert.equal(f.managers.length, managers, 'Cold restore must not start extension code')
    assert.equal(f.runtimeMessages.length, messages)
    assert.deepEqual(readFileSync(state), before)
    assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  })

  test(`an SDK ${launchType} launch cannot re-enable a menu removed from Settings`, { timeout: 20000 }, async t => {
    const f = await commandOwnerFixture(t, actionSource(sourceAction('Open Menu', `await api.launchCommand(${sdkMenuRequest(launchType)})`)))
    const selected = installSdkMenu(f), savedLaunch = { launchType: 'userInitiated' as const, arguments: { query: 'Saved' } }
    f.install.activateMenu('menu', savedLaunch, selected.digest)
    f.install.updateMenuButton(selected.extensionId, 'menu', selected.digest, savedLaunch, savedRoot)
    f.install.deactivateMenu('menu', selected.digest)
    const state = join(f.root, 'installed', 'state', 'owner-fixture.json.menu-commands.v1.json'), before = readFileSync(state)

    await f.open(); await f.invoke('Open Menu')
    await f.waitRuntime(message => message.type === 'ready' && JSON.stringify(message.root).includes('SDK ' + launchType))
    assert.deepEqual(f.install.menuRecords(), [])
    assert.deepEqual(readFileSync(state), before, 'An SDK launch must leave a removed activation removed')
    const native = f.nativeMenus.at(-1)!, managers = f.managers.length, messages = f.runtimeMessages.length, snapshots = f.menuSnapshots.length
    await f.owner.close(); f.destroyMenus()
    assert.equal(native.closed, true)
    const cold = new UserRaycastInstall(join(f.root, 'installed'))
    assert.deepEqual(cold.menuRecords(), [])
    await f.restoreMenus()
    assert.equal(f.menuSnapshots.length, snapshots)
    assert.equal(f.managers.length, managers)
    assert.equal(f.runtimeMessages.length, messages)
    assert.deepEqual(readFileSync(state), before)
    assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  })
}

function sdkMenuRequest(launchType: typeof sdkLaunchTypes[number]): string {
  const type = launchType === 'background' ? 'Background' : 'UserInitiated'
  return `{name:'menu',type:api.LaunchType.${type},arguments:{query:'SDK ${launchType}'},context:{source:'SDK',nested:['${launchType}']},fallbackText:'SDK ${launchType} Fallback'}`
}

test('row and loading patches avoid install scans while a changed settled button uses one authenticated snapshot', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=()=>{const[rows,setRows]=React.useState(0),[loading,setLoading]=React.useState(false),[title,setTitle]=React.useState('Status');return React.createElement(api.MenuBarExtra,{title,isLoading:loading},React.createElement(api.MenuBarExtra.Item,{title:'Rows '+rows,onAction:()=>setRows(value=>value+1)}),React.createElement(api.MenuBarExtra.Item,{title:'Loading',onAction:()=>setLoading(true)}),React.createElement(api.MenuBarExtra.Item,{title:'Button',onAction:()=>{setLoading(false);setTitle('Updated')}}))}`, 'menu-bar')
  await f.open(); await f.ready()
  let scans = 0
  const opendir = fs.opendirSync
  t.mock.method(fs, 'opendirSync', ((...args: Parameters<typeof opendir>) => { if (args[0] === join(f.root, 'installed', 'current')) scans++; return opendir(...args) }) as typeof opendir)
  syncBuiltinESMExports()
  const click = async (index: number) => {
    const frame = f.runtimeMessages.findLast(message => message.type === 'ready' || message.type === 'patch')!, menu = f.menuSnapshots.at(-1)!, id = menu.rows[index]!.eventId
    f.menuClick(menu.generation, id, 'left-click')
    await f.waitRuntime(message => message.type === 'outcome' && message.eventId === id && message.revision === frame.revision)
    await f.waitRuntime(message => message.type === 'patch' && message.revision > frame.revision)
  }
  try {
    await click(0); await click(1)
    assert.equal(scans, 0, 'Unchanged and loading buttons cannot trigger bundle rereads')
    await click(2); assert.equal(scans, 1, 'A changed button authenticates one current snapshot')
  } finally { t.mock.restoreAll(); syncBuiltinESMExports() }
  assert.equal(f.install.menuRecords()[0]!.button!.title, 'Updated'); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})
