import assert from 'node:assert/strict'
import { basename, dirname, join } from 'node:path'
const PREFIX='/Users/taowang/projects/tockteam/node_modules/.pnpm'
const FIELDS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
function fromFields(values,kind) {
  assert.ok(Array.isArray(values)&&values.length===7)
  const identity={}
  for(let i=0;i<7;i++) {
    assert.ok(typeof values[i]==='string'&&values[i].length<=64&&(i>=5?/^-?(?:0|[1-9][0-9]*)$/:/^(?:0|[1-9][0-9]*)$/).test(values[i]),'Invalid original identity')
    identity[FIELDS[i]]=values[i]
  }
  assert.equal(identity.uid,'501')
  const mode=Number(identity.mode)
  assert.ok(Number.isSafeInteger(mode)&&mode>=0&&mode<=0xffffffff)
  assert.equal(mode&0o170000,kind==='directory'?0o040000:0o100000)
  assert.equal(mode&0o022,0)
  assert.ok(Number.isSafeInteger(Number(identity.size))&&Number(identity.size)>=0)
  return Object.freeze(identity)
}
function relative(value) {
  assert.ok(typeof value==='string'&&value.length>0&&Buffer.byteLength(value)<=4096&&!value.includes('\0')&&Buffer.from(value).toString()===value&&value.split('/').every(part=>part&&part!=='.'&&part!=='..'),'Invalid original relative path')
  return value
}

// Pure joining only: runtime callers must first authenticate these saved files.
// Requests are derived from the original row at the same index, never supplied
// by the caller as independent index/path/identity/manifest/namespace tuples.
export function preparePayloadPlan({selection,namespace,sourceRoots,namespaceInputs}) {
  assert.equal(selection.schema,'launcher-package-production-payload-inputs-candidate/v1')
  assert.equal(namespace.schema,'launcher-package-production-namespace-candidate/v1')
  assert.equal(sourceRoots.schema,'launcher-package-production-source-roots-candidate/v1')
  assert.equal(namespaceInputs.schema,'launcher-package-production-namespace-inputs-candidate/v1')
  assert.equal(sourceRoots.sourcePrefix,PREFIX);assert.equal(namespaceInputs.sourcePrefix,PREFIX)
  assert.deepEqual(sourceRoots.identityFields,FIELDS);assert.deepEqual(namespaceInputs.identityFields,FIELDS)
  assert.equal(sourceRoots.rows.length,85);assert.equal(namespace.rows.length,85)
  assert.equal(namespaceInputs.roots.length,85);assert.equal(namespaceInputs.directories.length,177)
  assert.equal(sourceRoots.rows[9][1],'js-yaml');assert.equal(sourceRoots.rows[9][2],'4.3.1')
  assert.equal(selection.yamlReuseReference.excludedSourceRootIndex,9)
  for(const key of ['launchEligible','payloadCaptured','sourceProjectionAdmitted','productionClosureAdmitted','sourcePayloadProvenanceAttested','packageExecutionAdmitted','wholeGoalComplete'])assert.equal(selection[key],false)
  const directories=namespaceInputs.directories.map(row=>{
    assert.ok(Array.isArray(row)&&row.length===3)
    const name=row[0]==='.'?'.':relative(row[0])
    return Object.freeze({path:name==='.'?PREFIX:join(PREFIX,name),identity:fromFields(row[1],'directory')})
  })
  const byDirectory=new Map(directories.map(item=>[item.path,item]))
  assert.equal(byDirectory.size,177);assert.ok(byDirectory.has(PREFIX))
  const all=sourceRoots.rows.map((source,index)=>{
    const mapping=namespaceInputs.roots[index]
    assert.ok(Array.isArray(source)&&source.length===10&&Array.isArray(mapping)&&mapping.length===4)
    assert.equal(mapping[0],index);assert.equal(namespace.rows[index][0],index)
    const root=relative(mapping[2]);assert.ok(!root.includes('/')&&Buffer.byteLength(root)<=1024)
    const base=join(PREFIX,relative(mapping[1])),path=join(base,root)
    assert.equal(source[5],mapping[1]+'/'+root);relative(source[5])
    assert.equal(path,join(PREFIX,source[5]));assert.equal(dirname(path),base);assert.equal(basename(path),root)
    assert.ok(Number.isSafeInteger(mapping[3])&&mapping[3]>=0&&mapping[3]<177)
    assert.equal(directories[mapping[3]].path,base)
    const chain=[]
    for(let current=base;;current=dirname(current)) {
      assert.ok(current===PREFIX||current.startsWith(PREFIX+'/'))
      const parent=byDirectory.get(current);assert.ok(parent,'Missing original parent directory');chain.push(parent)
      if(current===PREFIX)break
    }
    assert.ok(Number.isSafeInteger(source[7])&&source[7]>0);assert.match(source[8],/^[a-f0-9]{64}$/)
    const identity=fromFields(source[6],'directory'),manifestIdentity=fromFields(source[9],'file')
    assert.equal(Number(manifestIdentity.size),source[7])
    return {index,path,base,root,identity,manifestIdentity,manifestBytes:source[7],manifestSha256:source[8],chain:Object.freeze(chain)}
  })
  assert.equal(new Set(all.map(plan=>plan.path)).size,85)
  const indices=Array.from({length:85},(_,index)=>index).filter(index=>index!==9)
  assert.equal(selection.selectedNamespaceRows.length,84);assert.equal(selection.selectedNamespaceRowCount,84)
  assert.deepEqual(selection.selectedNamespaceRows.map(item=>item.sourceRootIndex),indices)
  const totals={roots:84,entries:0,files:0,directories:0,symlinks:0,logicalFileBytes:0,legacyCaptureRecordsJsonBytesSum:0,maxFileBytes:0}
  const plans=selection.selectedNamespaceRows.map(item=>{
    const index=item.sourceRootIndex,row=namespace.rows[index],plan=all[index]
    assert.equal(item.namespaceRowIndex,index);assert.deepEqual(item.row,row,'Selected namespace row differs from its original index')
    assert.equal(row.length,11);assert.match(row[1],/^[a-f0-9]{64}$/)
    for(let i=2;i<11;i++)assert.ok(Number.isSafeInteger(row[i])&&row[i]>=0)
    assert.equal(row[4],row[5]+row[6]+row[7]);assert.equal(row[7],0)
    assert.ok(row[4]>=1&&row[4]<=300000&&row[6]>=1&&row[3]>=2&&row[3]<=4194304&&row[9]<=row[8])
    const expected=Object.freeze({metadataSha256:row[1],metadataBytesPerPass:row[2],legacyCaptureRecordsJsonBytes:row[3],entries:row[4],files:row[5],directories:row[6],symlinks:row[7],logicalFileBytes:row[8],maxFileBytes:row[9]})
    totals.entries+=row[4];totals.files+=row[5];totals.directories+=row[6];totals.symlinks+=row[7];totals.logicalFileBytes+=row[8];totals.legacyCaptureRecordsJsonBytesSum+=row[3];totals.maxFileBytes=Math.max(totals.maxFileBytes,row[9])
    const request=Object.freeze({sourceRootIndex:index,root:plan.root,rootIdentity:plan.identity,manifestIdentity:plan.manifestIdentity,manifestBytes:plan.manifestBytes,manifestSha256:plan.manifestSha256,namespace:expected})
    return Object.freeze({...plan,request})
  })
  assert.deepEqual(totals,{roots:84,entries:4514,files:4126,directories:388,symlinks:0,logicalFileBytes:16092368,legacyCaptureRecordsJsonBytesSum:1431392,maxFileBytes:3099728})
  assert.deepEqual(selection.derivedTotals,totals)
  return Object.freeze({plans:Object.freeze(plans),directories:Object.freeze(directories),totals:Object.freeze(totals)})
}

import { createHash } from 'node:crypto'
import { constants, closeSync, fstatSync, lstatSync, openSync, readSync, realpathSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import { types } from 'node:util'
import { pathToFileURL } from 'node:url'
const WORK='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const full=stat=>Object.fromEntries(FIELDS.map(key=>[key,String(stat[key])]))
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
function checkPin(pin) {
 assert.equal(dirname(pin.path),WORK);
 assert.equal(basename(pin.path),pin.name);
 assert.ok(Number.isSafeInteger(pin.bytes)&&pin.bytes>0&&pin.bytes<=65536);
 assert.match(pin.sha256,/^[a-f0-9]{64}$/);
 assert.equal(realpathSync(pin.path),pin.path);
 const before=lstatSync(pin.path,{bigint:true});
 assert.ok(before.isFile()&&!before.isSymbolicLink()&&before.uid===501n&&(Number(before.mode)&0o022)===0);
 assert.deepEqual(full(before),pin.identity);
 const fd=openSync(pin.path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK),errors=[];
 let content;
 try {
  assert.deepEqual(full(fstatSync(fd,{bigint:true})),pin.identity);
  const bytes=Buffer.alloc(pin.bytes+1);let total=0;
  while(total<bytes.length){const count=readSync(fd,bytes,total,bytes.length-total,null);if(count===0)break;total+=count}
  assert.equal(total,pin.bytes);content=bytes.subarray(0,total);assert.equal(digest(content),pin.sha256);
  assert.deepEqual(full(fstatSync(fd,{bigint:true})),pin.identity);assert.deepEqual(full(lstatSync(pin.path,{bigint:true})),pin.identity);
 }catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length)throw new AggregateError(errors,'Pinned namespace input read and close failed');
 return content;
}
function sourceIdentity(path,identity,kind) {
 assert.ok(path===PREFIX||path.startsWith(PREFIX+'/'));
 assert.equal(realpathSync(path),path);
 const observed=lstatSync(path,{bigint:true});
 assert.ok(!observed.isSymbolicLink()&&observed.uid===501n&&(Number(observed.mode)&0o022)===0);
 assert.ok(kind==='directory'?observed.isDirectory():observed.isFile());
 assert.deepEqual(full(observed),identity,'Original source identity changed: '+path);
}

// This function performs the NEW 84-root payload read, not the spent namespace
// census. Only a separately frozen worker/caller/preflight may invoke it.
// Pin authentication and same-index plan construction precede source port I/O.
export async function runPinnedProductionPayloadCapture(config, fixturePorts) {
  if(fixturePorts!==undefined) {
    assert.ok(fixturePorts&&typeof fixturePorts==='object'&&!Array.isArray(fixturePorts))
    assert.deepEqual(Object.keys(fixturePorts).sort(),['sourceIdentity','createCaptureSession','createPorts','now'].sort())
    for(const method of Object.values(fixturePorts)) {
      assert.equal(typeof method,'function');assert.ok(!types.isAsyncFunction(method),'Fixture providers must be synchronous')
    }
  }
  const clock=()=>{const value=sync(fixturePorts?fixturePorts.now():performance.now());assert.ok(Number.isFinite(value),'Invalid payload runner clock');return value}
  const checkOriginal=fixturePorts?fixturePorts.sourceIdentity:sourceIdentity
  function sync(value) {
    if(value&&typeof value.then==='function') { Promise.resolve(value).catch(()=>{});throw new Error('Payload runner providers must be synchronous') }
    return value
  }
  assert.deepEqual(Object.keys(config).sort(),['inputs','inputRootCheck','capture','tree','verifier','ports','limits'].sort())
  const {inputs:inputPin,inputRootCheck:rootCheckPin,limits}=config
  const codePins=[config.capture,config.tree,config.verifier,config.ports]
  assert.deepEqual(codePins.map(pin=>pin.name),['launcher-package-production-payload-capture-01.mjs','launcher-package-capture-tree-01.mjs','launcher-package-tree-verifier-01.mjs','launcher-build-tree-node-ports-01.mjs'])
  assert.equal(inputPin.name,'launcher-package-production-payload-inputs-candidate-01.json')
  assert.equal(rootCheckPin.name,'launcher-package-production-payload-inputs-root-check-01.json')
  assert.deepEqual(limits,{maxPortCalls:2000000,maxHashBytes:32184736,deadlineMs:60000,maxOriginalGuardCalls:20000,maxCapturedIdentityPostcheckCalls:20000,maxRecordsJsonBytes:4194304})
  const selection=JSON.parse(checkPin(inputPin)),rootCheck=JSON.parse(checkPin(rootCheckPin))
  assert.equal(rootCheck.schema,'launcher-package-production-payload-inputs-root-check/v1')
  assert.deepEqual(rootCheck.candidate,inputPin);assert.deepEqual(rootCheck.inputPins,selection.inputPins)
  assert.equal(rootCheck.all84SelectionsAnd85SourceRowsAnd177ParentMappingsIndependentlyChecked,true)
  assert.equal(rootCheck.payloadCaptureGo,false);assert.equal(rootCheck.actualPackageOwnerGo,false)
  const expectedNames=['launcher-package-production-namespace-candidate-01.json','launcher-package-production-namespace-terminal-binding-01.json','launcher-package-production-namespace-inputs-candidate-01.json','launcher-package-production-namespace-inputs-root-check-01.json','launcher-package-production-namespace-yaml-reuse-candidate-01.json','launcher-package-production-namespace-yaml-reuse-root-check-01.json','launcher-package-production-source-roots-candidate-01.json']
  assert.deepEqual(selection.inputPins.map(pin=>pin.name),expectedNames)
  const data=new Map(selection.inputPins.map(pin=>[pin.name,JSON.parse(checkPin(pin))]))
  const plan=preparePayloadPlan({selection,namespace:data.get(expectedNames[0]),namespaceInputs:data.get(expectedNames[2]),sourceRoots:data.get(expectedNames[6])})
  assert.equal(digest(Buffer.from(JSON.stringify(selection.selectedNamespaceRows.map(item=>item.row)))),rootCheck.selectedRowsSha256)
  assert.deepEqual(plan.totals,rootCheck.totals)
  const allPins=[inputPin,rootCheckPin,...selection.inputPins,...codePins]
  for(const pin of allPins)checkPin(pin)
  const started=clock();let originalGuardCalls=0,capturedIdentityPostcheckCalls=0,encodedRecordsBytes=2
  const records=[],rootSummaries=[],portsByIndex=new Map()
  function deadline() { const current=clock();assert.ok(current>=started&&current-started<=limits.deadlineMs,'Payload stage deadline exceeded') }
  function original(path,identity,kind) {
    deadline();assert.ok(originalGuardCalls<limits.maxOriginalGuardCalls,'Original identity guard call limit exceeded')
    originalGuardCalls++;sync(checkOriginal(path,identity,kind));deadline()
  }
  function guardPlan(item) {
    for(const parent of item.chain)original(parent.path,parent.identity,'directory')
    original(item.path,item.identity,'directory')
    original(join(item.path,'package.json'),item.manifestIdentity,'file')
  }
  function guardOriginals() {
    for(const parent of plan.directories)original(parent.path,parent.identity,'directory')
    for(const item of plan.plans) {
      original(item.path,item.identity,'directory')
      original(join(item.path,'package.json'),item.manifestIdentity,'file')
    }
    for(const pin of allPins)checkPin(pin)
    deadline()
  }
  guardOriginals()
  let createPayloadCaptureSession,createNodeInventoryPorts
  if(fixturePorts) {
    createPayloadCaptureSession=fixturePorts.createCaptureSession;createNodeInventoryPorts=fixturePorts.createPorts
  } else {
    ;({createPayloadCaptureSession}=await import(pathToFileURL(config.capture.path).href))
    ;({createNodeInventoryPorts}=await import(pathToFileURL(config.ports.path).href))
  }
  for(const pin of allPins)checkPin(pin)
  const session=sync(createPayloadCaptureSession({uid:501,maxPortCalls:limits.maxPortCalls,maxHashBytes:limits.maxHashBytes,deadlineMs:limits.deadlineMs,now:clock}))
  for(const item of plan.plans) {
    guardPlan(item)
    const ports=sync(createNodeInventoryPorts(item.base));portsByIndex.set(item.index,ports)
    const before=sync(session.summary()),captured=sync(session.capture(item.request,ports)),after=sync(session.summary())
    assert.equal(captured.sourceRootIndex,item.index);assert.equal(captured.captureComplete,true)
    assert.equal(captured.atomicSnapshot,false);assert.equal(captured.sourcePayloadProvenanceAttested,false);assert.equal(captured.packageExecutionAdmitted,false)
    for(const record of captured.records) {
      const tagged=Object.freeze({sourceRootIndex:item.index,row:record.row,identity:record.identity})
      const bytes=Buffer.byteLength(JSON.stringify(tagged));assert.ok(bytes<=65536)
      encodedRecordsBytes+=bytes+(records.length?1:0)
      assert.ok(encodedRecordsBytes<=limits.maxRecordsJsonBytes,'Flat payload records exceed metadata cap')
      records.push(tagged)
    }
    rootSummaries.push(Object.freeze({sourceRootIndex:item.index,namespace:captured.namespace,treeMetadataSha256:captured.treeMetadataSha256,hashCalls:after.hashCalls-before.hashCalls,hashBytes:after.hashBytes-before.hashBytes,portCalls:after.portCalls-before.portCalls}))
    guardPlan(item)
  }
  const measured=sync(session.summary());assert.equal(measured.failed,false);assert.equal(measured.completedRoots,84)
  assert.equal(records.length,4514);assert.equal(measured.hashCalls,8252);assert.equal(measured.hashBytes,32184736)
  guardOriginals()
  function guardCapturedIdentities() {
    guardOriginals()
    for(const record of records) {
      deadline();assert.ok(capturedIdentityPostcheckCalls<limits.maxCapturedIdentityPostcheckCalls,'Captured identity postcheck call limit exceeded')
      capturedIdentityPostcheckCalls++
      const ports=portsByIndex.get(record.sourceRootIndex);assert.ok(ports)
      assert.deepEqual(sync(ports.stat(record.row.path)),record.identity,'Captured payload identity changed after hashing')
    }
    guardOriginals()
  }
  function snapshot() { return Object.freeze({...sync(session.summary()),originalGuardCalls,capturedIdentityPostcheckCalls,encodedRecordsBytes,observedElapsedMs:clock()-started}) }
  return Object.freeze({records:Object.freeze(records),rootSummaries:Object.freeze(rootSummaries),totals:plan.totals,snapshot,guardOriginals,guardCapturedIdentities,originalParentDirectoriesVerified:177,originalRootAndManifestIdentitiesVerified:84,perRootPayloadHashPasses:2,atomicSnapshot:false,sourcePayloadProvenanceAttested:false,productionClosureAdmitted:false,packageExecutionAdmitted:false})
}
