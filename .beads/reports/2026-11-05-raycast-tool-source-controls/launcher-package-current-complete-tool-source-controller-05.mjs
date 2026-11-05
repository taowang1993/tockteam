const observationStartedNs=process.hrtime.bigint()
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



const scopePin={"name":"launcher-package-current-complete-tool-source-scope-03.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-complete-tool-source-scope-03.json","bytes":14422,"sha256":"1b709bfc02f786e244a48f446db57cf7f722f903b0bb00905b0a37fd24fcc269","identity":{"dev":"16777234","ino":"522064227","uid":"501","mode":"33152","size":"14422","mtimeNs":"1793834543265463562","ctimeNs":"1793834543265463562"}},idKeys=['dev','ino','uid','mode','size','mtimeNs','ctimeNs'];
const nodeId={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'};
const fixedEnv={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'};
const nativeFs=await import('node:fs');
let scope,phase='own-input-preflight',observationRoot,observationIdentity;
const metadataPins=new Map(),expectedFs=new Map(),contexts=new Map(),selectedDirs=new Map(),sourceFds=new Map(),sourceDirs=new Set(),chainCache=new Map();
const state={failed:false,metadataComplete:false,coreFsCalls:0,logicalPortCalls:0,readCalls:0,payloadBytes:0,eofProbes:0,unknownBytesOnReadThrow:false,
 fileOpens:0,fileCloseAttempts:0,fileCloses:0,dirOpens:0,dirReads:0,dirEofs:0,dirCloseAttempts:0,dirCloses:0,hashAttempts:0,hashSuccesses:0,
 metadataEntries:0,metadataDirectories:0,finalIdentities:0,closeErrors:[],lastOperation:null};
let metadataBytes=0,bodyComplete=false;const owned=[],ownedNames=new Set(),witnessShards=[],rootSummaryPins=[];let ownedBytes=0,pending=[],pendingFirst=0,witnessCount=0;
function deadline(){assert.ok(process.hrtime.bigint()-observationStartedNs<60000000000n,'Complete-tool source deadline exceeded')}
function controlMetadata(p){assert.equal(realpathSync(p.path),p.path);const s=lstatSync(p.path,{bigint:true});assert.ok(s.isFile()&&!s.isSymbolicLink()&&s.uid===BigInt(process.getuid())&&(s.mode&0o022n)===0n);assert.deepEqual(full(s),p.identity);assert.equal(s.size,BigInt(p.bytes))}
function controls(){deadline();assert.deepEqual({...process.env},fixedEnv);assert.equal(realpathSync(process.execPath),process.execPath);assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),nodeId);assert.deepEqual(folderIdentity(),bootstrapFolder);controlMetadata(scopePin);controlMetadata({path:helperPath,bytes:12476,identity:helperIdentity});if(scope)for(const p of scope.modules)controlMetadata(p);deadline()}
function readOwn(p){controls();const f=checkedFile(p.path,65536,true);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);if(metadataPins.has(p.path))assert.deepEqual(metadataPins.get(p.path),p);else{metadataPins.set(p.path,p);metadataBytes+=p.bytes;assert.ok(metadataPins.size<=160&&metadataBytes<=4194304)}controls();return JSON.parse(f.content)}
function putExpected(path,identity,kind,detail={}){
 assert.ok(typeof path==='string'&&(path.startsWith(repo+'/')||path===repo));assert.ok(Buffer.byteLength(path)<=4096);
 assert.deepEqual(Object.keys(identity).sort(),idKeys.slice().sort());assert.equal(identity.uid,'501');
 const mode=BigInt(identity.mode);assert.equal(mode&0o022n,0n);assert.equal(mode&0o7000n,0n);assert.equal(mode&0o170000n,kind==='directory'?0o040000n:0o100000n);
 if(expectedFs.has(path)){assert.deepEqual(expectedFs.get(path).identity,identity);assert.equal(expectedFs.get(path).kind,kind);Object.assign(expectedFs.get(path),detail)}
 else expectedFs.set(path,{path,identity,kind,...detail});
}
function fail(error,operation){state.failed=true;if(operation)state.lastOperation=operation;return error}
function sourceOperation(kind,path,fn){
 if(state.failed)throw new Error('Source IO stopped after failure');
 try{assert.ok(!['own-input-preflight','complete'].includes(phase));state.lastOperation={kind,path};assert.ok(++state.logicalPortCalls<=2000000);controls();const value=fn();controls();return value}catch(error){throw fail(error,{kind,path})}
}
function coreCall(kind,fn,closing=false,onReturn){
 try{
  if(!closing){assert.equal(state.failed,false);deadline()}
  if(!closing){const reserve=sourceFds.size+sourceDirs.size+((kind==='openSync'||kind==='opendirSync')?1:0);assert.ok(state.coreFsCalls+1+reserve<=4000000,'Source core call budget includes owned-close reserve')}state.coreFsCalls++;
  const value=fn();if(onReturn)onReturn(value);if(!closing)deadline();return value;
 }catch(error){throw fail(error)}
}
function nativeCall(kind,args,closing=false,onReturn){return coreCall(kind,()=>nativeFs[kind](...args),closing,onReturn)}
function sourceGit(args){
 controls();checkGitConfig();deadline();const remainingMs=Number((60000000000n-(process.hrtime.bigint()-observationStartedNs))/1000000n);assert.ok(remainingMs>0);
 const result=execFileSync('/usr/bin/git',[...gitBase,...args],{cwd:repo,env:gitEnvironment,maxBuffer:65536,timeout:Math.min(30000,remainingMs)});
 deadline();checkGitConfig();controls();return result;
}
function expected(path){assert.ok(expectedFs.has(path),'Unregistered source path: '+path);return expectedFs.get(path)}
function validateSourceStat(path,stat){
 const item=expected(path);assert.deepEqual(full(stat),item.identity,'Known source identity changed: '+path);
 assert.equal(stat.uid,501n);assert.equal(stat.mode&0o022n,0n);assert.equal(stat.mode&0o7000n,0n);
 if(item.kind==='file'){assert.ok(stat.isFile()&&!stat.isSymbolicLink());assert.equal(stat.nlink,1n,'Source file must have one link: '+path)}
 else assert.ok(stat.isDirectory()&&!stat.isSymbolicLink());return stat;
}
function parentChain(path){
 let result=chainCache.get(path);if(result)return result;
 result=[];for(let current=path;;current=dirname(current)){assert.equal(expected(current).kind,'directory');result.push(current);if(current===repo)break}
 result.reverse();chainCache.set(path,result);return result;
}
// Trusted synchronous ports must compare each directory with its already-known
// full identity. This helper neither captures a new baseline nor owns handles.
function guardKnownCanonicalAncestors(path,parentChain,validateSourceStat,nativeCall,deadline){
 const chain=parentChain(path);assert.ok(Array.isArray(chain)&&chain.length>0&&chain.at(-1)===path)
 for(const current of chain){deadline();validateSourceStat(current,nativeCall('lstatSync',[current,{bigint:true}]));deadline()}
 assert.equal(nativeCall('realpathSync',[path]),path);deadline()
}
function guardChain(path){return guardKnownCanonicalAncestors(path,parentChain,validateSourceStat,nativeCall,deadline)}
function closeFile(fd){
 const item=sourceFds.get(fd);assert.ok(item,'Only a live owned source FD may close');state.fileCloseAttempts++;
 try{nativeCall('closeSync',[fd],true);state.fileCloses++;item.closed=true}catch(error){state.closeErrors.push({kind:'file',path:item.path,message:String(error).slice(0,512)});throw fail(error,{kind:'close-file',path:item.path})}
 finally{sourceFds.delete(fd)}
}
function closeDirectory(token){
 assert.ok(sourceDirs.has(token));state.dirCloseAttempts++;
 try{coreCall('dir.closeSync',()=>token.native.closeSync(),true);state.dirCloses++;token.closed=true}catch(error){state.closeErrors.push({kind:'directory',path:token.path,message:String(error).slice(0,512)});throw fail(error,{kind:'close-directory',path:token.path})}
 finally{sourceDirs.delete(token)}
}
const sourceIo={
 lstatSync(path,options){return sourceOperation('lstat',path,()=>{expected(path);assert.deepEqual(options,{bigint:true});const parent=path===repo?repo:dirname(path);guardChain(parent);const value=validateSourceStat(path,nativeCall('lstatSync',[path,options]));guardChain(parent);return value})},
 realpathSync(path){return sourceOperation('realpath',path,()=>{expected(path);const parent=path===repo?repo:dirname(path);guardChain(parent);const actual=nativeCall('realpathSync',[path]);assert.equal(actual,path);validateSourceStat(path,nativeCall('lstatSync',[path,{bigint:true}]));guardChain(parent);return actual})},
 openSync(path,flags){return sourceOperation('open-file',path,()=>{
  assert.equal(phase,'payload');assert.equal(state.metadataComplete,true);const item=expected(path);assert.equal(item.kind,'file');assert.ok(item.record);assert.equal(flags,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
  assert.equal(sourceFds.size,0);assert.ok(state.fileOpens<6820);guardChain(dirname(path));validateSourceStat(path,nativeCall('lstatSync',[path,{bigint:true}]));
  const fd=nativeCall('openSync',[path,flags],false,ownedFd=>{sourceFds.set(ownedFd,{path,identity:item.identity,bytes:item.record.row.bytes,returnedBytes:0,readCalls:0,eofProbes:0,closed:false});state.fileOpens++});
  guardChain(dirname(path));return fd;
 })},
 fstatSync(fd,options){const item=sourceFds.get(fd);return sourceOperation('fstat',item?.path,()=>{assert.ok(item);assert.deepEqual(options,{bigint:true});return validateSourceStat(item.path,nativeCall('fstatSync',[fd,options]))})},
 readSync(fd,buffer,offset,length,position){const item=sourceFds.get(fd);return sourceOperation('read-file',item?.path,()=>{
  assert.equal(phase,'payload');assert.equal(state.metadataComplete,true);assert.ok(item);assert.ok(Buffer.isBuffer(buffer)&&buffer.length===65536);assert.equal(offset,0);assert.equal(position,null);
  assert.ok(Number.isSafeInteger(length)&&length>=1&&length<=Math.min(65536,item.bytes+1-item.returnedBytes));assert.ok(state.readCalls<131072);
  guardChain(dirname(item.path));validateSourceStat(item.path,nativeCall('fstatSync',[fd,{bigint:true}]));
  const count=coreCall('readSync',()=>{state.readCalls++;item.readCalls++;try{return nativeFs.readSync(fd,buffer,offset,length,position)}catch(error){state.unknownBytesOnReadThrow=true;throw error}},false,returned=>{
   assert.ok(Number.isSafeInteger(returned)&&returned>=0&&returned<=length);state.payloadBytes+=returned;item.returnedBytes+=returned;
   assert.ok(state.payloadBytes<=70493976&&item.returnedBytes<=item.bytes);if(returned===0){state.eofProbes++;item.eofProbes++;assert.equal(item.returnedBytes,item.bytes)}
  });
  validateSourceStat(item.path,nativeCall('fstatSync',[fd,{bigint:true}]));guardChain(dirname(item.path));return count;
 })},
 closeSync(fd){closeFile(fd)},
 opendirSync(path,options){return sourceOperation('open-directory',path,()=>{
  const selected=selectedDirs.get(path);assert.ok(selected);assert.deepEqual(options,{encoding:'buffer',bufferSize:32});assert.equal(sourceDirs.size,0);assert.ok(state.dirOpens<2847);
  guardChain(path);let token;const native=nativeCall('opendirSync',[path,options],false,handle=>{token={path,native:handle,closed:false,eof:false};sourceDirs.add(token);state.dirOpens++});guardChain(path);
  return {
   readSync(){return sourceOperation('read-directory',path,()=>{assert.ok(sourceDirs.has(token));assert.equal(token.eof,false);assert.ok(state.dirReads<25368);guardChain(path);
    const entry=coreCall('dir.readSync',()=>{state.dirReads++;return native.readSync()},false,returned=>{if(returned===null){token.eof=true;state.dirEofs++}});
    if(entry!==null){assert.ok(Buffer.isBuffer(entry.name));const name=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(entry.name);assert.ok(entry.name.equals(Buffer.from(name,'utf8')));assert.ok(selected.nameSet.has(name),'Unexpected selected-directory name: '+path+'/'+name)}
    guardChain(path);return entry;
   })},
   closeSync(){closeDirectory(token)}
  };
 })},
 readlinkSync(){throw fail(new Error('Selected tool payload scope has no symlinks'),{kind:'unexpected-readlink'})}
};
function ownGuard(){
 assert.deepEqual(folderIdentity(),bootstrapFolder);assert.equal(realpathSync(observationRoot),observationRoot);assert.deepEqual(full(lstatSync(observationRoot,{bigint:true})),observationIdentity);assert.deepEqual(readdirSync(observationRoot).sort(),[...ownedNames].sort());
}
function saveOwn(name,content,cap=65536){
 const bytes=Buffer.from(content);assert.ok(bytes.length<=cap&&cap<=65536);assert.ok(owned.length<160&&ownedBytes+bytes.length<=4194304);assert.equal(basename(name),name);assert.equal(ownedNames.has(name),false);ownGuard();
 const path=join(observationRoot,name);assert.throws(()=>lstatSync(path),{code:'ENOENT'});const fd=openSync(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600),errors=[];let identity;
 try{writeFileSync(fd,bytes);fsyncSync(fd);identity=full(fstatSync(fd,{bigint:true}));assert.equal(identity.size,String(bytes.length));assert.equal(Number(identity.mode)&0o777,0o600)}catch(e){errors.push(e)}
 try{closeSync(fd)}catch(e){errors.push(e)}if(errors.length===1)throw errors[0];if(errors.length>1)throw new AggregateError(errors,'Own metadata write/close failed',{cause:errors[0]});
 const next=full(lstatSync(observationRoot,{bigint:true}));for(const k of ['dev','ino','uid','mode'])assert.equal(next[k],observationIdentity[k]);observationIdentity=next;ownedNames.add(name);
 const f=checkedFile(path,65536,false);assert.equal(f.bytes,bytes.length);assert.equal(f.sha256,hash(bytes));assert.deepEqual(f.identity,identity);
 for(const value of Object.values(f.identity))assert.ok(typeof value==='string'&&value.length<=64);const pin={name,path,bytes:f.bytes,sha256:f.sha256,identity:f.identity};owned.push(pin);ownedBytes+=pin.bytes;ownGuard();return pin;
}
function witnessBody(rows=pending,first=pendingFirst){return JSON.stringify({schema:'current-complete-tool-source-witness-shard/v1',firstWitnessIndex:first,witnessCount:rows.length,rows,provisionalUntilCallerAcceptance:true})+'\n'}
function flushWitness(){if(!pending.length)return;const p=saveOwn('witness-'+String(witnessShards.length).padStart(3,'0')+'.json',witnessBody(),32768);witnessShards.push({...p,firstWitnessIndex:pendingFirst,witnessCount:pending.length});pendingFirst+=pending.length;pending=[]}
function emit(value){assert.ok(Buffer.byteLength(JSON.stringify(value))<=65536);const joined=[...pending,value];if(Buffer.byteLength(witnessBody(joined))>32768){flushWitness();assert.ok(Buffer.byteLength(witnessBody([value]))<=32768)}pending.push(value);witnessCount++;assert.ok(witnessCount<=9000)}
function syncDir(path,id){const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[];try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),id);fsyncSync(fd)}catch(e){errors.push(e)}try{closeSync(fd)}catch(e){errors.push(e)}if(errors.length)throw new AggregateError(errors,'Own directory sync/close failed');assert.deepEqual(full(lstatSync(path,{bigint:true})),id)}
function snapshotState(){return {...state,livePayloadFds:sourceFds.size,liveDirectoryHandles:sourceDirs.size,sourceCloseUncertain:state.closeErrors.length>0,elapsedNs:String(process.hrtime.bigint()-observationStartedNs)}}
function preflightOutputEnvelope(inputManifest){
 let rowBytes=0,maxRowBytes=0,rows=0;
 function measure(row){const bytes=Buffer.byteLength(JSON.stringify(row))+1;rowBytes+=bytes;maxRowBytes=Math.max(maxRowBytes,bytes);rows++}
 for(const d of selectedDirs.values())measure({kind:'directory-names-preflight',recordIndex:d.item.recordIndex,builderIndex:d.item.context.plan.builderIndex,children:d.names.length,namesArraySha256:'0'.repeat(64),sourceClosed:true,sourceIdentityMatched:true});
 for(const ctx of contexts.values())for(const item of ctx.records)if(item.row.directory!==true)measure({kind:'file-body',recordIndex:item.recordIndex,builderIndex:ctx.plan.builderIndex,bytes:item.row.bytes,sha256:item.row.sha256,sourceClosed:true,sourceIdentityMatched:true,readCalls:131072,eofProbes:1});
 assert.equal(rows,7769);assert.ok(maxRowBytes<32768-500);
 // Each nonfinal greedy shard contains more than this many row bytes.
 // The 500-byte allowance exceeds the maximum shard header and decimal counters.
 const maximumWitnessShards=Math.ceil(rowBytes/(32768-500-maxRowBytes))+1;
 const maximumWitnessBytes=rowBytes+500*maximumWitnessShards;
 const fakeIdentity=Object.fromEntries(idKeys.map(key=>[key,'9'.repeat(64)]));
 const upperPin=(name,bytes=65536)=>({name,path:join(observationRoot,name),bytes,sha256:'0'.repeat(64),identity:fakeIdentity});
 const upperWitnessPins=Array.from({length:maximumWitnessShards},(_,i)=>upperPin('witness-'+String(i).padStart(3,'0')+'.json'));
 const upperRootPins=[];let rootBytes=0;
 const summaries=[...contexts.values()].map(({plan:p})=>({builderIndex:p.builderIndex,entries:p.entries,files:p.files,directories:p.directories,symlinks:0,fileBytes:p.fileBytes,metadataSha256:'0'.repeat(64),sourceTreePostReadVerified:true,sourceBodyHashesMatched:true}));
 for(let i=0;i<summaries.length;i+=32){const name='root-summaries-'+String(upperRootPins.length).padStart(2,'0')+'.json',bytes=Buffer.byteLength(JSON.stringify({schema:'current-complete-tool-source-root-summary-shard/v1',firstBuilderIndex:i,rows:summaries.slice(i,i+32)})+'\n');assert.ok(bytes<=32768);rootBytes+=bytes;upperRootPins.push(upperPin(name,bytes))}
 const indexedPins=[...owned,...upperWitnessPins,...upperRootPins],upperIndexPins=[];let indexBytes=0;
 for(let i=0;i<indexedPins.length;i+=32){const name='file-index-'+String(upperIndexPins.length).padStart(2,'0')+'.json',bytes=Buffer.byteLength(JSON.stringify({schema:'current-complete-tool-source-file-index/v1',firstFileIndex:i,pins:indexedPins.slice(i,i+32)})+'\n');assert.ok(bytes<=32768);indexBytes+=bytes;upperIndexPins.push(upperPin(name,bytes))}
 // The fixed reserve includes every remaining scalar, state counter, path,
 // scope/root identity and the envelope itself; only the listed pin arrays vary.
 const maximumResultBytes=16384+Buffer.byteLength(JSON.stringify({fileIndexPins:upperIndexPins,rootSummaryPins:upperRootPins,inputManifest}));
 assert.ok(maximumResultBytes<=65536);
 const maximumOwnFilesReserved=indexedPins.length+upperIndexPins.length+2; // Result plus one failure receipt.
 const maximumOwnBytesReserved=ownedBytes+maximumWitnessBytes+rootBytes+indexBytes+maximumResultBytes+65536;
 assert.ok(maximumOwnFilesReserved<=160&&maximumOwnBytesReserved<=4194304);
 return Object.freeze({preflightBeforeAnyPackageFilesystemQuery:true,expectedWitnesses:rows,maximumWitnessRowBytes:maxRowBytes,maximumWitnessShards,maximumWitnessBytes,maximumResultBytes,maximumOwnFilesReserved,maximumOwnBytesReserved,outputIdentityFieldLengthCap:64,failureReceiptBytesReserved:65536});
}
let finalResult,rootResults=[],observationError;
try{
 controls();scope=readOwn(scopePin);assert.equal(scope.schema,'complete-current-packaging-tool-source-scope/v1');assert.equal(scope.head,'ca2cc4c653384192643b5986002d3ff94389b6d2');
 const expectation=readOwn(scope.inputs.expectations),ancestors=readOwn(scope.inputs.knownAncestors);
 assert.deepEqual(expectation.counts,{roots:262,entries:7769,files:6820,directories:949,symlinks:0,fileBytes:70493976,maxFileBytes:8589312});
 assert.deepEqual(expectation.globalMeasuredLimits,{maxNameBytes:42,maxActiveNameBytes:12523,maxDepth:7,maxFileBytes:8589312});
 assert.equal(ancestors.directories,815);assert.equal(ancestors.roots,262);
 for(const d of scope.knownOuterDirectories)putExpected(d.path,d.identity,'directory',{outer:true});
 const ancestorRows=[];for(const p of ancestors.shards)for(const d of readOwn(p).rows){putExpected(d.path,d.identity,'directory',{ancestor:true});ancestorRows.push(d)}
 assert.equal(ancestorRows.length,815);assert.deepEqual(expectedFs.get(scope.knownPnpmDirectory.path).identity,scope.knownPnpmDirectory.identity);
 let rootCount=0;for(const p of expectation.rootShards){const d=readOwn(p);for(const r of d.rows){assert.equal(r.builderIndex,rootCount);assert.ok(r.entries>=1&&r.maxFileBytes<=8589312&&r.maxNameBytes<=42&&r.maxActiveNameBytes<=12523&&r.maxDepth<=7);
  assert.equal(r.base,dirname(r.sourceRoot.path));assert.equal(r.root,basename(r.sourceRoot.path));assert.deepEqual(expectedFs.get(r.sourceRoot.path).identity,r.sourceRoot.identity);contexts.set(r.builderIndex,{plan:r,records:[],bodyFiles:0,bodyBytes:0});rootCount++}}
 assert.equal(rootCount,262);const recordDigest=createHash('sha256');let recordLineBytes=0,recordCount=0;
 for(const p of expectation.recordShards){const d=readOwn(p);assert.equal(d.firstRecordIndex,recordCount);for(const r of d.records){
  const ctx=contexts.get(r.builderIndex);assert.ok(ctx);const row=r.row;assert.ok(typeof row.path==='string'&&row.path.length>0&&Buffer.byteLength(row.path)<=4096&&Buffer.from(row.path).toString('utf8')===row.path&&!row.path.includes('\0')&&row.path.split('/').every(part=>part&&part!=='.'&&part!=='..'));assert.ok(row.path===ctx.plan.root||row.path.startsWith(ctx.plan.root+'/'));assert.equal(row.mode,Number(r.identity.mode));const directory=row.directory===true;
  assert.deepEqual(Object.keys(row),directory?['path','directory','mode']:['path','bytes','sha256','mode']);const absolute=join(ctx.plan.base,row.path);assert.ok(absolute===ctx.plan.sourceRoot.path||absolute.startsWith(ctx.plan.sourceRoot.path+'/'));
  const item={...r,absolute,recordIndex:recordCount,context:ctx};putExpected(absolute,r.identity,directory?'directory':'file',{record:item});
  ctx.records.push(item);if(directory)selectedDirs.set(absolute,{item,names:[],nameSet:new Set(),nameBytes:0});
  const line=JSON.stringify(r)+'\n';recordDigest.update(line);recordLineBytes+=Buffer.byteLength(line);recordCount++;
 }}
 assert.equal(recordCount,7769);assert.equal(recordLineBytes,expectation.recordLineBytes);assert.equal(recordDigest.digest('hex'),expectation.recordLineSha256);assert.equal(selectedDirs.size,949);assert.equal(expectedFs.size,8324);
 for(const ctx of contexts.values()){
  assert.equal(ctx.records.length,ctx.plan.entries);assert.equal(ctx.records[0].absolute,ctx.plan.sourceRoot.path);
  assert.deepEqual(ctx.records[0].identity,ctx.plan.sourceRoot.identity);const manifest=ctx.records.find(r=>r.absolute===ctx.plan.manifest.path);assert.ok(manifest);assert.deepEqual(manifest.identity,ctx.plan.manifest.identity);assert.equal(manifest.row.bytes,ctx.plan.manifest.bytes);assert.equal(manifest.row.sha256,ctx.plan.manifest.sha256);
  for(const item of ctx.records)if(item.absolute!==ctx.plan.sourceRoot.path){const parent=selectedDirs.get(dirname(item.absolute));assert.ok(parent);const n=basename(item.absolute);assert.equal(parent.nameSet.has(n),false);parent.nameSet.add(n);parent.names.push(n);parent.nameBytes+=Buffer.byteLength(n)}
 }
 for(const selected of selectedDirs.values()){selected.names.sort();assert.ok(selected.names.every(n=>Buffer.byteLength(n)<=42));assert.ok(selected.nameBytes<=12523)}
 for(const p of scope.modules){const f=checkedFile(p.path,65536,true);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity)}
 const portsPin=scope.modules.find(p=>p.name==='launcher-build-tree-node-ports-01.mjs'),treePin=scope.modules.find(p=>p.name==='launcher-package-tree-verifier-01.mjs');assert.ok(portsPin&&treePin);
 controls();const {createNodeInventoryPorts}=await import(pathToFileURL(portsPin.path).href),{createInventoryTreeVerifier}=await import(pathToFileURL(treePin.path).href);controls();
 assert.equal(sourceGit(['rev-parse','HEAD']).toString('utf8').trim(),scope.head);assert.equal(sourceGit(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
 observationRoot=nativeFs.mkdtempSync(join(work,scope.outputs.prefix));assert.equal(dirname(observationRoot),work);assert.equal(realpathSync(observationRoot),observationRoot);observationIdentity=full(lstatSync(observationRoot,{bigint:true}));assert.equal(Number(observationIdentity.mode)&0o777,0o700);assert.deepEqual(readdirSync(observationRoot),[]);
 const inputPins=[...metadataPins.values()],inputIndexPins=[];for(let i=0;i<inputPins.length;i+=32){const rows=inputPins.slice(i,i+32);inputIndexPins.push(saveOwn('input-pins-'+String(inputIndexPins.length).padStart(2,'0')+'.json',JSON.stringify({schema:'current-complete-tool-source-input-pin-shard/v1',pins:rows})+'\n',32768))}
 const inputManifest=saveOwn('metadata-inputs.json',JSON.stringify({schema:'current-complete-tool-source-inputs/v1',scope:scopePin,inputPinShards:inputIndexPins,modulePins:scope.modules,distinctMetadataInputFiles:metadataPins.size,serializedMetadataInputBytes:metadataBytes,normalRetainedFileCap:65536})+'\n');
 const outputEnvelope=preflightOutputEnvelope(inputManifest);
 phase='known-parent-preflight';for(const p of [...scope.knownOuterDirectories,...ancestorRows]){sourceIo.lstatSync(p.path,{bigint:true});sourceIo.realpathSync(p.path)}
 function makePorts(ctx){
  guardChain(ctx.plan.base);const raw=createNodeInventoryPorts(ctx.plan.base,sourceIo);
  return Object.freeze({
   stat(relative){const path=join(ctx.plan.base,relative),item=expected(path).record;assert.ok(item&&item.context===ctx&&relative===item.row.path);return full(sourceIo.lstatSync(path,{bigint:true}))},
   names(relative,countLimit,byteLimit){const path=join(ctx.plan.base,relative),d=selectedDirs.get(path);assert.ok(d);guardChain(ctx.plan.base);assert.ok(countLimit>=d.names.length&&byteLimit>=d.nameBytes);const result=raw.names(relative,d.names.length,d.nameBytes);assert.equal(result.complete,true);assert.deepEqual([...result.names].sort(),d.names);guardChain(ctx.plan.base);return result},
   readLink(){throw fail(new Error('Payload symlinks are outside this scope'))},
   hashFile(relative,bytes,captured,description){
    assert.equal(phase,'payload');const path=join(ctx.plan.base,relative),item=expected(path).record;assert.ok(item&&item.row.directory!==true);assert.equal(item.context,ctx);assert.equal(bytes,item.row.bytes);assert.ok(bytes<=8589312);assert.deepEqual(captured,item.identity);
    assert.deepEqual(description,{path:relative,bytes,sha256:item.row.sha256,mode:item.row.mode});guardChain(ctx.plan.base);const before={opens:state.fileOpens,closes:state.fileCloses,reads:state.readCalls,eofs:state.eofProbes,bytes:state.payloadBytes};state.hashAttempts++;
    const measured=raw.hashFile(relative,bytes,captured);assert.equal(sourceFds.size,0);assert.equal(state.fileOpens-before.opens,1);assert.equal(state.fileCloses-before.closes,1);assert.equal(state.eofProbes-before.eofs,1);assert.equal(state.payloadBytes-before.bytes,bytes);
    assert.equal(measured.sha256,item.row.sha256);assert.deepEqual(measured.identity,item.identity);guardChain(ctx.plan.base);state.hashSuccesses++;ctx.bodyFiles++;ctx.bodyBytes+=bytes;
    emit({kind:'file-body',recordIndex:item.recordIndex,builderIndex:ctx.plan.builderIndex,bytes,sha256:measured.sha256,sourceClosed:true,sourceIdentityMatched:true,readCalls:state.readCalls-before.reads,eofProbes:1});return measured;
   }
  });
 }
 const ports=new Map();for(const [idx,ctx]of contexts)ports.set(idx,makePorts(ctx));
 phase='all-payload-metadata-before-body';const metadataDigest=createHash('sha256');
 for(const ctx of contexts.values())for(const item of ctx.records){const observed=sourceIo.lstatSync(item.absolute,{bigint:true});sourceIo.realpathSync(item.absolute);metadataDigest.update(JSON.stringify([item.recordIndex,full(observed)])+'\n');state.metadataEntries++}
 for(const [path,d]of selectedDirs){const ctx=d.item.context,result=ports.get(ctx.plan.builderIndex).names(d.item.row.path,d.names.length,d.nameBytes);assert.deepEqual([...result.names].sort(),d.names);state.metadataDirectories++;
  emit({kind:'directory-names-preflight',recordIndex:d.item.recordIndex,builderIndex:ctx.plan.builderIndex,children:d.names.length,namesArraySha256:hash(Buffer.from(JSON.stringify(d.names))),sourceClosed:true,sourceIdentityMatched:true});
 }
 assert.equal(state.metadataEntries,7769);assert.equal(state.metadataDirectories,949);assert.equal(state.payloadBytes,0);assert.equal(state.fileOpens,0);assert.equal(sourceDirs.size,0);state.metadataComplete=true;
 const metadataIdentitiesSha256=metadataDigest.digest('hex');
 for(const ctx of contexts.values()){
  phase='payload';const p=ctx.plan,verifier=createInventoryTreeVerifier(ports.get(p.builderIndex),{root:p.root,uid:501,expectedEntries:p.entries,expectedFiles:p.files,expectedDirectories:p.directories,expectedSymlinks:0,expectedFileBytes:p.fileBytes,maxNameBytes:Math.max(1,p.maxNameBytes),maxActiveNameBytes:Math.max(1,p.maxActiveNameBytes),maxDepth:Math.max(1,p.maxDepth),maxPathBytes:4096});
  for(const item of ctx.records)verifier.consume(item.row);const finished=verifier.finish();assert.equal(finished.postReadVerified,false);phase='postread-root';const verified=verifier.verifyPostRead();assert.equal(verified.postReadVerified,true);
  assert.equal(ctx.bodyFiles,p.files);assert.equal(ctx.bodyBytes,p.fileBytes);assert.equal(sourceFds.size,0);assert.equal(sourceDirs.size,0);guardChain(p.base);
  rootResults.push({builderIndex:p.builderIndex,entries:verified.entries,files:verified.files,directories:verified.directories,symlinks:0,fileBytes:verified.fileBytes,metadataSha256:verified.metadataSha256,sourceTreePostReadVerified:true,sourceBodyHashesMatched:true});
 }
 phase='final-known-identities';const finalIdentityDigest=createHash('sha256');
 for(const [path,item]of [...expectedFs].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0)){const observed=sourceIo.lstatSync(path,{bigint:true});sourceIo.realpathSync(path);finalIdentityDigest.update(JSON.stringify([path,full(observed)])+'\n');state.finalIdentities++}
 assert.equal(state.finalIdentities,8324);assert.equal(state.hashSuccesses,6820);assert.equal(state.hashAttempts,6820);assert.equal(state.payloadBytes,70493976);
 assert.equal(state.fileOpens,6820);assert.equal(state.fileCloseAttempts,6820);assert.equal(state.fileCloses,6820);assert.equal(state.eofProbes,6820);assert.equal(state.dirOpens,2847);assert.equal(state.dirCloseAttempts,2847);assert.equal(state.dirCloses,2847);assert.equal(state.dirEofs,2847);assert.equal(state.dirReads,25368);
 assert.equal(sourceFds.size,0);assert.equal(sourceDirs.size,0);assert.equal(state.closeErrors.length,0);assert.equal(state.unknownBytesOnReadThrow,false);assert.equal(rootResults.length,262);
 controls();assert.ok(state.coreFsCalls<=4000000&&state.logicalPortCalls<=2000000&&state.readCalls<=131072);assert.equal(sourceGit(['rev-parse','HEAD']).toString('utf8').trim(),scope.head);assert.equal(sourceGit(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);bodyComplete=true;phase='complete';flushWitness();
 for(let i=0;i<rootResults.length;i+=32)rootSummaryPins.push(saveOwn('root-summaries-'+String(rootSummaryPins.length).padStart(2,'0')+'.json',JSON.stringify({schema:'current-complete-tool-source-root-summary-shard/v1',firstBuilderIndex:i,rows:rootResults.slice(i,i+32)})+'\n',32768));
 const beforeFileIndex=[...owned],fileIndexPins=[];for(let i=0;i<beforeFileIndex.length;i+=32)fileIndexPins.push(saveOwn('file-index-'+String(fileIndexPins.length).padStart(2,'0')+'.json',JSON.stringify({schema:'current-complete-tool-source-file-index/v1',firstFileIndex:i,pins:beforeFileIndex.slice(i,i+32)})+'\n',32768));
 const elapsedNsBeforeResultWrite=String(process.hrtime.bigint()-observationStartedNs);controls();
 finalResult=saveOwn('result.json',JSON.stringify({schema:'current-complete-tool-source-result/v1',scope:scopePin,head:scope.head,observationRoot,rootIdentityBeforeResultCreation:observationIdentity,
  fileIndexPins,inputManifest,witnessShardCount:witnessShards.length,rootSummaryPins,witnessCount,rootCount:262,outputEnvelope,metadataIdentitiesSha256,finalIdentitiesSha256:finalIdentityDigest.digest('hex'),state:snapshotState(),sourceElapsedNsBeforeResultWrite:elapsedNsBeforeResultWrite,
  sourceAllMetadataBeforeBodies:true,sourceAll262TreePostReadChecksCompleted:true,currentCompleteSelectedToolSourceObservationAccepted:true,physicalSourceQueriesByParent:0,parentIndependentPhysicalPostReadVerified:false,atomicSnapshotAttested:false,
  completeNpmArtifactCorrespondenceVerified:false,completeRuntimeImportClosureEstablished:false,policyAccepted:false,toolExecutionAdmitted:false,sourceProjectionAdmitted:false,physicalClosureAdmitted:false,destinationInventoryAdmitted:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false})+'\n');
 assert.ok(witnessShards.length<=outputEnvelope.maximumWitnessShards&&owned.length<=outputEnvelope.maximumOwnFilesReserved&&ownedBytes<=outputEnvelope.maximumOwnBytesReserved);assert.ok(finalResult.bytes<=outputEnvelope.maximumResultBytes);ownGuard();syncDir(observationRoot,observationIdentity);syncDir(work,full(lstatSync(work,{bigint:true})));controls();
 console.log(JSON.stringify({result:finalResult,root:observationRoot,rootIdentityAfterResult:observationIdentity,ownFiles:owned.length,ownBytes:ownedBytes,witnessCount,sourceComplete:true,currentCompleteSelectedToolSourceObservationAccepted:true,toolExecutionAdmitted:false,wholeGoalComplete:false}));
}catch(error){
 observationError=error;fail(error);const cleanupErrors=[];
 for(const fd of [...sourceFds.keys()])try{closeFile(fd)}catch(e){cleanupErrors.push(String(e).slice(0,512))}
 for(const token of [...sourceDirs])try{closeDirectory(token)}catch(e){cleanupErrors.push(String(e).slice(0,512))}
 const failure={schema:'current-complete-tool-source-failure/v1',scope:scopePin,phase,bodyComplete,error:{name:String(error?.name??'Error').slice(0,80),message:String(error?.message??error).slice(0,1600),code:error?.code??null},state:snapshotState(),cleanupErrors,
  provisionalObservationRoot:observationRoot??null,provisionalOwnedFiles:owned.length,firstMismatchStopsSourceIo:true,onlyOwnedHandleClosesAfterFailure:true,noSourceRequeryAfterFailure:true,toolExecutionAdmitted:false,packageExecutionAdmitted:false,wholeGoalComplete:false};
 const pin=observationRoot?saveOwn('failure.json',JSON.stringify(failure)+'\n'):saveNew('launcher-package-current-complete-tool-source-failure-before-root-03.json',JSON.stringify(failure)+'\n');
 if(observationRoot)syncDir(observationRoot,observationIdentity);syncDir(work,full(lstatSync(work,{bigint:true})));
 console.log(JSON.stringify({failure:pin,root:observationRoot??null,sourceComplete:false,bodyComplete,phase}));process.exitCode=1;
}
