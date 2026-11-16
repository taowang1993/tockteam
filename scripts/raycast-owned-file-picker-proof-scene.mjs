// Private FilePicker scenes. File choices remain manual; the separately selected
// lifecycle scenes open only the fixed empty chooser and supply no native input.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { constants as fsConstants, closeSync, fstatSync, lstatSync, openSync, realpathSync, readdirSync, readSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

export const OWNED_FILE_PICKER_FIXTURE_ID = 'owned-file-picker-proof'
export const OWNED_FILE_PICKER_COMMAND = 'check-files'
export const OWNED_FILE_PICKER_DIGEST = '9fff0a3d830a2a143bdfd76ff9286164aedea300efdc894c08f189ae333ebab4'

// One-time preparation through the existing authenticated owned-Main inspector.
// Do not call launcher.show here: its focusSearch event closes the open form.
// This is explicit verification setup, not evidence of default focus behavior.
export async function activateOwnedFilePickerWindow(userData) {
  const check = (condition, message) => { if (!condition) throw Error(message) }
  check(process.platform === 'darwin' && process.type === 'browser' && process.connected === true,
    'File-picker activation requires the owned macOS Electron Main')
  const { createRequire } = process.getBuiltinModule('module'), { join } = process.getBuiltinModule('path')
  const { pathToFileURL } = process.getBuiltinModule('url')
  const { app, BrowserWindow } = createRequire(process.execPath)('electron')
  check(app.isPackaged && app.isReady() && typeof userData === 'string'
    && /^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+\/user-data$/u.test(userData)
    && app.getPath('userData') === userData, 'File-picker activation requires the ready private packaged app')
  const flag = '--tockteam-launcher-owned-file-picker-proof'
  check(process.argv.filter(value => value === flag).length === 1
    && process.argv.includes('--tockteam-launcher-installed-first-use-smoke')
    && process.argv[1] === '--use-mock-keychain'
    && process.argv.filter(value => value === '--user-data-dir' || value.startsWith('--user-data-dir=')).length === 1
    && process.argv.includes('--user-data-dir=' + userData)
    && !process.argv.includes('--toggle')
    && !process.argv.some(value => value.startsWith('--tockteam-launcher-') && value.includes('-proof') && value !== flag),
  'File-picker activation requires the dedicated file-picker mode')
  check(process.env.TOCKTEAM_INSTALLED_SMOKE === '1'
    && process.env.TOCKTEAM_LAUNCHER_FILE_PICKER_FOREGROUND_APPROVED === '1'
    && process.env.TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF === '1'
    && /^[a-f0-9]{64}$/u.test(process.env.TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE ?? '')
    && process.env.TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF !== '1'
    && process.env.TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF !== '1',
  'File-picker activation requires the approved foreground isolation')
  check(app[Symbol.for('tockteam.owned-file-picker-sheet-observation')] === undefined
    && app[Symbol.for('tockteam.owned-file-picker-quit-request')] === undefined,
  'File-picker activation must precede observation and quit')
  const key = Symbol.for('tockteam.owned-file-picker-window-activation')
  check(app[key] === undefined, 'File-picker activation was already requested')
  const url = pathToFileURL(join(app.getAppPath(), 'dist', 'launcher.html')).href
  const owners = () => BrowserWindow.getAllWindows().filter(value => !value.isDestroyed()
    && !value.webContents.isDestroyed() && value.webContents.getURL() === url)
  const windows = owners()
  check(windows.length === 1, 'Expected one owned file-picker window for activation')
  const window = windows[0], contents = window.webContents, frame = contents.mainFrame
  const state = () => {
    const current = owners()
    check(current.length === 1 && current[0] === window && window.webContents === contents
      && contents.mainFrame === frame, 'File-picker activation owner changed')
    return { visible: window.isVisible(), focused: window.isFocused(), focusable: window.isFocusable() }
  }
  const before = state()
  Object.defineProperty(app, key, { value: true })
  let after = before
  const activationRequested = before.focusable
  if (activationRequested) {
    app.focus({ steal: true })
    window.show()
    window.focus()
    const deadline = Date.now() + 5000
    after = state()
    while (!(after.visible && after.focused && after.focusable) && after.focusable && Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 50))
      after = state()
    }
  }
  return { succeeded: true, pid: process.pid, executable: process.execPath,
    windowId: window.id, webContentsId: contents.id, before, after, activationRequested,
    ready: after.visible && after.focused && after.focusable, defaultFocusBehaviorTested: false }
}

// Serialized into the existing authenticated owned-Main inspector. The native
// observer is verification-only and cannot open, close or focus a file dialog.
export function observeOwnedFilePickerSheet(userData, observerProof, operation) {
  const check = (condition, message) => { if (!condition) throw Error(message) }
  check(process.platform === 'darwin' && process.type === 'browser' && process.connected === true,
    'File sheet observation requires the owned macOS Electron Main')
  check(['arm', 'read', 'release'].includes(operation), 'Invalid file sheet observation operation')
  const fs = process.getBuiltinModule('fs'), paths = process.getBuiltinModule('path')
  const { createHash } = process.getBuiltinModule('crypto'), { createRequire } = process.getBuiltinModule('module')
  const { pathToFileURL } = process.getBuiltinModule('url'), require = createRequire(process.execPath)
  const { app, BrowserWindow } = require('electron')
  check(app.isPackaged && app.isReady(), 'File sheet observation requires the ready packaged app')
  check(typeof userData === 'string' && /^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+\/user-data$/u.test(userData)
    && app.getPath('userData') === userData, 'File sheet observation requires its private profile')
  const flag = '--tockteam-launcher-owned-file-picker-proof'
  check(process.argv.filter(value => value === flag).length === 1
    && process.argv.includes('--tockteam-launcher-installed-first-use-smoke')
    && process.argv[1] === '--use-mock-keychain'
    && process.argv.filter(value => value === '--user-data-dir' || value.startsWith('--user-data-dir=')).length === 1
    && process.argv.includes('--user-data-dir=' + userData)
    && !process.argv.includes('--toggle')
    && !process.argv.some(value => value.startsWith('--tockteam-launcher-') && value.includes('-proof') && value !== flag),
  'File sheet observation requires the dedicated file-picker mode')
  check(process.env.TOCKTEAM_INSTALLED_SMOKE === '1'
    && process.env.TOCKTEAM_LAUNCHER_FILE_PICKER_FOREGROUND_APPROVED === '1'
    && process.env.TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF === '1'
    && /^[a-f0-9]{64}$/u.test(process.env.TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE ?? '')
    && process.env.TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF !== '1'
    && process.env.TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF !== '1',
  'File sheet observation requires the approved foreground isolation')
  check(observerProof && Object.keys(observerProof).sort().join(',') === 'bytes,path,sha256'
    && typeof observerProof.path === 'string' && paths.isAbsolute(observerProof.path)
    && paths.basename(observerProof.path) === 'native-menu-observer.node'
    && Number.isSafeInteger(observerProof.bytes) && observerProof.bytes > 0 && observerProof.bytes <= 8 * 1024 * 1024
    && typeof observerProof.sha256 === 'string' && /^[a-f0-9]{64}$/u.test(observerProof.sha256),
  'Invalid private file sheet observer pin')
  const key = Symbol.for('tockteam.owned-file-picker-sheet-observation')
  let witness = app[key]
  if (operation === 'arm') check(witness === undefined, 'A file sheet observation is already active')
  else check(witness, 'File sheet observation is not armed')
  const url = pathToFileURL(paths.join(app.getAppPath(), 'dist', 'launcher.html')).href
  let window
  if (operation === 'arm') {
    const windows = BrowserWindow.getAllWindows().filter(value => !value.isDestroyed()
      && !value.webContents.isDestroyed() && value.webContents.getURL() === url)
    check(windows.length === 1, 'Expected one owned file-picker window')
    window = windows[0]
    const state = { visible: window.isVisible(), focused: window.isFocused(), focusable: window.isFocusable() }
    check(state.visible && state.focused && state.focusable, 'Owned file-picker window must be visible and focused: ' + JSON.stringify(state))
  } else {
    window = witness.window
    check(witness.userData === userData && witness.url === url
      && witness.observerPath === observerProof.path && witness.observerSha256 === observerProof.sha256,
    'File sheet observation owner or pin changed')
    if (!window.isDestroyed()) {
      check(window.webContents === witness.contents && !witness.contents.isDestroyed()
        && witness.contents.mainFrame === witness.frame && witness.contents.getURL() === url,
      'File sheet observation owner changed')
    }
  }
  const identity = stat => ['dev', 'ino', 'uid', 'mode', 'nlink', 'size', 'mtimeNs', 'ctimeNs'].map(name => String(stat[name])).join(':')
  const before = fs.lstatSync(observerProof.path, { bigint: true })
  check(before.isFile() && !before.isSymbolicLink() && before.nlink === 1n && before.uid === BigInt(process.getuid())
    && (Number(before.mode) & 0o077) === 0 && before.size === BigInt(observerProof.bytes)
    && fs.realpathSync(observerProof.path) === observerProof.path, 'Private file sheet observer identity changed')
  check(operation === 'arm' || identity(before) === witness.pinIdentity, 'Private file sheet observer changed after arming')
  const descriptor = fs.openSync(observerProof.path, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK)
  let bytes
  try {
    check(identity(fs.fstatSync(descriptor, { bigint: true })) === identity(before), 'Private file sheet observer changed before reading')
    const buffer = Buffer.alloc(observerProof.bytes + 1)
    let length = 0
    while (length < buffer.length) {
      const count = fs.readSync(descriptor, buffer, length, buffer.length - length, length)
      if (count === 0) break
      length += count
    }
    check(length === observerProof.bytes, 'Private file sheet observer size changed while reading')
    bytes = buffer.subarray(0, length)
    check(identity(fs.fstatSync(descriptor, { bigint: true })) === identity(before), 'Private file sheet observer changed while reading')
  } finally { fs.closeSync(descriptor) }
  check(identity(fs.lstatSync(observerProof.path, { bigint: true })) === identity(before)
    && createHash('sha256').update(bytes).digest('hex') === observerProof.sha256, 'Private file sheet observer digest changed')
  const observer = require(observerProof.path)
  for (const name of ['beginFileDialogObservation', 'inspectFileDialogObservation', 'releaseFileDialogObservation'])
    check(typeof Object.getOwnPropertyDescriptor(observer, name)?.value === 'function', 'Pinned file sheet observer operation is unavailable')
  if (witness) check(observer === witness.observer, 'Loaded file sheet observer changed')
  const parse = (serialized, expectedOperation = operation) => {
    check(typeof serialized === 'string' && Buffer.byteLength(serialized) <= 16384, 'Native file sheet snapshot exceeded its bound')
    const snapshot = JSON.parse(serialized)
    // Preserve a recoverable native lease ID even if another snapshot field is
    // malformed. An unparseable response stays fenced until app teardown.
    if (expectedOperation === 'arm' && Number.isSafeInteger(snapshot?.observationId)
      && snapshot.observationId >= 1 && snapshot.observationId <= 32) witness.observationId = snapshot.observationId
    const booleans = ['panelObserved', 'parentListedInAppWindows', 'parentVisible', 'parentKey', 'panelVisible', 'panelAttached',
      'panelListedByParent', 'panelHasParent', 'panelIsAttachedSheet', 'panelKey', 'differentSheetPresent']
    const keys = ['observationId', 'parentSheetCount', 'flags', ...booleans, ...(expectedOperation === 'release' ? ['released'] : [])].sort()
    check(snapshot && Object.keys(snapshot).sort().join(',') === keys.join(',')
      && Number.isSafeInteger(snapshot.observationId) && snapshot.observationId >= 1 && snapshot.observationId <= 32
      && Number.isSafeInteger(snapshot.parentSheetCount) && snapshot.parentSheetCount >= 0 && snapshot.parentSheetCount <= 16
      && booleans.every(name => typeof snapshot[name] === 'boolean')
      && (expectedOperation !== 'release' || snapshot.released === true), 'Invalid native file sheet snapshot')
    if (snapshot.panelObserved) check(snapshot.flags
      && Object.keys(snapshot.flags).sort().join(',') === 'allowsMultipleSelection,canChooseDirectories,canChooseFiles,showsHiddenFiles'
      && Object.values(snapshot.flags).every(value => typeof value === 'boolean'), 'Invalid native file sheet flags')
    else check(snapshot.flags === null && !snapshot.panelVisible && !snapshot.panelAttached && !snapshot.panelListedByParent
      && !snapshot.panelHasParent && !snapshot.panelIsAttachedSheet && !snapshot.panelKey, 'Invalid unobserved file sheet snapshot')
    return snapshot
  }
  let snapshot
  if (operation === 'arm') {
    // Keep custody before parsing so a failed readback can still be released.
    const serialized = observer.beginFileDialogObservation(window.getNativeWindowHandle())
    witness = { userData, url, window, contents: window.webContents, frame: window.webContents.mainFrame,
      windowId: window.id, webContentsId: window.webContents.id, observer, observerPath: observerProof.path,
      observerSha256: observerProof.sha256, pinIdentity: identity(before), observationId: undefined }
    Object.defineProperty(app, key, { value: witness, configurable: true })
    try {
      snapshot = parse(serialized)
      check(!snapshot.panelObserved && snapshot.parentSheetCount === 0 && !snapshot.differentSheetPresent
        && snapshot.parentListedInAppWindows && snapshot.parentVisible && snapshot.parentKey, 'File sheet observation requires an empty focused owner baseline')
    } catch (error) {
      if (Number.isSafeInteger(witness.observationId)) {
        try {
          const released = observer.releaseFileDialogObservation(witness.observationId)
          delete app[key]
          const cleanup = parse(released, 'release')
          check(cleanup.observationId === witness.observationId, 'Native file sheet observation identity changed during release')
        } catch (cleanupError) { throw new AggregateError([error, cleanupError], 'File sheet observation failed and release was not verified') }
      }
      throw error
    }
  } else {
    check(Number.isSafeInteger(witness.observationId), 'Native file sheet observation identity is unavailable')
    const serialized = operation === 'release' ? observer.releaseFileDialogObservation(witness.observationId)
      : observer.inspectFileDialogObservation(witness.observationId)
    if (operation === 'release') delete app[key]
    snapshot = parse(serialized)
    check(snapshot.observationId === witness.observationId, 'Native file sheet observation identity changed')
  }
  return { succeeded: true, pid: process.pid, executable: process.execPath,
    windowId: witness.windowId, webContentsId: witness.webContentsId, ownerDestroyed: window.isDestroyed(), snapshot }
}

export async function runOwnedFilePickerTimeoutProof({ page, phase, activeChildren, signal, observe, expectedOwner, onEvidence = () => {}, waitMs = 90000 }) {
  assert.ok(Number.isSafeInteger(waitMs) && waitMs > 0 && waitMs <= 90000, 'Invalid native file-picker timeout observation bound')
  signal.throwIfAborted()
  const evidence = { checksPassed: false, nativeSheetObserved: false, originalNativeSheetDetached: false,
    timeoutMessageObserved: false, originalChildRetired: false, completeFilePickerAcceptance: false,
    runnerSelectedFiles: false, observations: [], childWitnesses: [...activeChildren()] }
  assert.equal(evidence.childWitnesses.length, 1, 'Exactly one original FilePicker command child is required')
  const publish = () => onEvidence(evidence)
  const deadline = Date.now() + waitMs
  // Each poll authenticates a new Main inspector connection. One second is
  // enough to observe a 60-second request without flooding its bounded log.
  const pause = end => new Promise(resolve => setTimeout(resolve, Math.min(1000, Math.max(1, end - Date.now()))))
  let armed, armedLease = false, failure
  const sameOwner = value => {
    assert.equal(value.succeeded, true)
    assert.equal(value.ownerDestroyed, false, 'The timeout must keep its original owner window')
    if (expectedOwner) for (const key of ['pid', 'executable', 'windowId', 'webContentsId'])
      assert.equal(value[key], expectedOwner[key], 'Native file-picker observation differs from its prepared owner')
    if (armed) for (const key of ['pid', 'executable', 'windowId', 'webContentsId']) assert.equal(value[key], armed[key], 'Native file-picker observation owner changed')
    if (armed) assert.equal(value.snapshot.observationId, armed.snapshot.observationId, 'Native file-picker observation identity changed')
    assert.equal(value.snapshot.differentSheetPresent, false, 'Another native sheet replaced the original file dialog')
    return value
  }
  const take = async operation => {
    if (operation !== 'release') signal.throwIfAborted()
    const value = await observe(operation)
    if (operation === 'arm') armedLease = true
    // Keep raw readback before validation, including a failed or replaced owner.
    const previous = evidence.observations.at(-1)
    if (!previous || operation !== 'read' || JSON.stringify(previous.value) !== JSON.stringify(value)) {
      assert.ok(evidence.observations.length < 128, 'Native file-picker observation budget exceeded')
      evidence.observations.push({ operation, observedAt: new Date().toISOString(), value })
      publish()
    }
    return sameOwner(value)
  }
  const detached = snapshot => snapshot.panelObserved && !snapshot.panelVisible && !snapshot.panelAttached
    && !snapshot.panelListedByParent && !snapshot.panelHasParent && !snapshot.panelIsAttachedSheet && !snapshot.panelKey
    && snapshot.parentSheetCount === 0
  try {
    const error = page.getByText('File selection timed out', { exact: true })
    assert.equal(await error.isVisible(), false, 'A stale timeout error was already visible before the file request')
    phase('file-picker-native-timeout-arming')
    armed = await take('arm')
    assert.equal(armed.snapshot.panelObserved, false)
    phase('file-picker-native-timeout-opening')
    await page.getByRole('button', { name: 'Files Only', exact: true }).click()
    const pendingDeadline = Math.min(deadline, Date.now() + 10000)
    while (!evidence.nativeSheetObserved) {
      const current = await take('read'), snapshot = current.snapshot
      if (snapshot.panelObserved && snapshot.panelVisible && snapshot.panelAttached && snapshot.panelListedByParent
        && snapshot.panelHasParent && snapshot.panelIsAttachedSheet && snapshot.parentSheetCount === 1
        && snapshot.parentListedInAppWindows && snapshot.parentVisible) {
        assert.deepEqual(snapshot.flags, { canChooseFiles: true, canChooseDirectories: false, showsHiddenFiles: false, allowsMultipleSelection: false })
        assert.deepEqual(activeChildren(), evidence.childWitnesses, 'The original command child changed before its native sheet was observed')
        evidence.nativeSheetObserved = true
        evidence.pending = current
        phase('file-picker-native-pending-observed'); publish()
        break
      }
      assert.ok(Date.now() < pendingDeadline, 'The original native file sheet was not observed pending')
      await pause(pendingDeadline)
    }
    phase('file-picker-native-timeout-waiting')
    while (true) {
      const current = await take('read')
      if (await error.isVisible()) {
        assert.equal(await error.count(), 1, 'Expected one original command timeout error')
        evidence.timeoutMessageObserved = true
      }
      evidence.originalNativeSheetDetached = detached(current.snapshot)
      const children = activeChildren()
      if (children.length) assert.deepEqual(children, evidence.childWitnesses, 'Another command child replaced the original timeout owner')
      evidence.originalChildRetired = children.length === 0
      publish()
      if (evidence.timeoutMessageObserved && evidence.originalNativeSheetDetached && evidence.originalChildRetired) {
        evidence.finished = current
        phase('file-picker-native-timeout-dismissed')
        break
      }
      assert.ok(Date.now() < deadline, 'Native file-picker timeout teardown was not fully observed')
      await pause(deadline)
    }
  } catch (error) { failure = error }
  finally {
    if (armedLease) try {
      // Releasing this read-only observer never closes the dialog itself.
      evidence.released = await take('release')
      assert.equal(evidence.released.snapshot.released, true)
      if (!failure) assert.ok(detached(evidence.released.snapshot), 'The original native file sheet reappeared before observer release')
    } catch (error) { failure = failure ? new AggregateError([failure, error], 'Native file-picker check and observer release failed') : error }
  }
  evidence.checksPassed = !failure
  publish()
  if (failure) { Object.assign(failure, { filePickerTimeoutEvidence: evidence }); throw failure }
  return evidence
}

/** Separate approved interruption cases; the accepted timeout scene is never replayed. */
export async function runOwnedFilePickerInterruptionProof({ kind, page, phase, activeChildren, signal, observe, interrupt,
  expectedOwner, onEvidence = () => {}, waitMs = 30000 }) {
  assert.ok(['owner-close', 'replacement'].includes(kind), 'Invalid native FilePicker interruption case')
  assert.ok(Number.isSafeInteger(waitMs) && waitMs > 0 && waitMs <= 30000, 'Invalid native interruption observation bound')
  assert.equal(typeof interrupt, 'function'); assert.ok(expectedOwner)
  signal.throwIfAborted()
  const evidence = { kind, checksPassed: false, nativeSheetObserved: false, originalNativeSheetDetached: false,
    originalChildRetired: false, ownerDestroyedObserved: false, replacementChildObserved: false,
    childWitnesses: [...activeChildren()], replacementChildren: [], observations: [],
    completeFilePickerAcceptance: false, runnerSelectedFiles: false }
  assert.equal(evidence.childWitnesses.length, 1, 'Exactly one original FilePicker command child is required')
  assert.ok(evidence.childWitnesses.every(value => typeof value === 'string' && value.length > 0))
  const publish = () => onEvidence(evidence), deadline = Date.now() + waitMs
  const withinDeadline = () => assert.ok(Date.now() < deadline, 'Native interruption observation exceeded its time bound')
  const pause = end => new Promise(resolve => setTimeout(resolve, Math.min(1000, Math.max(1, end - Date.now()))))
  let armed, lease = false, interrupted = false, failure
  const invoke = async (callback, cleanup = false) => {
    const controller = new AbortController()
    const requestSignal = cleanup ? controller.signal : AbortSignal.any([signal, controller.signal])
    requestSignal.throwIfAborted()
    let timer, onAbort
    const aborted = new Promise((_, reject) => {
      onAbort = () => reject(requestSignal.reason ?? Error('Native interruption request aborted'))
      requestSignal.addEventListener('abort', onAbort, { once: true })
      timer = setTimeout(() => controller.abort(Error('Native interruption request exceeded its time bound')),
        Math.max(1, cleanup ? Math.min(waitMs, 10000) : deadline - Date.now()))
    })
    try { return await Promise.race([Promise.resolve().then(() => callback(requestSignal)), aborted]) }
    finally { clearTimeout(timer); requestSignal.removeEventListener('abort', onAbort) }
  }
  const take = async operation => {
    if (operation !== 'release') { signal.throwIfAborted(); withinDeadline() }
    const value = await invoke(requestSignal => {
      // A lost arm response may still have allocated the original native lease.
      if (operation === 'arm') lease = true
      return observe(operation, requestSignal)
    }, operation === 'release')
    const previous = evidence.observations.at(-1)
    if (!previous || operation !== 'read' || JSON.stringify(previous.value) !== JSON.stringify(value)) {
      assert.ok(evidence.observations.length < 128, 'Native interruption observation budget exceeded')
      evidence.observations.push({ operation, observedAt: new Date().toISOString(), value }); publish()
    }
    assert.equal(value.succeeded, true)
    for (const key of ['pid', 'executable', 'windowId', 'webContentsId'])
      assert.equal(value[key], expectedOwner[key], 'Native interruption owner changed')
    if (armed) assert.equal(value.snapshot.observationId, armed.snapshot.observationId, 'Native interruption observation identity changed')
    assert.equal(value.snapshot.differentSheetPresent, false, 'Another sheet replaced the original native panel')
    if (!interrupted || kind === 'replacement') assert.equal(value.ownerDestroyed, false, 'Original FilePicker owner was unexpectedly destroyed')
    if (operation !== 'release') withinDeadline()
    return value
  }
  const detached = snapshot => snapshot.panelObserved && !snapshot.panelVisible && !snapshot.panelAttached
    && !snapshot.panelListedByParent && !snapshot.panelHasParent && !snapshot.panelIsAttachedSheet
    && !snapshot.panelKey && snapshot.parentSheetCount === 0
  try {
    phase('file-picker-' + kind + '-arming'); armed = await take('arm')
    assert.equal(armed.snapshot.panelObserved, false)
    await invoke(() => page.getByRole('button', { name: 'Files Only', exact: true }).click({ timeout: Math.max(1, deadline - Date.now()) }))
    const pendingDeadline = Math.min(deadline, Date.now() + 10000)
    while (true) {
      const value = await take('read'), snapshot = value.snapshot
      assert.ok(Date.now() < pendingDeadline, 'The original native file sheet was not observed within the pending bound')
      if (snapshot.panelObserved && snapshot.panelVisible && snapshot.panelAttached && snapshot.panelListedByParent
        && snapshot.panelHasParent && snapshot.panelIsAttachedSheet && snapshot.parentSheetCount === 1
        && snapshot.parentListedInAppWindows && snapshot.parentVisible) {
        assert.deepEqual(snapshot.flags, { canChooseFiles: true, canChooseDirectories: false, showsHiddenFiles: false, allowsMultipleSelection: false })
        assert.deepEqual(activeChildren(), evidence.childWitnesses, 'Original FilePicker command changed before interruption')
        evidence.nativeSheetObserved = true; evidence.pending = value; publish(); break
      }
      assert.ok(Date.now() < pendingDeadline, 'The original native file sheet was not observed pending')
      await pause(pendingDeadline)
    }
    phase('file-picker-' + kind + '-interrupting'); interrupted = true
    withinDeadline()
    evidence.interruption = await invoke(requestSignal => interrupt(requestSignal)); publish()
    withinDeadline()
    assert.equal(evidence.interruption.succeeded, true)
    assert.equal(evidence.interruption.kind, kind); assert.equal(evidence.interruption.interruptionRequested, true)
    for (const key of ['pid', 'executable', 'windowId', 'webContentsId'])
      assert.equal(evidence.interruption[key], expectedOwner[key], 'Native interruption request owner changed')
    while (true) {
      const value = await take('read'), children = activeChildren()
      assert.ok(children.every(child => typeof child === 'string' && child.length > 0))
      evidence.originalNativeSheetDetached = detached(value.snapshot)
      evidence.originalChildRetired = !children.includes(evidence.childWitnesses[0])
      evidence.ownerDestroyedObserved = value.ownerDestroyed === true
      const replacements = children.filter(child => !evidence.childWitnesses.includes(child))
      if (kind === 'owner-close') assert.deepEqual(replacements, [], 'Another command appeared during owner-window close')
      else if (replacements.length) {
        assert.equal(replacements.length, 1, 'Unexpected replacement command children')
        if (evidence.replacementChildren.length) assert.deepEqual(replacements, evidence.replacementChildren, 'Replacement command changed')
        evidence.replacementChildren = [...replacements]; evidence.replacementChildObserved = true
      }
      publish()
      const ownerSettled = kind === 'owner-close'
        ? value.ownerDestroyed && !value.snapshot.parentVisible && !value.snapshot.parentKey && children.length === 0
        : !value.ownerDestroyed && children.length === 1 && evidence.replacementChildObserved
      if (evidence.originalNativeSheetDetached && evidence.originalChildRetired && ownerSettled) {
        evidence.finished = value; phase('file-picker-' + kind + '-detached'); break
      }
      assert.ok(Date.now() < deadline, 'Native interruption teardown was not fully observed')
      await pause(deadline)
    }
  } catch (error) { failure = error }
  finally {
    if (lease) try {
      evidence.released = await take('release')
      assert.equal(evidence.released.snapshot.released, true)
      if (!failure) assert.ok(detached(evidence.released.snapshot), 'The original panel reappeared before observer release')
    } catch (error) { failure = failure ? new AggregateError([failure, error], 'Native interruption and observer release failed') : error }
  }
  evidence.checksPassed = !failure; publish()
  if (failure) { Object.assign(failure, { filePickerInterruptionEvidence: evidence }); throw failure }
  return evidence
}

// Separate from the read-only observer. Only the new, explicitly selected
// interruption mode may close this owned window or restart its fixed fixture.
export async function requestOwnedFilePickerInterruption(userData, kind, windowId) {
  const check = (condition, message) => { if (!condition) throw Error(message) }
  check(process.platform === 'darwin' && process.type === 'browser' && process.connected === true,
    'File-picker interruption requires the owned macOS Main')
  check(['owner-close', 'replacement'].includes(kind) && Number.isSafeInteger(windowId) && windowId > 0,
    'Invalid FilePicker interruption request')
  const { createRequire } = process.getBuiltinModule('module'), { join } = process.getBuiltinModule('path')
  const { pathToFileURL } = process.getBuiltinModule('url')
  const { app, BrowserWindow } = createRequire(process.execPath)('electron')
  check(app.isPackaged && app.isReady() && typeof userData === 'string'
    && /^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+\/user-data$/u.test(userData)
    && app.getPath('userData') === userData, 'File-picker interruption requires its ready private app')
  const flag = '--tockteam-launcher-owned-file-picker-proof'
  check(process.argv[1] === '--use-mock-keychain'
    && process.argv.filter(value => value === flag).length === 1
    && process.argv.includes('--tockteam-launcher-installed-first-use-smoke')
    && process.argv.filter(value => value === '--user-data-dir' || value.startsWith('--user-data-dir=')).length === 1
    && process.argv.includes('--user-data-dir=' + userData) && !process.argv.includes('--toggle')
    && !process.argv.some(value => value.startsWith('--tockteam-launcher-') && value.includes('-proof') && value !== flag)
    && process.env.TOCKTEAM_INSTALLED_SMOKE === '1'
    && process.env.TOCKTEAM_LAUNCHER_FILE_PICKER_FOREGROUND_APPROVED === '1'
    && process.env.TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF === '1'
    && process.env.TOCKTEAM_LAUNCHER_FILE_PICKER_INTERRUPTION === kind
    && /^[a-f0-9]{64}$/u.test(process.env.TOCKTEAM_LAUNCHER_VISUAL_PROOF_NONCE ?? '')
    && process.env.TOCKTEAM_LAUNCHER_INACTIVE_VISUAL_PROOF !== '1'
    && process.env.TOCKTEAM_LAUNCHER_HIDDEN_VISUAL_PROOF !== '1',
  'File-picker interruption requires its separately approved mode')
  const key = Symbol.for('tockteam.owned-file-picker-interruption')
  check(app[key] === undefined, 'File-picker interruption was already requested')
  const witness = app[Symbol.for('tockteam.owned-file-picker-sheet-observation')]
  const url = pathToFileURL(join(app.getAppPath(), 'dist', 'launcher.html')).href
  const window = witness?.window, contents = witness?.contents
  check(witness && witness.userData === userData && witness.url === url && witness.windowId === windowId
    && window && !window.isDestroyed() && window.id === windowId
    && contents === window.webContents && !contents.isDestroyed() && contents.id === witness.webContentsId
    && contents.mainFrame === witness.frame && contents.getURL() === url
    && BrowserWindow.getAllWindows().filter(value => !value.isDestroyed() && !value.webContents.isDestroyed()
      && value.webContents.getURL() === url).length === 1, 'File-picker interruption owner changed')
  const inspect = Object.getOwnPropertyDescriptor(witness.observer, 'inspectFileDialogObservation')?.value
  check(typeof inspect === 'function' && Number.isSafeInteger(witness.observationId), 'Native observation is not armed')
  const raw = inspect(witness.observationId)
  check(typeof raw === 'string' && Buffer.byteLength(raw) <= 16384, 'Native interruption snapshot exceeded its bound')
  const snapshot = JSON.parse(raw)
  const booleans = ['panelObserved', 'parentListedInAppWindows', 'parentVisible', 'parentKey', 'panelVisible',
    'panelAttached', 'panelListedByParent', 'panelHasParent', 'panelIsAttachedSheet', 'panelKey', 'differentSheetPresent']
  check(snapshot && Object.keys(snapshot).sort().join(',') === [...booleans, 'observationId', 'parentSheetCount', 'flags'].sort().join(',')
    && booleans.every(name => typeof snapshot[name] === 'boolean')
    && snapshot.observationId === witness.observationId && snapshot.panelObserved && snapshot.parentSheetCount === 1
    && snapshot.panelVisible && snapshot.panelAttached && snapshot.panelListedByParent && snapshot.panelHasParent
    && snapshot.panelIsAttachedSheet && snapshot.parentListedInAppWindows && snapshot.parentVisible
    && !snapshot.differentSheetPresent && snapshot.flags
    && Object.keys(snapshot.flags).sort().join(',') === 'allowsMultipleSelection,canChooseDirectories,canChooseFiles,showsHiddenFiles'
    && snapshot.flags.canChooseFiles === true && snapshot.flags.canChooseDirectories === false
    && snapshot.flags.showsHiddenFiles === false && snapshot.flags.allowsMultipleSelection === false,
  'File-picker interruption requires its original pending Files Only sheet')
  const webContentsId = witness.webContentsId
  Object.defineProperty(app, key, { value: { kind, userData, window, windowId, webContentsId } })
  if (kind === 'owner-close') window.close()
  else {
    const opened = await contents.executeJavaScript(`(async()=>{
      const bridge=window.tockteamLauncher, digest='9fff0a3d830a2a143bdfd76ff9286164aedea300efdc894c08f189ae333ebab4';
      if(!bridge)throw Error('Owned launcher bridge unavailable');
      const state=await bridge.userRaycastState();
      if(!state.installed||!state.enabled||state.digest!==digest||state.selectedId!=='legacy')throw Error('Approved file-picker fixture changed');
      await bridge.userRaycastOpen({digest,arguments:{},installationId:state.selectedId});return {opened:true};
    })()`)
    check(opened?.opened === true && !window.isDestroyed() && window.webContents === contents
      && !contents.isDestroyed() && contents.mainFrame === witness.frame && contents.getURL() === url,
    'Replacement command owner changed')
  }
  return { succeeded: true, pid: process.pid, executable: process.execPath, kind, windowId, webContentsId,
    interruptionRequested: true, nativeBeforeAction: snapshot }
}

// Called only after the scene has released its read-only native observer.
export function requestOwnedFilePickerQuit(userData, windowId) {
  const check = (value, message) => { if (!value) throw Error(message) }
  check(process.platform === 'darwin' && process.type === 'browser' && process.connected === true,
    'File-picker quit requires the owned macOS Electron Main')
  const { createRequire } = process.getBuiltinModule('module'), { join } = process.getBuiltinModule('path')
  const { pathToFileURL } = process.getBuiltinModule('url')
  const { app, BrowserWindow } = createRequire(process.execPath)('electron')
  check(app.isPackaged && app.isReady() && app.getPath('userData') === userData
    && typeof userData === 'string' && /^\/private\/tmp\/raycast-packaged-desktop\.noindex-[A-Za-z0-9]+\/user-data$/u.test(userData),
  'File-picker quit requires the ready private packaged app')
  check(process.argv.includes('--tockteam-launcher-owned-file-picker-proof')
    && process.env.TOCKTEAM_INSTALLED_SMOKE === '1' && process.env.TOCKTEAM_LAUNCHER_FILE_PICKER_FOREGROUND_APPROVED === '1'
    && process.env.TOCKTEAM_TRUSTED_RAYCAST_DENY_EFFECTS_PROOF === '1'
    && app[Symbol.for('tockteam.owned-file-picker-sheet-observation')] === undefined,
  'File-picker quit requires its approved mode and released observer')
  const url = pathToFileURL(join(app.getAppPath(), 'dist', 'launcher.html')).href
  const windows = BrowserWindow.getAllWindows().filter(window => !window.isDestroyed()
    && !window.webContents.isDestroyed() && window.webContents.getURL() === url)
  const interruption = app[Symbol.for('tockteam.owned-file-picker-interruption')]
  const closedOwner = process.env.TOCKTEAM_LAUNCHER_FILE_PICKER_INTERRUPTION === 'owner-close'
    && interruption?.kind === 'owner-close' && interruption.userData === userData
    && interruption.windowId === windowId && interruption.window.isDestroyed() && windows.length === 0
  check((windows.length === 1 && windows[0].id === windowId) || closedOwner, 'File-picker quit owner changed')
  const key = Symbol.for('tockteam.owned-file-picker-quit-request')
  check(app[key] === undefined, 'File-picker quit was already requested')
  Object.defineProperty(app, key, { value: true })
  // Let the existing inspector finish its owned-PID postcheck before normal quit.
  setTimeout(() => app.quit(), 2000)
  return { succeeded: true, pid: process.pid, executable: process.execPath, windowId, normalQuitRequested: true }
}

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex')
const expectedMembers = Object.freeze({
  'package.json': { bytes: 434, sha256: 'f78d6e2aed2943530c36f2cf4d4f841fe43a59cfde57cc61983a25f5d023ad09' },
  'check-files.js': { bytes: 2832, sha256: '9e238137bd301b8d8712021886c4c29e8194d41bf789dd4e8a6466886a05fc34' },
  'replacement.js': { bytes: 2832, sha256: 'c48c22b42821a23b1ba07089c4351f95349f22f90488966e55aa32c0174b0c7f' },
})
const expectedSampleFiles = Object.freeze({
  '.hidden.txt': '1346a861565f64e57d5fb51b7d5ac00c50220614d9712445f980a24d19047123',
  'second.txt': '1346a861565f64e57d5fb51b7d5ac00c50220614d9712445f980a24d19047123',
  'visible.txt': '1346a861565f64e57d5fb51b7d5ac00c50220614d9712445f980a24d19047123',
})
const filePickerPath = (inputRoot, name) => join(inputRoot, 'sample', name)
const MAX_PINNED_FIXTURE_BYTES = 4096

function ownedPrivateDirectory(path, label) {
  const stat = lstatSync(path)
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === process.getuid?.()
    && (stat.mode & 0o077) === 0, `${label} must be an owned private directory`)
  assert.equal(resolve(path), path, `${label} must be canonical`)
  assert.equal(realpathSync(path), path, `${label} must not resolve through a symlink`)
  return { dev: stat.dev, ino: stat.ino, uid: stat.uid, mode: stat.mode, mtimeMs: stat.mtimeMs, ctimeMs: stat.ctimeMs }
}

function sameFileIdentity(stat) {
  return [stat.dev, stat.ino, stat.uid, stat.mode, stat.nlink, stat.size, stat.mtimeMs, stat.ctimeMs]
}

export function readPinnedOwnedFile(path, expected, label = 'FilePicker input') {
  assert.ok(Number.isSafeInteger(expected?.bytes) && expected.bytes >= 0 && expected.bytes <= MAX_PINNED_FIXTURE_BYTES,
    `${label} expected size must stay within the fixture read bound`)
  assert.match(expected?.sha256 ?? '', /^[a-f0-9]{64}$/u, `${label} SHA-256 pin must be canonical`)
  const before = lstatSync(path)
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.nlink === 1 && before.uid === process.getuid?.()
    && (before.mode & 0o077) === 0, `${label} must be an owned private regular file`)
  assert.equal(before.size, expected.bytes, `${label} size changed before reading`)
  assert.equal(resolve(path), path, `${label} path must be canonical`)
  assert.ok(Number.isInteger(fsConstants.O_NOFOLLOW) && Number.isInteger(fsConstants.O_NONBLOCK), 'No-follow bounded file reads are unavailable')
  const descriptor = openSync(path, fsConstants.O_RDONLY | fsConstants.O_NOFOLLOW | fsConstants.O_NONBLOCK)
  let bytes
  try {
    const opened = fstatSync(descriptor)
    assert.ok(opened.isFile() && !opened.isSymbolicLink(), `${label} opened object must be a regular file`)
    assert.deepEqual(sameFileIdentity(opened), sameFileIdentity(before), `${label} changed between lstat and open`)
    const buffer = Buffer.alloc(expected.bytes + 1)
    let total = 0
    while (total < buffer.length) {
      const count = readSync(descriptor, buffer, total, Math.min(1024, buffer.length - total), null)
      if (count === 0) break
      total += count
    }
    assert.equal(total, expected.bytes, `${label} byte count changed or exceeded its bound`)
    const afterDescriptor = fstatSync(descriptor)
    const afterPath = lstatSync(path)
    assert.deepEqual(sameFileIdentity(afterDescriptor), sameFileIdentity(before), `${label} changed while being read`)
    assert.deepEqual(sameFileIdentity(afterPath), sameFileIdentity(before), `${label} path changed while being read`)
    bytes = Buffer.from(buffer.subarray(0, total))
  } finally {
    closeSync(descriptor)
  }
  assert.equal(sha256(bytes), expected.sha256, `${label} source digest changed`)
  return { bytes, identity: { dev: before.dev, ino: before.ino, uid: before.uid, mode: before.mode, mtimeMs: before.mtimeMs, ctimeMs: before.ctimeMs, bytes: before.size, sha256: expected.sha256 } }
}

function checkedInputRoot(inputRoot) {
  assert.equal(typeof inputRoot, 'string', 'FilePicker input root must be supplied')
  assert.equal(resolve(inputRoot), inputRoot, 'FilePicker input root must be canonical')
  return inputRoot
}

/** Record the fixed input identity both before and after the manual app flow. */
export function snapshotOwnedFilePickerInputs(inputRoot) {
  inputRoot = checkedInputRoot(inputRoot)
  const root = ownedPrivateDirectory(inputRoot, 'FilePicker input root')
  const extensionPath = join(inputRoot, 'extension')
  const samplePath = join(inputRoot, 'sample')
  const extension = ownedPrivateDirectory(extensionPath, 'FilePicker extension source')
  const sample = ownedPrivateDirectory(samplePath, 'FilePicker sample source')
  assert.deepEqual(readdirSync(extensionPath).sort(), Object.keys(expectedMembers).sort(), 'FilePicker extension source entries changed')
  assert.deepEqual(readdirSync(samplePath).sort(), ['.hidden.txt', 'Sample Folder', 'second.txt', 'visible.txt'], 'FilePicker sample entries changed')
  const members = Object.fromEntries(Object.entries(expectedMembers).map(([name, pin]) => [name,
    readPinnedOwnedFile(join(extensionPath, name), pin, `FilePicker extension ${name}`).identity]))
  const files = Object.fromEntries(Object.entries(expectedSampleFiles).map(([name, digest]) => [name,
    readPinnedOwnedFile(filePickerPath(inputRoot, name), { bytes: 28, sha256: digest }, `FilePicker sample ${name}`).identity]))
  const folderPath = filePickerPath(inputRoot, 'Sample Folder')
  const folder = ownedPrivateDirectory(folderPath, 'FilePicker sample folder')
  assert.deepEqual(readdirSync(folderPath), [], 'FilePicker sample folder must stay empty')
  const planPath = join(inputRoot, 'fixture-plan.json')
  const { bytes: planBytes, identity: planIdentity } = readPinnedOwnedFile(planPath,
    { bytes: 3958, sha256: '8c9062e90467438bba5b29075d652efdc01d89979a5ce269dd5e86df439d4262' }, 'FilePicker fixture plan')
  const plan = JSON.parse(planBytes.toString('utf8'))
  assert.equal(plan.id, OWNED_FILE_PICKER_FIXTURE_ID)
  assert.equal(plan.extension, extensionPath)
  assert.equal(plan.sample, samplePath)
  assert.deepEqual(plan.members, Object.entries(expectedMembers).map(([name, pin]) => ({ name, ...pin })).sort((a, b) => a.name.localeCompare(b.name)))
  assert.deepEqual(plan.staged, ['check-files', 'replacement'].map(command => ({ command, title: command === 'check-files' ? 'Check File Picker' : 'Replacement File Picker', digest: OWNED_FILE_PICKER_DIGEST, mode: 'view' })))
  return Object.freeze({ root, extension, sample, members, files, folder, plan: planIdentity })
}

/** Compare after manual selection, retaining all raw snapshots in the report.
 * Only the three data files and the selected empty folder may differ in ctime.
 * This does not establish unchanged xattrs or identify why metadata changed.
 * Admission, staging, executable inputs and each bounded read stay strict.
 */
export function compareOwnedFilePickerInputsAfterInteraction(before, after) {
  const names = Object.keys(expectedSampleFiles)
  const comparable = snapshot => {
    assert.deepEqual(Object.keys(snapshot.files).sort(), [...names].sort(), 'FilePicker sample names changed')
    const withoutCtime = identity => {
      assert.ok(Number.isFinite(identity.ctimeMs), 'FilePicker sample ctime must be finite')
      const { ctimeMs, ...rest } = identity
      return rest
    }
    return { ...snapshot,
      files: Object.fromEntries(names.map(name => [name, withoutCtime(snapshot.files[name])])),
      folder: withoutCtime(snapshot.folder),
    }
  }
  assert.deepEqual(comparable(after), comparable(before), 'FilePicker contents or protected input identities changed')
  const sampleCtimeChanges = [...names.map(name => [name, before.files[name], after.files[name]]),
    ['Sample Folder', before.folder, after.folder]]
    .filter(([, previous, current]) => previous.ctimeMs !== current.ctimeMs)
    .map(([name, previous, current]) => Object.freeze({ name, beforeCtimeMs: previous.ctimeMs, afterCtimeMs: current.ctimeMs }))
  return Object.freeze({ sampleCtimeChanges: Object.freeze(sampleCtimeChanges),
    metadataScope: 'Only selected data-sample ctimes may differ; extended attributes and the origin of metadata changes are unverified.' })
}

/** Copy only the exact approved extension members into the disposable fixture root. */
export function prepareOwnedFilePickerFixture(fixtureRoot, inputRoot) {
  inputRoot = checkedInputRoot(inputRoot)
  const before = snapshotOwnedFilePickerInputs(inputRoot)
  const root = ownedPrivateDirectory(fixtureRoot, 'Staged FilePicker fixture root')
  assert.deepEqual(readdirSync(fixtureRoot), [], 'Staged FilePicker fixture root must start empty')
  for (const [name, pin] of Object.entries(expectedMembers)) {
    const { bytes } = readPinnedOwnedFile(join(inputRoot, 'extension', name), pin, `FilePicker extension ${name}`)
    writeFileSync(join(fixtureRoot, name), bytes, { mode: 0o600, flag: 'wx' })
  }
  const staged = Object.fromEntries(Object.entries(expectedMembers).map(([name, pin]) => {
    const { identity } = readPinnedOwnedFile(join(fixtureRoot, name), pin, `Staged FilePicker ${name}`)
    return [name, identity]
  }))
  assert.deepEqual(snapshotOwnedFilePickerInputs(inputRoot), before, 'FilePicker inputs changed while staging')
  const after = ownedPrivateDirectory(fixtureRoot, 'Staged FilePicker fixture root')
  assert.deepEqual([after.dev, after.ino, after.uid, after.mode], [root.dev, root.ino, root.uid, root.mode],
    'Staged FilePicker fixture root identity changed while writing')
  return Object.freeze({ id: OWNED_FILE_PICKER_FIXTURE_ID, command: OWNED_FILE_PICKER_COMMAND,
    digest: OWNED_FILE_PICKER_DIGEST, sourceRoot: inputRoot, source: before, staged })
}

/** Open only the pinned legacy fixture command through its own launcher UI. */
export async function openOwnedFilePickerCommand({ page, phase, activeChildren, signal, waitMs = 15_000 }) {
  assert.ok(page && typeof page.locator === 'function' && typeof page.getByText === 'function')
  assert.equal(typeof phase, 'function')
  assert.equal(typeof activeChildren, 'function')
  assert.ok(Number.isSafeInteger(waitMs) && waitMs > 0 && waitMs <= 15_000)
  signal.throwIfAborted()
  assert.deepEqual(activeChildren(), [], 'FilePicker setup requires an inactive command owner')
  phase('file-picker-command-opening')
  const search = page.locator('#launcher-search')
  await search.waitFor({ state: 'visible', timeout: waitMs })
  signal.throwIfAborted()
  await search.fill('Check File Picker', { timeout: waitMs })
  signal.throwIfAborted()
  const selected = page.locator('[data-result-id="user-raycast:legacy:check-files"][aria-selected="true"]')
  await selected.waitFor({ state: 'visible', timeout: waitMs })
  assert.equal(await selected.count(), 1, 'Expected the exact selected FilePicker command')
  signal.throwIfAborted()
  assert.deepEqual(activeChildren(), [], 'FilePicker command owner changed before opening')
  await search.press('Enter', { timeout: waitMs })
  signal.throwIfAborted()
  const ready = page.getByText('File Picker Ready', { exact: true })
  await ready.waitFor({ state: 'visible', timeout: waitMs })
  assert.equal(await ready.count(), 1, 'Expected one ready FilePicker form')
  signal.throwIfAborted()
  const children = activeChildren()
  assert.equal(children.length, 1, 'Exactly one owned command child must open the FilePicker form')
  phase('file-picker-command-ready-observed')
  return Object.freeze({ command: OWNED_FILE_PICKER_COMMAND, fixtureDigest: OWNED_FILE_PICKER_DIGEST,
    commandOpenRequestedByRunner: true, commandReadyObserved: true, childWitnesses: children,
    runnerSentPickerInput: false })
}

/** Observe only the exact user-visible success descriptions; never actuate the sheet. */
export async function runOwnedFilePickerProof({ page, phase, activeChildren, signal, waitMs = 20 * 60_000 }) {
  assert.ok(page && typeof page.getByText === 'function')
  assert.equal(typeof phase, 'function')
  assert.equal(typeof activeChildren, 'function')
  const waitForText = async (text, stage) => {
    signal.throwIfAborted()
    phase(stage)
    let onAbort
    const aborted = new Promise((_, reject) => {
      onAbort = () => reject(signal.reason ?? Error('Manual FilePicker proof interrupted'))
      signal.addEventListener('abort', onAbort, { once: true })
      if (signal.aborted) onAbort()
    })
    try {
      const locator = page.getByText(text, { exact: true })
      await Promise.race([locator.waitFor({ state: 'visible', timeout: waitMs }), aborted])
      assert.equal(await locator.count(), 1, `Expected one visible FilePicker status: ${text}`)
      signal.throwIfAborted()
    } finally {
      signal.removeEventListener('abort', onAbort)
    }
  }
  await waitForText('File Picker Ready', 'file-picker-command-ready')
  const children = activeChildren()
  assert.equal(children.length, 1, 'Exactly one owned command child must run the FilePicker fixture')
  await waitForText('Fixture Selections Verified', 'file-picker-selections-verified')
  assert.deepEqual(activeChildren(), children, 'The FilePicker command child changed after selection verification')
  await waitForText('Cancel Kept Selections', 'file-picker-cancel-preserved-selections')
  assert.deepEqual(activeChildren(), children, 'The FilePicker command child changed after cancellation verification')
  return Object.freeze({
    command: OWNED_FILE_PICKER_COMMAND,
    fixtureDigest: OWNED_FILE_PICKER_DIGEST,
    statuses: ['File Picker Ready', 'Fixture Selections Verified', 'Cancel Kept Selections'],
    childWitnesses: children,
    runnerSentPickerInput: false,
    nativeCancelEventObserved: false,
    nativeDialogOpenAndCancelIndependentlyObserved: false,
    verificationScope: 'Exact selected values and per-field change counts; the operator performs the sheet open/cancel steps.',
  })
}

/** Assemble immutable observations without mutating the frozen scene result. */
export function assembleOwnedFilePickerReport(flow, { sourceInputsAfterInteraction, childWitnesses } = {}) {
  assert.ok(flow && typeof flow === 'object' && Object.isFrozen(flow), 'FilePicker flow result must be frozen')
  assert.ok(sourceInputsAfterInteraction && typeof sourceInputsAfterInteraction === 'object', 'FilePicker source snapshot is required')
  assert.ok(Array.isArray(childWitnesses) && childWitnesses.length === 1, 'Exactly one FilePicker child witness is required')
  return Object.freeze({ ...flow, sourceInputsAfterInteraction, childWitnesses: [...childWitnesses] })
}
