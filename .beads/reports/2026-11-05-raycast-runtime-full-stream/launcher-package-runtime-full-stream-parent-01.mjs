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



assert.ok(cfg&&cfg.scope&&cfg.driver&&cfg.caller&&cfg.envelope&&cfg.driverReview&&cfg.callerReview&&cfg.parent&&cfg.parentReview)
const expectedNode={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'}
const environment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'}
const workPin=directoryPin(work)
function guard(){assert.deepEqual(directoryPin(work),workPin);assert.equal(realpathSync(process.execPath),process.execPath);assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),expectedNode);assert.deepEqual({...process.env},environment)}
function auth(pin,retain=true){guard();assert.equal(dirname(pin.path),work);assert.equal(basename(pin.path),pin.name);assert.ok(Number.isSafeInteger(pin.bytes)&&pin.bytes>=0&&pin.bytes<=65536);const f=checkedFile(pin.path,65536,retain);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);guard();return f}
const scope=JSON.parse(auth(cfg.scope).content),envelope=JSON.parse(auth(cfg.envelope).content),parentReview=JSON.parse(auth(cfg.parentReview).content),driverReview=JSON.parse(auth(cfg.driverReview).content),callerReview=JSON.parse(auth(cfg.callerReview).content)
assert.equal(scope.schema,'runtime-full-own-stream-join-scope/v1');assert.equal(envelope.schema,'runtime-full-own-stream-join-control-envelope/v1');assert.deepEqual(envelope.scope,cfg.scope);assert.deepEqual(envelope.code,cfg.driver);assert.deepEqual(envelope.caller,cfg.caller);assert.equal(envelope.allDriverRecordsBoundedBeforeEffects,true);assert.equal(envelope.allCallerRecordsBoundedBeforeEffects,true)
assert.deepEqual(Object.keys(envelope.controlRecordBounds).sort(),['started','inputs','summary','result','returned','failure'].sort());assert.deepEqual(Object.keys(envelope.callerControlRecordBounds).sort(),['acceptance','failure'].sort())
for(const n of[...Object.values(envelope.controlRecordBounds),...Object.values(envelope.callerControlRecordBounds)])assert.ok(Number.isSafeInteger(n)&&n>0&&n<=65536)
for(const review of[parentReview,driverReview,callerReview]){assert.deepEqual(review.reviewReferences,['code simplification','security and hardening','performance optimization']);assert.equal(review.currentMaterialFindings,0);assert.equal(review.rootLiteralReviewPassed,true);assert.equal(review.independentStrongAllThreePassed,true);assert.equal(review.actualPackageOwnerGo,false)}
assert.equal(parentReview.schema,'runtime-full-own-stream-parent-review/v1');for(const key of['scope','driver','caller','parent','envelope','driverReview','callerReview'])assert.deepEqual(parentReview[key],cfg[key]);assert.equal(parentReview.sequentialOwnMetadataDriverAndCallerGo,true)
assert.deepEqual(driverReview.scope,cfg.scope);assert.deepEqual(driverReview.code,cfg.driver);assert.deepEqual(driverReview.envelope,cfg.envelope);assert.equal(driverReview.ownMetadataStreamJoinGo,true)
assert.deepEqual(callerReview.scope,cfg.scope);assert.deepEqual(callerReview.driver,cfg.driver);assert.deepEqual(callerReview.code,cfg.caller);assert.deepEqual(callerReview.controlRecordBounds,envelope.callerControlRecordBounds);assert.equal(callerReview.ownOutputVerificationGo,true)
const driverSource=auth(cfg.driver),callerSource=auth(cfg.caller);auth(cfg.parent,false)
for(const name of['launcher-package-runtime-full-stream-parent-result-01.json',...Object.values(scope.controlNames),'launcher-package-runtime-full-stream-caller-acceptance-01.json','launcher-package-runtime-full-stream-caller-failure-01.json'])assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
for(const phase of['driver','caller']){
 assert.throws(()=>lstatSync(join(work,'launcher-package-runtime-full-stream-'+phase+'-native-01.json')),{code:'ENOENT'})
 for(const stream of['stdout','stderr'])for(let index=0;index<32;index++)assert.throws(()=>lstatSync(join(work,'launcher-package-runtime-full-stream-'+phase+'-native-'+stream+'-'+String(index).padStart(2,'0')+'.json')),{code:'ENOENT'})
}
function retainNative(bytes,phase,stream,nativeComplete){
 const pins=[],retainedBytes=Math.min(bytes.length,262144)
 for(let offset=0,index=0;offset<retainedBytes||index===0;offset+=16000,index++){
  const part=bytes.subarray(offset,Math.min(offset+16000,retainedBytes))
  const data=part.toString('base64');assert.ok(Buffer.from(data,'base64').equals(part))
  pins.push(saveNew('launcher-package-runtime-full-stream-'+phase+'-native-'+stream+'-'+String(index).padStart(2,'0')+'.json',JSON.stringify({schema:'runtime-full-own-stream-native-chunk/v1',phase,stream,offset,bytes:part.length,sha256:hash(part),encoding:'base64',data})+'\n'))
 }
 return{bytes:bytes.length,sha256:hash(bytes),encoding:'base64',retainedBytes,maximumRetainedNativeBytes:262144,completeNativeBytesRetained:nativeComplete&&bytes.length<=262144,pins}
}
const {spawnSync}=await import('node:child_process')
function run(phase,source,childCfg){
 guard();const actual=spawnSync(process.execPath,['--input-type=module'],{input:'const cfg='+JSON.stringify(childCfg)+';\n'+source.content.toString('utf8'),cwd:repo,env:environment,timeout:186000,maxBuffer:65536})
 const nativeComplete=actual.error===undefined&&actual.status!==null&&actual.signal===null
 const stdout=retainNative(actual.stdout??Buffer.alloc(0),phase,'stdout',nativeComplete),stderr=retainNative(actual.stderr??Buffer.alloc(0),phase,'stderr',nativeComplete)
 const raw=saveNew('launcher-package-runtime-full-stream-'+phase+'-native-01.json',JSON.stringify({schema:'runtime-full-own-stream-parent-native/v1',phase,scope:cfg.scope,code:phase==='driver'?cfg.driver:cfg.caller,review:phase==='driver'?cfg.driverReview:cfg.callerReview,parent:cfg.parent,envelope:cfg.envelope,status:actual.status,signal:actual.signal,error:actual.error?{name:String(actual.error.name).slice(0,80),message:String(actual.error.message).slice(0,1024),code:String(actual.error.code??'').slice(0,128)}:null,stdout,stderr,directChildTerminal:actual.status!==null||actual.signal!==null,descendantQuiescenceIndependentlyAttested:false,parentOriginalPayloadQueries:0})+'\n')
 console.log(JSON.stringify({phase,raw,status:actual.status,signal:actual.signal,error:actual.error?.code??null}))
 assert.equal(actual.error,undefined);assert.equal(actual.status,0);assert.equal(actual.signal,null);assert.equal(stderr.bytes,0);assert.equal(stdout.completeNativeBytesRetained,true);assert.equal(stderr.completeNativeBytesRetained,true);guard()
 const decoded=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(actual.stdout),value=JSON.parse(decoded.trimEnd())
 return{raw,stdout,stderr,value}
}
const driverRun=run('driver',driverSource,{scope:cfg.scope,code:cfg.driver,review:cfg.driverReview,envelope:cfg.envelope})
const returnedPin=driverRun.value.returned
assert.equal(returnedPin.name,scope.controlNames.returned)
const returned=JSON.parse(auth(returnedPin).content),{returned:ignored,...nativeReturned}=driverRun.value
assert.deepEqual(returned,nativeReturned);assert.deepEqual(returned.scope,cfg.scope);assert.deepEqual(returned.code,cfg.driver);assert.equal(returned.head,scope.head);assert.equal(returned.allExpectedOwnMetadataJoined,true);assert.equal(returned.callerAcceptancePending,true);assert.equal(returned.actualPackageOwnerGo,false);assert.equal(returned.wholeGoalComplete,false)
const callerRun=run('caller',callerSource,{scope:cfg.scope,driver:cfg.driver,code:cfg.caller,review:cfg.callerReview,returned:returnedPin})
const acceptancePin=callerRun.value.receipt
assert.equal(acceptancePin.name,'launcher-package-runtime-full-stream-caller-acceptance-01.json')
const acceptance=JSON.parse(auth(acceptancePin).content),{receipt:ignoredCaller,...nativeAcceptance}=callerRun.value
assert.deepEqual(acceptance,nativeAcceptance);assert.deepEqual(acceptance.returned,returnedPin);assert.deepEqual(acceptance.scope,cfg.scope);assert.deepEqual(acceptance.driver,cfg.driver);assert.deepEqual(acceptance.code,cfg.caller);assert.equal(acceptance.root,returned.root);assert.equal(acceptance.allNewOwnOutputFileBodiesAndFull7Verified,true);assert.equal(acceptance.exactNamespaceVerified,true);assert.equal(acceptance.independentDirectoryAndMetadataGlobalFoldsVerified,true);assert.equal(acceptance.originalRuntimePayloadBodyQueries,0);assert.equal(acceptance.copyEligible,false);assert.equal(acceptance.actualPackageOwnerGo,false);assert.equal(acceptance.wholeGoalComplete,false)
for(const p of[cfg.scope,cfg.driver,cfg.caller,cfg.envelope,cfg.driverReview,cfg.callerReview,cfg.parent,cfg.parentReview])auth(p,false)
assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0)
const result={schema:'runtime-full-own-stream-parent-acceptance/v1',head:scope.head,scope:cfg.scope,driver:cfg.driver,caller:cfg.caller,parent:cfg.parent,envelope:cfg.envelope,driverReview:cfg.driverReview,callerReview:cfg.callerReview,parentReview:cfg.parentReview,driverNative:driverRun.raw,callerNative:callerRun.raw,returned:returnedPin,callerAcceptance:acceptancePin,root:returned.root,rootIdentity:returned.rootIdentity,counts:acceptance.counts,groups:acceptance.groups,outputStats:acceptance.stats,sourceStats:returned.sourceStats,bothDirectChildrenTerminalStatus0:true,driverReceiptAuthenticatedBeforeCallerStart:true,onlyActualReturnedPinInjectedIntoCaller:true,nativeReturnAndSavedReceiptsMatched:true,descendantQuiescenceIndependentlyAttested:false,originalSourceOrPayloadOrCompletedTestsReplayed:false,originalRuntimePayloadBodyQueries:0,aliasesResolved:false,metadataCandidateOnly:true,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
const receipt=saveNew('launcher-package-runtime-full-stream-parent-result-01.json',JSON.stringify(result)+'\n')
const id=full(lstatSync(work,{bigint:true})),fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[]
try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),id);fsyncSync(fd)}catch(error){errors.push(error)}
try{closeSync(fd)}catch(error){errors.push(error)}
if(errors.length)throw new AggregateError(errors,'OWN parent WORK sync/close failed')
assert.deepEqual(full(lstatSync(work,{bigint:true})),id);guard()
console.log(JSON.stringify({receipt,...result}))
