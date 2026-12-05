import assert from 'node:assert/strict'
import { test } from 'node:test'

const { assertWarmOnlyApproval, warmOnlyApprovalAnswer } = await import(
  process.env.TOCKTEAM_WARM_APPROVAL_BASELINE === '1'
    ? './command-link-admission-resumable.mjs'
    : './command-link-admission-after-warm-copy.mjs'
)
const receiptSha = 'a'.repeat(64)
const coldReceipt = { path: '/private/tmp/cold-url-abc/delivery-result.json', sha256: 'b'.repeat(64) }
const now = Date.parse('2026-12-05T08:40:00.000Z')
const readyAt = now - 30_000
const approval = at => ({
  schema: 'tockteam-command-link-warm-only-approval/v1', config: receiptSha,
  coldResult: coldReceipt, warmLaunch: true, normalQuit: true,
  userReply: warmOnlyApprovalAnswer, confirmedAt: new Date(at).toISOString(),
})
const stage = changes => ({
  schema: 'tockteam-command-link-warm-copy-ready/v1', readyAt,
  signedCopyValidatedAt: readyAt,
  signedCopyValidated: true, coldResult: coldReceipt,
  appLaunched: false, linkSent: false,
  ...changes,
})
const admit = (answer, copy) => assertWarmOnlyApproval(answer, receiptSha, coldReceipt, readyAt, now, copy)

test('receiving a warm approval before the real signed copy is ready is refused', () => {
  // The previous approval can still be inside its two-minute window even though
  // the app took several minutes to copy. It does not authorize this launch.
  const laterCopy = stage({ signedCopyValidatedAt: now - 1_000 })
  assert.throws(() => admit(approval(now - 2_000), laterCopy), /before the signed copy was ready/u)
})

test('a readiness receipt without the exact verified unopened copy cannot authorize launch', () => {
  assert.throws(() => admit(approval(now - 1_000), stage({ signedCopyValidated: false })), /signed copy/u)
  assert.throws(() => admit(approval(now - 1_000), stage({ appLaunched: true })))
  assert.throws(() => admit(approval(now - 1_000), stage({ coldResult: { ...coldReceipt, sha256: 'c'.repeat(64) } })))
})

test('a current approval for the same verified copy and closed-app receipt can authorize launch', () => {
  assert.doesNotThrow(() => admit(approval(now - 1_000), stage()))
  assert.throws(() => admit(approval(now - 120_000), stage()))
  assert.throws(() => admit({ ...approval(now - 1_000), config: 'd'.repeat(64) }, stage()))
})
