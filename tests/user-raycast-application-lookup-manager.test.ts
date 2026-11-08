import assert from 'node:assert/strict'
import childProcess from 'node:child_process'
import { EventEmitter } from 'node:events'
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { PassThrough, Writable } from 'node:stream'
import { test, type TestContext } from 'node:test'
import type { UserRaycastApplicationLookup } from '../src/user-raycast-contract.ts'
import type { UserRaycastClipboardRequest } from '../src/user-raycast-clipboard.ts'
import type { UserRaycastClipboardWrite } from '../src/user-raycast-clipboard-write.ts'
import type { UserRaycastSelectionRequest } from '../src/user-raycast-selection.ts'
import type { UserRaycastLaunchType } from '../src/user-raycast-launch.ts'
import { UserRaycastInstall } from '../src/user-raycast-install.ts'
import { UserRaycastManager, type UserRaycastMessage, type UserRaycastOwner } from '../src/user-raycast-manager.ts'

const app = { name: 'Fixture Editor', path: '/fixture/Editor.app', bundleId: 'com.example.editor' }
type Lookup = (owner: UserRaycastOwner, request: UserRaycastApplicationLookup, isCurrent: () => boolean, signal: AbortSignal) => unknown
type ClipboardLookup = (owner: UserRaycastOwner, request: UserRaycastClipboardRequest, isCurrent: () => boolean, signal: AbortSignal) => unknown
type PasteLookup = (owner: UserRaycastOwner, request: UserRaycastClipboardWrite, isCurrent: () => boolean) => void | Promise<void>
type SelectionLookup = (owner: UserRaycastOwner, request: UserRaycastSelectionRequest, isCurrent: () => boolean, signal: AbortSignal) => unknown
const flush = async (): Promise<void> => { await new Promise<void>(resolve => setImmediate(resolve)) }

// Only OS process boundaries are replaced. The real Manager and install admission run;
// the census and signals are in-memory, and neither these bytes nor an extension module are executed.
async function fixture(t: TestContext, lookup?: Lookup, options: { clipboardRead?: ClipboardLookup; clipboardStartup?: boolean; pasteClipboardForSession?: (owner: UserRaycastOwner, mode: 'view' | 'no-view' | 'menu-bar', launchType: UserRaycastLaunchType) => PasteLookup | undefined; launchInput?: { launchType?: UserRaycastLaunchType }; selectionReadForSession?: (owner: UserRaycastOwner, mode: 'view' | 'no-view' | 'menu-bar', launchType: UserRaycastLaunchType) => SelectionLookup | undefined; selectionStartup?: boolean; startup?: boolean; mode?: 'view' | 'no-view'; starts?: 0 | 1 | 2; factory?: (owner: UserRaycastOwner, mode: 'view' | 'no-view' | 'menu-bar') => Lookup | undefined } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'tockteam-lookup-manager-unit-')), runtime = join(root, 'runtime'), source = join(root, 'source')
  const original = { spawn: childProcess.spawn, execFileSync: childProcess.execFileSync, kill: process.kill }
  const forbidden = () => { throw Error('Real subprocesses and signals are prohibited in this unit test') }
  const otherProcesses = ['exec', 'execFile', 'execSync', 'spawnSync', 'fork'] as const
  const saved = otherProcesses.map(key => [key, childProcess[key]] as const)
  for (const key of otherProcesses) Object.assign(childProcess, { [key]: forbidden })
  process.kill = forbidden
  const replies: Array<Record<string, unknown>> = [], messages: UserRaycastMessage[] = [], errors: Error[] = [], copies: string[] = []
  let sessionId = '', spawnCalls = 0, archiveCalls = 0
  function fakeChild(pid: number) {
    const stdout = new PassThrough(), stderr = new PassThrough()
    const stdin = new Writable({ write(chunk, _encoding, callback) { replies.push(JSON.parse(String(chunk))); callback() } })
    const child = Object.assign(new EventEmitter(), {
      stdin, stdout, stderr, pid, exitCode: null, signalCode: null as NodeJS.Signals | null,
      kill(signal: NodeJS.Signals) {
        assert.equal(child.signalCode, null)
        assert.equal(signal, 'SIGTERM')
        child.signalCode = signal
        queueMicrotask(() => child.emit('close', null, signal))
        return true
      },
    })
    return child
  }
  const children: ReturnType<typeof fakeChild>[] = []
  const extensionId = 'application-manager-fixture', owner = { webContentsId: 31 }
  let manager: UserRaycastManager | undefined
  const pasteProviders: Array<{ owner: UserRaycastOwner; mode: string; launchType: UserRaycastLaunchType }> = []
  t.after(async () => {
    try {
      await manager?.close()
      assert.equal(spawnCalls, options.starts ?? 1)
      assert.equal(archiveCalls, spawnCalls)
      assert.ok(children.every(child => child.signalCode === 'SIGTERM'))
    }
    finally {
      Object.assign(childProcess, { spawn: original.spawn, execFileSync: original.execFileSync })
      for (const [key, value] of saved) Object.assign(childProcess, { [key]: value })
      process.kill = original.kill; syncBuiltinESMExports()
      for (const { stdin, stdout, stderr } of children) { stdin.destroy(); stdout.destroy(); stderr.destroy() }
      rmSync(root, { recursive: true, force: true })
    }
  })
  childProcess.execFileSync = ((executable: string, args: string[]) => {
    assert.equal(executable, '/usr/bin/tar'); assert.deepEqual(args.slice(0, 3), ['xf', '-', '-C'])
    assert.ok(args[3]?.startsWith(join(tmpdir(), 'tockteam-user-raycast-'))); archiveCalls++
    return Buffer.alloc(0)
  }) as typeof childProcess.execFileSync
  childProcess.execFile = ((executable: string, args: string[], _options: unknown, callback: (error: null, stdout: string) => void) => {
    assert.equal(executable, '/bin/ps')
    assert.deepEqual(args, ['-A', '-o', `pid=,ppid=,pgid=,uid=,lstart=,${process.platform === 'darwin' ? 'sess' : 'sid'}=`])
    const census = new EventEmitter()
    const rows = children.filter(child => child.signalCode === null).map(({ pid }) =>
      `${pid} ${process.pid} ${pid} ${process.getuid!()} Sun Nov 8 00:00:00 2026 0`)
    queueMicrotask(() => {
      callback(null, rows.join('\n'))
      census.emit('close', 0, null)
    })
    return census
  }) as unknown as typeof childProcess.execFile
  childProcess.spawn = ((executable: string, args: string[], spawnOptions: { env: Record<string, string> }) => {
    assert.equal(executable, process.execPath); assert.equal(args.length, 1); assert.equal(args[0], join(dirname(args[0]!), 'child.mjs'))
    assert.equal(spawnOptions.env.TOCKTEAM_USER_RAYCAST_ID, extensionId); spawnCalls++
    sessionId = spawnOptions.env.TOCKTEAM_USER_RAYCAST_SESSION!
    const pipe = fakeChild(1_000_000 + spawnCalls), { stdout } = pipe
    children.push(pipe)
    queueMicrotask(() => {
      if (options.startup) stdout.write(`${JSON.stringify({ type: 'application-lookup', extensionId, sessionId, revision: 0, requestId: 'application-1', request: { kind: 'all' } })}\n`)
      if (options.clipboardStartup) stdout.write(`${JSON.stringify({ type: 'clipboard-read', extensionId, sessionId, revision: 0, requestId: 'clipboard-1', request: { kind: 'content' } })}\n`)
      if (options.selectionStartup) stdout.write(`${JSON.stringify({ type: 'selection-read', extensionId, sessionId, revision: 0, requestId: 'selection-1', request: { kind: 'text' } })}\n`)
      stdout.write(`${JSON.stringify({ type: 'ready', extensionId, sessionId, revision: 0, root: { type: 'root', props: {}, children: [{ type: 'raycast-action', props: { title: 'Copy Fixture', actionEventId: 'action-0' }, children: [] }] } })}\n`)
    })
    return pipe
  }) as unknown as typeof childProcess.spawn
  syncBuiltinESMExports()
  mkdirSync(runtime); mkdirSync(source)
  for (const name of ['api.mjs', 'child.mjs']) writeFileSync(join(runtime, name), "throw Error('Must never execute')")
  writeFileSync(join(source, 'package.json'), JSON.stringify({ name: extensionId, title: 'Read Fixture', commands: [{ name: 'run', mode: options.mode ?? 'view' }] }))
  writeFileSync(join(source, 'run.js'), "throw Error('Must never execute')")
  const install = new UserRaycastInstall(join(root, 'install')), candidate = install.prepare(source, 'run')
  install.approve(candidate.digest); install.enable()
  manager = new UserRaycastManager({ install, runtime, nodePath: process.execPath, artifact: resolve('plugins/trusted-raycast/vendor/google-translate.tar'),
    onMessage: (_owner, message) => messages.push(message), onError: (_owner, error) => errors.push(error), copyText: (_owner, text) => { copies.push(text) },
    ...(lookup ? { applicationLookup: lookup } : {}),
    ...(options.factory ? { applicationLookupForSession: options.factory } : {}),
    ...(options.clipboardRead ? { clipboardRead: options.clipboardRead } : {}),
    ...(options.pasteClipboardForSession ? { pasteClipboardForSession: (pasteOwner, mode, launchType) => {
      pasteProviders.push({ owner: pasteOwner, mode, launchType })
      return options.pasteClipboardForSession!(pasteOwner, mode, launchType)
    } } : {}),
    ...(options.selectionReadForSession ? { selectionReadForSession: options.selectionReadForSession } : {}),
  })
  await manager.start(owner, options.launchInput)
  const send = (frame: object): void => { children.at(-1)!.stdout.write(`${JSON.stringify({ extensionId, sessionId, revision: 0, ...frame })}\n`) }
  const read = (sequence: number, request: UserRaycastApplicationLookup = { kind: 'all' }): void => send({ type: 'application-lookup', requestId: `application-${sequence}`, request })
  const readClipboard = (sequence: number, kind: 'content' | 'text' = 'content'): void => send({ type: 'clipboard-read', requestId: `clipboard-${sequence}`, request: { kind } })
  const readSelection = (sequence: number, request: UserRaycastSelectionRequest = { kind: 'text' }): void => send({ type: 'selection-read', requestId: `selection-${sequence}`, request })
  const acceptAction = (eventId = 'action-0'): void => { manager!.send(owner, { sessionId, revision: 0, eventId, kind: 'action' }) }
  return { manager, install, source, owner, replies, messages, errors, copies, pasteProviders, acceptAction, read, readClipboard, readSelection, send, get stdin() { return children.at(-1)!.stdin }, get identity() { return { extensionId, sessionId } } }
}

test('the Manager returns clipboard data privately without borrowing native-action authority', async t => {
  const content = { text: 'Private Fixture', html: '<p>Inert</p>', file: '/fixture/Document.md' }
  const f = await fixture(t, undefined, { clipboardRead: (owner, request, current, signal) => {
    assert.deepEqual(owner, { webContentsId: 31 }); assert.equal(current(), true); assert.equal(signal.aborted, false)
    assert.equal(Object.isFrozen(request), true)
    return request.kind === 'content' ? content : content.text
  } })
  f.readClipboard(1); f.readClipboard(2, 'text'); await flush()
  assert.deepEqual(f.errors, [])
  assert.deepEqual(f.replies, [
    { type: 'clipboard-result', ...f.identity, revision: 0, requestId: 'clipboard-1', succeeded: true, result: content },
    { type: 'clipboard-result', ...f.identity, revision: 0, requestId: 'clipboard-2', succeeded: true, result: content.text },
  ])
  assert.equal(JSON.stringify(f.messages).includes(content.text), false); assert.equal(JSON.stringify(f.messages).includes(content.file), false)
  assert.deepEqual(f.copies, [])
})

for (const mode of ['view', 'no-view'] as const) test(`the Manager accepts private ${mode} clipboard reads during module startup`, async t => {
  const f = await fixture(t, undefined, { mode, clipboardStartup: true, clipboardRead: () => ({ text: 'Startup Only' }) })
  await flush(); assert.deepEqual(f.errors, []); assert.equal(f.replies[0]!.succeeded, true)
  assert.deepEqual(f.replies[0]!.result, { text: 'Startup Only' }); assert.deepEqual(f.copies, [])
})

test('clipboard provider absence, malformed data and refusal do not fabricate empty data or poison a later read', async t => {
  await t.test('unavailable', async t => {
    const f = await fixture(t); f.readClipboard(1); await flush()
    assert.deepEqual(f.errors, []); assert.equal(f.replies[0]!.succeeded, false); assert.match(String(f.replies[0]!.message), /unavailable/)
  })
  let getters = 0
  const getter = Object.defineProperty({}, 'text', { enumerable: true, get() { getters++; return 'Private' } })
  for (const [label, value] of [['missing', undefined], ['getter', getter], ['oversized', { text: 'x'.repeat(65536) }], ['malformed', { text: 'Safe', html: 1 }]] as const) {
    await t.test(label, async t => {
      let result: unknown = value
      const f = await fixture(t, undefined, { clipboardRead: () => result })
      f.readClipboard(1); await flush(); assert.equal(f.replies[0]!.succeeded, false); assert.match(String(f.replies[0]!.message), /invalid or oversized/)
      result = { text: '' }; f.readClipboard(2); await flush(); assert.deepEqual(f.replies[1]!.result, { text: '' })
      assert.deepEqual(f.errors, [])
    })
  }
  await t.test('refusal and absent text', async t => {
    let refused = true
    const f = await fixture(t, undefined, { clipboardRead: () => { if (refused) throw Error('Fixture read denied'); return null } })
    f.readClipboard(1, 'text'); await flush(); assert.equal(f.replies[0]!.succeeded, false); assert.equal(f.replies[0]!.message, 'Fixture read denied')
    refused = false; f.readClipboard(2, 'text'); await flush(); assert.equal(f.replies[1]!.succeeded, true); assert.equal(f.replies[1]!.result, null)
    assert.deepEqual(f.errors, [])
  })
  assert.equal(getters, 0)
})

test('application and clipboard reads share one eight-slot bound while keeping identities and cancellation separate', async t => {
  const pending: Array<{ channel: string; current: () => boolean; signal: AbortSignal; release: (value: unknown) => void }> = []
  const provider = (channel: string) => (_owner: UserRaycastOwner, _request: unknown, current: () => boolean, signal: AbortSignal) => new Promise(resolve => { pending.push({ channel, current, signal, release: resolve }) })
  const f = await fixture(t, provider('application'), { clipboardRead: provider('clipboard') })
  for (let sequence = 1; sequence <= 4; sequence++) { f.read(sequence); f.readClipboard(sequence) }
  f.readClipboard(5); await flush()
  assert.equal(pending.length, 8); assert.equal(f.replies[0]!.requestId, 'clipboard-5'); assert.match(String(f.replies[0]!.message), /busy/)
  f.send({ type: 'clipboard-cancel', requestId: 'clipboard-1' }); await flush()
  assert.equal(pending[1]!.signal.aborted, true); assert.equal(pending[0]!.current(), true)
  pending[1]!.release({ text: 'Must Not Reply' }); pending[0]!.release([app]); await flush()
  assert.equal(f.replies.length, 2); assert.equal(f.replies[1]!.type, 'application-result')
  f.readClipboard(6, 'text'); await flush(); assert.equal(pending.length, 9)
  pending[8]!.release('Recovered'); await flush(); assert.equal(f.replies[2]!.result, 'Recovered')
  await f.manager.close(); assert.ok(pending.every(item => !item.current())); assert.deepEqual(f.errors, []); assert.deepEqual(f.copies, [])
})

for (const [label, change] of [
  ['application ID', { requestId: 'application-1' }], ['padded ID', { requestId: 'clipboard-01' }], ['future ID', { requestId: 'clipboard-2' }],
  ['wrong revision', { revision: 1 }], ['wrong owner', { sessionId: 'other' }], ['unknown request', { request: { kind: 'copy' } }],
  ['extra options', { request: { kind: 'text', offset: 0 } }], ['extra frame authority', { text: 'Must Not Copy' }],
] as const) test(`invalid clipboard request with ${label} cannot reach a provider`, async t => {
  let calls = 0
  const f = await fixture(t, undefined, { clipboardRead: () => { calls++; return { text: 'Private' } } })
  f.send({ type: 'clipboard-read', requestId: 'clipboard-1', request: { kind: 'content' }, ...change }); await flush()
  assert.equal(calls, 0); assert.equal(f.errors.length, 1); assert.match(f.errors[0]!.message, /identity|Unowned clipboard read/)
  assert.deepEqual(f.replies, []); assert.deepEqual(f.copies, [])
})

test('clipboard request replay cannot re-read live data and a crossed application cancellation grants no authority', async t => {
  let calls = 0
  const f = await fixture(t, undefined, { clipboardRead: () => { calls++; return { text: 'Once' } } })
  f.readClipboard(1); await flush(); f.readClipboard(1); await flush()
  assert.equal(calls, 1); assert.equal(f.replies.length, 1); assert.equal(f.errors.length, 1)
  await t.test('crossed cancellation', async t => {
    let signal!: AbortSignal
    const f = await fixture(t, () => new Promise(() => {}), { clipboardRead: (_owner, _request, _current, abort) => { signal = abort; return new Promise(() => {}) } })
    f.read(1); f.readClipboard(1); await flush()
    f.send({ type: 'clipboard-cancel', requestId: 'application-1' }); await flush()
    assert.equal(f.errors.length, 1); assert.equal(signal.aborted, true); assert.deepEqual(f.replies, [])
  })
})

test('closing a clipboard owner suppresses old data even after a replacement session reuses its request number', async t => {
  const pending: Array<{ release: (value: unknown) => void; current: () => boolean; signal: AbortSignal }> = []
  const f = await fixture(t, undefined, { starts: 2, clipboardRead: (_owner, _request, current, signal) => new Promise(resolve => { pending.push({ release: resolve, current, signal }) }) })
  f.readClipboard(1); await flush(); const original = f.identity.sessionId
  await f.manager.closeOwner({ webContentsId: 99 }); assert.equal(pending[0]!.current(), true)
  await f.manager.closeOwner(f.owner); assert.equal(pending[0]!.signal.aborted, true)
  await f.manager.start(f.owner); assert.notEqual(original, f.identity.sessionId)
  f.readClipboard(1); await flush(); pending[0]!.release({ text: 'Old Private Data' }); await flush(); assert.equal(f.replies.length, 0)
  pending[1]!.release({ text: 'New Private Data' }); await flush()
  assert.equal(f.replies.length, 1); assert.equal(f.replies[0]!.sessionId, f.identity.sessionId); assert.deepEqual(f.replies[0]!.result, { text: 'New Private Data' })
  assert.deepEqual(f.errors, [])
})

test('clipboard timeout aborts, frees its slot and ignores a late provider reply', async t => {
  const pending: Array<{ release: (value: unknown) => void; current: () => boolean; signal: AbortSignal }> = []
  const f = await fixture(t, undefined, { clipboardRead: (_owner, _request, current, signal) => new Promise(resolve => { pending.push({ release: resolve, current, signal }) }) })
  t.mock.timers.enable({ apis: ['setTimeout'] }); f.readClipboard(1); await flush(); t.mock.timers.tick(10000)
  assert.equal(pending[0]!.current(), false); assert.equal(pending[0]!.signal.aborted, true); assert.match(String(f.replies[0]!.message), /timed out/)
  pending[0]!.release({ text: 'Late' }); await flush(); assert.equal(f.replies.length, 1)
  f.readClipboard(2); await flush(); pending[1]!.release({ text: 'Fresh' }); await flush(); assert.deepEqual(f.replies[1]!.result, { text: 'Fresh' })
  assert.deepEqual(f.errors, [])
})

test('the Manager privately returns an application read without native-action authority', async t => {
  const requests: UserRaycastApplicationLookup[] = []
  const f = await fixture(t, (owner, request, isCurrent, signal) => {
    assert.deepEqual(owner, { webContentsId: 31 }); assert.equal(isCurrent(), true); assert.equal(signal.aborted, false)
    requests.push({ ...request }); return [app]
  })
  f.read(1); await flush()
  assert.deepEqual(f.errors, [])
  assert.deepEqual(requests, [{ kind: 'all' }])
  assert.equal(f.replies.length, 1)
  assert.equal(f.replies[0]!.type, 'application-result'); assert.equal(f.replies[0]!.requestId, 'application-1')
  assert.equal(f.replies[0]!.succeeded, true); assert.deepEqual(f.replies[0]!.result, [app])
  assert.equal(JSON.stringify(f.messages).includes(app.path), false)
  assert.equal(JSON.stringify(f.messages).includes(app.bundleId), false)
})

for (const mode of ['view', 'no-view'] as const) test(`the ${mode} session captures its read provider before startup replies`, async t => {
  const calls: Array<{ owner: UserRaycastOwner; mode: string }> = []
  let captured = { ...app }
  const f = await fixture(t, undefined, { mode, startup: true, factory: (owner, actualMode) => {
    calls.push({ owner, mode: actualMode }); const target = { ...captured }
    return (_owner, request) => request.kind === 'all' || request.kind === 'suitable' ? [target] : target
  } })
  captured = { ...app, name: 'Another Opening' }
  assert.deepEqual(calls, [{ owner: f.owner, mode }])
  await flush(); assert.deepEqual(f.replies[0]!.result, [app])
  f.read(2, { kind: 'frontmost' }); await flush()
  assert.equal(f.replies[1]!.succeeded, true); assert.deepEqual(f.replies[1]!.result, app)
})

test('replacement sessions receive a fresh provider without reusing the old captured app', async t => {
  let name = 'First', factories = 0
  const f = await fixture(t, undefined, { starts: 2, factory: () => { factories++; const snapshot = { ...app, name }; return () => snapshot } })
  f.read(1, { kind: 'frontmost' }); await flush()
  await f.manager.close(); name = 'Second'; await f.manager.start(f.owner)
  f.read(1, { kind: 'frontmost' }); await flush()
  assert.equal(factories, 2)
  assert.deepEqual(f.replies.map(reply => (reply.result as typeof app).name), ['First', 'Second'])
})

test('a deliberately unavailable session provider never falls back to an older delegate', async t => {
  let oldCalls = 0
  const f = await fixture(t, () => { oldCalls++; return [app] }, { factory: () => undefined })
  f.read(1); await flush()
  assert.equal(oldCalls, 0); assert.equal(f.replies[0]!.succeeded, false)
  assert.match(String(f.replies[0]!.message), /unavailable/)
})

test('cancelling a current read aborts its provider and suppresses late results', async t => {
  let release!: (value: unknown) => void, current!: () => boolean, signal!: AbortSignal
  const f = await fixture(t, (_owner, _request, isCurrent, abort) => {
    current = isCurrent; signal = abort; return new Promise(resolve => { release = resolve })
  })
  f.read(1); await flush()
  f.send({ type: 'application-cancel', requestId: 'application-1' }); await flush()
  assert.deepEqual(f.errors, []); assert.equal(signal.aborted, true); assert.equal(current(), false)
  release([app]); await flush()
  assert.deepEqual(f.replies, [])
})

for (const request of [{ kind: 'all' }, { kind: 'suitable', path: '/fixture/Document.txt' }, { kind: 'default', path: '/fixture/Document.txt' }, { kind: 'frontmost' }] as const) {
  test(`the Manager returns bounded ${request.kind} results with the original private identity`, async t => {
    const result = request.kind === 'all' || request.kind === 'suitable' ? [app] : app
    const f = await fixture(t, (_owner, actual) => { assert.deepEqual(actual, request); assert.equal(Object.isFrozen(actual), true); return result })
    f.read(1, request); await flush()
    assert.deepEqual(f.errors, [])
    assert.deepEqual(f.replies, [{ type: 'application-result', ...f.identity, revision: 0, requestId: 'application-1', succeeded: true, result }])
    assert.equal(JSON.stringify(f.messages).includes(app.path), false)
  })
}

for (const mode of ['view', 'no-view'] as const) test(`the Manager accepts ${mode} startup reads before the first projection`, async t => {
  const f = await fixture(t, () => [app], { startup: true, mode }); await flush()
  assert.deepEqual(f.errors, []); assert.equal(f.replies[0]!.succeeded, true); assert.deepEqual(f.replies[0]!.result, [app])
})

for (const missing of [null, undefined]) test(`absent single-application results are delivered as null (${String(missing)})`, async t => {
  const f = await fixture(t, () => missing)
  f.read(1, { kind: 'default', path: '/fixture/Document.txt' }); f.read(2, { kind: 'frontmost' }); await flush()
  assert.deepEqual(f.errors, []); assert.equal(f.replies.length, 2)
  for (const reply of f.replies) { assert.equal(reply.succeeded, true); assert.equal(reply.result, null) }
})

test('empty collections succeed while unavailable and refusing providers return private failures', async t => {
  await t.test('empty collections', async t => {
    const f = await fixture(t, () => []); f.read(1); await flush()
    assert.deepEqual(f.replies[0]!.result, []); assert.equal(f.replies[0]!.succeeded, true); assert.deepEqual(f.errors, [])
  })
  for (const [label, provider, expected] of [
    ['unavailable', undefined, /unavailable/],
    ['refused', () => { throw Error('Fixture refusal') }, /Fixture refusal/],
    ['non-error refusal', () => Promise.reject({ toString() { throw Error('Must not stringify') } }), /lookup failed/],
    ['long diagnostic', () => { throw Error('x'.repeat(1000)) }, /^x{512}$/],
  ] as const) await t.test(label, async t => {
    const f = await fixture(t, provider); f.read(1); await flush()
    assert.deepEqual(f.errors, []); assert.equal(f.replies.length, 1); assert.equal(f.replies[0]!.succeeded, false)
    assert.match(String(f.replies[0]!.message), expected); assert.equal(Object.hasOwn(f.replies[0]!, 'result'), false)
    assert.equal(f.messages.length, 1)
  })
})

test('malformed or oversized provider data is never serialized into a read reply', async t => {
  let getters = 0
  const accessor = Object.defineProperty({ ...app }, 'name', { enumerable: true, get() { getters++; return app.name } })
  const serializer = Object.assign([app], { toJSON() { getters++; return [] } })
  for (const [label, result, request] of [
    ['object', { ...app, path: 'relative.app' }, { kind: 'frontmost' }],
    ['array', [accessor], { kind: 'all' }],
    ['getter', accessor, { kind: 'frontmost' }],
    ['serializer', serializer, { kind: 'all' }],
    ['count', Array(1025).fill(app), { kind: 'all' }],
    ['bytes', Array(1000).fill(app), { kind: 'all' }],
  ] as const) await t.test(label, async t => {
    const f = await fixture(t, () => result); f.read(1, request); await flush()
    assert.deepEqual(f.errors, []); assert.equal(f.replies[0]!.succeeded, false); assert.match(String(f.replies[0]!.message), /invalid or oversized/)
  })
  assert.equal(getters, 0)
})

test('only eight read providers can be pending, independently of the native action slot', async t => {
  const releases: Array<(value: unknown) => void> = []
  const f = await fixture(t, () => new Promise(resolve => { releases.push(resolve) }))
  for (let sequence = 1; sequence <= 9; sequence++) f.read(sequence)
  await flush(); assert.equal(releases.length, 8)
  assert.equal(f.replies[0]!.requestId, 'application-9'); assert.match(String(f.replies[0]!.message), /busy/)
  releases[0]!([app]); await flush(); f.read(10); await flush(); assert.equal(releases.length, 9)
  f.manager.send(f.owner, { sessionId: f.identity.sessionId, revision: 0, eventId: 'action-0', kind: 'action' })
  f.send({ type: 'native', eventId: 'action-0', requestId: 'native-1', kind: 'copy', text: 'Fake Receipt Only' }); await flush()
  assert.deepEqual(f.copies, ['Fake Receipt Only']); assert.equal(f.errors.length, 0)
  f.send({ type: 'native', eventId: 'action-0', requestId: 'native-2', kind: 'copy', text: 'Must Not Copy' }); await flush()
  assert.equal(f.errors.length, 1); assert.match(f.errors[0]!.message, /Unowned native/); assert.deepEqual(f.copies, ['Fake Receipt Only'])
})

const pasted = Object.freeze({ kind: 'copy', content: Object.freeze({ text: 'Paste 李\n' }), concealed: false })

test('paste captures one owner-bound provider and admits only frozen canonical clipboard data', async t => {
  const calls: Array<{ owner: UserRaycastOwner; request: UserRaycastClipboardWrite; current: () => boolean }> = []
  let replacement = false
  const f = await fixture(t, undefined, { pasteClipboardForSession: (owner, mode, launchType) => {
    assert.equal(replacement, false)
    assert.equal(mode, 'view'); assert.equal(launchType, 'userInitiated')
    return (actualOwner, request, current) => { calls.push({ owner: actualOwner, request, current }) }
  } })
  assert.deepEqual(f.pasteProviders, [{ owner: f.owner, mode: 'view', launchType: 'userInitiated' }])
  f.acceptAction()
  const actionDeliveryCount = f.replies.length
  f.send({ type: 'native', eventId: 'action-0', requestId: 'paste-1', kind: 'paste', clipboard: { kind: 'copy', content: { text: 'Paste 李\n' }, concealed: false } })
  replacement = true
  await flush()
  assert.equal(calls.length, 1)
  assert.deepEqual(calls[0]!.owner, f.owner)
  assert.deepEqual(calls[0]!.request, pasted)
  assert.equal(Object.isFrozen(calls[0]!.request), true)
  assert.equal(Object.isFrozen(calls[0]!.request.content), true)
  assert.equal(calls[0]!.current(), true)
  assert.deepEqual(f.replies.slice(actionDeliveryCount), [{ type: 'native-result', revision: 0, eventId: 'action-0', requestId: 'paste-1', succeeded: true }])
  assert.equal(f.errors.length, 0)
  const replyCount = f.replies.length
  f.send({ type: 'native', eventId: 'action-0', requestId: 'copy-after-paste', kind: 'copy', text: 'Second effect' }); await flush()
  assert.equal(calls.length, 1); assert.deepEqual(f.copies, [])
  assert.equal(f.replies.length, replyCount)
  assert.match(f.errors[0]!.message, /Unowned native/)
})

test('malformed, stale, or unowned paste requests never reach the captured provider', async t => {
  const payload = (clipboard: unknown, extra: Record<string, unknown> = {}) => ({ type: 'native', eventId: 'action-0', requestId: 'paste-1', kind: 'paste', clipboard, ...extra })
  const invalid: Array<[string, object]> = [
    ['clear', payload({ kind: 'clear' })],
    ['concealed copy', payload({ kind: 'copy', content: { text: 'secret' }, concealed: true })],
    ['extra process target', payload({ kind: 'copy', content: { text: 'x' }, concealed: false }, { pid: 123 })],
    ['extra path', payload({ kind: 'copy', content: { text: 'x' }, concealed: false }, { path: '/tmp/file' })],
    ['extra text', payload({ kind: 'copy', content: { text: 'x' }, concealed: false }, { text: 'x' })],
    ['missing payload', { type: 'native', eventId: 'action-0', requestId: 'paste-1', kind: 'paste' }],
    ['unknown kind', payload({ kind: 'move', content: { text: 'x' }, concealed: false })],
    ['noncanonical file path', payload({ kind: 'copy', content: { file: '/tmp/a/../b' }, concealed: false })],
    ['oversized content', payload({ kind: 'copy', content: { text: 'x'.repeat(131073) }, concealed: false })],
    ['stale revision', { ...payload({ kind: 'copy', content: { text: 'x' }, concealed: false }), revision: 1 }],
    ['stale session', { ...payload({ kind: 'copy', content: { text: 'x' }, concealed: false }), sessionId: 'old-session' }],
    ['stale event', { ...payload({ kind: 'copy', content: { text: 'x' }, concealed: false }), eventId: 'retired-action' }],
    ['unknown native operation', { type: 'native', eventId: 'action-0', requestId: 'paste-1', kind: 'paste-again', clipboard: { kind: 'copy', content: { text: 'x' }, concealed: false } }],
  ]
  for (const [label, frame] of invalid) await t.test(label, async t => {
    let calls = 0
    const f = await fixture(t, undefined, { pasteClipboardForSession: () => () => { calls++ } })
    f.acceptAction(); f.send(frame); await flush()
    assert.equal(calls, 0)
    assert.equal(f.replies.some(reply => reply.type === 'native-result'), false)
    assert.equal(f.errors.length, 1)
    assert.match(f.errors[0]!.message, label === 'stale session' ? /identity/ : /Unowned native/)
  })
  await t.test('no accepted action', async t => {
    let calls = 0
    const f = await fixture(t, undefined, { pasteClipboardForSession: () => () => { calls++ } })
    f.send(payload({ kind: 'copy', content: { text: 'x' }, concealed: false })); await flush()
    assert.equal(calls, 0); assert.equal(f.replies.some(reply => reply.type === 'native-result'), false); assert.equal(f.errors.length, 1)
  })
})

test('paste provider absence, refusal and failure produce native-result failures', async t => {
  await t.test('missing provider', async t => {
    const f = await fixture(t); f.acceptAction()
    const before = f.replies.length
    f.send({ type: 'native', eventId: 'action-0', requestId: 'paste-1', kind: 'paste', clipboard: pasted }); await flush()
    assert.equal(f.replies[before]!.succeeded, false); assert.match(String(f.replies[before]!.message), /Paste is unavailable/)
  })
  for (const [label, provider] of [
    ['false refusal', () => false as unknown as void],
    ['throwing provider', () => { throw new Error('Fake paste provider failed') }],
  ] as const) await t.test(label, async t => {
    const f = await fixture(t, undefined, { pasteClipboardForSession: () => provider })
    f.acceptAction(); const before = f.replies.length
    f.send({ type: 'native', eventId: 'action-0', requestId: 'paste-1', kind: 'paste', clipboard: pasted }); await flush()
    assert.equal(f.replies[before]!.succeeded, false)
    assert.match(String(f.replies[before]!.message), label === 'false refusal' ? /Paste was not accepted/ : /Fake paste provider failed/)
    assert.deepEqual(f.errors, [])
  })
})

test('paste provider identity is captured once for each session and old completion cannot answer its replacement', async t => {
  const pending: Array<{ owner: UserRaycastOwner; request: UserRaycastClipboardWrite; current: () => boolean; release: () => void }> = []
  const f = await fixture(t, undefined, { starts: 2, pasteClipboardForSession: (owner, mode, launchType) => {
    assert.equal(mode, 'view'); assert.equal(launchType, 'userInitiated')
    return (actualOwner, request, current) => new Promise<void>(resolve => pending.push({ owner: actualOwner, request, current, release: resolve }))
  } })
  const firstSession = f.identity.sessionId
  f.acceptAction(); f.send({ type: 'native', eventId: 'action-0', requestId: 'paste-1', kind: 'paste', clipboard: pasted }); await flush()
  assert.equal(pending.length, 1); assert.equal(pending[0]!.current(), true)
  await f.manager.close(); await f.manager.start(f.owner)
  assert.notEqual(f.identity.sessionId, firstSession)
  assert.deepEqual(f.pasteProviders, [
    { owner: f.owner, mode: 'view', launchType: 'userInitiated' },
    { owner: f.owner, mode: 'view', launchType: 'userInitiated' },
  ])
  f.acceptAction(); f.send({ type: 'native', eventId: 'action-0', requestId: 'paste-1', kind: 'paste', clipboard: pasted }); await flush()
  assert.equal(pending.length, 2); assert.equal(pending[0]!.current(), false); assert.equal(pending[1]!.current(), true)
  pending[0]!.release(); await flush(); assert.equal(f.replies.some(reply => reply.type === 'native-result'), false)
  pending[1]!.release(); await flush()
  assert.deepEqual(f.replies.filter(reply => reply.type === 'native-result'), [{ type: 'native-result', revision: 0, eventId: 'action-0', requestId: 'paste-1', succeeded: true }])
  assert.deepEqual(f.errors, [])
})

test('background no-view run cannot paste while user-initiated no-view run can', async t => {
  const request = { type: 'native', eventId: 'run', requestId: 'paste-run', kind: 'paste', clipboard: pasted }
  await t.test('user initiated', async t => {
    let calls = 0
    const f = await fixture(t, undefined, { mode: 'no-view', pasteClipboardForSession: () => () => { calls++ } })
    f.send(request); await flush()
    assert.equal(calls, 1); assert.equal(f.replies[0]!.succeeded, true)
  })
  await t.test('background', async t => {
    let calls = 0
    const f = await fixture(t, undefined, { mode: 'no-view', launchInput: { launchType: 'background' }, pasteClipboardForSession: () => () => { calls++ } })
    f.send(request); await flush()
    assert.equal(calls, 0); assert.equal(f.replies[0]!.succeeded, false)
    assert.match(String(f.replies[0]!.message), /user-initiated/)
  })
})

test('a pending read keeps its original result revision across a later owned projection', async t => {
  let release!: (value: unknown) => void, current!: () => boolean
  const f = await fixture(t, (_owner, _request, isCurrent) => { current = isCurrent; return new Promise(resolve => { release = resolve }) })
  f.read(1); await flush()
  f.send({ type: 'patch', revision: 1, root: { type: 'root', props: {}, children: [] } })
  assert.equal(current(), true); release([app]); await flush()
  assert.deepEqual(f.errors, []); assert.equal(f.replies[0]!.revision, 0); assert.deepEqual(f.replies[0]!.result, [app])
  f.send({ type: 'application-lookup', revision: 1, requestId: 'application-2', request: { kind: 'all' } }); await flush()
  f.send({ type: 'application-cancel', revision: 1, requestId: 'application-2' }); await flush()
  assert.equal(current(), false); assert.deepEqual(f.errors, [])
})

for (const fail of [false, true]) test(`closing the owning window retires late ${fail ? 'failures' : 'results'}`, async t => {
  let settle!: (value: unknown) => void, current!: () => boolean, signal!: AbortSignal
  const f = await fixture(t, (_owner, _request, isCurrent, abort) => {
    current = isCurrent; signal = abort; return new Promise((resolve, reject) => { settle = fail ? reject : resolve })
  })
  f.read(1); await flush(); await f.manager.closeOwner({ webContentsId: 99 }); assert.equal(current(), true)
  await f.manager.closeOwner(f.owner); assert.equal(current(), false); assert.equal(signal.aborted, true)
  settle(fail ? Error('Late failure must stay private') : [app]); await flush()
  assert.deepEqual(f.replies, []); assert.deepEqual(f.errors, []); assert.equal(f.messages.length, 1)
})

test('a retired session cannot reply into a replacement session with the same request number', async t => {
  const pending: Array<{ owner: UserRaycastOwner; release: (value: unknown) => void; current: () => boolean }> = []
  const f = await fixture(t, (owner, _request, current) => new Promise(resolve => { pending.push({ owner, release: resolve, current }) }), { starts: 2 })
  f.read(1); await flush(); const previous = f.identity.sessionId
  await f.manager.close(); await f.manager.start({ webContentsId: 32 }); assert.notEqual(f.identity.sessionId, previous)
  f.read(1); await flush(); assert.equal(pending[0]!.current(), false); assert.equal(pending[1]!.current(), true)
  pending[0]!.release([app]); await flush(); assert.equal(f.replies.length, 0)
  pending[1]!.release([app]); await flush()
  assert.deepEqual(pending.map(entry => entry.owner.webContentsId), [31, 32]); assert.equal(f.replies[0]!.sessionId, f.identity.sessionId)
  assert.equal(f.replies.length, 1); assert.deepEqual(f.errors, [])
})

test('a timed-out read aborts and frees its slot without accepting a late provider result', async t => {
  const pending: Array<{ release: (value: unknown) => void; current: () => boolean; signal: AbortSignal }> = []
  const f = await fixture(t, (_owner, _request, current, signal) => new Promise(resolve => { pending.push({ release: resolve, current, signal }) }))
  t.mock.timers.enable({ apis: ['setTimeout'] }); f.read(1); await flush(); t.mock.timers.tick(10000)
  assert.equal(pending[0]!.current(), false); assert.equal(pending[0]!.signal.aborted, true)
  assert.equal(f.replies[0]!.succeeded, false); assert.match(String(f.replies[0]!.message), /timed out/)
  pending[0]!.release([app]); await flush(); assert.equal(f.replies.length, 1)
  f.read(2); await flush(); pending[1]!.release([app]); await flush()
  assert.equal(f.replies[1]!.succeeded, true); assert.deepEqual(f.errors, [])
})

for (const [label, frame] of [
  ['foreign session', { sessionId: 'foreign' }], ['foreign extension', { extensionId: 'foreign' }], ['stale revision', { revision: 1 }],
  ['negative revision', { revision: -1 }], ['noninteger revision', { revision: 0.5 }], ['unsafe revision', { revision: Number.MAX_SAFE_INTEGER + 1 }],
  ['missing ID', { requestId: undefined }], ['empty ID', { requestId: '' }], ['nonstring ID', { requestId: 1 }],
  ['zero ID', { requestId: 'application-0' }], ['padded ID', { requestId: 'application-01' }], ['future ID', { requestId: 'application-2' }],
  ['unsafe ID', { requestId: 'application-9007199254740992' }], ['oversized ID', { requestId: 'application-11111111111111111' }],
  ['missing request', { request: undefined }], ['extra frame key', { native: true }], ['wrong lookup kind', { request: { kind: 'other' } }],
  ['extra lookup key', { request: { kind: 'all', path: '/fixture/Secret.txt' } }], ['noncanonical lookup path', { request: { kind: 'suitable', path: '/fixture/../Secret.txt' } }],
] as const) test(`invalid application request rejects ${label} before invoking a provider`, async t => {
  let calls = 0
  const f = await fixture(t, () => { calls++; return [app] })
  f.send({ type: 'application-lookup', requestId: 'application-1', request: { kind: 'all' }, ...frame }); await flush()
  assert.equal(calls, 0); assert.equal(f.errors.length, 1); assert.match(f.errors[0]!.message, /identity|Unowned application lookup/)
  assert.deepEqual(f.replies, [])
})

test('replayed reads cannot invoke the provider twice', async t => {
  let calls = 0
  const f = await fixture(t, () => { calls++; return [app] })
  f.read(1); await flush(); f.read(1); await flush()
  assert.equal(calls, 1); assert.equal(f.replies.length, 1); assert.equal(f.errors.length, 1); assert.match(f.errors[0]!.message, /Unowned application lookup/)
})

for (const [label, frame] of [
  ['future ID', { requestId: 'application-2' }], ['malformed ID', { requestId: 'invalid' }], ['missing ID', { requestId: undefined }],
  ['wrong session', { sessionId: 'foreign' }], ['wrong revision', { revision: 1 }], ['extra data', { path: '/fixture/Other.txt' }],
] as const) test(`a forged cancellation with ${label} cannot keep any read authority`, async t => {
  let current!: () => boolean, signal!: AbortSignal
  const f = await fixture(t, (_owner, _request, isCurrent, abort) => { current = isCurrent; signal = abort; return new Promise(() => {}) })
  f.read(1); await flush(); f.send({ type: 'application-cancel', requestId: 'application-1', ...frame }); await flush()
  assert.equal(f.errors.length, 1); assert.equal(current(), false); assert.equal(signal.aborted, true); assert.deepEqual(f.replies, [])
})

test('late or repeated known cancellations do not cancel a different read', async t => {
  const pending: Array<{ release: (value: unknown) => void; current: () => boolean }> = []
  const f = await fixture(t, (_owner, _request, current) => new Promise(resolve => { pending.push({ release: resolve, current }) }))
  f.read(1); f.read(2); await flush(); pending[0]!.release([app]); await flush()
  for (let repeat = 0; repeat < 2; repeat++) f.send({ type: 'application-cancel', requestId: 'application-1' })
  assert.equal(pending[1]!.current(), true); pending[1]!.release([app]); await flush()
  assert.deepEqual(f.errors, []); assert.equal(f.replies.length, 2)
})

test('a read cancelled before dispatch never invokes the provider', async t => {
  let calls = 0
  const f = await fixture(t, () => { calls++; return [app] })
  f.read(1); f.send({ type: 'application-cancel', requestId: 'application-1' }); await flush()
  assert.equal(calls, 0); assert.deepEqual(f.errors, []); assert.deepEqual(f.replies, [])
})

test('an undrained private input pipe cannot accumulate unbounded application replies', async t => {
  let release!: (value: unknown) => void
  const f = await fixture(t, () => new Promise(resolve => { release = resolve }))
  f.read(1); await flush(); f.stdin.cork(); f.stdin.write(Buffer.alloc(1024 * 1024 + 1)); release([app]); await flush()
  assert.equal(f.errors.length, 1); assert.match(f.errors[0]!.message, /input is busy/); assert.deepEqual(f.replies, [])
})

test('the Manager returns exact selected text privately without borrowing a native-action slot', async t => {
  const selected = '  exact\tselection\n'
  const requests: UserRaycastSelectionRequest[] = []
  const f = await fixture(t, undefined, { selectionReadForSession: () => (_owner, request, current, signal) => {
    assert.equal(current(), true); assert.equal(signal.aborted, false); requests.push(request); return selected
  } })
  f.readSelection(1); await flush()
  assert.deepEqual(f.errors, [])
  assert.deepEqual(requests, [{ kind: 'text' }])
  assert.deepEqual(f.replies, [{ type: 'selection-result', ...f.identity, revision: 0, requestId: 'selection-1', succeeded: true, result: selected }])
  assert.equal(JSON.stringify(f.messages).includes(selected), false)
  assert.deepEqual(f.copies, [])
  f.manager.send(f.owner, { sessionId: f.identity.sessionId, revision: 0, eventId: 'action-0', kind: 'action' })
  f.send({ type: 'native', eventId: 'action-0', requestId: 'native-1', kind: 'copy', text: 'Independent Action' }); await flush()
  assert.deepEqual(f.copies, ['Independent Action']); assert.equal(f.errors.length, 0)
})

for (const mode of ['view', 'no-view'] as const) test(`the ${mode} session captures its selected-text provider before startup replies`, async t => {
  const calls: Array<{ owner: UserRaycastOwner; mode: string; launchType: UserRaycastLaunchType }> = []
  const f = await fixture(t, undefined, { mode, selectionStartup: true, selectionReadForSession: (owner, actualMode, launchType) => {
    calls.push({ owner, mode: actualMode, launchType })
    return () => 'startup selection stays private'
  } })
  assert.deepEqual(calls, [{ owner: f.owner, mode, launchType: 'userInitiated' }])
  await flush()
  assert.deepEqual(f.errors, [])
  assert.deepEqual(f.replies, [{ type: 'selection-result', ...f.identity, revision: 0, requestId: 'selection-1', succeeded: true, result: 'startup selection stays private' }])
  assert.equal(JSON.stringify(f.messages).includes('startup selection stays private'), false)
})

test('application, clipboard and selected-text reads share eight pending slots', async t => {
  const pending: Array<{ channel: string; current: () => boolean; signal: AbortSignal; release: (value: unknown) => void }> = []
  const provider = (channel: string) => (_owner: unknown, _request: unknown, current: () => boolean, signal: AbortSignal) => new Promise(resolve => {
    pending.push({ channel, current, signal, release: resolve })
  })
  const f = await fixture(t, provider('application'), {
    clipboardRead: provider('clipboard'),
    selectionReadForSession: () => provider('selection'),
  })
  for (let sequence = 1; sequence <= 2; sequence++) {
    f.read(sequence); f.readClipboard(sequence); f.readSelection(sequence)
  }
  f.read(3); f.readClipboard(3); f.readSelection(3); await flush()
  assert.equal(pending.length, 8)
  assert.deepEqual(pending.map(item => item.channel), ['application', 'clipboard', 'selection', 'application', 'clipboard', 'selection', 'application', 'clipboard'])
  assert.equal(f.replies.length, 1); assert.equal(f.replies[0]!.requestId, 'selection-3'); assert.match(String(f.replies[0]!.message), /busy/)
  f.send({ type: 'selection-cancel', requestId: 'selection-1' }); await flush()
  assert.equal(pending[2]!.signal.aborted, true); assert.equal(pending[2]!.current(), false)
  assert.equal(pending[0]!.current(), true); assert.equal(pending[5]!.signal.aborted, false)
  pending[2]!.release('Late selected text'); pending[0]!.release([app]); await flush()
  assert.equal(f.replies.length, 2); assert.equal(f.replies[1]!.type, 'application-result')
  f.readSelection(4); await flush(); assert.equal(pending.length, 9)
  pending[8]!.release('Recovered selection'); await flush()
  assert.deepEqual(f.replies[2], { type: 'selection-result', ...f.identity, revision: 0, requestId: 'selection-4', succeeded: true, result: 'Recovered selection' })
  await f.manager.close(); assert.ok(pending.every(item => !item.current())); assert.deepEqual(f.errors, [])
})

for (const [label, frame] of [
  ['invalid PID target', { request: { kind: 'text', target: { pid: 0 } } }],
  ['path target', { request: { kind: 'text', path: '/fixture/Document.txt' } }],
  ['extra frame authority', { pid: 12 }],
  ['application channel ID', { requestId: 'application-1' }],
  ['padded ID', { requestId: 'selection-01' }],
  ['future ID', { requestId: 'selection-2' }],
  ['wrong revision', { revision: 1 }],
  ['wrong session', { sessionId: 'another-session' }],
] as const) test(`invalid selected-text request with ${label} cannot reach its provider`, async t => {
  let calls = 0
  const f = await fixture(t, undefined, { selectionReadForSession: () => () => { calls++; return 'must stay unreachable' } })
  f.send({ type: 'selection-read', requestId: 'selection-1', request: { kind: 'text' }, ...frame }); await flush()
  assert.equal(calls, 0); assert.equal(f.errors.length, 1); assert.match(f.errors[0]!.message, /identity|Unowned selection request/)
  assert.deepEqual(f.replies, [])
})

test('a replayed selected-text request cannot trigger a second provider read', async t => {
  let calls = 0
  const f = await fixture(t, undefined, { selectionReadForSession: () => () => { calls++; return 'only once' } })
  f.readSelection(1); await flush(); f.readSelection(1); await flush()
  assert.equal(calls, 1); assert.equal(f.replies.length, 1); assert.equal(f.replies[0]!.result, 'only once')
  assert.equal(f.errors.length, 1); assert.match(f.errors[0]!.message, /Unowned selection request/)
})

test('malformed, empty and oversized selected text is refused without poisoning a later read', async t => {
  let result: unknown
  const f = await fixture(t, undefined, { selectionReadForSession: () => () => result })
  for (const [sequence, value] of [[1, undefined], [2, ''], [3, 'x'.repeat(65537)]] as const) {
    result = value; f.readSelection(sequence); await flush()
    assert.equal(f.replies[sequence - 1]!.succeeded, false)
    assert.match(String(f.replies[sequence - 1]!.message), /invalid or oversized/)
  }
  result = 'Recovered exact text'; f.readSelection(4); await flush()
  assert.equal(f.replies[3]!.succeeded, true); assert.equal(f.replies[3]!.result, result); assert.deepEqual(f.errors, [])
})

test('late selected-text results lose disabled, changed-digest and closed-session authority', async t => {
  await t.test('disabled install', async t => {
    let release!: (value: unknown) => void, current!: () => boolean, signal!: AbortSignal
    const f = await fixture(t, undefined, { selectionReadForSession: () => (_owner, _request, isCurrent, abort) => {
      current = isCurrent; signal = abort; return new Promise(resolve => { release = resolve })
    } })
    const original = f.identity; f.readSelection(1); await flush(); f.install.disable()
    assert.equal(current(), false); assert.equal(signal.aborted, false)
    release('Disabled late text'); await flush()
    assert.deepEqual(f.replies, [{ type: 'selection-result', ...original, revision: 0, requestId: 'selection-1', succeeded: false, message: 'Selection is no longer current' }])
    assert.equal(JSON.stringify(f.messages).includes('Disabled late text'), false)
  })
  await t.test('changed install digest', async t => {
    let release!: (value: unknown) => void, current!: () => boolean
    const f = await fixture(t, undefined, { selectionReadForSession: () => (_owner, _request, isCurrent) => {
      current = isCurrent; return new Promise(resolve => { release = resolve })
    } })
    const original = f.identity, oldDigest = f.install.status().digest
    f.readSelection(1); await flush()
    writeFileSync(join(f.source, 'run.js'), "throw Error('changed inert fixture bytes')")
    const replacement = f.install.prepare(f.source, 'run'); f.install.approve(replacement.digest); f.install.enable()
    assert.notEqual(f.install.status().digest, oldDigest); assert.equal(f.install.status().enabled, true); assert.equal(current(), false)
    release('Changed digest late text'); await flush()
    assert.deepEqual(f.replies, [{ type: 'selection-result', ...original, revision: 0, requestId: 'selection-1', succeeded: false, message: 'Selection is no longer current' }])
    assert.equal(JSON.stringify(f.messages).includes('Changed digest late text'), false)
  })
  await t.test('closed owner', async t => {
    let release!: (value: unknown) => void, signal!: AbortSignal
    const f = await fixture(t, undefined, { selectionReadForSession: () => (_owner, _request, _current, abort) => {
      signal = abort; return new Promise(resolve => { release = resolve })
    } })
    f.readSelection(1); await flush(); await f.manager.closeOwner(f.owner)
    assert.equal(signal.aborted, true); release('Closed late text'); await flush()
    assert.deepEqual(f.replies, []); assert.equal(JSON.stringify(f.messages).includes('Closed late text'), false); assert.deepEqual(f.errors, [])
  })
})

test('the shared selection channel accepts private Finder path snapshots and empty results', async t => {
  const paths = [{ path: '/fixture/Document.txt' }, { path: '/fixture/Folder' }]
  const requests: unknown[] = []
  let result: unknown = paths
  const f = await fixture(t, undefined, { selectionReadForSession: () => (_owner, request, current, signal) => {
    assert.equal(current(), true); assert.equal(signal.aborted, false); requests.push(request); return result
  } })
  f.readSelection(1, { kind: 'finder' }); await flush()
  assert.deepEqual(f.replies[0], { type: 'selection-result', ...f.identity, revision: 0, requestId: 'selection-1', succeeded: true, result: paths })
  assert.equal(JSON.stringify(f.messages).includes('/fixture/Document.txt'), false)
  assert.deepEqual(f.copies, [])
  result = []; f.readSelection(2, { kind: 'finder' }); await flush()
  assert.deepEqual(f.replies[1], { type: 'selection-result', ...f.identity, revision: 0, requestId: 'selection-2', succeeded: true, result: [] })
  assert.deepEqual(requests, [{ kind: 'finder' }, { kind: 'finder' }])
  assert.deepEqual(f.errors, [])
})

test('Finder selection rejects wrong result types and malformed path records, then recovers', async t => {
  const accessor = Object.defineProperty({}, 'path', { enumerable: true, get() { throw Error('Accessor must not run') } })
  const extra = { path: '/fixture/Extra.txt', label: 'not path-only' }
  const duplicate = [{ path: '/fixture/Same.txt' }, { path: '/fixture/Same.txt' }]
  const symbolRecord = Object.assign({ path: '/fixture/Symbol.txt' }, { [Symbol('extra')]: true })
  const hole = Array(1)
  const cases: Array<[string, unknown]> = [
    ['string', 'not a Finder result'], ['array of strings', ['/fixture/Document.txt']],
    ['relative path', [{ path: 'relative.txt' }]], ['non-normalized path', [{ path: '/fixture/../Secret.txt' }]],
    ['oversized UTF-8 path', [{ path: `/fixture/${'é'.repeat(2048)}` }]], ['extra record key', [extra]],
    ['accessor record', [accessor]], ['duplicate path', duplicate], ['symbol record key', [symbolRecord]],
    ['array hole', hole], ['too many records', Array.from({ length: 257 }, (_, index) => ({ path: `/fixture/${index}.txt` }))],
    ['oversized JSON', [{ path: `/fixture/${'x'.repeat(65536)}` }]],
  ]
  let result: unknown
  const f = await fixture(t, undefined, { selectionReadForSession: () => () => result })
  for (const [sequence, [label, value]] of cases.entries()) {
    result = value; f.readSelection(sequence + 1, { kind: 'finder' }); await flush()
    assert.equal(f.replies[sequence]!.succeeded, false, label)
    assert.match(String(f.replies[sequence]!.message), /invalid or oversized/, label)
  }
  result = [{ path: '/fixture/Recovered.txt' }]; f.readSelection(cases.length + 1, { kind: 'finder' }); await flush()
  assert.deepEqual(f.replies.at(-1)!.result, result); assert.equal(f.replies.at(-1)!.succeeded, true)
  assert.deepEqual(f.errors, [])
})

test('Finder and text share the selection read bound, cancellation and late-result guards', async t => {
  const pending: Array<{ request: unknown; release: (value: unknown) => void; current: () => boolean; signal: AbortSignal }> = []
  const f = await fixture(t, undefined, { selectionReadForSession: () => (_owner, request, current, signal) => new Promise(resolve => {
    pending.push({ request, current, signal, release: resolve })
  }) })
  f.readSelection(1, { kind: 'finder' }); f.readSelection(2, { kind: 'text' }); await flush()
  assert.deepEqual(pending.map(item => item.request), [{ kind: 'finder' }, { kind: 'text' }])
  f.send({ type: 'selection-cancel', requestId: 'selection-1' }); await flush()
  assert.equal(pending[0]!.signal.aborted, true); assert.equal(pending[0]!.current(), false)
  assert.equal(pending[1]!.signal.aborted, false); assert.equal(pending[1]!.current(), true)
  pending[0]!.release([{ path: '/fixture/Late.txt' }]); pending[1]!.release('current text'); await flush()
  assert.equal(f.replies.length, 1); assert.deepEqual(f.replies[0]!.result, 'current text')
  f.readSelection(3, { kind: 'finder' }); await flush(); pending[2]!.release([]); await flush()
  assert.deepEqual(f.replies[1]!.result, []); assert.deepEqual(f.errors, [])
})

test('Finder selection requests share all eight pending manager slots without borrowing the action slot', async t => {
  const pending: Array<{ channel: string; request: unknown; release: (value: unknown) => void; current: () => boolean; signal: AbortSignal }> = []
  const provider = (channel: string) => (_owner: unknown, request: unknown, current: () => boolean, signal: AbortSignal) => new Promise(resolve => {
    pending.push({ channel, request, current, signal, release: resolve })
  })
  const f = await fixture(t, provider('application'), { clipboardRead: provider('clipboard'), selectionReadForSession: () => provider('selection') })
  f.read(1); f.readClipboard(1); f.readSelection(1, { kind: 'finder' }); f.readSelection(2, { kind: 'text' })
  f.read(2); f.readClipboard(2); f.readSelection(3, { kind: 'finder' }); f.readSelection(4, { kind: 'text' })
  f.readSelection(5, { kind: 'finder' }); await flush()
  assert.equal(pending.length, 8)
  assert.deepEqual(pending.map(item => item.channel), ['application', 'clipboard', 'selection', 'selection', 'application', 'clipboard', 'selection', 'selection'])
  assert.deepEqual(pending[2]!.request, { kind: 'finder' }); assert.deepEqual(pending[3]!.request, { kind: 'text' })
  assert.equal(f.replies[0]!.requestId, 'selection-5'); assert.match(String(f.replies[0]!.message), /busy/)
  f.send({ type: 'selection-cancel', requestId: 'selection-1' }); await flush()
  assert.equal(pending[2]!.signal.aborted, true); assert.equal(pending[3]!.signal.aborted, false)
  pending[2]!.release([{ path: '/fixture/Cancelled.txt' }]); pending[0]!.release([app]); await flush()
  f.readSelection(6, { kind: 'finder' }); await flush(); assert.equal(pending.length, 9)
  pending[8]!.release([{ path: '/fixture/Recovered.txt' }]); await flush()
  assert.deepEqual(f.replies.at(-1)!.result, [{ path: '/fixture/Recovered.txt' }]); assert.deepEqual(f.errors, [])
  await f.manager.close(); assert.ok(pending.every(item => !item.current()))
})

test('a Finder result cannot cross a revision, session replacement or disabled-install boundary', async t => {
  await t.test('revision change', async t => {
    let release!: (value: unknown) => void, current!: () => boolean
    const f = await fixture(t, undefined, { selectionReadForSession: () => (_owner, _request, isCurrent) => {
      current = isCurrent; return new Promise(resolve => { release = resolve })
    } })
    f.readSelection(1, { kind: 'finder' }); await flush()
    f.send({ type: 'patch', revision: 1, root: { type: 'root', props: {}, children: [] } })
    assert.equal(current(), true); release([{ path: '/fixture/Revision.txt' }]); await flush()
    assert.equal(f.replies[0]!.revision, 0); assert.deepEqual(f.replies[0]!.result, [{ path: '/fixture/Revision.txt' }])
  })
  await t.test('replacement session', async t => {
    const pending: Array<{ release: (value: unknown) => void; current: () => boolean }> = []
    const f = await fixture(t, undefined, { starts: 2, selectionReadForSession: () => (_owner, _request, current) => new Promise(resolve => { pending.push({ release: resolve, current }) }) })
    const first = f.identity.sessionId; f.readSelection(1, { kind: 'finder' }); await flush()
    await f.manager.close(); await f.manager.start(f.owner); assert.notEqual(f.identity.sessionId, first)
    f.readSelection(1, { kind: 'finder' }); await flush(); assert.equal(pending[0]!.current(), false); assert.equal(pending[1]!.current(), true)
    pending[0]!.release([{ path: '/fixture/Old.txt' }]); await flush(); assert.equal(f.replies.length, 0)
    pending[1]!.release([{ path: '/fixture/New.txt' }]); await flush()
    assert.deepEqual(f.replies[0]!.result, [{ path: '/fixture/New.txt' }]); assert.equal(f.replies[0]!.sessionId, f.identity.sessionId)
  })
  await t.test('disabled install', async t => {
    let release!: (value: unknown) => void, current!: () => boolean
    const f = await fixture(t, undefined, { selectionReadForSession: () => (_owner, _request, isCurrent) => {
      current = isCurrent; return new Promise(resolve => { release = resolve })
    } })
    f.readSelection(1, { kind: 'finder' }); await flush(); f.install.disable()
    assert.equal(current(), false); release([{ path: '/fixture/Disabled.txt' }]); await flush()
    assert.equal(f.replies[0]!.succeeded, false); assert.equal(f.replies[0]!.message, 'Selection is no longer current')
    assert.equal(JSON.stringify(f.messages).includes('/fixture/Disabled.txt'), false)
  })
})
