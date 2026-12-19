import assert from 'node:assert/strict'

const names = ['current', 'relative', 'four']
const permutations = ['012', '210', '120', '021', '201', '102']
export const orders = Array.from({ length: 18 }, (_, i) =>
  [...permutations[(i + Math.floor(i / 6)) % 6]].map(n => names[n]))

const metrics = ['validation', 'validationCpu', 'afterDiscovery', 'first', 'elapsed', 'totalCpu']
function median(values) {
  const sorted = values.toSorted((a,b) => a-b)
  const mid = Math.floor(values.length / 2)
  return values.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
}

export function summarize(groups) {
  assert.equal(groups.length, orders.length)
  const contents = groups[0][0].contents
  assert.match(contents, /^[a-f0-9]{64}$/)
  for (const [i, rows] of groups.entries()) {
    assert.deepEqual(rows.map(row => row.name), orders[i])
    for (const row of rows) {
      for (const metric of metrics) assert.ok(Number.isFinite(row[metric]) && row[metric] >= 0)
      assert.ok(row.validation <= row.afterDiscovery && row.afterDiscovery <= row.first && row.first <= row.elapsed)
      assert.ok(row.validationCpu <= row.totalCpu)
      assert.deepEqual([row.reads, row.joins, row.created, row.closed], [16, 16, 64, 64])
      assert.deepEqual(row.walks, { prepare: 129, validate: 257, deferred: 280 })
      assert.equal(row.contents, contents)
    }
  }
  const comparison = {}
  for (const name of names.slice(1)) {
    const pairs = groups.map(rows => {
      const a = rows.findIndex(row => row.name === 'current')
      const b = rows.findIndex(row => row.name === name)
      return { current: rows[a], trial: rows[b], currentFirst: a < b }
    })
    comparison[name] = {}
    for (const metric of metrics) {
      const deltas = pairs.map(({ current, trial }) => trial[metric] - current[metric])
      comparison[name][metric] = {
        current: median(pairs.map(pair => pair.current[metric])),
        trial: median(pairs.map(pair => pair.trial[metric])),
        delta: median(deltas), faster: deltas.filter(x => x < 0).length,
        currentFirst: median(deltas.filter((_, i) => pairs[i].currentFirst)),
        trialFirst: median(deltas.filter((_, i) => !pairs[i].currentFirst)),
      }
    }
  }
  return comparison
}
