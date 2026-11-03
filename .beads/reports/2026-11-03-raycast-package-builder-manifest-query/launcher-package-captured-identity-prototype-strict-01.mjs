import assert from 'node:assert/strict'

export function assertCapturedIdentity(actual, captured) {
 assert.deepEqual(actual, captured)
}
