import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'

test('a scheduled no-view run keeps private inputs, publishes only metadata and waits for full child retirement without a window', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=async props=>{if(props.launchType!=='background'||api.environment.launchType!=='background')throw Error('Wrong refresh type');await api.updateCommandMetadata({subtitle:JSON.stringify({context:props.launchContext,fallback:props.fallbackText})});await api.getApplications()}`, 'no-view', {}, 'owner-fixture', { interval: '1m' })
  const input = { launchContext: { source: 'Saved', nested: [false, 0, null] }, fallbackText: 'Fallback 文' }
  const saved = f.install.setNoViewRefresh('source', f.selected.digest, true, input), gate = Promise.withResolvers<unknown>(), closeGate = Promise.withResolvers<void>()
  f.holdApplications(() => gate.promise); f.loseWindow()
  let starts = 0, finished = false
  const pending = f.owner.refreshNoViewCommand({ webContentsId: -1 }, f.install, saved, undefined, () => { starts++ }).then(() => { finished = true })
  void pending.catch(() => {})
  try {
    const metadata = await f.waitRuntime(message => message.type === 'metadata')
    const pid = f.managers[0]!.childPid!
    assert.equal(starts, 1); assert.equal(finished, false)
    assert.deepEqual(f.messages, [], 'Headless work never publishes a command window frame')
    assert.equal(metadata.subtitle, JSON.stringify({ context: input.launchContext, fallback: input.fallbackText }))
    assert.equal(f.install.launchInfo()!.subtitle, metadata.subtitle)
    f.delayNextClose(() => closeGate.promise); gate.resolve([])
    const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
    assert.equal(outcome.succeeded, true, 'A quiet completion still needs a successful command outcome')
    assert.equal(finished, false, 'Public completion waits for owned cleanup')
    closeGate.resolve(); await pending
    assert.equal(f.owner.liveCommandCount, 0); assert.throws(() => process.kill(-pid, 0), /ESRCH/)
    assert.deepEqual(f.install.noViewRefresh('source', f.selected.digest).record, saved)
    assert.equal(f.nativeCalls(), 0); assert.deepEqual(f.errors, [])
  } finally { gate.resolve([]); closeGate.resolve(); await f.owner.close(); await pending.catch(() => {}) }
})

test('a rejected scheduled default reports failure only after its owned runtime is released', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=async()=>{await api.updateCommandMetadata({subtitle:'Before Rejection'});throw Error('Controlled Scheduled Run Failure')}`, 'no-view', {}, 'owner-fixture', { interval: '1m' })
  const saved = f.install.setNoViewRefresh('source', f.selected.digest, true)
  const pending = f.owner.refreshNoViewCommand({ webContentsId: -1 }, f.install, saved)
  try {
    await assert.rejects(pending, /background refresh failed/i)
    assert.equal(f.runtimeMessages.find(message => message.type === 'outcome')!.succeeded, false)
    assert.equal(f.owner.liveCommandCount, 0); assert.equal(f.managers[0]!.childPid, undefined)
    assert.deepEqual(f.messages, [])
  } finally { await f.owner.close(); await pending.catch(() => {}) }
})

test('a foreground command cancels scheduled no-view work and waits for its full cleanup before importing', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=async()=>{await api.updateCommandMetadata({subtitle:'Scheduled Running'});await api.getApplications()}`, 'no-view', {}, 'owner-fixture', { interval: '1m' })
  const saved = f.install.setNoViewRefresh('source', f.selected.digest, true), gate = Promise.withResolvers<unknown>(), closeGate = Promise.withResolvers<void>()
  f.holdApplications(() => gate.promise)
  const pending = f.owner.refreshNoViewCommand({ webContentsId: -1 }, f.install, saved)
  void pending.catch(() => {})
  let foreground: Promise<void> | undefined
  try {
    await f.waitRuntime(message => message.type === 'metadata'); const pid = f.managers[0]!.childPid!
    f.delayNextClose(() => closeGate.promise)
    foreground = f.owner.startInstalledCommand({ webContentsId: 61 }, f.install, 'view', {
      arguments: { query: '  Target 李  ' }, launchContext: { source: 'Owned', nested: [false, 0, null] }, fallbackText: 'Fallback 文',
    }, f.selected.digest)
    void foreground.catch(() => {})
    await new Promise<void>(resolve => setImmediate(resolve))
    assert.equal(f.managers.length, 1, 'No replacement import before scheduled cleanup')
    closeGate.resolve(); await foreground
    await assert.rejects(pending, error => (error as { code?: string }).code === 'cancelled')
    assert.throws(() => process.kill(-pid, 0), /ESRCH/)
    assert.equal(f.managers.length, 2); assert.equal(f.owner.liveCommandCount, 1)
    assert.equal(f.messages.some(message => message.type === 'ready' && message.launch?.command === 'source'), false)
    assert.equal(f.nativeCalls(), 0)
  } finally { gate.resolve([]); closeGate.resolve(); await f.owner.close(); await foreground?.catch(() => {}); await pending.catch(() => {}) }
})

test('foreground priority also cancels a scheduled command while its module is still importing', { timeout: 20000 }, async t => {
  const f = await commandOwnerFixture(t, { module: `await api.updateCommandMetadata({subtitle:'Scheduled Importing'});await api.getApplications();export default async function Run(){await api.updateCommandMetadata({subtitle:'Unexpected Run'})}` }, 'no-view', {}, 'owner-fixture', { interval: '1m' })
  const gate = Promise.withResolvers<unknown>(), closeGate = Promise.withResolvers<void>(), saved = f.install.setNoViewRefresh('source', f.selected.digest, true)
  f.holdApplications(() => gate.promise)
  const pending = f.owner.refreshNoViewCommand({ webContentsId: -1 }, f.install, saved)
  void pending.catch(() => {})
  let foreground: Promise<void> | undefined
  try {
    await f.waitRuntime(message => message.type === 'metadata' && message.subtitle === 'Scheduled Importing')
    assert.equal(f.runtimeMessages.some(message => message.type === 'ready'), false)
    const pid = f.managers[0]!.childPid!
    f.delayNextClose(() => closeGate.promise)
    foreground = f.owner.startInstalledCommand({ webContentsId: 61 }, f.install, 'view', {
      arguments: { query: '  Target 李  ' }, launchContext: { source: 'Owned', nested: [false, 0, null] }, fallbackText: 'Fallback 文',
    }, f.selected.digest)
    void foreground.catch(() => {})
    await new Promise<void>(resolve => setImmediate(resolve)); assert.equal(f.managers.length, 1)
    closeGate.resolve(); await foreground
    await assert.rejects(pending, error => (error as { code?: string }).code === 'cancelled')
    assert.throws(() => process.kill(-pid, 0), /ESRCH/)
    assert.equal(f.managers.length, 2); assert.equal(f.runtimeMessages.some(message => message.subtitle === 'Unexpected Run'), false)
  } finally { gate.resolve([]); closeGate.resolve(); await f.owner.close(); await foreground?.catch(() => {}); await pending.catch(() => {}) }
})
