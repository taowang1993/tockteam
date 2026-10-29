import assert from 'node:assert/strict'
import { setTimeout as delay } from 'node:timers/promises'
import { test } from 'node:test'
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { UserRaycastInstallCatalog } from '../src/user-raycast-catalog.ts'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'

function clock() {
  let now = 100_000
  const timers = new Map<unknown, { at: number; run: () => void }>()
  return { timers, now: () => now, setTimer: (run: () => void, ms: number) => { const key = {}; timers.set(key, { at: now + ms, run }); return key }, clearTimer: (key: unknown) => { timers.delete(key) },
    advance: async (ms: number) => { now += ms; for (const [key, timer] of [...timers]) if (timer.at <= now) { timers.delete(key); timer.run() }; await new Promise<void>(resolve => setImmediate(resolve)) } }
}
async function until(predicate: () => boolean, label: string): Promise<void> {
  const deadline = Date.now() + 5000
  while (!predicate()) { if (Date.now() >= deadline) throw new Error(`Timed out: ${label}`); await delay(20) }
}

test('actual Main schedules only an activated interval menu and its native opening adopts the background child', { timeout: 20000 }, async t => {
  const time = clock(), f = await commandOwnerFixture(t, `exports.default=props=>{const[loading,setLoading]=React.useState(true);React.useEffect(()=>{void(async()=>{await api.getApplications();await api.updateCommandMetadata({subtitle:props.launchType+':'+api.environment.launchType});setLoading(false)})()},[]);return React.createElement(api.MenuBarExtra,{title:'Refresh '+props.launchType,isLoading:loading},React.createElement(api.MenuBarExtra.Item,{title:'Inspect',onAction:()=>api.updateCommandMetadata({subtitle:'Clicked '+props.launchType})}))}`, 'menu-bar', {}, 'scheduled-main', { interval: '1s', clock: time })
  assert.equal(time.timers.size, 0); await time.advance(100_000); assert.equal(f.managers.length, 0)
  await f.open(); const first = await f.ready(); await until(() => f.owner.liveCommandCount === 0 && time.timers.size === 1, 'manual idle cleanup and refresh discovery')
  assert.deepEqual(f.install.menuRecords()[0]!.refresh, { lastRun: 200_000, failures: 0 }); assert.equal(time.timers.size, 1)
  const gate = Promise.withResolvers<unknown>(); f.holdApplications(() => gate.promise)
  try {
    await time.advance(11_000)
    const next = await f.waitRuntime(message => message.type === 'ready' && message.sessionId !== first.sessionId), pid = f.managers[1]!.childPid!
    assert.equal(f.managers.length, 2); assert.equal(f.install.menuRecords()[0]!.refresh!.lastRun, 211_000)
    assert.equal(f.install.menuRecords()[0]!.launch.launchType, 'userInitiated')
    f.menuTracking(true); const frame = f.menuSnapshots.at(-1)!
    f.menuClick(frame.generation, frame.rows[0]!.eventId, 'right-click')
    gate.resolve([])
    await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Clicked background')
    assert.equal(f.managers.length, 2, 'Opening and clicking reuse the scheduled child')
    await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'background:background')
    await delay(180); assert.equal(f.owner.liveCommandCount, 1)
    f.menuTracking(false); await until(() => f.owner.liveCommandCount === 0 && time.timers.size === 1, 'scheduled cleanup and next timer')
    assert.throws(() => process.kill(-pid, 0), /ESRCH/); assert.ok(next.sessionId)
    assert.deepEqual(f.install.menuRecords()[0]!.refresh, { lastRun: 211_000, failures: 0 })
    await f.mutate('disable'); assert.equal(time.timers.size, 0); await time.advance(1_000_000); assert.equal(f.managers.length, 2)
    assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
  } finally { gate.resolve([]); await f.refreshScheduler.stop(); await f.owner.close() }
})

test('actual Main keeps a null menu scheduled and disabling cancels its next timer', { timeout: 20000 }, async t => {
  const time = clock(), f = await commandOwnerFixture(t, `exports.default=()=>null`, 'menu-bar', {}, 'null-refresh-main', { interval: '10s', clock: time })
  await f.open(); await until(() => f.owner.liveCommandCount === 0 && time.timers.size === 1, 'null manual release and refresh discovery')
  assert.equal(f.install.menuRecords().length, 1); assert.equal(f.install.menuRecords()[0]!.button, undefined)
  assert.equal(f.nativeMenus.length, 0); assert.equal(time.timers.size, 1)
  await time.advance(11_000); await until(() => f.managers.length === 2 && f.owner.liveCommandCount === 0 && time.timers.size === 1, 'null scheduled release')
  assert.equal(f.install.menuRecords()[0]!.refresh!.lastRun, 111_000); assert.equal(f.nativeMenus.length, 0)
  await f.mutate('disable'); assert.equal(time.timers.size, 0)
  await time.advance(1_000_000); assert.equal(f.managers.length, 2); assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('actual Main records a failed scheduled boot and keeps the approved activation on a longer retry timer', { timeout: 20000 }, async t => {
  const time = clock(), f = await commandOwnerFixture(t, `exports.default=props=>{if(props.launchType==='background')throw Error('Controlled Private Refresh Failure');return null}`, 'menu-bar', {}, 'failed-refresh-main', { interval: '10s', clock: time })
  await f.open(); await until(() => f.owner.liveCommandCount === 0 && time.timers.size === 1, 'manual release and discovery before failed refresh')
  await time.advance(11_000)
  await until(() => f.managers.length === 2 && f.owner.liveCommandCount === 0 && time.timers.size === 1, 'failed scheduled boot cleanup')
  assert.deepEqual(f.install.menuRecords()[0]!.refresh, { lastRun: 111_000, failures: 1, lastError: 'The menu refresh failed. Try again later.' })
  await time.advance(20_000); assert.equal(f.managers.length, 2)
  assert.equal(f.install.menuRecords()[0]!.launch.launchType, 'userInitiated'); assert.equal(f.nativeCalls(), 0)
  await f.mutate('disable'); assert.equal(time.timers.size, 0)
})

test('actual Main disabling a running scheduled refresh stops its child before changing enablement', { timeout: 20000 }, async t => {
  const time = clock(), f = await commandOwnerFixture(t, `exports.default=props=>React.createElement(api.MenuBarExtra,{title:'Held Refresh',isLoading:props.launchType==='background'})`, 'menu-bar', {}, 'disable-refresh-main', { interval: '10s', clock: time })
  await f.open(); const first = await f.ready(); await until(() => f.owner.liveCommandCount === 0 && time.timers.size === 1, 'manual release and discovery before active disable')
  await time.advance(11_000); await f.waitRuntime(message => message.type === 'ready' && message.sessionId !== first.sessionId)
  const pid = f.managers[1]!.childPid!
  await f.mutate('disable')
  assert.equal(f.install.status().enabled, false); assert.equal(f.owner.liveCommandCount, 0); assert.equal(time.timers.size, 0)
  assert.throws(() => process.kill(-pid, 0), /ESRCH/); await time.advance(1_000_000); assert.equal(f.managers.length, 2)
  assert.deepEqual(f.errors, []); assert.equal(f.nativeCalls(), 0)
})

test('actual Main preserves healthy refreshes when another installation has unreadable saved menu state', { timeout: 20000 }, async t => {
  const time = clock(), f = await commandOwnerFixture(t, `exports.default=()=>null`, 'menu-bar', {}, 'healthy-refresh-main', { interval: '10s', clock: time })
  await f.open(); await until(() => f.owner.liveCommandCount === 0, 'healthy manual cleanup')
  const catalog = new UserRaycastInstallCatalog({ root: join(f.root, 'catalog'), legacyRoot: join(f.root, 'installed') }), source = join(f.root, 'unreadable-source')
  mkdirSync(source); copyFileSync(resolve('assets/icon.png'), join(source, 'icon.png'))
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'unreadable-peer', title: 'Unreadable Peer', commands: [{ name: 'menu', mode: 'menu-bar', interval: '10s' }] }))
  writeFileSync(join(source, 'menu.js'), `throw Error('This unreadable peer must never execute')`)
  const candidate = await catalog.prepare(source, 'menu'); await catalog.approve(candidate.digest)
  const peer = catalog.selected().install; peer.enable(); peer.activateMenu('menu', {}, candidate.digest)
  const state = peer.statePath(candidate.extensionId) + '.menu-commands.v1.json'; writeFileSync(state, '{')
  await catalog.select('legacy', f.selected.digest); await f.restoreMenus()
  assert.equal(time.timers.size, 1)
  await time.advance(11_000); await until(() => f.managers.length === 2 && f.owner.liveCommandCount === 0 && time.timers.size === 1, 'healthy refresh despite unreadable peer')
  assert.equal(f.install.menuRecords()[0]!.refresh!.lastRun, 111_000); assert.ok(f.errors.length > 0)
  assert.equal(readFileSync(state, 'utf8'), '{')
  assert.equal(f.nativeCalls(), 0)
})
