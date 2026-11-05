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



const sourceStartedNs=process.hrtime.bigint()
const scopePin={"name":"launcher-package-current-selector-correspondence-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-selector-correspondence-scope-01.json","bytes":9968,"sha256":"8be09680365144cd1e5c6ef0304495cd7ff40ff5137b0f003860f801dae0f285","identity":{"dev":"16777234","ino":"522114437","uid":"501","mode":"33152","size":"9968","mtimeNs":"1793880445512428576","ctimeNs":"1793880445512428576"}};
const fixedNodeIdentity={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'};
const expectedEnvironment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'};
let phase='input-preflight',scope,readerPin,known=[],newDirectories=[],leaves=[],rows=[],totalBodyBytes=0,totalReadCalls=0,sourceComplete=false;
const deadline=()=>{assert.ok(process.hrtime.bigint()-sourceStartedNs<20000000000n,'Source observation deadline exceeded')};
function remainingMs(){deadline();return Math.max(1,Math.min(20000,Number((20000000000n-(process.hrtime.bigint()-sourceStartedNs))/1000000n)))}
function readOwn(pin){
 deadline();assert.deepEqual(full(lstatSync(pin.path,{bigint:true})),pin.identity);
 const f=checkedFile(pin.path,65536,true);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);deadline();return f;
}
function guardFileMetadata(pin){
 assert.equal(realpathSync(pin.path),pin.path);
 const st=lstatSync(pin.path,{bigint:true});assert.ok(st.isFile()&&!st.isSymbolicLink()&&st.uid===BigInt(process.getuid())&&st.nlink===1n&&(st.mode&0o022n)===0n);
 assert.deepEqual(full(st),pin.identity);assert.equal(st.size,BigInt(pin.bytes));
}
function guardDirectory(pin){
 assert.equal(realpathSync(pin.path),pin.path);const st=lstatSync(pin.path,{bigint:true});
 assert.ok(st.isDirectory()&&!st.isSymbolicLink()&&st.uid===BigInt(process.getuid())&&(st.mode&0o022n)===0n);assert.deepEqual(full(st),pin.identity);
}
function fixedControls(){
 deadline();assert.deepEqual({...process.env},expectedEnvironment);assert.equal(realpathSync(process.execPath),process.execPath);
 assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),fixedNodeIdentity);
 assert.deepEqual(folderIdentity(),bootstrapFolder);guardFileMetadata(scopePin);
 guardFileMetadata({path:helperPath,bytes:12476,identity:helperIdentity});
 if(readerPin)guardFileMetadata(readerPin);
 deadline();
}
function guardParents(){
 fixedControls();for(const d of known)guardDirectory(d);
 if(scope)guardFileMetadata(scope.knownManifestMetadataOnly);
 for(const d of newDirectories)guardDirectory(d);
 deadline();
}
function sourceGuard(){
 guardParents();for(const f of leaves)guardFileMetadata(f.sourcePin);deadline();return true;
}
function boundedGit(args){
 fixedControls();checkGitConfig();deadline();
 const result=execFileSync('/usr/bin/git',[...gitBase,...args],{cwd:repo,env:gitEnvironment,maxBuffer:65536,timeout:remainingMs()});
 deadline();checkGitConfig();fixedControls();return result;
}
function repositoryGuard(){assert.equal(boundedGit(['rev-parse','HEAD']).toString('utf8').trim(),scope.head);assert.equal(boundedGit(['status','--porcelain=v1','-z','--untracked-files=all']).length,0)}
function syncWork(){
 const id=full(lstatSync(work,{bigint:true})),fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[];
 try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),id);fsyncSync(fd);assert.deepEqual(full(fstatSync(fd,{bigint:true})),id)}catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length)throw new AggregateError(errors,'Own directory sync/close failed');assert.deepEqual(full(lstatSync(work,{bigint:true})),id);assert.deepEqual(folderIdentity(),bootstrapFolder);
}
const failureName='launcher-package-current-selector-correspondence-failure-01.json';
function describe(error,depth=0){
 const item={name:String(error?.name??'Error').slice(0,80),message:String(error?.message??error).slice(0,600),code:String(error?.code??'').slice(0,80)};
 if(depth<1&&Array.isArray(error?.errors))item.errors=error.errors.slice(0,2).map(e=>describe(e,depth+1));return item;
}
try{
 fixedControls();scope=JSON.parse(readOwn(scopePin).content.toString('utf8'));
 assert.equal(scope.schema,'current-app-builder-selector-artifact-correspondence-scope/v1');
 const policy=JSON.parse(readOwn(cfg.review).content.toString('utf8'))
 assert.equal(policy.schema,'selector-current-helper-launch-review/v1');assert.deepEqual(policy.scope,scopePin);readOwn(policy.controller)
 assert.deepEqual(policy.reviewReferences,['code simplification','security and hardening','performance optimization']);assert.equal(policy.currentMaterialFindings,0);assert.equal(policy.rootLiteralReviewPassed,true);assert.equal(policy.independentStrongAllThreePassed,true);assert.equal(policy.twoCurrentHelpersObservationGo,true);assert.equal(policy.actualPackageOwnerGo,false)

 assert.equal(scope.head,'6410a41bef04ed5e350e532850cd953022d13257');assert.equal(scope.members.length,2);
 assert.equal(scope.limits.files,2);assert.equal(scope.limits.expectedSourceBodyBytes,15791);assert.equal(scope.acceptedArtifactCopyTotal,15791);
 assert.equal(scope.limits.sourceBodyBytes,131072);assert.equal(scope.limits.perFile,65536);assert.equal(scope.limits.chunkBytes,65536);
 assert.equal(scope.limits.globalDeadlineMs,20000);assert.equal(scope.limits.perCoreCallMaximumUnchanged,8388608);
 assert.equal(scope.outputs.result,'launcher-package-current-selector-correspondence-result-01.json');assert.equal(scope.outputs.failure,failureName);
 for(const name of [scope.outputs.result,failureName]){assert.equal(basename(name),name);assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})}
 const root=scope.packageRoot.path;
 assert.equal(scope.knownDirectories.length,8);assert.equal(scope.newNeededDirectories.length,0);
 assert.deepEqual(scope.newNeededDirectories,[]);
 assert.equal(scope.knownManifestMetadataOnly.path,join(root,'package.json'));
 assert.deepEqual(scope.knownManifestMetadataOnly,scope.packageRoot.manifest);
 assert.deepEqual(scope.knownDirectories.find(d=>d.path===root).identity,scope.packageRoot.identity);
 assert.equal(new Set(scope.knownDirectories.map(d=>d.path)).size,8);
 assert.equal(new Set(scope.members.map(m=>m.path)).size,2);assert.equal(new Set(scope.members.map(m=>m.member)).size,2);
 const previous20=JSON.parse(readOwn(scope.previousComparedScope).content),previous25=JSON.parse(readOwn(scope.previousHelperAssessment).content);assert.equal(previous20.selectedMembers.length,20);assert.equal(previous25.sourceCopies.length,25);const priorMembers=new Set([...previous20.selectedMembers.map(x=>x.member),...previous25.sourceCopies.map(x=>x.member)]);for(const m of scope.members)assert.ok(!priorMembers.has(m.member));const acceptedCopies=[];
 assert.equal(scope.artifactAcceptances.length,1);
 for(const pin of scope.artifactAcceptances){
   const a=JSON.parse(readOwn(pin).content.toString('utf8'));assert.equal(a.schema,'official-app-builder-selector-artifact-content-caller-acceptance/v1');
   assert.equal(a.independentBodyHashAndFull7Checks,true);assert.equal(a.artifactCandidateOnly,true);
   acceptedCopies.push(...a.memberCopies);
 }
 assert.equal(acceptedCopies.length,2);
 let expectedBytes=0;
 for(let i=0;i<2;i++){
   const m=scope.members[i];assert.equal(m.currentIdentityBeforeThisNewObservation,null);
   assert.ok(/^out\/(?:[A-Za-z0-9_-]+\/)*[A-Za-z0-9_-]+\.js$/.test(m.relativePath));assert.equal(m.member,'package/'+m.relativePath);
   assert.equal(m.path,join(root,m.relativePath));assert.ok(Number.isSafeInteger(m.bytes)&&m.bytes>0&&m.bytes<=65536);assert.match(m.sha256,/^[a-f0-9]{64}$/);
   assert.equal(m.artifactOwnCopy.path,join(work,m.artifactOwnCopy.name));assert.deepEqual(m.artifactOwnCopy,acceptedCopies[i]);assert.equal(m.bytes,m.artifactOwnCopy.bytes);assert.equal(m.sha256,m.artifactOwnCopy.sha256);
   guardFileMetadata(m.artifactOwnCopy);expectedBytes+=m.bytes;
 }
 assert.equal(expectedBytes,15791);
 readerPin=scope.reader;assert.equal(readerPin.bytes,7788);assert.equal(readerPin.sha256,'0e9c4bdb1f688a238d7cb5b77e41341d28974e388b84cc027bb37a358f3fa23a');
 readOwn(readerPin);const {readPinnedFileSpan}=await import(pathToFileURL(readerPin.path).href);readOwn(readerPin);
 repositoryGuard();
 phase='known-source-preflight';
 known=scope.knownDirectories;guardParents();
 phase='new-parent-metadata';
 for(const path of scope.newNeededDirectories){
   guardParents();assert.equal(realpathSync(path),path);const st=lstatSync(path,{bigint:true});
   assert.ok(st.isDirectory()&&!st.isSymbolicLink()&&st.uid===BigInt(process.getuid())&&(st.mode&0o022n)===0n);
   const pin={path,identity:Object.freeze(full(st)),previouslyKnown:false};newDirectories.push(pin);guardParents();
 }
 phase='all-new-leaf-metadata-before-body';
 for(let i=0;i<2;i++){
   sourceGuard();const m=scope.members[i];assert.equal(realpathSync(m.path),m.path);const st=lstatSync(m.path,{bigint:true});
   assert.ok(st.isFile()&&!st.isSymbolicLink()&&st.uid===BigInt(process.getuid())&&st.nlink===1n&&(st.mode&0o022n)===0n);assert.equal(st.size,BigInt(m.bytes));
   const sourcePin=Object.freeze({path:m.path,bytes:m.bytes,sha256:m.sha256,identity:Object.freeze(full(st))});
   leaves.push(Object.freeze({member:m.member,sourcePin,artifactOwnCopyIndex:i}));sourceGuard();
 }
 assert.equal(leaves.length,2);sourceGuard();
 phase='new-helper-full-range-hashes';
 for(let i=0;i<2;i++){
   const leaf=leaves[i],m=scope.members[i];sourceGuard();assert.ok(totalBodyBytes+m.bytes<=scope.limits.sourceBodyBytes);
   const receipt=readPinnedFileSpan({sourcePin:leaf.sourcePin,range:{start:0,endExclusive:m.bytes,bytes:m.bytes,mode:'streamed-hash',chunkBytes:65536},byteBudget:m.bytes,guardSource:sourceGuard,expectedSpanSha256:m.sha256});
   assert.equal(receipt.content,null);assert.equal(receipt.bytes,m.bytes);assert.equal(receipt.sha256,m.sha256);assert.equal(receipt.sourceClosed,true);assert.equal(receipt.sourceIdentityMatched,true);
   assert.equal(receipt.expectedSpanDigestMatched,true);assert.equal(receipt.sourcePinDigestVerifiedByThisRead,false);
   assert.ok(Number.isSafeInteger(receipt.readCalls)&&receipt.readCalls>=1);assert.ok(receipt.guardCalls>=5);
   totalBodyBytes+=receipt.bytes;totalReadCalls+=receipt.readCalls;rows.push({...leaf,coreReceipt:receipt,relativeWholeRangeExpectedSha256Matched:true});sourceGuard();
 }
 assert.equal(totalBodyBytes,15791);assert.equal(rows.length,2);sourceGuard();repositoryGuard();sourceGuard();
 for(const m of scope.members)guardFileMetadata(m.artifactOwnCopy);
 phase='bounded-own-result';sourceComplete=true;
 const result={schema:'current-app-builder-selector-artifact-correspondence-result/v1',scope:scopePin,head:scope.head,reader:readerPin,
   directories:[...known.map(d=>({...d,previouslyKnown:true})),...newDirectories],knownManifestMetadataOnly:scope.knownManifestMetadataOnly,
   metadataCapturedForAllLeavesBeforeAnyBody:true,rows,sourceBodyBytes:totalBodyBytes,sourceReadCalls:totalReadCalls,successfulClosedCoreCalls:rows.length,
   relativeCurrentHelperArtifactCorrespondenceVerified:true,sourcePinDigestVerifiedByThisRead:false,sourceElapsedNsBeforeResultWrite:String(process.hrtime.bigint()-sourceStartedNs),
   physicalPostReadVerified:false,sourceCodeEvaluated:false,old20BodyQueries:0,archiveReaderInvoked:false,networkInvoked:false,
   provenanceSignaturesVerified:false,completeRuntimeImportClosureEstablished:false,fullToolPayloadCorrespondenceVerified:false,policyAccepted:false,
   toolExecutionAdmitted:false,physicalClosureAdmitted:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false};
 sourceGuard();const pin=saveNew(scope.outputs.result,JSON.stringify(result)+'\n');sourceGuard();syncWork();sourceGuard();repositoryGuard();sourceGuard();
 console.log(JSON.stringify({result:pin,sourceComplete:true,files:2,bodyBytes:totalBodyBytes,currentHelperCorrespondenceAccepted:true,toolExecutionAdmitted:false,wholeGoalComplete:false}));
}catch(error){
 const failure=saveNew(failureName,JSON.stringify({schema:'current-app-builder-selector-artifact-correspondence-failure/v1',phase,error:describe(error),scope:scopePin,sourceComplete,
   capturedNewDirectoryCount:newDirectories.length,capturedLeafCount:leaves.length,completedRows:rows,sourceBodyBytes:totalBodyBytes,
   sourceStoppedAfterFailure:true,noPhysicalRecheckAfterFailure:true,policyAccepted:false,toolExecutionAdmitted:false,packageExecutionAdmitted:false,wholeGoalComplete:false})+'\n');
 syncWork();console.log(JSON.stringify({failure,sourceComplete:false,phase,error:describe(error)}));process.exitCode=1;
}
