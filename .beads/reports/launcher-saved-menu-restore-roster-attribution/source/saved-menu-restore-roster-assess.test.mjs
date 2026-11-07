import assert from 'node:assert/strict'
import test from 'node:test'
import { createRestoreTiming } from './saved-menu-restore-timing.mjs'
import { assessRestoreRosterSamples } from './saved-menu-restore-roster-assess.mjs'

function fullTiming() {
  let tick = 0
  const timing = createRestoreTiming(() => tick++)
  timing.measure('final', () => {
    timing.measure('validation', () => {
      for (let index = 0; index < 64; index++) timing.measure('catalog', () => {
        timing.measure('lookup', () => undefined)
        timing.measure('install', () => {
          for (const kind of ['files', 'digest', 'trust', 'state']) timing.measure(kind, () => undefined)
        })
        timing.measure('namespace', () => undefined)
      })
    })
    timing.measure('publication', () => {
      for (let index = 0; index < 64; index++) timing.measure('controller', () => undefined)
    })
  })
  return timing.report('restored', 64)
}

function samples() {
  return [[1, 'ordinary'], [1, 'probe'], [2, 'probe'], [2, 'ordinary'], [3, 'ordinary'], [3, 'probe']].map(([round, comparator]) => {
    const probe = comparator === 'probe'
    return { event: 'sample', round, comparator, restoredButtons: 64, closed: 64, runtimeCalls: 0, errors: 0,
      wireSha256: 'a'.repeat(64), wallMs: (probe ? 1300 : 1290) + round,
      maxEventLoopGapMs: (probe ? 1400 : 1390) + round, initialTimerLatenessMs: 1, timing: probe ? fullTiming() : null }
  })
}

test('assesses numeric parents and independently partitions all six roster samples', () => {
  const result = assessRestoreRosterSamples(samples())
  assert.equal(result.rows.length, 6)
  assert.equal(result.rows[1].timing.spans, undefined)
  assert.equal(result.timingMedians.final.inclusiveMs, 1157)
  assert.equal(result.timingMedians.files.exclusiveMs, 64)
  assert.deepEqual(result.matchedObserverDeltas.map(row => row.wallMs), [10, 10, 10])
  assert.deepEqual(result.medians.maxEventLoopGapMs, { ordinary: 1392, probe: 1402 })
})

test('rejects missing final event-loop coverage, wrong ancestry, or unequal simulated wire', () => {
  const tooShort = samples()
  tooShort[1].maxEventLoopGapMs = 1100
  assert.throws(() => assessRestoreRosterSamples(tooShort), /Final span exceeds the maximum event-loop gap/u)
  const wrongParent = samples()
  wrongParent[1].timing.spans[4].parent = 1
  assert.throws(() => assessRestoreRosterSamples(wrongParent), /span parent/u)
  const changedWire = samples()
  changedWire[5].wireSha256 = 'b'.repeat(64)
  assert.throws(() => assessRestoreRosterSamples(changedWire), /wire SHA-256/u)
})
