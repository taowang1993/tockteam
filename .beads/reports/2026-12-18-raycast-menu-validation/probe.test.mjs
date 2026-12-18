import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createMeter} from './probe.mjs'

test('The final check assigns nested time only once and excludes earlier and later work',()=>{
  let t=10
  const m=createMeter(()=>t)
  m.measure('outside',()=>{t+=7;m.directory('/discovery')})
  m.start()
  t+=3
  assert.equal(m.measure('install',()=>{
    t+=2
    m.measure('before',()=>{m.directory('/a');t+=5})
    m.measure('after',()=>{m.directory('/a');t+=6})
    t++
    return 14
  }),14)
  t++
  const s=m.stop()
  m.measure('after',()=>{m.directory('/later');t+=1})
  assert.equal(s.start,17)
  assert.equal(s.end,35)
  assert.equal(s.parts.install.ms,3)
  assert.equal(s.parts.before.ms,5)
  assert.equal(s.parts.after.ms,6)
  assert.equal(s.parts.other.ms,4)
  assert.equal(s.parts.after.calls,1)
  assert.equal(s.parts.after.opens,1)
  assert.equal(s.parts.outside,undefined)
  assert.equal(s.uniqueDirectories,1)
  assert.equal(s.opens,2)
  assert.equal(Object.values(s.parts).reduce((v,a)=>v+a.ms,0),18)
})

test('A nested refusal passes through intact and leaves the next measurement in its own phase',()=>{
  let now=0
  const m=createMeter(()=>now)
  const expected=new Error('refuse')
  m.start()
  m.measure('install',()=>{
    assert.throws(()=>m.measure('state',()=>{now+=4;throw expected}), e=>e===expected)
    now+=3
    m.directory('/next')
  })
  const data=m.stop()
  assert.equal(data.parts.state.ms,4)
  assert.equal(data.parts.install.ms,3)
  assert.equal(data.parts.install.opens,1)
  assert.throws(()=>m.start())
  assert.throws(()=>m.stop())
})
test('Instrument the correct calls once or refuse the changed source', async()=>{
  const {instrument}=await import('./probe.mjs')
  const file='user-raycast-command-state.ts'
  const block='try { root = canonicalSupportRoot(dirname(path)) }\nconst current = canonicalSupportRoot(dirname(path))\nconst { bytes } = readTrustedRaycastFileSnapshot(path, byteLimit, identity)'
  const text=instrument(file,block)
  assert.equal(text.match(/__tlV.measure/g)?.length,3)
  assert.equal(text.match(/canonicalSupportRoot/g)?.length,2)
  assert.throws(()=>instrument(file,block+block))
  assert.throws(()=>instrument(file,block.replace('current','different')))
})
