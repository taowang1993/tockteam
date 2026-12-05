import assert from 'node:assert/strict'
import { basename, dirname, join, resolve } from 'node:path'
import { execFileSync } from 'node:child_process'

const digest = /^[a-f0-9]{64}$/u
export const pairedApprovalAnswer = 'Run Both Command-Link Checks'
export const warmOnlyApprovalAnswer = 'Run the Running-App Command-Link Check'

export function readMacScreenLocked() {
  const raw = execFileSync('/usr/sbin/ioreg',['-n','Root','-d1'],{encoding:'utf8',timeout:8000,maxBuffer:2097152})
  assert.match(raw,/IOConsoleUsers/u,'The Mac console session is unavailable')
  return /"CGSSessionScreenIsLocked"\s*=\s*(?:Yes|true|1)\b/iu.test(raw)
}

export function warmStartRefusal(approval, locked, now = Date.now()) {
  const single = approval.userReply === warmOnlyApprovalAnswer
  assert.ok(single || approval.userReply === pairedApprovalAnswer,'The warm approval has the wrong scope')
  const confirmed = Date.parse(approval.confirmedAt)
  const age = now - confirmed
  assert.ok(Number.isFinite(age) && age >= 0,'The warm approval has an invalid time')
  if (single) {
    assert.ok(Number.isSafeInteger(approval.readyAt) && approval.readyAt > 0)
    assert.ok(confirmed >= approval.readyAt,'Approval was given before the running-app check was ready')
  }
  if (age >= (single ? 120_000 : 20 * 60_000)) return 'approval-expired'
  if (locked) return 'mac-locked'
  return null
}

export function assertWarmOnlyApproval(approval, readyDigest, coldResult, readyAt, now = Date.now(), signedCopy) {
  assert.equal(approval.schema,'tockteam-command-link-warm-only-approval/v1')
  assert.equal(approval.config,readyDigest)
  assert.equal(approval.userReply,warmOnlyApprovalAnswer)
  assert.deepEqual(approval.coldResult,coldResult)
  assert.equal(approval.warmLaunch,true)
  assert.equal(approval.normalQuit,true)
  assert.equal(signedCopy?.schema, 'tockteam-command-link-warm-copy-ready/v1', 'The verified signed copy receipt is required')
  assert.equal(signedCopy.signedCopyValidated, true, 'The signed copy was not verified')
  assert.equal(signedCopy.readyAt, readyAt, 'The signed copy readiness time changed')
  assert.deepEqual(signedCopy.coldResult, coldResult)
  assert.deepEqual([signedCopy.appLaunched, signedCopy.linkSent], [false, false])
  assert.ok(Number.isSafeInteger(signedCopy.signedCopyValidatedAt) && signedCopy.signedCopyValidatedAt > 0)
  assert.ok(Date.parse(approval.confirmedAt) >= signedCopy.signedCopyValidatedAt, 'Approval was given before the signed copy was ready')
  assert.ok(signedCopy.signedCopyValidatedAt <= readyAt, 'Readiness preceded final signed-copy validation')
  assert.equal(warmStartRefusal({...approval,readyAt},false,now),null,'The running-app approval must be current')
}

export function isWarmPrelaunchRefusal(child, receipt, config, approval) {
  return child.groupRetired===true && child.exit?.code===4 && child.exit.signal===null &&
    receipt?.phase==='warm-command-link-prelaunch-refused' && receipt.config===config && receipt.approval===approval &&
    ['approval-expired','mac-locked'].includes(receipt.reason) && receipt.appLaunched===false && receipt.linkSent===false
}

export function coldPrerequisite(prepared, product) {
  assert.equal(resolve(prepared.path), prepared.path)
  assert.equal(basename(prepared.path), 'prepared.json')
  assert.match(basename(dirname(prepared.path)), /^cold-url-[a-zA-Z0-9]+$/u)
  assert.match(prepared.sha256, digest)
  assert.match(product, /^[a-f0-9]{40}$/u)
  return { product, prepared: { path: prepared.path, sha256: prepared.sha256 },
    resultPath: join(dirname(prepared.path), 'delivery-result.json') }
}

export function assertPairApproval(approval, configDigest, readyAt, now = Date.now()) {
  assert.equal(approval.schema, 'tockteam-command-links-sequence-approval/v1')
  assert.equal(approval.config, configDigest)
  assert.equal(approval.userReply, pairedApprovalAnswer)
  assert.equal(approval.coldLaunch, true)
  assert.equal(approval.warmLaunch, true)
  assert.equal(approval.normalQuit, true)
  const confirmed = Date.parse(approval.confirmedAt)
  const age = now - confirmed
  assert.ok(Number.isFinite(age) && age >= 0 && age < 120_000, 'The paired approval must be current')
  assert.ok(Number.isSafeInteger(readyAt) && readyAt > 0)
  assert.ok(confirmed >= readyAt, 'Approval was given before this session was ready')
}

export function assertWarmColdResult(binding, result) {
  assert.equal(result.schema, 'tockteam-cold-url-delivery-result/v1')
  assert.equal(result.sourceHead, binding.product)
  assert.deepEqual(result.preparedReceipt, binding.prepared)
  assert.equal(result.marker, 'exact-match')
  assert.equal(result.acceptedByMain, true)
  assert.equal(result.failure, null)
  assert.equal(result.normalQuit.targetProcessGone, true)
  assert.equal(result.normalQuit.groupRetired, true)
  assert.equal(result.normalQuit.preparedReceiptSha256, binding.prepared.sha256)
  assert.equal(result.appRemoved, true)
  assert.equal(result.rootRemoved, true)
  assert.equal(result.retainedForReview, false)
}

export function monitorPairInterruption(terminal, target = process) {
  const controller = new AbortController()
  const interrupt = signal => {
    if (controller.signal.aborted) return
    terminal.interruptedBy = signal
    controller.abort(new Error('The paired command-link session was interrupted by ' + signal))
  }
  const onInterrupt = () => interrupt('SIGINT')
  const onTerminate = () => interrupt('SIGTERM')
  target.on('SIGINT', onInterrupt)
  target.on('SIGTERM', onTerminate)
  return {
    signal: controller.signal,
    dispose() {
      target.off('SIGINT', onInterrupt)
      target.off('SIGTERM', onTerminate)
    },
  }
}
