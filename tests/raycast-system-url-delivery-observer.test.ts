import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { createContext, runInContext } from 'node:vm'
import test from 'node:test'
import { observePackagedSystemUrl } from '../scripts/raycast-system-url-delivery-proof.mjs'
import { LAUNCHER_COLD_COMMAND_LINK_FIXTURE } from '../src/launcher-proof-mode.ts'

const flag = '--tockteam-launcher-open-url-command-link-proof'
const executable = '/private/owned/TockTeam Desktop.app/Contents/MacOS/TockTeam Desktop'
const request = Object.freeze({ flag, url: LAUNCHER_COLD_COMMAND_LINK_FIXTURE.url,
  nonce: 'a'.repeat(64), pid: 4001, executable })
type Operation = 'arm' | 'read' | 'dispose'
type ObserverRequest = { flag: string; url: string; nonce: string; pid: number; executable: string }

type App = EventEmitter & { isPackaged: boolean; isReady(): boolean }
type ProcessOverrides = {
  platform?: string
  type?: string
  electron?: string
  argv?: string[]
  pid?: number
  execPath?: string
  isPackaged?: boolean
  ready?: boolean
  listeners?: number
}

function harness(overrides: ProcessOverrides = {}) {
  const app = Object.assign(new EventEmitter(), {
    isPackaged: overrides.isPackaged ?? true,
    isReady: () => overrides.ready ?? true,
  }) as App
  const originalListener = (_event: unknown, _url: unknown): void => {}
  for (let i = 0; i < (overrides.listeners ?? 1); i++) app.on('open-url', originalListener)

  const electron = Object.freeze({ app })
  const moduleApi = Object.freeze({
    createRequire: (_from: string | URL) => (specifier: string) => {
      assert.equal(specifier, 'electron')
      return electron
    },
  })
  const fakeProcess = {
    platform: overrides.platform ?? 'darwin',
    type: overrides.type ?? 'browser',
    versions: { electron: overrides.electron ?? '42.0.0' },
    argv: overrides.argv ?? ['TockTeam Desktop', flag],
    pid: overrides.pid ?? 4001,
    execPath: overrides.execPath ?? executable,
    getBuiltinModule(name: string) {
      if (name === 'node:assert/strict') return assert
      if (name === 'node:module') return moduleApi
      throw new Error(`Unexpected builtin requested: ${name}`)
    },
  }
  const serialized = observePackagedSystemUrl.toString()
  const context = createContext({ process: fakeProcess, operation: 'arm', request: request as ObserverRequest })
  function invoke(operation: Operation, actualRequest: ObserverRequest = request): Record<string, unknown> {
    context.operation = operation
    context.request = actualRequest
    const value = runInContext(`(${serialized})(operation, request)`, context, { timeout: 1000 })
    return JSON.parse(JSON.stringify(value)) as Record<string, unknown>
  }
  return { app, originalListener, invoke }
}

function snapshot(h: ReturnType<typeof harness>): Record<string, unknown> {
  return h.invoke('read')
}

test('arm validates the exact packaged Main owner and only attaches an observer', () => {
  const h = harness()
  assert.equal(h.app.listenerCount('open-url'), 1)
  const result = h.invoke('arm')
  assert.deepEqual(result, {
    succeeded: true,
    pid: 4001, executable, url: request.url, nonce: request.nonce,
    armed: true, matchingEvents: 0, unexpectedEvents: 0, overflow: false,
  })
  assert.equal(h.app.listenerCount('open-url'), 2)
  assert.equal(h.app.listeners('open-url')[0], h.originalListener)
  assert.equal(snapshot(h).matchingEvents, 0, 'arming must not synthesize a delivery')
})

test('read counts the exact fixture event and never returns an unexpected URL', () => {
  const h = harness()
  h.invoke('arm')
  h.app.emit('open-url', {}, request.url)
  const exact = snapshot(h)
  assert.equal(exact.matchingEvents, 1)
  assert.equal(exact.unexpectedEvents, 0)

  const privateUnexpectedUrl = 'tockteam://private-unexpected-host/secret?token=never-retain'
  h.app.emit('open-url', {}, privateUnexpectedUrl)
  const afterUnexpected = snapshot(h)
  assert.equal(afterUnexpected.matchingEvents, 1)
  assert.equal(afterUnexpected.unexpectedEvents, 1)
  assert.equal(JSON.stringify(afterUnexpected).includes(privateUnexpectedUrl), false)
})

test('duplicate fixture deliveries remain distinguishable and counters cap with overflow', () => {
  const h = harness()
  h.invoke('arm')
  h.app.emit('open-url', {}, request.url)
  h.app.emit('open-url', {}, request.url)
  assert.equal(snapshot(h).matchingEvents, 2, 'two matching deliveries must not look like one')
  h.app.emit('open-url', {}, request.url)

  h.app.emit('open-url', {}, 'tockteam://unexpected.invalid/one')
  h.app.emit('open-url', {}, 'tockteam://unexpected.invalid/two')
  h.app.emit('open-url', {}, 'tockteam://unexpected.invalid/three')
  const result = snapshot(h)
  assert.equal(result.matchingEvents, 2)
  assert.equal(result.unexpectedEvents, 2)
  assert.equal(result.overflow, true)
  assert.equal(JSON.stringify(result).includes('unexpected.invalid'), false)
})

test('dispose removes only the captured observer and permits a fresh arm', () => {
  const h = harness()
  h.invoke('arm')
  h.app.emit('open-url', {}, request.url)
  const disposed = h.invoke('dispose')
  assert.equal(disposed.armed, false)
  assert.equal(disposed.matchingEvents, 1)
  assert.deepEqual(h.app.listeners('open-url'), [h.originalListener])

  assert.equal(h.invoke('arm').armed, true)
  assert.equal(h.app.listenerCount('open-url'), 2)
  h.app.emit('open-url', {}, request.url)
  assert.equal(snapshot(h).matchingEvents, 1, 're-arm starts a new observation window')
})

test('invalid owner contexts and requests fail before attaching any listener', () => {
  const badRequests: ObserverRequest[] = [
    { ...request, nonce: 'A'.repeat(64) },
    { ...request, pid: 4002 },
    { ...request, executable: '/private/other/TockTeam Desktop' },
    { ...request, url: request.url + '&extra=1' },
    { ...request, flag: '--tockteam-launcher-cold-command-link-proof' },
  ]
  for (const actualRequest of badRequests) {
    const h = harness()
    assert.throws(() => h.invoke('arm', actualRequest))
    assert.deepEqual(h.app.listeners('open-url'), [h.originalListener])
  }
  const badContexts: ProcessOverrides[] = [
    { platform: 'win32' }, { type: 'utility' }, { electron: '41.0.0' },
    { isPackaged: false }, { ready: false }, { argv: ['TockTeam Desktop'] },
    { listeners: 0 }, { listeners: 2 },
  ]
  for (const overrides of badContexts) {
    const h = harness(overrides)
    const before = h.app.listeners('open-url')
    assert.throws(() => h.invoke('arm'))
    assert.deepEqual(h.app.listeners('open-url'), before)
  }
})

test('a second arm cannot overwrite state, and another owner cannot read or dispose it', () => {
  const h = harness()
  h.invoke('arm')
  h.app.emit('open-url', {}, request.url)
  const observer = h.app.listeners('open-url')[1]
  assert.throws(() => h.invoke('arm'))
  assert.equal(h.app.listeners('open-url')[1], observer)
  assert.equal(snapshot(h).matchingEvents, 1)

  const staleOwner = { ...request, pid: 4002 }
  assert.throws(() => h.invoke('read', staleOwner))
  assert.throws(() => h.invoke('dispose', staleOwner))
  assert.equal(h.app.listenerCount('open-url'), 2)
  assert.equal(snapshot(h).matchingEvents, 1)
})
