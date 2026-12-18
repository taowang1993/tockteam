import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkSlots,compare } from './analysis.mjs'

const dir = import.meta.dirname
const read = file => JSON.parse(readFileSync(file,'utf8'))
const hash = file => createHash('sha256').update(readFileSync(file)).digest('hex')
const fields = ['groupedMs','groupedCpu','scanMs','scanCpu','validate','afterMs','firstMs','elapsed','spent']
const names = ['current','early','pause','both']

function replay(root, log) {
  const get = name => read(join(root,name+'.json'))
  assert.equal(hash(join(root,'sources.json')),'d546c50d0d90f6c4be0223ebafe477f1f5760d16d0c0bbe5f751bea8d18083ff')
  const pins = get('sources')
  assert.equal(pins.sha,'f1dd5b05a24d19e9a8b552fd895bbc3c51e927cc')
  for (const [file,digest] of Object.entries(pins.modules)) assert.equal(hash(join(dir,file)),digest)
  for (const [file,digest] of Object.entries(pins.sources)) assert.equal(hash(join(dir,'../../..',file)),digest)
  for (const name of ['compile','variant','scan']) {
    const end = get(name+'.end')
    assert.ok(end.code === 0 && end.retired && end.pid === get(name+'.start').pid)
    assert.equal(hash(join(root,name+'.log')),end.log)
  }
  assert.equal(get('scan.start').args.at(-1),'--max-capacity-saved-menus')
  const { groups, reference, totals, length, depth, digest, ownedRootReceipt:owner, error } =
    JSON.parse(readFileSync(join(root,'scan.log'),'utf8').trim().split('\n').at(-1))
  assert.ok(!error && owner.cleanup.removed && owner.cleanup.verifiedContents && owner.cleanup.verifiedIdentity)
  assert.equal(existsSync(owner.path),false)
  const cleanup = get('removed')
  assert.ok(cleanup.verifiedIdle && cleanup.removed)
  assert.deepEqual(cleanup.identity,get('owner').identity)
  assert.equal(existsSync(get('owner').path),false)
  const events = readFileSync(log,'utf8').trim().split('\n').filter(line=>line.endsWith('}')).map(line=>JSON.parse(line))
  const when = (key, i) => {
    const event = events.find(e=>e.event===key && e.sequence===i)
    assert.ok(event)
    return Date.parse(event.at)
  }
  const windows = groups.map(({sequence:i})=>[i,when('pass',i),when('begin',i+1)])
  return { totals,length,depth,digest,reference,windows,
    groups:groups.map(g=>({ ...g, rows:g.rows.map(r=>[r.name,...fields.map(k=>r[k])]) })),
    counts:groups.flatMap(g=>g.rows.map(r=>[r.reads,r.released,r.controllers,r.closed,r.walked.scan,
      r.walked.before,r.walked.finish,r.walked.shown,r.buttonHash===reference])) }
}

function analyze(proof) {
  const { totals,length,depth,digest,reference,windows,counts } = proof
  assert.deepEqual(totals,{ files:25415, directories:329, bytes:3292041188, symlinks:0 })
  assert.equal(length,227)
  assert.equal(depth,13)
  assert.equal(digest,'da3b470046466ee32757b807f238cb3028bd41bb0d845c6bb095d8d3f34ddc1e')
  assert.match(reference,/^[0-9a-f]{64}$/)
  assert.equal(proof.groups.length,25)
  assert.equal(counts.length,100)
  const groups = proof.groups.map(({i,start,end,sequence,rows},idx)=>{
    assert.equal(i,idx-1)
    assert.deepEqual(rows.map(r=>r[0]).sort(),[...names].sort())
    return { i,start,end,sequence, rows:rows.map(([name,...values],j)=>{
      assert.equal(values.length,fields.length)
      assert.ok(values.every(v=>Number.isFinite(v) && v>=0))
      const early = name==='early' || name==='both', pause = name==='pause' || name==='both'
      assert.deepEqual(counts[4*idx+j],[16,16,64,64,early?400:0,129,257,pause?320:280,true])
      const r = { name,...Object.fromEntries(fields.map((k,i)=>[k,values[i]])) }
      assert.ok(r.groupedMs<=r.scanMs && r.scanMs+r.validate+r.afterMs<=r.firstMs && r.firstMs<=r.elapsed)
      return r
    }) }
  })
  const slackMs = checkSlots(groups,windows)
  const results = {}
  for (const [a,b] of [['current','early'],['current','pause'],['current','both'],['pause','both'],['early','both']]) {
    results[a+'-'+b] = Object.fromEntries(fields.map(key=>[key,compare(groups.slice(1),a,b,key)]))
  }
  return { slackMs,results }
}

const file = join(dir,'result.json')
if (process.argv[2]) {
  const receipt = replay(process.argv[2],process.argv[3])
  analyze(receipt)
  if (existsSync(file)) assert.deepEqual(receipt,read(file))
  const { groups,counts,...meta } = receipt
  const rows = a => a.map(row=>JSON.stringify(row)).join(',\n    ')
  const head = Object.entries(meta).map(([k,v])=>JSON.stringify(k)+': '+JSON.stringify(v)).join(',\n  ')
  console.log('{\n  '+head+',\n  "groups": [\n    '+rows(groups)+'\n  ],\n  "counts": [\n    '+rows(counts)+'\n  ]\n}')
} else console.log(JSON.stringify(analyze(read(file)),null,2))
