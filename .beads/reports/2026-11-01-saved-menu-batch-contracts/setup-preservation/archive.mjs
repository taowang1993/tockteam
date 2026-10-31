import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, existsSync, fsyncSync, lstatSync, mkdirSync, openSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo='/Users/taowang/projects/tockteam'
const work='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const expectedHead='c5a108471837eb4dd4a64569cd83e659d7b4ecbc'
const target=join(repo,'.beads/reports/2026-11-01-saved-menu-batch-contracts/setup-preservation')
const inventoryPath=join(work,'saved-menu-setup-preservation-inventory.json')
const inventorySHA='3cd2198a49df2ef579c21baa9caa7f1b5fdc538e9dd7ca56fa837bd3a03c5079'
const ledgerPath=join(repo,'.beads/reports/2026-11-01-raycast-full-parallel-hash-attempt/compatibility-ledger.json')
const ledgerSHA='09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257'
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const git=args=>execFileSync('/usr/bin/git',args,{cwd:repo,encoding:'utf8'}).trim()
const checkedRead=path=>{
  const before=lstatSync(path)
  assert.ok(before.isFile()&&!before.isSymbolicLink()&&before.uid===process.getuid())
  assert.equal(realpathSync(path),path)
  assert.ok(before.size<=1024*1024)
  const bytes=readFileSync(path),after=lstatSync(path)
  assert.equal(bytes.length,before.size)
  for(const key of ['dev','ino','uid','mode','size','ctimeMs'])assert.equal(after[key],before[key])
  return bytes
}
assert.equal(git(['rev-parse','HEAD']),expectedHead)
assert.equal(git(['status','--porcelain=v1','--untracked-files=normal']),'')
const inventoryBytes=checkedRead(inventoryPath)
assert.equal(sha(inventoryBytes),inventorySHA)
const inventory=JSON.parse(inventoryBytes)
assert.deepEqual(Object.keys(inventory).sort(),['files','schemaVersion','scope'])
assert.equal(inventory.schemaVersion,1)
assert.equal(inventory.scope,'Small Existing Setup Preservation Policy Only')
assert.equal(inventory.files.length,24)
const inputs=new Map()
const sources=new Map()
for(const row of inventory.files){
  assert.deepEqual(Object.keys(row).sort(),['bytes','path','sha256','source'])
  assert.match(row.path,/^(?:original\/(?:scripts|src|tests\/fixtures)\/[A-Za-z0-9-]+\.(?:mjs|ts)|review\.md|runs\/0[123]\/(?:[A-Za-z0-9.-]+|reviewed-src\/fixture-cleanup\.mjs))$/u)
  assert.equal(resolve(target,row.path),join(target,row.path))
  assert.ok(!inputs.has(row.path))
  const expectedSource=row.path.startsWith('original/')?join(repo,row.path.slice('original/'.length)):
    row.path==='review.md'?join(work,'saved-menu-setup-preservation-review.md'):
    join(work,`saved-menu-setup-preservation-${row.path.slice(5,7)}.noindex`,row.path.slice(8))
  assert.equal(row.source,expectedSource)
  const bytes=checkedRead(row.source)
  assert.equal(bytes.length,row.bytes);assert.equal(sha(bytes),row.sha256)
  inputs.set(row.path,bytes);sources.set(row.source,{bytes,sha256:row.sha256})
}
assert.equal([...inputs.values()].reduce((sum,bytes)=>sum+bytes.length,0),214893)
const histories=[]
for(const [run,count,chunk]of [['01',1,'1525c2'],['02',5,'0ed63d'],['03',6,'c40164']]){
  const result=JSON.parse(inputs.get(`runs/${run}/exec-result.json`))
  assert.equal(result.exit_code,0);assert.equal(result.session_id,undefined);assert.equal(result.chunk_id,chunk)
  for(const [name,value]of [['tests',count],['pass',count],['fail',0],['skipped',0],['cancelled',0]]){
    const matches=[...result.output.matchAll(new RegExp(`^# ${name} ([0-9]+)$`,'gm'))]
    assert.equal(matches.length,1);assert.equal(Number(matches[0][1]),value)
  }
  histories.push({run,actualChunkId:chunk,exitCode:0,tests:count,passed:count,failed:0,skipped:0,cancelled:0})
  const frozen=JSON.parse(inputs.get(`runs/${run}/frozen.json`))
  for(const row of frozen.files){
    const bytes=inputs.get(`runs/${run}/${row.name}`)
    assert.ok(bytes);assert.equal(bytes.length,row.bytes);assert.equal(sha(bytes),row.sha256)
  }
  if(run!=='01')assert.equal(sha(inputs.get(`runs/${run}/reviewed-src/fixture-cleanup.mjs`)),frozen.variant.modulePin.sha256)
}
inputs.set('inventory.json',inventoryBytes)
inputs.set('report.md',checkedRead(join(work,'saved-menu-setup-preservation-report.md')))
const self=fileURLToPath(import.meta.url)
assert.equal(self,join(work,'archive-saved-menu-setup-preservation.mjs'))
inputs.set('archive.mjs',checkedRead(self))
assert.ok([...inputs.values()].reduce((sum,bytes)=>sum+bytes.length,0)<1024*1024)
const ledgerBytes=checkedRead(ledgerPath)
assert.equal(sha(ledgerBytes),ledgerSHA)
const ledger=JSON.parse(ledgerBytes)
assert.equal(Object.keys(ledger.verification).length,277)
assert.equal(Object.keys(ledger.sourcePins).length,1057)
for(const key of ['goalComplete','requirementAuditComplete','fullAcceptance'])assert.equal(ledger[key],false)
assert.equal(existsSync(target),false,'Never replace a previous report')
assert.equal(realpathSync(dirname(target)),dirname(target))
mkdirSync(target,{mode:0o700})
const owner=lstatSync(target)
const guard=()=>{
  const now=lstatSync(target)
  assert.ok(now.isDirectory()&&!now.isSymbolicLink()&&now.uid===process.getuid()&&(now.mode&0o777)===0o700)
  assert.equal(now.dev,owner.dev);assert.equal(now.ino,owner.ino);assert.equal(realpathSync(target),target)
  assert.equal(git(['rev-parse','HEAD']),expectedHead)
}
const created=new Set([target])
const ensureParent=directory=>{
  if(created.has(directory))return
  ensureParent(dirname(directory));guard()
  mkdirSync(directory,{mode:0o700});created.add(directory)
}
const write=(path,bytes)=>{
  guard();ensureParent(dirname(join(target,path)))
  const fd=openSync(join(target,path),'wx',0o600)
  try{writeFileSync(fd,bytes);fsyncSync(fd)}finally{closeSync(fd)}
  assert.ok(checkedRead(join(target,path)).equals(bytes));guard()
}
const artifacts=[]
for(const [path,bytes]of [...inputs.entries()].sort(([a],[b])=>a.localeCompare(b,'en'))){
  write(path,bytes);artifacts.push({path,bytes:bytes.length,sha256:sha(bytes)})
}
for(const [path,pin]of sources)assert.ok(checkedRead(path).equals(pin.bytes))
assert.ok(checkedRead(ledgerPath).equals(ledgerBytes))
assert.ok(checkedRead(inventoryPath).equals(inventoryBytes))
assert.ok(checkedRead(self).equals(inputs.get('archive.mjs')))
const checks={schemaVersion:1,scope:inventory.scope,executionHead:expectedHead,originalProductSourceHead:'e78fb59dd37f3c8fab007af59a57cff6dcfd633f',
  redStage:'Skipped for unchanged existing policy; no new behavior claimed',histories,currentTests:6,confirmedFindings:0,
  reviewReferences:['code-simplification','security-and-hardening','performance-optimization'],
  inheritedLedger:{path:ledgerPath,bytes:ledgerBytes.length,sha256:ledgerSHA,entries:277,sourcePins:1057,changed:false},
  nativeAddonLoaded:false,largeFixtureCreated:false,timingComparison:false,actorCustodyEstablished:false,abruptTerminationTested:false,
  productIntegration:false,fullGoalComplete:false,artifacts}
const checksBytes=Buffer.from(JSON.stringify(checks,null,2)+'\n')
write('checks.json',checksBytes)
const sums=[...artifacts,{path:'checks.json',sha256:sha(checksBytes)}].map(row=>`${row.sha256}  ${row.path}\n`).join('')
write('SHA256SUMS',Buffer.from(sums))
guard()
console.log(JSON.stringify({target,artifacts:artifacts.length,files:artifacts.length+2,sourceBytes:artifacts.reduce((sum,row)=>sum+row.bytes,0),checksSha256:sha(checksBytes),sumsSha256:sha(Buffer.from(sums)),histories,fullGoalComplete:false}))
