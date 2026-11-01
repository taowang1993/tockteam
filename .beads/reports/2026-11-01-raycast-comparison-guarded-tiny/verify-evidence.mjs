import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve } from 'node:path'

assert.equal(process.argv.length, 3)
const root = process.argv[2]
assert.ok(isAbsolute(root) && resolve(root) === root && realpathSync(root) === root)
const full = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
function directory(path) {
  const stat = lstatSync(path, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (Number(stat.mode) & 0o022) === 0)
  assert.equal(realpathSync(path), path)
  return Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(stat[key])]))
}
const rootPin = directory(root)
const guard = () => assert.deepEqual(directory(root), rootPin)
function read(name) {
  assert.ok(typeof name === 'string' && name.split('/').every(part => /^[A-Za-z0-9_.-]+$/u.test(part) && part !== '.' && part !== '..'))
  guard()
  const path = join(root, name), parents = []
  for (let parent = dirname(path); ; parent = dirname(parent)) {
    parents.push([parent, directory(parent)])
    if (parent === root) break
    assert.ok(parent.startsWith(root + '/'))
  }
  const before = lstatSync(path, { bigint: true }), identity = full(before)
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === BigInt(process.getuid()) && (Number(before.mode) & 0o022) === 0 && before.size <= 65536n)
  assert.equal(realpathSync(path), path)
  const fd = openSync(path, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK), errors = []
  let bytes
  try {
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    const buffer = Buffer.alloc(Number(before.size) + 1); let total = 0
    while (total < buffer.length) { const count = readSync(fd, buffer, total, buffer.length - total, null); if (!count) break; total += count }
    assert.equal(total, Number(before.size)); bytes = buffer.subarray(0, total)
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    assert.deepEqual(full(lstatSync(path, { bigint: true })), identity)
  } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length) throw new AggregateError(errors, 'Saved file verification failed')
  for (const [parent, original] of parents) assert.deepEqual(directory(parent), original)
  guard()
  return { name, bytes: bytes.length, sha256: hash(bytes), content: bytes }
}
const metadata=read('evidence.json'),evidence=JSON.parse(metadata.content)
assert.equal(evidence.schemaVersion,1);assert.equal(evidence.purpose,'guarded-tiny-public-harness-evidence')
assert.equal(evidence.sourceHead,'2d219e0b4c430e090e691ac3217188139ec31df3')
for(const key of ['fullGoalComplete','performanceMeasured','actualHostResourcesRead','nativeAddonLoaded','portableHashesConferOriginOrCleanupAuthority'])assert.equal(evidence[key],false)
const rows=evidence.artifacts
assert.ok(Array.isArray(rows)&&rows.length>196&&rows.length<=384)
const names=rows.map(row=>row.name);assert.equal(new Set(names).size,names.length)
const byName=new Map()
for(const row of rows){const file=read(row.name);assert.equal(file.bytes,row.bytes);assert.equal(file.sha256,row.sha256);byName.set(row.name,file)}
function members(path,prefix=''){
 const pin=directory(path),result=[]
 for(const name of readdirSync(path).sort()){
  const target=join(path,name),stat=lstatSync(target);assert.ok(!stat.isSymbolicLink())
  if(stat.isDirectory())result.push(...members(target,prefix+name+'/'));else{assert.ok(stat.isFile());result.push(prefix+name)}
 }
 assert.deepEqual(directory(path),pin);return result
}
assert.deepEqual(members(root).sort(),[...names,'evidence.json','SHA256SUMS'].sort())
assert.equal(read('SHA256SUMS').content.toString('utf8'),[...rows,{name:'evidence.json',sha256:metadata.sha256}].map(row=>row.sha256+'  '+row.name).join('\n')+'\n')
const json=name=>JSON.parse(byName.get(name).content)
function terminal(result,exit){assert.equal(result.exit_code,exit);assert.equal(Object.hasOwn(result,'session_id'),false)}
function counts(result,expected){
 terminal(result,expected.exit)
 for(const[key,value]of Object.entries(expected)){if(key==='exit')continue;assert.match(result.output,new RegExp('^ℹ '+key+' '+value+'$','mu'))}
 for(const key of ['cancelled','skipped','todo'])assert.match(result.output,new RegExp('^ℹ '+key+' 0$','mu'))
}
const pure=json('pure-history.json'),pureAuditTool=json('pure-audit-return.json')
terminal(pureAuditTool,0)
const pureAudit=JSON.parse(pureAuditTool.output)
assert.equal(pure.runs.length,6);assert.equal(pureAudit.proofLeaves,94);assert.equal(pureAudit.originalApiReturns,24)
assert.equal(pureAudit.tests,29);assert.equal(pureAudit.pass,27);assert.equal(pureAudit.fail,2);assert.equal(pureAudit.finalTests,17);assert.equal(pureAudit.finalPass,17)
const recordedProgram=byName.get('pure-audit-program.txt').content.toString('utf8'),configMarker='\nconst config='
const configStart=recordedProgram.indexOf(configMarker)
assert.ok(configStart>=0);assert.equal(recordedProgram.indexOf(configMarker,configStart+configMarker.length),-1)
const literalStart=configStart+configMarker.length,literalEnd=recordedProgram.indexOf('\n',literalStart)
assert.ok(literalEnd>literalStart)
const recordedLine=recordedProgram.slice(literalStart,literalEnd),fixedSuffix=',files=[],roots=[],history=new Map()'
assert.ok(recordedLine.endsWith(fixedSuffix))
const recordedConfig=JSON.parse(recordedLine.slice(0,-fixedSuffix.length))
assert.equal(recordedConfig.runs.length,6)
const recordedRuns=new Map(recordedConfig.runs.map(run=>[run.kind,run]));assert.equal(recordedRuns.size,6)
let pureLeaves=0,pureJoins=0
const primaryHashes=new Map()
for(const run of pure.runs){
 const recorded=recordedRuns.get(run.kind);assert.ok(recorded)
 for(const key of ['freeze','externalLocal','externalSource','execution']){
  assert.ok(Buffer.from(JSON.stringify(run[key])).equals(Buffer.from(JSON.stringify(recorded[key]))))
  pureJoins++
 }
 for(const[key,exit]of [['freeze',0],['externalLocal',0],['externalSource',0],['execution',run.expected.exit]])terminal(run[key],exit)
 counts(run.execution,run.expected)
 const receipt=JSON.parse(run.freeze.output),prefix='proof/'+run.kind+'/',frozenFile=byName.get(prefix+'frozen.json'),frozen=JSON.parse(frozenFile.content)
 assert.equal(frozenFile.sha256,receipt.frozen.sha256);assert.equal(frozen.syntheticPortsOnly,true);assert.equal(frozen.fixtureCreated,false)
 const group=rows.filter(row=>row.name.startsWith(prefix));assert.equal(group.length,receipt.leaves)
 for(const file of frozen.files){
  const copy=byName.get(prefix+file.name);assert.ok(copy);assert.equal(copy.bytes,file.bytes);assert.equal(copy.sha256,file.sha256)
  const historical=pureAudit.proofFilePins.find(row=>row.path===receipt.root+'/'+file.name);assert.ok(historical);assert.equal(historical.bytes,copy.bytes);assert.equal(historical.sha256,copy.sha256)
 }
 const sums=frozen.files.map(row=>row.sha256+'  '+row.name).concat(frozenFile.sha256+'  frozen.json').join('\n')+'\n'
 assert.equal(byName.get(prefix+'SHA256SUMS').content.toString('utf8'),sums)
 assert.equal(run.externalLocal.output,frozen.files.map(row=>row.name+': OK').concat('frozen.json: OK').join('\n')+'\n')
 const outside=byName.get(prefix+'EXTERNAL-SHA256SUMS').content.toString('utf8').trim().split('\n').map(line=>line.slice(66)+': OK').join('\n')+'\n'
 assert.equal(run.externalSource.output,outside)
 if(run.kind.startsWith('constructor-')&&['constructor-red','constructor-green'].includes(run.kind))primaryHashes.set(run.kind,byName.get(prefix+'saved-menu-comparison-guarded-tiny-constructor.test.mjs').sha256)
 if(['work-ports-red','work-ports-green'].includes(run.kind))primaryHashes.set(run.kind,byName.get(prefix+'saved-menu-comparison-guarded-tiny-work-ports.test.mjs').sha256)
 pureLeaves+=group.length
}
assert.equal(primaryHashes.get('constructor-red'),primaryHashes.get('constructor-green'))
assert.equal(primaryHashes.get('work-ports-red'),primaryHashes.get('work-ports-green'))
assert.equal(pureLeaves,94);assert.equal(pureJoins,24)
const ipc=json('ipc-runs.json');assert.equal(ipc.length,2)
let ipcLeaves=0,ipcJoins=0
for(const run of ipc){
 const positive=run.mode==='saved';assert.ok(positive||run.mode==='resource-refused')
 const prefix='proof/'+run.kind+'/',raw=Object.fromEntries(['freeze-exec-result','external-preflight-exec-result','exec-result','source-postflight-exec-result'].map(name=>[name,json(prefix+name+'.json')]))
 for(const[name,value]of Object.entries(raw))terminal(value,name==='exec-result'?(run.expectedTestExit??0):0)
 counts(raw['exec-result'],{exit:run.expectedTestExit??0,tests:1,pass:run.expectedTestPass??1,fail:run.expectedTestFail??0})
 const freeze=JSON.parse(raw['freeze-exec-result'].output),file=byName.get(prefix+'frozen.json'),frozen=JSON.parse(file.content)
 assert.equal(freeze.root,run.root);assert.equal(freeze.frozenSha256,file.sha256);assert.equal(file.sha256,run.frozenSha256)
 assert.equal(freeze.sourceFiles,44);assert.equal(frozen.sources.length,44);assert.equal(frozen.selectedMode,run.mode)
 assert.equal(frozen.sourceHead,evidence.sourceHead);assert.equal(frozen.performanceMeasured,false);assert.equal(frozen.fullGoalComplete,false)
 const group=rows.filter(row=>row.name.startsWith(prefix));assert.equal(group.length,51)
 for(const source of frozen.sources){const copy=byName.get(prefix+source.name);assert.ok(copy);assert.equal(copy.sha256,source.sha256);assert.equal(copy.bytes,source.bytes)}
 const sorted=[...frozen.sources.map(source=>({name:source.name,sha256:source.sha256})),{name:'frozen.json',sha256:file.sha256}].sort((a,b)=>a.name<b.name?-1:1)
 assert.equal(byName.get(prefix+'SHA256SUMS').content.toString('utf8'),sorted.map(row=>row.sha256+'  '+row.name).join('\n')+'\n')
 const external=byName.get(prefix+'EXTERNAL-SHA256SUMS').content.toString('utf8').trim().split('\n')
 assert.equal(external.length,178)

 const publicAdmission=json(prefix+frozen.dependencyAdmission.publicAuditName),packageAdmission=json(prefix+frozen.dependencyAdmission.packageAuditName)
 const externalRows=new Map([...frozen.externalInputs.map(row=>[row.path,row.sha256]),...[...publicAdmission.files,...packageAdmission.files].map(row=>[row.path,row.sha256]),...frozen.dependencyAdmission.moduleFormatRecords.filter(row=>row.nearest).map(row=>[row.nearest.path,row.nearest.sha256])])
 assert.equal(externalRows.size,178)
 assert.equal(external.join('\n')+'\n',[...externalRows].sort(([a],[b])=>a<b?-1:1).map(([path,sha256])=>sha256+'  '+path).join('\n')+'\n')

 assert.equal(raw['external-preflight-exec-result'].output,sorted.map(row=>row.name+': OK').concat(external.map(line=>line.slice(66)+': OK')).join('\n')+'\n')
 const post=JSON.parse(raw['source-postflight-exec-result'].output)
 assert.equal(post.sourceFilesRechecked,44);assert.equal(post.admittedSourceFilesRechecked,131);assert.equal(post.admittedPackageFilesRechecked,46)
 assert.equal(post.admittedAliasesRechecked,14);assert.equal(post.admittedPackageRootsRechecked,12)
 assert.equal(post.actualNewChildClosed,true);assert.equal(post.expectedChildExitCode,positive?0:7);assert.equal(post.forcedSignals,0)
 for(const key of ['parentFixtureAbsences','childFixtureAbsences','temporaryAbsences'])assert.equal(post[key],1)
 const events=raw['exec-result'].output.split('\n').filter(line=>line.startsWith('ℹ {')).map(line=>JSON.parse(line.slice(2)))
 assert.equal(events.length,positive?7:6)
 const actor=events.find(row=>row.event==='progress-ipc-actor-cleanup'),output=events.find(row=>row.event==='comparison-harness-ipc-child-output'),child=JSON.parse(output.stdout.trim())
 assert.equal(actor.closed,true);assert.deepEqual(actor.terminal,{code:positive?0:7,signal:null});assert.equal(actor.forcedStop,false)
 for(const key of ['temporaryRemoved','releaseCallbackRetired','listenersRemoved','stopCallbackRetired'])assert.equal(actor[key],true)
 assert.equal(actor.acknowledgementSends,positive?19:1);assert.equal(actor.acknowledgementCallbacks,positive?19:1);assert.equal(actor.interruptedControlObserved,!positive)
 assert.equal(output.stderrBytes,0);assert.equal(output.stdoutTruncated,false);assert.equal(child.pid,actor.pid);assert.equal(child.parentPid,actor.parentPid)
 assert.equal(child.success,positive);assert.equal(child.fixtureState.removed,true);assert.equal(child.fixtureState.witness.restored,true)
 assert.equal(child.controlPending,0);assert.equal(child.controlCallbacks,2);assert.equal(child.drainSettled,true)
 assert.deepEqual(child.fixtureCleanupFailureReports,[])
 const guardContract=child.guardContract
 assert.equal(guardContract.completedCases,positive?9:0);assert.equal(guardContract.failed,!positive);assert.equal(guardContract.firstFailureIdentityMatchesCaught,positive?null:true)
 assert.equal(guardContract.resourceEvidenceIsSummary,true);assert.equal(guardContract.resourceReaderIsSynthetic,true);assert.equal(guardContract.observationClockIsSynthetic,true)
 assert.equal(guardContract.disposalCounterProofs.length,positive?2:1)
 for(const proof of guardContract.disposalCounterProofs){assert.equal(proof.passed,true);assert.deepEqual(proof.before,proof.after)}
 for(const key of ['actualHostResourcesRead','nativeAddonLoaded','performanceMeasured'])assert.equal(guardContract[key],false)
 if(!positive){assert.equal(run.expectedTestExit,1);assert.equal(run.expectedTestPass,0);assert.equal(run.expectedTestFail,1);assert.match(raw['exec-result'].output,/actual: 'worker-before-case'/u);assert.match(raw['exec-result'].output,/expected: 'before-case'/u);assert.equal(post.verificationAssertionFailures,1);assert.equal(post.followingParentAssertionsExecuted,false)}
 ipcLeaves+=group.length;ipcJoins+=4
}
assert.equal(ipcLeaves,102);assert.equal(ipcJoins,8);assert.equal(evidence.proofLeaves,pureLeaves+ipcLeaves);assert.equal(evidence.originalApiReturns,pureJoins+ipcJoins)
const correction=byName.get('source-only/resource-refusal-02.test.mjs'),originalRefusal=byName.get('proof/ipc-resource-refusal-assertion-failed/saved-menu-comparison-guarded-harness-ipc-resource-refusal.test.mjs')
assert.ok(correction&&originalRefusal)
const from="assert.equal(values[0].stage, 'before-case')",to="assert.equal(values[0].stage, 'worker-before-case')"
const originalText=originalRefusal.content.toString('utf8')
assert.equal(originalText.split(from).length,2);assert.equal(correction.content.toString('utf8'),originalText.replace(from,to))
const expectedSummary={proofLeaves:196,originalApiReturns:32,finalPureTests:17,finalPurePass:17,publicIpcTests:2,publicIpcPass:1,publicIpcFail:1,verificationAssertionFailures:1,controlledBehaviorFailures:2,finiteTaskAcceptanceMet:false,correctedRefusalExecuted:false,caseBoundaryDurabilityOnly:true,syntheticResourceEvidenceIsSummary:true}
for(const[key,value]of Object.entries(expectedSummary))assert.equal(evidence[key],value)

guard()
console.log(JSON.stringify({files:rows.length+2,artifacts:rows.length,proofLeaves:pureLeaves+ipcLeaves,originalApiReturns:pureJoins+ipcJoins,pureSerializedObjectJoins:pureJoins,ipcRawFileJoins:ipcJoins,pureAuditSourceEvaluated:false,finalPureTests:17,finalPurePass:17,publicIpcTests:2,publicIpcPass:1,publicIpcFail:1,verificationAssertionFailures:1,correctedRefusalExecuted:false,controlledBehaviorFailures:2,savedDataOnly:true,producerRerun:false,sourceModulesEvaluated:false,actualHostResourcesRead:false,nativeAddonLoaded:false,originOrCleanupAuthorityEstablished:false,fullGoalComplete:false}))
