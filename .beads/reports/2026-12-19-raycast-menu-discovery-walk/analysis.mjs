import assert from 'node:assert/strict'

const names = ['both','current','early','pause']

function median(values) {
  assert.ok(values.length && values.every(Number.isFinite))
  const sorted = [...values].sort((a,b)=>a-b)
  const i = Math.floor(sorted.length/2)
  return sorted.length%2 ? sorted[i] : (sorted[i-1]+sorted[i])/2
}
export function compare(groups, control, trial, key) {
  assert.notEqual(control,trial)
  assert.equal(groups.length,24)
  const orders = new Set()
  const pairs = groups.map(({rows})=>{
    const order = rows.map(row=>row.name)
    assert.deepEqual([...order].sort(),names)
    orders.add(order.join('/'))
    const x = order.indexOf(control), y = order.indexOf(trial)
    assert.ok(x >= 0 && y >= 0)
    for (const row of rows) assert.ok(Number.isFinite(row[key]) && row[key]>=0)
    const a = rows[x][key], b = rows[y][key]
    return { first:x<y, a, b, delta:b-a }
  })
  assert.equal(orders.size,24)
  const differences = pairs.map(p=>p.delta)
  return { before:median(pairs.map(p=>p.a)), after:median(pairs.map(p=>p.b)),
    difference:median(differences), shorter:differences.filter(d=>d<0).length,
    controlFirst:median(pairs.filter(p=>p.first).map(p=>p.delta)),
    trialFirst:median(pairs.filter(p=>!p.first).map(p=>p.delta)),
    firstHalf:median(differences.slice(0,12)), secondHalf:median(differences.slice(12)) }
}

export function checkSlots(groups, windows) {
  assert.equal(groups.length,windows.length)
  let slack = Infinity
  let previous = -1
  for (const [i,{ sequence,start,end }] of groups.entries()) {
    const [id,priorEnd,nextStart] = windows[i]
    assert.equal(sequence,id)
    assert.ok(Number.isSafeInteger(id) && id > previous)
    assert.ok(priorEnd < start && start < end && end < nextStart)
    slack = Math.min(slack,start-priorEnd,nextStart-end)
    previous = id
  }
  return slack
}
