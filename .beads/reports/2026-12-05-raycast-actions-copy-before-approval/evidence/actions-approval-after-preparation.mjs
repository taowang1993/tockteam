
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'

export async function requestActionsApprovalAfterPreparation({ prepare, issueChallenge, readReceipt, now=Date.now }) {
  const prepared=await prepare()
  const readyAt=now()
  assert.ok(Number.isSafeInteger(readyAt))
  const nonce=randomBytes(16).toString('hex')
  const consent=await issueChallenge({readyAt,nonce})
  assert.equal(consent?.approved,true,'The prepared Actions copy requires fresh approval')
  const receipt=readReceipt()
  const confirmedAt=Date.parse(receipt.confirmedAt)
  assert.ok(Number.isFinite(confirmedAt)&&confirmedAt>=readyAt,'The approval predates the prepared Actions copy')
  return {prepared,readyAt,nonce,consent,receipt}
}
