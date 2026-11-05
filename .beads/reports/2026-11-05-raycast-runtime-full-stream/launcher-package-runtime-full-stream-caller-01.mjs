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



assert.ok(cfg&&cfg.scope&&cfg.driver&&cfg.code&&cfg.review&&cfg.returned)
const began=process.hrtime.bigint(),cutoff=began+180000000000n
const fixedNode={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'}
const environment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'}
const workPin=directoryPin(work)
function deadline(){assert.ok(process.hrtime.bigint()<=cutoff,'OWN output caller deadline exceeded')}
function runtimeGuard(){assert.deepEqual(directoryPin(work),workPin);assert.equal(realpathSync(process.execPath),process.execPath);assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),fixedNode);assert.deepEqual({...process.env},environment)}
function deadlineGit(args){deadline();runtimeGuard();checkGitConfig();deadline();const remaining=cutoff-process.hrtime.bigint();assert.ok(remaining>0n);const timeout=Math.max(1,Math.min(30000,Number(remaining/1000000n)));const result=execFileSync('/usr/bin/git',[...gitBase,...args],{cwd:repo,env:gitEnvironment,maxBuffer:65536,timeout});deadline();checkGitConfig();runtimeGuard();deadline();return result}

function saveCallerAcceptance(name, content) {
 deadline();assert.ok(typeof name==='string'&&!name.includes('/')&&!name.includes('\n'))
 const bytes=Buffer.from(content),path=join(work,name)
 assert.ok(bytes.length<=65536);assert.throws(()=>lstatSync(path),{code:'ENOENT'})
 const pin=directoryPin(work);deadline();const fd=openSync(path,'wx',0o600),errors=[]
 let identity
 try {deadline();writeFileSync(fd,bytes);deadline();fsyncSync(fd);deadline();identity=full(fstatSync(fd,{bigint:true}))}catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length===1)throw errors[0];if(errors.length>1)throw new AggregateError(errors,'Create and close failed',{cause:errors[0]})
 deadline();const saved=checkedFile(path,65536);deadline();assert.ok(saved.content.equals(bytes));assert.deepEqual(saved.identity,identity)
 assert.deepEqual(directoryPin(work),pin);assert.equal(Number(saved.identity.mode)&0o777,0o600)
 return {name,path,bytes:saved.bytes,sha256:saved.sha256,identity:saved.identity}
}
function syncCallerWork(enforce=true){if(enforce)deadline();const id=full(lstatSync(work,{bigint:true})),fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[];try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),id);fsyncSync(fd)}catch(error){errors.push(error)}try{closeSync(fd)}catch(error){errors.push(error)}if(errors.length)throw new AggregateError(errors,'OWN caller WORK sync/close failed');assert.deepEqual(full(lstatSync(work,{bigint:true})),id);runtimeGuard();if(enforce)deadline()}

function own(pin,retain=true){deadline();runtimeGuard();assert.equal(dirname(pin.path),work);assert.equal(basename(pin.path),pin.name);assert.ok(Number.isSafeInteger(pin.bytes)&&pin.bytes>=0&&pin.bytes<=65536);deadline();const f=checkedFile(pin.path,65536,retain);deadline();assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f}
const scope=JSON.parse(own(cfg.scope).content),review=JSON.parse(own(cfg.review).content)
assert.equal(scope.schema,'runtime-full-own-stream-join-scope/v1');assert.deepEqual(review.scope,cfg.scope);assert.deepEqual(review.driver,cfg.driver);assert.deepEqual(review.code,cfg.code);assert.deepEqual(review.reviewReferences,['code simplification','security and hardening','performance optimization']);assert.equal(review.currentMaterialFindings,0);assert.equal(review.rootLiteralReviewPassed,true);assert.equal(review.independentStrongAllThreePassed,true);assert.equal(review.ownOutputVerificationGo,true);assert.equal(review.actualPackageOwnerGo,false);assert.deepEqual(Object.keys(review.controlRecordBounds).sort(),['acceptance','failure'].sort());for(const value of Object.values(review.controlRecordBounds))assert.ok(Number.isSafeInteger(value)&&value>0&&value<=65536)
own(cfg.code,false);own(cfg.driver,false);own(scope.modules.rowNormalizer,false)
assert.equal(cfg.returned.name,scope.controlNames.returned)
assert.equal(deadlineGit(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(deadlineGit(['status','--porcelain=v1','-z','--untracked-files=all']).length,0)
const returned=JSON.parse(own(cfg.returned).content)
assert.equal(returned.schema,'runtime-full-own-stream-join-return/v1');assert.deepEqual(returned.scope,cfg.scope);assert.deepEqual(returned.code,cfg.driver);assert.equal(returned.head,scope.head);assert.equal(returned.allExpectedOwnMetadataJoined,true);assert.equal(returned.callerAcceptancePending,true);assert.equal(returned.metadataCandidateOnly,true);assert.equal(returned.actualPackageOwnerGo,false);assert.equal(returned.wholeGoalComplete,false)
const root=returned.root
assert.ok(typeof root==='string'&&root.startsWith(join(work,scope.outputPrefix))&&root.length===join(work,scope.outputPrefix).length+6&&/^[A-Za-z0-9]{6}$/.test(root.slice(-6)))
assert.ok(Number.isSafeInteger(returned.ownFiles)&&returned.ownFiles>0&&returned.ownFiles<=scope.bounds.maxOwnFiles)
assert.ok(Number.isSafeInteger(returned.ownBytes)&&returned.ownBytes>=0&&returned.ownBytes<=scope.bounds.maxOwnBytes)
const seen=new Set(),seenNames=[],stats={files:0,bytes:0,catalogs:0,indexes:0,shards:0,events:0,wireBytes:0},wire=createHash('sha256')
let inputLocked=false
function rootGuard(){assert.equal(inputLocked,false);deadline();runtimeGuard();deadline();assert.equal(realpathSync(root),root);deadline();assert.deepEqual(full(lstatSync(root,{bigint:true})),returned.rootIdentity);deadline()}
function packet(pin,maximum){
 assert.equal(inputLocked,false)
 try{
  rootGuard();assert.ok(typeof pin.name==='string'&&pin.name.length<=80&&/^[a-z0-9-]+\.json$/.test(pin.name));assert.equal(pin.path,join(root,pin.name));assert.ok(Number.isSafeInteger(pin.bytes)&&pin.bytes>=0&&pin.bytes<=maximum&&maximum<=65536);assert.ok(!seen.has(pin.name)&&seen.size<returned.ownFiles)
  deadline();const f=checkedFile(pin.path,maximum,true);deadline();assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);rootGuard()
  seen.add(pin.name);seenNames.push(pin.name);stats.files++;stats.bytes+=pin.bytes;assert.ok(stats.bytes<=returned.ownBytes)
  return JSON.parse(new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(f.content))
 }catch(error){inputLocked=true;throw error}
}
function namesDigest(names){const h=createHash('sha256').update('[');for(let i=0;i<names.length;i++){if(i)h.update(',');h.update(JSON.stringify(names[i]))}return h.update(']').digest('hex')}
const countKeys=['entries','files','directories','symlinks','fileBytes'],identityKeys=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const counts={entries:0,files:0,directories:0,symlinks:0,fileBytes:0},groups=[0,1,null].map(runtimeRoot=>({runtimeRoot,entries:0,files:0,directories:0,symlinks:0,fileBytes:0}))
const frames=[],metadataWire=createHash('sha256'),metadataFold=createHash('sha256')
let closes=0,metadataRecords=0
function boundedCounts(target,expected,tag,bytes){const key=tag===0?'files':tag===1?'directories':'symlinks';assert.ok(target.entries<expected.entries&&target[key]<expected[key]&&bytes<=expected.fileBytes-target.fileBytes);target.entries++;target[key]++;target.fileBytes+=bytes}
function equalArray(actual,expected){assert.ok(Array.isArray(actual)&&Object.getPrototypeOf(actual)===Array.prototype&&actual.length===expected.length);assert.equal(JSON.stringify(actual),JSON.stringify(expected))}
function relativePath(row){assert.ok(row[2]===0||row[2]===1||row[2]===null);assert.ok(typeof row[3]==='string'&&row[3].length<=335);return row[2]===null?'.stage':'.stage/'+row[3]}
function checkEvent(row,planRuntimeRowCandidate){
 assert.ok(Array.isArray(row)&&Object.getPrototypeOf(row)===Array.prototype)
 const encoded=JSON.stringify(row)+'\n';assert.ok(Buffer.byteLength(encoded)<=scope.bounds.maxEventBytes);wire.update(encoded);stats.events++;stats.wireBytes+=Buffer.byteLength(encoded);assert.ok(stats.events<=scope.streams.logical.records&&stats.wireBytes<=scope.bounds.maxOutputWireBytes)
 if(row[0]===3){
  assert.equal(row.length,10);const f=frames.at(-1);assert.ok(f);equalArray(row.slice(1,6),[f.index,f.root,f.relative,f.childCount,f.nameBytes])
  const namesArray=f.namesArray.update(']').digest('hex'),namesLine=f.namesLine.digest('hex'),children=f.children.digest('hex')
  const summary={path:f.path,identity:f.identity,childCount:f.childCount,namesBytes:f.nameBytes,namesSha256:namesLine,metadataSha256:children},line=JSON.stringify(summary)+'\n'
  equalArray(row.slice(6),[namesArray,namesLine,children,hash(line)])
  metadataFold.update(line);metadataWire.update(JSON.stringify([1,f.index,f.path,f.childCount,f.nameBytes,namesArray,namesLine,children,hash(line)])+'\n');metadataRecords++;closes++;frames.pop();return
 }
 const tag=row[0];assert.ok(tag===0||tag===1||tag===2);assert.equal(row.length,tag===1?5:6);assert.equal(row[1],counts.entries)
 const path=relativePath(row),values=row[4];assert.ok(Array.isArray(values)&&values.length===7);const mode=Number(values[3])
 const logicalRow=tag===0?{path,bytes:Number(values[4]),sha256:row[5],mode}:tag===1?{path,directory:true,mode}:{path,symlink:row[5],mode}
 const request={record:{kind:'logical-row',stageRecordIndex:row[1],runtimeRoot:row[2],row:logicalRow},identityRecord:[0,row[1],...values]};if(tag===2)request.linkRecord=[2,row[1],row[5]]
 equalArray(row,planRuntimeRowCandidate(request))
 const identity=Object.fromEntries(identityKeys.map((key,index)=>[key,values[index]]))
 if(path==='.stage/dsh-runtime'||path==='.stage/node-runtime')assert.equal(tag,1)
 if(path==='.stage'){assert.equal(counts.entries,0);assert.equal(frames.length,0)}else{
  const p=frames.at(-1),slash=path.lastIndexOf('/'),name=path.slice(slash+1);assert.ok(p&&p.path===path.slice(0,slash));assert.ok(p.last===null||p.last<name);assert.ok(p.childCount<3508);const nameBytes=Buffer.byteLength(name);assert.ok(nameBytes<=56586-p.nameBytes)
  if(p.childCount)p.namesArray.update(',');p.namesArray.update(JSON.stringify(name));p.namesLine.update(JSON.stringify(name)+'\n');p.children.update(JSON.stringify({name,identity,symlink:tag===2?row[5]:undefined})+'\n');p.childCount++;p.nameBytes+=nameBytes;p.last=name
 }
 boundedCounts(counts,scope.expected.counts,tag,tag===0?logicalRow.bytes:0);const group=row[2]===null?2:row[2];boundedCounts(groups[group],scope.expected.groups[group],tag,tag===0?logicalRow.bytes:0)
 metadataWire.update(JSON.stringify(request.identityRecord)+'\n');metadataRecords++;if(tag===2){metadataWire.update(JSON.stringify(request.linkRecord)+'\n');metadataRecords++}
 if(tag===1){assert.ok(frames.length<18);frames.push({path,index:row[1],root:row[2],relative:row[3],identity,childCount:0,nameBytes:0,last:null,namesArray:createHash('sha256').update('['),namesLine:createHash('sha256'),children:createHash('sha256')})}
}
for(const name of['launcher-package-runtime-full-stream-caller-acceptance-01.json','launcher-package-runtime-full-stream-caller-failure-01.json'])assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
try{
 rootGuard();assert.equal(returned.result.name,'result.json');const result=packet(returned.result,65536)
 assert.equal(result.schema,'runtime-full-own-stream-join-result/v1');assert.equal(result.root,root);assert.deepEqual(result.scope,cfg.scope);assert.deepEqual(result.code,cfg.driver);assert.equal(result.allExpectedOwnMetadataJoined,true);assert.equal(result.unacceptedUntilCallerVerification,true);assert.equal(result.metadataCandidateOnly,true);assert.equal(result.actualPackageOwnerGo,false);assert.equal(result.wholeGoalComplete,false)
 for(const key of['dev','ino','uid','mode'])assert.equal(result.rootIdentityBeforeResult[key],returned.rootIdentity[key])
 assert.equal(result.inputManifest.name,'inputs.json');const inputs=packet(result.inputManifest,65536);assert.equal(inputs.schema,'runtime-full-own-stream-join-inputs/v1');assert.deepEqual(inputs.scope,cfg.scope);assert.deepEqual(inputs.code,cfg.driver);assert.deepEqual(inputs.expected,scope.expected);assert.deepEqual(inputs.modulePins,scope.modules);assert.equal(inputs.head,scope.head)
 assert.equal(result.summary.name,'summary.json');assert.deepEqual(result.summary,returned.summary);const summary=packet(result.summary,65536);assert.equal(summary.schema,'runtime-full-own-stream-join-summary/v1');assert.equal(summary.join.allExpectedOwnMetadataJoined,true);assert.deepEqual(summary.join.counts,scope.expected.counts);assert.deepEqual(summary.join.groups,scope.expected.groups);assert.deepEqual(result.sourceStats,returned.sourceStats);assert.deepEqual(summary.sourceStats,returned.sourceStats);assert.equal(summary.allIndexedOwnFilesReadOnce,true);assert.equal(summary.originalPayloadBodyQueries,0);for(const group of['metadata','logical']){const actual=returned.sourceStats[group],shape=scope.streams[group];assert.equal(actual.records,shape.records);assert.equal(actual.pages,shape.pages);assert.equal(actual.shards,shape.shards);assert.equal(actual.files,shape.pages+shape.shards+(group==='metadata'?3:4));assert.ok(Number.isSafeInteger(actual.bytes)&&actual.bytes>=0)}assert.equal(returned.sourceStats.metadata.bytes+returned.sourceStats.logical.bytes,scope.bounds.maxOutputWireBytes);for(const doc of[returned,result,inputs,summary])for(const key of['aliasesResolved','copyEligible','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(doc[key],false)
 assert.ok(Array.isArray(result.topCatalogs)&&result.topCatalogs.length>0&&result.topCatalogs.length<=11)
 own(scope.modules.rowNormalizer,false);const {planRuntimeRowCandidate}=await import(pathToFileURL(scope.modules.rowNormalizer.path).href);own(scope.modules.rowNormalizer,false)
 for(const catalogPin of result.topCatalogs){
  assert.equal(catalogPin.name,'plan-catalog-'+String(stats.catalogs).padStart(4,'0')+'.json');assert.equal(catalogPin.firstPageIndex,stats.indexes)
  const catalog=packet(catalogPin,32768);assert.equal(catalog.schema,'runtime-joined-candidate-index-catalog/v1');assert.equal(catalog.firstPageIndex,stats.indexes);assert.equal(catalog.provisionalUntilCallerAcceptance,true);assert.ok(Array.isArray(catalog.rows)&&catalog.rows.length>0&&catalog.rows.length<=32);assert.equal(catalog.rows.length,catalogPin.pages)
  for(const indexPin of catalog.rows){
   assert.equal(indexPin.name,'plan-index-'+String(stats.indexes).padStart(4,'0')+'.json');assert.equal(indexPin.firstShardIndex,stats.shards);assert.equal(indexPin.firstEventIndex,stats.events)
   const index=packet(indexPin,32768);assert.equal(index.schema,'runtime-joined-candidate-index/v1');assert.equal(index.firstShardIndex,stats.shards);assert.equal(index.provisionalUntilCallerAcceptance,true);assert.ok(Array.isArray(index.rows)&&index.rows.length>0&&index.rows.length<=24);assert.equal(index.rows.length,indexPin.shards);const before=stats.events
   for(const dataPin of index.rows){
    assert.equal(dataPin.name,'plan-'+String(stats.shards).padStart(4,'0')+'.json');assert.equal(dataPin.firstEventIndex,stats.events)
    const data=packet(dataPin,32768);assert.equal(data.schema,'runtime-joined-candidate-shard/v1');assert.equal(data.firstEventIndex,stats.events);assert.equal(data.provisionalUntilCallerAcceptance,true);assert.ok(Array.isArray(data.rows)&&data.rows.length>0);assert.equal(data.events,data.rows.length);assert.equal(data.events,dataPin.events)
    for(const row of data.rows){deadline();checkEvent(row,planRuntimeRowCandidate)}
    stats.shards++;assert.ok(stats.shards<=8192)
   }
   assert.equal(stats.events-before,indexPin.events);stats.indexes++;assert.ok(stats.indexes<=342)
  }
  stats.catalogs++;assert.ok(stats.catalogs<=11)
 }
 assert.equal(frames.length,0);assert.equal(closes,scope.expected.counts.directories);assert.equal(metadataRecords,scope.streams.metadata.records);assert.deepEqual(counts,scope.expected.counts);assert.deepEqual(groups,scope.expected.groups);assert.equal(stats.events,scope.streams.logical.records)
 const ownWireSha256=wire.digest('hex'),metadataWireSha256=metadataWire.digest('hex'),metadataSha256=metadataFold.digest('hex')
 assert.equal(metadataWireSha256,scope.expected.metadataWireSha256);assert.equal(metadataSha256,scope.expected.metadataSha256);assert.equal(ownWireSha256,result.output.wireSha256);assert.equal(ownWireSha256,summary.output.wireSha256);assert.equal(stats.wireBytes,result.output.wireBytes);assert.equal(stats.wireBytes,summary.output.wireBytes)
 for(const doc of[result.output,summary.output]){assert.equal(doc.events,stats.events);assert.equal(doc.dataShards,stats.shards);assert.equal(doc.indexPages,stats.indexes);assert.equal(doc.indexCatalogs,stats.catalogs)}
 assert.equal(stats.files,returned.ownFiles);assert.equal(stats.bytes,returned.ownBytes);assert.equal(result.ownFilesBeforeResult+1,stats.files);assert.equal(result.ownBytesBeforeResult+returned.result.bytes,stats.bytes)
 const names=seenNames.sort();rootGuard();deadline();assert.deepEqual(readdirSync(root).sort(),names);deadline();assert.equal(namesDigest(names),returned.exactNamesSha256);assert.equal(namesDigest(names.filter(name=>name!=='result.json')),result.namesBeforeResultSha256);rootGuard()
 for(const pin of[cfg.scope,cfg.driver,cfg.code,cfg.review,cfg.returned,scope.modules.rowNormalizer])own(pin,false)
 assert.equal(deadlineGit(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(deadlineGit(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);deadline()
 const acceptance={schema:'runtime-full-own-output-caller-acceptance/v1',scope:cfg.scope,review:cfg.review,driver:cfg.driver,code:cfg.code,returned:cfg.returned,root,rootIdentity:returned.rootIdentity,result:returned.result,counts,groups,stats,closes,metadataRecords,ownWireSha256,metadataWireSha256,metadataSha256,allNewOwnOutputFileBodiesAndFull7Verified:true,exactNamespaceVerified:true,indexAndEventContinuityVerified:true,independentDirectoryAndMetadataGlobalFoldsVerified:true,logicalWireReconstructionPerformed:false,originalSourceOrProducerOrTestsReplayed:false,originalRuntimePayloadBodyQueries:0,aliasResolutionPerformed:false,metadataCandidateOnly:true,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
 const receipt=saveCallerAcceptance('launcher-package-runtime-full-stream-caller-acceptance-01.json',JSON.stringify(acceptance)+'\n');deadline();syncCallerWork(true);deadline();console.log(JSON.stringify({receipt,...acceptance}))
}catch(error){
 inputLocked=true
 const failure={schema:'runtime-full-own-output-caller-failure/v1',scope:cfg.scope,review:cfg.review,driver:cfg.driver,code:cfg.code,returned:cfg.returned,root,stats,inputLocked:true,error:{name:String(error?.name??'Error').slice(0,80),message:String(error?.message??error).slice(0,1024),stack:String(error?.stack??'').slice(0,4096)},partialOutputUnaccepted:true,originalRuntimePayloadBodyQueries:0,actualPackageOwnerGo:false,wholeGoalComplete:false}
 const receipt=saveNew('launcher-package-runtime-full-stream-caller-failure-01.json',JSON.stringify(failure)+'\n');syncCallerWork(false);console.log(JSON.stringify({failure:receipt,partialOutputUnaccepted:true}));throw error
}
