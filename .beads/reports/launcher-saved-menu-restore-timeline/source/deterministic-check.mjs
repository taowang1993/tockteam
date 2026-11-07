import {fileURLToPath} from 'node:url'
const INPUT={path:fileURLToPath(new URL('./observer.mjs',import.meta.url)),timing:fileURLToPath(new URL('./timing.mjs',import.meta.url))}

import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'
const {createSavedMenuComparisonObserver}=await import(pathToFileURL(INPUT.path).href)
let clock=100, id=0, resolveResult
const pending=new Map()
const tick=()=>{
 const [token,run]=pending.entries().next().value
 pending.delete(token)
 run()
}
const {measure}=createSavedMenuComparisonObserver({
 ensureCurrent(){},
 performance:{now:()=>clock},
 setImmediate(callback){pending.set(++id,callback);return id},
 clearImmediate(token){pending.delete(token)}
})
const measurement=measure(()=>new Promise(resolve=>{resolveResult=resolve}))
clock=105;tick()
clock=140;tick()
resolveResult('restored')
await Promise.resolve()
clock=220;tick();tick()
const result=await measurement
assert.equal(result.value,'restored')
assert.equal(result.initialTimerLatenessMs,5)
assert.equal(result.maxEventLoopGapMs,80)
assert.deepEqual(result.maximumGap,{startMs:140,endMs:220})
assert.equal(pending.size,0)
console.log(JSON.stringify({pass:true,maximum:result.maximumGap,elapsed:result.maxEventLoopGapMs}))

const {attributeGap}=await import(pathToFileURL(INPUT.timing).href)
const resultGap=attributeGap({startMs:90,endMs:500},[100,120,310,460,461,470])
assert.deepEqual(resultGap.slices,{
  'before-restore':10,'discovery':20,'final-validation':190,'native-publication':150,
  'restore-continuation':1,'teardown':9,'after-teardown':30
})
assert.deepEqual(attributeGap({startMs:105,endMs:112},[100,120,310,460,461,470]).slices,
  {'before-restore':0,'discovery':7,'final-validation':0,'native-publication':0,'restore-continuation':0,'teardown':0,'after-teardown':0})
assert.throws(()=>attributeGap({startMs:105,endMs:112},[100,120,110,460,461,470]))
assert.throws(()=>attributeGap(null,[100,120,310,460,461,470]))
console.log(JSON.stringify({phaseAccountingPassed:true,knownGapMs:resultGap.durationMs}))
