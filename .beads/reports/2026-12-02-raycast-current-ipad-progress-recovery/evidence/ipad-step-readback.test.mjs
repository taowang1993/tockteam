import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { hash } from 'node:crypto'
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { recoverIpadSteps } from './ipad-step-readback.mjs'

const dateSteps = [
  'formCalendarOpenedWithReturn',
  'formCalendarEscapeRestoredFocus',
  'formNumericEscapeRestoredFocus',
  'actionSearchFocusedWithShortcut',
  'actionDateOpenedFromSearch',
  'actionNumericEscapeRestoredFocus',
  'actionDateCancelRestoredFocus',
  'inlineActionDateEscapeReturnedToSearch',
]
const confirmationSteps = [
  'confirmationInitialFocus',
  'confirmationCheckboxCheckedWithSpace',
  'confirmationDismissedWithReturn',
  'confirmationLauncherFocusRestored',
]
const recordedDateSteps = dateSteps.slice(0, 2)
const recordedConfirmationSteps = confirmationSteps.slice(0, 2)
const operatorWindow = { openedAt: 1000, deadlineAt: 2701000 }
function partial() {
  return {
    checksPassed: false,
    keyboardSession: {
      operatorWindow,
      keyboardFocus: {
        checks: Object.fromEntries(dateSteps.map(name => [name, recordedDateSteps.includes(name)])),
        optional: { formNumericEscapeRepeatStayedInForm: false },
        appScoped: true,
        source: 'isolated-world-trusted-keys-and-inline-action-activation',
      },
      confirmationFocus: {
        ...Object.fromEntries(confirmationSteps.map(name => [name, recordedConfirmationSteps.includes(name)])),
        ownedAlertWindows: 1,
        observerFailed: false,
      },
      continuation: {
        visits: [{ counts: { formDateChanges: 0, formDateSubmissions: 0, actionDateChanges: 0 },
          callbackChecks: { actionDate: false } }],
        savedDismissal: null,
        savedDismissalError: null,
      },
    },
  }
}
function transcript(dates = recordedDateSteps, confirmations = recordedConfirmationSteps) {
  return [
    { phase: 'keyboard-session-continuation-window-started', instruction: JSON.stringify(operatorWindow) },
    ...dates.map(instruction => ({ phase: 'date-keyboard-step-observed', instruction })),
    ...confirmations.map(instruction => ({ phase: 'confirmation-focus-step-observed', instruction })),
    { phase: 'terminal', cleanupPassed: true, checksPassed: false },
  ]
}

const pickerSteps = [
  'colorOpenedWithReturn', 'colorRedChosenWithReturn', 'tagsGreenAddedWithReturn', 'tagsGreenRemovedWithBackspace',
]
function withPicker(report, events) {
  const keyboard = report.keyboardSession
  const observed = pickerSteps.slice(0, 2)
  keyboard.pickerFocus = {
    appScoped: true, source: 'isolated-world-trusted-picker-keys',
    checks: Object.fromEntries(pickerSteps.map(step => [step, observed.includes(step)])),
  }
  const [visit] = keyboard.continuation.visits
  Object.assign(visit.counts, { dropdownChanges: 1, dropdownSearches: 3, tagChanges: 1 })
  visit.flags = { dropdownSelectionKnown: true, dropdownGreenSelected: false, tagSelectionKnown: true, tagHasRed: true, tagHasBlue: false }
  keyboard.pickerKeyboard = {
    steps: pickerSteps.map(step => ({ step, observed: observed.includes(step) })),
    dropdownCallback: true,
    tagsCallback: false,
  }
  events.splice(-1, 0, ...observed.map(instruction => ({ phase: 'picker-keyboard-step-observed', instruction })))
}

test('a stopped combined visit preserves picker keys and treats the observed SDK callback separately', () => {
  const report = partial(), events = transcript()
  withPicker(report, events)
  const result = recoverIpadSteps(report, events)
  assert.deepEqual(result.completed.map(step => step.id), [...recordedDateSteps, ...recordedConfirmationSteps])
  assert.deepEqual(result.picker.completed.map(step => step.id), pickerSteps.slice(0, 2))
  assert.deepEqual(result.picker.remaining.map(step => step.id), pickerSteps.slice(2))
  assert.equal(result.picker.dropdownCallback, true)
  assert.equal(result.picker.tagsCallback, false)
  assert.equal(result.recorderPassed, false)
})

test('picker claims require the matching focused-key log and command callback evidence', () => {
  const report = partial(), events = transcript()
  withPicker(report, events)
  const missing = events.filter(row => row.instruction !== pickerSteps[0])
  assert.throws(() => recoverIpadSteps(report, missing), /picker focus report and transcript disagree/iu)
  report.keyboardSession.pickerKeyboard.tagsCallback = true
  assert.throws(() => recoverIpadSteps(report, events), /picker summary and the command visit disagree/iu)
})

test('a stopped iPad visit carries only the observed steps into the remaining checklist', () => {
  const result = recoverIpadSteps(partial(), transcript())
  assert.deepEqual(result.completed.map(step => step.id), [...recordedDateSteps, ...recordedConfirmationSteps])
  assert.ok(result.remaining.some(step => step.id === 'formNumericEscapeRestoredFocus'))
  assert.ok(result.remaining.some(step => step.id === 'confirmationDismissedWithReturn'))
  assert.ok(result.remaining.some(step => step.id === 'actionDateCallback'))
  assert.ok(result.remaining.some(step => step.id === 'rememberedDismissalSaved'))
  assert.ok(result.remaining.every(step => !result.completed.some(done => done.id === step.id)))
  assert.equal(result.wholeGoalComplete, false)
})


test('a later confirmation observer failure leaves the earlier keyboard observations intact', () => {
  const report = partial()
  report.keyboardSession.confirmationFocus.observerFailed = true
  report.keyboardSession.confirmationFocus.confirmationDismissedWithReturn = true
  report.keyboardSession.confirmationFocus.confirmationLauncherFocusRestored = true
  const readback = recoverIpadSteps(report, transcript(recordedDateSteps, confirmationSteps))
  assert.deepEqual(readback.completed.map(step => step.id), [...recordedDateSteps, ...confirmationSteps.slice(0, 3)])
  assert.equal(readback.confirmationObserverFailed, true)
  assert.ok(readback.remaining.some(step => step.id === 'confirmationLauncherFocusRestored'))
})

test('a second dialog makes the confirmation focus results ambiguous without erasing the date observations', () => {
  const report = partial()
  report.keyboardSession.confirmationFocus.ownedAlertWindows = 2
  const readback = recoverIpadSteps(report, transcript())
  assert.deepEqual(readback.completed.map(step => step.id), recordedDateSteps)
  assert.ok(readback.remaining.some(step => step.id === 'confirmationInitialFocus'))
})

test('a callback and saved choice count only for the one recorded command visit', () => {
  const report = partial()
  const continuation = report.keyboardSession.continuation
  const [visit] = continuation.visits
  visit.callbackChecks.actionDate = true
  visit.counts.actionDateChanges = 1
  Object.assign(visit.counts, { confirmationRequests: 1, confirmationResponses: 1, confirmationDismissed: 1, confirmationConfirmed: 0 })
  continuation.savedDismissal = { exactPreviousChoice: true }
  let result = recoverIpadSteps(report, transcript())
  for (const id of ['actionDateCallback', 'rememberedDismissalSaved'])
    assert.ok(result.completed.some(step => step.id === id), id)
  assert.ok(result.remaining.some(step => step.id === 'inlineActionDateEscapeReturnedToSearch'))
  report.keyboardSession.continuationWitnessError = 'Worker observation was interrupted'
  result = recoverIpadSteps(report, transcript())
  assert.deepEqual(result.completed.map(step => step.id), [...recordedDateSteps, ...recordedConfirmationSteps])
  delete report.keyboardSession.continuationWitnessError
  continuation.visits.push(structuredClone(visit))
  result = recoverIpadSteps(report, transcript())
  for (const id of ['actionDateCallback', 'rememberedDismissalSaved'])
    assert.ok(result.remaining.some(step => step.id === id), id)
})

test('contradictory, duplicated, or early keyboard observations are refused', () => {
  const report = partial()
  assert.throws(() => recoverIpadSteps(report, transcript(recordedDateSteps.slice(0, 1))), /recorder log disagree/)
  assert.throws(() => recoverIpadSteps(report, transcript([...recordedDateSteps, recordedDateSteps[1]])), /duplicated or out of order/)
  const events = transcript()
  events.unshift(events.splice(1, 1)[0])
  assert.throws(() => recoverIpadSteps(report, events), /preceded the operator window/)
  const unnamed = transcript(recordedDateSteps, [...recordedConfirmationSteps, undefined])
  assert.throws(() => recoverIpadSteps(report, unnamed), /no step name/)
})

test('the successful visit summary still keeps native popover and spoken evidence separate', () => {
  const report = partial()
  report.checksPassed = true
  Object.keys(report.keyboardSession.keyboardFocus.checks).forEach(id => report.keyboardSession.keyboardFocus.checks[id] = true)
  for (const id of confirmationSteps) report.keyboardSession.confirmationFocus[id] = true
  const events = transcript(dateSteps, confirmationSteps)
  events.at(-1).checksPassed = true
  const continuation = report.keyboardSession.continuation
  const [visit] = continuation.visits
  visit.callbackChecks.actionDate = true
  Object.assign(visit.counts, { actionDateChanges: 1, confirmationRequests: 1, confirmationResponses: 1, confirmationDismissed: 1, confirmationConfirmed: 0 })
  continuation.savedDismissal = { exactPreviousChoice: true }
  const result = recoverIpadSteps(report, events)
  assert.equal(result.completed.length, 14)
  assert.deepEqual(result.remaining, [])
  assert.equal(result.nativeCalendarPopoverVerified, false)
  assert.equal(result.spokenAnnouncementsVerified, false)
  assert.equal(result.wholeGoalComplete, false)
})

test('the optional held Escape result must follow the numeric field witness', () => {
  const report = partial()
  const optional = 'formNumericEscapeRepeatStayedInForm'
  report.keyboardSession.keyboardFocus.checks.formNumericEscapeRestoredFocus = true
  report.keyboardSession.keyboardFocus.optional[optional] = true
  const observed = [...dateSteps.slice(0, 3), optional]
  assert.deepEqual(recoverIpadSteps(report, transcript(observed)).observedOptional, [optional])
  assert.throws(() => recoverIpadSteps(report, transcript([optional, ...dateSteps.slice(0, 3)])), /must follow the numeric field/)
})

function sessionFiles(t, includePicker = false) {
  const root = mkdtempSync(join(realpathSync(tmpdir()), 'tockteam-ipad-readback-test-'))
  t.after(() => rmSync(root, { recursive: true }))
  const output = join(root, 'transition.noindex')
  const phase = 'operator-ipad-date-confirmation'
  const folder = join(root, 'run-' + phase + '-Fixture')
  mkdirSync(output)
  mkdirSync(folder)

  const digest = text => hash('sha256', text)
  const save = (path, value) => {
    const bytes = Buffer.from(JSON.stringify(value, null, 2) + '\n')
    writeFileSync(path, bytes, { mode: 0o600 })
    return { path, sha256: digest(bytes), bytes: bytes.length }
  }
  const product = 'a'.repeat(40)
  const checkout = 'b'.repeat(40)
  const worker = join(root, 'original-worker.mjs')
  const workerSha256 = 'c'.repeat(64)
  const stage = {
    product, checkout, root: output, runner: { path: worker, sha256: workerSha256 },
    asar: 'd'.repeat(64), manifest: { path: join(output, 'prepared-keyboard-session.json'), sha256: 'e'.repeat(64) },
    identity: { extensionId: 'keyboard-voiceover-check', command: 'session', digest: 'f'.repeat(64) },
  }
  const args = ['--keyboard-session-only', '--keyboard-session-stage-and-wait']
  const stagePin = save(join(root, 'verified-stage.json'), stage)
  const carriedForward = { choices: ['timed Action Date'], spokenVoiceOver: 'passed-by-user-acceptance' }
  const continuation = { operatorWindowMs: 2700000, carriedForward }
  if (includePicker) {
    const path = fileURLToPath(new URL('./picker-keyboard-observer.mjs', import.meta.url))
    const bytes = readFileSync(path)
    continuation.pickerObserver = { path, sha256: digest(bytes), bytes: bytes.length }
  }
  const configPin = save(join(root, 'live-config.json'), {
    phase, product, checkout, worker, workerSha256, args, stage: stagePin,
    continuation,
  })
  const statePath = join(root, 'state.json')
  save(statePath, { guiLive: false, currentCombinedIpadFocusDD11: {
    product, stage: stagePin, config: configPin, launcher: { path: join(root, 'original-supervisor.mjs') },
  } })

  const resultPath = join(output, 'result.json')
  const stdout = join(folder, 'stdout.log')
  const report = partial()
  Object.assign(report, {
    root: output, sourceRevision: checkout, keyboardSessionOnly: true, cleanupPassed: true, securityAgentAppeared: false,
    keyboardSessionApprovalAssertion: { mode: 'stage-and-wait', approvalReceiptVerified: true },
    changedProtectedFiles: [], remainingOwned: [], unownedGroupMatches: [], unownedMarkerMatches: [],
    packageProof: { asarSha256: stage.asar }, asarUnchanged: true, nativeUnchanged: true, sourceAsarUnchanged: true,
    sourceNativeUnchanged: true, sourceBundleMatches: true, failure: 'Physical keys and focus still pending',
    privateInstallation: { preparedKeyboardSessionCopy: { ...stage.manifest, adoptedWithoutRecopy: true } },
  })
  Object.assign(report.keyboardSession, { fixtures: stage.identity, evidenceLimits: { runnerSentGlobalKeyboardInput: false } })
  const rows = transcript()
  if (includePicker) withPicker(report, rows)
  Object.assign(rows.at(-1), { result: resultPath, failure: report.failure })
  report.progress = [
    { phase: 'prepared', sequence: 1 },
    ...rows.slice(0, -1).map((row, index) => ({ ...row, sequence: index + 2 })),
    { phase: 'cleanup-protected-files', sequence: rows.length + 1 },
  ]
  const logBytes = 'Owned worker output\n' + rows.map(row => JSON.stringify(row)).join('\n') + '\n'
  writeFileSync(stdout, logBytes, { mode: 0o600 })
  save(resultPath, report)
  const terminalPath = join(folder, 'session.json')
  const terminal = {
    phase, configDigest: configPin.sha256, approvalDigest: '0'.repeat(64),
    worker, workerSha256, arguments: args, terminal: { code: 1, signal: null }, folder, stdout,
    launchError: null, cleanupError: null, ownedGroupRetired: true, remaining: [], securityAtStart: false, securityAtEnd: false,
    stopReason: 'Phase deadline', homePreserved: true, privateTmpRemoved: false, handlerComparison: { baselineMatched: true },
    sidecar: { name: 'Sidecar Display', displayCount: 2, primary: false, mirrored: false },
  }
  const { sha256 } = save(terminalPath, terminal)
  const cli = fileURLToPath(new URL('./ipad-step-readback.mjs', import.meta.url))
  const run = (receipt = sha256) => execFileSync(process.execPath, [cli, statePath, terminalPath, receipt], {
    encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  })
  return { run, carriedForward, resultPath, report, terminalPath, terminal, stdout, statePath, save }
}

test('the command reads a cleanly stopped owned visit without updating its receipts', t => {
  const fixture = sessionFiles(t)
  const paths = [fixture.statePath, fixture.terminalPath, fixture.resultPath, fixture.stdout]
  const original = paths.map(path => readFileSync(path))
  const receipt = JSON.parse(fixture.run())
  assert.deepEqual(receipt.completed.map(step => step.id), [...recordedDateSteps, ...recordedConfirmationSteps])
  assert.deepEqual(receipt.carriedForward, fixture.carriedForward)
  assert.equal(receipt.recorderPassed, false)
  assert.equal(receipt.supervisorPrivateTempRemoved, false)
  assert.deepEqual(paths.map(path => readFileSync(path)), original)
})

test('the combined command reads picker progress from its bound recorder', t => {
  const fixture = sessionFiles(t, true)
  const receipt = JSON.parse(fixture.run())
  assert.deepEqual(receipt.picker.completed.map(step => step.id), pickerSteps.slice(0, 2))
  assert.equal(receipt.picker.dropdownCallback, true)
  fixture.report.progress = fixture.report.progress.filter(row => row.instruction !== pickerSteps[0])
  fixture.save(fixture.resultPath, fixture.report)
  assert.throws(() => fixture.run(), error => /Progress file and transcript disagree/u.test(error.stderr))
})

test('the command refuses the wrong supervisor receipt, failed cleanup, or altered progress', t => {
  const fixture = sessionFiles(t)
  const errorText = pattern => error => pattern.test(error.stderr)
  assert.throws(() => fixture.run('1'.repeat(64)), errorText(/session\.json/u))
  fixture.terminal.cleanupError = 'A test process remained'
  const dirty = fixture.save(fixture.terminalPath, fixture.terminal)
  assert.throws(() => fixture.run(dirty.sha256), errorText(/A test process remained/u))
  fixture.terminal.cleanupError = null
  const restored = fixture.save(fixture.terminalPath, fixture.terminal)
  fixture.report.progress = fixture.report.progress.filter(row => row.instruction !== recordedDateSteps[0])
  fixture.save(fixture.resultPath, fixture.report)
  assert.throws(() => fixture.run(restored.sha256), errorText(/Progress file and transcript disagree/u))
})

function setCurrentStage(fixture) {
  const state = JSON.parse(readFileSync(fixture.statePath))
  const stage = state.currentCombinedIpadFocusDD11
  const legacyConfig = JSON.parse(readFileSync(stage.config.path))
  legacyConfig.workerSha256 = '8'.repeat(64)
  const legacy = fixture.save(join(stage.config.path, '..', 'previous-config.json'), legacyConfig)
  state.currentCombinedIpadFocus29422 = stage
  state.currentCombinedIpadFocusDD11 = { ...stage, config: legacy }
  fixture.save(fixture.statePath, state)
  return state
}

test('a timed-out current iPad visit recovers recorded steps from its configuration', t => {
  const fixture = sessionFiles(t, true)
  const state = setCurrentStage(fixture)
  const receipt = JSON.parse(fixture.run())
  assert.deepEqual(receipt.completed.map(step => step.id), [...recordedDateSteps, ...recordedConfirmationSteps])
  assert.deepEqual(receipt.picker.completed.map(step => step.id), pickerSteps.slice(0, 2))
  assert.ok(receipt.remaining.some(step => step.id === 'formNumericEscapeRestoredFocus'))
  assert.equal(receipt.recorderPassed, false)
  assert.deepEqual(receipt.carriedForward, fixture.carriedForward)
  assert.equal(receipt.product, state.currentCombinedIpadFocus29422.product)
})

test('a stopped Sidecar AirPlay visit preserves its recorded steps', t => {
  const fixture = sessionFiles(t)
  fixture.terminal.sidecar.name = 'Sidecar Display (AirPlay)'
  const { sha256 } = fixture.save(fixture.terminalPath, fixture.terminal)
  const receipt = JSON.parse(fixture.run(sha256))
  assert.deepEqual(receipt.completed.map(step => step.id), [...recordedDateSteps, ...recordedConfirmationSteps])
})

test('a current iPad receipt must match exactly one recorded configuration and an extended Sidecar', t => {
  const fixture = sessionFiles(t)
  const state = setCurrentStage(fixture)
  state.currentCombinedIpadFocusDD11 = state.currentCombinedIpadFocus29422
  fixture.save(fixture.statePath, state)
  assert.throws(() => fixture.run(), detail => /exactly one recorded iPad configuration/u.test(detail.stderr))
  delete state.currentCombinedIpadFocusDD11
  fixture.save(fixture.statePath, state)
  fixture.terminal.sidecar.mirrored = true
  const mirrored = fixture.save(fixture.terminalPath, fixture.terminal)
  assert.throws(() => fixture.run(mirrored.sha256), detail => /extended Sidecar display/u.test(detail.stderr))
  fixture.terminal.sidecar.mirrored = false
  fixture.terminal.sidecar.name = 'Other Display'
  const unknown = fixture.save(fixture.terminalPath, fixture.terminal)
  assert.throws(() => fixture.run(unknown.sha256), detail => /extended Sidecar display/u.test(detail.stderr))
  fixture.terminal.sidecar.name = 'Sidecar Display'
  fixture.terminal.configDigest = '7'.repeat(64)
  const unbound = fixture.save(fixture.terminalPath, fixture.terminal)
  assert.throws(() => fixture.run(unbound.sha256), detail => /exactly one recorded iPad configuration/u.test(detail.stderr))
})
