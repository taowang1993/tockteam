import {test} from 'node:test'
import assert from 'node:assert/strict'
import {checkOrder, observerClock, drawInGroups, checkDraws, checkButtons, checkWindow, observeClocks} from './scale.mjs'
import {readFileSync} from 'node:fs'

const target=JSON.parse(readFileSync(new URL('./target.json',import.meta.url)))
const {order,diagnostics:{labels}}=target
test('Each block uses every size, with balanced positions and within-block predecessors',()=>{
  checkOrder(order,labels)
  for(const bad of [order.slice(1),[...order].fill(8,0,2),[...order].reverse().slice(5),Array(order.length/5).fill(order.slice(0,5)).flat()]){
    assert.throws(()=>checkOrder(bad,labels))
  }
  const switched=order.slice()
  switched.splice(0,5,...switched.slice(0,5).reverse())
  assert.throws(()=>checkOrder(switched,labels))
})
test('Publish every approved payload exactly once, with a timer between groups',async()=>{
  const entries=Object.entries(target.wires)
  const pins=entries.map(([title,wireSha256])=>({title,wireSha256}))
  for(const n of labels) {
    let t=2,passes=0,ensured=0
    const order=[],waits=[]
    const frames=await drawInGroups(n,pins,target.wires,{
      ensure:()=>ensured++, now:()=>t, cpu:()=>t*500, delay:async ms=>{ t+=ms+6;waits.push(ms) },
      update:i=>{order.push(i);passes++;t+=2}
    })
    assert.deepEqual(order,entries.map((_,i)=>i))
    assert.equal(ensured,64/n)
    assert.equal(passes,64)
    assert.deepEqual(waits,Array(64/n-1).fill(8))
    assert.equal(frames.length,64/n)
    assert.equal(frames[0].start,2)
    assert.equal(frames.at(-1).end,2+128+14*waits.length)
    checkDraws(n,frames)
    assert.throws(()=>checkDraws(n,frames.slice(1)))
    assert.throws(()=>checkDraws(n,[{...frames[0],size:0},...frames.slice(1)]))
    const buttons=pins.map(p=>({...p,native:true,nativeUpdates:1,nativeCloses:1,closeAttempts:1}))
    checkButtons(n,buttons,target.wires)
    buttons[0].nativeUpdates=2
    assert.throws(()=>checkButtons(n,buttons,target.wires))
  }
})
test('Reject drift, ordering errors and unsupported sizes before the first button and stop on cancellation',async()=>{
  const pins=Object.entries(target.wires).map(([title,wireSha256])=>({title,wireSha256}))
  let deliveries=0,ok=true
  const ports={ensure:()=>assert.ok(ok),now:()=>1,cpu:()=>1,delay:async()=>{ok=false},update:()=>deliveries++}
  for(const invalid of [pins.slice(1),pins.toReversed(),[...pins.slice(0,63),{...pins.at(-1),wireSha256:'0'.repeat(64)}]]){
    await assert.rejects(drawInGroups(8,invalid,target.wires,ports))
  }
  for(const n of [0,1,3,9,65,NaN,'8'])await assert.rejects(drawInGroups(n,pins,target.wires,ports))
  assert.equal(deliveries,0)
  await assert.rejects(drawInGroups(16,pins,target.wires,ports))
  assert.equal(deliveries,16)
})
test('Retain later stalls and CPU separately from the first callback',()=>{
  const stamps=[[0.2,0],[1,800],[13,7000],[182,146000],[500,158000]]
  const sample={windowElapsedMs:500,durationMs:500,stepMs:8,firstTickMs:1,firstTickCpuMs:0.8,windowCpuMs:158,
    maxLaterGap:{durationMs:318},maxPostPublicationGap:{durationMs:318},callbackCount:4}
  checkWindow(sample,stamps,500)
  for(const bad of [stamps.slice(1),stamps.toReversed(),stamps.map(([ms,cpu],i)=>[ms,i===2?0:cpu])]){
    assert.throws(()=>checkWindow(sample,bad,500))
  }
  assert.throws(()=>checkWindow({...sample,windowCpuMs:155},stamps,500))
  assert.throws(()=>checkWindow(sample,stamps,1000))
  assert.throws(()=>checkWindow({...sample,maxLaterGap:{durationMs:8}},stamps,500))
})
test('Observation keeps original absolute times and measures CPU relative to its own start',()=>{
  let t=23
  const samples=[]
  const ports=observeClocks(20,()=>t,()=>({user:t*1000,system:1700}),samples)
  assert.equal(ports.now(),23)
  assert.deepEqual(ports.sampleCpu(),{user:23000,system:1700})
  t+=9
  ports.now();ports.sampleCpu()
  assert.deepEqual(samples,[[3,0],[12,9000]])
})

test('Keep any last timer after restore and exclude both wall-clock reads',()=>{
  for(const late of [[],[1098.39525],[1098.39525,1106.4]]){
    let t=0
    const clock=observerClock(()=>t,x=>x)
    const {performance:p,setImmediate:schedule}=clock.ports
    p.now() // prior sample
    assert.equal(schedule(3),3)
    t=1; p.now() // start of wall time
    t=31; p.now()
    t=1098.381041; p.now() // end of wall time
    assert.equal(schedule(4),4)
    for(const stamp of late){t=stamp;p.now()}
    t=1111; p.now()
    assert.deepEqual(clock.samples(1098.381041-1),[0,31,...late,1111])
    assert.throws(()=>clock.samples(1098.39525-1))
  }
})
