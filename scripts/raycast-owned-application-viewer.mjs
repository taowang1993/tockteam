import {
  OWNED_APPLICATION_OPEN_DOCUMENT_BASENAME,
  OWNED_APPLICATION_OPEN_DOCUMENT_TEXT,
  OWNED_APPLICATION_OPEN_DOCUMENT_SHA256,
  OWNED_OPEN_WITH_DOCUMENT_BASENAME,
} from './raycast-owned-application-open-proof-scene.mjs'

const profileRootPattern = /^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+$/u

function escapeHtml(value) {
  return value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
}

function viewerHtml() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
  <meta name="color-scheme" content="dark">
  <title>Owned Application Open Viewer</title>
  <style>
    :root { color-scheme: dark; font: 16px/1.6 system-ui, sans-serif; background: #111318; color: #eceef2; }
    body { margin: 0; padding: 32px; }
    main { max-width: 48rem; margin: 0 auto; }
    h1 { margin: 0 0 20px; font-size: 1.25rem; }
    pre { white-space: pre-wrap; overflow-wrap: anywhere; padding: 20px; border: 1px solid #414754; border-radius: 10px; background: #1a1d24; }
  </style>
</head>
<body>
  <main>
    <h1>Owned Application Open Viewer</h1>
    <pre>${escapeHtml(OWNED_APPLICATION_OPEN_DOCUMENT_TEXT)}</pre>
  </main>
</body>
</html>
`
}

function mainSource(profileRoot, variant) {
  const startupStage = (stage, indent = '') => variant === 'open-with'
    ? `${indent}emitReceipt('startup-stage', { stage: '${stage}' })\n`
    : ''
  const source = String.raw`'use strict'

${startupStage('main-entered')}const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { app, BrowserWindow, session } = require('electron')

const PROFILE_ROOT = __PROFILE_ROOT__
const DOCUMENT_BASENAME = __DOCUMENT_BASENAME__
const DOCUMENT_SHA256 = __DOCUMENT_SHA256__
const EXPECTED_HOME = '/Users/taowang'
const MAX_DOCUMENT_BYTES = 256
const MAX_DOCUMENT_EVENTS = __MAX_DOCUMENT_EVENTS__
const MAX_WINDOW_ACTIVATION_WAIT_MS = 2000
const WINDOW_ACTIVATION_POLL_INTERVAL_MS = 25
const OWNED_USER_DATA = path.join(PROFILE_ROOT, 'viewer-user-data')
const TARGET_PREFIX = path.join(PROFILE_ROOT, 'user-data', 'tmp') + '/tockteam-user-raycast-'
const TARGET_PATTERN = new RegExp('^' + escapeRegExp(TARGET_PREFIX) + '[A-Za-z0-9]+/source/assets/' + escapeRegExp(DOCUMENT_BASENAME) + '$')
const STAT_FIELDS = ['dev', 'ino', 'uid', 'gid', 'mode', 'nlink', 'size', 'birthtimeNs', 'mtimeNs', 'ctimeNs']
const SAFE_ERRORS = new Set(['launch-args', 'user-data-path', 'open-event', 'event-limit', 'target', 'file-identity', 'file-too-large', 'file-read', 'file-changed', 'file-digest', 'window-state', 'renderer', 'permission', 'ipc-message', 'startup'])

let mainWindow = null
let ready = false
let quitting = false
let fatal = false
let eventSequence = 0
let queue = []
let queueWork = Promise.resolve()

function escapeRegExp(value) {
  return value.replace(/[.*+?^$()|[\]\\]/gu, '\\$&')
}

function emitReceipt(status, fields) {
  process.stdout.write(JSON.stringify({
    type: 'owned-application-viewer',
    status,
    pid: process.pid,
    executable: process.execPath,
    ...fields,
  }) + '\n')
}

function fail(code, sequence) {
  if (fatal) return
  fatal = true
  const error = SAFE_ERRORS.has(code) ? code : 'startup'
  emitReceipt('failed', sequence === undefined ? { error } : { error, sequence })
  try { app.exit(1) } catch {}
}

function validLaunchArguments() {
  const args = process.argv.slice(1)
  return process.env.HOME === EXPECTED_HOME
    && args.length === 2
    && args[0] === '--use-mock-keychain'
    && args[1] === '--user-data-dir=' + OWNED_USER_DATA
}

function sameIdentity(left, right) {
  return STAT_FIELDS.every(field => left[field] === right[field])
}

function isOwnedRegularFile(stat) {
  return stat.isFile()
    && !stat.isSymbolicLink()
    && stat.nlink === 1n
    && stat.size >= 0n
    && stat.size <= BigInt(MAX_DOCUMENT_BYTES)
}

function readOwnedDocument(target) {
  if (typeof target !== 'string' || !TARGET_PATTERN.test(target)) throw new Error('target')

  let before
  try { before = fs.lstatSync(target, { bigint: true }) } catch { throw new Error('file-read') }
  if (!before.isFile() || before.isSymbolicLink() || before.nlink !== 1n) throw new Error('file-identity')
  if (before.size < 0n || before.size > BigInt(MAX_DOCUMENT_BYTES)) throw new Error('file-too-large')
  try { if (fs.realpathSync(target) !== target) throw new Error('file-identity') } catch { throw new Error('file-identity') }

  let descriptor
  let bytes
  try {
    descriptor = fs.openSync(target, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK)
    const opened = fs.fstatSync(descriptor, { bigint: true })
    if (!isOwnedRegularFile(opened) || !sameIdentity(before, opened)) throw new Error('file-identity')
    bytes = Buffer.alloc(Number(opened.size))
    let offset = 0
    while (offset < bytes.length) {
      const count = fs.readSync(descriptor, bytes, offset, bytes.length - offset, offset)
      if (!Number.isInteger(count) || count <= 0) throw new Error('file-read')
      offset += count
    }
    const afterDescriptor = fs.fstatSync(descriptor, { bigint: true })
    const afterPath = fs.lstatSync(target, { bigint: true })
    if (!sameIdentity(opened, afterDescriptor) || !sameIdentity(before, afterPath)) throw new Error('file-changed')
    if (fs.realpathSync(target) !== target) throw new Error('file-identity')
  } catch (error) {
    if (error instanceof Error && SAFE_ERRORS.has(error.message)) throw error
    throw new Error('file-read')
  } finally {
    if (descriptor !== undefined) {
      try { fs.closeSync(descriptor) } catch { throw new Error('file-read') }
    }
  }

  if (!bytes) throw new Error('file-read')
  const digest = createHash('sha256').update(bytes).digest('hex')
  if (digest !== DOCUMENT_SHA256) throw new Error('file-digest')
  return { bytes: bytes.length, sha256: digest }
}

async function receiveDocument(item) {
  if (fatal || quitting) return
  try {
    const document = readOwnedDocument(item.target)
    if (!mainWindow || mainWindow.isDestroyed()) throw new Error('window-state')
    mainWindow.setTitle('Owned Application Open Viewer ' + item.sequence + '/' + MAX_DOCUMENT_EVENTS)
    mainWindow.show()
    mainWindow.focus()
    const deadline = Date.now() + MAX_WINDOW_ACTIVATION_WAIT_MS
    let visible = false
    let focused = false
    for (;;) {
      if (fatal || quitting) return
      if (!mainWindow || mainWindow.isDestroyed()) throw new Error('window-state')
      visible = mainWindow.isVisible()
      focused = mainWindow.isFocused()
      if (visible && focused) break
      const remaining = deadline - Date.now()
      if (remaining <= 0) throw new Error('window-state')
      await new Promise(resolve => setTimeout(resolve, Math.min(WINDOW_ACTIVATION_POLL_INTERVAL_MS, remaining)))
    }
    if (fatal || quitting) return
    if (!mainWindow || mainWindow.isDestroyed()) throw new Error('window-state')
    visible = mainWindow.isVisible()
    focused = mainWindow.isFocused()
    if (!visible || !focused) throw new Error('window-state')
    emitReceipt('received', {
      sequence: item.sequence,
      target: item.target,
      bytes: document.bytes,
      sha256: document.sha256,
      visible,
      focused,
    })
  } catch (error) {
    if (fatal || quitting) return
    fail(error instanceof Error && SAFE_ERRORS.has(error.message) ? error.message : 'file-read', item.sequence)
  }
}

function scheduleDocument(item) {
  queueWork = queueWork.then(async () => {
    if (!fatal && !quitting) await receiveDocument(item)
  }).catch(() => { if (!fatal && !quitting) fail('file-read', item.sequence) })
}

function handleOpenFile(event, target) {
  if (!event || typeof event.preventDefault !== 'function') {
    fail('open-event')
    return
  }
  event.preventDefault()
  if (fatal || quitting) return
  const sequence = ++eventSequence
  if (sequence > MAX_DOCUMENT_EVENTS) {
    fail('event-limit', sequence)
    return
  }
  if (typeof target !== 'string' || !TARGET_PATTERN.test(target)) {
    fail('target', sequence)
    return
  }
  const item = { sequence, target }
  if (ready) scheduleDocument(item)
  else queue.push(item)
}

function handleProcessMessage(message) {
  if (!process.connected
    || message === null
    || typeof message !== 'object'
    || Array.isArray(message)
    || Object.keys(message).length !== 1
    || message.type !== 'owned-application-viewer-quit') {
    fail('ipc-message')
    return
  }
  quitting = true
  app.quit()
}

function installRendererGuards(webContents) {
  if (!webContents || typeof webContents.setWindowOpenHandler !== 'function') {
    fail('renderer')
    return
  }
  webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  webContents.on('will-navigate', event => event.preventDefault())
  webContents.on('will-redirect', event => event.preventDefault())
}

if (!validLaunchArguments()) {
  fail('launch-args')
} else {
  try {
    app.setPath('userData', OWNED_USER_DATA)
    if (app.getPath('userData') !== OWNED_USER_DATA) throw new Error('user-data-path')
    if (typeof process.send === 'function' && process.connected === true) {
      process.on('message', handleProcessMessage)
    }
    app.on('open-file', handleOpenFile)
    app.on('web-contents-created', (_event, webContents) => installRendererGuards(webContents))
    app.on('before-quit', () => { quitting = true })
    app.whenReady().then(async () => {
      if (fatal || quitting) return
${startupStage('electron-ready', '      ')}      try {
        session.defaultSession.setPermissionRequestHandler((_webContents, _permission, callback) => callback(false))
        session.defaultSession.setPermissionCheckHandler(() => false)
      } catch { throw new Error('permission') }
      mainWindow = new BrowserWindow({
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
${startupStage('window-created', '      ')}      await mainWindow.loadFile(path.join(__dirname, 'viewer.html'))
      if (fatal || quitting) return
      ready = true
      emitReceipt('ready', { visible: mainWindow.isVisible(), focused: mainWindow.isFocused() })
      const waiting = queue
      queue = []
      for (const item of waiting) scheduleDocument(item)
    }).catch(error => fail(error instanceof Error && SAFE_ERRORS.has(error.message) ? error.message : 'startup'))
  } catch (error) {
    fail(error instanceof Error && SAFE_ERRORS.has(error.message) ? error.message : 'startup')
  }
}
`

  return source
    .replaceAll('__PROFILE_ROOT__', JSON.stringify(profileRoot))
    .replaceAll('__DOCUMENT_BASENAME__', JSON.stringify(variant === 'open-with' ? OWNED_OPEN_WITH_DOCUMENT_BASENAME : OWNED_APPLICATION_OPEN_DOCUMENT_BASENAME))
    .replaceAll('__DOCUMENT_SHA256__', JSON.stringify(OWNED_APPLICATION_OPEN_DOCUMENT_SHA256))
    .replaceAll('__MAX_DOCUMENT_EVENTS__', variant === 'open-with' ? '2' : '3')
}

/** Return deterministic private Electron app resources for one canonical owned profile. */
export function ownedApplicationViewerFiles(profileRoot, { variant } = {}) {
  if (typeof profileRoot !== 'string' || !profileRootPattern.test(profileRoot)) {
    throw new TypeError('profileRoot must be a canonical owned packaged-desktop profile path')
  }
  if (variant !== undefined && variant !== 'open-with') throw new TypeError('Unknown owned viewer variant')

  const packageJson = {
    name: 'tockteam-owned-application-viewer',
    productName: 'TockTeam Owned Application Viewer',
    version: '1.0.0',
    main: 'main.cjs',
  }

  return new Map([
    ['package.json', `${JSON.stringify(packageJson, null, 2)}\n`],
    ['main.cjs', mainSource(profileRoot, variant)],
    ['viewer.html', viewerHtml()],
  ])
}

/** File-only metadata conversion for the temporary chooser viewer, before it is sealed and signed. */
export function ownedOpenWithViewerInfoPlist(base) {
  if (base === null || typeof base !== 'object' || ![Object.prototype, null].includes(Object.getPrototypeOf(base))) {
    throw new TypeError('Viewer bundle information must be a plain dictionary')
  }
  const keys = Reflect.ownKeys(base)
  if (keys.length > 256 || keys.some(key => typeof key !== 'string'
    || !Object.hasOwn(Object.getOwnPropertyDescriptor(base, key), 'value'))) throw new TypeError('Invalid viewer bundle information')
  const type = 'dev.tockteam.owned-open-with-proof-document'
  const result = {
    ...base,
    CFBundleIdentifier: 'dev.tockteam.owned-open-with-viewer',
    CFBundleName: 'TockLauncher File Check',
    CFBundleDisplayName: 'TockLauncher File Check',
    CFBundleDocumentTypes: [{ CFBundleTypeName: 'TockTeam Open Proof Document', CFBundleTypeRole: 'Viewer',
      LSHandlerRank: 'Alternate', LSItemContentTypes: [type] }],
    UTExportedTypeDeclarations: [{ UTTypeIdentifier: type, UTTypeDescription: 'TockTeam Open Proof Document',
      UTTypeConformsTo: ['public.data', 'public.content'], UTTypeTagSpecification: { 'public.filename-extension': ['tockteam-open-proof'] } }],
  }
  delete result.CFBundleURLTypes
  delete result.UTImportedTypeDeclarations
  return result
}

export const ownedApplicationViewerDocument = Object.freeze({
  basename: OWNED_APPLICATION_OPEN_DOCUMENT_BASENAME,
  text: OWNED_APPLICATION_OPEN_DOCUMENT_TEXT,
  sha256: OWNED_APPLICATION_OPEN_DOCUMENT_SHA256,
})
