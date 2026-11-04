import assert from 'node:assert/strict'
import test from 'node:test'
import { createPinnedSpanFixture } from './launcher-package-pinned-span-fixture-01.mjs'
import { readPinnedFileSpan } from './launcher-package-pinned-span-reader-01.mjs'
import { planAsarEntrySpan } from './launcher-package-asar-entry-span-01.mjs'

test('reads the exact owned span and verifies its bytes and digest', () => {
  const fixture = createPinnedSpanFixture(64)
  console.log(JSON.stringify({ fixturePrepared: fixture.manifest() }))
  const range = planAsarEntrySpan({ archiveBytes: 64, headerSize: 8, entry: { offset: '4', size: 8 }, mode: 'retained' })
  const result = readPinnedFileSpan({ sourcePin: fixture.sourcePin, range, byteBudget: 8,
    expectedSpanSha256: fixture.expectedSha256(20, 8), guardSource: fixture.guardSource })
  assert.ok(result !== null && Buffer.isBuffer(result.content), 'The owned span must return its retained bytes')
  assert.deepEqual(result.content, fixture.expectedContent(20, 8))
  assert.equal(result.bytes, 8)
  assert.equal(result.sha256, fixture.expectedSha256(20, 8))
  assert.equal(result.sourceClosed, true)
  assert.equal(result.sourceIdentityMatched, true)
  assert.equal(result.expectedSpanDigestMatched, true)
  assert.equal(result.sourcePinDigestVerifiedByThisRead, false)
  console.log(JSON.stringify({ fixture: fixture.manifest(), result: { ...result, content: undefined }, fixtureRetained: true }))
})
