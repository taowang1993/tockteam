import assert from 'node:assert/strict'
import test from 'node:test'
import { compare, checkSlots } from './analysis.mjs'

const names = ['current','early','pause','both']
const permute = items => items.length ? items.flatMap(i => permute(items.filter(x=>x!==i)).map(seq=>[i,...seq])) : [[]]
const groups = permute(names).map((order,i) => ({
  start:i*1000+250, end:i*1000+500, sequence:i,
  rows:order.map(name=>({ name, ms:i*100 + [10,8,25,23][names.indexOf(name)] }))
}))
const windows = groups.map(g=>[g.sequence,g.start-100,g.end+100])
test('All 24 orders are paired by label regardless of which ran first',()=>{
  const result = compare(groups,'current','early','ms')
  assert.equal(result.shorter,24)
  assert.equal(result.difference,-2)
  assert.equal(result.controlFirst,-2)
  assert.equal(result.trialFirst,-2)
  assert.equal(compare(groups,'current','both','ms').difference,13)
})
test('Incomplete orders, duplicate blocks, missing timings and invalid timings are rejected',()=>{
  const check = input => compare(input,'current','both','ms')
  assert.throws(()=>check(groups.slice(1)))
  assert.throws(()=>check(groups.with(1,groups[2])))
  for (const ms of [NaN,-1,Infinity,undefined]) {
    const sample = structuredClone(groups)
    sample[0].rows[0].ms = ms
    assert.throws(()=>check(sample))
  }
})
test('Both neighboring recovery cases must stay outside the entire block',()=>{
  assert.equal(checkSlots(groups,windows),100)
  for (const pair of [[0,0,485],[0,275,900],[0,300,401]]) {
    assert.throws(()=>checkSlots(groups,windows.with(0,pair)))
  }
  assert.throws(()=>checkSlots(groups,windows.slice(1)))
})
