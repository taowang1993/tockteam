import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'

async function protocol() {
  const name = 'saved-menu-snapshot-custody-child.mjs', bytes = readFileSync(new URL(`./${name}`, import.meta.url))
  const frozen = JSON.parse(readFileSync(new URL('./frozen.json', import.meta.url)))
  assert.equal(createHash('sha256').update(bytes).digest('hex'), frozen.files.find(row => row.name === name)?.sha256)
  return import(`./${name}`)
}

test('a release naming a different child is refused by pure identity validation', async () => {
  const { validateSnapshotCustodyRelease } = await protocol()
  // These are inert metadata values. This test never queries or signals a PID.
  const expected = { phase: 'hold', childPid: 73, parentPid: 61, ownerSha256: 'a'.repeat(64), rootDev: '3', rootIno: '7', rootUid: '501' }
  const substituted = { type: 'captured', ...expected, childPid: 74 }
  assert.throws(() => validateSnapshotCustodyRelease(substituted, expected), TypeError)
})
