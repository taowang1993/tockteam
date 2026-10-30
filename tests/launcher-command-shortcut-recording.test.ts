import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createLauncherCommandShortcutRecording, type LauncherCommandShortcutRecordingOwner } from '../src/launcher-command-shortcut-recording.ts'
import type { UserRaycastCommandShortcutRecordingStart, UserRaycastCommandShortcutRecordingView } from '../src/user-raycast-command-shortcut-recording-contract.ts'

const request: UserRaycastCommandShortcutRecordingStart = { requestId: 'a'.repeat(32), id: 'legacy', digest: 'b'.repeat(64), command: 'run', previousAccelerator: 'Command+J' }
const turn = () => new Promise(resolve => setImmediate(resolve))
function setup(prepare?: (current: () => boolean, signal: AbortSignal) => Promise<() => boolean>) {
  const state = { document: true, visible: true, focused: true, target: true, available: true, failPause: false, failRestore: false, failHide: false, failVisibility: false }
  const calls: string[] = [], views: UserRaycastCommandShortcutRecordingView[] = [], errors: unknown[] = []
  let viewHandler: ((view: UserRaycastCommandShortcutRecordingView) => void) | undefined
  let pauseHandler: ((owner: 'root' | 'commands', paused: boolean) => void) | undefined
  let now = 10_000, sequence = 0
  const timers = new Map<number, { at: number; run: () => void }>()
  const owner: LauncherCommandShortcutRecordingOwner = { owner: { role: 'launcher', webContentsId: 7 },
    isCurrent: () => state.document, isVisible: () => { if (state.failVisibility) throw Error('visibility unavailable'); return state.visible }, isFocused: () => state.focused,
    hide: () => { calls.push('hide'); if (state.failHide) throw Error('hide failure'); state.visible = false }, send: view => { views.push(view); viewHandler?.(view) } }
  const recording = createLauncherCommandShortcutRecording({
    prepare: async (value, current, signal) => { assert.deepEqual({ ...value, requestId: request.requestId }, request); assert.ok(Object.isFrozen(value)); return prepare ? await prepare(current, signal) : () => state.target },
    isAvailable: () => state.available,
    pauseRoot: paused => { calls.push(`root:${paused}`); pauseHandler?.('root', paused); if (paused ? state.failPause : state.failRestore) throw Error('root failure') },
    pauseCommands: paused => { calls.push(`commands:${paused}`); pauseHandler?.('commands', paused); if (paused ? state.failPause : state.failRestore) throw Error('commands failure') },
    nonce: () => 'c'.repeat(32), now: () => now,
    schedule: (run, delay) => { const id = ++sequence; timers.set(id, { run, at: now + delay }); return () => { timers.delete(id) } },
    onError: error => errors.push(error),
  })
  const advance = (amount: number) => {
    now += amount
    for (let iteration = 0; iteration < 20; iteration++) {
      const due = [...timers].find(([, timer]) => timer.at <= now)
      if (!due) return
      timers.delete(due[0]); due[1].run()
    }
    throw Error('Unbounded timer work')
  }
  return { state, calls, views, errors, timers, owner, recording, advance,
    onView: (handler: typeof viewHandler) => { viewHandler = handler }, onPause: (handler: typeof pauseHandler) => { pauseHandler = handler } }
}

test('a confirmed lease pauses both owners and completion only restores after exact owner and nonce checks', async () => {
  const f = setup()
  const lease = await f.recording.begin(f.owner, request)
  assert.ok(Object.isFrozen(lease)); assert.equal(lease.expiresAt, 40_000)
  assert.deepEqual(f.calls, ['root:true', 'commands:true']); assert.equal(f.timers.size, 1)
  assert.throws(() => f.recording.end({ role: 'launcher', webContentsId: 8 }, { type: 'complete', requestId: request.requestId, nonce: lease.nonce, accelerator: 'Command+K' }))
  assert.throws(() => f.recording.end(f.owner.owner, { type: 'complete', requestId: request.requestId, nonce: 'd'.repeat(32), accelerator: 'Command+K' }))
  assert.deepEqual(f.calls, ['root:true', 'commands:true'])
  f.recording.end(f.owner.owner, { type: 'complete', requestId: request.requestId, nonce: lease.nonce, accelerator: 'Command+K' })
  assert.deepEqual(f.calls, ['root:true', 'commands:true', 'root:false', 'commands:false']); assert.equal(f.timers.size, 0)
  await f.recording.close()
})

test('cancelling a preparing begin leaves late validation inert and never pauses shortcuts', async () => {
  const ready = Promise.withResolvers<() => boolean>()
  let current!: () => boolean, signal!: AbortSignal
  const f = setup(async (check, abort) => { current = check; signal = abort; return ready.promise })
  const opening = f.recording.begin(f.owner, request); void opening.catch(() => {}); await turn()
  f.recording.end(f.owner.owner, { type: 'cancel', requestId: request.requestId })
  assert.equal(signal.aborted, true); assert.equal(current(), false)
  assert.equal(await Promise.race([opening.then(() => 'opened', () => 'cancelled'), turn().then(() => 'pending')]), 'cancelled')
  ready.resolve(() => true); await assert.rejects(opening)
  assert.deepEqual(f.calls, []); assert.equal(f.timers.size, 0); await f.recording.close()
})

test('a target change stops capture before restore and the same document may acknowledge after target loss', async () => {
  const f = setup(), lease = await f.recording.begin(f.owner, request)
  f.state.target = false; f.recording.revalidate()
  assert.deepEqual(f.views, [{ type: 'stop', requestId: request.requestId, nonce: lease.nonce, reason: 'changed' }])
  assert.deepEqual(f.calls, ['root:true', 'commands:true'])
  assert.throws(() => f.recording.end(f.owner.owner, { type: 'complete', requestId: request.requestId, nonce: lease.nonce, accelerator: 'Command+K' }))
  f.recording.ack(f.owner.owner, { requestId: request.requestId, nonce: lease.nonce })
  assert.deepEqual(f.calls.slice(-2), ['root:false', 'commands:false']); assert.equal(f.timers.size, 0)
  await f.recording.close()
})

test('expiry waits for stop acknowledgement then hides the exact visible owner before restoring on timeout', async () => {
  const f = setup(); await f.recording.begin(f.owner, request)
  f.advance(30_000)
  assert.equal(f.views[0]?.reason, 'expired'); assert.equal(f.calls.includes('root:false'), false)
  f.advance(1_000)
  assert.deepEqual(f.calls.slice(-3), ['hide', 'root:false', 'commands:false']); assert.equal(f.state.visible, false)
  assert.equal(f.timers.size, 0); await f.recording.close()
})

test('failed hide retains the pause and retries instead of restoring beneath a stale visible recorder', async () => {
  const f = setup(); await f.recording.begin(f.owner, request)
  f.state.failHide = true; f.recording.stopOwner(f.owner.owner, 'blurred'); f.advance(1_000)
  assert.equal(f.calls.includes('root:false'), false); assert.equal(f.state.visible, true)
  f.state.failHide = false; f.advance(250)
  assert.deepEqual(f.calls.slice(-3), ['hide', 'root:false', 'commands:false']); assert.equal(f.timers.size, 0)
  await f.recording.close()
})

test('pause failure rolls back both owners and retains every failure cause', async () => {
  const f = setup(); f.state.failPause = true; f.state.failRestore = true
  await assert.rejects(f.recording.begin(f.owner, request), error => { assert.ok(error instanceof AggregateError); return true })
  assert.deepEqual(f.calls, ['root:true', 'commands:true', 'root:false', 'commands:false'])
  f.state.failPause = f.state.failRestore = false; f.advance(250)
  assert.deepEqual(f.calls.slice(-2), ['root:false', 'commands:false']); assert.equal(f.timers.size, 0)
  const lease = await f.recording.begin(f.owner, request)
  f.recording.end(f.owner.owner, { type: 'cancel', requestId: lease.requestId, nonce: lease.nonce }); await f.recording.close()
})

test('hidden or destroyed owners restore immediately and stale completion cannot release a later lease', async () => {
  const f = setup(), old = await f.recording.begin(f.owner, request)
  f.state.visible = false; f.recording.stopOwner(f.owner.owner, 'closed')
  assert.deepEqual(f.calls.slice(-2), ['root:false', 'commands:false']); assert.equal(f.views.length, 0)
  f.state.visible = true
  const next = { ...request, requestId: 'e'.repeat(32) }
  const lease = await f.recording.begin(f.owner, next), before = [...f.calls]
  assert.throws(() => f.recording.end(f.owner.owner, { type: 'complete', requestId: old.requestId, nonce: old.nonce, accelerator: 'Command+K' }))
  assert.deepEqual(f.calls, before)
  f.recording.end(f.owner.owner, { type: 'complete', requestId: lease.requestId, nonce: lease.nonce, accelerator: 'Command+K' })
  await f.recording.close()
})

test('an unreadable visibility state does not authorize restore under a possibly visible recorder', async () => {
  const f = setup(); await f.recording.begin(f.owner, request)
  f.state.failVisibility = f.state.failHide = true
  f.recording.revalidate(); f.advance(1_000)
  assert.equal(f.calls.includes('root:false'), false)
  assert.equal(f.calls.includes('commands:false'), false)
  f.state.failVisibility = f.state.failHide = false; f.advance(250)
  assert.deepEqual(f.calls.slice(-3), ['hide', 'root:false', 'commands:false'])
  await f.recording.close()
})

test('invalid document identity still hides its physically visible window before restoring keys', async () => {
  const f = setup(); await f.recording.begin(f.owner, request)
  f.state.document = false; f.recording.revalidate()
  assert.deepEqual(f.calls.slice(-3), ['hide', 'root:false', 'commands:false'])
  assert.equal(f.state.visible, false); assert.equal(f.views.length, 0)
  await f.recording.close()
})

test('a never-settling preparation expires without blocking a later recording or shutdown', async () => {
  let preparations = 0
  const f = setup(async () => { if (++preparations === 1) return await new Promise<() => boolean>(() => {}); return () => true })
  const opening = f.recording.begin(f.owner, request); void opening.catch(() => {}); await turn()
  f.advance(30_000)
  assert.equal(await Promise.race([opening.then(() => 'opened', () => 'expired'), turn().then(() => 'pending')]), 'expired')
  assert.deepEqual(f.calls, []); assert.equal(f.timers.size, 0)
  const lease = await f.recording.begin(f.owner, request)
  f.recording.end(f.owner.owner, { type: 'cancel', requestId: lease.requestId, nonce: lease.nonce }); await f.recording.close()
})

test('preparation time consumes the fixed lease deadline instead of extending it', async () => {
  const ready = Promise.withResolvers<() => boolean>(), f = setup(async () => ready.promise)
  const opening = f.recording.begin(f.owner, request); void opening.catch(() => {}); await turn()
  f.advance(5_000); ready.resolve(() => true)
  const lease = await opening
  assert.equal(lease.expiresAt, 40_000)
  f.advance(25_000); assert.equal(f.views[0]?.reason, 'expired')
  f.recording.ack(f.owner.owner, { requestId: lease.requestId, nonce: lease.nonce }); await f.recording.close()
})

test('a competing begin and premature stop ACK cannot release the active lease', async () => {
  const f = setup(), lease = await f.recording.begin(f.owner, request)
  await assert.rejects(f.recording.begin(f.owner, { ...request, requestId: 'd'.repeat(32) }))
  assert.throws(() => f.recording.ack(f.owner.owner, { requestId: lease.requestId, nonce: lease.nonce }))
  assert.deepEqual(f.calls, ['root:true', 'commands:true']); assert.equal(f.timers.size, 1)
  f.recording.end(f.owner.owner, { type: 'cancel', requestId: lease.requestId, nonce: lease.nonce }); await f.recording.close()
})

test('hide retries are bounded and a later hidden lifecycle event can still restore the pause', async () => {
  const f = setup(); await f.recording.begin(f.owner, request)
  f.state.failHide = true; f.recording.stopOwner(f.owner.owner, 'blurred')
  for (const delay of [1_000, 250, 500, 1_000]) f.advance(delay)
  assert.equal(f.calls.filter(call => call === 'hide').length, 4)
  assert.equal(f.timers.size, 0); assert.equal(f.calls.includes('root:false'), false)
  f.advance(60_000); assert.equal(f.calls.filter(call => call === 'hide').length, 4)
  f.state.visible = false; f.recording.stopOwner(f.owner.owner, 'closed')
  assert.deepEqual(f.calls.slice(-2), ['root:false', 'commands:false']); await f.recording.close()
})

test('a synchronous stop ACK does not leave a stale grace timer', async () => {
  const f = setup(); await f.recording.begin(f.owner, request)
  f.onView(view => f.recording.ack(f.owner.owner, { requestId: view.requestId, nonce: view.nonce }))
  f.state.target = false; f.recording.revalidate()
  assert.equal(f.views.length, 1); assert.equal(f.timers.size, 0)
  assert.deepEqual(f.calls, ['root:true', 'commands:true', 'root:false', 'commands:false'])
  await f.recording.close()
})

test('cancellation inside pause acquisition waits until both managers were attempted before rollback', async () => {
  const f = setup()
  f.onPause((owner, paused) => { if (owner === 'root' && paused) f.recording.end(f.owner.owner, { type: 'cancel', requestId: request.requestId }) })
  await assert.rejects(f.recording.begin(f.owner, request))
  assert.deepEqual(f.calls, ['root:true', 'commands:true', 'root:false', 'commands:false'])
  assert.equal(f.timers.size, 0); await f.recording.close()
})

test('shutdown promptly settles an abandoned preparation without waiting for its result', async () => {
  const ready = Promise.withResolvers<() => boolean>(), f = setup(async () => ready.promise)
  const opening = f.recording.begin(f.owner, request); void opening.catch(() => {}); await turn()
  await f.recording.close()
  assert.equal(await Promise.race([opening.then(() => 'opened', () => 'closed'), turn().then(() => 'pending')]), 'closed')
  assert.equal(f.timers.size, 0); assert.deepEqual(f.calls, [])
  ready.resolve(() => true); await assert.rejects(opening)
  await assert.rejects(f.recording.begin(f.owner, request))
})

for (const stopping of [false, true]) test(`a request ID alone cannot release a ${stopping ? 'stopping' : 'recording'} lease`, async () => {
  const f = setup(), lease = await f.recording.begin(f.owner, request)
  if (stopping) f.recording.stopOwner(f.owner.owner, 'changed')
  assert.throws(() => f.recording.end(f.owner.owner, { type: 'cancel', requestId: lease.requestId }))
  assert.deepEqual(f.calls, ['root:true', 'commands:true'])
  f.recording.end(f.owner.owner, { type: 'cancel', requestId: lease.requestId, nonce: lease.nonce })
  assert.deepEqual(f.calls.slice(-2), ['root:false', 'commands:false']); await f.recording.close()
})
