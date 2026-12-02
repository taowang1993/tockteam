import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readFileSync, realpathSync } from 'node:fs'
import { basename, dirname, isAbsolute, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { sidecarNames } from './keyboard-sidecar-readiness.mjs'
import { pickerKeyboardSteps, summarizePickerKeyboard } from './picker-keyboard-observer.mjs'

const date = [
  ['formCalendarOpenedWithReturn', 'Open the Form Date Calendar with Return'],
  ['formCalendarEscapeRestoredFocus', 'Close Calendar with Escape and return to Form Date'],
  ['formNumericEscapeRestoredFocus', 'Press Escape in the Form Date numeric control and return to Form Date'],
  ['actionSearchFocusedWithShortcut', 'Press Command–K and focus Search Actions'],
  ['actionDateOpenedFromSearch', 'Open Pick Action Date from Search Actions with Return'],
  ['actionNumericEscapeRestoredFocus', 'Press Escape in the Action Date numeric control and return to Date and Time'],
  ['actionDateCancelRestoredFocus', 'Activate Cancel with Return and return to Pick Action Date'],
  ['inlineActionDateEscapeReturnedToSearch', 'Choose the inline Calendar day with Return, then press Escape from Pick Action Date to return to search'],
]
const confirmation = [
  ['confirmationInitialFocus', 'Verify the initial focus in Session Confirmation'],
  ['confirmationCheckboxCheckedWithSpace', 'Use Space to check Do Not Show This Message Again'],
  ['confirmationDismissedWithReturn', 'Activate Dismiss Choice with Return'],
  ['confirmationLauncherFocusRestored', 'Return focus to Open Session Confirmation'],
]
const repeat = 'formNumericEscapeRepeatStayedInForm'
const datePhase = 'date-keyboard-step-observed'
const confirmationPhase = 'confirmation-focus-step-observed'
const pickerPhase = 'picker-keyboard-step-observed'
const readyPhase = 'keyboard-session-continuation-window-started'
const witnessedPhases = new Set([readyPhase, datePhase, confirmationPhase, pickerPhase])
const pickerLabels = {
  colorOpenedWithReturn: 'Open Color with Return',
  colorRedChosenWithReturn: 'Choose Red in Color with Return',
  tagsGreenAddedWithReturn: 'Add Green in Tags with Return',
  tagsGreenRemovedWithBackspace: 'Remove Green in Tags with Delete',
}
const order = [
  ...date.slice(0, -1), ...confirmation,
  ['rememberedDismissalSaved', 'Verify the remembered confirmation choice'],
  ['actionDateCallback', 'Record one timed Action Date callback'],
  date.at(-1),
]

function readSteps(records, families, report, phase, optionalName) {
  const ids = families.map(([id]) => id)
  assert.deepEqual(Object.keys(report).filter(id => !ids.includes(id)), [], 'Unexpected step in the focus report')
  assert.ok(ids.every(id => typeof report[id] === 'boolean'), 'The focus report needs a result for every step')
  const observed = records.filter(row => row.phase === phase).map(row => row.instruction)
  assert.ok(observed.every(id => typeof id === 'string'), 'A recorder event has no step name')
  const regular = observed.filter(id => id !== optionalName)
  assert.deepEqual(regular, ids.slice(0, regular.length), 'The recorder steps are missing, duplicated or out of order')
  assert.deepEqual(regular, ids.filter(id => report[id]), 'The focus report and the recorder log disagree')
  return { regular, observed }
}

function readPickerSteps(session, records) {
  const observed = records.filter(row => row.phase === pickerPhase).map(row => row.instruction)
  if (!session.pickerFocus) {
    assert.deepEqual(observed, [], 'Picker events require the bound recorder')
    assert.equal(session.pickerKeyboard, undefined)
    return undefined
  }
  const { steps, dropdownCallback, tagsCallback } = summarizePickerKeyboard(session)
  const completed = steps.filter(step => step.observed).map(step => step.step)
  assert.deepEqual([...observed].sort(), [...completed].sort(), 'Picker focus report and transcript disagree')
  if (session.pickerKeyboard !== undefined) {
    assert.deepEqual(session.pickerKeyboard, { steps, dropdownCallback, tagsCallback },
      'Picker summary and the command visit disagree')
  }
  const labels = pickerKeyboardSteps.map(id => ({ id, label: pickerLabels[id] }))
  return {
    completed: labels.filter(step => completed.includes(step.id)),
    remaining: labels.filter(step => !completed.includes(step.id)),
    dropdownCallback, tagsCallback,
  }
}

export function recoverIpadSteps(report, transcript) {
  const session = report.keyboardSession
  assert.ok(session, 'The combined iPad report has no command session')
  const ready = transcript.findIndex(row => row.phase === readyPhase)
  const terminal = transcript.findIndex(row => row.phase === 'terminal')
  assert.ok(ready >= 0 && terminal > ready, 'The iPad form never reached its operator window or has no terminal report')
  assert.equal(transcript.filter(row => row.phase === readyPhase).length, 1)
  assert.equal(terminal, transcript.length - 1)
  assert.equal(transcript[terminal].checksPassed, report.checksPassed)
  assert.equal(typeof report.checksPassed, 'boolean')
  assert.deepEqual(JSON.parse(transcript[ready].instruction), session.operatorWindow, 'The recorded operator windows disagree')
  assert.ok(!transcript.slice(0, ready).some(row => witnessedPhases.has(row.phase)),
    'An observation preceded the operator window')
  assert.equal(session.keyboardFocus.appScoped, true)
  assert.equal(session.keyboardFocus.source, 'isolated-world-trusted-keys-and-inline-action-activation')
  const records = transcript.slice(ready + 1, terminal)
  const dateRead = readSteps(records, date, session.keyboardFocus.checks, datePhase, repeat)
  const repeatCount = dateRead.observed.filter(id => id === repeat).length
  assert.ok(repeatCount <= 1 && session.keyboardFocus.optional[repeat] === (repeatCount === 1))
  if (repeatCount === 1) {
    assert.equal(dateRead.observed.indexOf(repeat), 3, 'The Escape repeat must follow the numeric field witness')
  }

  const { ownedAlertWindows, observerFailed, ...confirmationChecks } = session.confirmationFocus
  const dialog = readSteps(records, confirmation, confirmationChecks, confirmationPhase)
  assert.ok(Number.isSafeInteger(ownedAlertWindows) && ownedAlertWindows >= 0)
  assert.equal(typeof observerFailed, 'boolean')
  if (dialog.regular.length) assert.ok(ownedAlertWindows >= 1, 'The recorded confirmation must have an owned alert')
  const confirmationObserved = ownedAlertWindows === 1
    ? dialog.regular.filter(id => !observerFailed || id !== 'confirmationLauncherFocusRestored')
    : []

  const continuation = session.continuation
  const oneVerifiedVisit = continuation?.visits?.length === 1 &&
    !session.continuationWitnessError && !session.continuationReadError
  const visit = oneVerifiedVisit ? continuation.visits[0] : undefined
  const counts = visit?.counts
  const actionDateCallback = visit?.callbackChecks?.actionDate === true &&
    counts?.formDateChanges === 0 && counts?.formDateSubmissions === 0 && counts?.actionDateChanges === 1
  const rememberedDismissalSaved = continuation?.savedDismissalError === null &&
    continuation?.savedDismissal?.exactPreviousChoice === true && counts?.confirmationRequests === 1 &&
    counts?.confirmationResponses === 1 && counts?.confirmationDismissed === 1 && counts?.confirmationConfirmed === 0
  const accepted = new Set([...dateRead.regular, ...confirmationObserved])
  if (actionDateCallback) accepted.add('actionDateCallback')
  if (rememberedDismissalSaved) accepted.add('rememberedDismissalSaved')
  const labels = order.map(([id, label]) => ({ id, label }))
  const picker = readPickerSteps(session, records)
  return {
    completed: labels.filter(step => accepted.has(step.id)),
    remaining: labels.filter(step => !accepted.has(step.id)),
    observedOptional: repeatCount === 1 ? [repeat] : [],
    recorderPassed: report.checksPassed,
    confirmationObservedInOneWindow: ownedAlertWindows === 1,
    confirmationObserverFailed: observerFailed,
    nativeCalendarPopoverVerified: false,
    spokenAnnouncementsVerified: false,
    ...(picker ? { picker } : {}),
    wholeGoalComplete: false,
  }
}

const sha = bytes => hash('sha256', bytes)
const fingerprint = stat => [stat.dev, stat.ino, stat.uid, stat.size, stat.mode, stat.nlink, stat.mtimeNs, stat.ctimeNs]
function ownedFile(path, digest, size) {
  assert.ok(isAbsolute(path) && realpathSync(path) === path, 'Use a canonical file path')
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  try {
    const before = fstatSync(fd, { bigint: true })
    assert.ok(before.isFile() && before.uid === BigInt(process.getuid()) && before.nlink === 1n &&
      (before.mode & 0o022n) === 0n && before.size <= 16n * 1024n * 1024n, 'Expected an owned evidence file')
    const bytes = readFileSync(fd)
    assert.deepEqual(fingerprint(fstatSync(fd, { bigint: true })), fingerprint(before))
    assert.deepEqual(fingerprint(lstatSync(path, { bigint: true })), fingerprint(before))
    assert.equal(bytes.length, Number(before.size))
    if (size !== undefined) assert.equal(bytes.length, size, basename(path))
    const actual = sha(bytes)
    if (digest !== undefined) assert.equal(actual, digest, basename(path))
    return { bytes, pin: { path, sha256: actual, bytes: bytes.length }, json: () => JSON.parse(bytes) }
  } finally {
    closeSync(fd)
  }
}
const readPin = ({ path, sha256, bytes }) => ownedFile(path, sha256, bytes)
function readTranscript(bytes) {
  return bytes.toString('utf8').split(/\r?\n/u).flatMap(line => {
    if (!line.startsWith('{')) return []
    const row = JSON.parse(line)
    return row && typeof row.phase === 'string' ? [row] : []
  })
}

export function recoverFromOwnedIpadSession({ statePath, terminalPath, terminalSha256 }) {
  assert.match(terminalSha256 ?? '', /^[0-9a-f]{64}$/u, 'Supply the original supervisor receipt digest')
  const state = ownedFile(statePath).json()
  assert.equal(state.guiLive, false, 'Wait for supervision to record the stopped visit')
  const terminalInput = ownedFile(terminalPath, terminalSha256)
  const terminal = terminalInput.json()
  assert.match(terminal.configDigest ?? '', /^[0-9a-f]{64}$/u, 'The terminal receipt has no configuration digest')
  const matches = Object.entries(state).filter(([key, stage]) =>
    key.startsWith('currentCombinedIpadFocus') && stage?.config?.sha256 === terminal.configDigest)
  assert.equal(matches.length, 1, 'The receipt must match exactly one recorded iPad configuration')
  const [, staged] = matches[0]
  const config = readPin(staged.config).json()
  const stage = readPin(staged.stage).json()
  assert.deepEqual(config.stage, staged.stage)
  assert.deepEqual([config.phase, config.product, stage.product, stage.checkout],
    ['operator-ipad-date-confirmation', staged.product, staged.product, config.checkout])
  assert.deepEqual(stage.runner, { path: config.worker, sha256: config.workerSha256 })
  assert.equal(terminal.folder, dirname(terminalPath))
  assert.equal(basename(terminalPath), 'session.json')
  assert.equal(dirname(terminal.folder), dirname(staged.launcher.path))
  assert.match(basename(terminal.folder), /^run-operator-ipad-date-confirmation-[A-Za-z0-9]+$/u)
  assert.deepEqual([terminal.phase, terminal.configDigest, terminal.worker, terminal.workerSha256, terminal.arguments],
    [config.phase, staged.config.sha256, config.worker, config.workerSha256, config.args])
  assert.match(terminal.approvalDigest ?? '', /^[0-9a-f]{64}$/u)
  assert.ok(terminal.terminal?.signal === null && [0, 1].includes(terminal.terminal.code), 'The original supervisor did not record a cleanly stopped child')
  assert.ok(terminal.stopReason === null || terminal.stopReason === 'Phase deadline', 'The run was interrupted before progress could be qualified')
  assert.deepEqual([terminal.launchError, terminal.cleanupError, terminal.ownedGroupRetired, terminal.remaining, terminal.securityAtStart, terminal.securityAtEnd, terminal.homePreserved],
    [null, null, true, [], false, false, true])
  assert.equal(terminal.handlerComparison.baselineMatched, true)
  assert.equal(typeof terminal.privateTmpRemoved, 'boolean')
  const sidecar = terminal.sidecar
  assert.ok(sidecarNames.includes(sidecar?.name) && sidecar.displayCount === 2 &&
    sidecar.primary === false && sidecar.mirrored === false, 'Expected one extended Sidecar display')
  assert.equal(terminal.stdout, join(terminal.folder, 'stdout.log'))
  const log = ownedFile(terminal.stdout)
  const transcript = readTranscript(log.bytes)
  const terminalLine = transcript.at(-1)
  const expectedResult = join(stage.root, 'result.json')
  assert.deepEqual([terminalLine?.phase, terminalLine?.result, terminalLine?.cleanupPassed], ['terminal', expectedResult, true])
  const input = ownedFile(expectedResult)
  const report = input.json()
  const approved = report.keyboardSessionApprovalAssertion
  assert.deepEqual([report.root, report.sourceRevision, report.keyboardSessionOnly, approved.mode, approved.approvalReceiptVerified, report.cleanupPassed],
    [stage.root, config.checkout, true, 'stage-and-wait', true, true])
  assert.deepEqual([report.securityAgentAppeared, report.changedProtectedFiles, report.remainingOwned, report.unownedGroupMatches, report.unownedMarkerMatches],
    [false, [], [], [], []])
  assert.deepEqual([report.packageProof.asarSha256, report.asarUnchanged, report.nativeUnchanged,
    report.sourceAsarUnchanged, report.sourceNativeUnchanged, report.sourceBundleMatches, report.progressFailure],
    [stage.asar, true, true, true, true, true, undefined])
  assert.deepEqual(report.privateInstallation.preparedKeyboardSessionCopy, { ...stage.manifest, adoptedWithoutRecopy: true })
  assert.deepEqual(report.keyboardSession.fixtures, stage.identity)
  assert.equal(report.keyboardSession.evidenceLimits.runnerSentGlobalKeyboardInput, false)
  const pickerObserver = config.continuation.pickerObserver
  assert.equal(Boolean(pickerObserver), Boolean(report.keyboardSession.pickerFocus), 'Picker recorder and preparation disagree')
  if (pickerObserver) {
    const localObserver = ownedFile(fileURLToPath(new URL('./picker-keyboard-observer.mjs', import.meta.url)))
    assert.equal(readPin(pickerObserver).pin.sha256, localObserver.pin.sha256, 'Use the readback matching the staged picker recorder')
  }
  const { openedAt, deadlineAt } = report.keyboardSession.operatorWindow
  assert.ok(Number.isSafeInteger(openedAt) && Number.isSafeInteger(deadlineAt) && openedAt > 0 &&
    deadlineAt - openedAt === config.continuation.operatorWindowMs, 'Unexpected operator window')
  const events = rows => rows.filter(row => witnessedPhases.has(row.phase))
    .map(({ phase, instruction }) => ({ phase, instruction }))
  assert.deepEqual(events(transcript), events(report.progress), 'Progress file and transcript disagree')
  assert.equal(terminalLine.failure, report.failure)
  return {
    product: stage.product,
    evidence: { supervisor: terminalInput.pin, report: input.pin, log: log.pin, configuration: staged.config, stage: staged.stage },
    supervisorPrivateTempRemoved: terminal.privateTmpRemoved,
    carriedForward: config.continuation.carriedForward,
    ...recoverIpadSteps(report, transcript),
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [statePath, terminalPath, terminalSha256, ...extra] = process.argv.slice(2)
  assert.ok(statePath && terminalPath && terminalSha256 && extra.length === 0,
    'Usage: node ipad-step-readback.mjs <state.json> <supervisor session.json> <supervisor SHA-256>')
  process.stdout.write(JSON.stringify(recoverFromOwnedIpadSession({ statePath, terminalPath, terminalSha256 }), null, 2) + '\n')
}
