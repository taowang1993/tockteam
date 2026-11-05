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



const archiveNameClockStart=process.hrtime.bigint()

import {spawnSync} from 'node:child_process'
import {mkdtempSync} from 'node:fs'
const scopePin={"name":"launcher-package-selector-artifact-content-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-selector-artifact-content-scope-01.json","bytes":6742,"sha256":"56362edab292479b37f0fa3efd89c3fc47ef9f3736025226764dd42913f9600b","identity":{"dev":"16777234","ino":"522113010","uid":"501","mode":"33152","size":"6742","mtimeNs":"1793878567232106794","ctimeNs":"1793878567232106794"}}
const environment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'}
assert.deepEqual({...process.env},environment)
function verify(pin,retain=false){assert.equal(realpathSync(pin.path),pin.path);assert.deepEqual(full(lstatSync(pin.path,{bigint:true})),pin.identity);const f=checkedFile(pin.path,65536,retain);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f}
const scope=JSON.parse(verify(scopePin,true).content.toString('utf8'))
const policy=JSON.parse(verify(cfg.review,true).content.toString('utf8'))
assert.equal(policy.schema,'selector-artifact-launch-review/v1');assert.deepEqual(policy.scope,scopePin)
assert.deepEqual(policy.reviewReferences,['code simplification','security and hardening','performance optimization'])
assert.equal(policy.currentMaterialFindings,0);assert.equal(policy.rootLiteralReviewPassed,true);assert.equal(policy.independentStrongAllThreePassed,true);assert.equal(policy.twoNewArtifactMembersReadGo,true);assert.equal(policy.actualPackageOwnerGo,false)
verify(policy.controller,false)

const nodeIdentity={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'}
const repoIdentity={dev:'16777234',ino:'1959328',uid:'501',mode:'16877',size:'1504',mtimeNs:'1793598824127554712',ctimeNs:'1793598824127554712'}
const resultName='launcher-package-selector-artifact-content-result-01.json',failureName='launcher-package-selector-artifact-content-failure-01.json'
let readerRoots=[],fd,descriptorOpened=false,descriptorClosed=false,currentAttempt=null,currentMember=null,phase='preflight',rawPins=[],memberReceipts=[],totalReturnedBodyBytes=0
function remaining(){const ms=scope.limits.globalDeadlineMs-Number((process.hrtime.bigint()-archiveNameClockStart)/1000000n);assert.ok(ms>0,'Artifact helper content deadline expired');return ms}
function identityAt(path,identity){assert.equal(realpathSync(path),path);assert.deepEqual(full(lstatSync(path,{bigint:true})),identity)}
function guard(){remaining();assert.deepEqual(folderIdentity(),bootstrapFolder);identityAt(repo,repoIdentity);identityAt(process.execPath,nodeIdentity);assert.deepEqual({...process.env},environment);identityAt(scopePin.path,scopePin.identity);identityAt(scope.reader.path,scope.reader.identity);const reader=lstatSync(scope.reader.path,{bigint:true});assert.ok(reader.isFile()&&!reader.isSymbolicLink()&&reader.uid===0n&&(reader.mode&0o022n)===0n&&(reader.mode&0o7000n)===0n&&(reader.mode&0o111n)!==0n);identityAt(scope.archive.path,scope.archive.identity);const archiveStat=lstatSync(scope.archive.path,{bigint:true});assert.ok(archiveStat.isFile()&&!archiveStat.isSymbolicLink()&&archiveStat.uid===BigInt(process.getuid())&&archiveStat.nlink===1n&&(archiveStat.mode&0o777n)===0o600n);if(fd!==undefined)assert.deepEqual(full(fstatSync(fd,{bigint:true})),scope.archive.identity);for(const root of readerRoots){identityAt(root.path,root.identity);const st=lstatSync(root.path,{bigint:true});assert.ok(st.isDirectory()&&!st.isSymbolicLink()&&st.uid===BigInt(process.getuid())&&(st.mode&0o777n)===0o700n&&(st.mode&0o022n)===0n&&(st.mode&0o7000n)===0n);assert.deepEqual(readdirSync(root.path),[])}remaining()}
function boundedGit(args){guard();checkGitConfig();const out=execFileSync('/usr/bin/git',[...gitBase,...args],{cwd:repo,env:gitEnvironment,maxBuffer:65536,timeout:Math.min(30000,remaining())});checkGitConfig();guard();return out}
function syncWork(){const id=full(lstatSync(work,{bigint:true})),errors=[];let syncFd;try{assert.deepEqual(folderIdentity(),bootstrapFolder);syncFd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY);assert.deepEqual(full(fstatSync(syncFd,{bigint:true})),id);fsyncSync(syncFd);assert.deepEqual(full(lstatSync(work,{bigint:true})),id)}catch(error){errors.push(error)}if(syncFd!==undefined)try{closeSync(syncFd)}catch(error){errors.push(error)}if(errors.length)throw new AggregateError(errors,'Own helper-content WORK sync/close failed')}
const errorRecord=error=>({name:String(error?.name??'Error').slice(0,80),code:String(error?.code??'').slice(0,80),message:String(error?.message??error).slice(0,1024)})
function archiveNames(){const prior=JSON.parse(verify(scope.priorArtifactAcceptance,true).content.toString('utf8'));assert.equal(prior.relativeSelectedMemberCorrespondenceAccepted,true);assert.equal(prior.currentPhysicalToolSourceRead,false);assert.equal(prior.actualPackageOwnerGo,false);assert.deepEqual(prior.parentHashes.find(x=>x.artifact.path===scope.archive.path)?.artifact,scope.archive);const priorResult=JSON.parse(verify(prior.result,true).content.toString('utf8'));assert.equal(priorResult.reader.path,scope.reader.path);assert.deepEqual(priorResult.reader.identity,scope.reader.identity);assert.equal(priorResult.reader.version,scope.reader.previousVersion);assert.equal(priorResult.acquisitions.find(x=>x.package==='app-builder-lib').integrity,scope.previouslyVerifiedArtifactSri);const nameAcceptance=JSON.parse(verify(scope.nameAcceptance,true).content.toString('utf8'));assert.equal(nameAcceptance.nativeNameReadAccepted,true);assert.equal(nameAcceptance.returnedNameCount,487);assert.equal(nameAcceptance.candidateNamesAreNotCurrentToolObservations,true);assert.equal(nameAcceptance.parentRehashedArchive,false);assert.equal(nameAcceptance.parentReplayedNativeReader,false);const namesResult=JSON.parse(verify(nameAcceptance.result,true).content.toString('utf8'));assert.deepEqual(namesResult.archive,scope.archive);assert.deepEqual(namesResult.reader.identity,scope.reader.identity);assert.equal(namesResult.reader.path,scope.reader.path);assert.deepEqual(namesResult.rawNames,nameAcceptance.rawNames);assert.equal(namesResult.returnedNameCount,487);assert.equal(namesResult.uniqueReturnedNameCount,487);assert.equal(namesResult.returnedNames.length,487);assert.equal(namesResult.native.status,0);assert.equal(namesResult.native.signal,null);assert.equal(namesResult.native.stderrBytes,0);const nameBytes=verify(nameAcceptance.rawNames,true).content,nameText=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(nameBytes);assert.ok(Buffer.from(nameText,'utf8').equals(nameBytes));assert.ok(nameText.endsWith('\n'));const listed=nameText.slice(0,-1).split('\n');assert.deepEqual(listed,namesResult.returnedNames);const namesSet=new Set(listed);assert.equal(namesSet.size,487);for(const item of scope.members){assert.ok(namesSet.has(item.member),'member absent from OWN name list: '+item.member);assert.ok(item.member.startsWith('package/'));assert.ok(!item.outputName.includes('/')&&!item.outputName.includes('\n'))}const old20=JSON.parse(verify(scope.previousComparedScope,true).content),old25=JSON.parse(verify(scope.previousHelperAssessment,true).content);assert.equal(old20.selectedMembers.length,20);assert.equal(old25.sourceCopies.length,25);const consumed=new Set([...old20.selectedMembers.map(x=>x.member),...old25.sourceCopies.map(x=>x.member)]);for(const item of scope.members)assert.ok(!consumed.has(item.member),'Requested member was already consumed');return{prior,nameAcceptance,namesResult,namesSet}}
const ownWriteBudget={attempts:0,completed:0,reservedBytes:0,completedBytes:0},nativeCapturePins=[]
function saveOutput(name,content,maximum=65536){
 const bytes=Buffer.byteLength(content);assert.ok(maximum<=65536&&bytes<=maximum);assert.ok(ownWriteBudget.attempts<scope.limits.driverOwnFileAttempts);assert.ok(ownWriteBudget.reservedBytes+bytes<=scope.limits.driverOwnReservedBytes)
 ownWriteBudget.attempts++;ownWriteBudget.reservedBytes+=bytes
 const pin=saveNew(name,content);ownWriteBudget.completed++;ownWriteBudget.completedBytes+=bytes;return pin
}
function chunkBody(member,stream,offset,bytes,sha256,data){return{schema:'selector-artifact-native-chunk/v1',member,stream,offset,bytes,sha256,encoding:'base64',data}}
function nativeBody(member,actual,stdout,stderr,cwd,cwdIdentity){return{schema:'selector-artifact-native-return/v1',scope:scopePin,member,args:['-xOf','-','--',member],cwd,cwdIdentity,status:actual.status,signal:actual.signal===null?null:String(actual.signal).slice(0,128),error:actual.error?errorRecord(actual.error):null,stdout,stderr,sourceFdOpenedAtCapture:descriptorOpened,sourceFdClosedAtCapture:descriptorClosed,directChildTerminal:actual.error===undefined&&actual.status!==null&&actual.signal===null,descendantQuiescenceIndependentlyAttested:false}}
function nativeStem(index){return'launcher-package-selector-artifact-native-'+String(index).padStart(2,'0')}
function captureNative(index,member,actual,cwd,cwdIdentity){
 const complete=actual.error===undefined&&actual.status!==null&&actual.signal===null
 function stream(label,all){assert.ok(Buffer.isBuffer(all));const kept=all.subarray(0,65536),pins=[]
  for(let offset=0,index=0;offset<kept.length||index===0;offset+=16000,index++){assert.ok(index<5);const part=kept.subarray(offset,Math.min(offset+16000,kept.length));const pin=saveOutput(nativeStem(argumentsIndex)+'-'+label+'-'+String(index).padStart(2,'0')+'.json',JSON.stringify(chunkBody(member,label,offset,part.length,hash(part),part.toString('base64')))+'\n',22000);pins.push(pin);nativeCapturePins.push(pin)}
  return{bytes:all.length,sha256:hash(all),retainedBytes:kept.length,completeNativeBytesRetained:complete&&kept.length===all.length,pins}
 }
 const argumentsIndex=index,stdout=stream('stdout',actual.stdout??Buffer.alloc(0)),stderr=stream('stderr',actual.stderr??Buffer.alloc(0))
 const raw=saveOutput(nativeStem(index)+'.json',JSON.stringify(nativeBody(member,actual,stdout,stderr,cwd,cwdIdentity))+'\n',32768);nativeCapturePins.push(raw);syncWork();return{raw,stdout,stderr}
}
function preflightNativeBounds(){
 const wide='9'.repeat(64),identity={dev:wide,ino:wide,uid:'501',mode:'33152',size:'22000',mtimeNs:wide,ctimeNs:wide},path='x'.repeat(256),pin={name:'x'.repeat(96),path,bytes:22000,sha256:'f'.repeat(64),identity}
 const side={bytes:Number.MAX_SAFE_INTEGER,sha256:'f'.repeat(64),retainedBytes:65536,completeNativeBytesRetained:false,pins:Array.from({length:5},()=>pin)}
 const actual={status:Number.MIN_SAFE_INTEGER,signal:'\0'.repeat(128),error:{name:'\0'.repeat(80),code:'\0'.repeat(80),message:'\0'.repeat(1024)}},cwdIdentity={...identity,mode:'16832',size:wide}
 let chunk=0,raw=0
 for(const item of scope.members){chunk=Math.max(chunk,Buffer.byteLength(JSON.stringify(chunkBody(item.member,'stdout',Number.MAX_SAFE_INTEGER,16000,'f'.repeat(64),'A'.repeat(21336)))+'\n'));raw=Math.max(raw,Buffer.byteLength(JSON.stringify(nativeBody(item.member,actual,side,side,path,cwdIdentity))+'\n'))}
 assert.ok(chunk<=22000&&raw<=32768);return{nativeChunkUpperBytes:chunk,nativeRawUpperBytes:raw,normalRetainedControlBytes:65536,sourceQueriesByModel:0}
}

function nativeFailure(){if(!currentAttempt)return null;const a=currentAttempt.actual,stdout=a?.stdout??Buffer.alloc(0),stderr=a?.stderr??Buffer.alloc(0);return{member:currentMember,args:currentAttempt.args,status:a?.status??null,signal:a?.signal??null,error:a?.error?errorRecord(a.error):null,stdoutBytes:stdout.length,stdoutSha256:hash(stdout),stdoutPrefixBase64:stdout.subarray(0,1024).toString('base64'),stdoutPrefixTruncated:stdout.length>1024,stderrBytes:stderr.length,stderrSha256:hash(stderr),stderrPrefixBase64:stderr.subarray(0,1024).toString('base64'),stderrPrefixTruncated:stderr.length>1024,sourceFdOpened:descriptorOpened,sourceFdClosed:descriptorClosed,nativeRaw:currentAttempt.nativeRaw??null}}
const nativeBounds=preflightNativeBounds()
try{for(let i=0;i<2;i++){assert.throws(()=>lstatSync(join(work,nativeStem(i)+'.json')),{code:'ENOENT'});for(const label of['stdout','stderr'])for(let n=0;n<5;n++)assert.throws(()=>lstatSync(join(work,nativeStem(i)+'-'+label+'-'+String(n).padStart(2,'0')+'.json')),{code:'ENOENT'})}assert.equal(scope.schema,'official-app-builder-selector-artifact-content-scope/v1');assert.equal(scope.head,'6410a41bef04ed5e350e532850cd953022d13257');assert.equal(scope.limits.members,2);assert.equal(scope.members.length,2);assert.equal(new Set(scope.members.map(m=>m.member)).size,2);for(const member of scope.members)assert.equal(member.expectedSha256BeforeRead,null);assert.deepEqual(scope.reader.argsTemplate,['-xOf','-','--','<exactmember>']);assert.equal(scope.claimLimits.nativeArchivePathExtraction,false);for(const n of [resultName,failureName,...scope.members.map(m=>m.outputName)])assert.throws(()=>lstatSync(join(work,n)),{code:'ENOENT'});const joined=archiveNames();guard();assert.equal(boundedGit(['rev-parse','HEAD']).toString('utf8').trim(),scope.head);assert.equal(boundedGit(['status','--porcelain=v1','--untracked-files=all']).length,0);guard();const outputNames=new Set(scope.members.map(m=>m.outputName));assert.equal(outputNames.size,2);phase='read-and-copy-members';for(let i=0;i<scope.members.length;i++){const item=scope.members[i];currentMember=item.member;const args=['-xOf','-','--',item.member],cwd=mkdtempSync(join(work,scope.reader.workingDirectoryPrefix)),cwdIdentity=full(lstatSync(cwd,{bigint:true}));assert.equal(dirname(cwd),work);assert.ok(Buffer.byteLength(cwd)<=256);assert.equal(String(cwdIdentity.uid),String(process.getuid()));assert.equal(Number(cwdIdentity.mode)&0o777,0o700);assert.equal(Number(cwdIdentity.mode)&0o022,0);assert.deepEqual(readdirSync(cwd),[]);readerRoots.push({path:cwd,identity:cwdIdentity});guard();const aggregateRemaining=scope.limits.totalReturnedBodyBytes-totalReturnedBodyBytes;assert.ok(aggregateRemaining>0);const maxBuffer=Math.min(scope.limits.perMemberStdoutBytes,aggregateRemaining);assert.ok(maxBuffer>0);const remainingMs=remaining();assert.ok(remainingMs>0,'no positive child deadline remains');fd=undefined;descriptorOpened=false;descriptorClosed=false;const childErrors=[];try{guard();fd=openSync(scope.archive.path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);descriptorOpened=true;assert.deepEqual(full(fstatSync(fd,{bigint:true})),scope.archive.identity);guard();const actual=spawnSync(scope.reader.path,args,{cwd,env:environment,stdio:[fd,'pipe','pipe'],maxBuffer,timeout:Math.min(scope.limits.childTimeoutMs,remaining()),killSignal:'SIGKILL'});currentAttempt={args,actual};const captured=captureNative(i,item.member,actual,cwd,cwdIdentity);currentAttempt.nativeRaw=captured.raw;currentAttempt.capture=captured;if(actual.error)throw actual.error;assert.equal(actual.status,0);assert.equal(actual.signal,null);assert.ok(Buffer.isBuffer(actual.stdout)&&actual.stdout.length>0&&actual.stdout.length<=maxBuffer);assert.ok(Buffer.isBuffer(actual.stderr));assert.ok(actual.stderr.length<=scope.limits.stderrBytes);assert.equal(actual.stderr.length,0);guard()}catch(error){childErrors.push(error)}finally{if(fd!==undefined)try{closeSync(fd);descriptorClosed=true}catch(error){childErrors.push(error)}fd=undefined}if(childErrors.length)throw childErrors.length===1?childErrors[0]:new AggregateError(childErrors,'Archive member read or descriptor close failed',{cause:childErrors[0]});guard();assert.equal(currentAttempt.capture.stdout.completeNativeBytesRetained,true);assert.equal(currentAttempt.capture.stderr.completeNativeBytesRetained,true);const body=currentAttempt.actual.stdout,sealedSha256=hash(body),text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(body);assert.ok(Buffer.from(text,'utf8').equals(body));const bytes=body.length;assert.ok(bytes<=scope.limits.perMemberStdoutBytes);totalReturnedBodyBytes+=bytes;assert.ok(totalReturnedBodyBytes<=scope.limits.totalReturnedBodyBytes);const copied=saveOutput(item.outputName,body);assert.equal(copied.bytes,bytes);assert.equal(copied.sha256,sealedSha256);rawPins.push(copied);memberReceipts.push({member:item.member,memberPresentInAcceptedOwn487Names:true,nativeRaw:currentAttempt.nativeRaw,outputName:item.outputName,output:copied,args,status:currentAttempt.actual.status,signal:currentAttempt.actual.signal,error:null,stdoutBytes:bytes,sha256:sealedSha256,memberSha256FirstSeal:sealedSha256,stderrBytes:0,stderrSha256:hash(Buffer.alloc(0)),sourceFdOpened:descriptorOpened,sourceFdClosed:descriptorClosed,sourceIdentityMatched:true,sourcePinDigestVerifiedByThisRead:false,contentUtf8Strict:true,contentUtf8BomPreserved:true,contentRoundTripExact:true,copyReceipt:{bytes:copied.bytes,sha256:copied.sha256,sourceClosed:true,destinationClosed:true,bodyBytesMatched:true,fullSevenFieldIdentityVerified:true},cwd,cwdIdentity,cwdWasFreshAndEmpty:true});currentAttempt=null;currentMember=null;guard()}assert.equal(rawPins.length,2);assert.equal(memberReceipts.length,2);assert.equal(new Set(rawPins.map(p=>p.name)).size,2);assert.ok(totalReturnedBodyBytes<=scope.limits.totalReturnedBodyBytes);guard();assert.equal(boundedGit(['rev-parse','HEAD']).toString('utf8').trim(),scope.head);assert.equal(boundedGit(['status','--porcelain=v1','--untracked-files=all']).length,0);guard();phase='save-result';const elapsedNs=String(process.hrtime.bigint()-archiveNameClockStart);const result={schema:'official-app-builder-selector-artifact-content-result/v1',head:scope.head,scope:scopePin,archive:scope.archive,priorArtifactAcceptance:scope.priorArtifactAcceptance,nameAcceptance:scope.nameAcceptance,nameResult:joined.nameAcceptance.result,rawNameInput:joined.nameAcceptance.rawNames,reader:{path:scope.reader.path,identity:scope.reader.identity,previousVersion:scope.reader.previousVersion,argsTemplate:scope.reader.argsTemplate,memberCount:memberReceipts.length,roots:readerRoots},members:memberReceipts,memberCount:memberReceipts.length,totalReturnedBodyBytes,nativeBounds,nativeCapturePins,ownWriteBudgetSnapshot:{...ownWriteBudget},elapsedNsSampledBeforeResultWrite:elapsedNs,archiveHashRechecked:false,versionProbeReplayed:false,nameListingReplayed:false,oldTwentyMemberComparisonReplayed:false,nativeArchivePathExtraction:false,wholeArchiveConsumptionMeasured:false,nativeCompressedReadBytesMeasured:false,freshArchiveDigestVerification:false,signedProvenanceVerified:false,currentInstalledHelperCorrespondenceVerified:false,artifactCandidateOnly:true,contentsReadAsOwnTextData:true,packageCodeEvaluated:false,fullPayloadOrImportClosureEstablished:false,toolExecutionAdmitted:false,policyAccepted:false,physicalClosureAdmitted:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false};const pin=saveOutput(resultName,JSON.stringify(result)+'\n');syncWork();guard();console.log(JSON.stringify({result:pin,memberCount:memberReceipts.length,totalReturnedBodyBytes,artifactCandidateOnly:true,currentInstalledHelperCorrespondenceVerified:false}))}catch(error){const failure={schema:'official-app-builder-selector-artifact-content-failure/v1',phase,scope:scopePin,archive:scope.archive,readerRoots,nativeCapturePins,ownWriteBudgetSnapshot:{...ownWriteBudget},members:memberReceipts,memberCount:memberReceipts.length,totalReturnedBodyBytes,currentMember,currentAttempt:nativeFailure(),descriptorOpened,descriptorClosed,errors:[errorRecord(error),...(error instanceof AggregateError?error.errors.slice(0,2).map(errorRecord):[])],partialOutputsPreserved:true,readerLastObservedIdentity:readerRoots.at(-1)?.identity??null,readerFinalFailureAuthentication:false,sourceOrArchiveIOContinuedAfterFailure:false,artifactCandidateOnly:true,currentInstalledHelperCorrespondenceVerified:false,packageExecutionAdmitted:false,wholeGoalComplete:false};let pin;try{pin=saveOutput(failureName,JSON.stringify(failure)+'\n');syncWork()}catch(saveError){console.error(JSON.stringify({primary:errorRecord(error),save:errorRecord(saveError)}))}console.log(JSON.stringify({artifactCandidateOnly:false,failure:pin??null,error:errorRecord(error)}));process.exitCode=1}
