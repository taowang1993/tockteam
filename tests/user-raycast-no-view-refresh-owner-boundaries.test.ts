import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'

const isCancelledOrDenied = (error: unknown): boolean => ['cancelled', 'not-permitted', 'busy'].includes((error as { code?: string } | null)?.code ?? '')

test('scheduled no-view refresh refuses stale, disabled, foreign, aborted, and disabled-install requests before starting a child', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=async()=>{await api.updateCommandMetadata({subtitle:'Must Not Start'})}`, 'no-view', {}, 'owner-fixture', { interval: '1m' })
  let starts = 0
  const first = f.install.setNoViewRefresh('source', f.selected.digest, true)
  const stale = f.install.setNoViewRefresh('source', f.selected.digest, true, { fallbackText: 'Changed Saved Input' })
  assert.notEqual(first.revision, stale.revision)
  await assert.rejects(f.owner.refreshNoViewCommand({ webContentsId: -1 }, f.install, first, undefined, () => { starts++ }), isCancelledOrDenied)

  const off = f.install.setNoViewRefresh('source', f.selected.digest, false)
  await assert.rejects(f.owner.refreshNoViewCommand({ webContentsId: -1 }, f.install, off, undefined, () => { starts++ }), isCancelledOrDenied)
  await assert.rejects(f.owner.refreshNoViewCommand({ webContentsId: 61 }, f.install, stale, undefined, () => { starts++ }), isCancelledOrDenied)
  const aborted = new AbortController(); aborted.abort()
  await assert.rejects(f.owner.refreshNoViewCommand({ webContentsId: -1 }, f.install, stale, aborted.signal, () => { starts++ }), isCancelledOrDenied)

  f.install.disable()
  await assert.rejects(f.owner.refreshNoViewCommand({ webContentsId: -1 }, f.install, stale, undefined, () => { starts++ }))
  assert.equal(starts, 0)
  assert.equal(f.managers.length, 0)
  assert.equal(f.owner.liveCommandCount, 0)
})

test('a scheduled refresh cannot start beside a live foreground command', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=async()=>{await api.updateCommandMetadata({subtitle:'Scheduled Must Wait'});await api.getApplications()}`, 'no-view', {}, 'owner-fixture', { interval: '1m' })
  const saved = f.install.setNoViewRefresh('source', f.selected.digest, true), gate = Promise.withResolvers<unknown>()
  f.holdApplications(() => gate.promise)
  let starts = 0
  let foreground: Promise<void> | undefined
  try {
    foreground = f.owner.startInstalledCommand({ webContentsId: 61 }, f.install, 'view', {
      arguments: { query: '  Target 李  ' }, launchContext: { source: 'Owned', nested: [false, 0, null] }, fallbackText: 'Fallback 文',
    }, f.selected.digest)
    await f.ready()
    await assert.rejects(f.owner.refreshNoViewCommand({ webContentsId: -1 }, f.install, saved, undefined, () => { starts++ }), isCancelledOrDenied)
    assert.equal(starts, 0)
    assert.equal(f.managers.length, 1)
    assert.equal(f.owner.liveCommandCount, 1)
  } finally { gate.resolve([]); await f.owner.close(); await foreground?.catch(() => {}) }
})

test('scheduled abort does not resolve until the owned child group has stopped', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=async()=>{await api.updateCommandMetadata({subtitle:'Scheduled Started'});await api.getApplications()}`, 'no-view', {}, 'owner-fixture', { interval: '1m' })
  const saved = f.install.setNoViewRefresh('source', f.selected.digest, true), readGate = Promise.withResolvers<unknown>(), closeGate = Promise.withResolvers<void>(), controller = new AbortController()
  f.holdApplications(() => readGate.promise)
  let finished = false
  const pending = f.owner.refreshNoViewCommand({ webContentsId: -1 }, f.install, saved, controller.signal)
  void pending.catch(() => {})
  try {
    await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Scheduled Started')
    const pid = f.managers[0]!.childPid!
    f.delayNextClose(() => closeGate.promise)
    const stopped = new Promise<void>(resolve => controller.signal.addEventListener('abort', () => resolve(), { once: true }))
    controller.abort(); await stopped
    void pending.finally(() => { finished = true }).catch(() => {})
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(finished, false, 'The refresh remains pending while Manager.close is held')
    assert.doesNotThrow(() => process.kill(-pid, 0), 'The command group is still alive until the held close completes')
    closeGate.resolve()
    await assert.rejects(pending, error => (error as { code?: string }).code === 'cancelled')
    finished = true
    assert.throws(() => process.kill(-pid, 0), /ESRCH/)
    assert.equal(f.owner.liveCommandCount, 0)
  } finally { controller.abort(); readGate.resolve([]); closeGate.resolve(); await f.owner.close(); await pending.catch(() => {}) }
})

test('a scheduled command import failure rejects only after its child group is stopped', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `throw Error('Controlled Scheduled Import Failure')`, 'no-view', {}, 'owner-fixture', { interval: '1m' })
  const saved = f.install.setNoViewRefresh('source', f.selected.digest, true)
  let starts = 0
  const pending = f.owner.refreshNoViewCommand({ webContentsId: -1 }, f.install, saved, undefined, () => { starts++ })
  try {
    await assert.rejects(pending)
    assert.equal(starts, 1)
    assert.equal(f.managers.length, 1)
    assert.equal(f.owner.liveCommandCount, 0)
    assert.ok(f.errors.length > 0, 'The failed import is reported through the owned error boundary')
    assert.deepEqual(f.messages, [], 'A failed headless import never creates a command window')
  } finally { await f.owner.close(); await pending.catch(() => {}) }
})

test('scheduled no-view requests cannot reach feedback providers, the launcher window, or a new command window', { timeout: 20000 }, async t => {
  let hudCalls = 0, alertCalls = 0, effectCalls = 0
  const f = await commandOwnerFixture(t, `exports.default=async()=>{
    const attempt=async run=>{try{await run();return 'accepted'}catch{return 'refused'}};
    const results=[];
    results.push(await attempt(()=>api.showToast({title:'Scheduled Toast',style:api.Toast.Style.Success})));
    results.push(await attempt(()=>api.showHUD('Scheduled HUD')));
    results.push(await attempt(()=>api.confirmAlert({title:'Scheduled Alert'})));
    results.push(await attempt(()=>api.closeMainWindow({clearRootSearch:false,popToRootType:'immediate'})));
    results.push(await attempt(()=>api.launchCommand({name:'view',type:api.LaunchType.UserInitiated,arguments:{query:'  Target 李  '},context:{source:'Owned',nested:[false,0,null]},fallbackText:'Fallback 文'})));
    results.push(await attempt(()=>api.open('https://example.invalid/automatic-refresh')));
    await api.updateCommandMetadata({subtitle:JSON.stringify(results)});
  }`, 'no-view', {}, 'owner-fixture', {
    interval: '1m',
    hud: async () => { hudCalls++; return { closed: Promise.resolve(), close: () => {} } },
    alert: async () => { alertCalls++; return { result: Promise.resolve({ confirmed: false, remember: false }), closed: Promise.resolve(), close: () => {} } },
    native: { openWebURL: async () => { effectCalls++ } },
  })
  const saved = f.install.setNoViewRefresh('source', f.selected.digest, true)
  try {
    await f.owner.refreshNoViewCommand({ webContentsId: -1 }, f.install, saved)
    assert.equal(hudCalls, 0)
    assert.equal(alertCalls, 0)
    assert.equal(effectCalls, 0, 'Automatic work is refused before calling the configured effect provider')
    assert.equal(f.nativeCalls(), 0)
    assert.equal(f.managers.length, 1, 'The scheduled request did not start a sibling view command')
    assert.deepEqual(f.messages, [], 'The headless refresh did not publish a command window frame')
    assert.equal(f.runtimeMessages.some(message => message.type === 'toast'), false, 'A scheduled toast was not presented')
    assert.equal(f.windowVisible(), true, 'The launcher window was not closed by scheduled work')
    assert.equal(f.owner.liveCommandCount, 0)
  } finally { await f.owner.close() }
})

test('an application lookup result is not delivered after its scheduled installation is disabled', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=async props=>{await api.getApplications();require('node:fs').writeFileSync(props.launchContext.receipt,'delivered');await api.updateCommandMetadata({subtitle:'Unexpected Result'})}`, 'no-view', {}, 'owner-fixture', { interval: '1m' })
  const receipt = join(f.root, 'private-read-delivered.txt'), gate = Promise.withResolvers<unknown>(), requested = Promise.withResolvers<void>()
  f.holdApplications(() => { requested.resolve(); return gate.promise })
  const saved = f.install.setNoViewRefresh('source', f.selected.digest, true, { launchContext: { receipt } })
  const pending = f.owner.refreshNoViewCommand({ webContentsId: -1 }, f.install, saved)
  void pending.catch(() => {})
  try {
    await Promise.race([requested.promise, pending.then(() => { throw Error('Application lookup was not requested') })])
    f.install.disable(); gate.resolve([])
    await assert.rejects(pending, /background refresh failed/i)
    assert.equal(existsSync(receipt), false, 'A stale read never reaches the first-party command continuation')
    assert.equal(f.runtimeMessages.some(message => message.subtitle === 'Unexpected Result'), false)
    assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.nativeCalls(), 0)
  } finally { gate.resolve([]); await f.owner.close(); await pending.catch(() => {}) }
})
