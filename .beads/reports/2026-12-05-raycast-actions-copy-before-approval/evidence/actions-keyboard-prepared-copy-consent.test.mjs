
import assert from 'node:assert/strict'
import { hash } from 'node:crypto'
import { mkdtempSync, realpathSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { reserveActionsKeyboardConsent, verifyActionsKeyboardConsent } from './actions-keyboard-prepared-copy-consent.mjs'

test('one scoped approval receipt admits at most one challenge, and only that challenge can continue',t=>{
  const directory=realpathSync(mkdtempSync(join(tmpdir(),'actions-consent-proof-')))
  t.after(()=>rmSync(directory,{recursive:true}))
  const receiptSha256='a'.repeat(64), configSha256='b'.repeat(64), stageSha256='c'.repeat(64)
  const first=reserveActionsKeyboardConsent(directory,{receiptSha256,configSha256,stageSha256})
  assert.match(first.nonce,/^[\da-f]{32}$/u)
  assert.throws(()=>reserveActionsKeyboardConsent(directory,{receiptSha256,configSha256,stageSha256}),/already admitted/u)
  assert.throws(()=>verifyActionsKeyboardConsent(first,{approved:true,challengeSha256:'d'.repeat(64)}),/different Actions keyboard challenge/u)
  assert.equal(verifyActionsKeyboardConsent(first,{approved:true,challengeSha256:hash('sha256',first.nonce)}),true)
})
