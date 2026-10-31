import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, existsSync, fsyncSync, lstatSync, mkdirSync, openSync, readFileSync, realpathSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo='/Users/taowang/projects/tockteam',work='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const expectedHead='4e3f25804e93247e7575ca22873b7b91d0d3c9d3'
const target=join(repo,'.beads/reports/2026-11-01-saved-menu-batch-contracts/progress-foundation')
const inventoryPath=join(work,'saved-menu-snapshot-progress-inventory.json')
const inventorySHA='9b05703dd279dba8f49b2c1cc36bf024b93220df6663db010b375559fe38574b'
const ledgerPath=join(repo,'.beads/reports/2026-11-01-raycast-full-parallel-hash-attempt/compatibility-ledger.json')
const ledgerSHA='09957d93a0020a88510b35d7518394b6290d77fea6c99e8d938bfa92aa3e1257'
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const git=args=>execFileSync('/usr/bin/git',args,{cwd:repo,encoding:'utf8'}).trim()
function checkedRead(path) {
  const before=lstatSync(path)
  assert.ok(before.isFile()&&!before.isSymbolicLink()&&before.uid===process.getuid()&&before.size<=1024*1024)
  assert.equal(realpathSync(path),path)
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
assert.equal(inventory.schemaVersion,1);assert.equal(inventory.scope,'Private Snapshot Progress Foundation Only')
assert.equal(inventory.files.length,64)
const inputs=new Map(),sources=new Map()
for(const row of inventory.files) {
  assert.deepEqual(Object.keys(row).sort(),['bytes','path','sha256','source'])
  assert.match(row.path,/^(?:runs\/(?:cycle-0[1-4]-(?:red|green)|(?:encoding-)?coverage-0[12])\/[a-z0-9.-]+|reviews\/initial\.md|original\/scripts\/user-raycast-roster-saved-state\.mjs)$/u)
  assert.ok(!row.path.split('/').includes('..')&&!inputs.has(row.path))
  const parts=row.path.split('/')
  const source=parts[0]==='runs'?join(work,`saved-menu-progress-${parts[1]}.noindex`,parts[2]):
    row.path==='reviews/initial.md'?join(work,'saved-menu-snapshot-progress-review.md'):
    join(repo,'scripts/user-raycast-roster-saved-state.mjs')
  assert.equal(row.source,source)
  const bytes=checkedRead(source)
  assert.equal(bytes.length,row.bytes);assert.equal(sha(bytes),row.sha256)
  inputs.set(row.path,bytes);sources.set(source,bytes)
}
const cases=[
  ['cycle-01-red','e630c7',1,1,0],['cycle-01-green','1e55af',0,1,1],
  ['cycle-02-red','9b33e3',1,1,0],['cycle-02-green','7e3db4',0,1,1],
  ['cycle-03-red','27da3c',1,1,0],['cycle-03-green','a3e631',0,1,1],
  ['cycle-04-red','681d06',1,1,0],['cycle-04-green','db87c9',0,1,1],
  ['encoding-coverage-01','4144a4',0,8,8],['coverage-01','47604c',0,13,13],['coverage-02','30b7b4',0,14,14],
]
const histories=[]
for(const [name,chunk,exitCode,count,passed]of cases) {
  const frozen=JSON.parse(inputs.get(`runs/${name}/frozen.json`))
  const names=inventory.files.filter(row=>row.path.startsWith(`runs/${name}/`)).map(row=>row.path.slice(`runs/${name}/`.length)).sort()
  assert.deepEqual(names,[...frozen.files.map(row=>row.name),'exec-result.json','frozen.json'].sort())
  for(const row of frozen.files) {
    const bytes=inputs.get(`runs/${name}/${row.name}`)
    assert.equal(bytes.length,row.bytes);assert.equal(sha(bytes),row.sha256)
  }
  assert.equal(frozen.nativeAddonLoaded,false);assert.equal(frozen.largeFixtureCreated,false)
  const result=JSON.parse(inputs.get(`runs/${name}/exec-result.json`))
  assert.equal(result.chunk_id,chunk);assert.equal(result.exit_code,exitCode);assert.equal(result.session_id,undefined)
  for(const [label,value]of [['tests',count],['pass',passed],['fail',count-passed],['skipped',0],['cancelled',0]]) {
    const rows=[...result.output.matchAll(new RegExp(`^(?:#|ℹ) ${label} ([0-9]+)$`,'gm'))]
    assert.equal(rows.length,1);assert.equal(Number(rows[0][1]),value)
  }
  if(exitCode===1) {assert.match(result.output,/ERR_ASSERTION/u);assert.doesNotMatch(result.output,/ERR_MODULE_NOT_FOUND|SyntaxError/u)}
  histories.push({name,actualChunkId:chunk,exitCode,tests:count,passed,failed:count-passed,skipped:0,cancelled:0})
}
const finalResult=JSON.parse(inputs.get('runs/coverage-02/exec-result.json'))
const diagnostics=[...finalResult.output.matchAll(/^# (\{.*\})$/gmu)].map(match=>JSON.parse(match[1])).filter(row=>row.event.endsWith('harness-cleanup'))
assert.equal(diagnostics.length,6);assert.ok(diagnostics.every(row=>row.removed===true))
assert.equal(sha(inputs.get('runs/coverage-02/saved-menu-snapshot-progress.mjs')),'8e3e4a9bfcbd63e15bedec1e25c36da9c398d51824c54ff1a69b89591f3a8d2e')
assert.equal(sha(inputs.get('runs/coverage-02/saved-menu-snapshot-progress-writer.mjs')),'438c1f4891775cf8111bf2b55620a8db4d051531436405fe585cfbcb945bba0d')
const addendumPath=join(work,'saved-menu-snapshot-progress-review-addendum.md'),addendum=checkedRead(addendumPath)
assert.equal(sha(addendum),'324cb42fb2cf7ac99266e261da1597eb47212e87da2dc065d9ac0af6253c31c7')
inputs.set('reviews/addendum.md',addendum);sources.set(addendumPath,addendum)
inputs.set('inventory.json',inventoryBytes)
const reportPath=join(work,'saved-menu-snapshot-progress-report.md'),report=checkedRead(reportPath)
inputs.set('report.md',report);sources.set(reportPath,report)
const self=fileURLToPath(import.meta.url),selfBytes=checkedRead(self)
assert.equal(self,join(work,'archive-saved-menu-progress-foundation.mjs'))
inputs.set('archive.mjs',selfBytes);sources.set(self,selfBytes)
assert.equal(inputs.size,68)
assert.ok([...inputs.values()].reduce((sum,bytes)=>sum+bytes.length,0)<1024*1024)
const ledgerBytes=checkedRead(ledgerPath)
assert.equal(sha(ledgerBytes),ledgerSHA)
const ledger=JSON.parse(ledgerBytes)
assert.equal(Object.keys(ledger.verification).length,277);assert.equal(Object.keys(ledger.sourcePins).length,1057)
for(const key of ['goalComplete','requirementAuditComplete','fullAcceptance'])assert.equal(ledger[key],false)
assert.equal(existsSync(target),false);assert.equal(realpathSync(dirname(target)),dirname(target))
mkdirSync(target,{mode:0o700})
const owner=lstatSync(target),created=new Set([target])
const guard=()=>{
  const now=lstatSync(target)
  assert.ok(now.isDirectory()&&!now.isSymbolicLink()&&now.uid===process.getuid()&&(now.mode&0o777)===0o700)
  assert.equal(now.dev,owner.dev);assert.equal(now.ino,owner.ino);assert.equal(realpathSync(target),target)
  assert.equal(git(['rev-parse','HEAD']),expectedHead)
}
const parent=path=>{if(created.has(path))return;parent(dirname(path));guard();mkdirSync(path,{mode:0o700});created.add(path)}
const write=(path,bytes)=>{
  guard();parent(dirname(join(target,path)))
  const fd=openSync(join(target,path),'wx',0o600)
  try{writeFileSync(fd,bytes);fsyncSync(fd)}finally{closeSync(fd)}
  assert.ok(checkedRead(join(target,path)).equals(bytes));guard()
}
const artifacts=[]
for(const [path,bytes]of [...inputs].sort(([a],[b])=>a.localeCompare(b,'en'))) {
  write(path,bytes);artifacts.push({path,bytes:bytes.length,sha256:sha(bytes)})
}
for(const [path,bytes]of sources)assert.ok(checkedRead(path).equals(bytes))
assert.ok(checkedRead(ledgerPath).equals(ledgerBytes));assert.ok(checkedRead(inventoryPath).equals(inventoryBytes))
const checks={schemaVersion:1,scope:inventory.scope,executionHead:expectedHead,originalProductSourceHead:'e78fb59dd37f3c8fab007af59a57cff6dcfd633f',histories,
  currentTests:14,currentFixtureCleanupDiagnostics:6,confirmedCurrentFindings:0,allThreeReviewReferencesApplied:true,
  inheritedLedger:{path:ledgerPath,bytes:ledgerBytes.length,sha256:ledgerSHA,entries:277,sourcePins:1057,changed:false},
  experimentDriverPrepared:false,actorCustodyEstablished:false,abruptTerminationTested:false,largeFixtureCreated:false,nativeAddonLoaded:false,
  resourceAndDeadlineGatesVerified:false,timingComparison:false,productIntegration:false,fullGoalComplete:false,artifacts}
const checksBytes=Buffer.from(JSON.stringify(checks,null,2)+'\n');write('checks.json',checksBytes)
const sums=Buffer.from([...artifacts,{path:'checks.json',sha256:sha(checksBytes)}].map(row=>`${row.sha256}  ${row.path}\n`).join(''))
write('SHA256SUMS',sums);guard()
console.log(JSON.stringify({target,artifacts:artifacts.length,files:artifacts.length+2,sourceBytes:artifacts.reduce((sum,row)=>sum+row.bytes,0),checksSha256:sha(checksBytes),sumsSha256:sha(sums),currentTests:14,fullGoalComplete:false}))
