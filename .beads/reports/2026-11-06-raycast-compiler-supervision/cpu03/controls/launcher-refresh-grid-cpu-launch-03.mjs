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



import {mkdirSync} from 'node:fs';
const scopePin={"name":"launcher-refresh-grid-cpu-launch-scope-03.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-refresh-grid-cpu-launch-scope-03.json","bytes":5838,"sha256":"cb276e241393e87a946436a86f9d3d053384c62b9c7abf1ace258b35ddcf97b1","identity":{"dev":"16777234","ino":"524992162","uid":"501","mode":"33152","size":"5838","mtimeNs":"1793979270904522996","ctimeNs":"1793979270904522996"}},recipePath=join(work,'launcher-refresh-grid-cpu-launch-03.mjs'),goPath=join(work,'launcher-refresh-grid-cpu-go-03.json');
function bound(pin,retain=false){const f=checkedFile(pin.path,pin.bytes>65536?pin.bytes:65536,retain);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f}
const scope=JSON.parse(bound(scopePin,true).content),goFile=checkedFile(goPath,65536),go=JSON.parse(goFile.content);
assert.equal(go.schema,'launcher-refresh-grid-cpu-go/v1');assert.equal(go.allowBuild,true);assert.equal(go.singleUse,true);assert.deepEqual(go.scopePin,scopePin);assert.equal(go.head,scope.head);
assert.equal(go.wrapper.path,recipePath);bound(go.wrapper);const peer=JSON.parse(bound(go.independentReview,true).content);
assert.equal(peer.schema,'launcher-refresh-grid-cpu-independent-review/v1');assert.equal(peer.head,scope.head);assert.equal(peer.scopeSha256,scopePin.sha256);assert.equal(peer.wrapperSha256,go.wrapper.sha256);assert.equal(peer.disposition,'GO');assert.equal(peer.allThreeReferencesApplied,true);assert.deepEqual(peer.remainingFindings,[]);
for(const pin of [scope.driver,scope.supervisor,scope.rootReview,scope.preparation,scope.sourceSnapshot,scope.prewriteFailedPartialBaseline,scope.failedPartialArchive])bound(pin);
assert.equal(checkedFile(join(repo,'scripts/build.mjs'),65536).sha256,scope.existingBuilderSha256);
assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all'],1048576).length,0);
assert.deepEqual(scope.scope,['dist','host.d.ts']);assert.equal(scope.singleUse,true);assert.deepEqual(directoryPin(join(repo,'.cache')),scope.cacheParent);assert.throws(()=>lstatSync(scope.ownerPath),{code:'ENOENT'});
const commands=execFileSync('/bin/ps',['-axo','comm='],{env:{HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C'},maxBuffer:1048576,timeout:5000}).toString();
assert.ok(!commands.split('\n').some(x=>x.trim().split('/').at(-1)==='SecurityAgent'),'SecurityAgent present before the owned launch');
const processHelper=checkedFile(join(repo,'src/user-raycast-process.ts'),65536);assert.equal(hash(git(['show','HEAD:src/user-raycast-process.ts'],65536)),processHelper.sha256);
const {spawnOwnedChild,stopOwnedChild,hasOwnedChildRetired}=await import(pathToFileURL(join(repo,'src/user-raycast-process.ts')).href);
mkdirSync(scope.ownerPath,{mode:0o700});assert.deepEqual(directoryPin(join(repo,'.cache')),scope.cacheParent);assert.equal(realpathSync(scope.ownerPath),scope.ownerPath);
const rootStat=lstatSync(scope.ownerPath,{bigint:true}),root={path:scope.ownerPath,...Object.fromEntries(['dev','ino','uid','mode'].map(k=>[k,String(rootStat[k])]))};assert.equal(Number(rootStat.mode)&0o777,0o700);
const owner={schema:'launcher-reviewed-cpu-build-owner/v1',head:scope.head,nonce:scope.nonce,root,phaseTmp:join(scope.ownerPath,'tmp.noindex'),driver:scope.driver,scope:scope.scope};
const markerPath=join(scope.ownerPath,'owner.json'),markerBytes=Buffer.from(JSON.stringify(owner,null,2)+'\n'),mfd=openSync(markerPath,'wx',0o600);try{writeFileSync(mfd,markerBytes);fsyncSync(mfd)}finally{closeSync(mfd)}
const markerFile=checkedFile(markerPath,65536);assert.ok(markerFile.content.equals(markerBytes));const marker={path:markerPath,bytes:markerFile.bytes,sha256:markerFile.sha256,identity:markerFile.identity};
let child,closed,terminal,failure=null,retired=false,stdout=Buffer.alloc(0),stderr=Buffer.alloc(0),timer,rejectAbort;
const interrupted=new Promise((_,reject)=>{rejectAbort=reject});void interrupted.catch(()=>{});
const handlers=['SIGINT','SIGTERM'].map(signal=>{const handler=()=>rejectAbort(Error('Owned launch received '+signal));process.on(signal,handler);return[signal,handler]});
try{
 const env={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52',TOCKTEAM_CPU_BUILD_OWNER_PIN:JSON.stringify(marker)};
 child=spawnOwnedChild(process.execPath,[scope.supervisor.path],{cwd:repo,env,detached:true,stdio:['ignore','pipe','pipe']});
 closed=new Promise(resolve=>child.once('close',(code,signal)=>resolve({code,signal})));
 child.once('error',rejectAbort);
 for(const [stream,key]of[[child.stdout,'stdout'],[child.stderr,'stderr']]){stream.on('error',rejectAbort);stream.on('data',chunk=>{const old=key==='stdout'?stdout:stderr;if(old.length+chunk.length>65536){rejectAbort(Error(key+' exceeded 64 KiB'));return}if(key==='stdout')stdout=Buffer.concat([old,chunk]);else stderr=Buffer.concat([old,chunk])})}
 const started=saveNew('launcher-refresh-grid-cpu-started-03.json',JSON.stringify({scopePin,wrapper:go.wrapper,owner:root,marker,childPid:child.pid,startedAt:new Date().toISOString(),activeAtThisObservationOnly:true,retainedHandleOnly:true,wholeGoalComplete:false},null,2)+'\n');
 console.log(JSON.stringify({event:'refresh-grid-cpu-started',root:scope.ownerPath,started,activeAtThisObservationOnly:true}));
 timer=setTimeout(()=>rejectAbort(Error('Thirteen-minute outer build deadline exceeded')),780000);
 terminal=await Promise.race([closed,interrupted]);
}catch(e){failure=e?.stack??String(e)}
finally{
 clearTimeout(timer);for(const [signal,handler]of handlers)process.removeListener(signal,handler);
 if(child){try{await stopOwnedChild(child,250,true);retired=hasOwnedChildRetired(child,{group:true});assert.equal(retired,true)}catch(e){failure??=e?.stack??String(e)}}
}
const out=saveNew('launcher-refresh-grid-cpu-stdout-03.txt',stdout),err=saveNew('launcher-refresh-grid-cpu-stderr-03.txt',stderr);
let supervisorResult,driverResult;
try{
 assert.equal(failure,null);assert.equal(terminal?.code,0);assert.equal(terminal?.signal,null);assert.equal(retired,true);
 const sp=join(scope.ownerPath,'supervisor-result.json'),sf=checkedFile(sp,65536),s=JSON.parse(sf.content);supervisorResult={path:sp,bytes:sf.bytes,sha256:sf.sha256,identity:sf.identity};
 assert.equal(s.head,scope.head);assert.equal(s.nonce,scope.nonce);assert.equal(s.complete,true);assert.equal(s.cleanupPassed,true);assert.equal(s.processCleanupPassed,true);assert.equal(s.childClosed,true);assert.equal(s.driverComplete,true);assert.equal(s.runtimeStable,true);assert.equal(s.terminalInspectionPassed,true);assert.equal(s.finalBindingInspectionPassed,true);assert.deepEqual(s.failures,[]);assert.equal(s.securityAgent,undefined);assert.deepEqual(s.remaining,[]);assert.deepEqual(s.unresolved,[]);assert.deepEqual(s.unknownGroup,[]);assert.deepEqual(s.unownedTmpMarkers,[]);assert.equal(s.tmpCleanup.removed,true);
 const df=bound(s.driverResult,true),d=JSON.parse(df.content);driverResult=s.driverResult;
 assert.equal(d.head,scope.head);assert.equal(d.complete,true);assert.equal(d.builderReturned,true);assert.equal(d.inputsBefore.files,scope.sourceFiles);assert.equal(d.inputsBefore.fileBytes,scope.sourceFileBytes);assert.equal(d.stageBefore.rows,scope.expectedStageEntries);assert.equal(d.stageAfter.rows,scope.expectedStageEntries);for(const stage of[d.stageBefore,d.stageAfter]){assert.equal(stage.tree.fileBytes,scope.expectedStageFileBytes);assert.equal(stage.tree.metadataSha256,scope.expectedStageMetadataSha256);assert.equal(stage.logicalRowsSha256,scope.expectedStageLogicalSha256);assert.equal(stage.matchedTargetRows,scope.expectedStageOverrideRows)}assert.equal(d.stageBefore.tree.postReadVerified,true);assert.equal(d.stageAfter.tree.postReadVerified,true);assert.equal(d.distAfter.entries,scope.expectedOutputEntries);assert.equal(d.distAfter.postReadVerified,true);assert.equal(d.hostAfter.sha256,scope.expectedHostSha256);
 bound(d.outputManifest);for(const pin of[scope.driver,scope.supervisor,scope.rootReview,scope.preparation,scope.sourceSnapshot,scope.prewriteFailedPartialBaseline,scope.failedPartialArchive])bound(pin);bound(go.wrapper);const finalGo=checkedFile(goPath,65536);assert.equal(finalGo.sha256,goFile.sha256);assert.deepEqual(finalGo.identity,goFile.identity);assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all'],1048576).length,0);
}catch(e){failure??=e?.stack??String(e)}
const saved=saveNew('launcher-refresh-grid-cpu-terminal-03.json',JSON.stringify({head:scope.head,scopePin,owner:root,marker,terminal,publicOuterGroupRetired:retired,stdout:out,stderr:err,supervisorResult,driverResult,complete:failure===null,error:failure,finishedAt:new Date().toISOString(),externalToolExitStillRequired:true,wholeGoalComplete:false},null,2)+'\n');
console.log(JSON.stringify({event:'refresh-grid-cpu-terminal',complete:failure===null,result:saved,error:failure,root:scope.ownerPath}));if(failure)process.exitCode=1;
