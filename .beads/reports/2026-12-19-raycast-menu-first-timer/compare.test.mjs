import { test } from 'node:test'
import assert from 'node:assert/strict'
import { compare, balanced } from './compare.mjs'

const sequence = [9,12,10, 12,10,9, 10,9,12, 10,12,9, 12,9,10, 9,10,12]
const sample = sequence.concat(sequence).map((mode,i) => ({
  mode, peak: 100 + Math.floor(i / 3) * 10 - (mode === 9 ? 0 : mode === 12 ? 20 : 15),
  breaksBeforeFirst: +(mode !== 9), first: 4 + +(mode === 10) * 20 + +(mode === 12) * 10
}))

test('Match each shorter delay to its own control regardless of order', () => {
  const overall = compare(sample, 9, 12, ['peak', 'first'])
  assert.equal(overall.peak.difference, -20)
  assert.equal(overall.first.difference, 10)
  assert.equal(overall.peak.shorter, 12)
  assert.equal(compare(sample, 10, 12, ['peak']).peak.difference, -5)
})
test('Reject incomplete, duplicated or positionally biased launches', () => {
  assert.ok(balanced(sample))
  assert.throws(() => balanced(sample.slice(1)))
  assert.throws(() => balanced(sample.with(1,sample[0])))
  assert.throws(() => balanced(Array.from({length:12}, () => sample.slice(0,3)).flat()))
  assert.throws(() => compare(sample.with(7,{...sample[7],peak:NaN}),9,12,['peak']))
})
test('The center of the differences can differ from the difference of the centers', () => {
  const rows = sample.map((r,i) => {
    const block = Math.floor(i/3) % 3
    return { ...r, peak: (r.mode === 9 ? [10, 20, 60] : [40, 15, 55])[block] }
  })
  const m = compare(rows, 9, 12, ['peak']).peak
  assert.deepEqual([m.before,m.after,m.difference,m.shorter], [20,40,-5,8])
})
