import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync, fsyncSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
assert.equal(process.argv.length, 1)
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.deepEqual(process.execArgv, ['--input-type=module'])
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const full = stat => Object.fromEntries(['dev', 'ino', 'uid', 'mode', 'size', 'mtimeNs', 'ctimeNs'].map(key => [key, String(stat[key])]))
const helperName = 'saved-menu-snapshot-custody-prepare.mjs'
const helperPath = join(work, helperName)
const helperSha = 'ad7f9a096e7fef4aa9c1aed86ddfbf6794ad9e846bb6c5ff86f077592d784e3b'
const folderIdentity = () => {
  assert.equal(realpathSync(work), work)
  const stat = lstatSync(work, { bigint: true })
  assert.ok(stat.isDirectory() && !stat.isSymbolicLink() && stat.uid === BigInt(process.getuid()) && (Number(stat.mode) & 0o022) === 0)
  return Object.fromEntries(['dev', 'ino', 'uid', 'mode'].map(key => [key, String(stat[key])]))
}
const bootstrapFolder = folderIdentity()
function bootstrapHelper() {
  assert.deepEqual(folderIdentity(), bootstrapFolder)
  assert.equal(realpathSync(helperPath), helperPath)
  const before = lstatSync(helperPath, { bigint: true })
  assert.ok(before.isFile() && !before.isSymbolicLink() && before.uid === BigInt(process.getuid()) && (Number(before.mode) & 0o022) === 0)
  assert.equal(before.size, 12476n)
  const identity = full(before), fd = openSync(helperPath, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
  const errors = []
  try {
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    const buffer = Buffer.alloc(12477)
    let total = 0
    while (total < buffer.length) {
      const count = readSync(fd, buffer, total, buffer.length - total, null)
      if (count === 0) break
      total += count
    }
    assert.equal(total, 12476); assert.equal(hash(buffer.subarray(0, total)), helperSha)
    assert.deepEqual(full(fstatSync(fd, { bigint: true })), identity)
    assert.deepEqual(full(lstatSync(helperPath, { bigint: true })), identity)
    assert.deepEqual(folderIdentity(), bootstrapFolder)
  } catch (error) { errors.push(error) }
  try { closeSync(fd) } catch (error) { errors.push(error) }
  if (errors.length === 1) throw errors[0]
  if (errors.length > 1) throw new AggregateError(errors, 'Helper preflight and close failed', { cause: errors[0] })
  return identity
}
const helperIdentity = bootstrapHelper()
const { checkedFile, directoryPin } = await import(pathToFileURL(helperPath).href)
assert.deepEqual(bootstrapHelper(), helperIdentity)


function saveNew(name, content) {
 assert.ok(typeof name==='string'&&!name.includes('/')&&!name.includes('\n'))
 const bytes=Buffer.from(content),path=join(work,name)
 assert.ok(bytes.length<=65536);assert.throws(()=>lstatSync(path),{code:'ENOENT'})
 const pin=directoryPin(work),fd=openSync(path,'wx',0o600),errors=[]
 let identity
 try {writeFileSync(fd,bytes);fsyncSync(fd);identity=full(fstatSync(fd,{bigint:true}))}catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length===1)throw errors[0];if(errors.length>1)throw new AggregateError(errors,'Create and close failed',{cause:errors[0]})
 const saved=checkedFile(path,65536);assert.ok(saved.content.equals(bytes));assert.deepEqual(saved.identity,identity)
 assert.deepEqual(directoryPin(work),pin);assert.equal(Number(saved.identity.mode)&0o777,0o600)
 return {name,path,bytes:saved.bytes,sha256:saved.sha256,identity:saved.identity}
}

const gitConfig={"path":"/Users/taowang/projects/tockteam/.git/config","bytes":1257,"sha256":"75738af72510098712bfa54c54e130401f02debccc91842f05ee0b0e08ca27ab","identity":{"dev":"16777234","ino":"330292769","uid":"501","mode":"33188","size":"1257","mtimeNs":"1790957222709405896","ctimeNs":"1790957222709473146"}};
const gitEnvironment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_SYSTEM:'/dev/null',GIT_ATTR_NOSYSTEM:'1',GIT_TERMINAL_PROMPT:'0',GIT_NO_REPLACE_OBJECTS:'1',GIT_NO_LAZY_FETCH:'1',GIT_OPTIONAL_LOCKS:'0'};
const gitBase=['--no-pager','--no-optional-locks','--literal-pathspecs','--git-dir='+join(repo,'.git'),'--work-tree='+repo,'-c','core.fsmonitor=false','-c','core.untrackedCache=false','-c','core.hooksPath=/dev/null','-c','core.attributesFile=/dev/null','-c','core.pager=cat','-c','color.ui=false'];
function checkGitConfig(){const f=checkedFile(gitConfig.path,65536);assert.equal(f.bytes,gitConfig.bytes);assert.equal(f.sha256,gitConfig.sha256);assert.deepEqual(f.identity,gitConfig.identity)}
function git(args,maxBuffer=65536,extraEnv={}){checkGitConfig();const result=execFileSync('/usr/bin/git',[...gitBase,...args],{cwd:repo,env:{...gitEnvironment,...extraEnv},maxBuffer,timeout:30000});checkGitConfig();return result}



assert.ok(cfg && cfg.scope && cfg.code && cfg.review && cfg.envelope)
const began=process.hrtime.bigint(),cutoff=began+180000000000n
const fixedNode={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'}
const environment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'}
const workPin=directoryPin(work)
function runtimeGuard(){assert.deepEqual(directoryPin(work),workPin);assert.equal(realpathSync(process.execPath),process.execPath);assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),fixedNode);assert.deepEqual({...process.env},environment)}
function ownInput(pin,retain=true){deadline();runtimeGuard();assert.equal(dirname(pin.path),work);assert.equal(basename(pin.path),pin.name);assert.ok(Number.isSafeInteger(pin.bytes)&&pin.bytes>=0&&pin.bytes<=65536);deadline();const f=checkedFile(pin.path,65536,retain);deadline();assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);runtimeGuard();deadline();return f}
const scope=JSON.parse(ownInput(cfg.scope).content),review=JSON.parse(ownInput(cfg.review).content)
assert.equal(scope.schema,'runtime-full-own-stream-join-scope/v1')
assert.deepEqual(review.scope,cfg.scope);assert.deepEqual(review.code,cfg.code);assert.deepEqual(review.reviewReferences,['code simplification','security and hardening','performance optimization']);assert.equal(review.currentMaterialFindings,0);assert.equal(review.rootLiteralReviewPassed,true);assert.equal(review.independentStrongAllThreePassed,true);assert.equal(review.ownMetadataStreamJoinGo,true);assert.equal(review.actualPackageOwnerGo,false);assert.deepEqual(review.envelope,cfg.envelope)
const controlEnvelope=JSON.parse(ownInput(cfg.envelope).content);assert.equal(controlEnvelope.schema,'runtime-full-own-stream-join-control-envelope/v1');assert.deepEqual(controlEnvelope.scope,cfg.scope);assert.deepEqual(controlEnvelope.code,cfg.code);assert.equal(controlEnvelope.allDriverRecordsBoundedBeforeEffects,true);assert.equal(controlEnvelope.normalRetainedFileBytes,65536);assert.deepEqual(Object.keys(controlEnvelope.controlRecordBounds).sort(),['started','inputs','summary','result','returned','failure'].sort());for(const bytes of Object.values(controlEnvelope.controlRecordBounds))assert.ok(Number.isSafeInteger(bytes)&&bytes>0&&bytes<=65536)
const limits={normalRetainedFileBytes:65536,sourceShardBytes:32768,sourceIndexBytes:32768,maxEventBytes:4096,shardBytes:32768,shardWrapperBytes:256,maxDataShards:8192,indexRefsPerPage:24,maxIndexPages:342,catalogRefsPerPage:32,maxCatalogPages:11,maxOwnFiles:8548,maxOwnBytes:184549376,maxOutputWireBytes:169241320,maxSourceFiles:5233,maxSourcePathBytes:2097152,maxOutputNameBytes:524288,deadlineMs:180000}
assert.deepEqual(scope.bounds,limits);assert.equal(scope.head,'256e3edd4204b6bd998db39b0b02102bbea75ecb')
assert.equal(scope.outputPrefix,'launcher-package-runtime-join-plan-')
assert.deepEqual(scope.controlNames,{started:'launcher-package-runtime-full-stream-started-01.json',failure:'launcher-package-runtime-full-stream-failure-01.json',returned:'launcher-package-runtime-full-stream-returned-01.json'})
for(const name of Object.values(scope.controlNames))assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
ownInput(cfg.code,false);const referenceFile=ownInput(scope.inputs.reference),budgetFile=ownInput(scope.inputs.budget);ownInput(scope.modules.joiner,false);ownInput(scope.modules.rowNormalizer,false);ownInput(scope.inputs.budgetModel,false)
assert.equal(deadlineGit(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(deadlineGit(['symbolic-ref','--short','HEAD']).toString().trim(),'main');assert.equal(deadlineGit(['status','--porcelain=v1','-z','--untracked-files=all']).length,0)
const started=saveNew(scope.controlNames.started,JSON.stringify({schema:'runtime-full-own-stream-started/v1',scope:cfg.scope,code:cfg.code,review:cfg.review,head:scope.head,ownMetadataOnly:true,producerStarted:true,actualPackageOwnerGo:false})+'\n')
deadline();syncWork(true);deadline()
let sourceFailed=false,outRoot=null,outIdentity=null,outRootPin=null,resultPin=null
const sourceFiles=new Set(),outputNames=new Set(),sourceStats={metadata:{files:0,bytes:0,pages:0,shards:0,records:0},logical:{files:0,bytes:0,pages:0,shards:0,records:0}}
const progress={sourcePathBytes:0,ownFiles:0,ownBytes:0,ownNameBytes:0,events:0,wireBytes:0,dataShards:0,indexPages:0,indexCatalogs:0,lastInput:null}
function deadline(){assert.ok(process.hrtime.bigint()<=cutoff,'OWN stream join deadline exceeded')}
function deadlineGit(args){deadline();runtimeGuard();checkGitConfig();deadline();const remaining=cutoff-process.hrtime.bigint();assert.ok(remaining>0n);const timeout=Math.max(1,Math.min(30000,Number(remaining/1000000n)));const result=execFileSync('/usr/bin/git',[...gitBase,...args],{cwd:repo,env:gitEnvironment,maxBuffer:65536,timeout});deadline();checkGitConfig();runtimeGuard();deadline();return result}
function outputGuard(){runtimeGuard();deadline();assert.ok(outRoot&&outRootPin&&outIdentity);assert.equal(realpathSync(outRoot),outRoot);assert.deepEqual(directoryPin(outRoot),outRootPin);assert.deepEqual(full(lstatSync(outRoot,{bigint:true})),outIdentity)}
function saveOwn(name,content,maximum=65536){
 assert.ok(typeof name==='string'&&name.length<=80&&/^[a-z0-9-]+\.json$/.test(name))
 const bytes=Buffer.from(content),path=join(outRoot,name)
 assert.ok(Number.isSafeInteger(maximum)&&maximum<=65536&&bytes.length<=maximum)
 assert.ok(progress.ownFiles<limits.maxOwnFiles&&bytes.length<=limits.maxOwnBytes-progress.ownBytes)
 assert.ok(Buffer.byteLength(name)<=limits.maxOutputNameBytes-progress.ownNameBytes)
 assert.ok(!outputNames.has(name));outputGuard();assert.throws(()=>lstatSync(path),{code:'ENOENT'})
 const fd=openSync(path,'wx',0o600),errors=[];let identity
 try{writeFileSync(fd,bytes);fsyncSync(fd);identity=full(fstatSync(fd,{bigint:true}))}catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length)throw new AggregateError(errors,'OWN candidate write/sync/close failed')
 deadline();const f=checkedFile(path,65536,true);deadline()
 assert.equal(f.bytes,bytes.length);assert.equal(f.sha256,hash(bytes));assert.deepEqual(f.identity,identity);assert.ok(f.content.equals(bytes));assert.equal(Number(f.identity.mode)&0o777,0o600)
 outputNames.add(name);progress.ownFiles++;progress.ownBytes+=bytes.length;progress.ownNameBytes+=Buffer.byteLength(name)
 outIdentity=full(lstatSync(outRoot,{bigint:true}));outputGuard()
 return{name,path,bytes:f.bytes,sha256:f.sha256,identity:f.identity}
}
function syncOwnRoot(){
 outputGuard();const fd=openSync(outRoot,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[]
 try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),outIdentity);fsyncSync(fd)}catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length)throw new AggregateError(errors,'OWN candidate directory sync/close failed')
 outputGuard()
}

function sourceRootGuard(group,reference){
 assert.equal(sourceFailed,false,'No more OWN input reads after source failure')
 deadline();runtimeGuard();deadline()
 const root=reference[group].root
 assert.equal(realpathSync(root.path),root.path);deadline()
 assert.deepEqual(full(lstatSync(root.path,{bigint:true})),root.identity);deadline()
}
function sourceJson(group,pin,reference,maximum){
 assert.equal(sourceFailed,false,'No more OWN input reads after source failure')
 try{
  sourceRootGuard(group,reference)
  const root=reference[group].root.path
  assert.ok(typeof pin.name==='string'&&pin.name.length<=80&&/^[A-Za-z0-9._-]+$/.test(pin.name)&&pin.name!=='.'&&pin.name!=='..')
  assert.equal(pin.path,join(root,pin.name));assert.ok(Buffer.byteLength(pin.path)<=256)
  assert.ok(Number.isSafeInteger(pin.bytes)&&pin.bytes>=0&&pin.bytes<=maximum&&maximum<=65536)
  assert.ok(!sourceFiles.has(pin.path)&&sourceFiles.size<limits.maxSourceFiles)
  assert.ok(Buffer.byteLength(pin.path)<=limits.maxSourcePathBytes-progress.sourcePathBytes)
  deadline();const f=checkedFile(pin.path,maximum,true);deadline()
  assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity)
  sourceRootGuard(group,reference)
  const decoded=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(f.content),value=JSON.parse(decoded)
  sourceFiles.add(pin.path);progress.sourcePathBytes+=Buffer.byteLength(pin.path)
  sourceStats[group].files++;sourceStats[group].bytes+=pin.bytes;progress.lastInput={group,name:pin.name}
  assert.ok(sourceStats[group].files<=reference[group].ownFiles&&sourceStats[group].bytes<=reference[group].ownBytes)
  return value
 }catch(error){sourceFailed=true;throw error}
}
function* sourceRecords(group,reference){
 const info=reference[group],shape=scope.streams[group],stats=sourceStats[group]
 for(const pagePin of info.indexPins){
  const page=sourceJson(group,pagePin,reference,limits.sourceIndexBytes)
  assert.equal(page.schema,shape.indexSchema);assert.equal(page.firstShardIndex,stats.shards);assert.ok(Array.isArray(page.rows)&&page.rows.length>0&&page.rows.length<=48)
  for(const pin of page.rows){
   assert.equal(pin.firstRecordIndex,stats.records);assert.ok(Number.isSafeInteger(pin.recordCount)&&pin.recordCount>0&&pin.recordCount<=shape.records)
   const shard=sourceJson(group,pin,reference,limits.sourceShardBytes)
   assert.equal(shard.schema,shape.shardSchema);assert.equal(shard.firstRecordIndex,stats.records);assert.ok(Array.isArray(shard.rows));assert.equal(shard.records,shard.rows.length);assert.equal(shard.records,pin.recordCount)
   for(const record of shard.rows){deadline();assert.ok(stats.records<shape.records);stats.records++;yield record}
   stats.shards++;assert.ok(stats.shards<=shape.shards)
  }
  stats.pages++;assert.ok(stats.pages<=shape.pages)
 }
 sourceRootGuard(group,reference)
 assert.equal(stats.pages,shape.pages);assert.equal(stats.shards,shape.shards);assert.equal(stats.records,shape.records)
 assert.equal(stats.files,info.ownFiles);assert.equal(stats.bytes,info.ownBytes)
}
const outputWire=createHash('sha256'),topCatalogs=[]
let pendingRows=[],pendingRowBytes=0,firstEventIndex=0,pendingDataPins=[],firstDataIndex=0,pendingIndexPins=[],firstPageIndex=0
function flushCatalog(){
 if(!pendingIndexPins.length)return
 assert.ok(progress.indexCatalogs<limits.maxCatalogPages)
 const name='plan-catalog-'+String(progress.indexCatalogs).padStart(4,'0')+'.json',body={schema:'runtime-joined-candidate-index-catalog/v1',firstPageIndex,rows:pendingIndexPins,provisionalUntilCallerAcceptance:true}
 const pin=saveOwn(name,JSON.stringify(body)+'\n',limits.shardBytes)
 topCatalogs.push({...pin,firstPageIndex,pages:pendingIndexPins.length});progress.indexCatalogs++
 firstPageIndex+=pendingIndexPins.length;pendingIndexPins=[]
}
function flushIndex(){
 if(!pendingDataPins.length)return
 assert.ok(progress.indexPages<limits.maxIndexPages)
 const name='plan-index-'+String(progress.indexPages).padStart(4,'0')+'.json',body={schema:'runtime-joined-candidate-index/v1',firstShardIndex:firstDataIndex,rows:pendingDataPins,provisionalUntilCallerAcceptance:true}
 const pin=saveOwn(name,JSON.stringify(body)+'\n',limits.shardBytes)
 pendingIndexPins.push({...pin,firstShardIndex:firstDataIndex,shards:pendingDataPins.length,firstEventIndex:pendingDataPins[0].firstEventIndex,events:pendingDataPins.reduce((sum,p)=>sum+p.events,0)})
 progress.indexPages++;firstDataIndex+=pendingDataPins.length;pendingDataPins=[]
 if(pendingIndexPins.length===limits.catalogRefsPerPage)flushCatalog()
}
function flushData(){
 if(!pendingRows.length)return
 assert.ok(progress.dataShards<limits.maxDataShards)
 const name='plan-'+String(progress.dataShards).padStart(4,'0')+'.json',body={schema:'runtime-joined-candidate-shard/v1',firstEventIndex,events:pendingRows.length,rows:pendingRows,provisionalUntilCallerAcceptance:true}
 const empty={...body,rows:[]}
 assert.ok(Buffer.byteLength(JSON.stringify(empty)+'\n')<=limits.shardWrapperBytes)
 const pin=saveOwn(name,JSON.stringify(body)+'\n',limits.shardBytes)
 pendingDataPins.push({...pin,firstEventIndex,events:pendingRows.length});progress.dataShards++
 firstEventIndex+=pendingRows.length;pendingRows=[];pendingRowBytes=0
 if(pendingDataPins.length===limits.indexRefsPerPage)flushIndex()
}
function emit(candidate,inputLineBytes){
 deadline()
 const encoded=JSON.stringify(candidate),bytes=Buffer.byteLength(encoded)
 assert.ok(bytes+1<=limits.maxEventBytes&&bytes+1<=inputLineBytes)
 assert.ok(bytes+1<=limits.maxOutputWireBytes-progress.wireBytes)
 const nextArrayBytes=2+pendingRowBytes+(pendingRows.length?1:0)+bytes
 if(limits.shardWrapperBytes+nextArrayBytes>limits.shardBytes)flushData()
 pendingRowBytes+=(pendingRows.length?1:0)+bytes;pendingRows.push(candidate)
 progress.events++;progress.wireBytes+=bytes+1;outputWire.update(encoded+'\n')
 assert.ok(progress.events<=scope.streams.logical.records)
}

function namesDigest(names){
 const digest=createHash('sha256').update('[')
 for(let index=0;index<names.length;index++){if(index)digest.update(',');digest.update(JSON.stringify(names[index]))}
 return digest.update(']').digest('hex')
}
function syncWork(enforceDeadline=false){
 if(enforceDeadline)deadline()
 const identity=full(lstatSync(work,{bigint:true})),fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[]
 try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),identity);fsyncSync(fd)}catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length)throw new AggregateError(errors,'OWN WORK sync/close failed')
 assert.deepEqual(full(lstatSync(work,{bigint:true})),identity);runtimeGuard();if(enforceDeadline)deadline()
}
const falseFlags={atomicSnapshotAttested:false,currentStageTreeAuthenticated:false,sourcePayloadProvenanceAttested:false,sourceProjectionAdmitted:false,wholeInventoryAdmitted:false,physicalClosureAdmitted:false,destinationInventoryAdmitted:false,aliasesResolved:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
try{
 const reference=JSON.parse(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(referenceFile.content)),budgetRecord=JSON.parse(budgetFile.content),budget=budgetRecord.budget
 assert.equal(budgetRecord.schema,'runtime-inventory-full-stream-budget-result/v1');assert.deepEqual(budgetRecord.model,scope.inputs.budgetModel);assert.equal(budget.sourceOwnTotalBytes,limits.maxOutputWireBytes);assert.equal(budget.ownCapBytes,limits.maxOwnBytes);assert.equal(budget.maxOwnFiles,limits.maxOwnFiles)
 assert.equal(reference.schema,'runtime-copy-plan-accepted-own-input-references/v1')
 assert.deepEqual(reference.counts,scope.expected.counts);assert.deepEqual(reference.groups,scope.expected.groups)
 assert.equal(reference.metadata.witnessStreamSha256,scope.expected.metadataWireSha256);assert.equal(reference.metadata.metadataSha256,scope.expected.metadataSha256)
 assert.equal(reference.logical.transformedLogicalRowsSha256,scope.expected.logicalRowsSha256);assert.equal(reference.logical.encodedRecordStreamSha256,scope.expected.logicalWireSha256)
 assert.equal(reference.metadata.ownFiles+reference.logical.ownFiles,limits.maxSourceFiles);assert.equal(reference.metadata.ownBytes+reference.logical.ownBytes,limits.maxOutputWireBytes)
 assert.equal(reference.metadata.indexPins.length,scope.streams.metadata.pages);assert.equal(reference.logical.indexPins.length,scope.streams.logical.pages)
 assert.equal(budget.actualStreamJoinGo,false);assert.equal(budget.allDriverRecordsBounded,false)
 for(const group of['metadata','logical'])sourceRootGuard(group,reference)
 ownInput(reference.logical.acceptance,false)
 const metadataControls=[reference.metadata.inputManifest,reference.metadata.summary,reference.metadata.result]
 const logicalControls=[reference.logical.inputManifest,reference.logical.physicalReferences,reference.logical.summary,reference.logical.result]
 for(const pin of metadataControls)sourceJson('metadata',pin,reference,65536)
 for(const pin of logicalControls)sourceJson('logical',pin,reference,65536)
 ownInput(scope.modules.joiner,false);ownInput(scope.modules.rowNormalizer,false);deadline()
 const {createRuntimeInventoryJoiner}=await import(pathToFileURL(scope.modules.joiner.path).href)
 ownInput(scope.modules.joiner,false);ownInput(scope.modules.rowNormalizer,false)
 const joiner=createRuntimeInventoryJoiner({expected:scope.expected})
 const {mkdtempSync}=await import('node:fs')
 outRoot=mkdtempSync(join(work,scope.outputPrefix));assert.ok(outRoot.startsWith(join(work,scope.outputPrefix))&&/^[A-Za-z0-9]{6}$/.test(outRoot.slice(-6)))
 outRootPin=directoryPin(outRoot);assert.equal(Number(outRootPin.mode)&0o777,0o700);outIdentity=full(lstatSync(outRoot,{bigint:true}));outputGuard()
 const inputManifest=saveOwn('inputs.json',JSON.stringify({schema:'runtime-full-own-stream-join-inputs/v1',head:scope.head,scope:cfg.scope,code:cfg.code,review:cfg.review,envelope:cfg.envelope,started,reference:scope.inputs.reference,budget:scope.inputs.budget,modulePins:scope.modules,expected:scope.expected,sourceRoots:{metadata:reference.metadata.root,logical:reference.logical.root},sourceShapes:scope.streams,ownMetadataOnly:true,normalRetainedFileBytes:65536,provisionalUntilCallerAcceptance:true,...falseFlags})+'\n')
 const logical=sourceRecords('logical',reference),metadata=sourceRecords('metadata',reference)
 const lineBytes=value=>Buffer.byteLength(JSON.stringify(value)+'\n')
 for(const record of logical){
  const next=metadata.next();assert.equal(next.done,false)
  let inputBytes=lineBytes(record)+lineBytes(next.value),candidate
  if(record.kind==='logical-row'){
   const request={record,identityRecord:next.value}
   if(Object.hasOwn(record.row,'symlink')){const link=metadata.next();assert.equal(link.done,false);request.linkRecord=link.value;inputBytes+=lineBytes(link.value)}
   candidate=joiner.push(request)
  }else{assert.equal(record.kind,'logical-directory');candidate=joiner.close({record,metadataRecord:next.value})}
  emit(candidate,inputBytes)
 }
 assert.equal(metadata.next().done,true)
 assert.equal(sourceFiles.size,limits.maxSourceFiles)
 const joined=joiner.finish()
 assert.equal(progress.events,scope.streams.logical.records)
 flushData();flushIndex();flushCatalog()
 assert.equal(firstEventIndex,progress.events);assert.equal(firstDataIndex,progress.dataShards);assert.equal(firstPageIndex,progress.indexPages);assert.equal(topCatalogs.length,progress.indexCatalogs)
 const wireSha256=outputWire.digest('hex')
 const summary=saveOwn('summary.json',JSON.stringify({schema:'runtime-full-own-stream-join-summary/v1',head:scope.head,join:joined,sourceStats,output:{events:progress.events,wireBytes:progress.wireBytes,wireSha256,dataShards:progress.dataShards,indexPages:progress.indexPages,indexCatalogs:progress.indexCatalogs},allIndexedOwnFilesReadOnce:true,originalPayloadBodyQueries:0,provisionalUntilCallerAcceptance:true,metadataCandidateOnly:true,...falseFlags})+'\n')
 const namesBeforeResult=[...outputNames].sort()
 resultPin=saveOwn('result.json',JSON.stringify({schema:'runtime-full-own-stream-join-result/v1',head:scope.head,scope:cfg.scope,code:cfg.code,reference:scope.inputs.reference,inputManifest,summary,root:outRoot,rootIdentityBeforeResult:outIdentity,topCatalogs,sourceStats,output:{events:progress.events,wireBytes:progress.wireBytes,wireSha256,dataShards:progress.dataShards,indexPages:progress.indexPages,indexCatalogs:progress.indexCatalogs},ownFilesBeforeResult:progress.ownFiles,ownBytesBeforeResult:progress.ownBytes,namesBeforeResultSha256:namesDigest(namesBeforeResult),allExpectedOwnMetadataJoined:true,unacceptedUntilCallerVerification:true,metadataCandidateOnly:true,...falseFlags})+'\n')
 const names=[...outputNames].sort();assert.deepEqual(readdirSync(outRoot).sort(),names);syncOwnRoot()
 for(const group of['metadata','logical'])sourceRootGuard(group,reference)
 for(const pin of[cfg.scope,cfg.code,cfg.review,cfg.envelope,scope.inputs.reference,scope.inputs.budget,scope.inputs.budgetModel,scope.modules.joiner,scope.modules.rowNormalizer])ownInput(pin,false)
 assert.equal(deadlineGit(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(deadlineGit(['status','--porcelain=v1','-z','--untracked-files=all']).length,0)
 const returned={schema:'runtime-full-own-stream-join-return/v1',scope:cfg.scope,code:cfg.code,started,head:scope.head,root:outRoot,rootIdentity:outIdentity,result:resultPin,summary,ownFiles:progress.ownFiles,ownBytes:progress.ownBytes,exactNamesSha256:namesDigest(names),events:progress.events,sourceStats,allExpectedOwnMetadataJoined:true,callerAcceptancePending:true,metadataCandidateOnly:true,...falseFlags}
 deadline();const returnPin=saveNew(scope.controlNames.returned,JSON.stringify(returned)+'\n');deadline();syncWork(true);deadline()
 console.log(JSON.stringify({returned:returnPin,...returned}))
}catch(error){
 sourceFailed=true
 const failure={schema:'runtime-full-own-stream-join-failure/v1',scope:cfg.scope,code:cfg.code,started,head:scope.head,root:outRoot,rootIdentityLastKnown:outIdentity,resultIfCreated:resultPin,sourceFailed,sourceStats,progress,error:{name:String(error?.name??'Error').slice(0,80),message:String(error?.message??error).slice(0,1024),code:String(error?.code??'').slice(0,128),stack:String(error?.stack??'').slice(0,4096)},partialOutputUnaccepted:true,originalPayloadBodyQueries:0,metadataCandidateOnly:true,...falseFlags}
 const failurePin=saveNew(scope.controlNames.failure,JSON.stringify(failure)+'\n');syncWork();console.log(JSON.stringify({failure:failurePin,partialOutputUnaccepted:true}));throw error
}
