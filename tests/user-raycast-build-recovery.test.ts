import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { UserRaycastBuildActivity } from '../src/user-raycast-build-workspaces.ts'
import { classifyUserRaycastBuildRecovery } from '../src/user-raycast-build-recovery.ts'

const activity = (state: UserRaycastBuildActivity['state'], tools: UserRaycastBuildActivity['tools'] = []): UserRaycastBuildActivity => ({ state, tools })
const running = (index: number, phase: 'running' | 'stopped' = 'running', pid = 1200 + index) => ({ id: index.toString(16).padStart(32, '0'), stage: 'build' as const, phase, pid, group: pid })
const notStarted = (index: number) => ({ id: index.toString(16).padStart(32, '0'), stage: 'install' as const, phase: 'not-started' as const })
const query = (pid: number, group: boolean) => ({ pid, group })
const options = (value: UserRaycastBuildActivity, probe: (q: Readonly<{pid:number;group:boolean}>) => 'absent'|'present'|'unknown'|Promise<'absent'|'present'|'unknown'>, extra: { ownerPid?: number; signal?: AbortSignal } = {}) => ({ ownerPid: extra.ownerPid ?? 99, activity: value, probe, ...(extra.signal ? { signal: extra.signal } : {}) })
const result = (probeValues: Array<'absent'|'present'|'unknown'>, value: UserRaycastBuildActivity, ownerPid = 99) => {
  const calls: Array<{pid:number;group:boolean}> = []
  return classifyUserRaycastBuildRecovery(options(value, q => { calls.push(q); return probeValues[calls.length - 1] ?? 'absent' }, { ownerPid })).then(state => ({ state, calls }))
}

test('active recovery checks the owner first and then every recorded actor PID and group', async () => {
  const tools = [running(1, 'stopped'), running(2, 'running', 1202)]
  assert.deepEqual(await result(['absent','absent','absent','absent','absent'], activity('active', tools)), {
    state: 'ready', calls: [query(99,false),query(1201,false),query(1201,true),query(1202,false),query(1202,true)],
  })
})

test('released recovery ignores the owner but checks stopped actors; empty activity needs no probe', async () => {
  assert.deepEqual(await result(['absent','absent'], activity('released', [running(1,'stopped')])), {
    state: 'ready', calls: [query(1201,false),query(1201,true)],
  })
  assert.deepEqual(await result([], activity('released')), { state: 'ready', calls: [] })
  assert.deepEqual(await result(['absent'], activity('active')), { state: 'ready', calls: [query(99,false)] })
})

test('pending, malformed and invalid PID data stay unknown without invoking the probe', async () => {
  const cases: unknown[] = [
    activity('unknown'), activity('active', [{ id: 'bad', stage: 'build', phase: 'running', pid: 3, group: 3 } as never]),
    activity('active', [{ ...running(1), stage: 'other' } as never]), activity('active', [{ ...running(1), phase: 'pending' } as never]),
    activity('active', [running(1,'running',0)]), activity('active', [{ ...running(1), group: 4 } as never]),
    activity('active', [running(1), running(1,'stopped',1201)]), activity('active', [notStarted(1), notStarted(2), notStarted(3)]),
  ]
  for (const value of cases) {
    let calls = 0
    const state = await classifyUserRaycastBuildRecovery(options(value as UserRaycastBuildActivity, () => { calls++; return 'absent' }))
    assert.equal(state, 'unknown'); assert.equal(calls, 0)
  }
  for (const ownerPid of [0, -1, 1.5, 2_147_483_648, Number.MAX_SAFE_INTEGER]) {
    let calls = 0
    assert.equal(await classifyUserRaycastBuildRecovery(options(activity('active'), () => { calls++; return 'absent' }, { ownerPid })), 'unknown')
    assert.equal(calls, 0)
  }
})

test('present or reused process IDs conservatively mean busy; unknown probes and throws mean unknown', async () => {
  assert.equal((await result(['present'], activity('active'))).state, 'busy')
  assert.equal((await result(['absent','present'], activity('active', [running(1)]))).state, 'busy')
  assert.equal((await result(['absent','unknown'], activity('active', [running(1)]))).state, 'unknown')
  let calls = 0
  assert.equal(await classifyUserRaycastBuildRecovery(options(activity('released', [running(1,'stopped')]), () => { calls++; throw Error('private') })), 'unknown')
  assert.equal(calls, 1)
})

test('abort before a probe or during an awaited probe returns unknown', async () => {
  const before = new AbortController(); before.abort(); let calls = 0
  assert.equal(await classifyUserRaycastBuildRecovery(options(activity('active'), () => { calls++; return 'absent' }, { signal: before.signal })), 'unknown')
  assert.equal(calls, 0)
  const during = new AbortController()
  assert.equal(await classifyUserRaycastBuildRecovery(options(activity('active'), async (): Promise<'absent'> => { during.abort(); return 'absent' }, { signal: during.signal })), 'unknown')
})

test('all-absent maximum activity makes no more than five sequential probes', async () => {
  const calls: Array<{pid:number;group:boolean}> = []
  const state = await classifyUserRaycastBuildRecovery(options(activity('active', [running(1, 'stopped'), running(2, 'running', 1202)]), async (q): Promise<'absent'> => { calls.push(q); return 'absent' }))
  assert.equal(state, 'ready'); assert.equal(calls.length, 5)
})

test('the classifier probes the same owner PID that it validated', async () => {
  let reads = 0
  const calls: Array<{ pid: number; group: boolean }> = []
  assert.equal(await classifyUserRaycastBuildRecovery({
    get ownerPid() { return ++reads === 1 ? 99 : 0 }, activity: activity('active'),
    probe: query => { calls.push(query); return 'absent' },
  }), 'ready')
  assert.deepEqual(calls, [{ pid: 99, group: false }])
  assert.equal(reads, 1)
})

test('actor PID and group checks use one captured value per field', async () => {
  for (const changing of ['pid', 'group'] as const) {
    let reads = 0
    const tool = { ...running(1, 'stopped') }
    Object.defineProperty(tool, changing, { enumerable: true, get: () => ++reads <= (changing === 'pid' ? 2 : 1) ? 1201 : 0 })
    const calls: Array<{ pid: number; group: boolean }> = []
    assert.equal(await classifyUserRaycastBuildRecovery(options(activity('released', [tool]), query => { calls.push(query); return 'absent' })), 'ready')
    assert.deepEqual(calls, [query(1201, false), query(1201, true)])
    assert.equal(reads, 1)
  }
})

test('abort settles an in-flight asynchronous probe even if that probe never resolves', { timeout: 1_000 }, async () => {
  const controller = new AbortController()
  let entered!: () => void
  const started = new Promise<void>(resolve => { entered = resolve })
  const pending = classifyUserRaycastBuildRecovery(options(activity('active'), () => { entered(); return new Promise<'absent'>(() => {}) }, { signal: controller.signal }))
  await started
  controller.abort()
  const outcome = await Promise.race([pending, new Promise<'stalled'>(resolve => setTimeout(() => resolve('stalled'), 30))])
  assert.equal(outcome, 'unknown')
})

test('metadata mutation during validation cannot expand the bounded probe set', async () => {
  const rows = [running(1, 'stopped')]
  let changed = false, calls = 0
  Object.defineProperty(rows[0], 'pid', { enumerable: true, get: () => {
    if (!changed) { changed = true; rows.push(running(2, 'stopped'), running(3, 'stopped')) }
    return 1201
  } })
  assert.equal(await classifyUserRaycastBuildRecovery(options(activity('active', rows), () => { calls++; return 'absent' })), 'unknown')
  assert.equal(calls, 0)
})

test('group presence, inconclusive groups and invalid released activity are all preserved', async () => {
  for (const presence of ['present', 'unknown', 'throw'] as const) {
    const calls: Array<{ pid: number; group: boolean }> = []
    const state = await classifyUserRaycastBuildRecovery(options(activity('released', [running(1, 'stopped')]), query => {
      calls.push(query)
      if (!query.group) return 'absent'
      if (presence === 'throw') throw Object.assign(Error('Private permission refusal'), { code: 'EPERM' })
      return presence
    }))
    assert.equal(state, presence === 'present' ? 'busy' : 'unknown')
    assert.deepEqual(calls, [query(1201, false), query(1201, true)])
  }
  let calls = 0
  assert.equal(await classifyUserRaycastBuildRecovery(options(activity('released', [running(1)]), () => { calls++; return 'absent' })), 'unknown')
  assert.equal(calls, 0)
})

test('asynchronous probes stay sequential and abort retires their listener', { timeout: 1_000 }, async () => {
  let active = 0, peak = 0, calls = 0, listeners = 0
  const controller = new AbortController(), signal = controller.signal
  const add = signal.addEventListener.bind(signal), remove = signal.removeEventListener.bind(signal)
  signal.addEventListener = (...args: Parameters<typeof signal.addEventListener>) => { listeners++; return add(...args) }
  signal.removeEventListener = (...args: Parameters<typeof signal.removeEventListener>) => { listeners--; return remove(...args) }
  const state = await classifyUserRaycastBuildRecovery(options(activity('active', [running(1, 'stopped'), running(2)]), async (): Promise<'absent'> => {
    active++; peak = Math.max(peak, active); calls++
    await new Promise<void>(resolve => setImmediate(resolve)); active--
    return 'absent'
  }, { signal }))
  assert.equal(state, 'ready'); assert.equal(calls, 5); assert.equal(peak, 1); assert.equal(listeners, 0)
  let entered!: () => void, rejectProbe!: (error: Error) => void
  const started = new Promise<void>(resolve => { entered = resolve })
  const probe = new Promise<'absent'>((_resolve, reject) => { rejectProbe = reject })
  const pending = classifyUserRaycastBuildRecovery(options(activity('active'), () => { entered(); return probe }, { signal }))
  await started; controller.abort()
  assert.equal(await pending, 'unknown')
  assert.equal(listeners, 0)
  rejectProbe(Error('Private late probe rejection'))
  await new Promise<void>(resolve => setImmediate(resolve))
})
