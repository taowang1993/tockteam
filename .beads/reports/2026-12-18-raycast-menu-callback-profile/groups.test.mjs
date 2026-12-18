import {test} from 'node:test'
import assert from 'node:assert/strict'
import {classifyMenuSample, sampleBand} from './groups.js'

const app=name=>({binaryName:'AppKit',name})
const button=app('-[NSStatusBarButtonCell drawWithFrame:inView:]')
const image=app('-[NSButtonCell drawImage:withFrame:inView:]')
const title=app('-[NSButtonCell _configureAndDrawTitleWithCellFrame:controlView:]')
const redraw=app('-[NSStatusItem _redrawReplicantSnapshot:sourceView:]')
const connect=app('-[NSSceneStatusItem _connectScene:]')
const commit={binaryName:'QuartzCore',name:'CA::Transaction::commit()'}
const sample=(...frames)=>classifyMenuSample(frames)
test('Count a drawing stack once, preserving cause, content and overlaps',()=>{
 const x=sample(image,button,redraw,connect,connect)
 assert.deepEqual(x,{work:'button',route:'connect',content:'image',replica:true,scene:true,status:true,commit:false})
 assert.equal(sample(title,button,commit).content,'title')
 assert.equal(sample(title,button,commit).route,'commit')
 assert.equal(sample(button,redraw,app('-[NSSceneStatusItem scene:didUpdateSettings:]')).route,'settings')
 assert.equal(sample(button,redraw,app('-[NSStatusItem _updateReplicantsUnlessMenuIsTracking:]')).route,'timer')
 assert.equal(sample(button,connect,commit).route,'multiple')
 assert.equal(sample(button,connect,commit).commit,true)
 assert.equal(sample(button,connect,commit).scene,true)
})
test('Separate setup, redraw, status, commit and unrelated frames',()=>{
 assert.equal(sample(redraw,connect).work,'replica')
 assert.equal(sample(connect).work,'scene')
 assert.equal(sample(app('-[NSStatusBar _statusItemWithLength:withPriority:]')).work,'status')
 assert.equal(sample(commit).work,'commit')
 assert.equal(sample({...button,binaryName:'Other'}).work,'other')
 assert.equal(sample(title).content,'none')
 assert.equal(sample(title,image,button).content,'multiple')
 assert.throws(()=>sample())
})
test('Use half-open time ranges and reject cross-process, off-thread or idle samples',()=>{
 const test=(overrides={})=>sampleBand({pid:5,tid:3,start:1000,end:1500,time:1000,owner:5,main:3,running:true,prior:100,...overrides})
 assert.equal(test(),'window')
 assert.equal(test({time:1499}),'window')
 assert.equal(test({time:1500}),null)
 assert.equal(test({time:999}),'before')
 assert.equal(test({time:900}),'before')
 assert.equal(test({time:899}),null)
 for(const opts of [{running:false},{time:999,prior:0},{tid:4},{pid:1}]) assert.equal(test(opts),null)
})
