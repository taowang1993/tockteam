import assert from 'node:assert/strict'
import { expected } from './cases.mjs'

export function counts(task) {
  const { index,action,delay } = task
  const attempts = action === 'replace' ? 3 : 2
  // Initial checks cover one shared root, the 64 installations and their
  // saved data. A delayed entry rechecks three paths plus two around its state.
  const initial = 129 + 257
  const immediate = delay ? 0 : 8
  const full = initial + 5*(64-immediate)
  const before = initial + 5*(index-index%8-immediate)
  let walks = before + full
  if (action === 'edit') walks = 2*full
  if (action === 'replace') walks += full
  if (action === 'launch' || action === 'disable') {
    walks += 5*(index%8+1)
    if (action === 'disable') walks -= 2
  }
  return { walks, reads:16*attempts, joins:16*attempts, reserved:64*attempts,
    updates:expected(task).updates.length+64, attempts }
}

export function checkCase(task,row) {
  for (const [key,n] of Object.entries(counts(task))) assert.equal(row[key],n,key)
  for (const key of ['interruptedMs','recoveredMs','lag']) assert.ok(Number.isFinite(row[key]),key)
  assert.ok(row.interruptedMs>0 && row.recoveredMs>0)
}

export function memory(samples) {
  assert.equal(samples.length,33)
  for (const [i,point] of samples.entries()) {
    assert.equal(point.completed,i*30)
    assert.ok(!point.resources.some(item=>item==='Timeout'||item==='Immediate'))
  }
  return Object.fromEntries(['heapUsed','rss','files','external','arrayBuffers'].map(key=>{
    const [initial,...values] = samples.map(s=>s[key])
    assert.ok([initial,...values].every(v=>Number.isSafeInteger(v) && v>=0))
    return [key,{ initial, first:values[0], low:Math.min(...values), high:Math.max(...values), last:values.at(-1) }]
  }))
}
