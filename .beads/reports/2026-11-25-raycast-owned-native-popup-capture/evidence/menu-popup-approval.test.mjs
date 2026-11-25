import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { writeFileSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import test from 'node:test'
import { readMenuOperatorApproval } from './menu-operator-approval.mjs'

test('a menu-only response cannot be used to authorize popup pixels', () => {
  const now = Date.parse('2000-01-01T00:00:10Z')
  const config = 'a'.repeat(64)
  const fields = { schema:'tockteam-installed-native-menu-operator-approval/v2',
    config, display:'OpenDisplay — iPad', permit:'owned-menu-operator-session',
    confirmedAt:'2000-01-01T00:00:00Z', expiresAt:'2000-01-01T00:01:00Z' }
  const inspect = (captureOwnedPopup, reply, options = {now, starting:true}) => {
    const file = join(import.meta.dirname, 'approved-menu-test-' + randomUUID())
    const data = JSON.stringify({ ...fields, captureOwnedPopup, reply })
    writeFileSync(file, data, { flag:'wx', mode:0o600 })
    try {
      const digest = createHash('sha256').update(data).digest('hex')
      return readMenuOperatorApproval(file, digest, config, options)
    } finally { unlinkSync(file) }
  }
  assert.equal(inspect(false, 'Run the iPad Menu Check').captureOwnedPopup, false)
  assert.equal(inspect(true, 'Run the iPad Menu and Popup Check').captureOwnedPopup, true)
  assert.throws(() => inspect(true, 'Run the iPad Menu Check'), /Run the iPad Menu and Popup Check/)
  assert.throws(() => inspect(true, 'Run the iPad Menu and Popup Check', {}), /approval is no longer available/)
})
