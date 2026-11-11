import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { EventEmitter } from 'node:events'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import test from 'node:test'

const source = readFileSync(new URL('../scripts/raycast-owned-hud-observation.mjs', import.meta.url), 'utf8')
const body = source.match(/export async function observeOwnedHudWindow\([\s\S]*?\n\}/u)?.[0]
assert.ok(body, 'Observer export was not found')

const profile = '/private/tmp/raycast-packaged-desktop.noindex-AbC123/user-data'
const flag = '--tockteam-launcher-owned-hud-proof'
const key = Symbol.for('tockteam.owned-hud-proof')

function fixture({ captureError, representationScale = 2, bounds = { x: 436, y: 395, width: 640, height: 160 } } = {}) {
  let now = 10_000
  const sendCalls = []
  const sendResult = { sent: true }
  let launcherVisible = true
  const app = new EventEmitter()
  Object.assign(app, {
    isPackaged: true,
    isReady: () => true,
    getPath: name => { assert.equal(name, 'userData'); return profile },
    getAppPath: () => '/Applications/TockTeam.app/Contents/Resources/app.asar',
  })

  class Contents extends EventEmitter {
    constructor(url, id, isLauncher = false) {
      super()
      this.url = url
      this.id = id
      this.isLauncher = isLauncher
    }
    isDestroyed() { return false }
    getURL() { return this.url }
    capturePage() {
      if (captureError) return Promise.reject(captureError)
      const bytes = Buffer.alloc(33)
      Buffer.from('89504e470d0a1a0a', 'hex').copy(bytes)
      bytes.write('IHDR', 12, 'ascii')
      bytes.writeUInt32BE(1280, 16)
      bytes.writeUInt32BE(320, 20)
      return Promise.resolve({
        isEmpty: () => false,
        getScaleFactors: () => [representationScale],
        toPNG: options => { assert.deepEqual(options, { scaleFactor: representationScale }); return bytes },
      })
    }
    send(...args) {
      sendCalls.push({ receiver: this, args })
      if (this.isLauncher && args[0] === 'user-raycast:view' && args[1]?.type === 'outcome') launcherVisible = false
      return sendResult
    }
  }

  const launcherContents = new Contents('file:///Applications/TockTeam.app/Contents/Resources/app.asar/dist/launcher.html', 11, true)
  Object.defineProperty(launcherContents, 'send', { value: launcherContents.send, configurable: true, writable: true })
  const launcher = {
    id: 1, webContents: launcherContents,
    isDestroyed: () => false,
    isVisible: () => launcherVisible,
    isFocusable: () => false,
    isFocused: () => false,
  }
  const windows = [launcher]
  const BrowserWindow = {
    getAllWindows: () => windows,
    getFocusedWindow: () => null,
  }
  const electron = { app, BrowserWindow, screen: { getPrimaryDisplay: () => ({ id: 7, scaleFactor: 2, workArea: { x: 0, y: 0, width: 1512, height: 949 } }) } }
  const fakeProcess = {
    platform: 'darwin', type: 'browser', connected: true, pid: 99,
    execPath: '/Applications/TockTeam.app/Contents/MacOS/TockTeam Desktop',
    argv: ['electron', '--tockteam-launcher-installed-first-use-smoke', flag],
    env: {
      TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF: '1',
      TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF: '1',
      TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE: 'a'.repeat(64),
    },
    getBuiltinModule(name) {
      if (name === 'node:assert/strict') return assert
      if (name === 'node:module') return { createRequire: () => requested => { assert.equal(requested, 'electron'); return electron } }
      if (name === 'node:path') return { join }
      if (name === 'node:url') return { pathToFileURL }
      throw new Error(`Unexpected builtin module ${name}`)
    },
  }
  const observe = Function('process', 'Date', `${body.replace(/^export /u, '')}; return observeOwnedHudWindow;`)(fakeProcess, { now: () => now })
  const originalSend = launcherContents.send
  const originalDescriptor = { ...Object.getOwnPropertyDescriptor(launcherContents, 'send') }
  const makeHud = () => {
    const hudContents = new Contents('data:text/html;charset=utf-8,' + encodeURIComponent('<!doctype html><title>TockTeam HUD</title><div class="hud__title">Owned HUD Fixture</div><div role="status" aria-live="polite"></div><meta content="script-src &#39;none&#39;"><style>color-scheme:dark</style>'), 22)
    const showInactiveResult = { nativeShowReturn: true }
    let destroyed = false
    return Object.assign(new EventEmitter(), {
      id: 2, webContents: hudContents,
      showInactiveResult,
      isDestroyed: () => destroyed,
      isVisible: () => true,
      isFocusable: () => false,
      isFocused: () => false,
      isResizable: () => false,
      isAlwaysOnTop: () => true,
      getBounds: () => bounds,
      getContentBounds: () => bounds,
      showInactive(...args) {
        launcherVisible = false
        this.showInactiveCall = { receiver: this, args }
        return showInactiveResult
      },
      close() { destroyed = true; this.emit('closed') },
    })
  }
  const publishHud = hud => {
    windows.push(hud)
    app.emit('browser-window-created', {}, hud)
    launcherVisible = false
    hud.showInactive()
    hud.emit('show')
  }
  const outcome = (sessionId = 'session-1') => launcherContents.send('user-raycast:view', {
    extensionId: 'owned-hud-proof', type: 'outcome', eventId: 'run', sessionId, succeeded: true,
  }, 'extra-arg')
  const setNow = value => { now = value }
  const hooksRestored = () => {
    assert.deepEqual(Object.getOwnPropertyDescriptor(launcherContents, 'send'), originalDescriptor)
    assert.equal(app.listenerCount('browser-window-created'), 0)
    assert.equal(app[key], undefined)
  }
  return { observe, fakeProcess, app, launcherContents, originalSend, originalDescriptor, sendCalls, sendResult, outcome, makeHud, publishHud, setNow, hooksRestored }
}

test('owned HUD observation rejects invalid profile, flag, and nonce before hooks', async () => {
  for (const [label, mutate] of [
    ['profile', f => f.observe('/tmp/wrong/user-data', flag, 'arm')],
    ['flag', f => f.observe(profile, '--wrong-proof-flag', 'arm')],
    ['nonce', f => { f.fakeProcess.env.TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE = 'bad'; return f.observe(profile, flag, 'arm') }],
  ]) {
    const f = fixture()
    await assert.rejects(mutate(f), { name: 'AssertionError' }, label)
    assert.equal(f.app.listenerCount('browser-window-created'), 0)
    assert.equal(f.app[key], undefined)
    assert.deepEqual(Object.getOwnPropertyDescriptor(f.launcherContents, 'send'), f.originalDescriptor)
  }
})

test('owned HUD observation captures a synthetic show, observes outcome and natural close, then restores hooks', async () => {
  const f = fixture()
  const arm = await f.observe(profile, flag, 'arm')
  assert.equal(arm.shown, false)
  assert.notEqual(f.launcherContents.send, f.originalSend)
  assert.equal(f.app.listenerCount('browser-window-created'), 1)

  const hud = f.makeHud()
  f.publishHud(hud)
  await f.app[key].capture
  assert.equal(f.app[key].shown, true)
  assert.deepEqual(f.app[key].bounds, { x: 436, y: 395, width: 640, height: 160 })
  assert.deepEqual(f.app[key].bitmap && { width: f.app[key].bitmap.width, height: f.app[key].bitmap.height, scaleFactor: f.app[key].bitmap.scaleFactor },
    { width: 1280, height: 320, scaleFactor: 2 })

  const returnValue = f.outcome()
  assert.equal(returnValue, f.sendResult)
  assert.equal(f.sendCalls.length, 1)
  assert.equal(f.sendCalls[0].receiver, f.launcherContents)
  assert.deepEqual(f.sendCalls[0].args, ['user-raycast:view', {
    extensionId: 'owned-hud-proof', type: 'outcome', eventId: 'run', sessionId: 'session-1', succeeded: true,
  }, 'extra-arg'])
  assert.deepEqual(f.app[key].outcome, { eventId: 'run', succeeded: true, feedbackPending: false })

  f.setNow(12_000)
  hud.close()
  assert.equal(f.app[key].closed, true)
  const finish = await f.observe(profile, flag, 'finish')
  assert.equal(finish.readingMs, 2_000)
  assert.equal(finish.shown, true)
  assert.equal(finish.closed, true)
  assert.equal(finish.launcherHidden, true)
  assert.equal(finish.primaryDisplayId, 7)
  assert.deepEqual({ width: finish.bitmap.width, height: finish.bitmap.height, scaleFactor: finish.bitmap.scaleFactor }, { width: 1280, height: 320, scaleFactor: 2 })
  f.hooksRestored()
  assert.equal(hud.listenerCount('show'), 0)
  assert.equal(hud.listenerCount('closed'), 0)
})

test('owned HUD observation captures showInactive without a show event', async () => {
  const f = fixture()
  await f.observe(profile, flag, 'arm')
  const hud = f.makeHud()
  const originalShowInactive = hud.showInactive
  const originalDescriptor = Object.getOwnPropertyDescriptor(hud, 'showInactive')
  f.app.emit('browser-window-created', {}, hud)
  assert.equal(f.app[key].shown, false, 'An eventless native show has not happened yet')

  const token = 'native-show-return'
  const result = hud.showInactive(token, { activate: false })
  assert.equal(result, hud.showInactiveResult, 'The observer must preserve the native method return value')
  assert.equal(hud.showInactiveCall.receiver, hud, 'The observer must preserve the native method receiver')
  assert.deepEqual(hud.showInactiveCall.args, [token, { activate: false }], 'The observer must preserve native method arguments')
  await f.app[key].capture
  assert.equal(f.app[key].shown, true)
  assert.deepEqual({ width: f.app[key].bitmap.width, height: f.app[key].bitmap.height }, { width: 1280, height: 320 })

  f.outcome()
  f.setNow(12_000)
  hud.close()
  const finish = await f.observe(profile, flag, 'finish')
  assert.equal(finish.shown, true)
  assert.equal(finish.showCalls, 1)
  assert.equal(finish.showEvents, 0)
  assert.ok(finish.bitmap)
  assert.equal(hud.showInactive, originalShowInactive)
  assert.deepEqual(Object.getOwnPropertyDescriptor(hud, 'showInactive'), originalDescriptor)
  f.hooksRestored()
  assert.equal(hud.listenerCount('show'), 0)
  assert.equal(hud.listenerCount('closed'), 0)
})

test('owned HUD observation preserves native pixels when representation scale differs from display scale', async () => {
  const f = fixture({ representationScale: 1 })
  await f.observe(profile, flag, 'arm')
  const hud = f.makeHud()
  f.publishHud(hud)
  await f.app[key].capture
  f.outcome()
  f.setNow(12_000)
  hud.close()
  const finish = await f.observe(profile, flag, 'finish')
  assert.deepEqual([finish.bitmap.width, finish.bitmap.height, finish.bitmap.scaleFactor], [1280, 320, 2])
  f.hooksRestored()
})

test('owned HUD observation refuses capture failure and short reading while finish restores hooks', async t => {
  await t.test('capture failure', async () => {
    const f = fixture({ captureError: new Error('capture rejected') })
    await f.observe(profile, flag, 'arm')
    const hud = f.makeHud()
    f.publishHud(hud)
    await f.app[key].capture
    f.setNow(12_000)
    hud.close()
    await assert.rejects(f.observe(profile, flag, 'finish'), /capture rejected/u)
    f.hooksRestored()
    assert.equal(hud.listenerCount('show'), 0)
    assert.equal(hud.listenerCount('closed'), 0)
  })
  await t.test('short reading', async () => {
    const f = fixture()
    await f.observe(profile, flag, 'arm')
    const hud = f.makeHud()
    f.publishHud(hud)
    await f.app[key].capture
    f.outcome()
    f.setNow(11_949)
    hud.close()
    await assert.rejects(f.observe(profile, flag, 'finish'), /natural reading interval/u)
    f.hooksRestored()
    assert.equal(hud.listenerCount('show'), 0)
    assert.equal(hud.listenerCount('closed'), 0)
  })
})
