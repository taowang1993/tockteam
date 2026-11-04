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



function check(pin,retain=true){assert.ok(pin&&Number.isSafeInteger(pin.bytes)&&pin.bytes>0&&pin.bytes<=65536);const f=checkedFile(pin.path,65536,retain);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f;}
const read=pin=>JSON.parse(check(pin).content),fields=['dev','ino','uid','mode','size','mtimeNs','ctimeNs'];
function runtimeGuard(){assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),cfg.nodeIdentity);assert.equal(realpathSync(process.execPath),process.execPath);assert.equal(process.arch,'arm64');assert.deepEqual({...process.env},{HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'});}
function syntaxCheck(pin,source){const s=read(pin);assert.deepEqual(s.source,source);assert.equal(s.status,0);assert.equal(s.signal,null);assert.equal(s.error,null);assert.equal(s.syntaxOnly,true);assert.equal(s.sourceNotEvaluated,true);assert.equal(s.stdout,'');assert.equal(s.stderr,'');}
runtimeGuard();check(cfg.harness,false);syntaxCheck(cfg.syntax,cfg.code);syntaxCheck(cfg.harnessSyntax,cfg.harness);const scope=read(cfg.scope),code=check(cfg.code).content.toString('utf8');assert.equal(scope.head,cfg.head);const D=Object.fromEntries(Object.entries(scope.inputs).map(([key,pin])=>[key,read(pin)]));for(const pin of scope.modulePins)check(pin,false);
assert.equal(git(['rev-parse','HEAD']).toString().trim(),cfg.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
const {spawnSync}=await import('node:child_process'),started=new Date().toISOString(),actual=spawnSync(process.execPath,['--input-type=module'],{cwd:work,env:{HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'},input:'const launchCfg='+JSON.stringify({scope:cfg.scope,code:cfg.code})+';\n'+code,encoding:'utf8',timeout:scope.limits.outerDeadlineMs,maxBuffer:16384,killSignal:'SIGTERM'}),ended=new Date().toISOString();
assert.deepEqual(folderIdentity(),bootstrapFolder);const outer=saveNew('launcher-package-runtime-current-metadata-outer-raw-01.json',JSON.stringify({schema:'runtime-current-metadata-outer-raw/v1',started,ended,head:cfg.head,harness:cfg.harness,scope:cfg.scope,code:cfg.code,syntax:cfg.syntax,harnessSyntax:cfg.harnessSyntax,status:actual.status,signal:actual.signal,error:actual.error?{name:actual.error.name,message:actual.error.message,code:actual.error.code??null}:null,stdout:actual.stdout??'',stderr:actual.stderr??'',terminal:true,savedBeforeOutcomeAssertions:true,noAutomaticRetry:true})+'\n');console.log(JSON.stringify({outer}));
assert.equal(actual.status,0);assert.equal(actual.signal,null);assert.equal(actual.error,undefined);assert.equal(actual.stderr,'');const child=JSON.parse(actual.stdout.trim());assert.equal(child.success,true);assert.equal(child.actualPackageOwnerGo,false);assert.equal(child.sourcePayloadContentsVerified,false);assert.equal(child.metadataSha256,scope.expected.legacyMetadataSha256);assert.equal(child.records,351953);
const root=child.root,rootIdentity=child.rootIdentityAfterResultCreate;assert.equal(dirname(root),work);assert.ok(basename(root).startsWith(scope.outputs.prefix));assert.equal(realpathSync(root),root);assert.deepEqual(full(lstatSync(root,{bigint:true})),rootIdentity);assert.equal(rootIdentity.uid,String(process.getuid()));assert.equal(Number(rootIdentity.mode)&0o777,0o700);
const raw=read(child.raw);assert.equal(dirname(child.raw.path),root);assert.equal(raw.success,true);assert.equal(raw.terminalPendingCaller,true);assert.equal(raw.root,root);assert.equal(raw.head,cfg.head);assert.deepEqual(raw.scope,cfg.scope);assert.deepEqual(raw.code,cfg.code);for(const key of ['dev','ino','uid','mode'])assert.equal(raw.rootIdentityBeforeResultCreate[key],rootIdentity[key]);
assert.equal(raw.metadataSha256,scope.expected.legacyMetadataSha256);assert.equal(raw.inputPasses,2);assert.equal(raw.currentSelectedRuntimeMetadataObservationComplete,true);assert.equal(raw.sourceLiveDirectories,0);assert.equal(raw.sourceState.failed,false);assert.equal(raw.sourceState.directoryOpens,40739);assert.equal(raw.sourceState.directoryCloses,40739);assert.equal(raw.sourceState.directoryEofReads,40739);assert.equal(raw.sourceState.directoryReadCalls,333121);assert.equal(raw.sourceState.readLinkCalls,18831);assert.equal(raw.sourceState.payloadOpenReadHashCalls,0);assert.deepEqual(raw.sourceState.closeErrors,[]);assert.ok(raw.sourceState.portCalls<=scope.limits.maxSourcePortCalls);assert.equal(raw.dataShards,child.dataShards);assert.equal(raw.indexPins.length,child.indexPages);assert.ok(raw.dataShards<=4096&&raw.indexPins.length<=86);
const input=read(raw.inputPin);assert.deepEqual(input.scope,cfg.scope);assert.deepEqual(input.code,cfg.code);assert.deepEqual(input.inputs,scope.inputs);assert.deepEqual(input.modulePins,scope.modulePins);assert.deepEqual(input.knownDirectories,D.authority.knownDirectories);assert.deepEqual(input.knownFiles,D.authority.knownFiles);assert.equal(input.shapeRecords,40739);assert.equal(input.shapeEncodedBytes,12686203);
const ownPins=[child.raw,raw.inputPin,raw.summaryPin,...raw.indexPins],names=new Set(ownPins.map(p=>p.name)),shards=[];assert.equal(names.size,ownPins.length);let shardCount=0;
for(const indexPin of raw.indexPins){assert.equal(dirname(indexPin.path),root);assert.ok(indexPin.bytes<=32768);const index=read(indexPin);assert.equal(index.schema,'runtime-current-metadata-index/v1');assert.equal(index.firstShardIndex,shardCount);assert.ok(index.rows.length>=1&&index.rows.length<=48);for(const pin of index.rows){assert.equal(dirname(pin.path),root);assert.equal(basename(pin.path),pin.name);assert.ok(pin.bytes<=32768&&!names.has(pin.name));names.add(pin.name);ownPins.push(pin);shards.push(pin);shardCount++;}}
assert.equal(shardCount,raw.dataShards);assert.equal(ownPins.length,child.metadataFiles);assert.equal(ownPins.length,raw.ownedFilesBeforeResult+1);assert.ok(ownPins.length<=4352);const exactNames=[...names].sort();assert.deepEqual(readdirSync(root).sort(),exactNames);const exactNamesSha256=hash(JSON.stringify(exactNames));const totalBytes=ownPins.reduce((n,p)=>n+p.bytes,0);assert.equal(totalBytes,child.metadataBytes);assert.equal(totalBytes,raw.ownedBytesBeforeResult+child.raw.bytes);assert.ok(totalBytes<=scope.limits.maxOwnBytes);
let observedRecords=0,observedShards=0;const observedWire=createHash('sha256');
function* observations(){for(const pin of shards){const shard=read(pin);assert.equal(shard.schema,'runtime-current-metadata-shard/v1');assert.equal(shard.firstRecordIndex,observedRecords);assert.equal(pin.firstRecordIndex,observedRecords);assert.equal(pin.recordCount,shard.records);assert.equal(shard.records,shard.rows.length);assert.equal(shard.provisionalUntilCallerAcceptance,true);for(const record of shard.rows){assert.ok(Array.isArray(record));observedWire.update(JSON.stringify(record)+'\n');observedRecords++;assert.ok(observedRecords<=351953);yield record;}observedShards++;}assert.equal(observedRecords,351953);assert.equal(observedShards,raw.dataShards);}
let logicalRecords=0,logicalRows=0,logicalDirs=0,logicalShards=0;const logicalWire=createHash('sha256'),logicalDigest=createHash('sha256');
function* expected(){const oldRoot=D.logicalAcceptance.root;assert.deepEqual(full(lstatSync(oldRoot,{bigint:true})),D.logicalAcceptance.rootIdentityObservedAfterChildExit);for(const pagePin of D.logicalRaw.indexPins){const page=read(pagePin);assert.equal(page.firstShardIndex,logicalShards);for(const pin of page.rows){assert.equal(dirname(pin.path),oldRoot);assert.ok(pin.bytes<=32768);const part=read(pin);assert.equal(part.firstRecordIndex,logicalRecords);assert.equal(part.records,part.rows.length);for(const record of part.rows){logicalWire.update(JSON.stringify(record)+'\n');logicalRecords++;assert.ok(logicalRecords<=333122);if(record.kind==='logical-row'){assert.equal(record.stageRecordIndex,logicalRows++);logicalDigest.update(JSON.stringify(record.row)+'\n');}else{assert.equal(record.kind,'logical-directory');logicalDirs++;}yield record;}logicalShards++;}}assert.equal(logicalRows,292383);assert.equal(logicalDirs,40739);assert.equal(logicalRecords,333122);assert.equal(logicalShards,3615);assert.equal(logicalWire.digest('hex'),scope.expected.recordStreamSha256);assert.equal(logicalDigest.digest('hex'),scope.expected.logicalRowsSha256);assert.deepEqual(full(lstatSync(oldRoot,{bigint:true})),D.logicalAcceptance.rootIdentityObservedAfterChildExit);}
const it=observations(),next=()=>{const r=it.next();assert.equal(r.done,false);return r.value;},stack=[],legacyDigest=createHash('sha256'),counts={entries:0,files:0,directories:0,symlinks:0,fileBytes:0},knownDirs=new Map(D.authority.knownDirectories.map(x=>[x.path,x.identity])),knownFiles=new Map(D.authority.knownFiles.map(x=>[x.path,x])),seenKnown=new Set();let closed=0;
for(const record of expected()){
 if(record.kind==='logical-row'){
 const row=record.row,index=record.stageRecordIndex,witness=next();assert.equal(witness.length,9);assert.equal(witness[0],0);assert.equal(witness[1],index);const id=Object.fromEntries(fields.map((key,i)=>[key,witness[i+2]]));for(const key of fields)assert.ok(typeof id[key]==='string'&&id[key].length<=64&&(key.endsWith('Ns')?/^-?(?:0|[1-9][0-9]*)$/:/^(?:0|[1-9][0-9]*)$/).test(id[key]));assert.equal(id.uid,'501');assert.equal(id.mode,String(row.mode));assert.equal(index,counts.entries);
 if(knownDirs.has(row.path))assert.deepEqual(id,knownDirs.get(row.path));if(knownFiles.has(row.path)){const known=knownFiles.get(row.path);assert.deepEqual(id,known.identity);assert.equal(row.bytes,known.bytes);assert.equal(row.sha256,known.sha256);seenKnown.add(row.path);}
 const parent=stack.at(-1);let name;if(row.path!=='.stage'){assert.ok(parent);assert.equal(parent.path,dirname(row.path));name=basename(row.path);assert.ok(parent.last===null||name>parent.last);parent.last=name;if(parent.childCount)parent.array.update(',');parent.array.update(JSON.stringify(name));parent.nameLines.update(JSON.stringify(name)+'\n');parent.namesBytes+=Buffer.byteLength(name);}else assert.equal(counts.entries,0);
 let target;if(Object.hasOwn(row,'symlink')){const link=next();assert.deepEqual(link,[2,index,row.symlink]);target=link[2];counts.symlinks++;}else if(row.directory===true){assert.equal(Number(id.mode)&0o022,0);counts.directories++;}else{assert.equal(Number(id.mode)&0o022,0);assert.equal(id.size,String(row.bytes));counts.files++;counts.fileBytes+=row.bytes;}
 if(parent){parent.children.update(JSON.stringify({name,identity:id,symlink:target})+'\n');parent.childCount++;}
 if(row.directory===true){assert.ok(stack.length<18);stack.push({path:row.path,stageRecordIndex:index,identity:id,last:null,childCount:0,namesBytes:0,array:createHash('sha256').update('['),nameLines:createHash('sha256'),children:createHash('sha256')});}
 counts.entries++;
 }else{
 const frame=stack.pop();assert.ok(frame);assert.equal(frame.path,record.path);assert.equal(frame.childCount,record.children);const arraySha=frame.array.update(']').digest('hex');assert.equal(arraySha,record.namesArraySha256);const summary={path:frame.path,identity:frame.identity,childCount:frame.childCount,namesBytes:frame.namesBytes,namesSha256:frame.nameLines.digest('hex'),metadataSha256:frame.children.digest('hex')},line=JSON.stringify(summary)+'\n';legacyDigest.update(line);const witness=next();assert.deepEqual(witness,[1,frame.stageRecordIndex,frame.path,frame.childCount,frame.namesBytes,arraySha,summary.namesSha256,summary.metadataSha256,hash(line)]);closed++;
 }
}
assert.equal(it.next().done,true);assert.equal(stack.length,0);assert.deepEqual(counts,scope.expected.counts);assert.equal(closed,40739);assert.equal(seenKnown.size,8);assert.equal(observedWire.digest('hex'),raw.witnessSha256);assert.equal(legacyDigest.digest('hex'),scope.expected.legacyMetadataSha256);assert.deepEqual(raw.counts,counts);assert.equal(raw.directoriesClosed,closed);assert.equal(raw.knownFilesMatched,8);assert.equal(raw.knownDirectoriesMatched,11);
const summary=read(raw.summaryPin);assert.deepEqual(summary.counts,counts);assert.equal(summary.metadataSha256,scope.expected.legacyMetadataSha256);assert.equal(summary.witnessSha256,raw.witnessSha256);assert.equal(summary.witnessCount,351953);assert.equal(summary.shapeRecords,40739);assert.equal(summary.shapeEncodedBytes,12686203);assert.equal(summary.maxPendingNames,3917);assert.equal(summary.maxPendingBytes,64091);assert.equal(summary.maxArraySlots,4402);assert.equal(summary.maxDepth,18);
const falseKeys=['currentPayloadContentsVerified','postReadVerified','physicalPostReadVerified','sourcePayloadProvenanceAttested','physicalClosureAdmitted','copyEligible','actualPackageOwnerGo','wholeGoalComplete'];for(const key of falseKeys){assert.equal(summary[key],false);assert.equal(raw[key],false);}for(const key of ['destinationInventoryAdmitted','packageExecutionAdmitted'])assert.equal(raw[key],false);
for(const p of ownPins.slice(0,3+raw.indexPins.length))check(p,false);assert.deepEqual(full(lstatSync(root,{bigint:true})),rootIdentity);assert.deepEqual(readdirSync(root).sort(),exactNames);runtimeGuard();for(const pin of [cfg.harness,cfg.harnessSyntax,cfg.scope,cfg.code,cfg.syntax,...Object.values(scope.inputs),...scope.modulePins])check(pin,false);assert.equal(git(['rev-parse','HEAD']).toString().trim(),cfg.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);assert.deepEqual(folderIdentity(),bootstrapFolder);
const acceptance=saveNew('launcher-package-runtime-current-metadata-caller-acceptance-01.json',JSON.stringify({schema:'runtime-current-metadata-caller-acceptance/v1',head:cfg.head,harness:cfg.harness,scope:cfg.scope,code:cfg.code,syntax:cfg.syntax,harnessSyntax:cfg.harnessSyntax,outer,raw:child.raw,root,rootIdentityObservedAfterChildExit:rootIdentity,rawRootIdentityBeforeResultCreateIsHistorical:true,inputPin:raw.inputPin,summaryPin:raw.summaryPin,indexPins:raw.indexPins,metadataFiles:ownPins.length,metadataBytes:totalBytes,dataShards:shardCount,exactNamesCount:exactNames.length,exactNamesSha256,records:351953,counts,directorySummaries:closed,knownStageFileIdentitiesMatched:8,knownDirectoryIdentitiesMatched:11,legacyMetadataSha256:scope.expected.legacyMetadataSha256,witnessStreamSha256:raw.witnessSha256,allNewOwnBodiesPinsNamesAndIndexCrosslinksMatched:true,allNewIdentityLinkAndDirectoryRecordsIndependentlyJoined:true,currentRuntimeMetadataObservationAccepted:true,sourceObserverSpentForever:true,parentMadeNoCurrentStagePayloadOrTreePostqueries:true,parentOwnMetadataVerificationIsNotIndependentPhysicalAuthentication:true,noAtomicSnapshotClaim:true,noPeakHeapClaim:true,...Object.fromEntries(falseKeys.map(key=>[key,false])),destinationInventoryAdmitted:false,packageExecutionAdmitted:false})+'\n');
const workIdentity=full(lstatSync(work,{bigint:true})),fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[];try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),workIdentity);fsyncSync(fd);}catch(error){errors.push(error);}try{closeSync(fd);}catch(error){errors.push(error);}if(errors.length)throw new AggregateError(errors,'Own current-metadata caller directory sync/close failed');assert.deepEqual(full(lstatSync(work,{bigint:true})),workIdentity);console.log(JSON.stringify({outer,acceptance,raw:child.raw,root,metadataFiles:ownPins.length,metadataBytes:totalBytes,dataShards:shardCount,indexPages:raw.indexPins.length,records:351953,legacyMetadataSha256:scope.expected.legacyMetadataSha256,currentRuntimeMetadataObservationAccepted:true,sourceObserverSpentForever:true,actualPackageOwnerGo:false}));
