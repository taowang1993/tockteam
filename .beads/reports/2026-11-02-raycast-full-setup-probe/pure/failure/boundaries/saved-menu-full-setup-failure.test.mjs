import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { describeFullSetupFailure } from './saved-menu-full-setup-failure.mjs'

test('failure evidence retains only a bounded own message without reading an Error stack', () => {
  let stackReads = 0
  const message = 'x'.repeat(16384), reason = new Error(message)
  Object.defineProperty(reason, 'stack', { configurable: true, get() {
    stackReads++
    throw new Error('A diagnostic must not evaluate the stack getter')
  } })
  const report = describeFullSetupFailure(reason)
  assert.equal(report.sourceCodeUnits, message.length)
  assert.equal(stackReads, 0)
  assert.equal(report.messageSource, 'own-message-data')
  assert.equal(report.reasonKind, 'native-error')
  assert.equal(report.stackCaptured, false)
  assert.equal(report.encoding, 'base64')
  assert.equal(report.prefixBytes, 4096)
  const bytes = Buffer.from(report.prefixBase64, 'base64')
  assert.ok(bytes.equals(Buffer.from('x'.repeat(4096))))
  assert.equal(report.sha256, createHash('sha256').update(bytes).digest('hex'))
  assert.equal(report.digestScope, 'retained-prefix')
  assert.equal(report.truncated, true)
  assert.equal(Object.isFrozen(report), true)
})
