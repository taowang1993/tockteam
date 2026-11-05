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



const startNs=process.hrtime.bigint(),cutoffNs=startNs+180000000000n
const env={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'}
const nodeIdentity={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'}
function deadline(){assert.ok(process.hrtime.bigint()<cutoffNs,'Alias data deadline exceeded')}
function runtimeGuard(){assert.deepEqual({...process.env},env);assert.equal(process.arch,'arm64');assert.equal(realpathSync(process.execPath),process.execPath);assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),nodeIdentity);assert.deepEqual(folderIdentity(),bootstrapFolder)}
function own(p,retain=true){deadline();runtimeGuard();assert.equal(dirname(p.path),work);assert.equal(basename(p.path),p.name);deadline();const f=checkedFile(p.path,65536,retain);deadline();assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
function remainingGit(args){deadline();runtimeGuard();checkGitConfig();const ms=Math.max(1,Math.min(30000,Number((cutoffNs-process.hrtime.bigint())/1000000n)));deadline();const bytes=execFileSync('/usr/bin/git',[...gitBase,...args],{cwd:repo,env:gitEnvironment,timeout:ms,maxBuffer:65536});deadline();checkGitConfig();runtimeGuard();return bytes}
function syncDirectory(path,identity,enforce=true){if(enforce)deadline();const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[];try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),identity);fsyncSync(fd)}catch(e){errors.push(e)}try{closeSync(fd)}catch(e){errors.push(e)}if(errors.length)throw new AggregateError(errors,'Owned directory sync/close failed');assert.deepEqual(full(lstatSync(path,{bigint:true})),identity);if(enforce)deadline()}
function namesDigest(names){const h=createHash('sha256').update('[');for(let i=0;i<names.length;i++){if(i)h.update(',');h.update(JSON.stringify(names[i]))}return h.update(']').digest('hex')}
const scope=JSON.parse(own(cfg.scope).content),review=JSON.parse(own(cfg.review).content),envelope=JSON.parse(own(cfg.envelope).content)
assert.equal(scope.schema,'runtime-alias-data-resolution-scope/v1');assert.equal(scope.lifecycle.deadlineMs,180000)
assert.deepEqual(review.scope,cfg.scope);assert.deepEqual(review.code,cfg.code);assert.deepEqual(review.envelope,cfg.envelope)
assert.deepEqual(review.reviewReferences,['code simplification','security and hardening','performance optimization']);assert.equal(review.currentMaterialFindings,0);assert.equal(review.rootLiteralReviewPassed,true);assert.equal(review.independentStrongAllThreePassed,true);assert.equal(review.ownMetadataAliasResolutionGo,true);assert.equal(review.actualPackageOwnerGo,false)
assert.deepEqual(Object.keys(review.controlRecordBounds).sort(),['started','inputs','summary','result','returned','failure'].sort());for(const n of Object.values(review.controlRecordBounds))assert.ok(Number.isSafeInteger(n)&&n>0&&n<=65536)
assert.deepEqual(envelope.scope,cfg.scope);assert.deepEqual(envelope.driver,cfg.code);assert.deepEqual(envelope.driverControlBounds,review.controlRecordBounds);assert.equal(envelope.allDriverRecordsBoundedBeforeEffects,true);assert.equal(envelope.fullOuterRowBoundedBeforeEffects,true);assert.equal(envelope.aggregateCostModelBoundedBeforeEffects,true)
own(cfg.code,false);own(scope.modules.aliasResolver,false);own(scope.modules.rowNormalizer,false);own(scope.modules.controlHeaders,false)
const accepted=JSON.parse(own(scope.source.returned).content),acceptedCaller=JSON.parse(own(scope.source.callerAcceptance).content)
assert.equal(accepted.schema,'runtime-full-own-stream-join-return/v1');assert.equal(acceptedCaller.schema,'runtime-full-own-output-caller-acceptance/v1')
assert.deepEqual(acceptedCaller.returned,scope.source.returned);assert.deepEqual(accepted.rootIdentity,scope.source.rootIdentity);assert.deepEqual(acceptedCaller.rootIdentity,scope.source.rootIdentity)
assert.equal(accepted.root,scope.source.root);assert.equal(acceptedCaller.root,scope.source.root);assert.equal(accepted.allExpectedOwnMetadataJoined,true);assert.equal(acceptedCaller.allNewOwnOutputFileBodiesAndFull7Verified,true);assert.equal(acceptedCaller.exactNamespaceVerified,true);assert.equal(acceptedCaller.ownWireSha256,scope.source.wireSha256)
assert.deepEqual(acceptedCaller.counts,scope.source.counts);assert.deepEqual(acceptedCaller.groups,scope.source.groups);assert.equal(accepted.ownFiles,scope.source.files);assert.equal(accepted.ownBytes,scope.source.bytes);assert.equal(accepted.exactNamesSha256,scope.source.exactNamesSha256)
for(const value of[accepted,acceptedCaller]){assert.equal(value.metadataCandidateOnly,true);assert.equal(value.copyEligible,false);assert.equal(value.packageExecutionAdmitted,false);assert.equal(value.actualPackageOwnerGo,false);assert.equal(value.wholeGoalComplete,false)}
assert.equal(remainingGit(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(remainingGit(['symbolic-ref','--short','HEAD']).toString().trim(),'main');assert.equal(remainingGit(['status','--porcelain=v1','-z','--untracked-files=all']).length,0)
for(const name of[scope.controlNames.started,scope.controlNames.returned,scope.controlNames.failure])assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
const falseFlags={metadataCandidateOnly:true,currentStageTreeAuthenticated:false,sourcePayloadProvenanceAttested:false,physicalAliasesVerified:false,physicalClosureAdmitted:false,destinationInventoryAdmitted:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
let started=null,root=null,outputFolder=null,lastRootIdentity=null,resultPin=null,sourceLocked=false
const sourcePasses=[],ops={sourcePacketReads:0,sourcePacketBytes:0,decodedEvents:0,normalizedEntries:0,resolverCalls:0,resolutionSteps:0,resolutionExpansions:0,outputFileWritesAndReadbacks:0}
const out={files:0,bytes:0,records:0,wireBytes:0,shards:0,indexes:0,catalogs:0},ownNames=[],ownNameSet=new Set(),sourceRoot=scope.source.root
function sourceGuard(){assert.equal(sourceLocked,false);deadline();runtimeGuard();deadline();assert.equal(realpathSync(sourceRoot),sourceRoot);deadline();assert.deepEqual(full(lstatSync(sourceRoot,{bigint:true})),scope.source.rootIdentity);deadline()}
function outputGuard(){deadline();runtimeGuard();assert.ok(root);assert.equal(realpathSync(root),root);assert.deepEqual(directoryPin(root),outputFolder);assert.deepEqual(full(lstatSync(root,{bigint:true})),lastRootIdentity);deadline()}
function controlled(name,body,key,enforce=true){if(enforce)deadline();const text=JSON.stringify(body)+'\n';assert.ok(Buffer.byteLength(text)<=review.controlRecordBounds[key]);const pin=saveNew(name,text);if(enforce)deadline();return pin}
function saveOutput(name,body,maximum=32768){outputGuard();assert.ok(/^[a-z0-9-]+\.json$/.test(name)&&name.length<=80);assert.ok(!ownNameSet.has(name));const bytes=Buffer.from(JSON.stringify(body)+'\n');assert.ok(bytes.length<=maximum&&maximum<=65536);assert.ok(out.files<scope.outputBudget.maxOwnFiles&&bytes.length<=scope.outputBudget.maxOwnBytes-out.bytes);assert.ok(ops.outputFileWritesAndReadbacks<scope.costModel.maximumOutputFileWritesAndReadbacks)
 const path=join(root,name);assert.throws(()=>lstatSync(path),{code:'ENOENT'});const fd=openSync(path,'wx',0o600),errors=[];let identity
 try{writeFileSync(fd,bytes);fsyncSync(fd);identity=full(fstatSync(fd,{bigint:true}))}catch(e){errors.push(e)}try{closeSync(fd)}catch(e){errors.push(e)}if(errors.length)throw new AggregateError(errors,'Output file write/close failed')
 lastRootIdentity=full(lstatSync(root,{bigint:true}));deadline();const f=checkedFile(path,65536,true);deadline();assert.equal(f.bytes,bytes.length);assert.equal(f.sha256,hash(bytes));assert.deepEqual(f.identity,identity);assert.ok(f.content.equals(bytes));assert.equal(Number(f.identity.mode)&0o777,0o600);outputGuard()
 ownNames.push(name);ownNameSet.add(name);out.files++;out.bytes+=bytes.length;ops.outputFileWritesAndReadbacks++
 assert.ok(Buffer.byteLength(JSON.stringify(ownNames))<=scope.outputBudget.maxOwnNameBytes)
 return{name,path,bytes:f.bytes,sha256:f.sha256,identity:f.identity}
}
function entryRoot(relative){if(relative==='dsh-runtime'||relative.startsWith('dsh-runtime/'))return 0;if(relative==='node-runtime'||relative.startsWith('node-runtime/'))return 1;throw Error('Unselected terminal path')}
function checkOrdinal(index,runtimeRoot){assert.ok(Number.isSafeInteger(index)&&index>=0&&index<scope.source.counts.entries);const span=scope.decoding.rootEntrySpans.find(s=>s.runtimeRoot===runtimeRoot);assert.ok(span&&index>=span.first&&index<=span.last)}
function* stream(pass,normalize,validateControls){assert.equal(sourceLocked,false);assert.ok(pass===0||pass===1);const seen=new Set(),names=[],stats={pass:pass+1,files:0,bytes:0,catalogs:0,indexes:0,shards:0,events:0,wireBytes:0,entries:0,fileEntries:0,directories:0,aliases:0,closes:0,declaredFileBytes:0},wire=createHash('sha256');let complete=false
 function packet(p,maximum){assert.equal(sourceLocked,false);try{sourceGuard();assert.ok(typeof p.name==='string'&&p.name.length<=80&&/^[a-z0-9-]+\.json$/.test(p.name));assert.equal(p.path,join(sourceRoot,p.name));assert.ok(Number.isSafeInteger(p.bytes)&&p.bytes>=0&&p.bytes<=maximum&&maximum<=65536);assert.ok(!seen.has(p.name)&&seen.size<scope.source.files);assert.ok(ops.sourcePacketReads<scope.inputBudget.totalFiles&&p.bytes<=scope.inputBudget.totalBytes-ops.sourcePacketBytes);deadline();const f=checkedFile(p.path,maximum,true);deadline();assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);sourceGuard();const text=new TextDecoder('utf8',{fatal:true,ignoreBOM:true}).decode(f.content),body=JSON.parse(text);assert.equal(JSON.stringify(body)+'\n',text);seen.add(p.name);names.push(p.name);stats.files++;stats.bytes+=p.bytes;ops.sourcePacketReads++;ops.sourcePacketBytes+=p.bytes;assert.ok(stats.bytes<=scope.source.bytes&&Buffer.byteLength(JSON.stringify(names))<=scope.inputBudget.maxSourceNameBytesPerPass);return body}catch(e){sourceLocked=true;throw e}}
 try{
  const result=packet(scope.source.result,65536),summary=packet(scope.source.summary,65536),inputs=packet(scope.source.inputs,65536)
  assert.deepEqual(result.scope,accepted.scope);assert.deepEqual(result.code,accepted.code);assert.deepEqual(inputs.scope,accepted.scope);assert.deepEqual(inputs.code,accepted.code);assert.equal(validateControls({scope,result,summary,inputs}),true)
  for(const cpin of result.topCatalogs){assert.equal(cpin.name,'plan-catalog-'+String(stats.catalogs).padStart(4,'0')+'.json');assert.equal(cpin.firstPageIndex,stats.indexes);const catalog=packet(cpin,32768);assert.equal(catalog.schema,'runtime-joined-candidate-index-catalog/v1');assert.equal(catalog.firstPageIndex,stats.indexes);assert.equal(catalog.provisionalUntilCallerAcceptance,true);assert.ok(Array.isArray(catalog.rows)&&catalog.rows.length>0&&catalog.rows.length<=32);assert.equal(catalog.rows.length,cpin.pages)
   for(const ipin of catalog.rows){assert.equal(ipin.name,'plan-index-'+String(stats.indexes).padStart(4,'0')+'.json');assert.equal(ipin.firstShardIndex,stats.shards);assert.equal(ipin.firstEventIndex,stats.events);const index=packet(ipin,32768);assert.equal(index.schema,'runtime-joined-candidate-index/v1');assert.equal(index.firstShardIndex,stats.shards);assert.equal(index.provisionalUntilCallerAcceptance,true);assert.ok(Array.isArray(index.rows)&&index.rows.length>0&&index.rows.length<=24);assert.equal(index.rows.length,ipin.shards);const before=stats.events
    for(const pin of index.rows){assert.equal(pin.name,'plan-'+String(stats.shards).padStart(4,'0')+'.json');assert.equal(pin.firstEventIndex,stats.events);const data=packet(pin,32768);assert.equal(data.schema,'runtime-joined-candidate-shard/v1');assert.equal(data.firstEventIndex,stats.events);assert.equal(data.provisionalUntilCallerAcceptance,true);assert.ok(Array.isArray(data.rows)&&data.rows.length>0&&data.rows.length<=4096);assert.equal(data.events,data.rows.length);assert.equal(data.events,pin.events)
     for(const row of data.rows){deadline();assert.ok(Array.isArray(row));const line=JSON.stringify(row)+'\n',lineBytes=Buffer.byteLength(line);assert.ok(lineBytes<=4096);wire.update(line);stats.events++;stats.wireBytes+=lineBytes;ops.decodedEvents++;assert.ok(stats.events<=scope.source.events&&stats.wireBytes<=scope.source.wireBytes&&ops.decodedEvents<=scope.costModel.maximumDecodedEvents)
      if(row[0]===3){assert.equal(row.length,10);assert.ok(Number.isSafeInteger(row[1])&&row[1]>=0&&row[1]<stats.entries);assert.ok(row[2]===0||row[2]===1||row[2]===null);checkOrdinal(row[1],row[2]);assert.ok(typeof row[3]==='string'&&Buffer.byteLength(row[3])<=335);if(row[2]===null)assert.equal(row[3],'');else assert.equal(entryRoot(row[3]),row[2]);assert.ok(Number.isSafeInteger(row[4])&&row[4]>=0&&row[4]<=3508);assert.ok(Number.isSafeInteger(row[5])&&row[5]>=0&&row[5]<=56586);for(const digest of row.slice(6))assert.ok(typeof digest==='string'&&/^[a-f0-9]{64}$/.test(digest));stats.closes++;assert.ok(stats.closes<=scope.source.counts.directories)}
      else{const tag=row[0];assert.ok(tag===0||tag===1||tag===2);assert.equal(row.length,tag===1?5:6);assert.equal(row[1],stats.entries);assert.ok(row[2]===0||row[2]===1||row[2]===null);checkOrdinal(row[1],row[2]);const relative=row[3],id=row[4];assert.ok(typeof relative==='string'&&Array.isArray(id)&&id.length===7);const path=row[2]===null?'.stage':'.stage/'+relative,mode=Number(id[3]),logicalRow=tag===0?{path,bytes:Number(id[4]),sha256:row[5],mode}:tag===1?{path,directory:true,mode}:{path,symlink:row[5],mode},request={record:{kind:'logical-row',stageRecordIndex:row[1],runtimeRoot:row[2],row:logicalRow},identityRecord:[0,row[1],...id]};if(tag===2)request.linkRecord=[2,row[1],row[5]];assert.equal(JSON.stringify(normalize(request)),JSON.stringify(row));if(row[2]===null){assert.equal(tag,1);assert.equal(relative,'');assert.equal(row[1],0)}else assert.equal(entryRoot(relative),row[2]);stats.entries++;ops.normalizedEntries++;assert.ok(ops.normalizedEntries<=scope.costModel.maximumNormalizedEntries);if(tag===0){stats.fileEntries++;stats.declaredFileBytes+=Number(id[4]);assert.ok(stats.declaredFileBytes<=scope.source.counts.fileBytes)}else if(tag===1)stats.directories++;else stats.aliases++}
      yield row
     }stats.shards++;assert.ok(stats.shards<=scope.source.shards)
    }assert.equal(stats.events-before,ipin.events);stats.indexes++;assert.ok(stats.indexes<=scope.source.indexes)
   }stats.catalogs++;assert.ok(stats.catalogs<=scope.source.catalogs)
  }
  assert.equal(stats.files,scope.source.files);assert.equal(stats.bytes,scope.source.bytes);assert.equal(stats.events,scope.source.events);assert.equal(stats.wireBytes,scope.source.wireBytes);assert.equal(wire.digest('hex'),scope.source.wireSha256);assert.equal(stats.entries,scope.source.counts.entries);assert.equal(stats.fileEntries,scope.source.counts.files);assert.equal(stats.directories,scope.source.counts.directories);assert.equal(stats.aliases,scope.source.counts.symlinks);assert.equal(stats.closes,scope.source.counts.directories);assert.equal(stats.declaredFileBytes,scope.source.counts.fileBytes);assert.equal(stats.shards,scope.source.shards);assert.equal(stats.indexes,scope.source.indexes);assert.equal(stats.catalogs,scope.source.catalogs);sourceGuard();const sorted=names.sort();deadline();assert.deepEqual(readdirSync(sourceRoot).sort(),sorted);deadline();assert.equal(namesDigest(sorted),scope.source.exactNamesSha256);sourceGuard();stats.complete=true;sourcePasses.push(stats);complete=true
 }finally{if(!complete)sourceLocked=true}
}
try{
 started=controlled(scope.controlNames.started,{schema:'runtime-alias-data-started/v1',head:scope.head,scope:cfg.scope,code:cfg.code,review:cfg.review,envelope:cfg.envelope,ownMetadataOnly:true,...falseFlags},'started');syncDirectory(work,full(lstatSync(work,{bigint:true})))
 deadline();const{mkdtempSync}=await import('node:fs');root=mkdtempSync(join(work,scope.outputBudget.rootPrefix));lastRootIdentity=full(lstatSync(root,{bigint:true}));outputFolder=directoryPin(root);assert.equal(Number(lastRootIdentity.mode)&0o777,0o700);outputGuard()
 const inputs=saveOutput('inputs.json',{schema:'runtime-alias-data-inputs/v1',head:scope.head,scope:cfg.scope,code:cfg.code,review:cfg.review,envelope:cfg.envelope,started,source:scope.source,modules:scope.modules,inputBudget:scope.inputBudget,outputBudget:scope.outputBudget,...falseFlags},65536)
 own(scope.modules.aliasResolver,false);own(scope.modules.rowNormalizer,false);own(scope.modules.controlHeaders,false);deadline();const{createRuntimeAliasResolver}=await import(pathToFileURL(scope.modules.aliasResolver.path).href);const{planRuntimeRowCandidate}=await import(pathToFileURL(scope.modules.rowNormalizer.path).href);const{assertRuntimeJoinedControlHeaders}=await import(pathToFileURL(scope.modules.controlHeaders.path).href);deadline();own(scope.modules.aliasResolver,false);own(scope.modules.rowNormalizer,false);own(scope.modules.controlHeaders,false)
 let resolver=createRuntimeAliasResolver({expected:{directories:scope.graphBudget.directories,aliases:scope.graphBudget.aliases}});const sourceAliases=new Map()
 for(const row of stream(0,planRuntimeRowCandidate,assertRuntimeJoinedControlHeaders)){if(row[0]===1)resolver.addDirectory(row[3]);else if(row[0]===2){resolver.addAlias(row[3],row[5]);assert.ok(sourceAliases.size<scope.graphBudget.aliases);sourceAliases.set(row[3],{index:row[1],runtimeRoot:row[2],identity:[...row[4]],literal:row[5]})}}
 resolver.seal();const rows=[],requests=new Map(),found=new Map(),unresolvedReasons=Object.create(null);let pureSummary,unresolvedAliases=0,retainedRowBytes=0
 for(;;){deadline();const record=resolver.next();deadline();if(record===null)break;ops.resolverCalls++;ops.resolutionSteps+=record.steps;ops.resolutionExpansions+=record.expansions;assert.ok(ops.resolverCalls<=scope.costModel.maximumResolverCalls&&ops.resolutionSteps<=scope.costModel.maximumResolutionSteps&&ops.resolutionExpansions<=scope.costModel.maximumResolutionExpansions);const source=sourceAliases.get(record.path);assert.ok(source);assert.equal(source.literal,record.literalTarget);assert.equal(entryRoot(record.path),source.runtimeRoot);checkOrdinal(source.index,source.runtimeRoot);const row=[source.index,source.runtimeRoot,source.identity,record,null];retainedRowBytes+=Buffer.byteLength(JSON.stringify(row)+'\n');assert.ok(retainedRowBytes<=scope.outputBudget.wireBytes);rows.push(row)
  if(record.kind==='unresolved'){unresolvedAliases++;unresolvedReasons[record.reason]=(unresolvedReasons[record.reason]??0)+1}else{assert.ok(record.kind==='directory'||record.kind==='file-candidate');const target=record.resolvedPath,kind=record.kind==='directory'?'directory':'file';entryRoot(target);if(requests.has(target))assert.equal(requests.get(target),kind);else{assert.ok(requests.size<scope.graphBudget.maxTerminalRequests);requests.set(target,kind)}}
 }pureSummary=resolver.finish();resolver=null;sourceAliases.clear();assert.equal(rows.length,scope.graphBudget.aliases)
 if(requests.size>0)for(const row of stream(1,planRuntimeRowCandidate,assertRuntimeJoinedControlHeaders)){if(row[0]!==3&&requests.has(row[3])){const kind=row[0]===0?'file':row[0]===1?'directory':'alias';assert.equal(kind,requests.get(row[3]));assert.ok(!found.has(row[3]));found.set(row[3],[kind,row[1],row[2],[...row[4]],kind==='file'?row[5]:null])}}
 let missingTerminalAliases=0;const missingPaths=new Set();for(const row of rows){const record=row[3];if(record.kind!=='unresolved'){const terminal=found.get(record.resolvedPath);if(terminal){assert.equal(entryRoot(record.resolvedPath),terminal[2]);checkOrdinal(terminal[1],terminal[2]);row[4]=terminal}else{missingTerminalAliases++;missingPaths.add(record.resolvedPath)}}}
 const allAliasTargetsResolvedInAcceptedMetadata=unresolvedAliases===0&&missingTerminalAliases===0,wire=createHash('sha256'),topCatalogs=[];let batch=[],batchWireBytes=0,indexRefs=[],catalogRefs=[]
 function flushCatalog(){if(!catalogRefs.length)return;assert.ok(out.catalogs<scope.outputBudget.maxCatalogs);const firstPageIndex=out.indexes-catalogRefs.length,pin=saveOutput('alias-catalog-'+String(out.catalogs).padStart(4,'0')+'.json',{schema:'runtime-alias-data-index-catalog/v1',firstPageIndex,rows:catalogRefs,provisionalUntilCallerAcceptance:true});topCatalogs.push({...pin,firstPageIndex,pages:catalogRefs.length});out.catalogs++;catalogRefs=[]}
 function flushIndex(){if(!indexRefs.length)return;assert.ok(out.indexes<scope.outputBudget.maxIndexPages);const firstShardIndex=out.shards-indexRefs.length,firstRecordIndex=indexRefs[0].firstRecordIndex,records=indexRefs.reduce((n,p)=>n+p.records,0),pin=saveOutput('alias-index-'+String(out.indexes).padStart(4,'0')+'.json',{schema:'runtime-alias-data-index/v1',firstShardIndex,rows:indexRefs,provisionalUntilCallerAcceptance:true});catalogRefs.push({...pin,firstShardIndex,shards:indexRefs.length,firstRecordIndex,records});out.indexes++;indexRefs=[];if(catalogRefs.length===scope.outputBudget.catalogRefs)flushCatalog()}
 function flushData(){if(!batch.length)return;assert.ok(out.shards<scope.outputBudget.maxShards);const firstRecordIndex=out.records-batch.length,pin=saveOutput('alias-'+String(out.shards).padStart(4,'0')+'.json',{schema:'runtime-alias-data-shard/v1',firstRecordIndex,records:batch.length,rows:batch,provisionalUntilCallerAcceptance:true});indexRefs.push({...pin,firstRecordIndex,records:batch.length});out.shards++;batch=[];batchWireBytes=0;if(indexRefs.length===scope.outputBudget.indexRefs)flushIndex()}
 for(const row of rows){deadline();const line=JSON.stringify(row)+'\n',bytes=Buffer.byteLength(line);assert.ok(bytes<=scope.outputBudget.recordBytes);if(batch.length&&batchWireBytes+bytes>scope.outputBudget.shardBytes-scope.outputBudget.shardWrapperBytes)flushData();batch.push(row);batchWireBytes+=bytes;wire.update(line);out.records++;out.wireBytes+=bytes;assert.ok(out.records<=scope.outputBudget.records&&out.wireBytes<=scope.outputBudget.wireBytes)}
 flushData();flushIndex();flushCatalog();assert.equal(out.records,scope.graphBudget.aliases)
 const resolution={aliases:rows.length,unresolvedAliases,unresolvedReasons,terminalRequests:requests.size,terminalMembersFound:found.size,missingTerminalPaths:missingPaths.size,missingTerminalAliases,allAliasTargetsResolvedInAcceptedMetadata,pureSummary,aliasSemanticsIndependentlyRecomputed:false,logicalEntryIndexOriginalSourceAssociationIndependentlyRecomputed:false}
 const output={records:out.records,wireBytes:out.wireBytes,wireSha256:wire.digest('hex'),dataShards:out.shards,indexPages:out.indexes,indexCatalogs:out.catalogs}
 const summaryBody={schema:'runtime-alias-data-summary/v1',head:scope.head,resolution,sourcePasses,operations:ops,operationsSnapshot:'before-summary-control-write',output,originalRuntimePayloadBodyQueries:0,...falseFlags};assert.ok(Buffer.byteLength(JSON.stringify(summaryBody)+'\n')<=review.controlRecordBounds.summary);const summary=saveOutput('summary.json',summaryBody,65536)
 own(cfg.code,false);own(scope.modules.aliasResolver,false);own(scope.modules.rowNormalizer,false);own(scope.modules.controlHeaders,false);assert.equal(remainingGit(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(remainingGit(['symbolic-ref','--short','HEAD']).toString().trim(),'main');assert.equal(remainingGit(['status','--porcelain=v1','-z','--untracked-files=all']).length,0)
 const resultBody={schema:'runtime-alias-data-result/v1',head:scope.head,scope:cfg.scope,code:cfg.code,root,rootIdentityBeforeResult:lastRootIdentity,inputs,summary,topCatalogs,resolution,sourcePasses,operations:ops,operationsSnapshot:'before-result-control-write',output,ownFilesBeforeResult:out.files,ownBytesBeforeResult:out.bytes,namesBeforeResultSha256:namesDigest([...ownNames].sort()),unacceptedUntilCallerVerification:true,...falseFlags};assert.ok(Buffer.byteLength(JSON.stringify(resultBody)+'\n')<=review.controlRecordBounds.result);resultPin=saveOutput('result.json',resultBody,65536)
 outputGuard();syncDirectory(root,lastRootIdentity);assert.deepEqual(readdirSync(root).sort(),[...ownNames].sort());outputGuard()
 const returned=controlled(scope.controlNames.returned,{schema:'runtime-alias-data-return/v1',head:scope.head,scope:cfg.scope,code:cfg.code,started,root,rootIdentity:lastRootIdentity,result:resultPin,summary,ownFiles:out.files,ownBytes:out.bytes,exactNamesSha256:namesDigest([...ownNames].sort()),records:out.records,allAliasTargetsResolvedInAcceptedMetadata,callerAcceptancePending:true,originalRuntimePayloadBodyQueries:0,...falseFlags},'returned');syncDirectory(work,full(lstatSync(work,{bigint:true})));deadline();console.log(JSON.stringify({receipt:returned,root,rootIdentity:lastRootIdentity,result:resultPin,summary,ownFiles:out.files,ownBytes:out.bytes,records:out.records,allAliasTargetsResolvedInAcceptedMetadata,...falseFlags}))
}catch(error){sourceLocked=true;const failure=controlled(scope.controlNames.failure,{schema:'runtime-alias-data-failure/v1',head:scope.head,scope:cfg.scope,code:cfg.code,started,root,rootIdentityLastKnown:lastRootIdentity,resultIfCreated:resultPin,sourceReadLocked:true,sourcePasses,operations:ops,outputProgress:out,error:{name:String(error.name).slice(0,80),message:String(error.message).slice(0,2048),code:error.code===undefined?null:String(error.code).slice(0,128)},partialOutputUnaccepted:true,originalRuntimePayloadBodyQueries:0,...falseFlags},'failure',false);syncDirectory(work,full(lstatSync(work,{bigint:true})),false);console.log(JSON.stringify({failure,partialOutputUnaccepted:true,...falseFlags}));throw error}
