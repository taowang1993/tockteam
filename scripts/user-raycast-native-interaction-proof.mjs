import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { build, stop } from 'esbuild'
import { pngDimensions, resolvePlaywrightBinding } from './capture-tocktutor.mjs'

const repo = resolve(import.meta.dirname, '..')
const hash = value => createHash('sha256').update(value).digest('hex')
const read = path => JSON.parse(readFileSync(path, 'utf8'))
const save = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n', { mode: 0o600, flag: 'wx' })
const approval = scope => {
  const value = scope?.nativeInteractionApproval
  assert.ok(value && value.approved === true && typeof value.text === 'string' && value.text.trim() && typeof value.date === 'string' && !Number.isNaN(Date.parse(value.date)), 'Native interaction proof requires explicit fresh approval')
  return { approved: true, text: value.text, date: value.date }
}

function nativeChooserSelectionsComplete(state) {
  return state?.fileSelected === true && state.fileCancelled === true &&
    Array.isArray(state.errors) && state.errors.length === 0 &&
    Array.isArray(state.events) && state.events.length === 2 &&
    state.events[0] === 'action-3' && state.events[1] === 'action-4' &&
    Array.isArray(state.tracking) && state.tracking.length >= 4 && state.tracking.length % 2 === 0 &&
    state.tracking.every((open, index) => open === (index % 2 === 0))
}

export function isNativeChooserOnlyReceipt(state) {
  return state?.closed === true && state.fixtureUnchanged === true && nativeChooserSelectionsComplete(state)
}

function renderNativeInteractionReceipt(state) {
  const root = document.getElementById('receipt')
  root.replaceChildren()
  const heading = document.createElement('h1')
  heading.textContent = state.nativeChooserOnly ? 'Native File Chooser Receipt' : 'Native Interaction Receipt'
  root.append(heading)
  const rows = state.nativeChooserOnly ? [] : [
    ['Primary Action', state.events.includes('action-0')],
    ['Option Alternate', state.events.includes('action-1')],
    ['Nested Action', state.events.includes('action-2')],
  ]
  const minimumOpenings = state.nativeChooserOnly ? 2 : 1
  rows.push(
    ['Choose Test File', state.fileSelected], ['Cancel Test File', state.fileCancelled],
    ['Menu Open', state.tracking.filter(open => open === true).length >= minimumOpenings],
    ['Menu Closed', state.tracking.filter(open => open === false).length >= minimumOpenings],
    ['Native Menu Closed', state.closed],
  )
  for (const [label, value] of rows) {
    const line = document.createElement('p')
    line.textContent = label + ': ' + value
    root.append(line)
  }
  if (state.nativeChooserOnly) root.dataset.chooserStatus = state.chooserStatus
  document.body.dataset.nativeReceipt = 'ready'
}

export function isExactNativeFixtureSelection(paths, fixtureFile) {
  return typeof fixtureFile === 'string' && Array.isArray(paths) && paths.length === 1 && paths[0] === fixtureFile
}

export function nativeInteractionMenuRows(nativeChooserOnly) {
  const item = (title, eventId, shortcut, alternate = false) => ({
    type: 'raycast-menu-item',
    props: { title, actionEventId: eventId, ...(shortcut ? { shortcut: JSON.stringify(shortcut) } : {}), ...(alternate ? { isAlternate: true } : {}) },
    children: [],
  })
  if (nativeChooserOnly) return [item('Choose Test File', 'action-3'), item('Cancel Test File', 'action-4')]
  return [
    item('Primary Action', 'action-0', { key: 'k', modifiers: ['cmd'] }),
    item('Option Alternate', 'action-1', { key: 'k', modifiers: ['cmd', 'opt'] }, true),
    { type: 'raycast-menu-submenu', props: { title: 'Nested Menu' }, children: [item('Nested Action', 'action-2')] },
    item('Choose Test File', 'action-3'),
    item('Cancel Test File', 'action-4'),
  ]
}

export function nativeInteractionMain(root, prepared) {
  assert.equal(prepared?.nativeInteraction, true, 'Native interaction proof was not prepared')
  assert.equal(prepared?.nativeInteractionApproval?.approved, true, 'Native interaction proof requires explicit fresh approval')
  assert.ok(typeof prepared.nativeInteractionApproval.text === 'string' && prepared.nativeInteractionApproval.text.trim() && typeof prepared.nativeInteractionApproval.date === 'string' && !Number.isNaN(Date.parse(prepared.nativeInteractionApproval.date)), 'Native interaction proof requires recorded approval')
  const source = String.raw`import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { basename, join } from 'node:path'
import { app, BrowserWindow, dialog, nativeTheme } from 'electron'
import { createUserRaycastMacMenu } from './src/user-raycast-mac-menu.ts'
import { createUserRaycastDesktopMenu } from './src/user-raycast-desktop-menu.ts'
import { requestUserRaycastFileSelection } from './src/user-raycast-file-picker.ts'

const root = ${JSON.stringify(root)}, p = ${JSON.stringify(prepared)}
const nativeChooserSelectionsComplete = ${nativeChooserSelectionsComplete.toString()}
const isNativeChooserOnlyReceipt = ${isNativeChooserOnlyReceipt.toString()}
const isExactNativeFixtureSelection = ${isExactNativeFixtureSelection.toString()}
const nativeInteractionMenuRows = ${nativeInteractionMenuRows.toString()}
assert.equal(p.nativeInteraction, true); assert.equal(p.nativeInteractionApproval?.approved, true)
const sha = value => createHash('sha256').update(value).digest('hex'), wait = ms => new Promise(resolve => setTimeout(resolve, ms))
const save = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n', { mode: 0o600, flag: 'wx' })
const file = name => join(root, name), title = 'TT Native Interaction ' + basename(root) + ' ' + process.pid
let window, controller, finishing = false, deadlineTimer
const lifetime = new AbortController()
const state = { rootPid: process.pid, title, nativeInteraction: true, nativeChooserOnly: p.nativeChooserOnly === true, events: [], tracking: [], fileSelected: false, fileCancelled: false, errors: [], closed: false, fixtureSha256: p.fixtureSha256 }
const writeState = () => writeFileSync(file('native-interaction-state.json'), JSON.stringify(state, null, 2) + '\n', { mode: 0o600 })
const pageReceipt = async () => {
  if (!window || window.isDestroyed()) return
  const chooserStatus = state.errors.length ? 'failed' : nativeChooserSelectionsComplete(state) ? 'ready' : 'waiting'
  const receipt = { events: state.events, tracking: state.tracking, fileSelected: state.fileSelected, fileCancelled: state.fileCancelled,
    closed: state.closed, nativeChooserOnly: state.nativeChooserOnly, chooserStatus }
  await window.webContents.executeJavaScript('(' + ${JSON.stringify(renderNativeInteractionReceipt.toString())} + ')(' + JSON.stringify(receipt) + ')')
}
const recordError = error => { if (state.errors.length < 16) state.errors.push(String(error?.stack ?? error).slice(0, 2048)); writeState(); void pageReceipt().catch(() => {}) }
const acceptOutcome = (event, succeeded = true) => controller.accept({ webContentsId: window.webContents.id }, { type: 'outcome', extensionId: 'native-interaction-proof', sessionId: 'native-interaction-session', revision: 1, eventId: event.eventId, succeeded })
async function chooseFile(event, cancelled) {
  try {
    const paths = await requestUserRaycastFileSelection({ canChooseFiles: true, canChooseDirectories: false, allowMultipleSelection: false }, {
      signal: lifetime.signal, isCurrent: () => Boolean(window && !window.isDestroyed() && !finishing && !lifetime.signal.aborted),
      choose: options => dialog.showOpenDialog(window, { ...options, defaultPath: p.fixtureFile }),
    })
    if (paths === null) { if (cancelled) state.fileCancelled = true }
    else {
      assert.equal(isExactNativeFixtureSelection(paths, p.fixtureFile), true, 'Only the private proof fixture is accepted')
      if (!cancelled) state.fileSelected = true
    }
  } catch (error) { recordError(error) }
  finally { acceptOutcome(event); writeState(); await pageReceipt() }
}
async function onEvent(owner, event) {
  assert.deepEqual(owner, { webContentsId: window.webContents.id })
  assert.equal(event.kind, 'menuAction'); assert.ok(state.events.length < 32, 'Native proof action limit reached'); state.events.push(event.eventId); writeState(); await pageReceipt()
  if (event.eventId === 'action-3') return chooseFile(event, false)
  if (event.eventId === 'action-4') return chooseFile(event, true)
  assert.ok(['action-0', 'action-1', 'action-2'].includes(event.eventId), 'Unexpected proof action')
  acceptOutcome(event); writeState(); await pageReceipt()
}
function exactSignal(name, keys, predicate) {
  const path = file(name); if (!existsSync(path)) return false
  let value
  try { value = JSON.parse(readFileSync(path, 'utf8')) } catch { throw new Error('Malformed private ' + name) }
  assert.ok(value && Object.getPrototypeOf(value) === Object.prototype && Object.keys(value).sort().join(',') === keys, 'Invalid private ' + name)
  assert.ok(predicate(value), 'Unowned private ' + name); return true
}
async function run() {
  assert.ok(app.commandLine.hasSwitch('use-mock-keychain'), 'Mock keychain is mandatory')
  assert.equal(process.env.HOME, p.home, 'The user HOME must remain unchanged')
  assert.ok(Date.now() < p.deadline, 'Native interaction proof deadline elapsed')
  for (const pin of p.inputPins) assert.equal(sha(readFileSync(pin.path)), pin.sha256, 'Changed source input: ' + pin.path)
  assert.equal(sha(readFileSync(p.nativePath)), p.nativeSha256, 'Native menu binary changed')
  assert.equal(sha(readFileSync(p.fixtureFile)), p.fixtureSha256, 'Private fixture changed')
  await app.whenReady(); nativeTheme.themeSource = 'dark'
  window = new BrowserWindow({ show: false, width: 760, height: 740, title, webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false } })
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  window.webContents.session.setPermissionRequestHandler((_contents, _permission, callback) => callback(false))
  window.webContents.session.setPermissionCheckHandler(() => false)
  window.on('page-title-updated', event => event.preventDefault())
  window.on('closed', () => { if (!finishing) app.quit() })
  await window.loadURL(${JSON.stringify(pathToFileURL(join(resolve(root), 'native-interaction-scene', 'receipt.html')).href)})
  window.setTitle(title); assert.equal(window.getTitle(), title, 'Unique proof window title was not retained')
  const owner = { webContentsId: window.webContents.id }
  controller = createUserRaycastDesktopMenu({
    createNative: (click, tracking) => createUserRaycastMacMenu(p.nativePath, click, tracking),
    icon: () => readFileSync(${JSON.stringify(join(repo, 'assets/icons/16x16.png'))}),
    send: (owner, event) => { void onEvent(owner, event).catch(recordError) }, onError: recordError,
    onTracking: (_owner, sessionId, open) => { assert.equal(sessionId, 'native-interaction-session'); assert.ok(state.tracking.length < 128, 'Native proof tracking limit reached'); state.tracking.push(open); writeState(); void pageReceipt().catch(recordError) },
  })
  const rows = nativeInteractionMenuRows(p.nativeChooserOnly === true)
  const message = { type: 'ready', sessionId: 'native-interaction-session', extensionId: 'native-interaction-proof', revision: 1,
    root: { type: 'root', props: {}, children: [{ type: 'raycast-menu-bar', props: { title: '', tooltip: 'Native Interaction Proof' }, children: rows }] } }
  controller.accept(owner, message); await window.webContents.executeJavaScript('document.title=' + JSON.stringify(title)); window.show()
  save(file('native-interaction-main-ready.json'), { rootPid: process.pid, title, sourceScope: p.sourceScope, nativeInteraction: true, nativeChooserOnly: p.nativeChooserOnly === true })
  writeState(); await pageReceipt()
  deadlineTimer = setTimeout(() => { recordError(new Error('Native interaction proof deadline elapsed')); finishing = true; lifetime.abort(); app.quit() }, Math.max(1, p.deadline - Date.now()))
  while (Date.now() < p.deadline) {
    if (exactSignal('native-interaction-finish.json', 'finish,rootPid', value => value.finish === true && value.rootPid === process.pid)) break
    await wait(250)
  }
  assert.ok(Date.now() < p.deadline, 'Native interaction proof deadline elapsed')
  assert.deepEqual(state.errors, [], 'Native interaction callbacks reported errors')
  if (p.nativeChooserOnly) {
    assert.deepEqual(state.events, ['action-3', 'action-4'], 'Only Choose Test File and Cancel Test File may be selected')
    assert.equal(state.fileSelected, true); assert.equal(state.fileCancelled, true)
  } else {
    for (const event of ['action-0', 'action-1', 'action-2']) assert.ok(state.events.includes(event), 'Missing native action ' + event)
    assert.ok(state.events.filter(event => event === 'action-0').length >= 2, 'Primary click and shortcut must both be observed')
    assert.equal(state.fileSelected, true); assert.equal(state.fileCancelled, true)
    assert.ok(state.tracking.includes(true) && state.tracking.includes(false), 'Native menu tracking did not open and close')
  }
  finishing = true; lifetime.abort(); controller.close(); controller = undefined
  assert.equal(sha(readFileSync(p.fixtureFile)), p.fixtureSha256, 'Private proof fixture changed')
  state.fixtureUnchanged = true; state.closed = true
  if (p.nativeChooserOnly) assert.equal(isNativeChooserOnlyReceipt(state), true, 'Native chooser receipt is incomplete')
  writeState(); await pageReceipt()
}
app.on('before-quit', () => {
  clearTimeout(deadlineTimer); finishing = true
  lifetime.abort()
  try { controller?.close(); controller = undefined } catch (error) { recordError(error) }
  if (!state.closed) { try { state.fixtureUnchanged = sha(readFileSync(p.fixtureFile)) === p.fixtureSha256; assert.equal(state.fixtureUnchanged, true); state.closed = true; writeState() } catch (error) { recordError(error); state.closed = true; writeState() } }
})
run().catch(error => { recordError(error); app.quit() })
`
  return source
}

export async function prepareNativeInteractionPreview(root, scope) {
  const approved = approval(scope)
  if (scope.nativeChooserOnly !== undefined) assert.equal(typeof scope.nativeChooserOnly, 'boolean', 'Invalid native chooser mode')
  const nativeChooserOnly = scope.nativeChooserOnly === true
  assert.ok(Number.isSafeInteger(scope.workEnd) && Number.isSafeInteger(scope.captureEnd) && Date.now() + 30000 < scope.workEnd, 'Native interaction proof deadline is invalid')
  assert.ok(typeof root === 'string' && root.startsWith('/') && existsSync(root) && lstatSync(root).isDirectory() && !lstatSync(root).isSymbolicLink(), 'Private proof root must already exist')
  for (const pin of scope.sourceReadonlyPins ?? []) assert.equal(hash(readFileSync(pin.path)), pin.sha256, 'Changed source pin: ' + pin.path)
  const scene = join(root, 'native-interaction-scene'); mkdirSync(scene, { mode: 0o700 })
  const selection = join(scene, 'test-files'); mkdirSync(selection, { mode: 0o700 })
  const fixtureFile = join(selection, 'private-fixture.txt'), fixture = Buffer.from('Private native interaction fixture.\n')
  writeFileSync(fixtureFile, fixture, { mode: 0o600, flag: 'wx' })
  const guideIcon = readFileSync(join(repo, 'assets/icons/16x16.png')).toString('base64')
  const title = nativeChooserOnly ? 'Native File Chooser Receipt' : 'Native Interaction Receipt'
  const heading = nativeChooserOnly ? 'Native File Chooser Check' : 'Mac Menu Check'
  const mode = nativeChooserOnly ? 'native-interaction-chooser-only' : 'native-interaction'
  const guide = nativeChooserOnly
    ? `<p>Open the <strong>TockTeam icon</strong>, choose <strong>Choose Test File</strong>, select only <strong>private-fixture.txt</strong>, then click <strong>Open</strong>. Reopen the menu, choose <strong>Cancel Test File</strong>, then click <strong>Cancel</strong>.</p>`
    : `<p>Use the <img alt="TockTeam menu icon" width="18" height="18" style="vertical-align:middle" src="data:image/png;base64,${guideIcon}"> TockTeam icon in the menu bar at the top of your screen. Keep this window open while following these steps.</p><ol><li>Open the <strong>TockTeam icon</strong> and choose <strong>Primary Action</strong>.</li><li>Open the menu again and press <strong>Command + K</strong>.</li><li>Open it again and press <strong>Command + Option + K</strong>.</li><li>Open <strong>Nested Menu</strong>, then choose <strong>Nested Action</strong>.</li><li>Choose <strong>Choose Test File</strong>, select only <strong>private-fixture.txt</strong>, then click <strong>Open</strong>.</li><li>Choose <strong>Cancel Test File</strong>, then click <strong>Cancel</strong>.</li></ol><p>I will watch the results and close the app when the check finishes.</p>`
  const html = `<!doctype html><html style="color-scheme:dark"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:"><title>${title}</title><style>html,body{margin:0;width:100%;height:100%;background:#151515;color:#f5f5f5;font:16px -apple-system,sans-serif}main{padding:24px}h1{font-size:25px;margin:0 0 16px}p{color:#c9c9c9;line-height:1.45}ol{padding-left:24px}li{margin:9px 0;line-height:1.45}#receipt{border-top:1px solid #444;padding-top:18px;margin-top:22px}#receipt h1{font-size:18px}#receipt p{margin:7px 0;font-size:13px}</style></head><body data-proof-mode="${mode}"><main><h1>${heading}</h1><section id="guide">${guide}</section><section id="receipt"><h1>${title}</h1><p>Waiting for ${nativeChooserOnly ? 'file selections' : 'native interaction'}…</p></section></main></body></html>`
  writeFileSync(join(scene, 'receipt.html'), html, { mode: 0o600, flag: 'wx' })
  const nativePath = join(repo, 'dist/user-raycast/menu-native.node'), nativeBytes = readFileSync(nativePath)
  const prepared = { nativeInteraction: true, ...(nativeChooserOnly ? { nativeChooserOnly: true } : {}), nativeInteractionApproval: approved, scene, fixtureFile, fixtureSha256: hash(fixture), nativePath, nativeSha256: hash(nativeBytes),
    home: process.env.HOME, deadline: Math.min(scope.captureEnd, scope.workEnd - 15000), mode, sourceScope: { workEnd: scope.workEnd, captureEnd: scope.captureEnd },
    files: [{ name: 'receipt.html', sha256: hash(Buffer.from(html)) }, { name: 'test-files/private-fixture.txt', sha256: hash(fixture) }],
    inputPins: [...(scope.sourceReadonlyPins ?? []).map(pin => ({ path: pin.path, sha256: pin.sha256 })), { path: fileURLToPath(import.meta.url), sha256: hash(readFileSync(fileURLToPath(import.meta.url))) }] }
  const bundle = await build({ stdin: { contents: nativeInteractionMain(root, prepared), resolveDir: repo, loader: 'ts' }, bundle: true, platform: 'node', format: 'esm', external: ['electron'], write: false, metafile: true }).finally(() => stop())
  const entry = bundle.outputFiles[0].contents
  writeFileSync(join(root, 'entry.mjs'), entry, { mode: 0o600, flag: 'wx' })
  prepared.entrySha256 = hash(entry)
  prepared.inputPins = Object.keys(bundle.metafile.inputs).filter(path => path !== '<stdin>').map(path => ({ path: resolve(repo, path), sha256: hash(readFileSync(resolve(repo, path))) }))
  save(join(root, 'prepared.json'), prepared)
  return prepared
}

export async function captureNativeInteractionPreview(root, scope) {
  approval(scope)
  const prepared = read(join(root, 'prepared.json'))
  assert.equal(prepared.nativeInteraction, true, 'Native interaction proof was not prepared')
  assert.equal(prepared.nativeInteractionApproval?.approved, true, 'Native interaction proof requires explicit fresh approval')
  const chooserOnly = prepared.nativeChooserOnly === true
  assert.equal(chooserOnly, scope.nativeChooserOnly === true, 'Prepared native menu scope differs from the approved capture')
  assert.equal(prepared.mode, chooserOnly ? 'native-interaction-chooser-only' : 'native-interaction', 'Invalid native interaction proof mode')
  const output = join(root, 'unpublished'); mkdirSync(output, { mode: 0o700 })
  const proof = { mode: prepared.mode, captures: [], themes: [], errors: [], requests: [], nativeMenuClosed: false, captureChecksPassed: false, publication: false }
  let browser, page, cdp, plan
  let until = Math.min(prepared.deadline, scope.captureEnd)
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms))
  const waitForFile = async (name, predicate) => {
    while (Date.now() < until) {
      if (existsSync(join(root, name))) { const value = read(join(root, name)); if (predicate(value)) return value }
      await delay(250)
    }
    throw new Error('Timed out waiting for ' + name)
  }
  try {
    assert.ok(Date.now() < prepared.deadline, 'Native interaction proof deadline elapsed')
    plan = read(join(root, 'capture-plan.json'))
    assert.ok(Date.now() < plan.captureDeadline && plan.captureDeadline < prepared.deadline && prepared.deadline < scope.workEnd, 'Invalid native capture deadline')
    until = Math.min(until, plan.captureDeadline)
    assert.deepEqual(prepared.nativeInteractionApproval, approval(scope), 'Native approval changed after preparation')
    assert.ok(Number.isSafeInteger(plan.owned?.rootPid) && plan.owned.rootPid > 0, 'Missing owned Electron PID')
    const endpoint = new URL(plan.owned.cdpEndpoint)
    assert.equal(endpoint.protocol, 'http:'); assert.equal(endpoint.hostname, '127.0.0.1'); assert.ok(endpoint.port); assert.equal(endpoint.pathname, '/'); assert.equal(endpoint.username, ''); assert.equal(endpoint.password, ''); assert.equal(endpoint.search, ''); assert.equal(endpoint.hash, '')
    for (const pin of [...(scope.sourceReadonlyPins ?? []), ...prepared.inputPins]) assert.equal(hash(readFileSync(pin.path)), pin.sha256, 'Changed capture source pin: ' + pin.path)
    assert.equal(hash(readFileSync(join(root, 'entry.mjs'))), prepared.entrySha256, 'Generated Main changed')
    assert.equal(hash(readFileSync(prepared.nativePath)), prepared.nativeSha256, 'Native menu binary changed')
    for (const fixture of prepared.files) assert.equal(hash(readFileSync(join(prepared.scene, fixture.name))), fixture.sha256, 'Changed receipt scene file: ' + fixture.name)
    const binding = resolvePlaywrightBinding(plan.playwrightModule)
    const ready = await waitForFile('native-interaction-main-ready.json', value => value.rootPid === plan.owned.rootPid && value.nativeInteraction === true && (value.nativeChooserOnly === true) === chooserOnly)
    assert.ok(ready.title.includes(basename(root)))
    const bindingProof = binding.proof
    browser = await binding.chromium.connectOverCDP(plan.owned.cdpEndpoint, { timeout: 10000 })
    page = browser.contexts().flatMap(context => context.pages()).find(candidate => candidate.url() === pathToFileURL(join(prepared.scene, 'receipt.html')).href)
    assert.ok(page, 'Owned inert receipt window not found')
    page.on('pageerror', error => proof.errors.push(String(error)))
    page.on('console', message => { if (message.type() === 'error') proof.errors.push(message.text()) })
    page.on('requestfailed', request => proof.errors.push(request.failure()?.errorText ?? 'request failed'))
    page.on('request', request => { if (!prepared.files.some(fixture => request.url() === pathToFileURL(join(prepared.scene, fixture.name)).href) && !request.url().startsWith('data:')) proof.requests.push(request.url()) })
    page.setDefaultTimeout(10000)
    save(join(root, 'native-interaction-ready.json'), { rootPid: plan.owned.rootPid, title: ready.title, appPath: plan.owned.appPath, privateRoot: root, playwright: bindingProof })
    if (chooserOnly) {
      const status = page.locator('#receipt[data-chooser-status="ready"], #receipt[data-chooser-status="failed"]')
      await status.waitFor({ state: 'attached', timeout: Math.max(1, until - Date.now()) })
      assert.equal(await status.getAttribute('data-chooser-status'), 'ready', 'The native file chooser reported an error')
    } else {
      const observed = await waitForFile('native-interaction-observed.json', value => value.rootPid === plan.owned.rootPid && value.observed === true)
      assert.deepEqual(Object.keys(observed).sort(), ['observed', 'rootPid'])
    }
    save(join(root, 'native-interaction-finish.json'), { finish: true, rootPid: plan.owned.rootPid })
    const state = await waitForFile('native-interaction-state.json', value => value.rootPid === plan.owned.rootPid && value.closed === true)
    assert.equal(state.title, ready.title); assert.deepEqual(state.errors, [])
    if (chooserOnly) assert.equal(isNativeChooserOnlyReceipt(state), true, 'Native chooser receipt is incomplete or contains errors')
    else {
      for (const event of ['action-0', 'action-1', 'action-2']) assert.ok(state.events.includes(event), 'Missing observed action ' + event)
      assert.ok(state.events.filter(event => event === 'action-0').length >= 2, 'Primary click and shortcut must both be observed')
      assert.equal(state.fileSelected, true); assert.equal(state.fileCancelled, true)
      assert.ok(state.tracking.includes(true) && state.tracking.includes(false))
    }
    assert.equal(hash(readFileSync(prepared.fixtureFile)), prepared.fixtureSha256, 'Private fixture changed')
    assert.equal(state.fixtureUnchanged, true, 'Private fixture hash changed')
    proof.nativeMenuClosed = true; proof.nativeScope = chooserOnly ? 'native-file-chooser-only' : 'full-native-interaction'; proof.native = { rootPid: state.rootPid, title: state.title, events: state.events, tracking: state.tracking, fileSelected: state.fileSelected, fileCancelled: state.fileCancelled, errors: state.errors, closed: state.closed, fixtureUnchanged: state.fixtureUnchanged }
    await page.waitForFunction(() => document.body.innerText.includes('Native Menu Closed: true'))
    cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 949, deviceScaleFactor: 2, mobile: false })
    const visible = await page.evaluate(async () => { await document.fonts.ready; return { geometry: [innerWidth, innerHeight, devicePixelRatio], route: location.pathname, mode: document.body.dataset.proofMode, colorScheme: document.documentElement.style.colorScheme, skin: document.documentElement.dataset.tockteamSkin ?? null, node: typeof window.require, text: document.body.innerText } })
    assert.deepEqual(visible.geometry, [1512, 949, 2]); assert.equal(visible.mode, prepared.mode); assert.equal(visible.colorScheme, 'dark'); assert.equal(visible.skin, null); assert.equal(visible.node, 'undefined')
    assert.equal(visible.route, new URL(pathToFileURL(join(prepared.scene, 'receipt.html')).href).pathname)
    const labels = chooserOnly ? ['Choose Test File', 'Cancel Test File', 'Menu Open', 'Menu Closed', 'Native Menu Closed'] : ['Primary Action', 'Option Alternate', 'Nested Action', 'Choose Test File', 'Cancel Test File', 'Menu Open', 'Menu Closed', 'Native Menu Closed']
    for (const label of labels) assert.ok(visible.text.includes(label + ': true'), 'Incomplete visible native receipt: ' + label)
    proof.themes.push({ theme: { file: 'builtin-dark' }, visible })
    const bytes = await page.screenshot({ type: 'png', animations: 'disabled', scale: 'device' })
    assert.deepEqual(pngDimensions(bytes), [3024, 1898])
    writeFileSync(join(output, 'native-interaction-receipt.png'), bytes, { mode: 0o600, flag: 'wx' })
    proof.captures.push({ file: 'native-interaction-receipt.png', sha256: hash(bytes), pixels: [3024, 1898], visible, geometryEmulated: true })
    assert.deepEqual(proof.errors, []); assert.deepEqual(proof.requests, []); proof.captureChecksPassed = true
  } catch (error) { proof.failure = String(error); throw error }
  finally {
    await cdp?.detach().catch(() => {}); await browser?.close().catch(() => {})
    save(join(output, 'proof.json'), proof)
  }
  return proof
}

if (resolve(process.argv[1] ?? '') === import.meta.filename) {
  const [operation, root] = process.argv.slice(2)
  try {
    if (operation !== 'capture') throw new Error('Use the authorized main-display supervisor to prepare and launch this proof')
    await captureNativeInteractionPreview(root, read(join(root, 'scope.json')))
  } finally { stop() }
}
