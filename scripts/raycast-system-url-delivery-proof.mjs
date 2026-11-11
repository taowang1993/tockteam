// Serialized into the authenticated Main inspector. This function only observes;
// the native sender and its process ownership remain outside Electron.
export function observePackagedSystemUrl(operation, request) {
  const assert = process.getBuiltinModule('node:assert/strict')
  assert.ok(['arm', 'read', 'dispose'].includes(operation), 'Unknown URL observation operation')
  assert.ok(process.platform === 'darwin' && process.type === 'browser'
    && /^42\./u.test(process.versions.electron ?? ''), 'Requires the pinned macOS Electron Main')
  assert.ok(request && typeof request === 'object' && !Array.isArray(request), 'Missing observation owner')
  assert.deepEqual(Object.keys(request).sort(), ['executable', 'flag', 'nonce', 'pid', 'url'])
  assert.equal(request.flag, '--tockteam-launcher-open-url-command-link-proof')
  assert.equal(request.url, 'tockteam://extensions/Fixture%20Author/command-owner-proof/target?arguments=%7B%22query%22%3A%22%20%20Target%20%E6%9D%8E%20%20%22%7D&fallbackText=Fallback%20%E6%96%87&launchType=background')
  assert.match(request.nonce, /^[a-f0-9]{64}$/u)
  assert.equal(request.pid, process.pid, 'Receiver process changed')
  assert.equal(request.executable, process.execPath, 'Receiver executable changed')
  assert.ok(process.argv.includes(request.flag), 'Requires the existing exact-URL proof receiver')
  const { app } = process.getBuiltinModule('node:module').createRequire(process.execPath)('electron')
  assert.ok(app.isPackaged && app.isReady(), 'Receiver must be packaged and ready')
  const key = Symbol.for('tockteam.launcher.system-url-observer.v1')
  const snapshot = (state, armed) => ({
    pid: state.pid, executable: state.executable, url: state.url, nonce: state.nonce,
    armed, matchingEvents: state.matchingEvents, unexpectedEvents: state.unexpectedEvents,
    overflow: state.overflow,
  })

  if (operation === 'arm') {
    assert.ok(!Object.hasOwn(globalThis, key), 'An observation is already owned')
    assert.equal(app.listenerCount('open-url'), 1, 'Require the one existing product receiver')
    const state = {
      pid: request.pid, executable: request.executable, url: request.url, nonce: request.nonce,
      matchingEvents: 0, unexpectedEvents: 0, overflow: false,
    }
    const listener = (_event, url) => {
      const counter = url === state.url ? 'matchingEvents' : 'unexpectedEvents'
      if (state[counter] < 2) state[counter]++
      else state.overflow = true
    }
    Object.defineProperty(state, 'listener', { value: listener })
    Object.defineProperty(globalThis, key, { value: state, configurable: true })
    try { app.on('open-url', listener) }
    catch (error) {
      app.removeListener('open-url', listener)
      delete globalThis[key]
      throw error
    }
    return snapshot(state, true)
  }

  const state = globalThis[key]
  assert.ok(state && state.nonce === request.nonce && state.pid === request.pid
    && state.executable === request.executable && state.url === request.url, 'Observation owner changed')
  assert.ok(app.listeners('open-url').includes(state.listener), 'Owned observation listener is absent')
  if (operation === 'dispose') {
    app.removeListener('open-url', state.listener)
    delete globalThis[key]
  }
  return snapshot(state, operation !== 'dispose')
}
