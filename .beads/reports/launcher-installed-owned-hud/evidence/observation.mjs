// Serialized only into the authenticated, private Main process owned by the packaged proof.
export async function observeOwnedHudWindow(userData, flag, stage) {
  const assert = process.getBuiltinModule('node:assert/strict')
  const { createRequire } = process.getBuiltinModule('node:module')
  const { join } = process.getBuiltinModule('node:path')
  const { pathToFileURL } = process.getBuiltinModule('node:url')
  const { app, BrowserWindow, screen } = createRequire(process.execPath)('electron')
  assert.equal(process.platform, 'darwin')
  assert.equal(process.type, 'browser')
  assert.equal(process.connected, true)
  assert.ok(app.isPackaged && app.isReady())
  assert.match(userData, /^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+\/user-data$/u)
  assert.equal(app.getPath('userData'), userData)
  assert.equal(flag, '--tockteam-launcher-owned-hud-proof')
  assert.equal(process.argv.filter(argument => argument === flag).length, 1)
  assert.ok(process.argv.includes('--tockteam-launcher-installed-first-use-smoke'))
  assert.equal(process.env.TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF, '1')
  assert.equal(process.env.TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF, '1')
  assert.match(process.env.TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE ?? '', /^[a-f0-9]{64}$/u)
  assert.ok(['arm', 'read', 'finish'].includes(stage))

  const key = Symbol.for('tockteam.owned-hud-proof')
  const url = pathToFileURL(join(app.getAppPath(), 'dist', 'launcher.html')).href
  const launchers = BrowserWindow.getAllWindows().filter(window => !window.isDestroyed()
    && !window.webContents.isDestroyed() && window.webContents.getURL() === url)
  assert.equal(launchers.length, 1)
  const [launcher] = launchers
  assert.equal(launcher.isFocusable(), false)
  assert.equal(launcher.isFocused(), false)
  const contents = launcher.webContents

  if (stage === 'arm') {
    assert.equal(app[key], undefined)
    assert.equal(launcher.isVisible(), true)
    const witness = {
      launcher, contents, ownSend: Object.getOwnPropertyDescriptor(contents, 'send'),
      shown: false, closed: false, outcome: null, sessionId: null, hud: null,
      shownAt: null, closedAt: null, bitmap: null, capture: null, failure: null,
      showCalls: 0, showEvents: 0,
    }
    const fail = error => { witness.failure ??= error.stack ?? String(error) }
    const send = contents.send
    witness.observeSend = function (channel, message, ...args) {
      const result = Reflect.apply(send, this, [channel, message, ...args])
      if (this === contents && channel === 'user-raycast:view' && message?.extensionId === 'owned-hud-proof') {
        try {
          assert.equal(typeof message.sessionId, 'string')
          assert.ok(message.sessionId.length > 0 && message.sessionId.length <= 128)
          witness.sessionId ??= message.sessionId
          assert.equal(message.sessionId, witness.sessionId)
          if (message.type === 'outcome' && message.eventId === 'run') {
            assert.equal(witness.outcome, null)
            witness.outcome = { eventId: 'run', succeeded: message.succeeded, feedbackPending: message.feedbackPending === true }
          }
        } catch (error) { fail(error) }
      }
      return result
    }
    witness.onCreated = (_event, window) => {
      const observeShown = () => {
        if (window.isDestroyed() || !window.isVisible() || !window.webContents.getURL().startsWith('data:text/html;charset=utf-8,')) return
        if (witness.hud === window) return
        try {
          assert.equal(witness.hud, null, 'Only one native HUD may be created')
          const document = decodeURIComponent(window.webContents.getURL().slice('data:text/html;charset=utf-8,'.length))
          assert.ok(document.includes('<title>TockTeam HUD</title>'))
          assert.ok(document.includes('<div class="hud__title">Owned HUD Fixture</div>'))
          assert.ok(document.includes('role="status" aria-live="polite"'))
          assert.ok(document.includes("script-src &#39;none&#39;"))
          assert.ok(document.includes('color-scheme:dark'))
          assert.ok(!document.includes('data-tockteam-skin'))
          assert.equal(window.isFocusable(), false)
          assert.equal(window.isFocused(), false)
          assert.equal(window.isResizable(), false)
          assert.equal(window.isAlwaysOnTop(), true)
          assert.equal(BrowserWindow.getFocusedWindow(), null)
          const display = screen.getPrimaryDisplay(), area = display.workArea
          const bounds = window.getBounds()
          assert.deepEqual(bounds, { x: Math.round(area.x + (area.width - 640) / 2), y: Math.round(area.y + (area.height - 160) / 2), width: 640, height: 160 })
          assert.deepEqual(window.getContentBounds(), bounds)
          witness.hud = window
          witness.windowId = window.id
          witness.webContentsId = window.webContents.id
          witness.shown = true
          witness.shownAt = Date.now()
          witness.bounds = bounds
          witness.primaryDisplayId = display.id
          witness.scaleFactor = display.scaleFactor
          witness.capture = window.webContents.capturePage().then(image => {
            assert.equal(window.isDestroyed(), false, 'Native HUD disappeared during capture')
            assert.equal(window.isVisible(), true)
            assert.equal(image.isEmpty(), false)
            const representations = image.getScaleFactors()
            assert.ok(representations.length > 0 && representations.length <= 8
              && representations.every(value => Number.isFinite(value) && value > 0 && value <= 4))
            const bytes = image.toPNG({ scaleFactor: Math.max(...representations) })
            assert.ok(bytes.length >= 33 && bytes.length <= 1024 * 1024)
            assert.equal(bytes.subarray(0, 8).toString('hex'), '89504e470d0a1a0a')
            assert.equal(bytes.toString('ascii', 12, 16), 'IHDR')
            const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20)
            assert.equal(width, Math.round(640 * display.scaleFactor))
            assert.equal(height, Math.round(160 * display.scaleFactor))
            assert.equal(launcher.isVisible(), false)
            witness.bitmap = { base64: bytes.toString('base64'), width, height, scaleFactor: display.scaleFactor, bounds }
          }).catch(fail)
          window.once('closed', witness.onClosed)
        } catch (error) { fail(error) }
      }
      const ownShowInactive = Object.getOwnPropertyDescriptor(window, 'showInactive')
      const showInactive = window.showInactive
      const observeShowInactive = function (...args) {
        const result = Reflect.apply(showInactive, this, args)
        if (this === window) { witness.showCalls++; observeShown() }
        return result
      }
      const onShow = () => { witness.showEvents++ }
      witness.newWindows.push({ window, onShow, ownShowInactive, observeShowInactive })
      Object.defineProperty(window, 'showInactive', { value: observeShowInactive, configurable: true })
      window.on('show', onShow)
    }
    witness.onClosed = () => { witness.closed = true; witness.closedAt = Date.now() }
    witness.newWindows = []
    Object.defineProperty(app, key, { value: witness, configurable: true })
    Object.defineProperty(contents, 'send', { value: witness.observeSend, configurable: true })
    app.on('browser-window-created', witness.onCreated)
  }
  const witness = app[key]
  assert.equal(witness?.launcher, launcher)
  assert.equal(witness.contents, contents)
  if (stage === 'finish') {
    // Restore observation hooks before evaluating the final receipt, including failed captures.
    assert.equal(contents.send, witness.observeSend)
    if (witness.ownSend) Object.defineProperty(contents, 'send', witness.ownSend)
    else delete contents.send
    app.removeListener('browser-window-created', witness.onCreated)
    for (const { window, onShow, ownShowInactive, observeShowInactive } of witness.newWindows) {
      assert.equal(window.showInactive, observeShowInactive)
      if (ownShowInactive) Object.defineProperty(window, 'showInactive', ownShowInactive)
      else delete window.showInactive
      window.removeListener('show', onShow)
      window.removeListener('closed', witness.onClosed)
    }
    delete app[key]
    await witness.capture
  }
  assert.equal(witness.failure, null)
  const readingMs = witness.closedAt === null || witness.shownAt === null ? null : witness.closedAt - witness.shownAt
  if (stage === 'finish') {
    assert.equal(witness.shown, true)
    assert.equal(witness.closed, true)
    assert.equal(witness.hud.isDestroyed(), true)
    assert.equal(witness.outcome?.succeeded, true)
    assert.equal(witness.outcome?.eventId, 'run')
    assert.ok(readingMs >= 1950 && readingMs < 10000, 'The native HUD must complete its natural reading interval')
    assert.equal(launcher.isVisible(), false)
    assert.ok(witness.bitmap)
  }
  return {
    succeeded: true, pid: process.pid, executable: process.execPath,
    shown: witness.shown, closed: witness.closed, outcome: witness.outcome,
    windowId: witness.windowId ?? null, webContentsId: witness.webContentsId ?? null,
    readingMs, launcherHidden: !launcher.isVisible(),
    showCalls: witness.showCalls, showEvents: witness.showEvents,
    ...(stage === 'finish' ? { bitmap: witness.bitmap, primaryDisplayId: witness.primaryDisplayId } : {}),
  }
}
