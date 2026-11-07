
import assert from 'node:assert/strict'
const now=()=>performance.now()
let began,publication,ended,discoveryStart,resource
const discoverySteps=[],nativeBatches=[]
export function startDiscovery() {
  assert.equal(discoveryStart,undefined)
  discoveryStart=now()
}
export function finishDiscovery() {
  assert.ok(Number.isFinite(discoveryStart)&&discoverySteps.length<128)
  discoverySteps.push([discoveryStart,now()])
  discoveryStart=undefined
}
export function begin() {
  assert.equal(began,undefined)
  finishDiscovery()
  began=now()
}
export function beginPublication() {
  assert.equal(publication,undefined)
  assert.ok(Number.isFinite(began))
  publication=now()
}
export function end() {
  assert.equal(ended,undefined)
  ended=now()
}
export function noteNativeGuard(startMs,endMs) {
  assert.equal(resource,undefined)
  resource={startMs,endMs}
}
export function readNative(jobs,read) {
  assert.ok(Number.isFinite(began));assert.equal(publication,undefined)
  assert.equal(jobs.length,8);assert.ok(nativeBatches.length<8)
  const startMs=now()
  const output=read(jobs)
  const endMs=now()
  assert.ok(Array.isArray(output)&&output.length===jobs.length&&output.every(row=>Array.isArray(row)))
  nativeBatches.push({jobs:jobs.length,ms:endMs-startMs,startMs,endMs})
  return output
}
export function attributeGap(gap,marks) {
  assert.ok(gap&&Number.isFinite(gap.startMs)&&Number.isFinite(gap.endMs)&&gap.endMs>gap.startMs)
  assert.equal(marks.length,6)
  assert.ok(marks.every((mark,index)=>Number.isFinite(mark)&&(index===0||mark>=marks[index-1])))
  const bounds=[-Infinity,...marks,Infinity]
  const phases=['before-restore','discovery','final-validation','native-publication','restore-continuation','teardown','after-teardown']
  const overlap=(start,end)=>Math.max(0,Math.min(gap.endMs,end)-Math.max(gap.startMs,start))
  const slices=Object.fromEntries(phases.map((phase,index)=>[phase,overlap(bounds[index],bounds[index+1])]))
  const durationMs=gap.endMs-gap.startMs
  assert.ok(Math.abs(Object.values(slices).reduce((sum,ms)=>sum+ms,0)-durationMs)<1e-6)
  return {...gap,durationMs,slices}
}
export function report({gap,restoreStarted,teardownStarted,teardownEnded,gcEvents,gcTruncated}) {
  assert.equal(nativeBatches.length,8)
  assert.ok(began<=publication&&publication<=ended)
  assert.ok(resource&&resource.startMs>=publication&&resource.endMs<=ended)
  assert.ok(discoverySteps.length>=64&&discoverySteps.every(([start,end])=>start>=restoreStarted&&end<=began))
  const maximumGap=attributeGap(gap,[restoreStarted,began,publication,ended,teardownStarted,teardownEnded])
  const maxDiscoveryStepMs=Math.max(...discoverySteps.map(([start,end])=>end-start))
  const measuredGc=gcEvents.filter(event=>event.startMs<gap.endMs&&event.endMs>gap.startMs)
  return {
    finalMs:ended-began,checkedBeforePublicationMs:publication-began,publicationMs:ended-publication,
    nativeBatchMs:nativeBatches.reduce((sum,entry)=>sum+entry.ms,0),nativeBatches,
    timeline:{restoreStarted,validationStarted:began,publicationStarted:publication,finalEnded:ended,teardownStarted,teardownEnded,
      maximumGap,maxDiscoveryStepMs,discoverySteps:discoverySteps.length,nativeGuard:{...resource,ms:resource.endMs-resource.startMs},
      gc:{observed:gcEvents.length,overlappingMaximum:measuredGc,truncated:gcTruncated}}
  }
}
