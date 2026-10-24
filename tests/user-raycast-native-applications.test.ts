import assert from 'node:assert/strict'
import { test } from 'node:test'
import childProcess from 'node:child_process'
import { EventEmitter } from 'node:events'
import { syncBuiltinESMExports } from 'node:module'
import { PassThrough, Writable } from 'node:stream'
import { createUserRaycastApplicationReader, type NativeApplicationRequest } from '../src/user-raycast-applications.ts'

const app = { name: 'Fixture', path: '/fixture/Fixture.app', bundleId: 'com.example.fixture' }
const options = { helperPath: '/fixture/applications-helper', roots: () => ['/fixture'], platform: 'darwin' as const, ownProcessId: 42 }

test('Desktop application reads use the fixed native query and return fresh application data', async t => {
  const requests: NativeApplicationRequest[] = [], supplied = [{ ...app }]
  const reader = createUserRaycastApplicationReader({ ...options, query: async request => { requests.push(request); return supplied } })
  t.after(() => reader.close())
  const read = reader.forSession('view'), signal = new AbortController().signal
  const result = await read({ kind: 'all' }, () => true, signal).catch(error => ({ error: error.message }))
  assert.deepEqual(result, [app])
  assert.notEqual(result, supplied)
  assert.deepEqual(requests, [{ kind: 'all', roots: ['/fixture'] }])
})

test('suitability and defaults keep private paths; frontmost fallback excludes the launcher process', async t => {
  const requests: NativeApplicationRequest[] = []
  const reader = createUserRaycastApplicationReader({ ...options, query: async request => { requests.push(request); return request.kind === 'suitable' ? [app] : app } })
  t.after(() => reader.close())
  const read = reader.forSession('view'), signal = new AbortController().signal
  assert.deepEqual(await read({ kind: 'suitable', path: '/fixture/Document.txt' }, () => true, signal), [app])
  assert.deepEqual(await read({ kind: 'default', path: '/fixture/Document.txt' }, () => true, signal), app)
  assert.deepEqual(await read({ kind: 'frontmost' }, () => true, signal), app)
  assert.deepEqual(requests, [{ kind: 'suitable', path: '/fixture/Document.txt' }, { kind: 'default', path: '/fixture/Document.txt' }, { kind: 'frontmost', excludeProcessId: 42 }])
})

test('retired owners, aborted reads and unsupported platforms never query applications', async t => {
  let queries = 0
  const query = async () => { queries++; return [app] }
  const reader = createUserRaycastApplicationReader({ ...options, query })
  t.after(() => reader.close())
  const signal = new AbortController(), read = reader.forSession('view')
  await assert.rejects(read({ kind: 'all' }, () => false, signal.signal), /no longer current/)
  signal.abort(); await assert.rejects(read({ kind: 'all' }, () => true, signal.signal), /no longer current/)
  for (const platform of ['linux', 'win32'] as const) {
    const other = createUserRaycastApplicationReader({ ...options, platform, query }); t.after(() => other.close())
    await assert.rejects(other.forSession('view')({ kind: 'all' }, () => true, new AbortController().signal), /unsupported/)
  }
  assert.equal(queries, 0)
})

test('native failures cannot expose private diagnostics and retired results never escape', async t => {
  let current = true, release: ((value: unknown) => void) | undefined
  const reader = createUserRaycastApplicationReader({ ...options, query: () => new Promise(resolve => { release = resolve }) })
  t.after(() => reader.close())
  const pending = reader.forSession('view')({ kind: 'all' }, () => current, new AbortController().signal)
  const settled = pending.then(() => 'Unexpected Success', error => String(error.message))
  await Promise.resolve(); current = false; release!([app])
  assert.match(await settled, /no longer current/)
  const refused = createUserRaycastApplicationReader({ ...options, query: async () => { throw Error('Private /Users/example/application path') } }); t.after(() => refused.close())
  await assert.rejects(refused.forSession('view')({ kind: 'all' }, () => true, new AbortController().signal), /^Error: Application lookup was not accepted$/)
})

test('each command keeps its captured app while background menus use the current app', async t => {
  let frontmost = { ...app }, queries = 0
  const reader = createUserRaycastApplicationReader({ ...options, query: async () => { queries++; return frontmost } })
  t.after(() => reader.close())
  await reader.capture()
  const original = reader.forSession('view')
  frontmost = { ...app, name: 'Second', path: '/fixture/Second.app' }
  await reader.capture()
  const second = reader.forSession('no-view'), signal = new AbortController().signal
  const count = queries
  assert.deepEqual(await original({ kind: 'frontmost' }, () => true, signal), app)
  assert.deepEqual(await second({ kind: 'frontmost' }, () => true, signal), frontmost)
  assert.equal(queries, count)
  frontmost = { ...app, name: 'Current', path: '/fixture/Current.app' }
  assert.deepEqual(await reader.forSession('menu-bar')({ kind: 'frontmost' }, () => true, signal), frontmost)
  assert.equal(queries, count + 1)
})

test('invalid or mutable folder configuration cannot change an admitted query', async t => {
  let queries = 0, reads = 0
  const getter = ['/fixture']; Object.defineProperty(getter, '0', { get() { reads++; return '/fixture' } })
  for (const roots of [getter, ['/fixture/..'], ['/fixture/'], Array(17).fill('/fixture'), ['/fixture', 1]]) {
    const reader = createUserRaycastApplicationReader({ ...options, roots: () => roots, query: async () => { queries++; return [] } }); t.after(() => reader.close())
    await assert.rejects(reader.forSession('view')({ kind: 'all' }, () => true, new AbortController().signal), /Invalid application search folders/)
  }
  assert.equal(queries, 0); assert.equal(reads, 0)
  const roots = ['/fixture'], requests: NativeApplicationRequest[] = []
  const reader = createUserRaycastApplicationReader({ ...options, roots: () => roots, query: async request => { requests.push(request); return [] } }); t.after(() => reader.close())
  const pending = reader.forSession('view')({ kind: 'all' }, () => true, new AbortController().signal)
  roots.push('/other'); await pending
  assert.deepEqual(requests, [{ kind: 'all', roots: ['/fixture'] }])
  assert.equal(Object.isFrozen((requests[0] as { roots: readonly string[] }).roots), true)
})

test('owner loss while collecting folders prevents native dispatch', async t => {
  let current = true, queries = 0
  const reader = createUserRaycastApplicationReader({ ...options, roots: () => { current = false; return ['/fixture'] }, query: async () => { queries++; return [] } }); t.after(() => reader.close())
  await assert.rejects(reader.forSession('view')({ kind: 'all' }, () => current, new AbortController().signal), /no longer current/)
  assert.equal(queries, 0)
})

test('a failed new capture cannot reuse the previous opening’s target', async t => {
  let capturing = true
  const fallback = { ...app, name: 'Fallback', path: '/fixture/Fallback.app' }
  const reader = createUserRaycastApplicationReader({ ...options, query: async request => {
    if ('excludeProcessId' in request) return fallback
    if (capturing) return app
    throw Error('Private capture failure')
  } }); t.after(() => reader.close())
  await reader.capture(); const original = reader.forSession('view')
  capturing = false; await reader.capture()
  const signal = new AbortController().signal
  assert.deepEqual(await reader.forSession('view')({ kind: 'frontmost' }, () => true, signal), fallback)
  assert.deepEqual(await original({ kind: 'frontmost' }, () => true, signal), app)
})

test('clearing an opening aborts its capture and discards its late application', async t => {
  let release!: (value: unknown) => void, captureSignal!: AbortSignal
  const fallback = { ...app, name: 'Current', path: '/fixture/Current.app' }
  const reader = createUserRaycastApplicationReader({ ...options, query: (request, signal) => {
    if ('excludeProcessId' in request) return Promise.resolve(fallback)
    captureSignal = signal; return new Promise(resolve => { release = resolve })
  } }); t.after(() => reader.close())
  const capturing = reader.capture(); await Promise.resolve()
  reader.clear(); assert.equal(captureSignal.aborted, true)
  release(app); await capturing
  assert.deepEqual(await reader.forSession('view')({ kind: 'frontmost' }, () => true, new AbortController().signal), fallback)
})

test('overlapping openings keep the newest captured application even if the old query finishes last', async t => {
  let first = true, release!: (value: unknown) => void, oldSignal!: AbortSignal
  const newest = { ...app, name: 'Newest', path: '/fixture/Newest.app' }
  const reader = createUserRaycastApplicationReader({ ...options, query: (_request, signal) => {
    if (!first) return Promise.resolve(newest)
    first = false; oldSignal = signal; return new Promise(resolve => { release = resolve })
  } }); t.after(() => reader.close())
  const old = reader.capture(); await Promise.resolve()
  await reader.capture(); assert.equal(oldSignal.aborted, true)
  release(app); await old
  assert.deepEqual(await reader.forSession('no-view')({ kind: 'frontmost' }, () => true, new AbortController().signal), newest)
})

test('closing aborts and drains pending native reads without publishing late results', async () => {
  let release!: (value: unknown) => void, nativeSignal!: AbortSignal, drained = false
  const reader = createUserRaycastApplicationReader({ ...options, query: (_request, signal) => {
    nativeSignal = signal; return new Promise(resolve => { release = resolve })
  } })
  const pending = assert.rejects(reader.forSession('view')({ kind: 'all' }, () => true, new AbortController().signal), /closed/)
  await Promise.resolve()
  const closing = reader.close().then(() => { drained = true })
  assert.equal(nativeSignal.aborted, true); assert.equal(drained, false)
  release([app]); await pending; await closing
  assert.equal(drained, true)
  await assert.rejects(reader.forSession('view')({ kind: 'all' }, () => true, new AbortController().signal), /closed/)
})

test('the fixed helper pipe works with stream-based process instrumentation', async t => {
  const originalSpawn = childProcess.spawn
  let input = '', calls = 0, childSignal: AbortSignal | undefined
  const stdout = new PassThrough(), stderr = new PassThrough()
  let child: EventEmitter & { stdin: Writable; stdout: PassThrough; stderr: PassThrough; pid: undefined; exitCode: number; signalCode: null }
  const stdin = new Writable({
    write(chunk, _encoding, done) { input += String(chunk); done() },
    final(done) { queueMicrotask(() => { stdout.end(JSON.stringify([app])); stderr.end(); child.emit('close', 0, null) }); done() },
  })
  child = Object.assign(new EventEmitter(), { stdin, stdout, stderr, pid: undefined, exitCode: 0, signalCode: null })
  childProcess.spawn = ((file: string, args: string[], settings: { shell: boolean; detached: boolean; signal: AbortSignal; stdio: string[] }) => {
    assert.equal(file, options.helperPath); assert.deepEqual(args, []); assert.equal(settings.shell, false); assert.equal(settings.detached, true)
    assert.deepEqual(settings.stdio, ['pipe', 'pipe', 'pipe']); assert.ok(settings.signal instanceof AbortSignal); assert.equal(settings.signal.aborted, false)
    calls++; childSignal = settings.signal; return child
  }) as unknown as typeof childProcess.spawn
  syncBuiltinESMExports()
  let reader: ReturnType<typeof createUserRaycastApplicationReader> | undefined
  t.after(async () => {
    try { await reader?.close() }
    finally {
      childProcess.spawn = originalSpawn; syncBuiltinESMExports()
      stdin.destroy(); stdout.destroy(); stderr.destroy()
    }
  })
  const fresh = await import(new URL('../src/user-raycast-applications.ts?stream-instrumentation', import.meta.url).href) as typeof import('../src/user-raycast-applications.ts')
  reader = fresh.createUserRaycastApplicationReader(options)
  const result = await reader.forSession('view')({ kind: 'all' }, () => true, new AbortController().signal)
  assert.deepEqual(result, [app]); assert.equal(calls, 1)
  assert.ok(childSignal instanceof AbortSignal); assert.equal(childSignal.aborted, false)
  assert.deepEqual(JSON.parse(input), { kind: 'all', roots: ['/fixture'] })
})
