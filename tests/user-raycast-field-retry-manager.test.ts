import assert from 'node:assert/strict'
import childProcess from 'node:child_process'
import { EventEmitter } from 'node:events'
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { PassThrough, Writable } from 'node:stream'
import { test, type TestContext } from 'node:test'
import { isUserRaycastEvent, type UserRaycastEvent } from '../src/user-raycast-contract.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager } from '../src/user-raycast-manager.ts'

const flush = async (): Promise<void> => { await new Promise<void>(resolve => setImmediate(resolve)) }
const extensionId = 'field-retry-fixture', eventId = 'field-1', requestId = 'request-1'
const dropdown = (seedSelection = true, value = 'cpu') => ({ type: 'root', props: {}, children: [{ type: 'raycast-list', props: {}, children: [{
  type: 'raycast-dropdown', props: { id: 'sort', title: 'Sort', fieldKind: 'dropdown', value, fieldEventId: eventId, focusRequest: 0,
    tooltip: 'Sort', seedSelection, filtering: true, searchable: false }, children: [{
    type: 'raycast-dropdown-item', props: { value: 'cpu', title: 'CPU' }, children: [],
  }],
}] }] })
const form = (kind: 'text' | 'checkbox' = 'text', present = true) => ({ type: 'root', props: {}, children: [{ type: 'raycast-form', props: { formId: 'fixture-form' }, children: present ? [{
  type: 'raycast-text-field', props: { id: 'query', title: 'Query', fieldKind: kind, value: kind === 'checkbox' ? false : 'initial', fieldEventId: eventId, focusRequest: 0 }, children: [],
}] : [] }] })

async function fixture(t: TestContext, initialRoot: unknown = form()) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-field-retry-manager-')), runtime = join(root, 'runtime'), source = join(root, 'source')
  const original = { spawn: childProcess.spawn, execFileSync: childProcess.execFileSync, kill: process.kill }
  const other = ['exec', 'execFile', 'execSync', 'spawnSync', 'fork'] as const
  const saved = other.map(key => [key, childProcess[key]] as const)
  const forbidden = () => { throw Error('Real subprocesses and signals are prohibited in this unit test') }
  for (const key of other) Object.assign(childProcess, { [key]: forbidden })
  process.kill = forbidden
  const outbound: Record<string, unknown>[] = [], messages: Record<string, unknown>[] = [], errors: Error[] = []
  const stdout = new PassThrough(), stderr = new PassThrough()
  const stdin = new Writable({ write(chunk, _encoding, callback) { outbound.push(JSON.parse(String(chunk))); callback() } })
  const pipe = Object.assign(new EventEmitter(), {
    stdin, stdout, stderr, pid: 424242, exitCode: null as number | null, signalCode: null as NodeJS.Signals | null,
    kill(signal: NodeJS.Signals) {
      assert.equal(signal, 'SIGTERM')
      assert.equal(pipe.signalCode, null)
      pipe.signalCode = signal
      queueMicrotask(() => { pipe.emit('exit', null, signal); pipe.emit('close', null, signal) })
      return true
    },
  })
  let sessionId = '', manager: UserRaycastManager | undefined, archiveCalls = 0, childWorkspace: string | undefined
  const owner = { webContentsId: 41 }
  t.after(async () => {
    try {
      await manager?.close()
      assert.equal(archiveCalls, 1)
      assert.equal(pipe.signalCode, 'SIGTERM')
      assert.ok(childWorkspace)
      assert.equal(existsSync(childWorkspace), false)
    }
    finally {
      Object.assign(childProcess, { spawn: original.spawn, execFileSync: original.execFileSync })
      for (const [key, value] of saved) Object.assign(childProcess, { [key]: value })
      process.kill = original.kill; syncBuiltinESMExports()
      stdin.destroy(); stdout.destroy(); stderr.destroy(); rmSync(root, { recursive: true, force: true })
    }
  })
  childProcess.execFileSync = ((executable: string, args: string[]) => {
    assert.equal(executable, '/usr/bin/tar'); assert.deepEqual(args.slice(0, 3), ['xf', '-', '-C'])
    assert.ok(args[3]?.startsWith(join(tmpdir(), 'tockteam-user-raycast-'))); archiveCalls++; return Buffer.alloc(0)
  }) as typeof childProcess.execFileSync
  childProcess.execFile = ((executable: string, args: string[], _options: unknown, done: (error: null, stdout: string, stderr: string) => void) => {
    assert.equal(executable, '/bin/ps')
    assert.deepEqual(args, ['-A', '-o', `pid=,ppid=,pgid=,uid=,lstart=,${process.platform === 'darwin' ? 'sess' : 'sid'}=`])
    const query = new EventEmitter()
    const row = `${pipe.pid} ${process.pid} ${pipe.pid} ${process.getuid?.() ?? 0} Sun Nov 8 10:00:00 2026 0000001\n`
    queueMicrotask(() => { done(null, pipe.signalCode === null ? row : '', ''); query.emit('close', 0, null) })
    return query
  }) as unknown as typeof childProcess.execFile
  childProcess.spawn = ((executable: string, args: string[], options: { detached: boolean; env: Record<string, string> }) => {
    assert.equal(executable, process.execPath); assert.equal(args[0], join(dirname(args[0]!), 'child.mjs'))
    assert.equal(options.detached, true); childWorkspace = dirname(args[0]!)
    assert.equal(options.env.TOCKTEAM_USER_RAYCAST_ID, extensionId); sessionId = options.env.TOCKTEAM_USER_RAYCAST_SESSION!
    queueMicrotask(() => stdout.write(`${JSON.stringify({ type: 'ready', extensionId, sessionId, revision: 0, root: initialRoot })}\n`))
    return pipe
  }) as unknown as typeof childProcess.spawn
  syncBuiltinESMExports(); mkdirSync(runtime); mkdirSync(source)
  for (const name of ['api.mjs', 'child.mjs']) writeFileSync(join(runtime, name), "throw Error('Must never execute')")
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: extensionId, title: 'Field Retry Fixture', commands: [{ name: 'run', mode: 'view' }] }))
  writeFileSync(join(source, 'run.js'), "throw Error('Must never execute')")
  const install = new UserRaycastInstall(join(root, 'install')), candidate = install.prepare(source, 'run')
  install.approve(candidate.digest); install.enable()
  manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
    onMessage: (_owner, message) => messages.push(message), onError: (_owner, error) => errors.push(error) })
  await manager.start(owner)
  const frame = (value: object) => stdout.write(`${JSON.stringify({ extensionId, sessionId, ...value })}\n`)
  const patch = (revision: number, node: unknown = form()) => frame({ type: 'patch', revision, root: node })
  const retry = (revision: number, extra: object = {}) => frame({ type: 'field-retry', revision, eventId, requestId, ...extra })
  const outcome = (revision: number, succeeded = true, extra: object = {}) => frame({ type: 'field-outcome', revision, eventId, requestId, succeeded, message: succeeded ? '' : 'callback failed', ...extra })
  const send = (event: UserRaycastEvent): Promise<void> => Promise.resolve(manager!.send(owner, event))
  const change = (revision = 0, value = 'edited') => send({ sessionId, revision, eventId, requestId, kind: 'fieldChanged', value })
  return { manager, owner, outbound, messages, errors, frame, patch, retry, outcome, change, send, get sessionId() { return sessionId } }
}

test('the Manager retries a pending field callback at the newer projection revision', async t => {
  const f = await fixture(t)
  const pending = f.change()
  f.patch(1); await flush()
  f.retry(1); await flush()
  const events = f.outbound.filter(value => value.type === 'event')
  assert.equal(events.length, 2)
  assert.deepEqual(events, [
    { type: 'event', sessionId: f.sessionId, revision: 0, eventId, requestId, kind: 'fieldChanged', value: 'edited' },
    { type: 'event', sessionId: f.sessionId, revision: 1, eventId, requestId, kind: 'fieldChanged', value: 'edited' },
  ])
  f.outcome(1); await flush(); await pending
  assert.deepEqual(f.errors, [])
})

test('search changes retry only while search remains enabled at the current revision', async t => {
  const root = { type: 'root', props: { searchable: true }, children: [{ type: 'raycast-list', props: {}, children: [] }] }
  const f = await fixture(t, root)
  const pending = f.send({ sessionId: f.sessionId, revision: 0, eventId: 'search', requestId, kind: 'searchChanged', value: 'query' })
  f.patch(1, root); await flush(); f.retry(1, { eventId: 'search' }); await flush()
  assert.deepEqual(f.outbound.filter(value => value.type === 'event'), [
    { type: 'event', sessionId: f.sessionId, revision: 0, eventId: 'search', requestId, kind: 'searchChanged', value: 'query' },
    { type: 'event', sessionId: f.sessionId, revision: 1, eventId: 'search', requestId, kind: 'searchChanged', value: 'query' },
  ])
  f.outcome(1, true, { eventId: 'search' }); await flush(); await pending
  assert.deepEqual(f.errors, [])
})

test('selection changes retry only while the selected item handle survives', async t => {
  const root = { type: 'root', props: { selectionEventId: 'selection-1' }, children: [{
    type: 'raycast-list', props: {}, children: [{ type: 'raycast-list-item', props: { id: 'item-1', title: 'Fixture Item' }, children: [] }],
  }] }
  const f = await fixture(t, root)
  const pending = f.send({ sessionId: f.sessionId, revision: 0, eventId: 'selection-1', requestId, kind: 'selectionChanged', value: 'item-1' })
  f.patch(1, root); await flush(); f.retry(1, { eventId: 'selection-1' }); await flush()
  assert.deepEqual(f.outbound.filter(value => value.type === 'event'), [
    { type: 'event', sessionId: f.sessionId, revision: 0, eventId: 'selection-1', requestId, kind: 'selectionChanged', value: 'item-1' },
    { type: 'event', sessionId: f.sessionId, revision: 1, eventId: 'selection-1', requestId, kind: 'selectionChanged', value: 'item-1' },
  ])
  f.outcome(1, true, { eventId: 'selection-1' }); await flush(); await pending
  assert.deepEqual(f.errors, [])
})

test('an ordinary failed field outcome does not retry its callback', async t => {
  const f = await fixture(t)
  const pending = f.change(), settled = pending.then(() => undefined, error => error as Error)
  f.outcome(0, false); await flush()
  const failure = await settled
  assert.ok(failure instanceof Error)
  assert.match(failure.message, /callback failed/)
  assert.equal(f.outbound.filter(value => value.type === 'event').length, 1)
  f.retry(0); await flush()
  assert.equal(f.outbound.filter(value => value.type === 'event').length, 1)
  assert.equal(f.errors.length, 1)
})

test('the Manager continues to reject stale user field events at admission', async t => {
  const f = await fixture(t)
  assert.throws(() => f.change(-1), /stale or busy/i)
  assert.equal(f.outbound.filter(value => value.type === 'event').length, 0)
  const pending = f.change()
  f.outcome(0); await flush(); await pending
  assert.deepEqual(f.errors, [])
})

test('the initial dropdown seed event accepts its surviving current selection marker', async t => {
  const root = dropdown(), f = await fixture(t, root)
  f.patch(1, root); await flush()
  const staleUserEvent = { sessionId: f.sessionId, revision: 0, eventId, requestId, kind: 'fieldChanged', value: 'cpu' } as UserRaycastEvent
  assert.throws(() => f.send(staleUserEvent), /stale or busy/i)
  const seedEvent = { ...staleUserEvent, initialSelection: true } as UserRaycastEvent
  const pending = f.send(seedEvent)
  assert.deepEqual(f.outbound.filter(value => value.type === 'event'), [
    { type: 'event', sessionId: f.sessionId, revision: 1, eventId, requestId, kind: 'fieldChanged', value: 'cpu', initialSelection: true },
  ])
  f.outcome(1); await flush(); await pending
  assert.deepEqual(f.errors, [])
})

test('only a true initial-selection marker on a string field change is a valid user event', () => {
  const field = { sessionId: 'session', revision: 0, eventId, requestId, kind: 'fieldChanged', value: 'cpu' }
  assert.equal(isUserRaycastEvent({ ...field, initialSelection: true }), true)
  for (const invalid of [
    { ...field, initialSelection: false }, { ...field, initialSelection: 'true' },
    { ...field, kind: 'fieldFocused', initialSelection: true },
    { ...field, value: true, initialSelection: true }, { ...field, value: ['cpu'], initialSelection: true },
    { ...field, value: null, initialSelection: true },
  ]) assert.equal(isUserRaycastEvent(invalid), false)
})

for (const [label, root, revision, value] of [
  ['different value', dropdown(), 0, 'gpu'],
  ['future revision', dropdown(), 2, 'cpu'],
  ['disabled seed flag', dropdown(false), 0, 'cpu'],
  ['different field kind', form(), 0, 'cpu'],
] as const) test(`the Manager rejects an initial dropdown seed with a ${label}`, async t => {
  const f = await fixture(t, dropdown())
  f.patch(1, root); await flush()
  const seedEvent = { sessionId: f.sessionId, revision, eventId, requestId, kind: 'fieldChanged', value, initialSelection: true } as UserRaycastEvent
  assert.throws(() => f.send(seedEvent), /stale|invalid|field/i)
  assert.equal(f.outbound.filter(item => item.type === 'event').length, 0)
  assert.deepEqual(f.errors, [])
})

for (const [label, next] of [['removed', form('text', false)], ['wrong kind', form('checkbox')]] as const) test(`the Manager refuses a retry when its field is ${label}`, async t => {
  const f = await fixture(t), pending = f.change()
  void pending.catch(() => {})
  f.patch(1, next); await flush(); f.retry(1); await flush()
  await assert.rejects(pending, /closed|invalid|field/i)
  assert.equal(f.outbound.filter(value => value.type === 'event').length, 1)
  assert.equal(f.errors.length, 1)
})

for (const [label, retryFrame] of [
  ['non-advancing revision', { revision: 0 }],
  ['wrong event ID', { eventId: 'field-other' }],
  ['wrong request ID', { requestId: 'request-other' }],
  ['wrong extension ID', { extensionId: 'other-extension' }],
  ['wrong session ID', { sessionId: 'other-session' }],
] as const) test(`the Manager refuses field retries with a ${label}`, async t => {
  const f = await fixture(t), pending = f.change()
  void pending.catch(() => {})
  f.patch(1); await flush(); f.retry(1, retryFrame); await flush()
  await assert.rejects(pending, /closed|field|retry|identity/i)
  assert.equal(f.outbound.filter(value => value.type === 'event').length, 1)
  assert.equal(f.errors.length, 1)
})

test('duplicate field retry requests are refused without replaying the callback', async t => {
  const f = await fixture(t), pending = f.change()
  void pending.catch(() => {})
  f.patch(1); await flush(); f.retry(1); await flush()
  assert.equal(f.outbound.filter(value => value.type === 'event').length, 2)
  f.retry(1); await flush()
  await assert.rejects(pending, /closed|field|retry|identity/i)
  assert.equal(f.outbound.filter(value => value.type === 'event').length, 2)
  assert.equal(f.errors.length, 1)
})

test('a retry keeps the original ten-second field callback deadline', async t => {
  const f = await fixture(t)
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const pending = f.change(), settled = pending.then(() => undefined, error => error as Error)
  f.patch(1); await flush(); f.retry(1); await flush()
  assert.equal(f.outbound.filter(value => value.type === 'event').length, 2)
  t.mock.timers.tick(9999)
  assert.equal(f.errors.length, 0)
  t.mock.timers.tick(1); await flush()
  const failure = await settled
  assert.ok(failure instanceof Error)
  assert.match(failure.message, /timed out/i)
  assert.equal(f.outbound.filter(value => value.type === 'event').length, 2)
})

test('field callback retry is bounded to four reissues', async t => {
  const f = await fixture(t), pending = f.change()
  void pending.catch(() => {})
  for (let revision = 1; revision <= 4; revision++) {
    f.patch(revision); await flush(); f.retry(revision); await flush()
    assert.equal(f.outbound.filter(value => value.type === 'event').length, revision + 1)
  }
  f.patch(5); await flush(); f.retry(5); await flush()
  await assert.rejects(pending, /closed|field|retry|limit|identity/i)
  assert.equal(f.outbound.filter(value => value.type === 'event').length, 5)
  assert.equal(f.errors.length, 1)
})
