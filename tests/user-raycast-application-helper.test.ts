import assert from 'node:assert/strict'
import childProcess from 'node:child_process'
import { EventEmitter } from 'node:events'
import { syncBuiltinESMExports } from 'node:module'
import { PassThrough } from 'node:stream'
import { test, type TestContext } from 'node:test'
import { createUserRaycastApplicationHelper } from '../src/user-raycast-application-helper.ts'
import { createUserRaycastApplicationReader } from '../src/user-raycast-applications.ts'
import { createUserRaycastSelectedTextReader, type UserRaycastNativeSelectionRequest } from '../src/user-raycast-selected-text.ts'

type FakeChild = EventEmitter & {
  pid: number
  stdin: PassThrough
  stdout: PassThrough
  stderr: PassThrough
  exitCode: number | null
  signalCode: NodeJS.Signals | null
  closeObserved: boolean
  finish: (code: number | null, signal?: NodeJS.Signals | null) => void
  kill: (signal: NodeJS.Signals) => boolean
}

function fakeProcesses(t: TestContext, onSpawn?: (child: FakeChild) => void) {
  const originalSpawn = childProcess.spawn, originalExecFile = childProcess.execFile, originalKill = process.kill
  const originalPlatform = Object.getOwnPropertyDescriptor(process, 'platform')!, originalUid = Object.getOwnPropertyDescriptor(process, 'getuid')
  const children: FakeChild[] = [], signals = new Map<number, NodeJS.Signals[]>(), rows = new Map<number, string>(), snapshots: Array<Set<number>> = []
  const numericCalls: Array<{ pid: number; signal: NodeJS.Signals | number | undefined }> = []
  let nextPid = 91000
  Object.defineProperty(process, 'platform', { ...originalPlatform, value: 'darwin' })
  Object.defineProperty(process, 'getuid', { configurable: true, writable: true, value: () => 501 })
  childProcess.spawn = ((path: string, args: readonly string[], options: { shell?: boolean; detached?: boolean; signal?: AbortSignal; stdio?: readonly string[] }) => {
    assert.equal(path, '/fixture/applications-helper'); assert.deepEqual(args, [])
    assert.equal(options.shell, false); assert.equal(options.detached, true)
    assert.deepEqual(options.stdio, ['pipe', 'pipe', 'pipe']); assert.equal(options.signal, undefined)
    let child: FakeChild
    const pid = nextPid++
    const uid = process.getuid?.() ?? 501
    child = Object.assign(new EventEmitter(), {
      pid, stdin: new PassThrough(), stdout: new PassThrough(), stderr: new PassThrough(),
      exitCode: null as number | null, signalCode: null as NodeJS.Signals | null,
      closeObserved: false,
      finish(this: FakeChild, code: number | null, signal: NodeJS.Signals | null = null) {
        if (this.closeObserved) return
        this.exitCode = code; this.signalCode = signal; this.closeObserved = true
        rows.delete(this.pid); this.emit('close', code, signal)
      },
      kill(this: FakeChild, signal: NodeJS.Signals) {
        assert.ok(signal === 'SIGTERM' || signal === 'SIGKILL')
        signals.get(this.pid)!.push(signal)
        this.finish(null, signal)
        return true
      },
    }) as FakeChild
    children.push(child); signals.set(child.pid, [])
    rows.set(child.pid, `${child.pid} 40000 ${child.pid} ${uid} Fri Oct 31 18:00:00 2026 a1b2c3`)
    onSpawn?.(child)
    return child as unknown as ReturnType<typeof childProcess.spawn>
  }) as typeof childProcess.spawn
  childProcess.execFile = ((file: string, args: readonly string[], options: Record<string, unknown>, callback: (error: Error | null, stdout: string, stderr: string) => void) => {
    assert.equal(file, '/bin/ps')
    assert.deepEqual(args, ['-A', '-o', `pid=,ppid=,pgid=,uid=,lstart=,${process.platform === 'darwin' ? 'sess' : 'sid'}=`])
    assert.deepEqual(options, {
      encoding: 'utf8', timeout: 1000, maxBuffer: 2 * 1024 * 1024, windowsHide: true,
      env: { LC_ALL: 'C', LANG: 'C', PATH: '/usr/bin:/bin' },
    })
    assert.equal(typeof callback, 'function')
    const query = Object.assign(new EventEmitter(), {
      exitCode: null as number | null, signalCode: null as NodeJS.Signals | null, closeObserved: false,
      finish(this: EventEmitter & { exitCode: number | null; signalCode: NodeJS.Signals | null; closeObserved: boolean }, code: number) {
        if (this.closeObserved) return
        this.exitCode = code; this.closeObserved = true; this.emit('close', code, null)
      },
      kill(this: EventEmitter & { exitCode: number | null; signalCode: NodeJS.Signals | null; closeObserved: boolean }, signal: NodeJS.Signals) {
        this.signalCode = signal; this.closeObserved = true; this.emit('close', null, signal); return true
      },
    })
    const snapshot = new Set(rows.keys()); snapshots.push(snapshot)
    const stdout = [...rows.values()].join('\n')
    queueMicrotask(() => { callback(null, stdout, ''); query.finish(0) })
    return query
  }) as unknown as typeof childProcess.execFile
  process.kill = ((pid: number, signal?: NodeJS.Signals | number) => {
    numericCalls.push({ pid, signal })
    throw Error('Unexpected numeric process.kill call in fake-process test')
  }) as typeof process.kill
  syncBuiltinESMExports()
  const helpers: Array<ReturnType<typeof createUserRaycastApplicationHelper>> = []
  t.after(async () => {
    try {
      // Failed assertions must not leave a fake close pending behind mocked timers.
      for (const child of children) if (!child.closeObserved) child.finish(0)
      await Promise.allSettled(helpers.map(helper => helper.close()))
    }
    finally {
      childProcess.spawn = originalSpawn; childProcess.execFile = originalExecFile; process.kill = originalKill; syncBuiltinESMExports()
      Object.defineProperty(process, 'platform', originalPlatform)
      if (originalUid) Object.defineProperty(process, 'getuid', originalUid)
      else Reflect.deleteProperty(process, 'getuid')
    }
  })
  return {
    children, signals, numericCalls,
    helper: () => { const value = createUserRaycastApplicationHelper('/fixture/applications-helper'); helpers.push(value); return value },
    assertRetired(child: FakeChild, expectedSignals: NodeJS.Signals[] = []) {
      assert.equal(child.closeObserved, true, 'an actual child close event must be observed')
      assert.equal(rows.has(child.pid), false, 'the final fake census must exclude the retired root')
      assert.deepEqual(snapshots.at(-1)?.has(child.pid), false, 'the final fake process snapshot must exclude the retired root')
      assert.deepEqual(signals.get(child.pid), expectedSignals)
      assert.deepEqual(numericCalls, [], 'process.kill must not receive numeric identifiers')
    },
  }
}

const flush = async (): Promise<void> => { await new Promise<void>(resolve => setImmediate(resolve)) }
const currentSignal = (): AbortSignal => new AbortController().signal

test('the fixed helper accepts one bounded private JSON query and retires its detached child', async t => {
  const input: Buffer[] = []
  const fake = fakeProcesses(t, child => child.stdin.on('data', chunk => input.push(Buffer.from(chunk))))
  const owner = fake.helper()
  const request = Object.freeze({ kind: 'frontmost', excludeProcessId: 99 })
  const pending = owner.query(request, currentSignal())
  await flush()
  const child = fake.children[0]!
  assert.equal(Buffer.concat(input).toString('utf8'), JSON.stringify(request))
  assert.equal(child.exitCode, null)
  const response = Buffer.from(JSON.stringify({ name: 'Fixture 李', path: '/fixture/Editor.app' }))
  const offset = response.indexOf(Buffer.from('李')) + 1
  child.stdout.write(response.subarray(0, offset)); child.stdout.write(response.subarray(offset)); child.finish(0)
  assert.deepEqual(await pending, { name: 'Fixture 李', path: '/fixture/Editor.app' })
  fake.assertRetired(child, [])
  await owner.close()
})

test('the helper rejects malformed JSON, invalid UTF-8 and oversized output, then enforces input size before spawn', async t => {
  const fake = fakeProcesses(t), owner = fake.helper()
  const cases: Array<{ bytes: Buffer; pattern: RegExp }> = [
    { bytes: Buffer.from('not-json'), pattern: /JSON|Unexpected/ },
    { bytes: Buffer.from([0xc3, 0x28]), pattern: /encoded data|UTF-8|utf-8/i },
    { bytes: Buffer.alloc(65538, 0x61), pattern: /output exceeded/i },
  ]
  for (const item of cases) {
    const pending = owner.query({ kind: 'frontmost' }, currentSignal()); await flush()
    const child = fake.children.at(-1)!
    child.stdout.write(item.bytes); child.finish(0)
    await assert.rejects(pending, item.pattern)
    fake.assertRetired(child, [])
  }
  const before = fake.children.length
  await assert.rejects(owner.query({ kind: 'all', roots: ['/' + 'x'.repeat(65540)] } as never, currentSignal()), /request exceeded its bound/)
  assert.equal(fake.children.length, before)
  await owner.close()
})

test('a five-second timeout retires its owned child through the process handle', async t => {
  const fake = fakeProcesses(t), owner = fake.helper()
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const pending = owner.query({ kind: 'frontmost' }, currentSignal()); await flush()
  const child = fake.children[0]!
  t.mock.timers.tick(5000)
  await assert.rejects(pending, /Mac read timed out/)
  fake.assertRetired(child, ['SIGTERM'])
  await owner.close()
})

test('an owner abort retires the helper through its process handle', async t => {
  const fake = fakeProcesses(t), owner = fake.helper(), ownerAbort = new AbortController()
  const pending = owner.query({ kind: 'frontmost' }, ownerAbort.signal); await flush()
  const child = fake.children[0]!
  ownerAbort.abort()
  await assert.rejects(pending, /Mac read helper failed|no longer current/i)
  assert.equal(child.signalCode, 'SIGTERM')
  fake.assertRetired(child, ['SIGTERM'])
  await owner.close()
})

test('eight helper queries may be pending; the ninth is refused and close is concurrent and terminal', async t => {
  const fake = fakeProcesses(t), owner = fake.helper()
  const pending = Array.from({ length: 8 }, () => owner.query({ kind: 'frontmost' }, currentSignal()))
  await flush(); assert.equal(fake.children.length, 8)
  await assert.rejects(owner.query({ kind: 'frontmost' }, currentSignal()), /Mac read helper is busy/)
  assert.equal(fake.children.length, 8)
  const closing = [owner.close(), owner.close()]
  const results = await Promise.allSettled([...pending, ...closing])
  assert.ok(results.slice(0, 8).every(result => result.status === 'rejected'))
  assert.ok(results.slice(8).every(result => result.status === 'fulfilled'))
  for (const child of fake.children) fake.assertRetired(child, ['SIGTERM'])
  await assert.rejects(owner.query({ kind: 'frontmost' }, currentSignal()), /Mac read helper is closed/)
  assert.equal(fake.children.length, 8)
})

test('a delayed query waits for actual close after exitCode changes and sends no stale signal', async t => {
  const fake = fakeProcesses(t), owner = fake.helper()
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const pending = owner.query({ kind: 'frontmost' }, currentSignal())
  void pending.catch(() => {})
  await flush()
  const child = fake.children[0]!
  // A leader's exitCode may be set before its stdio has drained and close is emitted.
  child.exitCode = 0
  let closeSettled = false
  const closing = owner.close().then(() => { closeSettled = true })
  await flush()
  assert.equal(child.closeObserved, false, 'exitCode alone must not substitute for the close event')
  assert.equal(closeSettled, false, 'owner close must remain pending until actual close')
  assert.deepEqual(fake.signals.get(child.pid), [], 'a root with exitCode set must not receive a stale signal')
  child.finish(0)
  await assert.rejects(pending, /no longer current/)
  await closing
  fake.assertRetired(child, [])
})

test('application metadata, selected target and selected text share one helper owner', async t => {
  const app = { name: 'Fixture Editor', path: '/fixture/Editor.app', bundleId: 'com.example.editor' }
  const target = { pid: 101, startedAt: 1700000000123456, bundleId: 'com.example.editor', path: '/fixture/Editor.app' }
  const selectedText = '  Exact 李\nselection  '
  const requests: unknown[] = []
  const fake = fakeProcesses(t, child => {
    const input: Buffer[] = []
    child.stdin.on('data', chunk => input.push(Buffer.from(chunk)))
    child.stdin.on('finish', () => {
      const request = JSON.parse(Buffer.concat(input).toString('utf8')) as UserRaycastNativeSelectionRequest | { kind: string; path?: string }
      requests.push(request)
      const result = request.kind === 'selection-target' ? target : request.kind === 'selected-text' ? selectedText : app
      child.stdout.write(Buffer.from(JSON.stringify(result))); child.finish(0)
    })
  })
  const owner = fake.helper()
  const query = (request: Parameters<typeof owner.query>[0], signal: AbortSignal) => owner.query(request, signal)
  const applications = createUserRaycastApplicationReader({ helperPath: '/fixture/applications-helper', roots: () => [], platform: 'darwin', ownProcessId: 99, query })
  const selections = createUserRaycastSelectedTextReader({ helperPath: '/fixture/applications-helper', platform: 'darwin', ownProcessId: 99, query: query as (request: UserRaycastNativeSelectionRequest, signal: AbortSignal) => Promise<unknown> })
  await applications.capture()
  assert.deepEqual(await applications.application(app.path, () => true, currentSignal()), app)
  await selections.capture()
  assert.equal(await selections.forSession('view')({ kind: 'text' }, () => true, currentSignal()), selectedText)
  assert.deepEqual(requests, [
    { kind: 'frontmost' }, { kind: 'info', path: app.path },
    { kind: 'selection-target', excludeProcessId: 99 }, { kind: 'selected-text', target },
  ])
  await Promise.all([applications.close(), selections.close()])
  await owner.close()
  assert.equal(fake.children.length, 4)
  for (const child of fake.children) fake.assertRetired(child, [])
})
