import assert from 'node:assert/strict'

// Captured JSON may have the parser VM's Object prototype. Compare every own
// identity field and its type in this context, preserving missing/extra fields.
export function assertCapturedIdentity(actual, captured) {
 assert.ok(captured&&typeof captured==='object'&&!Array.isArray(captured),'Captured identity must be a JSON object')
 assert.deepEqual(actual, {...captured})
}
