import assert from 'node:assert/strict'

// Synthetic snapshots only. Reject a mismatched set before showing even the first button.
export async function drawInGroups(size, pins, wires, {ensure, now, cpu, delay, update}) {
  assert.ok([4,8,16,32,64].includes(size))
  assert.equal(pins.length,64)
  assert.deepEqual(pins.map(({title,wireSha256})=>[title,wireSha256]),Object.entries(wires))
  const frames=[]
  for(let first=0;first<64;first+=size){
    if(first)await delay(8)
    ensure()
    const start=now(), initial=cpu()
    for(let i=first;i<first+size;i++)update(i)
    const end=now(), cpuMs=(cpu()-initial)/1000
    frames.push({first,size,start,end,cpuMs})
  }
  return frames
}

export function checkDraws(size,frames){
  assert.ok([4,8,16,32,64].includes(size))
  assert.equal(frames.length,64/size)
  for(const [i,g] of frames.entries()){
    assert.equal(g.first,i*size)
    assert.equal(g.size,size)
    assert.ok([g.start,g.end,g.cpuMs].every(x=>Number.isFinite(x)&&x>=0))
    assert.ok(g.start<=g.end)
    if(i>0)assert.ok(g.start>frames[i-1].end)
  }
}

export function checkOrder(order,labels) {
  const n=labels.length
  assert.equal(new Set(labels).size,n)
  assert.equal(order.length,n*n*2)
  const counts=()=>Array.from({length:n},()=>Array(n).fill(0))
  const positions=counts(),pairs=counts()
  for(let k=0;k<order.length;k+=n){
    const block=order.slice(k,k+n).map(v=>labels.indexOf(v))
    assert.ok(block.every(i=>i>=0)&&new Set(block).size===n)
    for(const [j,a] of block.entries()){
      positions[j][a]++
      if(j>0)pairs[block[j-1]][a]++
    }
  }
  for(let i=0;i<n;i++)for(let j=0;j<n;j++){
    assert.equal(positions[i][j],2)
    assert.equal(pairs[i][j],i===j?0:2)
  }
}

export function checkButtons(count,buttons,wires) {
  assert.ok([4,8,16,32,64].includes(count))
  assert.equal(buttons.length,64)
  assert.deepEqual(buttons.map(b=>[b.title,b.wireSha256]),Object.entries(wires))
  for(const b of buttons){
    assert.equal(b.native,true)
    assert.equal(b.nativeUpdates,1)
    assert.equal(b.nativeCloses,1)
    assert.equal(b.closeAttempts,1)
  }
}

export function observeClocks(publicationEnd,now,cpu,stamps) {
  let initial,clock
  return {
    now(){clock=now();return clock},
    sampleCpu(){
      const v=cpu(),current=v.user+v.system
      initial??=current
      stamps.push([clock-publicationEnd,current-initial])
      return v
    }
  }
}

export function checkWindow(w,steps,ms){
  assert.equal(w.durationMs,ms)
  assert.equal(w.stepMs,8)
  assert.equal(steps.length,w.callbackCount+1)
  assert.ok(w.callbackCount>=1&&w.windowElapsedMs>=ms)
  assert.equal(steps[0][1],0)
  let last=0,priorCpu=0,peak=0
  for(const [i,[at,cpu]] of steps.entries()){
    assert.ok(Number.isFinite(at)&&at>=last&&Number.isSafeInteger(cpu)&&cpu>=priorCpu)
    if(i>=2)peak=Math.max(peak,at-last)
    last=at;priorCpu=cpu
  }
  assert.equal(w.firstTickMs,steps[1][0])
  assert.equal(w.firstTickCpuMs,steps[1][1]/1000)
  assert.equal(w.windowElapsedMs,last)
  assert.equal(w.windowCpuMs,priorCpu/1000)
  assert.equal(w.maxLaterGap?.durationMs??0,peak)
  assert.equal(w.maxPostPublicationGap.durationMs,Math.max(w.firstTickMs,peak))
}

// The observer requests its second immediate just after reading the wall clock.
// A timer can run between that request and the last immediate.
export function observerClock(now, schedule) {
  const times=[]
  let calls=0, wallIndex=-1
  return {
    ports:{
      performance:{now(){
        const t=now()
        times.push(t)
        return t
      }},
      setImmediate(...args){
        if(++calls===2)wallIndex=times.length-1
        return schedule(...args)
      }
    },
    samples(wallMs){
      assert.equal(calls,2)
      assert.ok(wallIndex>1&&wallIndex<times.length-1)
      assert.equal(times[wallIndex]-times[1],wallMs)
      return times.filter((_,i)=>i!==1&&i!==wallIndex)
    }
  }
}
