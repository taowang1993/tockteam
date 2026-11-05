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



const cutoffNs=process.hrtime.bigint()+180000000000n
const env={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'}
const nodeIdentity={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'}
function deadline(){assert.ok(process.hrtime.bigint()<cutoffNs,'Alias output caller deadline exceeded')}
function runtimeGuard(){assert.deepEqual({...process.env},env);assert.equal(process.arch,'arm64');assert.equal(realpathSync(process.execPath),process.execPath);assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),nodeIdentity);assert.deepEqual(folderIdentity(),bootstrapFolder)}
function own(p,retain=true){deadline();runtimeGuard();assert.equal(dirname(p.path),work);assert.equal(basename(p.path),p.name);deadline();const f=checkedFile(p.path,65536,retain);deadline();assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
function remainingGit(args){deadline();runtimeGuard();checkGitConfig();const timeout=Math.max(1,Math.min(30000,Number((cutoffNs-process.hrtime.bigint())/1000000n)));deadline();const bytes=execFileSync('/usr/bin/git',[...gitBase,...args],{cwd:repo,env:gitEnvironment,timeout,maxBuffer:65536});deadline();checkGitConfig();return bytes}
function syncWork(enforce=true){if(enforce)deadline();const identity=full(lstatSync(work,{bigint:true})),fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[];try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),identity);fsyncSync(fd)}catch(e){errors.push(e)}try{closeSync(fd)}catch(e){errors.push(e)}if(errors.length)throw new AggregateError(errors,'Caller WORK sync/close failed');assert.deepEqual(full(lstatSync(work,{bigint:true})),identity);if(enforce)deadline()}
function namesDigest(names){const h=createHash('sha256').update('[');for(let i=0;i<names.length;i++){if(i)h.update(',');h.update(JSON.stringify(names[i]))}return h.update(']').digest('hex')}
const scope=JSON.parse(own(cfg.scope).content),review=JSON.parse(own(cfg.review).content),envelope=JSON.parse(own(cfg.envelope).content)
assert.equal(scope.schema,'runtime-alias-data-resolution-scope/v1');assert.equal(scope.lifecycle.deadlineMs,180000);assert.deepEqual(review.scope,cfg.scope);assert.deepEqual(review.driver,cfg.driver);assert.deepEqual(review.code,cfg.code);assert.deepEqual(review.envelope,cfg.envelope);assert.deepEqual(review.reviewReferences,['code simplification','security and hardening','performance optimization']);assert.equal(review.currentMaterialFindings,0);assert.equal(review.rootLiteralReviewPassed,true);assert.equal(review.independentStrongAllThreePassed,true);assert.equal(review.ownOutputVerificationGo,true);assert.equal(review.actualPackageOwnerGo,false)
assert.deepEqual(Object.keys(review.controlRecordBounds).sort(),['acceptance','failure'].sort());for(const n of Object.values(review.controlRecordBounds))assert.ok(Number.isSafeInteger(n)&&n>0&&n<=65536);assert.deepEqual(envelope.scope,cfg.scope);assert.deepEqual(envelope.driver,cfg.driver);assert.deepEqual(envelope.caller,cfg.code);assert.deepEqual(envelope.callerControlBounds,review.controlRecordBounds);assert.equal(envelope.allCallerRecordsBoundedBeforeEffects,true)
own(cfg.code,false);own(cfg.driver,false);own(scope.modules.rowNormalizer,false)
assert.equal(cfg.returned.name,scope.controlNames.returned);assert.equal(remainingGit(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(remainingGit(['symbolic-ref','--short','HEAD']).toString().trim(),'main');assert.equal(remainingGit(['status','--porcelain=v1','-z','--untracked-files=all']).length,0)
for(const name of[scope.controlNames.callerAcceptance,scope.controlNames.callerFailure])assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
const falseFlags={metadataCandidateOnly:true,currentStageTreeAuthenticated:false,sourcePayloadProvenanceAttested:false,physicalAliasesVerified:false,physicalClosureAdmitted:false,destinationInventoryAdmitted:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
const stats={files:0,bytes:0,catalogs:0,indexes:0,shards:0,records:0,wireBytes:0},seen=new Set(),names=[],wire=createHash('sha256')
let root=null,rootIdentity=null,inputLocked=false,returned=null,resultPin=null
const totals={aliases:0,unresolvedAliases:0,unresolvedReasons:Object.create(null),fileCandidates:0,resolvedDirectories:0,resolutionSteps:0,resolutionExpansions:0,maxStepsSeen:0,maxExpansionsSeen:0,aliasLexicalBytes:0},requests=new Map(),members=new Map(),missing=new Set(),rootAliases=[0,0]
let missingTerminalAliases=0,previousSourceIndex=-1
function rootTag(path){assert.ok(typeof path==='string'&&path.length<=335&&Buffer.byteLength(path)<=335);assert.equal(Buffer.from(path).toString('utf8'),path);assert.ok(!/[\u0000-\u001f\u007f]/u.test(path));const parts=path.split('/');assert.ok(parts.every(v=>v&&v!=='.'&&v!=='..'));if(parts[0]==='dsh-runtime')return 0;if(parts[0]==='node-runtime')return 1;throw Error('Unselected output path')}
function ordinal(index,tag){assert.ok(Number.isSafeInteger(index)&&index>=0&&index<scope.source.counts.entries);const span=scope.decoding.rootEntrySpans.find(v=>v.runtimeRoot===tag);assert.ok(span&&index>=span.first&&index<=span.last)}
function rootGuard(){assert.equal(inputLocked,false);deadline();runtimeGuard();deadline();assert.equal(realpathSync(root),root);deadline();assert.deepEqual(full(lstatSync(root,{bigint:true})),rootIdentity);deadline()}
function packet(p,maximum){assert.equal(inputLocked,false);try{rootGuard();assert.ok(typeof p.name==='string'&&p.name.length<=80&&/^[a-z0-9-]+\.json$/.test(p.name));assert.equal(p.path,join(root,p.name));assert.ok(Number.isSafeInteger(p.bytes)&&p.bytes>=0&&p.bytes<=maximum&&maximum<=65536);assert.ok(!seen.has(p.name)&&seen.size<returned.ownFiles);deadline();const f=checkedFile(p.path,maximum,true);deadline();assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);rootGuard();const text=new TextDecoder('utf8',{fatal:true,ignoreBOM:true}).decode(f.content),body=JSON.parse(text);assert.equal(JSON.stringify(body)+'\n',text);seen.add(p.name);names.push(p.name);stats.files++;stats.bytes+=p.bytes;assert.ok(stats.bytes<=returned.ownBytes&&stats.files<=scope.outputBudget.maxOwnFiles&&Buffer.byteLength(JSON.stringify(names))<=scope.outputBudget.maxOwnNameBytes);return body}catch(e){inputLocked=true;throw e}}
function flags(value){for(const[key,wanted]of Object.entries(falseFlags))assert.equal(value[key],wanted)}
function candidate(tag,index,runtimeRoot,relative,id,extra,normalize){assert.ok(Array.isArray(id)&&id.length===7);ordinal(index,runtimeRoot);assert.equal(rootTag(relative),runtimeRoot);if(relative==='dsh-runtime'||relative==='node-runtime'){assert.equal(tag,1);assert.equal(index,scope.decoding.rootEntrySpans.find(v=>v.runtimeRoot===runtimeRoot).first)}const path='.stage/'+relative,mode=Number(id[3]),logical=tag===0?{path,bytes:Number(id[4]),sha256:extra,mode}:tag===1?{path,directory:true,mode}:{path,symlink:extra,mode};const request={record:{kind:'logical-row',stageRecordIndex:index,runtimeRoot,row:logical},identityRecord:[0,index,...id]};if(tag===2)request.linkRecord=[2,index,extra];const expected=tag===1?[tag,index,runtimeRoot,relative,id]:[tag,index,runtimeRoot,relative,id,extra];assert.equal(JSON.stringify(normalize(request)),JSON.stringify(expected))}
function checkRow(row,normalize){assert.ok(Array.isArray(row)&&row.length===5);const[index,tag,id,record,terminal]=row;assert.ok(tag===0||tag===1);ordinal(index,tag);assert.ok(index>previousSourceIndex);previousSourceIndex=index
 assert.ok(record&&typeof record==='object'&&!Array.isArray(record));assert.deepEqual(Object.keys(record).sort(),['path','literalTarget','resolvedPath','kind','reason','expansions','steps','metadataCandidateOnly','copyEligible'].sort());assert.equal(record.metadataCandidateOnly,true);assert.equal(record.copyEligible,false);assert.ok(Buffer.byteLength(JSON.stringify(record)+'\n')<=4096);assert.ok(Number.isSafeInteger(record.steps)&&record.steps>=0&&record.steps<=4096);assert.ok(Number.isSafeInteger(record.expansions)&&record.expansions>=1&&record.expansions<=64);assert.equal(rootTag(record.path),tag);assert.ok(record.path.includes('/'));candidate(2,index,tag,record.path,id,record.literalTarget,normalize);rootAliases[tag]++
 totals.aliases++;totals.resolutionSteps+=record.steps;totals.resolutionExpansions+=record.expansions;totals.maxStepsSeen=Math.max(totals.maxStepsSeen,record.steps);totals.maxExpansionsSeen=Math.max(totals.maxExpansionsSeen,record.expansions);totals.aliasLexicalBytes+=Buffer.byteLength(record.path)+Buffer.byteLength(record.literalTarget);assert.ok(totals.resolutionSteps<=scope.costModel.maximumResolutionSteps&&totals.resolutionExpansions<=scope.costModel.maximumResolutionExpansions)
 if(record.kind==='unresolved'){assert.equal(record.resolvedPath,null);assert.ok(['absolute-target','root-escape','unselected-root','structural-root','missing-parent','requires-directory','cycle','resolution-limit','step-limit','pending-limit','path-limit'].includes(record.reason));assert.equal(terminal,null);totals.unresolvedAliases++;totals.unresolvedReasons[record.reason]=(totals.unresolvedReasons[record.reason]??0)+1;return}
 assert.ok(record.kind==='directory'||record.kind==='file-candidate');assert.equal(record.reason,null);const target=record.resolvedPath,targetRoot=rootTag(target),wanted=record.kind==='directory'?'directory':'file';if(record.kind==='directory')totals.resolvedDirectories++;else totals.fileCandidates++
 if(requests.has(target))assert.equal(requests.get(target),wanted);else{assert.ok(requests.size<scope.graphBudget.maxTerminalRequests);requests.set(target,wanted)}
 if(terminal===null){missing.add(target);missingTerminalAliases++;return}
 assert.ok(Array.isArray(terminal)&&terminal.length===5);assert.equal(terminal[0],wanted);assert.equal(terminal[2],targetRoot);ordinal(terminal[1],terminal[2]);if(wanted==='file'){assert.ok(typeof terminal[4]==='string'&&/^[a-f0-9]{64}$/.test(terminal[4]));candidate(0,terminal[1],terminal[2],target,terminal[3],terminal[4],normalize)}else{assert.equal(terminal[4],null);candidate(1,terminal[1],terminal[2],target,terminal[3],null,normalize)}
 if(members.has(target))assert.equal(JSON.stringify(members.get(target)),JSON.stringify(terminal));else members.set(target,terminal)
}
function saveControl(name,body,key,enforce=true){if(enforce)deadline();const bytes=JSON.stringify(body)+'\n';assert.ok(Buffer.byteLength(bytes)<=review.controlRecordBounds[key]);const pin=saveNew(name,bytes);if(enforce)deadline();return pin}
try{
 returned=JSON.parse(own(cfg.returned).content);assert.equal(returned.schema,'runtime-alias-data-return/v1');assert.equal(returned.head,scope.head);assert.deepEqual(returned.scope,cfg.scope);assert.deepEqual(returned.code,cfg.driver);assert.equal(returned.callerAcceptancePending,true);flags(returned)
 root=returned.root;rootIdentity=returned.rootIdentity;assert.ok(typeof root==='string'&&root.startsWith(join(work,scope.outputBudget.rootPrefix))&&root.length===join(work,scope.outputBudget.rootPrefix).length+6&&/^[A-Za-z0-9]{6}$/.test(root.slice(-6)));assert.ok(Number.isSafeInteger(returned.ownFiles)&&returned.ownFiles>=3&&returned.ownFiles<=scope.outputBudget.maxOwnFiles);assert.ok(Number.isSafeInteger(returned.ownBytes)&&returned.ownBytes>=0&&returned.ownBytes<=scope.outputBudget.maxOwnBytes);assert.equal(Number(rootIdentity.mode)&0o777,0o700)
 const result=packet(returned.result,65536),summary=packet(returned.summary,65536),inputs=packet(result.inputs,65536);resultPin=returned.result
 assert.equal(result.schema,'runtime-alias-data-result/v1');assert.equal(summary.schema,'runtime-alias-data-summary/v1');assert.equal(inputs.schema,'runtime-alias-data-inputs/v1');for(const body of[result,summary,inputs]){assert.equal(body.head,scope.head);flags(body)}
 assert.deepEqual(result.scope,cfg.scope);assert.deepEqual(result.code,cfg.driver);assert.deepEqual(inputs.scope,cfg.scope);assert.deepEqual(inputs.code,cfg.driver);assert.deepEqual(result.summary,returned.summary);assert.equal(result.root,root);assert.equal(result.ownFilesBeforeResult+1,returned.ownFiles);assert.equal(result.ownBytesBeforeResult+returned.result.bytes,returned.ownBytes);assert.deepEqual(Object.fromEntries(['dev','ino','uid','mode'].map(k=>[k,result.rootIdentityBeforeResult[k]])),Object.fromEntries(['dev','ino','uid','mode'].map(k=>[k,rootIdentity[k]])))
 assert.deepEqual(inputs.source,scope.source);assert.deepEqual(inputs.modules,scope.modules);assert.equal(result.unacceptedUntilCallerVerification,true);assert.ok(Array.isArray(result.topCatalogs)&&result.topCatalogs.length>0&&result.topCatalogs.length<=scope.outputBudget.maxCatalogs)
 own(scope.modules.rowNormalizer,false);deadline();const{planRuntimeRowCandidate}=await import(pathToFileURL(scope.modules.rowNormalizer.path).href);deadline();own(scope.modules.rowNormalizer,false)
 for(const cp of result.topCatalogs){assert.equal(cp.name,'alias-catalog-'+String(stats.catalogs).padStart(4,'0')+'.json');assert.equal(cp.firstPageIndex,stats.indexes);const catalog=packet(cp,32768);assert.equal(catalog.schema,'runtime-alias-data-index-catalog/v1');assert.equal(catalog.firstPageIndex,stats.indexes);assert.equal(catalog.provisionalUntilCallerAcceptance,true);assert.ok(Array.isArray(catalog.rows)&&catalog.rows.length>0&&catalog.rows.length<=32);assert.equal(catalog.rows.length,cp.pages)
  for(const ip of catalog.rows){assert.equal(ip.name,'alias-index-'+String(stats.indexes).padStart(4,'0')+'.json');assert.equal(ip.firstShardIndex,stats.shards);assert.equal(ip.firstRecordIndex,stats.records);const index=packet(ip,32768);assert.equal(index.schema,'runtime-alias-data-index/v1');assert.equal(index.firstShardIndex,stats.shards);assert.equal(index.provisionalUntilCallerAcceptance,true);assert.ok(Array.isArray(index.rows)&&index.rows.length>0&&index.rows.length<=24);assert.equal(index.rows.length,ip.shards);const before=stats.records
   for(const dp of index.rows){assert.equal(dp.name,'alias-'+String(stats.shards).padStart(4,'0')+'.json');assert.equal(dp.firstRecordIndex,stats.records);const data=packet(dp,32768);assert.equal(data.schema,'runtime-alias-data-shard/v1');assert.equal(data.firstRecordIndex,stats.records);assert.equal(data.provisionalUntilCallerAcceptance,true);assert.ok(Array.isArray(data.rows)&&data.rows.length>0);assert.equal(data.rows.length,data.records);assert.equal(data.records,dp.records)
    for(const row of data.rows){deadline();const line=JSON.stringify(row)+'\n',bytes=Buffer.byteLength(line);assert.ok(bytes<=scope.outputBudget.recordBytes);wire.update(line);stats.records++;stats.wireBytes+=bytes;assert.ok(stats.records<=scope.outputBudget.records&&stats.wireBytes<=scope.outputBudget.wireBytes);checkRow(row,planRuntimeRowCandidate)}stats.shards++;assert.ok(stats.shards<=scope.outputBudget.maxShards)
   }assert.equal(stats.records-before,ip.records);stats.indexes++;assert.ok(stats.indexes<=scope.outputBudget.maxIndexPages)
  }stats.catalogs++;assert.ok(stats.catalogs<=scope.outputBudget.maxCatalogs)
 }
 assert.equal(stats.records,scope.graphBudget.aliases);assert.equal(totals.aliases,stats.records);for(let tag=0;tag<2;tag++)assert.equal(rootAliases[tag],scope.source.groups.find(g=>g.runtimeRoot===tag).symlinks);assert.equal(stats.files,returned.ownFiles);assert.equal(stats.bytes,returned.ownBytes)
 const wireSha256=wire.digest('hex');for(const output of[result.output,summary.output]){assert.equal(output.records,stats.records);assert.equal(output.wireBytes,stats.wireBytes);assert.equal(output.wireSha256,wireSha256);assert.equal(output.dataShards,stats.shards);assert.equal(output.indexPages,stats.indexes);assert.equal(output.indexCatalogs,stats.catalogs)}
 const sorted=names.sort();rootGuard();deadline();assert.deepEqual(readdirSync(root).sort(),sorted);deadline();assert.equal(namesDigest(sorted),returned.exactNamesSha256);assert.equal(namesDigest(sorted.filter(v=>v!=='result.json')),result.namesBeforeResultSha256);rootGuard()
 for(const path of missing)assert.ok(!members.has(path));assert.equal(requests.size,members.size+missing.size)
 assert.deepEqual(result.resolution,summary.resolution);const resolution=result.resolution;assert.equal(resolution.aliases,totals.aliases);assert.equal(resolution.unresolvedAliases,totals.unresolvedAliases);assert.deepEqual(resolution.unresolvedReasons,{...totals.unresolvedReasons});assert.equal(resolution.terminalRequests,requests.size);assert.equal(resolution.terminalMembersFound,members.size);assert.equal(resolution.missingTerminalPaths,missing.size);assert.equal(resolution.missingTerminalAliases,missingTerminalAliases);const dataResolved=totals.unresolvedAliases===0&&missingTerminalAliases===0;assert.equal(resolution.allAliasTargetsResolvedInAcceptedMetadata,dataResolved);assert.equal(returned.allAliasTargetsResolvedInAcceptedMetadata,dataResolved);assert.equal(resolution.aliasSemanticsIndependentlyRecomputed,false);assert.equal(resolution.logicalEntryIndexOriginalSourceAssociationIndependentlyRecomputed,false)
 const pure=resolution.pureSummary;assert.equal(pure.schema,'runtime-alias-resolution-summary/v1');assert.equal(pure.directories,scope.graphBudget.directories);assert.equal(pure.aliases,totals.aliases);assert.equal(pure.emitted,totals.aliases);assert.equal(pure.resolvedDirectories,totals.resolvedDirectories);assert.equal(pure.fileCandidates,totals.fileCandidates);assert.equal(pure.unresolved,totals.unresolvedAliases);assert.equal(pure.maxStepsSeen,totals.maxStepsSeen);assert.equal(pure.maxExpansionsSeen,totals.maxExpansionsSeen);assert.ok(Number.isSafeInteger(pure.lexicalBytes)&&pure.lexicalBytes>=totals.aliasLexicalBytes&&pure.lexicalBytes<=scope.graphBudget.aliasLexicalBytes);assert.equal(pure.metadataCandidateOnly,true);assert.equal(pure.allAliasTargetMembershipVerified,false);assert.equal(pure.copyEligible,false)
 assert.deepEqual(result.sourcePasses,summary.sourcePasses);const expectedPasses=requests.size===0?1:2;assert.equal(result.sourcePasses.length,expectedPasses)
 for(let i=0;i<expectedPasses;i++){const p=result.sourcePasses[i];assert.equal(p.pass,i+1);assert.equal(p.complete,true);for(const[k,n]of Object.entries({files:scope.source.files,bytes:scope.source.bytes,catalogs:scope.source.catalogs,indexes:scope.source.indexes,shards:scope.source.shards,events:scope.source.events,wireBytes:scope.source.wireBytes,entries:scope.source.counts.entries,fileEntries:scope.source.counts.files,directories:scope.source.counts.directories,aliases:scope.source.counts.symlinks,closes:scope.source.counts.directories,declaredFileBytes:scope.source.counts.fileBytes}))assert.equal(p[k],n)}
 const wantedOps={sourcePacketReads:expectedPasses*scope.source.files,sourcePacketBytes:expectedPasses*scope.source.bytes,decodedEvents:expectedPasses*scope.source.events,normalizedEntries:expectedPasses*scope.source.counts.entries,resolverCalls:totals.aliases,resolutionSteps:totals.resolutionSteps,resolutionExpansions:totals.resolutionExpansions}
 assert.equal(result.operationsSnapshot,'before-result-control-write');assert.equal(summary.operationsSnapshot,'before-summary-control-write');for(const[k,n]of Object.entries(wantedOps)){assert.equal(result.operations[k],n);assert.equal(summary.operations[k],n)}assert.equal(result.operations.outputFileWritesAndReadbacks,returned.ownFiles-1);assert.equal(summary.operations.outputFileWritesAndReadbacks,returned.ownFiles-2)
 own(cfg.code,false);own(cfg.driver,false);own(scope.modules.rowNormalizer,false);assert.equal(remainingGit(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(remainingGit(['symbolic-ref','--short','HEAD']).toString().trim(),'main');assert.equal(remainingGit(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);rootGuard()
 const acceptance=saveControl(scope.controlNames.callerAcceptance,{schema:'runtime-alias-data-caller-acceptance/v1',head:scope.head,scope:cfg.scope,review:cfg.review,driver:cfg.driver,code:cfg.code,returned:cfg.returned,root,rootIdentity,result:resultPin,stats,resolution,sourcePasses:result.sourcePasses,wireSha256,rootAliasCounts:rootAliases,allNewOwnOutputBodiesAndFull7Verified:true,exactNamespaceVerified:true,indexAndRecordContinuityVerified:true,rootTagsAndLogicalOrdinalSpansVerified:true,aliasSemanticsIndependentlyRecomputed:false,logicalEntryIndexOriginalSourceAssociationIndependentlyRecomputed:false,sourceTerminalMetadataMembershipPerformedByDriver:true,originalSourceOrCandidateInputOrCompletedTestsReplayed:false,originalRuntimePayloadBodyQueries:0,...falseFlags},'acceptance')
 syncWork();deadline();console.log(JSON.stringify({receipt:acceptance,root,stats,resolution,allNewOwnOutputBodiesAndFull7Verified:true,allAliasTargetsResolvedInAcceptedMetadata:dataResolved,...falseFlags}))
}catch(error){inputLocked=true;const failure=saveControl(scope.controlNames.callerFailure,{schema:'runtime-alias-data-caller-failure/v1',head:scope.head,scope:cfg.scope,review:cfg.review,driver:cfg.driver,code:cfg.code,returned:cfg.returned,root,rootIdentityLastKnown:rootIdentity,resultIfRead:resultPin,inputReadsLocked:true,progress:stats,error:{name:String(error.name).slice(0,80),message:String(error.message).slice(0,2048),code:error.code===undefined?null:String(error.code).slice(0,128)},partialOutputUnaccepted:true,originalSourceOrCandidateInputOrCompletedTestsReplayed:false,originalRuntimePayloadBodyQueries:0,...falseFlags},'failure',false);syncWork(false);console.log(JSON.stringify({failure,partialOutputUnaccepted:true,...falseFlags}));throw error}
