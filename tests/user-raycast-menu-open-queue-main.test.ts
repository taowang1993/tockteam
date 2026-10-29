import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { test, type TestContext } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'

async function menus(t: TestContext) {
  const f = await commandOwnerFixture(t, `exports.default=()=>React.createElement(api.MenuBarExtra,{title:'First'},React.createElement(api.MenuBarExtra.Item,{title:'Wait',onAction:async()=>{await api.getApplications();await api.updateCommandMetadata({subtitle:'First Finished'})}}))`, 'menu-bar')
  const source = join(f.root, 'source'), manifest = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8'))
  manifest.commands.push({ name: 'second', mode: 'menu-bar', arguments: [{ name: 'query', type: 'text', required: true }] }, { name: 'third', mode: 'menu-bar' })
  writeFileSync(join(source, 'package.json'), JSON.stringify(manifest))
  writeFileSync(join(source, 'second.js'), `const React=require('react'),api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};exports.default=props=>{if(props.arguments.query!=='Queued 李'||props.launchType!=='background'||props.launchContext.nested[0]!=='文'||props.fallbackText!=='Saved Fallback')throw Error('Queued launch changed');return React.createElement(api.MenuBarExtra,{title:'Second'},React.createElement(api.MenuBarExtra.Item,{title:'Run',onAction:async event=>api.updateCommandMetadata({subtitle:'Second:'+props.launchType+':'+event.type})}))}`)
  writeFileSync(join(source, 'third.js'), `const React=require('react'),api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};exports.default=props=>{if(props.launchType!=='userInitiated'||props.launchContext.order!==3)throw Error('Third launch changed');return React.createElement(api.MenuBarExtra,{title:'Third'})}`)
  const candidate = f.install.prepare(source, 'source'); f.install.approve(candidate.digest); f.install.enable()
  for (const [command, title, launch] of [
    ['source', 'Saved First', { launchType: 'userInitiated' as const, arguments: {} }],
    ['second', 'Saved Second', { launchType: 'background' as const, arguments: { query: 'Queued 李' }, launchContext: { nested: ['文'] }, fallbackText: 'Saved Fallback' }],
    ['third', 'Saved Third', { launchType: 'userInitiated' as const, arguments: {}, launchContext: { order: 3 } }],
  ] as const) {
    f.install.activateMenu(command, launch, candidate.digest)
    f.install.updateMenuButton(candidate.extensionId, command, candidate.digest, launch, { type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props: { title }, children: [] }] })
  }
  await f.restoreMenus()
  const first = f.nativeMenus.find(native => native.snapshots.at(-1)!.title === 'Saved First')!, second = f.nativeMenus.find(native => native.snapshots.at(-1)!.title === 'Saved Second')!
  assert.ok(first); assert.ok(second)
  return { ...f, first, second }
}

async function until(predicate: () => boolean): Promise<void> {
  const deadline = Date.now() + 5000
  while (!predicate()) { if (Date.now() >= deadline) throw new Error('Queued menu observation timed out'); await delay(20) }
}

async function holdFirst(f: Awaited<ReturnType<typeof menus>>) {
  const gate = Promise.withResolvers<unknown>(), started = Promise.withResolvers<void>()
  f.holdApplications(() => { started.resolve(); return gate.promise })
  f.first.tracking(true); await f.waitRuntime(message => message.type === 'ready' && JSON.stringify(message.root).includes('First'))
  const frame = f.first.snapshots.at(-1)!
  f.first.click(frame.generation, frame.rows[0]!.eventId, 'left-click'); await started.promise; f.first.tracking(false)
  return gate
}

test('opening another saved menu queues its exact launch until current action and full child cleanup finish', { timeout: 20000 }, async t => {
  const f = await menus(t), gate = Promise.withResolvers<unknown>(), started = Promise.withResolvers<void>()
  f.holdApplications(() => { started.resolve(); return gate.promise })
  try {
    f.first.tracking(true); const first = await f.waitRuntime(message => message.type === 'ready' && JSON.stringify(message.root).includes('First')), pid = f.managers[0]!.childPid!
    const frame = f.first.snapshots.at(-1)!
    f.first.click(frame.generation, frame.rows[0]!.eventId, 'left-click'); await started.promise
    f.first.tracking(false); f.second.tracking(true); f.second.tracking(true)
    await delay(180); assert.equal(f.managers.length, 1); assert.equal(f.owner.liveCommandCount, 1); assert.deepEqual(f.errors, [])
    gate.resolve([])
    const second = await f.waitRuntime(message => message.type === 'ready' && message.sessionId !== first.sessionId)
    assert.equal(f.managers.length, 2); assert.equal(f.owner.liveCommandCount, 1); assert.throws(() => process.kill(-pid, 0), /ESRCH/)
    const firstLive = f.first.snapshots.find(snapshot => snapshot.title === 'First' && snapshot.rows.some((row: { title: string }) => row.title === 'Wait'))!
    const firstPrepared = f.first.snapshots.at(-1)!
    assert.notEqual(firstPrepared.generation, firstLive.generation); assert.equal(firstPrepared.placeholder, false)
    assert.deepEqual(firstPrepared.rows.map((row: { title: string }) => row.title), firstLive.rows.map((row: { title: string }) => row.title))
    const fresh = f.second.snapshots.at(-1)!; assert.equal(fresh.title, 'Second')
    f.second.click(fresh.generation, fresh.rows[0]!.eventId, 'right-click')
    await f.waitRuntime(message => message.type === 'metadata' && message.sessionId === second.sessionId && message.subtitle === 'Second:background:right-click')
    assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  } finally { gate.resolve([]) }
})

test('closing a waiting native menu cancels its launch before the current runtime finishes', { timeout: 20000 }, async t => {
  const f = await menus(t), gate = await holdFirst(f)
  try {
    f.second.tracking(true); await delay(60); f.second.tracking(false); gate.resolve([])
    await until(() => f.owner.liveCommandCount === 0); await delay(120)
    assert.equal(f.managers.length, 1); assert.equal(f.owner.busy, false); assert.equal(f.second.closed, false)
    assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  } finally { gate.resolve([]) }
})

test('opening a saved native button during the same exact manual startup reuses that Manager and tracking owner', { timeout: 20000 }, async t => {
  const f = await menus(t), saved = f.install.menuRecords().find(saved => saved.command === 'source')!
  const started = f.owner.start({ webContentsId: 61 }, saved.launch, saved.digest)
  f.first.tracking(true); f.first.tracking(false); f.first.tracking(true)
  await started; await f.waitRuntime(message => message.type === 'ready' && JSON.stringify(message.root).includes('First'))
  await delay(180); assert.equal(f.managers.length, 1); assert.equal(f.owner.liveCommandCount, 1)
  assert.equal(f.first.snapshots.at(-1)!.title, 'First'); assert.equal(f.first.snapshots.at(-1)!.placeholder, false)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('application close cancels queued native openings without starting them or reporting normal cancellation as failure', { timeout: 20000 }, async t => {
  const f = await menus(t), gate = await holdFirst(f)
  try {
    f.second.tracking(true); await delay(60); await f.owner.close(); f.destroyMenus(); gate.resolve([]); await delay(60)
    assert.equal(f.managers.length, 1); assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.owner.busy, false)
    assert.equal(f.second.closed, true); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  } finally { gate.resolve([]) }
})

test('a queued saved launch changed before execution is refused without overwriting the new inputs', { timeout: 20000 }, async t => {
  const f = await menus(t), gate = await holdFirst(f), saved = f.install.menuRecords().find(saved => saved.command === 'second')!
  try {
    f.second.tracking(true)
    f.install.activateMenu('second', { ...saved.launch, arguments: { query: 'Changed' } }, saved.digest)
    gate.resolve([]); await until(() => f.owner.liveCommandCount === 0); await delay(60)
    assert.equal(f.managers.length, 1); assert.equal(f.errors.length, 1)
    assert.equal(f.install.menuRecords().find(saved => saved.command === 'second')!.launch.arguments.query, 'Changed')
    assert.equal(f.nativeCalls(), 0)
  } finally { gate.resolve([]) }
})

test('the Host queue admits at most 64 pending requests and close cancels every retained request', { timeout: 20000 }, async t => {
  const f = await menus(t), gate = await holdFirst(f), saved = f.install.menuRecords().find(saved => saved.command === 'second')!
  const pending = Array.from({ length: 64 }, () => f.owner.startSavedMenu({ webContentsId: -1 }, f.install, saved).then(() => 'Started', (error: unknown) => (error as { code?: string }).code))
  try {
    await assert.rejects(f.owner.startSavedMenu({ webContentsId: -1 }, f.install, saved), /busy/)
    assert.equal(f.managers.length, 1); await f.owner.close(); f.destroyMenus(); gate.resolve([])
    assert.deepEqual(await Promise.all(pending), Array(64).fill('cancelled'))
    assert.equal(f.managers.length, 1); assert.equal(f.owner.busy, false); assert.equal(f.nativeCalls(), 0)
  } finally { gate.resolve([]); await f.owner.close(); await Promise.all(pending) }
})

test('saved menu openings run in arrival order and each prior child group stops before the next starts', { timeout: 20000 }, async t => {
  const f = await menus(t), gate = await holdFirst(f), firstPid = f.managers[0]!.childPid!
  const records = f.install.menuRecords(), pending = ['second', 'third'].map(command => f.owner.startSavedMenu({ webContentsId: -1 }, f.install, records.find(saved => saved.command === command)!))
  try {
    await delay(60); assert.equal(f.managers.length, 1); gate.resolve([])
    await pending[0]; const secondPid = f.managers[1]!.childPid!
    assert.ok(secondPid); assert.throws(() => process.kill(-firstPid, 0), /ESRCH/)
    await pending[1]
    const titles = f.runtimeMessages.filter(message => message.type === 'ready').map(message => (message.root as any).children[0]?.props.title)
    assert.deepEqual(titles, ['First', 'Second', 'Third']); assert.equal(f.managers.length, 3)
    assert.throws(() => process.kill(-secondPid, 0), /ESRCH/)
    assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  } finally { gate.resolve([]); await f.owner.close(); await Promise.allSettled(pending) }
})

test('Disable cancels a different queued menu and removes its native handle after owned cleanup', { timeout: 20000 }, async t => {
  const f = await menus(t), gate = await holdFirst(f)
  try {
    f.second.tracking(true); await delay(60); await f.mutate('disable'); gate.resolve([]); await delay(60)
    assert.equal(f.install.status().enabled, false); assert.equal(f.owner.busy, false)
    assert.equal(f.managers.length, 1); assert.ok(f.nativeMenus.every(native => native.closed))
    f.second.tracking(false); f.second.tracking(true); await delay(60); assert.equal(f.managers.length, 1)
    assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  } finally { gate.resolve([]) }
})

test('failed cleanup refuses queued work and retains the prior slot until a successful teardown retry', { timeout: 20000 }, async t => {
  const f = await menus(t), gate = await holdFirst(f), pid = f.managers[0]!.childPid!, saved = f.install.menuRecords().find(saved => saved.command === 'second')!
  const pending = f.owner.startSavedMenu({ webContentsId: -1 }, f.install, saved).then(() => 'Started', (error: unknown) => (error as { code?: string }).code)
  try {
    f.failNextClose(); gate.resolve([]); assert.equal(await pending, 'busy')
    assert.equal(f.managers.length, 1); assert.equal(f.owner.liveCommandCount, 1); assert.doesNotThrow(() => process.kill(-pid, 0))
    assert.ok(f.errors.length > 0); await f.owner.close(); f.destroyMenus()
    assert.equal(f.owner.busy, false); assert.throws(() => process.kill(-pid, 0), /ESRCH/); assert.equal(f.nativeCalls(), 0)
  } finally { gate.resolve([]); await f.owner.close(); await pending }
})

test('a same-menu reopen arrives in the Host queue before a later different-menu request even during held retirement', { timeout: 20000 }, async t => {
  const f = await menus(t), cleanup = Promise.withResolvers<void>()
  let later: Promise<void> | undefined
  try {
    f.first.tracking(true); const original = await f.waitRuntime(message => message.type === 'ready')
    const beforeClose = f.first.snapshots.at(-1)!
    f.delayNextClose(() => cleanup.promise); f.first.tracking(false)
    await until(() => f.first.snapshots.at(-1)!.generation !== beforeClose.generation)
    f.first.tracking(true)
    const second = f.install.menuRecords().find(saved => saved.command === 'second')!
    later = f.owner.startSavedMenu({ webContentsId: -1 }, f.install, second)
    void later.catch(() => { /* The finally block owns settlement after any earlier assertion fails. */ })
    await delay(60); assert.equal(f.managers.length, 1); cleanup.resolve()
    const reopened = await f.waitRuntime(message => message.type === 'ready' && message.sessionId !== original.sessionId)
    assert.equal((reopened.root as any).children[0]?.props.title, 'First')
    f.first.tracking(false); await later
    const titles = f.runtimeMessages.filter(message => message.type === 'ready').map(message => (message.root as any).children[0]?.props.title)
    assert.deepEqual(titles, ['First', 'First', 'Second']); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  } finally { cleanup.resolve(); await f.owner.close(); if (later) await Promise.allSettled([later]) }
})
