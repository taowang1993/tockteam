import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { setImmediate as tick, setTimeout as sleep } from 'node:timers/promises'
import { loadVariant } from './variant.mjs'

const sha = data => createHash('sha256').update(data).digest('hex')
const { MENU_BRIDGE:binary, RECOVERY_LOG:log } = process.env
const digest = sha(readFileSync(binary))
assert.equal(digest,'da3b470046466ee32757b807f238cb3028bd41bb0d845c6bb095d8d3f34ddc1e')
const addon = createRequire(import.meta.url)(binary)
assert.equal(addon.abiVersion,6)
const now = () => performance.now()
const cpu = () => process.threadCpuUsage()
function used(start) {
  const { user, system } = process.threadCpuUsage(start)
  return (user+system)/1000
}

// Only the headless capacity experiment shares the machine with the
// endurance check. Start each set just after that check goes idle.
async function idleAfter(previous, ensureCurrent) {
  if (!log) return
  const end = now() + 65000
  while (now() < end) {
    ensureCurrent()
    const lines = readFileSync(log,'utf8').trimEnd().split('\n')
    const last = lines.findLast(line=>line.startsWith('{"event":"pass"') || line.startsWith('{"event":"begin"'))
    if (last && last.startsWith('{"event":"pass"') && last.endsWith('}')) {
      const { at, sequence } = JSON.parse(last), age = Date.now()-Date.parse(at)
      if (sequence > previous && age > 1000 && age < 4000) return sequence
    }
    await sleep(250)
  }
  throw Error('No free window between recovery cases')
}

function permutations(items) {
  return items.length ? items.flatMap(item=>permutations(items.filter(x=>x!==item)).map(tail=>[item,...tail])) : [[]]
}
const schedules = [
  { name:'current', native:false, delay:0 },
  { name:'early', native:true, delay:0 },
  { name:'pause', native:false, delay:1 },
  { name:'both', native:true, delay:1 }
]
export async function measureScan({ catalogRoot, legacyRoot, keyed, smoke, ensureCurrent, totals }) {
  const n = smoke ? 2 : 64
  assert.equal(keyed.length,n)
  const length = Buffer.byteLength(catalogRoot), depth = catalogRoot.split('/').length-1
  if (!smoke) {
    assert.equal(length,227)
    assert.equal(depth,13)
    assert.deepEqual(totals,{ files:25415, directories:329, bytes:3292041188, symlinks:0 })
  }
  const titles = [...keyed].sort((a,b)=>a.id.localeCompare(b.id)).map(row=>'Saved '+row.extensionId)
  const variants = new Map()
  for (const { name, native, delay } of schedules) variants.set(name,await loadVariant(native,delay))
  const cpuClock = cpu()
  let reference
  async function sample({ name,native,delay }) {
    ensureCurrent()
    global.gc()
    await tick()
    const { MenuCatalog,createMenus } = variants.get(name)
    const catalog = new MenuCatalog({root:catalogRoot,legacyRoot})
    let phase = 'scan', reads = 0, released = 0, controllers = 0, resolutions = 0, scanGroups = 0
    const walked = { scan:0, before:0, finish:0, shown:0 }
    const wires = [], errors = [], closed = new Set()
    let scanMs = 0, scanCpu = 0, groupedMs = 0, groupedCpu = 0, validate = 0, afterValidation, firstButton
    let started, cpuStart
    const discover = catalog.discoverSavedMenuGroup.bind(catalog)
    catalog.discoverSavedMenuGroup = async (...args) => {
      const start = now(), initial = cpu()
      if (args[0].length > 1) scanGroups++
      const result = await discover(...args)
      groupedMs += now()-start
      groupedCpu += used(initial)
      return result
    }
    const prepare = catalog.prepareFinalSavedMenuSnapshots.bind(catalog)
    catalog.prepareFinalSavedMenuSnapshots = async (...args) => {
      scanMs = now()-started
      scanCpu = used(cpuStart)
      assert.equal(phase,'scan')
      phase = 'before'
      const complete = await prepare(...args)
      return visit => {
        phase = 'finish'
        const start = now()
        const result = complete(visit)
        afterValidation = now()
        validate = afterValidation-start
        phase = 'shown'
        return result
      }
    }
    const read = jobs => {
      assert.equal(jobs.length,Math.min(8,n))
      assert.equal(released,reads)
      const finish = addon.startSavedMenuBatch(jobs)
      reads++
      return Object.assign(()=>{ released++; return finish() },{ ready:()=>finish.ready() })
    }
    const unexpected = () => errors.push('Unexpected menu action')
    const menus = createMenus({
      catalog, readDiscoveryBatch:read, readSavedMenuBatch:read,
      getSavedMenuDirectoryWalk:() => {
        resolutions++
        return path => { walked[phase]++; return addon.walkSavedMenuDirectory(path) }
      },
      icon:bytes=>bytes, open:unexpected, send:unexpected, onTracking:unexpected,
      onError:e=>errors.push(e.message),
      createNative() {
        const i = controllers++
        return {
          update(wire) {
            firstButton ??= now()
            if (i !== wires.length || closed.has(i)) errors.push('Invalid update')
            wires.push(wire)
          },
          close() { if (closed.has(i)) errors.push('Repeated close'); closed.add(i) }
        }
      }
    })
    let applied, elapsed, spent
    try {
      const cpuFirst = cpu()
      cpuStart = cpuFirst
      started = now()
      applied = await menus.restore()
      elapsed = now()-started
      spent = used(cpuFirst)
    } finally { menus.close() }
    assert.deepEqual(errors,[])
    assert.ok(applied)
    assert.equal(resolutions,1)
    assert.equal(scanGroups,Math.ceil(n/8))
    assert.equal(released,2*scanGroups)
    assert.equal(reads,released)
    assert.equal(controllers,n)
    assert.equal(closed.size,n)
    assert.equal(wires.length,n)
    const contents = wires.map(wire=>{ const { generation, ...model } = JSON.parse(wire);return model })
    assert.deepEqual(contents.map(m=>m.title),titles)
    const buttonHash = sha(JSON.stringify(contents))
    reference ??= buttonHash
    assert.equal(buttonHash,reference)
    assert.deepEqual(walked,{ scan:native ? 6*n+2*scanGroups : 0, before:2*n+1, finish:4*n+1,
      shown:5*(n>8 && delay?n:Math.max(0,n-8)) })
    ensureCurrent()
    return { name, scanMs, scanCpu, groupedMs, groupedCpu, validate, firstMs:firstButton-started,
      afterMs:firstButton-afterValidation, elapsed, spent, reads, released, controllers, closed:closed.size, walked, buttonHash }
  }
  const orders = permutations(schedules)
  const groups = []
  let sequence = -1
  // The step is coprime with 24. Each order is used once after the warm-up.
  for (let i = -1; i < (smoke ? 1 : 24); i++) {
    if (!smoke && log) sequence = await idleAfter(sequence,ensureCurrent)
    const start = Date.now()
    const rows = []
    for (const schedule of orders[i < 0 ? 0 : (i*7+5)%24]) rows.push(await sample(schedule))
    const end = Date.now()
    const block = { i,start,end,sequence,rows }
    console.log(JSON.stringify({ event:'block', i, sequence, start, end }))
    groups.push(block)
  }
  return { totals,length,depth,digest,reference,groups,cpuMs:used(cpuClock) }
}
