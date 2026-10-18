import assert from 'node:assert/strict'
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { test } from 'node:test'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastCommandLaunchError } from '../src/user-raycast-launch.ts'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'

function clock() {
  let now = 100_000
  const timers = new Map<unknown, { at: number; run: () => void }>()
  return {
    timers, now: () => now,
    setTimer: (run: () => void, ms: number) => { const token = {}; timers.set(token, { at: now + ms, run }); return token },
    clearTimer: (token: unknown) => { timers.delete(token) },
    advanceToNext: async () => {
      const next = Math.min(...[...timers.values()].map(timer => timer.at))
      assert.ok(Number.isFinite(next), 'a scheduled refresh timer is armed')
      now = next
      for (const [token, timer] of [...timers]) if (timer.at <= now) { timers.delete(token); timer.run() }
      await new Promise<void>(resolve => setImmediate(resolve))
    },
  }
}

async function until(predicate: () => boolean, label: string): Promise<void> {
  const deadline = Date.now() + 5000
  while (!predicate()) { if (Date.now() >= deadline) throw new Error(`Timed out: ${label}`); await delay(20) }
}

function secondInstall(root: string) {
  const source = join(root, 'second-source')
  mkdirSync(source)
  copyFileSync(resolve('assets/icon.png'), join(source, 'icon.png'))
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: 'separate-menu-install', title: 'Separate Menu Install', author: 'Fixture', commands: [{ name: 'menu', mode: 'menu-bar' }] }))
  writeFileSync(join(source, 'menu.js'), `const React=require('react'),api=require('@raycast/api');global.fetch=()=>{throw Error('Network prohibited')};exports.default=props=>{void api.updateCommandMetadata({subtitle:JSON.stringify({launchType:props.launchType,context:props.launchContext,fallback:props.fallbackText})});return React.createElement(api.MenuBarExtra,{title:'Separate B'})}`)
  const install = new UserRaycastInstall(join(root, 'second-install'))
  const selected = install.prepare(source, 'menu'); install.approve(selected.digest); install.enable()
  const launch = { launchType: 'userInitiated' as const, arguments: {}, launchContext: { source: 'B saved', nested: ['exact', 0, false] }, fallbackText: 'B fallback' }
  install.activateMenu('menu', launch, selected.digest)
  return { install, saved: install.menuRecords()[0]!, expected: { launchType: 'userInitiated', context: launch.launchContext, fallback: launch.fallbackText } }
}

test('an explicit menu from a separate install takes priority over queued refresh and keeps its saved launch', { timeout: 20000 }, async t => {
  const time = clock()
  const f = await commandOwnerFixture(t, `exports.default=()=>{const[loading,setLoading]=React.useState(true);React.useEffect(()=>{void(async()=>{await api.getApplications();setLoading(false)})()},[]);return React.createElement(api.MenuBarExtra,{title:'A Loading',isLoading:loading})}`, 'menu-bar', {}, 'refresh-queue-a', { interval: '1s', clock: time })
  const second = secondInstall(f.root), gate = Promise.withResolvers<unknown>()
  f.install.activateMenu('source', { launchType: 'userInitiated', arguments: {}, launchContext: { source: 'A' } }, f.selected.digest)
  f.refreshScheduler.sync(); f.holdApplications(() => gate.promise)
  const savedA = f.install.menuRecords()[0]!
  const startedA = f.owner.startSavedMenu({ webContentsId: 61 }, f.install, savedA)
  void startedA.catch(() => {})
  try {
    const aReady = await f.waitRuntime(message => message.type === 'ready')
    await time.advanceToNext()
    await delay(50)
    assert.equal(f.managers.length, 1, 'scheduled refresh waits behind the live menu A child')

    const explicitB = f.owner.startSavedMenu({ webContentsId: 61 }, second.install, second.saved)
    void explicitB.catch(() => {})
    gate.resolve([])
    await f.waitRuntime(message => message.type === 'patch' && (message.root as any).children[0]?.props.isLoading === false)
    f.menuTracking(true); f.menuTracking(false)
    const bReady = await f.waitRuntime(message => message.type === 'ready' && message.sessionId !== aReady.sessionId)
    assert.equal(f.managers.length, 2, 'B runs before the queued scheduled refresh can start another child')
    assert.equal(bReady.extensionId, 'separate-menu-install')
    const metadata = await f.waitRuntime(message => message.type === 'metadata' && message.extensionId === 'separate-menu-install')
    assert.deepEqual(JSON.parse(metadata.subtitle!), second.expected)
    assert.deepEqual(second.install.menuRecords()[0]!.launch, second.saved.launch)
    assert.equal(f.nativeCalls(), 0)
    await explicitB
  } finally {
    gate.resolve([])
    await f.refreshScheduler.stop()
    await f.owner.close()
    await startedA.catch(() => {})
  }
})

test('a queued scheduled refresh is canceled on abort and owner close without starting another child', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=()=>React.createElement(api.MenuBarExtra,{title:'A Held'})`, 'menu-bar')
  f.install.activateMenu('source', {}, f.selected.digest)
  const saved = f.install.menuRecords()[0]!, running = f.owner.startSavedMenu({ webContentsId: 61 }, f.install, saved)
  void running.catch(() => {})
  try {
    await f.waitRuntime(message => message.type === 'ready')
    const controller = new AbortController()
    const queued = f.owner.refreshSavedMenu({ webContentsId: -1 }, f.install, saved, controller.signal)
    void queued.catch(() => {})
    controller.abort()
    await assert.rejects(queued, error => error instanceof UserRaycastCommandLaunchError && error.code === 'cancelled')
    assert.equal(f.managers.length, 1)

    const queuedAtClose = f.owner.refreshSavedMenu({ webContentsId: -1 }, f.install, saved)
    void queuedAtClose.catch(() => {})
    const closed = f.owner.close()
    await assert.rejects(queuedAtClose, error => error instanceof UserRaycastCommandLaunchError && error.code === 'cancelled')
    await closed
    assert.equal(f.owner.liveCommandCount, 0)
    assert.equal(f.managers.length, 1, 'canceled queued refreshes never start a child')
    assert.equal(f.nativeCalls(), 0)
  } finally { await f.owner.close(); await running.catch(() => {}) }
})

test('a saved refresh rechecks activation when it leaves the queue', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=()=>React.createElement(api.MenuBarExtra,{title:'A Held'})`, 'menu-bar')
  f.install.activateMenu('source', {}, f.selected.digest)
  const saved = f.install.menuRecords()[0]!, running = f.owner.startSavedMenu({ webContentsId: 61 }, f.install, saved)
  void running.catch(() => {})
  try {
    await f.waitRuntime(message => message.type === 'ready')
    const queued = f.owner.refreshSavedMenu({ webContentsId: -1 }, f.install, saved)
    void queued.catch(() => {})
    f.install.disable()
    f.menuTracking(true); f.menuTracking(false)
    await assert.rejects(queued, /Saved menu activation changed/)
    assert.equal(f.managers.length, 1, 'the revoked saved activation never starts a refresh child')
    assert.equal(f.nativeCalls(), 0)
  } finally { await f.owner.close(); await running.catch(() => {}) }
})

test('scheduled menu work waits for a foreground command to close before occupying its runtime lane', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=()=>React.createElement(api.List,null,React.createElement(api.List.Item,{title:'Foreground'}))`)
  const second = secondInstall(f.root)
  await f.open(); await f.ready()
  let started = false
  const pending = f.owner.refreshSavedMenu({ webContentsId: -1 }, second.install, second.saved, undefined, () => { started = true })
  void pending.catch(() => {})
  try {
    await delay(150); assert.equal(f.managers.length, 1); assert.equal(started, false)
    await f.owner.closeOwner({ webContentsId: 61 }); await pending
    assert.equal(f.managers.length, 2); assert.equal(started, true); assert.equal(f.owner.liveCommandCount, 0)
    const metadata = f.runtimeMessages.find(message => message.type === 'metadata' && message.extensionId === 'separate-menu-install')
    assert.deepEqual(JSON.parse(metadata!.subtitle!), { ...second.expected, launchType: 'background' })
    assert.deepEqual(second.install.menuRecords()[0]!.launch, second.saved.launch); assert.equal(f.nativeCalls(), 0)
  } finally { await f.owner.close(); await pending.catch(() => {}) }
})
