import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync } from 'node:fs'
import { dirname, isAbsolute, join, resolve } from 'node:path'


assert.equal(process.argv.length,4)
const[currentRoot,priorRoot]=process.argv.slice(2)
assert.notEqual(currentRoot,priorRoot)
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const full=stat=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(key=>[key,String(stat[key])]))
function context(root) {
  assert.ok(isAbsolute(root) && resolve(root) === root && realpathSync(root) === root)
  function directory(path) {
    const stat = lstatSync(path, { bigint: true })
    assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (Number(stat.mode) & 0o022) === 0)
    assert.equal(realpathSync(path), path)
    return Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(stat[key])]))
  }
  const pin = directory(root), guard = () => assert.deepEqual(directory(root), pin)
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
  function members(path = root, prefix = '') {
    const original = directory(path), result = []
    for (const name of readdirSync(path).sort()) {
      const target = join(path, name), stat = lstatSync(target); assert.ok(!stat.isSymbolicLink())
      if (stat.isDirectory()) result.push(...members(target, prefix + name + '/'))
      else { assert.ok(stat.isFile()); result.push(prefix + name) }
    }
    assert.deepEqual(directory(path), original); return result
  }
  return { root, read, members, guard }
}

function verifyPrior(root) {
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
return { summary: {files:rows.length+2,artifacts:rows.length,proofLeaves:pureLeaves+ipcLeaves,originalApiReturns:pureJoins+ipcJoins,pureSerializedObjectJoins:pureJoins,ipcRawFileJoins:ipcJoins,pureAuditSourceEvaluated:false,finalPureTests:17,finalPurePass:17,publicIpcTests:2,publicIpcPass:1,publicIpcFail:1,verificationAssertionFailures:1,correctedRefusalExecuted:false,controlledBehaviorFailures:2,savedDataOnly:true,producerRerun:false,sourceModulesEvaluated:false,actualHostResourcesRead:false,nativeAddonLoaded:false,originOrCleanupAuthorityEstablished:false,fullGoalComplete:false}, byName, evidence, evidenceSha256: metadata.sha256, reportSha256: byName.get('report.md').sha256 }
}


function verifyCurrent(root,prior){
 const fs=context(root),metadata=fs.read('evidence.json'),evidence=JSON.parse(metadata.content)
 assert.equal(evidence.schemaVersion,1);assert.equal(evidence.purpose,'guarded-tiny-refusal-completion-evidence')
 assert.equal(evidence.sourceHead,'266defd03aca720df332ff4ff51da6ec78fd4a70')
 const rows=evidence.artifacts
 assert.ok(Array.isArray(rows));assert.equal(rows.length,76)
 const names=rows.map(row=>row.name),byName=new Map();assert.equal(new Set(names).size,names.length)
 const expectedSupplements=["caller-preflight.txt","caller-return.json","completion-audit-program.txt","completion-audit-return.json","final-preflight-return.json","final-preflight.txt","invalid/caller-preflight.txt","invalid/caller-return.json","launch-review-draft.txt","new-run-inputs.json","postflight.txt","preimport-originals.json","preimport-template.txt","preimport.txt","report.md","result-review.md","review-hash-read-failure.json","unexecuted/portable-02.mjs","unexecuted/rejected-portable-draft.mjs","verify-evidence.mjs"]
 assert.deepEqual(names.filter(name=>!name.startsWith('proof/corrected-refusal/')).sort(),expectedSupplements.slice().sort())
 for(const row of rows){const file=fs.read(row.name);assert.equal(file.bytes,row.bytes);assert.equal(file.sha256,row.sha256);byName.set(row.name,file)}
 assert.deepEqual(fs.members().sort(),names.concat('evidence.json','SHA256SUMS').sort())
 assert.equal(fs.read('SHA256SUMS').content.toString('utf8'),[...rows,{name:'evidence.json',sha256:metadata.sha256}].map(row=>row.sha256+'  '+row.name).join('\n')+'\n')
 const json=name=>{const row=byName.get(name);assert.ok(row);return JSON.parse(row.content)}
 const terminal=(value,exit=0)=>{assert.equal(value.exit_code,exit);assert.equal(Object.hasOwn(value,'session_id'),false)}
 const input=json('new-run-inputs.json'),prefix='proof/corrected-refusal/'
 assert.equal(input.kind,'ipc-resource-refusal-corrected');assert.equal(input.mode,'resource-refused');assert.equal(input.expectedTestExit,0);assert.equal(input.expectedTestPass,1);assert.equal(input.expectedTestFail,0)
 const rawNames=['freeze-exec-result.json','external-preflight-exec-result.json','exec-result.json','source-postflight-exec-result.json'],raw=new Map()
 assert.equal(input.records.length,4);assert.deepEqual(input.records.map(([name])=>name).sort(),rawNames.slice().sort())
 let newJoins=0
 for(const[name,original]of input.records){terminal(original);const file=byName.get(prefix+name);assert.ok(file);assert.ok(file.content.equals(Buffer.from(JSON.stringify(original,null,2)+'\n')));raw.set(name,original);newJoins++}
 assert.equal(newJoins,4)
 const frozenFile=byName.get(prefix+'frozen.json');assert.ok(frozenFile)
 assert.equal(frozenFile.sha256,'ba0a35b38e3b186b032dc8a0e1c5f0806334f058833bda5e6e856ac724e18b1f');assert.equal(frozenFile.bytes,44485);assert.equal(frozenFile.sha256,input.frozenSha256)
 const frozen=JSON.parse(frozenFile.content),freeze=JSON.parse(raw.get('freeze-exec-result.json').output)
 assert.equal(freeze.root,input.root);assert.equal(freeze.frozenSha256,frozenFile.sha256);assert.equal(freeze.sourceFiles,49)
 assert.equal(frozen.sourceHead,evidence.sourceHead);assert.equal(frozen.sources.length,49);assert.equal(new Set(frozen.sources.map(row=>row.name)).size,49)
 assert.equal(frozen.selectedMode,'resource-refused');assert.equal(frozen.correctedPersistedCheckpointStage,'worker-before-case');assert.equal(frozen.priorFailedAttemptIsPreserved,true);assert.equal(frozen.positiveRerunAuthorized,false)
 assert.deepEqual(frozen.fixedCaseDeadlines,{childFallbackMs:20000,parentCloseMs:25000,testMs:45000})
 assert.equal(frozen.resourceEvidenceIsSyntheticSummary,true);assert.equal(frozen.performanceMeasured,false);assert.equal(frozen.fullGoalComplete,false)
 const group=rows.filter(row=>row.name.startsWith(prefix));assert.equal(group.length,56)
 assert.deepEqual(group.map(row=>row.name.slice(prefix.length)).sort(),frozen.sources.map(row=>row.name).concat('frozen.json','SHA256SUMS','EXTERNAL-SHA256SUMS',...rawNames).sort())
 for(const row of frozen.sources){const file=byName.get(prefix+row.name);assert.ok(file);assert.equal(file.bytes,row.bytes);assert.equal(file.sha256,row.sha256)}
 const local=[...frozen.sources.map(row=>({name:row.name,sha256:row.sha256})),{name:'frozen.json',sha256:frozenFile.sha256}].sort((a,b)=>a.name<b.name?-1:1)
 assert.equal(local.length,50);assert.equal(byName.get(prefix+'SHA256SUMS').content.toString('utf8'),local.map(row=>row.sha256+'  '+row.name).join('\n')+'\n')
 const publicAudit=json(prefix+frozen.dependencyAdmission.publicAuditName),packageAudit=json(prefix+frozen.dependencyAdmission.packageAuditName)
 assert.equal(publicAudit.files.length,131);assert.equal(publicAudit.runtimeReachablePaths.length,92);assert.equal(packageAudit.files.length,46);assert.equal(packageAudit.aliases.length,14);assert.equal(packageAudit.packageRoots.length,12);assert.equal(packageAudit.resolutions.length,51)
 const external=new Map([...frozen.externalInputs.map(row=>[row.path,row.sha256]),...[...publicAudit.files,...packageAudit.files].map(row=>[row.path,row.sha256]),...frozen.dependencyAdmission.moduleFormatRecords.filter(row=>row.nearest).map(row=>[row.nearest.path,row.nearest.sha256])])
 assert.equal(external.size,178)
 const externalRows=[...external].sort(([a],[b])=>a<b?-1:1)
 assert.equal(byName.get(prefix+'EXTERNAL-SHA256SUMS').content.toString('utf8'),externalRows.map(([path,sha256])=>sha256+'  '+path).join('\n')+'\n')
 assert.equal(raw.get('external-preflight-exec-result.json').output,local.map(row=>row.name+': OK').concat(externalRows.map(([path])=>path+': OK')).join('\n')+'\n')
 const execution=raw.get('exec-result.json')
 for(const[key,value]of Object.entries({tests:1,pass:1,fail:0,cancelled:0,skipped:0,todo:0}))assert.match(execution.output,new RegExp('^ℹ '+key+' '+value+'$','mu'))
 assert.equal(/Warning:|unhandledRejection|asynchronous activity/iu.test(execution.output),false)
 const events=execution.output.split('\n').filter(line=>line.startsWith('ℹ {')).map(line=>JSON.parse(line.slice(2)))
 assert.deepEqual(events.map(row=>row.event),['progress-ipc-fixture-planned','progress-ipc-fixture-created','progress-ipc-temporary-planned','progress-ipc-actor-cleanup','comparison-harness-ipc-child-output','progress-ipc-fixture-contract','progress-ipc-fixture-cleanup'])
 const[planned,created,temporary,actor,output,contract,cleanup]=events,child=JSON.parse(output.stdout.trim()),state=child.fixtureState,guard=child.guardContract
 assert.equal(planned.label,'guarded-tiny-public-resource-refused');assert.equal(dirname(planned.root),input.root);assert.equal(created.identity.path,planned.root)
 assert.equal(temporary.mode,'resource-refused');assert.equal(dirname(temporary.path),input.root)
 assert.equal(actor.mode,'resource-refused');assert.deepEqual(actor.terminal,{code:7,signal:null})
 for(const key of ['closed','temporaryRemoved','releaseCallbackRetired','listenersRemoved','stopCallbackRetired','interruptedControlObserved'])assert.equal(actor[key],true)
 for(const key of ['forcedStop','stopControlSent','fullGoalComplete'])assert.equal(actor[key],false)
 assert.equal(actor.temporary,temporary.path);assert.equal(actor.acknowledgementSends,1);assert.equal(actor.acknowledgementCallbacks,1);assert.equal(actor.parentDrainStatus,'fulfilled')
 assert.equal(output.stdoutTruncated,false);assert.equal(output.stderrTruncated,false);assert.equal(output.stdoutBytes,Buffer.byteLength(output.stdout));assert.ok(output.stdoutBytes>0&&output.stdoutBytes<=32768);assert.equal(output.stderrBytes,0);assert.equal(output.stderr,'')
 assert.ok(Number.isSafeInteger(actor.pid)&&Number.isSafeInteger(actor.parentPid)&&actor.pid>1&&actor.parentPid>1&&actor.pid!==actor.parentPid)
 assert.equal(child.pid,actor.pid);assert.equal(child.parentPid,actor.parentPid);assert.equal(child.event,'progress-ipc-child-result');assert.equal(child.mode,'resource-refused');assert.equal(child.success,false)
 assert.equal(child.summary,null);assert.equal(child.harnessContract,null);assert.equal(child.progressCallbacks,1);assert.equal(child.controlCallbacks,2);assert.equal(child.controlPending,0)
 for(const key of ['drainSettled','listenerCleanupComplete'])assert.equal(child[key],true)
 for(const key of ['disconnectObserved','parentStopObserved','fullGoalComplete'])assert.equal(child[key],false)
 assert.deepEqual(child.fixtureCleanupFailureReports,[])
 for(const key of ['attempted','acknowledged','ready','sealed','disposed','removed','completePriorReceipt'])assert.equal(state[key],true)
 assert.equal(state.workActive,false);assert.equal(state.openMenus,0);assert.equal(state.removedBytes,115356);assert.equal(dirname(state.root),temporary.path)
 assert.deepEqual(state.witness,{failed:false,restored:true,openDescriptors:0,openFileHandles:0,pendingOperations:0})
 assert.deepEqual(state.controlCalls,{sample:24,now:12,ensureCurrent:1598});assert.equal(state.controlPromiseRejectionObserved,false)
 assert.equal(guard.parityComplete,true);assert.equal(guard.failed,true);assert.equal(guard.disposed,true);assert.equal(guard.cleanupAttempted,true);assert.equal(guard.cleanupFailure,null)
 assert.equal(guard.completedCases,0);assert.equal(guard.failureCode,'SNAPSHOT_RESOURCE_REFUSED');assert.equal(guard.firstFailureIdentityMatchesCaught,true)
 assert.equal(guard.setupCurrentnessCalls,1505);assert.equal(guard.resourceSnapshotCount,30+Math.floor(guard.setupCurrentnessCalls/128));assert.equal(guard.resourceSnapshotCount,41);assert.equal(guard.resourceReads,41);assert.equal(guard.resourcePassedCount,40)
 assert.equal(guard.firstFailedResource.stage,'before-case');assert.equal(guard.firstFailedResource.freeMemory,536870911);assert.equal(guard.firstFailedResource.passed,false);assert.match(guard.firstFailedResource.issues,/Free memory below 512 MiB/u)
 assert.match(guard.resourceHistorySha256,/^[a-f0-9]{64}$/u)
 assert.deepEqual(guard.caseBoundaries,[{round:0,comparator:'current-node',workReturned:false,passedBoundary:false}])
 const comparators=['current-node','batched-node','batched-native-four']
 assert.deepEqual(guard.sampleStages,Object.fromEntries(comparators.map(name=>[name,8])))
 assert.deepEqual(guard.parity,comparators.map(comparator=>({comparator,restoredButtons:9,closedControllers:9,runtimeCalls:0})))
 assert.equal(guard.disposalCounterProofs.length,1)
 for(const proof of guard.disposalCounterProofs){assert.equal(proof.passed,true);assert.deepEqual(proof.before,proof.after);assert.deepEqual(proof.before,{resourceReads:41,clockReads:1642,ownerChecks:1628})}
 for(const key of ['resourceEvidenceIsSummary','resourceReaderIsSynthetic','observationClockIsSynthetic'])assert.equal(guard[key],true)
 for(const key of ['actualHostResourcesRead','nativeAddonLoaded','performanceMeasured'])assert.equal(guard[key],false)
 const failure=child.failureReport;assert.equal(failure.encoding,'base64');assert.equal(failure.truncated,false);assert.ok(Number.isSafeInteger(failure.bytes)&&failure.bytes>0&&failure.bytes<=4096)
 const decoded=Buffer.from(failure.prefixBase64,'base64');assert.equal(decoded.toString('base64'),failure.prefixBase64);assert.equal(decoded.length,failure.bytes);assert.equal(hash(decoded),failure.sha256);assert.match(decoded.toString('utf8'),/Snapshot resource boundary refused/u)
 assert.equal(child.acknowledgements.length,1);const ack=child.acknowledgements[0];assert.equal(ack.checkpointSequence,0);assert.equal(ack.requestSequence,0);assert.ok(Number.isSafeInteger(ack.checkpointBytes)&&ack.checkpointBytes>0&&ack.checkpointBytes<=524288)
 const parentBytes=Buffer.byteLength(JSON.stringify({schemaVersion:1,purpose:'private-parent-progress-ipc',root:planned.root,version:1})+'\n')+ack.checkpointBytes
 assert.equal(contract.label,planned.label);assert.equal(contract.files,2);assert.equal(contract.bytes,parentBytes)
 for(const key of ['actualWriterExercised','actualTransportExercised','workerProcessCreated'])assert.equal(contract[key],true)
 assert.equal(contract.openDescriptors,0);assert.equal(contract.pendingOperations,0);assert.equal(contract.fullGoalComplete,false)
 assert.equal(cleanup.root,planned.root);assert.equal(cleanup.label,planned.label);assert.equal(cleanup.removed,true);assert.equal(cleanup.bytes,parentBytes)
 const post=JSON.parse(raw.get('source-postflight-exec-result.json').output)
 for(const[key,value]of Object.entries({sourceFilesRechecked:49,sourceCopyAndOriginalIdentitiesMatched:true,admittedSourceFilesRechecked:131,admittedPackageFilesRechecked:46,admittedAliasesRechecked:14,admittedPackageRootsRechecked:12,moduleFormatScopeChecksMatched:true,tests:1,pass:1,fail:0,verificationAssertionFailures:0,followingParentAssertionsExecuted:true,behaviourFailures:0,fixtureSetupFailures:0,actualNewChildClosed:true,expectedChildExitCode:7,forcedSignals:0,acknowledgementCallbacksRetired:1,ownedListenersRemoved:true,parentFixtureAbsences:1,childFixtureAbsences:1,temporaryAbsences:1,removedParentFixtureBytes:parentBytes,removedChildFixtureBytes:115356,parityCases:3,timedCases:0,simulatedControllersClosed:27,sampleEvents:24,injectedClockReads:12,disposalCounterProofs:1,resourceRecordCount:41,resourceEvidenceIsSyntheticSummary:true,firstFailureIdentityMatchedInsideChild:true,actualNativeAddonLoaded:false,hostResourcesRead:false,benchmarkClockRead:false,performanceMeasured:false,fullGoalComplete:false}))assert.equal(post[key],value)
 const gates=json('preimport-originals.json'),preimport=byName.get('preimport.txt');assert.ok(preimport)
 assert.equal(preimport.bytes,gates.concrete.bytes);assert.equal(preimport.sha256,gates.concrete.sha256);assert.equal(preimport.bytes,49416);assert.equal(preimport.sha256,'29f7363673dcb0888fb40f775c4d3e9faa2c153abc5dc0b76f69375ea1f31bf7')
 for(const key of ['materialized','syntax','pinReadback','execution'])terminal(gates[key])
 const materialized=JSON.parse(gates.materialized.output);assert.equal(materialized.sha256,preimport.sha256);assert.equal(materialized.bytes,preimport.bytes);assert.deepEqual(materialized.identity,gates.concrete.identity)
 const pinReadback=JSON.parse(gates.pinReadback.output);assert.equal(pinReadback.sha256,preimport.sha256);assert.equal(pinReadback.fullIdentityMatched,true)
 const gate=JSON.parse(gates.execution.output)
 for(const[key,value]of Object.entries({root:input.root,frozenSha256:frozenFile.sha256,expectedOriginalIdentitiesMatched:49,copyAndOriginalIdentitiesMatched:true,sourceFilesRechecked:131,packageFilesRechecked:46,aliasesRechecked:14,packageRootsRechecked:12,entryAndLiteralResolutions:51,moduleFormatRecordsMatched:true,localChecksumEntries:50,externalChecksumEntries:178,freshRootLeaves:52,applicationModulesEvaluated:false,producerInvoked:false,fullGoalComplete:false}))assert.equal(gate[key],value)
 const text=preimport.content.toString('utf8'),marker='\nconst config=',literal=text.indexOf(marker);assert.ok(literal>=0);assert.equal(text.indexOf(marker,literal+marker.length),-1)
 const begin=literal+marker.length,end=text.indexOf('\n',begin);assert.ok(end>begin)
 const data=JSON.parse(text.slice(begin,end));assert.equal(data.root,input.root);assert.equal(data.frozenSha256,frozenFile.sha256)
 assert.ok(Buffer.from(JSON.stringify(data.freeze)).equals(Buffer.from(JSON.stringify(raw.get('freeze-exec-result.json')))))
 assert.ok(Buffer.from(JSON.stringify(data.external)).equals(Buffer.from(JSON.stringify(raw.get('external-preflight-exec-result.json')))))
 assert.equal(data.expected.length,49);const expected=new Map(data.expected.map(row=>[row.name,row]));assert.equal(expected.size,49)
 for(const row of frozen.sources){const original=expected.get(row.name);assert.ok(original);assert.equal(row.originalPath,original.path);assert.equal(row.bytes,original.bytes);assert.equal(row.sha256,original.sha256);assert.deepEqual(row.originalIdentity,original.identity)}
 const original=prior.byName.get('proof/ipc-resource-refusal-assertion-failed/saved-menu-comparison-guarded-harness-ipc-resource-refusal.test.mjs'),corrected=byName.get(prefix+'saved-menu-comparison-guarded-harness-ipc-resource-refusal-02.test.mjs')
 assert.ok(original&&corrected);assert.equal(corrected.sha256,'8aee776ce5afbf352bf29fca96ae18d675e697079feb6bf5e395b2d18fb9fa7d')
 const from="assert.equal(values[0].stage, 'before-case')",to="assert.equal(values[0].stage, 'worker-before-case')",originalText=original.content.toString('utf8')
 assert.equal(originalText.split(from).length,2);assert.equal(corrected.content.toString('utf8'),originalText.replace(from,to))
 const priorReference=evidence.priorCheckpoint
 assert.equal(priorReference.commit,'266defd03aca720df332ff4ff51da6ec78fd4a70');assert.equal(priorReference.sourceHead,'2d219e0b4c430e090e691ac3217188139ec31df3')
 assert.equal(priorReference.evidenceSha256,prior.evidenceSha256);assert.equal(prior.evidenceSha256,'615d30208687f825220422ec0d1fbb87d92d76f2992661207bbceeaea3a27f9b')
 assert.equal(priorReference.files,prior.summary.files);assert.equal(priorReference.files,233);assert.equal(priorReference.proofLeaves,prior.summary.proofLeaves);assert.equal(priorReference.proofLeaves,196)
 for(const[key,value]of Object.entries({newProofLeaves:56,combinedProofLeaves:252,pureSerializedObjectJoins:24,ipcRawFileJoins:12,originalApiReturns:36,finalPurePass:17,acceptedPublicCases:2,historicalPublicAssertionFailures:1,correctedRefusalPassed:true,caseBoundaryDurabilityOnly:true,syntheticResourceEvidenceIsSummary:true,actualHostResourcesRead:false,nativeAddonLoaded:false,performanceMeasured:false,fullGoalComplete:false}))assert.equal(evidence[key],value)
 fs.guard()
 return{files:rows.length+2,artifacts:rows.length,newProofLeaves:56,combinedProofLeaves:prior.summary.proofLeaves+group.length,pureSerializedObjectJoins:prior.summary.pureSerializedObjectJoins,ipcRawFileJoins:prior.summary.ipcRawFileJoins+newJoins,originalApiReturns:prior.summary.originalApiReturns+newJoins,finalPurePass:17,acceptedPublicCases:2,historicalPublicAssertionFailures:1,correctedRefusalPassed:true,savedDataOnly:true,producerRerun:false,applicationModulesEvaluated:false,originOrCleanupAuthorityEstablished:false,fullGoalComplete:false}
}
const prior=verifyPrior(priorRoot),result=verifyCurrent(currentRoot,prior)
console.log(JSON.stringify(result))
