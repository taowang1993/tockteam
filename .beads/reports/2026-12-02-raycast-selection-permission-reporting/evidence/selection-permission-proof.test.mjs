import assert from 'node:assert/strict'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'

const supervisorPath = process.env.TOCKTEAM_SELECTION_SUPERVISOR ?? new URL('./supervise-selection-paste.mjs',import.meta.url).pathname
const { summarizeHostResult, isSuccessfulSupervisedRun } = await import(pathToFileURL(supervisorPath).href)
const packageSha256 = 'ee001a51254322f014307de85518a3c4367ac14419fc449529bd0945f08256fe'
const permissionAlert = 'Error: macOS Accessibility permission is required for selected text'
const denialOutcome = 'selection-accessibility-denied'

function step(caseName) {
  const selecting = caseName === 'arm-selection'
  return {
    case:caseName, status:selecting ? 'External Selected Text Matched' : 'External Paste Succeeded',
    appSpawned:true, receiverSpawned:true, receiverArmed:true, receiverFocusedBeforeShow:true,
    commandOpening:{actionInvoked:false}, actionAttempted:true, appGroupRetired:true, receiverGroupRetired:true,
    receiverQuitNormally:true, receiverAppRemoved:true,
    receiverSnapshot:{phase:selecting ? 'selection' : 'paste', fieldMatches:true, selectionMatches:selecting},
  }
}
function receipt(steps) {
  return {
    schema:'ordinary-installed-selection-paste-run/v1', packageSha256, approvalValidatedAfterPreparation:true,
    approvalSha256:'a'.repeat(64), readyReceiptSha256:'b'.repeat(64), privateCopyCreated:true, steps,
    clipboardReadByDriver:false, clipboardWrittenByDriver:false, clipboardBackupOrRestore:false,
    pasteActionMayReplaceClipboard:true, accessibilityQueriesOutsideSelectedText:false,
    appGroupsRetired:true, receiverGroupsRetired:true, cleanupPassed:true, privateUserDataRemoved:true,
    privateInstallationRemoved:true, receiverAppsRemoved:true,
    publicCalls:{getSelectedText:Number(steps[0]?.status === 'External Selected Text Matched'),
      actionPaste:Number(steps[1]?.status === 'External Paste Succeeded')},
    denialOutcome:'not-assessed',
  }
}
const denied = () => ({...step('arm-selection'), status:null, selectionPermissionAlert:permissionAlert})
const inputForSupervisedRun = hostSummary => ({securityAgentAppeared:false, supervisorFailure:null,
  hostExit:{code:0,signal:null}, hostRunFlagForwardedOnce:true,
  approvalValidatedAfterPreparation:true, cleanupPassed:true, hostSummary})

test('preserves an exact permission alert from the selection action without counting a read or Paste', () => {
  const summary = summarizeHostResult(receipt([denied()]))
  assert.equal(summary.denialOutcome,denialOutcome)
  assert.equal(summary.steps[0].selectionPermissionAlert,permissionAlert)
  assert.equal(summary.steps[0].behaviorPassed,false)
  assert.equal(summary.cleanupPassed,true)
  assert.deepEqual(summary.publicCalls,{getSelectedText:0,actionPaste:0})
  assert.equal(isSuccessfulSupervisedRun(inputForSupervisedRun(summary)),false)
})

test('a generic selection alert or contradictory success cannot be used to claim permission denial', () => {
  const general = {...denied(),selectionPermissionAlert:'Error: The captured selection target is unavailable'}
  assert.throws(() => summarizeHostResult(receipt([general])),/Unexpected selection permission alert/u)
  const contradictory = {...denied(),status:step('arm-selection').status}
  assert.throws(() => summarizeHostResult(receipt([contradictory])),/Unexpected selection permission alert/u)
  const extraPaste = step('arm-paste-only')
  assert.throws(() => summarizeHostResult(receipt([denied(),extraPaste])),/Unexpected selection permission alert/u)
})

test('a selected-text alert without a dispatched action or a matching receiver does not prove denial', () => {
  for (const changes of [
    {actionAttempted:false},
    {commandOpening:{actionInvoked:true}},
    {receiverFocusedBeforeShow:false},
    {receiverSnapshot:null},
    {receiverSnapshot:{phase:'selection',fieldMatches:false,selectionMatches:true}},
  ]) {
    const summary = summarizeHostResult(receipt([{...denied(),...changes}]))
    assert.equal(summary.denialOutcome,'not-assessed')
    assert.equal(summary.checksPassed,false)
  }
})

test('both normal effects still require the existing exact result and teardown', () => {
  const steps = ['arm-selection','arm-paste-only'].map(step)
  const summary = summarizeHostResult(receipt(steps))
  assert.equal(summary.denialOutcome,'not-assessed')
  assert.deepEqual(summary.publicCalls,{getSelectedText:1,actionPaste:1})
  assert.equal(isSuccessfulSupervisedRun(inputForSupervisedRun(summary)),true)
  steps[1].receiverQuitNormally=false
  assert.equal(summarizeHostResult(receipt(steps)).checksPassed,false)
})
