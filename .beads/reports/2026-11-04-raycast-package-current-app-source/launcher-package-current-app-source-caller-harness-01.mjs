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



const cfg={"scope":{"name":"launcher-package-current-app-source-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-app-source-scope-01.json","bytes":8232,"sha256":"9a526c2d7c1e210a0b5e0e26fa5ea5bf0feffbba9a5783ce5c7b39860e8983af","identity":{"dev":"16777234","ino":"522024398","uid":"501","mode":"33152","size":"8232","mtimeNs":"1793797033018564316","ctimeNs":"1793797033018564316"}},"source":{"name":"launcher-package-current-app-source-observer-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-app-source-observer-01.mjs","bytes":48775,"sha256":"e2884951b4717479faff11cd4020952985dc520e8c5853fa45c0ad46626b3fb2","identity":{"dev":"16777234","ino":"522024399","uid":"501","mode":"33152","size":"48775","mtimeNs":"1793797033023321506","ctimeNs":"1793797033023321506"}},"syntax":{"name":"launcher-package-current-app-source-syntax-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-app-source-syntax-01.json","bytes":569,"sha256":"3fbf43ec5a307a76bb39d43021de9fe959a583d35547cd01b3ecd468d0fcd68f","identity":{"dev":"16777234","ino":"522024400","uid":"501","mode":"33152","size":"569","mtimeNs":"1793797033053690292","ctimeNs":"1793797033053690292"}},"head":"9844d6b931aad006abbc44d416cba8f9bf2ba6c0","nodeIdentity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}};

function runtimeGuard(){assert.equal(realpathSync(process.execPath),process.execPath);assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),cfg.nodeIdentity);assert.deepEqual(Object.keys(process.env).sort(),['HOME','PATH','LANG','LC_ALL','NODE_DISABLE_COMPILE_CACHE','__CF_USER_TEXT_ENCODING'].sort());assert.deepEqual({...process.env},{HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'});assert.equal(process.arch,'arm64');}

function check(pin,retain=false){assert.ok(pin&&pin.bytes>0&&pin.bytes<=65536);const f=checkedFile(pin.path,65536,retain);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f}
const read=pin=>JSON.parse(check(pin,true).content),scoped=read(cfg.scope),syntax=read(cfg.syntax),source=check(cfg.source,true).content.toString('utf8');
assert.equal(syntax.status,0);assert.equal(syntax.signal,null);assert.equal(syntax.error,null);assert.deepEqual(syntax.source,cfg.source);assert.ok(source.includes(JSON.stringify(scoped)));assert.equal(scoped.actualPackageOwnerGo,false);for(const pin of scoped.modulePins)check(pin);for(const pin of Object.values(scoped.inputs))check(pin);
const baselinePolicy=read(scoped.inputs.policy),baselineProjection=read(scoped.inputs.projection),baselineYaml=read(scoped.inputs.yaml),baselineNamespace=read(scoped.inputs.namespaceAuthority),rootRows=[];
for(const pin of baselinePolicy.rootPins)rootRows.push(...read(pin).rows);assert.equal(rootRows.length,85);
const rootByUnion=new Map(rootRows.map(row=>[row[0],row])),rootByEvidence=new Map(rootRows.filter(row=>row[6]===0).map(row=>[row[7],row])),goldFiles=new Map(),goldDirs=new Map(),recordsByRoot=new Map(rootRows.map(row=>[row[0],[]])),goldAliases=new Map(),fields=['dev','ino','uid','mode','size','mtimeNs','ctimeNs'];
function expectedRecord(record,root){const key=root[0]+':'+record.row.path;assert.ok(!goldFiles.has(key)&&!goldDirs.has(key));const value={root:root[0],row:record.row,identity:fields.map(key=>record.identity[key])};recordsByRoot.get(root[0]).push(value);if(record.row.directory)goldDirs.set(key,{...value,names:[]});else goldFiles.set(key,value)}
for(const pin of baselineProjection.shards){for(const row of read(pin).records){const root=rootByEvidence.get(row.sourceRootIndex);assert.ok(root);expectedRecord(row,root)}}const yamlRoot=rootRows.find(row=>row[6]===1);assert.ok(yamlRoot);for(const row of baselineYaml.records)expectedRecord(row,yamlRoot);
for(const [root,records]of recordsByRoot){for(const record of records){const parent=dirname(record.row.path);const directory=goldDirs.get(root+':'+parent);if(directory)directory.names.push(basename(record.row.path))}}for(const directory of goldDirs.values())directory.names.sort();assert.equal(goldFiles.size,4163);assert.equal(goldDirs.size,396);
for(const pin of baselinePolicy.aliasPins)for(const row of read(pin).rows){assert.ok(!goldAliases.has(row[8]));goldAliases.set(row[8],row)}assert.equal(goldAliases.size,157);
const goldAncestors=new Map(baselineNamespace.directories.map(row=>[row[0],row[1]])),goldRunPaths=new Set([scoped.paths.newOuterParent,...scoped.paths.newAliasParentRelativePaths.map(path=>join(scoped.paths.pnpmPrefix,path))]);assert.equal(goldAncestors.size,177);assert.equal(goldRunPaths.size,13);
const metadataIdentityDigest=createHash('sha256'),metadataDirectoryDigest=createHash('sha256');for(const root of [...rootRows].sort((a,b)=>a[0]-b[0]))for(const record of recordsByRoot.get(root[0]))metadataIdentityDigest.update(JSON.stringify([root[0],record.row.path,Object.fromEntries(fields.map((key,index)=>[key,record.identity[index]]))])+'\n');
for(const [key,directory]of goldDirs){directory.namesSha256=hash(Buffer.from(JSON.stringify(directory.names)));metadataDirectoryDigest.update(JSON.stringify([directory.root,directory.row.path,directory.names.length,directory.namesSha256])+'\n');}
const expectedMetadataIdentitySha256=metadataIdentityDigest.digest('hex'),expectedMetadataDirectorySha256=metadataDirectoryDigest.digest('hex');

runtimeGuard();assert.equal(git(['rev-parse','HEAD']).toString().trim(),cfg.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
for(const name of ['launcher-package-current-app-source-outer-raw-01.json','launcher-package-current-app-source-caller-acceptance-01.json'])assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'});
for(const pin of [cfg.scope,cfg.source,cfg.syntax,...scoped.modulePins,...Object.values(scoped.inputs)])check(pin);runtimeGuard();
const {spawnSync}=await import('node:child_process');
const actual=spawnSync(process.execPath,['--input-type=module'],{cwd:repo,env:{HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'},input:source,encoding:'utf8',maxBuffer:16384,timeout:60000});
const outer=saveNew('launcher-package-current-app-source-outer-raw-01.json',JSON.stringify({schema:'current-selected-app-source-outer-actual/v1',head:cfg.head,scope:cfg.scope,source:cfg.source,syntax:cfg.syntax,status:actual.status,signal:actual.signal,error:actual.error?{name:actual.error.name,message:actual.error.message,code:actual.error.code??null}:null,pid:actual.pid??null,stdout:actual.stdout??'',stderr:actual.stderr??'',terminal:true,noNewToolSessionClaimed:true,sourceObserverPermanentlySpentAfterThisEvaluation:true,actualPackageOwnerGo:false})+'\n');console.log(JSON.stringify({outer}));

assert.equal(actual.error,undefined);assert.equal(actual.status,0);assert.equal(actual.signal,null);
const child=JSON.parse(actual.stdout.toString().trim().split('\n').at(-1));assert.equal(child.success,true);assert.equal(child.actualPackageOwnerGo,false);assert.ok(child.ownedFiles>0&&child.ownedFiles<=160&&child.ownedBytes<=4194304);
const root=child.root;assert.equal(dirname(root),work);assert.ok(basename(root).startsWith(scoped.outputs.prefix));assert.equal(realpathSync(root),root);assert.equal(Number(child.rootIdentityObservedAfterOwnResultCreate.mode)&0o777,0o700);assert.deepEqual(full(lstatSync(root,{bigint:true})),child.rootIdentityObservedAfterOwnResultCreate);assert.equal(child.raw.path,join(root,'result.json'));
const raw=read(child.raw);assert.equal(raw.error,null);assert.equal(raw.result.selectedRoots,85);assert.equal(raw.result.selectedEntries,4559);assert.equal(raw.result.selectedFiles,4163);assert.equal(raw.result.selectedDirectories,396);assert.equal(raw.result.fileBytes,17053929);assert.equal(raw.result.internalAliases,157);assert.equal(raw.result.knownAncestorDirectories,177);assert.equal(raw.result.runOnlyParents,13);assert.equal(raw.result.metadataIdentitySha256,expectedMetadataIdentitySha256);assert.equal(raw.result.metadataDirectorySha256,expectedMetadataDirectorySha256);
for(const flag of ['allKnownIdentitiesMatched','allSelectedDirectoryNamesAndEofMatched','allFileSha256MatchedHistorical','allAliasLiteralAndRealpathTargetsMatched','allSourceHandlesObservedClosed'])assert.equal(raw.result[flag],true);
assert.equal(raw.state.phase,'complete');assert.equal(raw.state.failed,false);assert.equal(raw.state.payloadBytes,17053929);assert.equal(raw.state.hashSuccesses,4163);assert.equal(raw.state.hashAttempts,4163);assert.equal(raw.state.fileOpenCalls,4163);assert.equal(raw.state.fileCloseCalls,4163);assert.equal(raw.state.directoryOpenCalls,1188);assert.equal(raw.state.directoryCloseCalls,1188);assert.equal(raw.state.directoryReadCalls,14610);assert.equal(raw.state.metadataEntries,4559);assert.equal(raw.state.metadataDirectories,396);assert.equal(raw.state.metadataAliases,157);assert.equal(raw.state.finalAliases,157);assert.equal(raw.state.livePayloadFds,0);assert.equal(raw.state.liveDirectoryHandles,0);assert.equal(raw.state.unknownBytesOnReadThrow,false);assert.deepEqual(raw.state.closeErrors,[]);
assert.equal(raw.state.readCalls,raw.state.readReturnedCalls);assert.ok(raw.state.readCalls<=131072&&raw.state.portCalls<=2000000);assert.equal(raw.currentPackageCodeOrNativeModuleEvaluated,false);assert.equal(raw.metadataRootIsNotPackageOwner,true);
const collectedPins=[child.raw,raw.inputManifest,raw.rootSummariesPin,...raw.indexPins],witnessPins=[];
for(const pin of collectedPins){assert.equal(dirname(pin.path),root);check(pin)}
for(const pin of raw.indexPins){assert.ok(pin.bytes<=32768);const page=read(pin);assert.equal(page.schema,'current-app-source-witness-index/v1');assert.equal(page.firstShardIndex,witnessPins.length);assert.ok(page.rows.length<=48);for(const item of page.rows){assert.equal(dirname(item.path),root);assert.ok(item.bytes<=32768);witnessPins.push(item);}}
assert.equal(witnessPins.length,raw.witnessShards);collectedPins.push(...witnessPins);assert.equal(new Set(collectedPins.map(p=>p.name)).size,collectedPins.length);assert.equal(collectedPins.length,child.ownedFiles);const exactNames=collectedPins.map(p=>p.name).sort();assert.deepEqual(readdirSync(root).sort(),exactNames);
const seenFiles=new Set(),seenDirs=new Set(),seenAncestors=new Set(),seenRunParents=new Map(),seenMetaAliases=new Set(),seenFinalAliases=new Set();let witnessCount=0,bodyBytes=0,previousRank=1;const witnessKinds={};
for(const pin of witnessPins){const shard=read(pin);assert.equal(shard.schema,'current-app-source-witness-shard/v1');assert.equal(shard.firstWitnessIndex,witnessCount);assert.equal(shard.rows.length,pin.witnessCount);assert.equal(shard.provisionalUntilCallerAcceptance,true);
 for(const row of shard.rows){witnessKinds[row.kind]=(witnessKinds[row.kind]??0)+1;let rank;
  if(row.kind==='known-ancestor'){rank=1;assert.ok(goldAncestors.has(row.path)&&!seenAncestors.has(row.path));assert.deepEqual(row.identity,goldAncestors.get(row.path));assert.equal(row.matchedHistorical,true);seenAncestors.add(row.path);}
  else if(row.kind==='run-only-parent'){rank=1;assert.ok(goldRunPaths.has(row.path)&&!seenRunParents.has(row.path));assert.equal(row.authority,'run-only-first-observation');assert.equal(row.historicalIdentityClaimed,false);assert.equal(row.identity.uid,String(process.getuid()));assert.equal(Number(row.identity.mode)&0o170000,0o040000);assert.equal(Number(row.identity.mode)&0o022,0);seenRunParents.set(row.path,row.identity);}
  else if(row.kind==='selected-directory'){rank=2;const key=row.unionIndex+':'+row.path,expected=goldDirs.get(key);assert.ok(expected&&!seenDirs.has(key));assert.deepEqual(row.identity,expected.identity);assert.equal(row.children,expected.names.length);assert.equal(row.namesSha256,expected.namesSha256);assert.equal(row.eofAndCloseVerified,true);seenDirs.add(key);}
  else if(row.kind==='internal-alias'){rank=row.phase==='metadata'?3:5;assert.ok(row.phase==='metadata'||row.phase==='final');const expected=goldAliases.get(row.path),seen=row.phase==='metadata'?seenMetaAliases:seenFinalAliases;assert.ok(expected&&!seen.has(row.path));assert.deepEqual(row.identity,expected[9].split(','));assert.equal(row.literalTarget,expected[10]);assert.equal(row.targetUnionIndex,expected[15]);assert.equal(row.matchedHistorical,true);seen.add(row.path);}
  else{assert.equal(row.kind,'file-body');rank=4;const key=row.unionIndex+':'+row.path,expected=goldFiles.get(key);assert.ok(expected&&!seenFiles.has(key));assert.equal(row.bytes,expected.row.bytes);assert.equal(row.sha256,expected.row.sha256);assert.deepEqual(row.identity,expected.identity);assert.equal(row.sourceClosed,true);assert.equal(row.digestMatchedHistorical,true);seenFiles.add(key);bodyBytes+=row.bytes;}
  assert.ok(rank>=previousRank);previousRank=rank;witnessCount++;
 }}
assert.equal(seenFiles.size,4163);assert.equal(seenDirs.size,396);assert.equal(seenAncestors.size,177);assert.equal(seenRunParents.size,13);assert.equal(seenMetaAliases.size,157);assert.equal(seenFinalAliases.size,157);assert.equal(witnessCount,5063);assert.equal(witnessCount,child.witnessRows);assert.equal(witnessCount,raw.ownedWitnessRows);assert.equal(bodyBytes,17053929);
assert.equal(raw.runParentPins.length,13);for(const pin of raw.runParentPins){assert.deepEqual(pin.identity,seenRunParents.get(pin.path));assert.equal(pin.authority,'run-only-first-observation');assert.equal(pin.historicalIdentityClaimed,false);}
const summaries=read(raw.rootSummariesPin);assert.equal(summaries.rows.length,85);const expectedSummaryMap=new Map(baselinePolicy.summaries.map(row=>[row.unionIndex,row])),seenSummaryRoots=new Set(),mappingMap=new Map(baselineNamespace.roots.map(row=>[row[0],row]));
for(const row of summaries.rows){assert.ok(!seenSummaryRoots.has(row.unionIndex));seenSummaryRoots.add(row.unionIndex);const expected=expectedSummaryMap.get(row.unionIndex),rootRow=rootByUnion.get(row.unionIndex),mapping=mappingMap.get(rootRow[4]);assert.ok(expected&&mapping);assert.equal(row.productionIndex,rootRow[4]);assert.equal(row.base,join(scoped.paths.pnpmPrefix,mapping[1]));assert.equal(row.root,mapping[2]);assert.deepEqual(row.rootIdentity,rootRow[8]);assert.equal(row.entries,expected.entries);assert.equal(row.files,expected.files);assert.equal(row.directories,expected.directories);assert.equal(row.fileBytes,expected.fileBytes);assert.equal(row.symlinks,0);assert.equal(row.postReadVerified,true);}
let observedOutputBytes=0;for(const pin of collectedPins){check(pin);observedOutputBytes+=pin.bytes}assert.equal(observedOutputBytes,child.ownedBytes);assert.deepEqual(full(lstatSync(root,{bigint:true})),child.rootIdentityObservedAfterOwnResultCreate);assert.deepEqual(readdirSync(root).sort(),exactNames);
for(const key of ['atomicSnapshotAttested','wholeInventoryAdmitted','sourcePayloadProvenanceAttested','sourceProjectionAdmitted','physicalClosureAdmitted','destinationInventoryAdmitted','copyEligible','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(raw[key],false);
runtimeGuard();for(const pin of [cfg.scope,cfg.source,cfg.syntax,...scoped.modulePins])check(pin);assert.equal(git(['rev-parse','HEAD']).toString().trim(),cfg.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
const acceptance=saveNew('launcher-package-current-app-source-caller-acceptance-01.json',JSON.stringify({schema:'current-selected-app-source-caller-acceptance/v1',head:cfg.head,outer,raw:child.raw,root,rootIdentityObservedAfterChildExit:child.rootIdentityObservedAfterOwnResultCreate,childRawRootIdentityIsHistoricalBeforeOwnRawCreate:true,indexPins:raw.indexPins,inputManifest:raw.inputManifest,rootSummariesPin:raw.rootSummariesPin,exactNames,ownMetadataFiles:collectedPins.length,ownMetadataBytes:observedOutputBytes,witnessKinds,witnessCount,sourceBodyBytes:bodyBytes,sourceReadCalls:raw.state.readCalls,sourceHashFiles:4163,sourceDirectoryOpens:1188,sourceDirectoryReads:14610,sourceAliases:157,knownAncestors:177,newRunOnlyParents:13,all4163FileAnd396DirectoryAnd157AliasWitnessesComparedToPreCapturedExpectedMetadata:true,allOwnMetadataPinsNamesBodiesAndIndexesMatched:true,rootParentMadeNoCurrentPackageSourcePostqueries:true,currentSelectedAppSourceObservationAccepted:true,producerSpentForever:true,portCallsExcludeCloseCounters:true,sourceCloseCountsSeparatelyVerified:true,normalRetainedFileCap:65536,atomicSnapshotAttested:false,wholeInventoryAdmitted:false,sourcePayloadProvenanceAttested:false,sourceProjectionAdmitted:false,physicalClosureAdmitted:false,destinationInventoryAdmitted:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false})+'\n');console.log(JSON.stringify({outer,acceptance,raw:child.raw,root,ownMetadataFiles:collectedPins.length,ownMetadataBytes:observedOutputBytes,witnessCount,sourceBodyBytes:bodyBytes,sourceReadCalls:raw.state.readCalls,currentSelectedAppSourceObservationAccepted:true,actualPackageOwnerGo:false}));
