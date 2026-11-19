export const SELECTED_TEXT = 'Owned External Selected Text 李'
export const INITIAL_VALUE = 'Before [Owned External Selected Text 李] After'
export const PASTE_TEXT = 'TockLauncher External Paste Check Complete 李'

const profileRootPattern = /^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+$/u
const noncePattern = /^[0-9a-f]{32}$/u

function receiverHtml() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
  <meta name="color-scheme" content="dark">
  <title>Owned External Receiver</title>
  <style>
    :root { color-scheme: dark; font: 16px/1.6 system-ui, sans-serif; background: #111318; color: #eceef2; }
    body { margin: 0; padding: 32px; }
    main { max-width: 48rem; margin: 0 auto; }
    h1 { margin: 0 0 20px; font-size: 1.25rem; }
    textarea { box-sizing: border-box; width: 100%; min-height: 12rem; padding: 16px; border: 1px solid #414754; border-radius: 10px; background: #1a1d24; color: inherit; font: inherit; resize: vertical; }
  </style>
</head>
<body>
  <main>
    <h1>Owned External Receiver</h1>
    <textarea id="owned-external-target" aria-label="Owned External Test Document" spellcheck="false"></textarea>
  </main>
</body>
</html>
`
}

function mainSource(profileRoot, nonce) {
  const source = String.raw`'use strict'

const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { app, BrowserWindow, screen, session } = require('electron')

const PROFILE_ROOT = __PROFILE_ROOT__
const NONCE = __NONCE__
const SELECTED_TEXT = __SELECTED_TEXT__
const INITIAL_VALUE = __INITIAL_VALUE__
const PASTE_TEXT = __PASTE_TEXT__
const EXPECTED_HOME = '/Users/taowang'
const OWNED_USER_DATA = path.join(PROFILE_ROOT, 'external-receiver-user-data')
const EXPECTED_RECEIVER_URL = pathToFileURL(path.join(__dirname, 'receiver.html')).href
const MAX_COMMAND_SEQUENCE = 64
const MAX_SNAPSHOTS = 60
const MAX_WINDOW_ACTIVATION_WAIT_MS = 2000
const WINDOW_ACTIVATION_POLL_INTERVAL_MS = 25
const MAX_LIFETIME_MS = 120000
const MAX_OUTPUT_RECORDS = 66
const MAX_OUTPUT_CHARS = 65536
const MAX_OUTPUT_LINE_CHARS = 2048
const SAFE_ERRORS = new Set([
  'launch-args', 'user-data', 'parent-ipc', 'startup', 'ipc-message', 'sequence', 'busy',
  'phase', 'event-limit', 'window-state', 'renderer', 'navigation', 'window-open',
  'permission', 'open-file', 'parent-disconnected', 'parent-error', 'lifetime', 'runtime',
])

let mainWindow = null
let ready = false
let fatal = false
let quitting = false
let busy = false
let phase = 'idle'
let lastSequence = 0
let snapshotCount = 0
let rendererCount = 0
let outputRecords = 0
let outputChars = 0
let lifetimeTimer = null

function clearLifetimeTimer() {
  if (lifetimeTimer !== null) {
    clearTimeout(lifetimeTimer)
    lifetimeTimer = null
  }
}

function safeWindowState() {
  try {
    if (!mainWindow || mainWindow.isDestroyed()) return { visible: false, focused: false }
    return { visible: mainWindow.isVisible() === true, focused: mainWindow.isFocused() === true }
  } catch {
    return { visible: false, focused: false }
  }
}

function emitFrame(status, options = {}) {
  if (outputRecords >= MAX_OUTPUT_RECORDS) {
    fatal = true
    quitting = true
    clearLifetimeTimer()
    try { app.exit(1) } catch {}
    return false
  }
  const state = safeWindowState()
  const frame = {
    type: 'owned-external-receiver',
    nonce: NONCE,
    pid: process.pid,
    executable: process.execPath,
    status,
    sequence: Number.isInteger(options.sequence) ? options.sequence : lastSequence,
    phase,
    visible: state.visible,
    focused: state.focused,
    fieldMatches: options.fieldMatches === true,
    selectionMatches: options.selectionMatches === true,
  }
  if (status === 'failed') frame.error = SAFE_ERRORS.has(options.error) ? options.error : 'runtime'
  let line
  try { line = JSON.stringify(frame) + '\n' } catch {
    fatal = true
    quitting = true
    clearLifetimeTimer()
    try { app.exit(1) } catch {}
    return false
  }
  if (line.length > MAX_OUTPUT_LINE_CHARS || outputChars + line.length > MAX_OUTPUT_CHARS) {
    fatal = true
    quitting = true
    clearLifetimeTimer()
    try { app.exit(1) } catch {}
    return false
  }
  try { process.stdout.write(line) } catch {
    fatal = true
    quitting = true
    clearLifetimeTimer()
    try { app.exit(1) } catch {}
    return false
  }
  outputRecords++
  outputChars += line.length
  return true
}

function fail(code, sequence) {
  if (fatal || quitting) return
  fatal = true
  clearLifetimeTimer()
  emitFrame('failed', {
    sequence: Number.isInteger(sequence) ? sequence : lastSequence,
    error: SAFE_ERRORS.has(code) ? code : 'runtime',
  })
  try { app.exit(1) } catch {}
}

function validLaunchArguments() {
  const args = process.argv.slice(1)
  return process.env.HOME === EXPECTED_HOME
    && args.length === 2
    && args[0] === '--use-mock-keychain'
    && args[1] === '--user-data-dir=' + OWNED_USER_DATA
    && process.connected === true
    && typeof process.send === 'function'
    && Number.isSafeInteger(process.pid)
    && process.pid > 0
    && typeof process.execPath === 'string'
    && process.execPath.length > 0
    && process.execPath.length <= 256
    && !/[\u0000-\u001f]/u.test(process.execPath)
}

function assertWindowDocument() {
  if (!mainWindow || mainWindow.isDestroyed()) throw new Error('window-state')
  const webContents = mainWindow.webContents
  if (!webContents || webContents.isDestroyed() || webContents.getURL() !== EXPECTED_RECEIVER_URL) {
    throw new Error('window-state')
  }
}

function assertWindowActivated() {
  assertWindowDocument()
  if (!mainWindow.isVisible() || !mainWindow.isFocused()) throw new Error('window-state')
}

async function waitForWindowActivation() {
  const deadline = Date.now() + MAX_WINDOW_ACTIVATION_WAIT_MS
  for (;;) {
    if (fatal || quitting) return false
    assertWindowDocument()
    if (mainWindow.isVisible() && mainWindow.isFocused()) return true
    const remaining = deadline - Date.now()
    if (remaining <= 0) throw new Error('window-state')
    await new Promise(resolve => setTimeout(resolve, Math.min(WINDOW_ACTIVATION_POLL_INTERVAL_MS, remaining)))
  }
}

function selectionArmScript() {
  return [
    '(() => {',
    "  const target = document.querySelector('#owned-external-target')",
    '  if (!(target instanceof HTMLTextAreaElement)) return false',
    '  target.value = ' + JSON.stringify(INITIAL_VALUE),
    '  const expected = ' + JSON.stringify(SELECTED_TEXT),
    '  const start = target.value.indexOf(expected)',
    '  if (start < 0 || target.value.indexOf(expected, start + expected.length) !== -1) return false',
    '  target.focus()',
    '  target.setSelectionRange(start, start + expected.length)',
    '  return target.value === ' + JSON.stringify(INITIAL_VALUE),
    '    && document.activeElement === target',
    '    && target.selectionStart === start',
    '    && target.selectionEnd === start + expected.length',
    '})()',
  ].join('\n')
}

function pasteArmScript() {
  return [
    '(() => {',
    "  const target = document.querySelector('#owned-external-target')",
    '  if (!(target instanceof HTMLTextAreaElement)) return false',
    "  target.value = ''",
    '  target.focus()',
    '  target.setSelectionRange(0, 0)',
    "  return target.value === ''",
    '    && document.activeElement === target',
    '    && target.selectionStart === 0',
    '    && target.selectionEnd === 0',
    '})()',
  ].join('\n')
}

function snapshotScript(currentPhase) {
  const fieldValue = currentPhase === 'selection' ? INITIAL_VALUE : PASTE_TEXT
  const selectionPhase = currentPhase === 'selection'
  return [
    '(() => {',
    "  const target = document.querySelector('#owned-external-target')",
    '  if (!(target instanceof HTMLTextAreaElement)) return { fieldMatches: false, selectionMatches: false }',
    '  const fieldMatches = target.value === ' + JSON.stringify(fieldValue),
    '  let selectionMatches = false',
    '  if (' + JSON.stringify(selectionPhase) + ' && fieldMatches) {',
    '    const expected = ' + JSON.stringify(SELECTED_TEXT),
    '    const start = target.value.indexOf(expected)',
    '    selectionMatches = start >= 0',
    '      && target.value.indexOf(expected, start + expected.length) === -1',
    '      && target.selectionStart === start',
    '      && target.selectionEnd === start + expected.length',
    '      && document.activeElement === target',
    '  }',
    '  return { fieldMatches, selectionMatches }',
    '})()',
  ].join('\n')
}

function exactBooleanSnapshot(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  try {
    const keys = Reflect.ownKeys(value)
    if (keys.length !== 2 || !keys.includes('fieldMatches') || !keys.includes('selectionMatches')) return false
    return typeof value.fieldMatches === 'boolean' && typeof value.selectionMatches === 'boolean'
  } catch { return false }
}

async function executeDomScript(script, requireFocus = true) {
  const checkWindow = requireFocus ? assertWindowActivated : assertWindowDocument
  checkWindow()
  const webContents = mainWindow.webContents
  const result = await webContents.executeJavaScript(script)
  if (fatal || quitting) return null
  checkWindow()
  return result
}

async function armSelection(sequence) {
  if (fatal || quitting) return
  if (!ready || phase !== 'idle') throw new Error('phase')
  assertWindowDocument()
  mainWindow.show()
  mainWindow.focus()
  if (!await waitForWindowActivation()) return
  assertWindowActivated()
  const result = await executeDomScript(selectionArmScript())
  if (fatal || quitting) return
  if (result !== true) throw new Error('renderer')
  phase = 'selection'
  emitFrame('armed', { sequence, fieldMatches: true, selectionMatches: true })
}

async function armPaste(sequence, fromIdle = false) {
  if (fatal || quitting) return
  if (!ready || phase !== (fromIdle ? 'idle' : 'selection')) throw new Error('phase')
  assertWindowDocument()
  mainWindow.show()
  mainWindow.focus()
  if (!await waitForWindowActivation()) return
  assertWindowActivated()
  const result = await executeDomScript(pasteArmScript())
  if (fatal || quitting) return
  if (result !== true) throw new Error('renderer')
  phase = 'paste'
  emitFrame('armed', { sequence, fieldMatches: false, selectionMatches: false })
}

async function snapshot(sequence) {
  if (fatal || quitting) return
  if (!ready || (phase !== 'selection' && phase !== 'paste')) throw new Error('phase')
  if (snapshotCount >= MAX_SNAPSHOTS) throw new Error('event-limit')
  snapshotCount++
  assertWindowDocument()
  const result = await executeDomScript(snapshotScript(phase), false)
  if (fatal || quitting) return
  if (!exactBooleanSnapshot(result)) throw new Error('renderer')
  emitFrame('snapshot', {
    sequence,
    fieldMatches: result.fieldMatches,
    selectionMatches: phase === 'selection' && result.selectionMatches,
  })
}

function plainDataMessage(message) {
  if (message === null || typeof message !== 'object' || Array.isArray(message)) return false
  try {
    const prototype = Object.getPrototypeOf(message)
    if (prototype !== null) {
      const constructor = Object.getOwnPropertyDescriptor(prototype, 'constructor')
      if (Object.getPrototypeOf(prototype) !== null || typeof constructor?.value !== 'function' || constructor.value.name !== 'Object') return false
    }
    const keys = Reflect.ownKeys(message)
    if (keys.length !== 4 || !['type', 'nonce', 'sequence', 'operation'].every(key => keys.includes(key))) return false
    for (const key of keys) {
      const descriptor = Object.getOwnPropertyDescriptor(message, key)
      if (!descriptor || !Object.prototype.hasOwnProperty.call(descriptor, 'value') || descriptor.enumerable !== true) return false
    }
    return message.type === 'owned-external-receiver'
      && message.nonce === NONCE
      && Number.isSafeInteger(message.sequence)
      && message.sequence >= 1
      && message.sequence <= MAX_COMMAND_SEQUENCE
      && ['arm-selection', 'arm-paste', 'arm-paste-only', 'snapshot', 'quit'].includes(message.operation)
  } catch { return false }
}

function handleParentMessage(message) {
  if (fatal || quitting) return
  if (busy) {
    fail('busy')
    return
  }
  if (process.connected !== true) {
    fail('parent-disconnected')
    return
  }
  if (!plainDataMessage(message)) {
    fail('ipc-message')
    return
  }
  if (message.sequence !== lastSequence + 1) {
    fail('sequence')
    return
  }
  lastSequence = message.sequence
  if (message.operation === 'quit') {
    quitting = true
    clearLifetimeTimer()
    emitFrame('quitting', { sequence: message.sequence })
    try { app.quit() } catch { try { app.exit(1) } catch {} }
    return
  }
  busy = true
  Promise.resolve().then(async () => {
    if (message.operation === 'arm-selection') await armSelection(message.sequence)
    else if (message.operation === 'arm-paste') await armPaste(message.sequence)
    else if (message.operation === 'arm-paste-only') await armPaste(message.sequence, true)
    else if (message.operation === 'snapshot') await snapshot(message.sequence)
  }).catch(error => {
    if (!fatal && !quitting) fail(error instanceof Error && SAFE_ERRORS.has(error.message) ? error.message : 'runtime', message.sequence)
  }).finally(() => { busy = false })
}

function installRendererGuards(webContents) {
  rendererCount++
  if (rendererCount !== 1 || !webContents || typeof webContents.setWindowOpenHandler !== 'function') {
    fail('renderer')
    return
  }
  webContents.setWindowOpenHandler(() => {
    fail('window-open')
    return { action: 'deny' }
  })
  for (const eventName of ['will-navigate', 'will-redirect']) {
    webContents.on(eventName, event => {
      if (event && typeof event.preventDefault === 'function') event.preventDefault()
      fail('navigation')
    })
  }
  webContents.on('render-process-gone', () => fail('renderer'))
}

function handleOpenFile(event) {
  if (event && typeof event.preventDefault === 'function') event.preventDefault()
  fail('open-file')
}

function rejectPermission(_webContents, _permission, callback) {
  try { if (typeof callback === 'function') callback(false) } catch {}
  fail('permission')
}

function rejectPermissionCheck() {
  return false
}

if (!validLaunchArguments()) {
  fail('launch-args')
} else {
  try {
    app.setPath('userData', OWNED_USER_DATA)
    if (app.getPath('userData') !== OWNED_USER_DATA) throw new Error('user-data')
    process.on('message', handleParentMessage)
    process.on('disconnect', () => fail('parent-disconnected'))
    process.on('error', () => fail('parent-error'))
    app.on('open-file', handleOpenFile)
    app.on('web-contents-created', (_event, webContents) => installRendererGuards(webContents))
    app.on('before-quit', () => {
      quitting = true
      clearLifetimeTimer()
    })
    lifetimeTimer = setTimeout(() => fail('lifetime'), MAX_LIFETIME_MS)
    app.whenReady().then(async () => {
      if (fatal || quitting) return
      try {
        if (typeof app.setAccessibilitySupportEnabled !== 'function') throw new Error('startup')
        app.setAccessibilitySupportEnabled(true)
        session.defaultSession.setPermissionRequestHandler(rejectPermission)
        session.defaultSession.setPermissionCheckHandler(rejectPermissionCheck)
        const workArea = screen.getPrimaryDisplay().workArea
        if (!workArea
          || !Number.isFinite(workArea.x)
          || !Number.isFinite(workArea.y)
          || !Number.isFinite(workArea.width)
          || !Number.isFinite(workArea.height)
          || workArea.width < 600
          || workArea.height < 400) throw new Error('startup')
        mainWindow = new BrowserWindow({
          x: workArea.x,
          y: workArea.y,
          width: 600,
          height: 400,
          show: false,
          autoHideMenuBar: true,
          backgroundColor: '#111318',
          webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            sandbox: true,
            webSecurity: true,
            allowRunningInsecureContent: false,
            webviewTag: false,
          },
        })
        await mainWindow.loadFile(path.join(__dirname, 'receiver.html'))
        if (fatal || quitting) return
        assertWindowDocument()
        const state = safeWindowState()
        if (state.visible || state.focused) throw new Error('window-state')
        ready = true
        emitFrame('ready', { sequence: 0 })
      } catch (error) {
        if (!fatal && !quitting) fail(error instanceof Error && SAFE_ERRORS.has(error.message) ? error.message : 'startup')
      }
    }).catch(error => {
      if (!fatal && !quitting) fail(error instanceof Error && SAFE_ERRORS.has(error.message) ? error.message : 'startup')
    })
  } catch (error) {
    fail(error instanceof Error && SAFE_ERRORS.has(error.message) ? error.message : 'startup')
  }
}
`

  return source
    .replaceAll('__PROFILE_ROOT__', JSON.stringify(profileRoot))
    .replaceAll('__NONCE__', JSON.stringify(nonce))
    .replaceAll('__SELECTED_TEXT__', JSON.stringify(SELECTED_TEXT))
    .replaceAll('__INITIAL_VALUE__', JSON.stringify(INITIAL_VALUE))
    .replaceAll('__PASTE_TEXT__', JSON.stringify(PASTE_TEXT))
}

/** Return deterministic, inert receiver resources for one private packaged-desktop profile. */
export function ownedExternalReceiverFiles(options) {
  if (!options || typeof options !== 'object'
    || typeof options.profileRoot !== 'string'
    || !profileRootPattern.test(options.profileRoot)) {
    throw new TypeError('profileRoot must be a canonical owned packaged-desktop profile path')
  }
  if (typeof options.nonce !== 'string' || !noncePattern.test(options.nonce)) {
    throw new TypeError('nonce must contain exactly 32 lowercase hexadecimal characters')
  }

  const packageJson = {
    name: 'tockteam-owned-external-receiver',
    productName: 'TockTeam Owned External Receiver',
    version: '1.0.0',
    main: 'main.cjs',
  }

  return new Map([
    ['package.json', `${JSON.stringify(packageJson, null, 2)}\n`],
    ['main.cjs', mainSource(options.profileRoot, options.nonce)],
    ['receiver.html', receiverHtml()],
  ])
}
