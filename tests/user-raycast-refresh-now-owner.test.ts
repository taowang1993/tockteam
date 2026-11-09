import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commandOwnerFixture } from './fixtures/user-raycast-command-owner.ts'

test('Refresh Now admits a cold no-view target into the headless background owner', { timeout: 20_000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=async props=>{if(props.launchType!=='background'||api.environment.launchType!=='background')throw Error('Wrong refresh type');await api.updateCommandMetadata({subtitle:JSON.stringify({launchType:props.launchType,context:props.launchContext})})}`, 'no-view', {}, 'owner-refresh-now-fixture', { interval: '1m' })
  const target = f.install.prepareNoViewRefreshNow('source', f.selected.digest), closeGate = Promise.withResolvers<void>()
  const closing = Promise.withResolvers<void>()
  f.denyEffects()
  let starts = 0, finished = false
  const startedRecord: { value?: ReturnType<typeof f.install.beginNoViewRefreshNow> } = {}
  const pending = f.owner.refreshNoViewCommandOnce({ webContentsId: -1 }, f.install, target, undefined, () => {
    starts++
    startedRecord.value = f.install.beginNoViewRefreshNow(target, 1_792_328_400_000)
  }).then(() => { finished = true })
  void pending.catch(() => {})
  f.delayNextClose(() => { closing.resolve(); return closeGate.promise })
  try {
    const metadata = await f.waitRuntime(message => message.type === 'metadata')
    const manager = f.managers[0]!, pid = manager.childPid
    assert.ok(pid)
    assert.equal(starts, 1); assert.equal(finished, false)
    assert.deepEqual(f.messages, [], 'headless one-shot work does not open or update a command window')
    await assert.rejects(f.owner.refreshNoViewCommandOnce({ webContentsId: -1 }, f.install, target), /cancelled|busy/i)
    assert.equal(f.managers.length, 1, 'a second one-shot is refused before another import while the first child retires')
    assert.equal(metadata.subtitle, JSON.stringify({ launchType: 'background' }))
    assert.equal(startedRecord.value?.enabled, false, 'the admission record keeps recurring refresh Off')
    assert.equal(startedRecord.value?.defaultChoice, true)
    assert.equal(startedRecord.value?.lastRun, 1_792_328_400_000)
    assert.equal(f.install.noViewRefresh('source', f.selected.digest).record?.enabled, false, 'Refresh Now does not opt into recurring work')
    const outcome = await f.waitRuntime(message => message.type === 'outcome' && message.eventId === 'run')
    assert.equal(outcome.succeeded, true, JSON.stringify(f.runtimeMessages))
    await closing.promise
    assert.equal(finished, false, 'the caller waits for the complete child cleanup')
    assert.equal(manager.childPid, pid, 'the manager retains its child until close completes')
    closeGate.resolve(); await pending
    assert.equal(f.owner.liveCommandCount, 0)
    assert.equal(manager.childPid, undefined)
    assert.equal(f.nativeCalls(), 0)
  } finally { closeGate.resolve(); await f.owner.close(); await pending.catch(() => {}) }
})

test('a Refresh Now target captures saved manual inputs privately and never uses the scheduled Off API', { timeout: 20_000 }, async t => {
  const source = `exports.default=async props=>{await api.updateCommandMetadata({subtitle:JSON.stringify({arguments:props.arguments,context:props.launchContext,fallbackText:props.fallbackText,launchType:props.launchType})})}`
  const f = await commandOwnerFixture(t, source, 'no-view', {}, 'owner-refresh-now-private-fixture', { interval: '1m' })
  const privateInput = { arguments: {}, launchContext: { source: 'Private Refresh Context', nested: [true, 0] }, fallbackText: 'Private Refresh Fallback' }
  f.install.recordNoViewManualRun('source', f.selected.digest, privateInput, 1_792_328_399_000)
  f.install.setNoViewRefresh('source', f.selected.digest, false, privateInput)
  const target = f.install.prepareNoViewRefreshNow('source', f.selected.digest)
  try {
    await f.owner.refreshNoViewCommandOnce({ webContentsId: -1 }, f.install, target)
    const metadata = f.runtimeMessages.find(message => message.type === 'metadata')!
    assert.equal(metadata.subtitle, JSON.stringify({ arguments: privateInput.arguments, context: privateInput.launchContext, fallbackText: privateInput.fallbackText, launchType: 'background' }))
    assert.deepEqual(f.messages, [], 'saved launch data is not projected into renderer messages')
    await assert.rejects(f.owner.refreshNoViewCommand({ webContentsId: -1 }, f.install, f.install.noViewRefresh('source', f.selected.digest).record!), /cancelled/i)
    assert.equal(f.managers.length, 1, 'the scheduled path cannot import an explicitly Off record')
    assert.equal(f.nativeCalls(), 0)
  } finally { await f.owner.close() }
})

test('Refresh Now rejects stale targets, disabled installs, cancellation, and caller-window requests before import', { timeout: 20_000 }, async t => {
  const f = await commandOwnerFixture(t, `exports.default=async()=>{await api.updateCommandMetadata({subtitle:'Unexpected Refresh'})}`, 'no-view', {}, 'owner-refresh-now-stale-fixture', { interval: '1m' })
  const target = f.install.prepareNoViewRefreshNow('source', f.selected.digest)
  const call = (value: typeof target, owner = { webContentsId: -1 }, signal?: AbortSignal) => f.owner.refreshNoViewCommandOnce(owner, f.install, value, signal)
  try {
    await assert.rejects(call(target, { webContentsId: 61 }), /not approved|not-permitted/i)
    const aborted = new AbortController(); aborted.abort()
    await assert.rejects(call(target, { webContentsId: -1 }, aborted.signal), /cancelled/i)
    await assert.rejects(call({ ...target, digest: 'f'.repeat(64) }), /refresh|digest|installed|disabled/i)
    f.install.recordNoViewManualRun('source', f.selected.digest, { arguments: {}, fallbackText: 'Changed private inputs' }, 1_792_328_400_000)
    await assert.rejects(call(target), /cancelled|changed/i)
    const current = f.install.prepareNoViewRefreshNow('source', f.selected.digest)
    f.install.disable()
    await assert.rejects(call(current), /disabled|installed|refresh/i)
    assert.equal(f.managers.length, 0, 'rejected targets never import command code')
    assert.deepEqual(f.messages, [])
  } finally { await f.owner.close() }
})
