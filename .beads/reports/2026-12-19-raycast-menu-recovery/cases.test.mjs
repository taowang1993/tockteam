import assert from 'node:assert/strict'
import test from 'node:test'
import { scenarios, expected, check } from './cases.mjs'

test('Every action reaches every delayed position on each schedule, evenly over the night', () => {
  const all = scenarios()
  assert.equal(all.length, 960)
  const labels = new Set(['edit','launch','disable','retire','close','replace','adopt','retry'])
  const ids = new Set()
  for (let block = 0; block < 8; block++) {
    const rows = all.slice(120*block, 120*(block+1))
    assert.deepEqual(new Set(rows.map(r => r.action)), labels)
    assert.equal(rows.filter(r => r.delay === 1).length,64)
    assert.equal(rows.filter(r => r.delay === 0).length,56)
    const seen = new Set()
    for (const { delay, action, index } of rows) {
      assert.ok(Number.isInteger(index) && index >= (delay ? 0 : 8) && index < 64)
      seen.add([action,delay,Math.floor(index/8)].join('/'))
      ids.add([delay,action,index].join('/'))
    }
    assert.equal(seen.size,120)
  }
  assert.equal(ids.size,960)
})

const task = { action:'edit', delay:1, index:7 }
test('The group containing a changed launch is never partly published', () => {
  for (let index = 0; index < 64; index++) {
    const want = expected({ action:'launch', delay:1, index })
    assert.equal(want.updates.length, index - index%8)
    assert.deepEqual(want.surviving, [])
    assert.equal(want.restored,false)
  }
})
test('A changed title and a removed neighbor in the first group are both checked', () => {
  const want = expected(task)
  assert.deepEqual(want.updates.slice(0,8), [1,2,3,4,5,6,'Edited 7',8])
  assert.equal(want.surviving.length,63)
  assert.equal(want.restored,true)
})
test('A replacement owns a complete new generation even when zero old buttons were drawn', () => {
  const want = expected({ delay:1, index:0, action:'replace' })
  assert.equal(want.restored,false)
  assert.deepEqual(want.updates,Array.from({length:64},(_,i)=>i))
  assert.deepEqual(want.surviving,Array.from({length:64},(_,i)=>i+64))
})
test('Cancellation leaves an adopted handle intact until the final close', () => {
  const want = expected({ delay:0, index:15, action:'adopt' })
  assert.deepEqual(want.updates,[0,1,2,3,4,5,6,7,'Live 15'])
  assert.deepEqual(want.surviving,[15])
  assert.equal(want.restored,false)
})
test('A flaky close leaves only that handle for a retry', () => {
  const want = expected({ delay:1, index:51, action:'retry' })
  assert.deepEqual(want.surviving,[51])
  assert.equal(want.restored,'retry')
  assert.equal(want.updates.length,48)
})
test('The checker rejects a missed edit, an early update and a leaked controller', () => {
  const want = expected(task)
  check(task,want)
  for (const edit of [
    row=>{ row.updates[6] = 7 },
    row=>{ row.updates.unshift(0) },
    row=>{ row.surviving.push(0) },
    row=>{ row.restored = false }
  ]) {
    const row = structuredClone(want)
    edit(row)
    assert.throws(()=>check(task,row))
  }
})
