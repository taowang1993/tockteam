import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isUserRaycastStatus, snapshotUserRaycastMutation } from '../src/user-raycast-contract.ts'

const digest = 'a'.repeat(64), id = 'b'.repeat(64)
const status = (extra: Record<string, unknown> = {}) => ({ digest, enabled: true, hasPrevious: false, installed: true, selectedId: id, installations: [
  { id, digest, installed: true, enabled: true, hasPrevious: false,
    extension: { extensionId: 'refresh-settings-fixture', command: 'daily', title: 'Refresh Settings Fixture', digest, mode: 'no-view' } },
], ...extra })
const row = (extra: Record<string, unknown> = {}) => ({ command: 'daily', title: 'Daily Summary', interval: 60_000, configured: false, enabled: false, requiresManualRun: true, ...extra })

test('public status admits bounded inert no-view refresh settings for the selected installation', () => {
  assert.equal(isUserRaycastStatus(status({ backgroundRefresh: [row(), row({ command: 'weekly', interval: 365 * 86_400_000, configured: true, enabled: true, requiresManualRun: false, lastRun: 0, lastError: 'Previous refresh failed.' })] })), true)
  assert.equal(isUserRaycastStatus(status({ backgroundRefresh: [row({ configured: true })] })), true, 'an explicitly saved Off setting remains configured')
  assert.equal(isUserRaycastStatus(status({ backgroundRefresh: [] })), true)
  assert.equal(isUserRaycastStatus(status({ backgroundRefreshError: 'Refresh settings are unavailable.' })), true)
  assert.equal(isUserRaycastStatus(status()), true, 'refresh settings remain an optional projection')
})

test('public status rejects malformed, duplicate, out-of-range, and private refresh fields', () => {
  const invalidRows = [
    (({ configured: _configured, ...value }) => value)(row()), row({ configured: 1 }),
    row({ enabled: true }), row({ lastRun: 0 }), row({ lastError: 'Previous refresh failed.' }),
    row({ extra: true }), row({ path: '/private/profile' }), row({ launch: { arguments: { secret: 'private' } } }),
    row({ command: '' }), row({ command: 'x'.repeat(65) }), row({ title: '' }), row({ title: '李'.repeat(171) }),
    row({ interval: 59_999 }), row({ interval: 365 * 86_400_000 + 1 }), row({ interval: 60_000.5 }),
    row({ enabled: true, requiresManualRun: true }), row({ enabled: 1 }), row({ requiresManualRun: 'false' }),
    row({ lastRun: -1 }), row({ lastRun: 8_640_000_000_000_001 }), row({ lastRun: 1.5 }),
    row({ lastError: '' }), row({ lastError: 'e'.repeat(513) }), row({ lastError: '\ud800' }),
  ]
  for (const invalid of invalidRows) assert.equal(isUserRaycastStatus(status({ backgroundRefresh: [invalid] })), false, JSON.stringify(invalid))
  const getter = Object.defineProperty(row(), 'title', { enumerable: true, get() { throw new Error('title getter must stay inert') } })
  const inherited = Object.assign(Object.create({ private: true }), row())
  for (const value of [
    status({ installed: false, backgroundRefresh: [row()] }),
    status({ digest: '', backgroundRefresh: [row()] }),
    status({ backgroundRefresh: [row(), row()] }),
    status({ backgroundRefresh: Array.from({ length: 129 }, (_, index) => row({ command: 'c' + index })) }),
    status({ backgroundRefresh: [getter] }),
    status({ backgroundRefresh: [inherited] }),
    status({ backgroundRefresh: [row()], backgroundRefreshError: 'Unavailable' }),
    status({ backgroundRefreshError: 'e'.repeat(513) }),
    status({ backgroundRefreshError: '\ud800' }),
  ]) assert.equal(isUserRaycastStatus(value), false)
})

test('refresh settings mutations carry only exact selected install, digest, and command authority', () => {
  const enable = snapshotUserRaycastMutation({ action: 'enable-background-refresh', id, digest, command: 'daily' })
  const disable = snapshotUserRaycastMutation({ action: 'disable-background-refresh', id, digest, command: 'daily' })
  assert.deepEqual(enable, { action: 'enable-background-refresh', id, digest, command: 'daily' })
  assert.deepEqual(disable, { action: 'disable-background-refresh', id, digest, command: 'daily' })
  assert.equal(Object.isFrozen(enable), true); assert.equal(Object.isFrozen(disable), true)
  for (const action of ['enable-background-refresh', 'disable-background-refresh']) {
    for (const value of [
      { action, id, digest }, { action, id, digest, command: '../daily' },
      { action, id, digest, command: 'daily', path: '/private/root' },
      Object.defineProperty({ action, id, digest }, 'command', { enumerable: true, get() { throw new Error('getter must stay inert') } }),
    ]) assert.equal(snapshotUserRaycastMutation(value), undefined)
  }
})

test('existing install mutations keep their no-command form and confirmation reset remains command-scoped', () => {
  for (const action of ['enable', 'disable', 'remove', 'recover']) {
    assert.deepEqual(snapshotUserRaycastMutation({ action, id, digest }), { action, id, digest })
    assert.equal(snapshotUserRaycastMutation({ action, id, digest, command: 'daily' }), undefined)
  }
  assert.deepEqual(snapshotUserRaycastMutation({ action: 'reset-confirmations', id, digest, command: 'daily' }), { action: 'reset-confirmations', id, digest, command: 'daily' })
  assert.equal(snapshotUserRaycastMutation({ action: 'reset-confirmations', id, digest }), undefined)
})
