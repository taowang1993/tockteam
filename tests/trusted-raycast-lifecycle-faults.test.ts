import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createTrustedRaycastMutex } from '../src/trusted-raycast-mutex.ts'

test('mandatory main teardown never competes for bounded mutation queue admission', () => {
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8')
  assert.doesNotMatch(main, /trustedRaycastMutex\(async \(\) => await trustedRaycast\?\.(?:closeOwner|close|stop)\(/u)
})
import { spawnOwnedChild as spawn, stopOwnedChild, hasOwnedChildRetired } from '../src/user-raycast-process.ts'

test('Translate group cleanup stops captured descendants after their leader closes', { skip: process.platform === 'win32', timeout: 10000 }, async () => {
  const child = spawn(process.execPath, ['-e', `
    const {spawn}=require('node:child_process')
    process.on('SIGTERM',()=>process.exit(0))
    const descendant=spawn(process.execPath,['-e','process.on("SIGTERM",()=>{});process.send("ready");setInterval(()=>{},1000)'],{stdio:['ignore','ignore','ignore','ipc']})
    descendant.once('message',message=>{if(message==='ready')process.send('ready')})
  `], { detached: true, stdio: ['ignore', 'ignore', 'pipe', 'ipc'] })
  let readyTimer: NodeJS.Timeout | undefined
  const stderr: Buffer[] = []
  child.stderr?.on('data', data => stderr.push(data))
  const closed = new Promise<{ code: number | null; signal: NodeJS.Signals | null }>((resolve, reject) => {
    child.once('error', reject)
    child.once('close', (code, signal) => resolve({ code, signal }))
  })
  closed.catch(() => {})
  try {
    await new Promise<void>((resolve, reject) => {
      child.once('error', reject)
      child.once('message', message => { try { assert.equal(message, 'ready'); resolve() } catch (error) { reject(error) } })
      readyTimer = setTimeout(() => reject(Error('Owned descendant did not become ready: ' + Buffer.concat(stderr).toString().slice(0, 1024))), 1500)
    })
    clearTimeout(readyTimer)
    // Keep the leader alive until cleanup captures its ready descendant.
    await stopOwnedChild(child, 100, true)
    assert.deepEqual(await closed, { code: 0, signal: null })
    assert.equal(hasOwnedChildRetired(child, { group: true }), true)
  } finally {
    clearTimeout(readyTimer)
    await stopOwnedChild(child, 100, true)
    assert.equal(hasOwnedChildRetired(child, { group: true }), true)
  }
})

test('intentional owner close tears down silently instead of rendering an internal lifecycle error', { skip: process.platform === 'win32' ? 'POSIX trusted-child integration is unsupported on Windows' : false, timeout: 5000 }, async () => {
  const { TrustedRaycastManager } = await import('../src/trusted-raycast-manager.ts')
  const { mkdtempSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const workspace = mkdtempSync(join(tmpdir(), 'raycast-owner-close-'))
  const child = spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { detached: true })
  const owner = { webContentsId: 1 }
  const messages: unknown[] = []
  const manager = new TrustedRaycastManager({ runtimeDir: '/unused', nodePath: process.execPath, onMessage: (_owner, message) => messages.push(message) })
  Reflect.set(manager, 'session', { child, owner, input: { extensionId: 'google-translate' as const, sessionId: 's', generation: 'g', command: 'translate', preferences: {} }, workspace, revision: 0, querySequence: 0, eventId: '', actions: new Map(), fields: new Map(), reject() {} })
  const mutex = createTrustedRaycastMutex()
  let release!: () => void
  const blocked = new Promise<void>(resolve => { release = resolve })
  const first = mutex(() => blocked)
  const second = mutex(() => blocked)
  try {
    await assert.rejects(mutex(() => undefined), /busy/)
    const closing = manager.closeOwner(owner)
    assert.equal(manager.active, false, 'owner input is revoked before the queue drains')
    await Promise.all([closing, manager.closeOwner(owner)])
    assert.deepEqual(messages, [])
  } finally { release(); await Promise.all([first, second]); await stopOwnedChild(child, 30, true); rmSync(workspace, { recursive: true, force: true }) }
})

test('failed termination retains workspace and child ownership, revokes input, and permits close retry', { skip: process.platform === 'win32' ? 'POSIX trusted-child integration is unsupported on Windows' : false, timeout: 15000 }, async t => {
  const { TrustedRaycastManager } = await import('../src/trusted-raycast-manager.ts')
  const { mkdtempSync, existsSync, rmSync } = await import('node:fs')
  const { tmpdir } = await import('node:os')
  const { join } = await import('node:path')
  const workspace = mkdtempSync(join(tmpdir(), 'raycast-stop-fault-'))
  const child = spawn(process.execPath, ['-e', 'setInterval(()=>{},1000)'], { detached: true })
  const owner = { webContentsId: 1 }
  const input = { extensionId: 'google-translate' as const, sessionId: 's', generation: 'g', command: 'translate' as const, preferences: {} }
  const manager = new TrustedRaycastManager({ runtimeDir: '/unused', nodePath: process.execPath, onMessage() {} })
  // Seed only the owned-process boundary; no fixture is admitted as an extension.
  Reflect.set(manager, 'session', { child, owner, input, workspace, revision: 0, eventId: 'e', reject() {} })
  const kill = child.kill.bind(child)
  let deny = true
  t.mock.method(child, 'kill', (signal?: NodeJS.Signals | number) => {
    if (signal === 'SIGTERM' && deny) throw new Error('injected termination failure')
    return kill(signal)
  })
  try {
    await assert.rejects(manager.closeOwner(owner), (error: unknown) => {
      assert.ok(error instanceof AggregateError)
      assert.equal(error.message, 'Trusted command cleanup did not finish')
      assert.ok(error.errors.some(cause => cause instanceof Error && cause.message === 'injected termination failure'))
      return true
    })
    assert.equal(hasOwnedChildRetired(child, { group: true }), false, 'An interrupted cleanup must not publish retirement')
    assert.equal(existsSync(workspace), true)
    await assert.rejects(manager.start(owner, input), /busy/)
    assert.throws(() => manager.send(owner, { extensionId: 'google-translate' as const, sessionId: 's', generation: 'g', revision: 0, eventId: 'e', kind: 'searchChanged', value: 'latest' }), /stale/)
    deny = false
    await manager.closeOwner(owner)
    assert.equal(existsSync(workspace), false)
    assert.equal(manager.active, false)
    assert.equal(hasOwnedChildRetired(child, { group: true }), true)
  } finally { deny = false; await stopOwnedChild(child, 30, true); rmSync(workspace, { recursive: true, force: true }) }
})
