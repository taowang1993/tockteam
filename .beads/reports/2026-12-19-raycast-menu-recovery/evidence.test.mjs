import assert from 'node:assert/strict'
import test from 'node:test'
import { checkCase, counts, memory } from './evidence.mjs'

const before = { delay:1, action:'close', index:0 }
const last = { delay:0, action:'replace', index:63 }
const first = { walks:1092, reads:32, joins:32, reserved:128, updates:64, attempts:2 }
test('A cancellation before the first draw has only the recovery updates',()=>{
  assert.deepEqual(counts(before),first)
  assert.doesNotThrow(()=>checkCase(before,{ ...first, interruptedMs:40, recoveredMs:60, lag:2 }))
})
test('A replacement during the last pause adds a full generation and joins all reads',()=>{
  assert.deepEqual(counts(last),{ walks:1958,reads:48,joins:48,reserved:192,updates:184,attempts:3 })
})
test('A disabled entry ends the check before its saved state can be read',()=>{
  assert.equal(counts({ ...before,index:7,action:'disable' }).walks,1130)
  assert.equal(counts({ ...before,index:7,action:'launch' }).walks,1132)
})
test('Reject a missing join, stale draw or missing timing',()=>{
  const data = { ...first, interruptedMs:40, recoveredMs:60, lag:2 }
  for (const key of ['walks','joins','reserved','updates','attempts','reads']) {
    assert.throws(()=>checkCase(before,{ ...data,[key]:data[key]+1 }))
  }
  for (const key of ['interruptedMs','recoveredMs','lag']) assert.throws(()=>checkCase(before,{ ...data,[key]:NaN }))
})

test('Checkpoints preserve the warm-up and detect gaps or a running timer',()=>{
  const samples = Array.from({length:33},(_,i)=>({ completed:i*30,heapUsed:i?20+i:300,rss:123,files:11,
    external:10,arrayBuffers:4,resources:[] }))
  assert.deepEqual(memory(samples).heapUsed,{ initial:300,first:21,low:21,high:52,last:52 })
  assert.throws(()=>memory(samples.slice(1)))
  assert.throws(()=>memory(samples.with(5,samples[6])))
  assert.throws(()=>memory(samples.with(3,{ ...samples[3],resources:['Timeout'] })))
})
