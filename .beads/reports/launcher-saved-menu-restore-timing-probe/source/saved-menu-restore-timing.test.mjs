import assert from 'node:assert/strict'
import test from 'node:test'
import { createRestoreTiming } from './saved-menu-restore-timing.mjs'

const repo='/Users/taowang/projects/tockteam'
assert.equal(process.execPath,`${repo}/.stage/node-runtime/bin/node`)
assert.equal(process.version,'v24.20.0')
assert.equal(process.versions.modules,'137')
assert.equal(process.platform,'darwin')
assert.equal(process.arch,'arm64')
assert.equal(process.env.NODE_OPTIONS,undefined)

function increasingClock(){let value=0;return()=>value++}
function nested(timing,kind,operation=()=>undefined){const token=timing.start(kind);try{return operation()}finally{timing.end(token)}}
function completeStructure(timing,{publication=true,controller=true}={}){
 const final=timing.start('final')
 nested(timing,'validation',()=>nested(timing,'catalog',()=>{
  nested(timing,'lookup')
  nested(timing,'install',()=>{for(const kind of ['files','digest','trust','state'])nested(timing,kind)})
  nested(timing,'namespace')
 }))
 if(publication)nested(timing,'publication',()=>{if(controller)nested(timing,'controller')})
 timing.end(final)
}

const finalTitle='completed reports validate nested exclusive timing totals and measure preserves operation results'
test(finalTitle,async()=>{
 const timing=createRestoreTiming(increasingClock()),returned=Object.freeze({observed:'same-result'})
 const final=timing.start('final')
 nested(timing,'validation',()=>nested(timing,'catalog',()=>{
  assert.strictEqual(timing.measure('lookup',()=>returned),returned)
  nested(timing,'install',()=>{for(const kind of ['files','digest','trust','state'])nested(timing,kind)})
  nested(timing,'namespace')
 }))
 nested(timing,'publication',()=>nested(timing,'controller'))
 timing.end(final)
 const report=timing.report('restored',1)
 assert.equal(report.status,'complete');assert.equal(report.fault,null);assert.equal(report.publicationStarted,true);assert.equal(report.catalogCalls,1)
 assert.deepEqual(report.spans.map(span=>span.kind),['final','validation','catalog','lookup','install','files','digest','trust','state','namespace','publication','controller'])
 assert.deepEqual(report.timings,{
  final:{count:1,inclusiveMs:23,exclusiveMs:3},
  validation:{count:1,inclusiveMs:17,exclusiveMs:2},
  catalog:{count:1,inclusiveMs:15,exclusiveMs:4},
  lookup:{count:1,inclusiveMs:1,exclusiveMs:1},
  install:{count:1,inclusiveMs:9,exclusiveMs:5},
  files:{count:1,inclusiveMs:1,exclusiveMs:1},
  digest:{count:1,inclusiveMs:1,exclusiveMs:1},
  trust:{count:1,inclusiveMs:1,exclusiveMs:1},
  state:{count:1,inclusiveMs:1,exclusiveMs:1},
  namespace:{count:1,inclusiveMs:1,exclusiveMs:1},
  publication:{count:1,inclusiveMs:3,exclusiveMs:2},
  controller:{count:1,inclusiveMs:1,exclusiveMs:1},
 })
 assert.equal(Object.values(report.timings).reduce((sum,row)=>sum+row.exclusiveMs,0),report.timings.final.inclusiveMs)

 const failureTiming=createRestoreTiming(increasingClock()),failureFinal=failureTiming.start('final'),sentinel=new Error('preserve original operation error')
 assert.throws(()=>failureTiming.measure('validation',()=>{throw sentinel}),error=>error===sentinel)
 failureTiming.end(failureFinal)
})

test('invalid evidence and refusal outcomes report their exact timing status',async()=>{
 const invalid=(timing,outcome='restored',expectedSnapshots=1)=>{
  const report=timing.report(outcome,expectedSnapshots)
  assert.equal(report.status,'invalid');assert.equal(report.timings,null)
  return report
 }
 {
  const timing=createRestoreTiming(increasingClock()),final=timing.start('final');timing.end(final)
  assert.equal(invalid(timing).fault,'missing-spans')
 }
 {
  const timing=createRestoreTiming(increasingClock()),final=timing.start('final'),catalog=timing.start('catalog')
  timing.end(catalog);timing.end(final)
  assert.equal(invalid(timing).fault,'span-parent')
 }
 {
  const timing=createRestoreTiming(increasingClock()),final=timing.start('final'),validation=timing.start('validation'),catalog=timing.start('catalog')
  timing.end(validation)
  const report=invalid(timing)
  assert.equal(report.fault,'span-close-order')
  void final;void catalog
 }
 {
  const timing=createRestoreTiming(increasingClock(),1),final=timing.start('final')
  timing.start('validation')
  assert.equal(invalid(timing).fault,'span-limit')
  void final
 }
 {
  const timing=createRestoreTiming(()=>Number.NaN)
  timing.start('final')
  assert.equal(invalid(timing).fault,'clock')
 }
 {
  let tick=0
  const timing=createRestoreTiming(()=>tick<2?tick++:Number.NaN)
  const final=timing.start('final'),sentinel=new Error('clock fault while closing a failed operation')
  assert.throws(()=>timing.measure('validation',()=>{throw sentinel}),error=>error===sentinel)
  timing.end(final)
  assert.equal(invalid(timing,'threw').fault,'clock')
 }
 {
  let clockCalls=0
  const timing=createRestoreTiming(()=>clockCalls++)
  assert.equal(timing.measure('files',()=>17),17)
  assert.equal(clockCalls,0,'Discovery must run without measuring file reads')
 }

 {
  const timing=createRestoreTiming(increasingClock())
  completeStructure(timing,{publication:false})
  const report=timing.report('refused',1)
  assert.equal(report.status,'refused');assert.equal(report.fault,null);assert.equal(report.publicationStarted,false);assert.equal(report.catalogCalls,1)
 }
 {
  const timing=createRestoreTiming(increasingClock()),report=timing.report('refused',1)
  assert.equal(report.status,'before-final');assert.equal(report.publicationStarted,false)
 }
})
