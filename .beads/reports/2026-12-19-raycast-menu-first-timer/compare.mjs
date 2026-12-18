import assert from 'node:assert/strict'

export function median(values) {
  assert.ok(values.length && values.every(Number.isFinite))
  const sorted = [...values].sort((x,y) => x-y)
  const i = Math.floor(sorted.length/2)
  return sorted.length % 2 ? sorted[i] : (sorted[i-1] + sorted[i])/2
}

export function balanced(rows) {
  assert.equal(rows.length, 36)
  const orders = new Map()
  for (let i = 0; i < rows.length; i += 3) {
    const modes = rows.slice(i,i+3).map(x => x.mode)
    const key = modes.join('/')
    assert.deepEqual(modes.sort((a,b) => a-b), [9,10,12])
    orders.set(key, (orders.get(key) ?? 0) + 1)
  }
  assert.equal(orders.size, 6)
  for (const count of orders.values()) assert.equal(count, 2)
  return true
}

export function compare(rows, baseline, target, keys) {
  balanced(rows)
  assert.notEqual(baseline,target)
  const pairs = []
  for (let i = 0; i < rows.length; i += 3) {
    const block = rows.slice(i,i+3)
    pairs.push([baseline,target].map(m => block.find(row => row.mode === m)))
  }
  return Object.fromEntries(keys.map(key => {
    const diff = pairs.map(([before,after]) => after[key] - before[key])
    const precedes = pairs.map(([before,after]) => rows.indexOf(before) < rows.indexOf(after))
    return [key, {
      before: median(pairs.map(p => p[0][key])), after: median(pairs.map(p => p[1][key])),
      difference: median(diff), shorter: diff.filter(d => d < 0).length,
      baselineFirst: median(diff.filter((_,i) => precedes[i])),
      targetFirst: median(diff.filter((_,i) => !precedes[i])),
      firstHalf: median(diff.slice(0,6)), secondHalf: median(diff.slice(6)),
      withoutFirst: median(diff.slice(1)), smallest: Math.min(...diff), largest: Math.max(...diff)
    }]
  }))
}
