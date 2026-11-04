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



function createRuntimeLogicalWitnessVerifier({scope,historicalReferences}){
 assert.ok(scope&&scope.expected);assert.ok(Array.isArray(historicalReferences));assert.equal(historicalReferences.length,7);
 const expected={entries:scope.expected.rows,files:scope.expected.files,directories:scope.expected.directories,symlinks:scope.expected.symlinks,fileBytes:scope.expected.afterFileBytes};
 assert.deepEqual(expected,{entries:292383,files:232813,directories:40739,symlinks:18831,fileBytes:2626608809});
 const roots=['.stage/dsh-runtime','.stage/node-runtime'],references=new Map();for(const ref of historicalReferences){assert.ok(ref&&typeof ref.path==='string'&&!references.has(ref.path));references.set(ref.path,ref);}
 const counts={entries:0,files:0,directories:0,symlinks:0,fileBytes:0},groups=[0,1,null].map(runtimeRoot=>({runtimeRoot,entries:0,files:0,directories:0,symlinks:0,fileBytes:0})),stack=[],seen=new Set(),rootSeen=[0,0],wire=createHash('sha256'),logical=createHash('sha256');let records=0,rows=0,summaries=0,finished=false;
 function keys(value,expectedKeys){assert.ok(value&&typeof value==='object'&&!Array.isArray(value));assert.deepEqual(Object.keys(value),expectedKeys);}
 function utf8(value,max){assert.equal(typeof value,'string');assert.ok(!value.includes('\0'));const encoded=Buffer.from(value);assert.ok(encoded.length<=max);assert.equal(encoded.toString('utf8'),value);return encoded.length;}
 function path(value){utf8(value,4096);assert.ok(value==='.stage'||value.startsWith('.stage/'));assert.ok(value.split('/').every(x=>x&&x!=='.'&&x!=='..'));return value;}
 function tag(value){for(let i=0;i<roots.length;i++)if(value===roots[i]||value.startsWith(roots[i]+'/'))return i;return null;}
 function consume(record){
  assert.equal(finished,false);assert.ok(records<333122);assert.ok(record&&typeof record==='object'&&!Array.isArray(record));wire.update(JSON.stringify(record)).update('\n');records++;
  if(record.kind==='logical-row'){
   assert.ok(rows<292383);keys(record,['kind','stageRecordIndex','runtimeRoot','row']);assert.equal(record.stageRecordIndex,rows);const row=record.row;assert.ok(row&&typeof row==='object'&&!Array.isArray(row));path(row.path);const runtimeRoot=tag(row.path);assert.equal(record.runtimeRoot,runtimeRoot);assert.ok(Number.isInteger(row.mode)&&row.mode>=0&&row.mode<=0xffffffff);let kind;
   if(Object.hasOwn(row,'directory')){keys(row,['path','directory','mode']);assert.equal(row.directory,true);assert.equal(row.mode&0o170000,0o040000);kind='directory';}
   else if(Object.hasOwn(row,'symlink')){keys(row,['path','symlink','mode']);assert.ok(utf8(row.symlink,4096)>0);assert.equal(row.mode&0o170000,0o120000);kind='symlink';}
   else{keys(row,['path','bytes','sha256','mode']);assert.ok(Number.isSafeInteger(row.bytes)&&row.bytes>=0&&row.bytes<=expected.fileBytes);assert.match(row.sha256,/^[a-f0-9]{64}$/);assert.equal(row.mode&0o170000,0o100000);kind='file';}
   if(rows===0){assert.equal(row.path,'.stage');assert.equal(kind,'directory');}
   else{const parent=stack.at(-1),name=basename(row.path);assert.ok(parent);assert.equal(parent.path,dirname(row.path));assert.ok(parent.last===null||parent.last<name);if(parent.children)parent.names.update(',');parent.names.update(JSON.stringify(name));parent.last=name;parent.children++;}
   rows++;counts.entries++;const group=groups[runtimeRoot===null?2:runtimeRoot];group.entries++;
   if(kind==='directory'){assert.ok(counts.directories<expected.directories);counts.directories++;group.directories++;const r=roots.indexOf(row.path);if(r!==-1){rootSeen[r]++;assert.equal(rootSeen[r],1);}assert.ok(stack.length<64);stack.push({path:row.path,runtimeRoot,children:0,last:null,names:createHash('sha256').update('[')});}
   else if(kind==='symlink'){assert.ok(counts.symlinks<expected.symlinks);counts.symlinks++;group.symlinks++;}
   else{assert.ok(counts.files<expected.files);counts.files++;counts.fileBytes+=row.bytes;assert.ok(counts.fileBytes<=expected.fileBytes);group.files++;group.fileBytes+=row.bytes;}
   const ref=references.get(row.path);if(ref){assert.ok(!seen.has(row.path));assert.equal(ref.kind,kind);assert.equal(ref.identity.mode,String(row.mode));if(kind==='file'){assert.equal(ref.bytes,row.bytes);assert.equal(ref.sha256,row.sha256);}seen.add(row.path);}
   logical.update(JSON.stringify(row)).update('\n');return;
  }
  assert.equal(record.kind,'logical-directory');assert.ok(summaries<40739);keys(record,['kind','path','runtimeRoot','children','namesArraySha256','physicalEnumerationPerformed']);const current=stack.at(-1);assert.ok(current);assert.equal(record.path,current.path);assert.equal(record.runtimeRoot,current.runtimeRoot);assert.equal(record.children,current.children);assert.equal(record.namesArraySha256,current.names.update(']').digest('hex'));assert.equal(record.physicalEnumerationPerformed,false);stack.pop();summaries++;
 }
 function finish(){assert.equal(finished,false);finished=true;assert.equal(stack.length,0);assert.deepEqual(counts,expected);assert.equal(rows,292383);assert.equal(summaries,40739);assert.equal(records,333122);assert.deepEqual(rootSeen,[1,1]);assert.equal(seen.size,7);for(const key of ['entries','files','directories','symlinks','fileBytes'])assert.equal(groups.reduce((n,g)=>n+g[key],0),counts[key]);const transformedLogicalRowsSha256=logical.digest('hex');assert.equal(transformedLogicalRowsSha256,scope.expected.transformedLogicalRowsSha256);return{counts,groups,logicalRows:rows,directorySummaries:summaries,records,rootSeen,referenceRowsSeen:seen.size,transformedLogicalRowsSha256,encodedRecordStreamSha256:wire.digest('hex')};}
 return{consume,finish};
}
function runtimeGuard(){assert.equal(realpathSync(process.execPath),process.execPath);assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),cfg.nodeIdentity);assert.deepEqual({...process.env},{HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'});}
function check(pin,retain=false){assert.ok(pin&&Number.isSafeInteger(pin.bytes)&&pin.bytes>0&&pin.bytes<=65536);const f=checkedFile(pin.path,65536,retain);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f;}
const read=pin=>JSON.parse(check(pin,true).content);runtimeGuard();check(cfg.harness);const scope=read(cfg.scope),syntax=read(cfg.syntax),source=check(cfg.code,true).content.toString('utf8');assert.equal(syntax.status,0);assert.equal(syntax.signal,null);assert.equal(syntax.error,null);assert.equal(syntax.syntaxOnly,true);assert.equal(syntax.sourceNotEvaluated,true);assert.equal(syntax.stdout,'');assert.equal(syntax.stderr,'');assert.deepEqual(syntax.source,cfg.code);assert.ok(source.includes(JSON.stringify(scope)));assert.equal(scope.head,cfg.head);assert.equal(scope.actualPackageOwnerGo,false);
const outputs=read(scope.inputs.stageOutputs),historicalReferences=[...outputs.files.map(item=>({kind:'file',path:item.target,bytes:item.published.bytes,sha256:item.published.sha256,identity:{...item.published.identity},authority:'historical-published-identity-reference-only',currentIdentityObserved:false})),...outputs.parents.map(item=>({kind:'directory',path:item.path,identity:{...item.identity},authority:'historical-published-identity-reference-only',currentIdentityObserved:false}))];assert.equal(historicalReferences.length,7);
for(const pin of [...Object.values(scope.inputs),...scope.modulePins])check(pin);assert.equal(git(['rev-parse','HEAD']).toString().trim(),cfg.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
for(const name of ['launcher-package-runtime-logical-projection-outer-raw-01.json','launcher-package-runtime-logical-caller-acceptance-01.json'])assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'});assert.deepEqual(folderIdentity(),bootstrapFolder);runtimeGuard();
const {spawnSync}=await import('node:child_process'),launchCfg={scope:cfg.scope,code:cfg.code},actual=spawnSync(process.execPath,['--input-type=module'],{cwd:repo,input:'const launchCfg='+JSON.stringify(launchCfg)+';\n'+source,encoding:'utf8',env:{HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'},maxBuffer:16384,timeout:310000});
const actualRecord={schema:'historical-runtime-logical-outer-actual/v1',head:cfg.head,parentHarness:cfg.harness,scope:cfg.scope,code:cfg.code,syntax:cfg.syntax,status:actual.status,signal:actual.signal,error:actual.error?{name:actual.error.name,message:actual.error.message,code:actual.error.code??null}:null,stdout:actual.stdout??'',stderr:actual.stderr??'',terminal:true,producerPermanentlySpentAfterThisEvaluation:true,originalBuildOrStageProducerReplayed:false,actualPackageOwnerGo:false};
try{assert.deepEqual(folderIdentity(),bootstrapFolder);}catch(error){console.log(JSON.stringify({actualNotPersistedDueToWorkIdentityChange:actualRecord}));throw error;}const outer=saveNew('launcher-package-runtime-logical-projection-outer-raw-01.json',JSON.stringify(actualRecord)+'\n');console.log(JSON.stringify({outer}));assert.equal(actual.error,undefined);assert.equal(actual.status,0);assert.equal(actual.signal,null);

const child=JSON.parse(actual.stdout.trim().split('\n').at(-1));assert.equal(child.success,true);assert.equal(child.actualPackageOwnerGo,false);assert.ok(child.ownFiles>0&&child.ownFiles<=scope.limits.maxOwnFiles&&child.ownBytes<=scope.limits.maxOwnBytes);
const root=child.root;assert.equal(dirname(root),work);assert.ok(basename(root).startsWith(scope.outputs.prefix));assert.equal(realpathSync(root),root);assert.equal(Number(child.rootIdentityObservedAfterOwnResultCreate.mode)&0o777,0o700);assert.deepEqual(full(lstatSync(root,{bigint:true})),child.rootIdentityObservedAfterOwnResultCreate);assert.equal(child.raw.path,join(root,'result.json'));
const raw=read(child.raw);assert.equal(raw.error,null);assert.deepEqual(raw.scope,cfg.scope);assert.deepEqual(raw.code,cfg.code);assert.equal(raw.result.rows,292383);assert.equal(raw.result.source.complete,true);assert.equal(raw.result.source.compressedBytes,scope.archive.bytes);assert.equal(raw.result.source.decodedBytes,scope.archive.decodedBytes);assert.equal(raw.result.source.compressedSha256,scope.archive.sha256);assert.equal(raw.result.source.expandedSha256,scope.expected.expandedSha256);
assert.equal(raw.state.failed,false);assert.equal(raw.state.opened,1);assert.equal(raw.state.closed,1);assert.equal(raw.state.liveSourceFds,0);assert.equal(raw.state.readCalls,raw.state.readReturnedCalls);assert.ok(raw.state.readCalls<=131072&&raw.state.portCalls<=100000);assert.equal(raw.state.returnedBytes,22178790);assert.equal(raw.state.eofReads,2);assert.equal(raw.state.unknownBytesOnReadThrow,false);assert.deepEqual(raw.state.closeErrors,[]);assert.equal(raw.parserAttempted,true);assert.equal(raw.parserLoaded,true);assert.equal(raw.explicitPinnedParserToolCodeEvaluated,true);assert.equal(raw.noOtherProductPackageOrNativeAddonOrHelperEvaluated,true);assert.equal(raw.result.tree.physicalPostReadVerified,false);assert.equal(raw.result.tree.postReadVerified,false);assert.equal(raw.allRowsProvisionalUntilCallerTerminal,true);assert.equal(raw.metadataRootIsNotPackageOwner,true);
const pins=[child.raw,raw.inputManifest,raw.physicalReferencesPin,raw.summaries,...raw.indexPins],shards=[];assert.ok(raw.indexPins.length>0&&raw.indexPins.length<=86);
for(const pin of pins){assert.equal(dirname(pin.path),root);assert.equal(basename(pin.path),pin.name);check(pin);}
const inputs=read(raw.inputManifest);assert.deepEqual(inputs.controls,scope.inputs);assert.deepEqual(inputs.modulePins,scope.modulePins);assert.deepEqual(inputs.scope,cfg.scope);assert.deepEqual(inputs.code,cfg.code);assert.deepEqual(inputs.archive,scope.archive);assert.deepEqual(inputs.parserToolException,scope.toolCodeException);assert.deepEqual(inputs.resourceSelection,scope.selection);assert.equal(inputs.onlyHistoricalLogicalMetadata,true);
const refs=read(raw.physicalReferencesPin);assert.deepEqual(refs.references,historicalReferences);assert.deepEqual(refs.source,scope.inputs.stageOutputs);assert.equal(refs.beforePhysicalSha256ReferenceOnly,scope.physicalBoundary.historicalBeforePhysicalSha256);assert.equal(refs.afterPhysicalSha256ReferenceOnly,scope.physicalBoundary.historicalAfterPhysicalSha256);assert.equal(refs.noAggregateOrCurrentPhysicalIdentityCheckPerformed,true);
for(const pin of raw.indexPins){assert.ok(pin.bytes<=32768);const page=read(pin);assert.equal(page.schema,'historical-runtime-logical-index/v1');assert.equal(page.firstShardIndex,shards.length);assert.ok(page.rows.length>0&&page.rows.length<=48);assert.equal(page.provisionalUntilCallerAcceptance,true);for(const shard of page.rows){assert.equal(dirname(shard.path),root);assert.equal(basename(shard.path),shard.name);assert.ok(shard.bytes<=32768);shards.push(shard);}}
assert.ok(shards.length>0&&shards.length<=4096);assert.equal(shards.length,raw.dataShards);assert.equal(shards.length,child.dataShards);pins.push(...shards);assert.equal(pins.length,child.ownFiles);assert.equal(new Set(pins.map(pin=>pin.name)).size,pins.length);
const exactNames=pins.map(pin=>pin.name).sort();assert.deepEqual(readdirSync(root).sort(),exactNames);const exactNamesHash=createHash('sha256').update('[');for(let i=0;i<exactNames.length;i++){if(i)exactNamesHash.update(',');exactNamesHash.update(JSON.stringify(exactNames[i]));}exactNamesHash.update(']');const exactNamesSha256=exactNamesHash.digest('hex');
const witness=createRuntimeLogicalWitnessVerifier({scope,historicalReferences});let witnessCount=0;
for(const pin of shards){const shard=read(pin);assert.equal(shard.schema,'historical-runtime-logical-shard/v1');assert.equal(shard.firstRecordIndex,witnessCount);assert.equal(shard.records,shard.rows.length);assert.equal(shard.records,pin.recordCount);assert.equal(pin.firstRecordIndex,witnessCount);assert.equal(shard.provisionalUntilCallerAcceptance,true);for(const row of shard.rows){witness.consume(row);witnessCount++;}}
const scanned=witness.finish();assert.equal(witnessCount,333122);assert.equal(raw.emittedRecords,witnessCount);assert.equal(child.emittedRecords,witnessCount);assert.equal(scanned.encodedRecordStreamSha256,raw.result.tree.encodedRecordStreamSha256);assert.equal(scanned.transformedLogicalRowsSha256,raw.result.tree.transformedLogicalRowsSha256);assert.deepEqual(scanned.counts,raw.result.tree.counts);assert.deepEqual(scanned.groups,raw.result.tree.groups);assert.deepEqual(scanned.rootSeen,raw.result.tree.rootSeen);assert.equal(scanned.referenceRowsSeen,7);assert.equal(scanned.logicalRows,raw.result.tree.counts.entries);assert.equal(scanned.directorySummaries,raw.result.tree.directorySummaries);assert.equal(scanned.records,raw.result.tree.witnessCount);assert.equal(raw.result.tree.substitutions,4);assert.equal(raw.result.tree.historicalPhysicalReferencesPreserved,7);assert.equal(raw.result.tree.allOwnDataShardPinsMatchedAfterGzipClose,true);
const summary=read(raw.summaries),{allOwnDataShardPinsMatchedAfterGzipClose,...withoutPost}=raw.result.tree;assert.deepEqual(summary.summary,withoutPost);assert.deepEqual(summary.selection,scope.selection);assert.equal(summary.physicalPostReadVerified,false);assert.equal(summary.postReadVerified,false);let ownBytes=0;for(const pin of pins)ownBytes+=pin.bytes;assert.equal(ownBytes,child.ownBytes);assert.deepEqual(full(lstatSync(root,{bigint:true})),child.rootIdentityObservedAfterOwnResultCreate);assert.deepEqual(readdirSync(root).sort(),exactNames);
const flagKeys=['currentStageTreeAuthenticated','atomicSnapshotAttested','wholeInventoryAdmitted','sourcePayloadProvenanceAttested','sourceProjectionAdmitted','physicalClosureAdmitted','destinationInventoryAdmitted','copyEligible','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'];for(const key of flagKeys){assert.equal(raw[key],false);assert.equal(summary[key],false);}
runtimeGuard();for(const pin of [cfg.harness,cfg.scope,cfg.code,cfg.syntax,...Object.values(scope.inputs),...scope.modulePins])check(pin);assert.equal(git(['rev-parse','HEAD']).toString().trim(),cfg.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);assert.deepEqual(folderIdentity(),bootstrapFolder);
const acceptance=saveNew('launcher-package-runtime-logical-caller-acceptance-01.json',JSON.stringify({schema:'historical-runtime-logical-caller-acceptance/v1',head:cfg.head,outer,parentHarness:cfg.harness,scope:cfg.scope,code:cfg.code,syntax:cfg.syntax,raw:child.raw,root,rootIdentityObservedAfterChildExit:child.rootIdentityObservedAfterOwnResultCreate,rawRootIdentityIsHistoricalBeforeOwnResultCreate:true,inputManifest:raw.inputManifest,physicalReferencesPin:raw.physicalReferencesPin,summaries:raw.summaries,indexPins:raw.indexPins,metadataFiles:pins.length,metadataBytes:ownBytes,dataShards:shards.length,exactNamesCount:exactNames.length,exactNamesSha256,allOwnPinsNamesBodiesAndIndexCrosslinksMatched:true,all333122RecordsIndependentlyConsumed:true,logicalRows:292383,logicalDirectorySummaries:40739,groups:scanned.groups,counts:scanned.counts,transformedLogicalRowsSha256:scanned.transformedLogicalRowsSha256,encodedRecordStreamSha256:scanned.encodedRecordStreamSha256,sevenPhysicalPinsAndAggregatesRemainHistoricalReferencesOnly:true,gzipSourceBytesRead:raw.state.returnedBytes,gzipSourceReadCalls:raw.state.readCalls,gzipSourceOpenClosed:1,parentMadeNoOriginalGzipParserOrCurrentStagePayloadPostqueries:true,historicalLogicalRuntimeExpectationMetadataRecovered:true,producerSpentForever:true,childPreTerminalFlagsRemainHistorical:true,normalRetainedFileCap:65536,...Object.fromEntries(flagKeys.map(key=>[key,false]))})+'\n');
const workIdentity=full(lstatSync(work,{bigint:true})),fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[];try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),workIdentity);fsyncSync(fd);}catch(error){errors.push(error);}try{closeSync(fd);}catch(error){errors.push(error);}if(errors.length)throw new AggregateError(errors,'Own logical caller directory sync/close failed');assert.deepEqual(full(lstatSync(work,{bigint:true})),workIdentity);console.log(JSON.stringify({outer,acceptance,raw:child.raw,root,metadataFiles:pins.length,metadataBytes:ownBytes,dataShards:shards.length,indexPages:raw.indexPins.length,logicalRows:292383,emittedRecords:333122,gzipSourceBytesRead:raw.state.returnedBytes,gzipSourceReadCalls:raw.state.readCalls,historicalLogicalRuntimeExpectationMetadataRecovered:true,actualPackageOwnerGo:false}));
