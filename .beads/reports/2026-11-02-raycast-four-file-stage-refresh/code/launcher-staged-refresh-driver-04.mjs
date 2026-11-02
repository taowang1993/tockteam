import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync, fsyncSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
assert.equal(process.argv.length, 2)
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.deepEqual(process.execArgv, [])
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



const selfPath=join(work,'launcher-staged-refresh-driver-04.mjs'),configPin={"name":"launcher-staged-refresh-config-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-staged-refresh-config-01.json","bytes":23026,"sha256":"b927e4ddfaaa5f06924572962cdee75fe3042b9ba693b0ef623dddd089cbc691","identity":{"dev":"16777234","ino":"521805792","uid":"501","mode":"33152","size":"23026","mtimeNs":"1793607493402226517","ctimeNs":"1793607493402226517"}};
assert.equal(new URL(import.meta.url).pathname,selfPath);assert.equal(process.platform,'darwin');assert.equal(process.arch,'arm64');
function check(spec,retain=false){
 if(retain)assert.ok(spec.bytes<=65536,'Retained metadata exceeds its bound');
 const current=checkedFile(spec.path??join(work,spec.name),Math.max(1,spec.bytes),retain);
 assert.equal(current.bytes,spec.bytes);assert.equal(current.sha256,spec.sha256);assert.deepEqual(current.identity,spec.identity);return current;
}
const cfg=JSON.parse(check(configPin,true).content.toString('utf8'));assert.equal(cfg.schema,'launcher-staged-refresh-config/v1');
const expectedHead=cfg.head,allowedEnvironment=new Set(['HOME','PATH','LANG','LC_ALL','NODE_DISABLE_COMPILE_CACHE','__CF_USER_TEXT_ENCODING','TMPDIR','TMP','TEMP','TOCKTEAM_STAGE_REFRESH_OWNER_PIN']);
assert.ok(Object.keys(process.env).every(key=>allowedEnvironment.has(key)));
for(const [key,value]of Object.entries({HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'}))assert.equal(process.env[key],value);
const pinText=process.env.TOCKTEAM_STAGE_REFRESH_OWNER_PIN;assert.ok(typeof pinText==='string'&&Buffer.byteLength(pinText)<=4096);
const marker=JSON.parse(pinText);assert.deepEqual(Object.keys(marker).sort(),['bytes','identity','path','sha256']);
const ownedRoot=dirname(marker.path);assert.equal(basename(marker.path),'owner.json');assert.equal(dirname(ownedRoot),join(repo,'.cache'));assert.match(basename(ownedRoot),/^launcher-stage-refresh\.noindex-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/);
const owner=JSON.parse(check(marker,true).content.toString('utf8'));
assert.deepEqual(Object.keys(owner).sort(),['cacheParent','config','driver','head','nonce','phaseTmp','root','schema','scope']);
assert.equal(owner.schema,'launcher-stage-refresh-owner/v1');assert.equal(owner.head,expectedHead);assert.match(owner.nonce,/^[a-f0-9]{64}$/);
assert.deepEqual(owner.config,configPin);assert.equal(owner.driver.path,selfPath);assert.equal(owner.root.path,ownedRoot);assert.equal(owner.phaseTmp,join(ownedRoot,'tmp.noindex'));
function rootIdentity(){assert.equal(realpathSync(ownedRoot),ownedRoot);const stat=lstatSync(ownedRoot,{bigint:true});assert.ok(stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===501n&&(Number(stat.mode)&0o777)===0o700);return{path:ownedRoot,...Object.fromEntries(['dev','ino','uid','mode'].map(key=>[key,String(stat[key])]))}}
function guardOwner(){assert.deepEqual(rootIdentity(),owner.root);check(marker);check(owner.driver);check(configPin);assert.ok(process.connected,'Owning refresh supervisor disconnected')}
guardOwner();assert.equal(typeof process.send,'function');
for(const key of ['TMPDIR','TMP','TEMP'])assert.equal(process.env[key],owner.phaseTmp);
assert.equal(realpathSync(owner.phaseTmp),owner.phaseTmp);const tmp=directoryPin(owner.phaseTmp);assert.equal(tmp.mode&0o777,0o700);
const gitEnv={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',GIT_CONFIG_NOSYSTEM:'1',GIT_CONFIG_GLOBAL:'/dev/null',GIT_CONFIG_SYSTEM:'/dev/null',GIT_ATTR_NOSYSTEM:'1',GIT_OPTIONAL_LOCKS:'0',GIT_NO_REPLACE_OBJECTS:'1',GIT_NO_LAZY_FETCH:'1',GIT_TERMINAL_PROMPT:'0'};
const gitPrefix=['--no-pager','--no-optional-locks','--literal-pathspecs','--git-dir='+join(repo,'.git'),'--work-tree='+repo,'-c','core.fsmonitor=false','-c','core.hooksPath=/dev/null','-c','core.untrackedCache=false'];
const git=args=>execFileSync('/usr/bin/git',[...gitPrefix,...args],{cwd:repo,env:gitEnv,encoding:'utf8',timeout:30000,maxBuffer:65536});
const controls=[cfg.coreSource.snapshot,cfg.coreSource.admission,cfg.coreSource.seal,cfg.coreSource.overlapEvidence,cfg.sourceLedger,cfg.distOutputManifest,cfg.targetPreflight,cfg.ttSourceIndex,...cfg.ttSourceParts.map(p=>p.pin),cfg.sourceNamespace,cfg.sourceRuntimeMetadata,cfg.preparedCopyGuardAcceptance,cfg.metadataFixtureEvidence,cfg.stageArchive];
function guardStatic(){guardOwner();check(cfg.gitConfig);assert.equal(git(['rev-parse','HEAD']).trim(),expectedHead);assert.equal(git(['status','--porcelain=v1','--untracked-files=all']),'','Unexpected repository change');for(const p of [...Object.values(cfg.code),...controls])check(p);assert.deepEqual(directoryPin(owner.phaseTmp),tmp)}
function errorData(error,depth=0){
 if(depth>4)return{message:'Nested error depth exceeded'};
 const value={name:String(error?.name??'Error').slice(0,256),message:String(error?.message??error).slice(0,4096),stack:String(error?.stack??'').slice(0,8192)};
 if(error?.cause)value.cause=errorData(error.cause,depth+1);
 if(error instanceof AggregateError)value.errors=error.errors.slice(0,8).map(e=>errorData(e,depth+1));
 return value;
}
const outputNames=new Set(['before.json','copy-result.json','outputs.json','driver-result.json']);let progressSequence=0;
function saveRecord(name,value){
 assert.ok(outputNames.has(name)||/^progress-[0-9]{2}\.json$/.test(name));guardOwner();
 const path=join(ownedRoot,name),bytes=Buffer.from(JSON.stringify(value,null,2)+'\n');assert.ok(bytes.length<=65536);assert.throws(()=>lstatSync(path),{code:'ENOENT'});
 const fd=openSync(path,'wx',0o600),errors=[];let id;
 try{writeFileSync(fd,bytes);fsyncSync(fd);id=full(fstatSync(fd,{bigint:true}))}catch(e){errors.push(e)}
 try{closeSync(fd)}catch(e){errors.push(e)}if(errors.length)throw new AggregateError(errors,'Refresh receipt write or close failed');
 const actual=checkedFile(path,65536);assert.ok(actual.content.equals(bytes));assert.deepEqual(actual.identity,id);assert.equal(lstatSync(path,{bigint:true}).nlink,1n);guardOwner();return{path,bytes:actual.bytes,sha256:actual.sha256,identity:actual.identity};
}
async function awaitStart(){
 let timer,onMessage,onDisconnect;
 try{await new Promise((resolve,reject)=>{
  onMessage=value=>{try{assert.deepEqual(Object.keys(value).sort(),['kind','nonce','parentPid','pid']);assert.equal(value.kind,'start-stage-refresh');assert.equal(value.nonce,owner.nonce);assert.equal(value.parentPid,process.ppid);assert.equal(value.pid,process.pid);resolve()}catch(e){reject(e)}};
  onDisconnect=()=>reject(Error('Refresh supervisor disconnected before start'));process.once('message',onMessage);process.once('disconnect',onDisconnect);
  timer=setTimeout(()=>reject(Error('Owned refresh start gate timed out')),10000);
  process.send({kind:'stage-refresh-ready',nonce:owner.nonce,pid:process.pid},e=>{if(e)reject(e)});
 })}finally{clearTimeout(timer);process.removeListener('message',onMessage);process.removeListener('disconnect',onDisconnect)}
}
const result={schema:'launcher-stage-refresh-driver/v1',head:expectedHead,nonce:owner.nonce,started:new Date().toISOString(),complete:false,progress:[],limits:{onlyFourApprovedProductStageFilesMayChange:true,stockStagerResolverBuildPackageOrInstallInvoked:false,applicationOrGuiLaunched:false,productNativeAddonOrProductNativeHelperExecuted:false,thirdPartyRaycastExtensionCommandExecuted:false,hostileSameUidOrAtomicCasSafetyClaimed:false,fullGoalComplete:false}};
try{
 await awaitStart();guardStatic();check(cfg.node);
 const {readPinnedJsonArray}=await import(pathToFileURL(cfg.code.jsonArray.path).href),{loadPinnedJsonParser}=await import(pathToFileURL(cfg.code.parser.path).href),{comparePinnedGzipTree}=await import(pathToFileURL(cfg.code.sealedTree.path).href),{createNodeInventoryPorts}=await import(pathToFileURL(cfg.code.ports.path).href),{createInventoryTreeVerifier}=await import(pathToFileURL(cfg.code.verifier.path).href),{refreshPinnedFiles,createDesktopRefreshPlan}=await import(pathToFileURL(cfg.code.refresh.path).href),{createRefreshMetadataDigest}=await import(pathToFileURL(cfg.code.metadata.path).href);
 const Parser=loadPinnedJsonParser(),io=createNodeInventoryPorts(repo);
 const preflight=JSON.parse(check(cfg.targetPreflight,true).content.toString('utf8')),files=createDesktopRefreshPlan(preflight.files),targets=new Map(files.map(r=>[r.target,r]));
 assert.deepEqual(owner.scope,files.map(f=>f.target));assert.equal(files.reduce((n,f)=>n+f.sourcePin.bytes-f.targetPin.bytes,0),cfg.expectedDeltaBytes);
 const directories=preflight.directories.map(p=>({path:p.path,identity:{...p.identity}})),cacheDir=directories.find(p=>p.path==='.cache');assert.ok(cacheDir);
 assert.equal(owner.cacheParent.path,join(repo,'.cache'));assert.deepEqual(owner.cacheParent.before,cacheDir.identity);
 for(const key of ['dev','ino','uid','mode'])assert.equal(owner.cacheParent.after[key],cacheDir.identity[key]);
 cacheDir.identity={...owner.cacheParent.after};
 const sourceRows=[],rowDigest=createHash('sha256');
 const sourceSeal=await readPinnedJsonArray({source:cfg.coreSource.snapshot,Parser,arrayKey:'inputs',expectedCount:cfg.coreSource.rows,onRow(row){assert.equal(row.type,'file');assert.ok(sourceRows.length<5000);sourceRows.push({...row,identity:{...row.identity}});rowDigest.update(JSON.stringify(row)+'\n')}});
 assert.equal(rowDigest.digest('hex'),cfg.coreSource.rowSha256);assert.equal(sourceSeal.complete,true);
 const admission=JSON.parse(check(cfg.coreSource.admission,true).content.toString('utf8'));assert.equal(admission.accepted,true);assert.equal(admission.observedTerminal.exitCode,0);assert.deepEqual(admission.dataset,cfg.coreSource.snapshot);
 const targetPaths=new Set(files.map(f=>join(repo,f.target)));for(const row of sourceRows)assert.ok(!targets.has(row.path)&&!targetPaths.has(row.canonicalPath),'Refresh overlaps protected core source');
 const distManifest=JSON.parse(check(cfg.distOutputManifest,true).content.toString('utf8'));assert.equal(distManifest.outputs.length,225);assert.deepEqual(distManifest.dist,cfg.expectedDist);
 const ttIndex=JSON.parse(check(cfg.ttSourceIndex,true).content.toString('utf8'));assert.equal(ttIndex.fileCount,678);assert.equal(ttIndex.bytes,37063102);assert.deepEqual(ttIndex.parts,cfg.ttSourceParts);
 const supplemental=[],seenSources=new Set();
 for(const part of cfg.ttSourceParts){
  const rows=JSON.parse(check(part.pin,true).content.toString('utf8')).checks;assert.equal(rows.length,part.count);
  for(const row of rows){
   assert.equal(row.authority,'recorded-tocktutor-build-manifest-sha-only');assert.ok(!seenSources.has(row.source));seenSources.add(row.source);
   const actual=row.observedSource;assert.equal(actual.absolutePath,join(repo,row.source));assert.equal(actual.bytes,row.expectedByteCap);assert.equal(actual.sha256,row.expectedSha256);assert.equal(row.oldTarget.sha256,row.expectedSha256);
   const values=actual.full7.split(':');assert.equal(values.length,7);const id=Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map((key,i)=>[key,values[i]]));
   supplemental.push({path:row.source,canonicalPath:actual.absolutePath,bytes:actual.bytes,sha256:actual.sha256,identity:id});
  }
 }
 assert.equal(supplemental.length,678);assert.equal(supplemental.reduce((n,r)=>n+r.bytes,0),37063102);
 const namespace=JSON.parse(check(cfg.sourceNamespace,true).content.toString('utf8'));assert.equal(namespace.namespaceComplete,true);assert.equal(namespace.sourceFiles,679);assert.equal(namespace.directories.length,10);
 const namesByDirectory=new Map(namespace.directories.map(row=>[row.path,new Set()]));
 for(const row of [...supplemental.map(r=>r.path),...cfg.smallSourcePins.map(p=>p.path.slice(repo.length+1))])if(namesByDirectory.has(dirname(row)))namesByDirectory.get(dirname(row)).add(basename(row));
 for(const row of namespace.directories)if(namesByDirectory.has(dirname(row.path)))namesByDirectory.get(dirname(row.path)).add(basename(row.path));
 function verifyNamespace(){
  for(const row of namespace.ancestorDirectoryPins)assert.deepEqual(directoryPin(join(repo,row.path)),row.identity);
  for(const row of namespace.directories){
   assert.deepEqual(io.stat(row.path),row.identity);const expected=[...namesByDirectory.get(row.path)].sort();assert.equal(expected.length,row.children);
   const digest=createHash('sha256');for(const name of expected)digest.update(JSON.stringify(name)+'\n');assert.equal(digest.digest('hex'),row.namesSha256);
   const listed=io.names(row.path,expected.length,expected.reduce((n,s)=>n+Buffer.byteLength(s),0));assert.equal(listed.complete,true);assert.deepEqual([...listed.names].sort(),expected);
  }
  for(const row of namespace.directories)assert.deepEqual(io.stat(row.path),row.identity);
  for(const row of namespace.ancestorDirectoryPins)assert.deepEqual(directoryPin(join(repo,row.path)),row.identity);
 }
 function checkSource(row,hashBody){
  const path=join(repo,row.path);assert.deepEqual(full(lstatSync(path,{bigint:true})),row.identity);assert.equal(realpathSync(path),row.canonicalPath);
  if(hashBody){const actual=checkedFile(row.canonicalPath,Math.max(1,row.bytes),false);assert.equal(actual.bytes,row.bytes);assert.equal(actual.sha256,row.sha256);assert.deepEqual(actual.identity,row.identity)}
 }
 function verifySources(hashBody){
  let bytes=0;for(const row of sourceRows){checkSource(row,hashBody);bytes+=row.bytes}assert.equal(bytes,cfg.coreSource.bytes);
  for(const row of supplemental)checkSource(row,hashBody);
  for(const pin of cfg.smallSourcePins){if(hashBody)check(pin);else assert.deepEqual(full(lstatSync(pin.path,{bigint:true})),pin.identity);assert.equal(lstatSync(pin.path,{bigint:true}).nlink,1n)}
  for(const row of [...sourceRows,...supplemental])checkSource(row,false);verifyNamespace();
  return{coreFiles:sourceRows.length,coreBytes:bytes,supplementalFiles:678,supplementalBytes:37063102,smallSources:3,namespaceDirectories:10,hashBodiesVerified:hashBody,sourceSeal};
 }
 function verifyDist(){
  const d=cfg.expectedDist,v=createInventoryTreeVerifier(io,{root:'dist',uid:501,expectedEntries:d.entries,expectedFiles:d.files,expectedDirectories:d.directories,expectedSymlinks:d.symlinks,expectedFileBytes:d.fileBytes});
  for(const row of distManifest.outputs)v.consume(row);v.finish();const result=v.verifyPostRead();assert.deepEqual(result,d);
  for(const row of files){const path=join(repo,row.source);assert.deepEqual(full(lstatSync(path,{bigint:true})),row.sourcePin.identity);assert.equal(lstatSync(path,{bigint:true}).nlink,1n)}
  return result;
 }
 async function verifyStage(label,after){
  const before=cfg.expectedStageBefore,archive=cfg.stageArchive,expectedBytes=after?cfg.expectedStageAfterFileBytes:before.fileBytes;let count=0,targetRows=0,stable;
  const logical=createHash('sha256');
  const compared=await comparePinnedGzipTree({source:{path:archive.path,bytes:archive.bytes,sha256:archive.sha256,identity:archive.identity,headerHex:archive.headerHex,decodedBytes:archive.footerIsize,crc32:archive.footerCrc32},Parser,arrayKey:'stage',expectedCount:before.entries,maxExpandedBytes:archive.footerIsize,timeoutMs:300000,createTree(){
   const v=createInventoryTreeVerifier(io,{root:'.stage',uid:501,expectedEntries:before.entries,expectedFiles:before.files,expectedDirectories:before.directories,expectedSymlinks:before.symlinks,expectedFileBytes:expectedBytes});
   const physical=createRefreshMetadataDigest({targets:files.map(f=>f.target),expectedEntries:before.entries});
   return{
    consume(original){
     let row=original;if(targets.has(row.path)){const target=targets.get(row.path);assert.equal(row.bytes,target.targetPin.bytes);assert.equal(row.sha256,target.targetPin.sha256);assert.equal(row.mode,33188);targetRows++;if(after)row={path:row.path,bytes:target.sourcePin.bytes,sha256:target.sourcePin.sha256,mode:row.mode}}
     v.consume(row);physical.consume(row.path,io.stat(row.path));logical.update(JSON.stringify(row)+'\n');count++;
     if(count%25000===0)console.log(JSON.stringify({event:'stage-refresh-inventory-progress',label,entries:count,accepted:false}));
    },
    finish(){const state=v.finish();stable=physical.finish();return{...state,stableMetadata:stable}},
    verifyPostRead(){return{...v.verifyPostRead(),stableMetadata:stable}}
   };
  }});
  assert.equal(count,before.entries);assert.equal(targetRows,4);assert.equal(compared.rows,before.entries);assert.equal(compared.source.complete,true);assert.equal(compared.source.expandedSha256,before.expandedSha256);assert.equal(compared.tree.postReadVerified,true);
  if(!after)assert.equal(compared.tree.metadataSha256,before.physicalMetadataSha256);
  assert.equal(compared.tree.fileBytes,expectedBytes);assert.equal(compared.tree.stableMetadata.entries,before.entries);
  return{...compared,logicalRowsSha256:logical.digest('hex'),matchedTargetRows:targetRows,appliedExpectedOverrides:after?4:0};
 }
 result.inputsBefore=verifySources(true);result.distBefore=verifyDist();result.stageBefore=await verifyStage('before',false);
 guardStatic();verifySources(false);
 for(const row of directories)assert.deepEqual(full(lstatSync(join(repo,row.path),{bigint:true})),row.identity);
 result.beforeReceipt=saveRecord('before.json',{...result,config:configPin,files,directories,complete:false});
 // No await between these final immutable-source guards and the copy protocol.
 verifySources(false);guardStatic();
 const copy=refreshPinnedFiles({base:repo,owner:{path:ownedRoot,identity:owner.root,marker},directories,files,onProgress(event){
  assert.ok(progressSequence<32);const name='progress-'+String(progressSequence++).padStart(2,'0')+'.json';
  const pin=saveRecord(name,{schema:'launcher-stage-refresh-copy-progress/v1',head:expectedHead,nonce:owner.nonce,phase:event.phase,receipt:event.receipt});
  result.progress.push({phase:event.phase,pin});console.log(JSON.stringify({event:'stage-refresh-copy-progress',phase:event.phase,pin}));
 }});
 result.refreshReturned=true;assert.equal(copy.status,'complete');assert.equal(copy.replacements.length,4);
 result.copyReceipt=saveRecord('copy-result.json',copy);
 result.copySummary={status:copy.status,prepared:copy.prepared.length,replacements:copy.replacements.length,progressRecords:result.progress.length};
 guardStatic();result.inputsAfter=verifySources(true);result.distAfter=verifyDist();result.stageAfter=await verifyStage('after',true);
 assert.equal(result.stageAfter.tree.stableMetadata.sha256,result.stageBefore.tree.stableMetadata.sha256,'Unapproved stage physical metadata changed');
 for(const replacement of copy.replacements){check(replacement.published);assert.equal(lstatSync(replacement.published.path,{bigint:true}).nlink,1n);check(replacement.backup);assert.throws(()=>lstatSync(replacement.temporary.path),{code:'ENOENT'})}
 for(const row of copy.parentDirectories)assert.deepEqual(full(lstatSync(join(repo,row.path),{bigint:true})),row.identity);
 result.outputManifest=saveRecord('outputs.json',{schema:'launcher-owned-stage-refresh-outputs/v1',head:expectedHead,nonce:owner.nonce,config:configPin,sourceStageArchive:cfg.stageArchive,stageBefore:result.stageBefore.tree,stageAfter:result.stageAfter.tree,logicalRowsSha256:result.stageAfter.logicalRowsSha256,dist:result.distAfter,files:copy.replacements,parents:copy.parentDirectories});
 guardStatic();verifySources(false);
 for(const replacement of copy.replacements)assert.deepEqual(full(lstatSync(replacement.published.path,{bigint:true})),replacement.published.identity);
 result.complete=true;
}catch(error){result.error=errorData(error);if(error?.receipt)result.failedCopy=error.receipt;process.exitCode=1}
finally{
 result.finished=new Date().toISOString();
 try{const pin=saveRecord('driver-result.json',result);console.log(JSON.stringify({event:'stage-refresh-driver-terminal',complete:result.complete,error:result.error??null,result:pin}))}catch(error){process.exitCode=1;console.log(JSON.stringify({event:'stage-refresh-driver-result-save-failed',error:errorData(error),complete:false}))}
 if(process.connected)process.disconnect();
}
if(!result.complete)process.exitCode=1;
