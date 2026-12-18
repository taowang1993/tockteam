import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { actions,scenarios } from './cases.mjs'
import { checkCase,counts,memory } from './evidence.mjs'

const dir = import.meta.dirname
const read = file => JSON.parse(readFileSync(file,'utf8'))
const hash = file => createHash('sha256').update(readFileSync(file)).digest('hex')
const digest = 'da3b470046466ee32757b807f238cb3028bd41bb0d845c6bb095d8d3f34ddc1e'
const suiteFiles = 'c348928e4c33d9f1d2a498af4c4f20812ce4526599087ee0a019fd95b3955414'
const stats = ['attempts','reserved','updates','reads','joins','walks']
const tasks = scenarios()
const totals = list => Object.fromEntries(stats.map(key=>[key,list.reduce((sum,row)=>sum+row[key],0)]))

function checkSources(pins,from=join(dir,'../../..')) {
  for (const [name,expected] of Object.entries(pins)) assert.equal(hash(join(from,name)),expected,name)
}
function checkJob(place,name) {
  const start = read(join(place,name+'.start.json')), end = read(join(place,name+'.end.json'))
  assert.ok(start.pid===end.pid && end.retired && end.code===0)
  assert.equal(hash(join(place,name+'.log')),end.log)
  return end.log
}
function checkCleanup(place) {
  const owner = read(join(place,'owner.json')), done = read(join(place,'removed.json'))
  assert.deepEqual(done.identity,owner.identity)
  assert.ok(done.verifiedIdle && done.removed && !existsSync(owner.path))
}
function checkSuite(folder) {
  assert.equal(hash(join(folder,'inputs.json')),suiteFiles)
  checkSources(read(join(folder,'inputs.json')))
  const log = checkJob(folder,'checks')
  assert.equal(log,'82684006f7c16c1c36301262f40096ce64d895ac521ca0e84c44e8b8bdedefec')
  const tap = readFileSync(join(folder,'checks.log'),'utf8').split('\n')
  for (const item of ['tests 301','pass 301','fail 0','skipped 0','cancelled 0']) assert.ok(tap.includes('# '+item))
  checkCleanup(folder)
  return log
}

function replay(root,label = 'long1') {
  assert.ok(['long1','rapid'].includes(label))
  const temp = join(root,label)
  const file = join(temp,'exercise.log')
  assert.equal(hash(join(temp,'sources.json')),label==='long1'?'4864fe697fb736cb06264a0b0bc99a4ae1c4c525c5cb52b6174109380ba60a3d':'88fbd66cdacec394cce64f0682fd102c63b2c984824b7a563f6e337310802556')
  const pins = read(join(temp,'sources.json'))
  assert.equal(pins.sha,label==='long1'?'2103692e0c455f986e82a40db957d805d01f1add':'3bf1d86f71168715ab400f28e7da73e87b8ec6ac')
  checkSources(pins.modules,dir)
  checkSources(pins.sources)
  const suite = checkSuite(join(root,'related'))
  checkJob(temp,'compile')
  const log = checkJob(temp,'exercise')
  checkCleanup(temp)
  const events = readFileSync(file,'utf8').trimEnd().split('\n').map(line=>JSON.parse(line))
  const at = row => Date.parse(row.at)
  let i = 0
  function next(event) {
    const row = events[i++]
    assert.equal(row.event,event)
    assert.ok(Number.isSafeInteger(at(row)) && (i<2 || at(row)>=at(events[i-2])))
    return row
  }
  const start = next('start')
  assert.equal(start.count,tasks.length)
  assert.equal(start.mode,'overnight')
  assert.equal(start.bridge,digest)
  assert.ok(start.pace>0)
  const samples = [next('checkpoint')], blocks = []
  let batch = []
  for (const [sequence,task] of tasks.entries()) {
    const begin = next('begin')
    const { index,action,delay } = begin
    assert.equal(begin.sequence,sequence)
    assert.deepEqual({index,action,delay},task)
    const pass = next('pass')
    assert.equal(pass.sequence,sequence)
    checkCase(task,pass)
    batch.push(pass)
    if ((sequence+1)%30===0) {
      const sample = next('checkpoint')
      assert.equal(sample.completed,sequence+1)
      samples.push(sample)
      blocks.push({ ...totals(batch), maxLagMs:Math.max(...batch.map(x=>x.lag)) })
      batch = []
    }
  }
  const done = next('done')
  assert.equal(i,events.length)
  assert.equal(done.count,tasks.length)
  assert.ok(Math.abs(at(done)-at(start)-done.elapsedMs)<1000)
  return { log,suite,bridge:digest,paceMs:start.pace,started:start.at,ended:done.at,blocks,samples }
}

function summarize(result) {
  assert.equal(result.bridge,digest)
  assert.match(result.log,/^[0-9a-f]{64}$/)
  assert.equal(result.blocks.length,32)
  assert.equal(result.samples.length,33)
  const elapsedMs = Date.parse(result.ended)-Date.parse(result.started)
  assert.ok(elapsedMs >= (tasks.length-1)*result.paceMs)
  for (const [i,block] of result.blocks.entries()) {
    const { maxLagMs,...measured } = block
    assert.ok(Number.isFinite(maxLagMs))
    assert.deepEqual(measured,totals(tasks.slice(i*30,(i+1)*30).map(counts)))
    assert.ok(Date.parse(result.samples[i].at) < Date.parse(result.samples[i+1].at))
  }
  const countsByAction = Object.fromEntries(actions.map(name=>[name,tasks.filter(t=>t.action===name).length]))
  const trial = tasks.filter(t=>t.delay===1).length
  return { elapsedMs, cases:tasks.length, current:tasks.length-trial, trial, countsByAction,
    ...totals(result.blocks), maxLagMs:Math.max(...result.blocks.map(x=>x.maxLagMs)), memory:memory(result.samples) }
}

function both(receipts) {
  const { long1,rapid } = receipts
  assert.ok(Date.parse(rapid.started)>Date.parse(long1.ended))
  assert.ok(long1.paceMs>30000 && rapid.paceMs>=1000 && rapid.paceMs<2000)
  assert.notEqual(long1.log,rapid.log)
  assert.equal(long1.suite,rapid.suite)
  return { paced:summarize(long1), rapid:summarize(rapid) }
}

const file = join(dir,'result.json')
if (process.argv[2]) {
  const result = { long1:replay(process.argv[2]), rapid:replay(process.argv[2],'rapid') }
  both(result)
  if (existsSync(file)) assert.deepEqual(result,read(file))
  console.log(JSON.stringify(result,null,2))
} else console.log(JSON.stringify(both(read(file)),null,2))
