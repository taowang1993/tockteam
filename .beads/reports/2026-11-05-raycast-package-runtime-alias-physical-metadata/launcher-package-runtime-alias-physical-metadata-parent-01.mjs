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



const env={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'}
const nodeIdentity={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'}
const parentCutoffNs=process.hrtime.bigint()+400000000000n
function deadline(){assert.ok(process.hrtime.bigint()<parentCutoffNs,'Physical alias metadata parent deadline exceeded')}
function runtimeGuard(){deadline();assert.deepEqual({...process.env},env);assert.equal(process.arch,'arm64');assert.equal(realpathSync(process.execPath),process.execPath);assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),nodeIdentity);assert.deepEqual(folderIdentity(),bootstrapFolder)}
function auth(p,retain=true){runtimeGuard();assert.equal(dirname(p.path),work);assert.equal(basename(p.path),p.name);const f=checkedFile(p.path,65536,retain);runtimeGuard();assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
function syncWork(){runtimeGuard();const id=full(lstatSync(work,{bigint:true})),fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[];try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),id);fsyncSync(fd)}catch(e){errors.push(e)}try{closeSync(fd)}catch(e){errors.push(e)}if(errors.length)throw new AggregateError(errors,'Parent WORK sync/close failed');assert.deepEqual(full(lstatSync(work,{bigint:true})),id);runtimeGuard()}
function remainingGit(args){runtimeGuard();checkGitConfig();const timeout=Math.max(1,Math.min(30000,Number((parentCutoffNs-process.hrtime.bigint())/1000000n)));deadline();const bytes=execFileSync('/usr/bin/git',[...gitBase,...args],{cwd:repo,env:gitEnvironment,timeout,maxBuffer:65536});deadline();checkGitConfig();runtimeGuard();return bytes}
function currentGit(){assert.equal(remainingGit(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(remainingGit(['symbolic-ref','--short','HEAD']).toString().trim(),'main');assert.equal(remainingGit(['status','--porcelain=v1','-z','--untracked-files=all']).length,0)}
const scope=JSON.parse(auth(cfg.scope).content),envelope=JSON.parse(auth(cfg.envelope).content),driverReview=JSON.parse(auth(cfg.driverReview).content),callerReview=JSON.parse(auth(cfg.callerReview).content),parentReview=JSON.parse(auth(cfg.parentReview).content)
assert.equal(scope.schema,'runtime-alias-physical-metadata-scope/v1');assert.equal(envelope.schema,'runtime-alias-physical-metadata-control-envelope/v1');assert.deepEqual(envelope.scope,cfg.scope);assert.deepEqual(envelope.driver,cfg.driver);assert.deepEqual(envelope.caller,cfg.caller);assert.deepEqual(envelope.parent,cfg.parent);assert.equal(envelope.allDriverRecordsBoundedBeforeEffects,true);assert.equal(envelope.allCallerRecordsBoundedBeforeEffects,true);assert.equal(envelope.allParentRecordsBoundedBeforeEffects,true);assert.equal(envelope.fullOuterRowBoundedBeforeEffects,true);assert.equal(envelope.aggregateCostModelBoundedBeforeEffects,true)
const references=['code simplification','security and hardening','performance optimization']
for(const review of[driverReview,callerReview,parentReview]){assert.deepEqual(review.reviewReferences,references);assert.equal(review.currentMaterialFindings,0);assert.equal(review.rootLiteralReviewPassed,true);assert.equal(review.independentStrongAllThreePassed,true);assert.equal(review.actualPackageOwnerGo,false);assert.deepEqual(review.scope,cfg.scope);assert.deepEqual(review.envelope,cfg.envelope);assert.deepEqual(review.parent,cfg.parent)}
assert.deepEqual(driverReview.code,cfg.driver);assert.deepEqual(driverReview.controlRecordBounds,envelope.driverControlBounds);assert.equal(driverReview.originalAliasLiteralAndTerminalMetadataGo,true)
assert.deepEqual(callerReview.code,cfg.caller);assert.deepEqual(callerReview.driver,cfg.driver);assert.deepEqual(callerReview.controlRecordBounds,envelope.callerControlBounds);assert.equal(callerReview.ownOutputVerificationGo,true)
assert.deepEqual(parentReview.code,cfg.parent);assert.deepEqual(parentReview.driver,cfg.driver);assert.deepEqual(parentReview.caller,cfg.caller);assert.deepEqual(parentReview.driverReview,cfg.driverReview);assert.deepEqual(parentReview.callerReview,cfg.callerReview);assert.deepEqual(parentReview.controlRecordBounds,envelope.parentControlBounds);assert.equal(parentReview.sequentialPhysicalMetadataDriverAndOwnCallerGo,true)
for(const obj of[envelope.driverControlBounds,envelope.callerControlBounds,envelope.parentControlBounds])for(const n of Object.values(obj))assert.ok(Number.isSafeInteger(n)&&n>0&&n<=65536)
const codeFiles={driver:auth(cfg.driver).content.toString('utf8'),caller:auth(cfg.caller).content.toString('utf8')};auth(cfg.parent,false)
for(const[p,s]of[[cfg.driver,cfg.driverSyntax],[cfg.caller,cfg.callerSyntax],[cfg.parent,cfg.parentSyntax]]){const syntax=JSON.parse(auth(s).content);assert.deepEqual(syntax.code,p);assert.equal(syntax.status,0);assert.equal(syntax.signal,null);assert.equal(syntax.error,null);assert.equal(syntax.stdout,'');assert.equal(syntax.stderr,'')}
for(const p of[envelope.controlModel,envelope.controlModelResult,envelope.parentModel,envelope.parentModelResult])auth(p,false)
currentGit()
for(const name of Object.values(scope.controlNames))assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
for(const phase of['driver','caller']){for(const stream of['stdout','stderr'])for(let index=0;index<17;index++)assert.throws(()=>lstatSync(join(work,'launcher-package-runtime-alias-physical-metadata-attempt-01-'+phase+'-native-'+stream+'-'+String(index).padStart(2,'0')+'.json')),{code:'ENOENT'});assert.throws(()=>lstatSync(join(work,'launcher-package-runtime-alias-physical-metadata-attempt-01-'+phase+'-native-01.json')),{code:'ENOENT'})}
assert.throws(()=>lstatSync(join(work,'launcher-package-runtime-alias-physical-metadata-parent-result-01.json')),{code:'ENOENT'})
const flags={metadataCandidateOnly:true,currentStageTreeAuthenticated:false,sourcePayloadProvenanceAttested:false,physicalAliasesVerified:false,physicalChainsIndependentlyVerified:false,physicalClosureAdmitted:false,destinationInventoryAdmitted:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
function assertFlags(body){for(const[k,v]of Object.entries(flags))assert.equal(body[k],v)}
function saveBounded(name,body,key){const text=JSON.stringify(body)+'\n';assert.ok(Buffer.byteLength(text)<=envelope.parentControlBounds[key]);return saveNew(name,text)}
const{spawnSync}=await import('node:child_process')
function run(phase,code,review,stageCfg){
 runtimeGuard();auth(code,false);auth(review,false);currentGit()
 const remaining=Math.max(1,Math.min(scope.costModel.parentPerChildTimeoutMs,Number((parentCutoffNs-process.hrtime.bigint())/1000000n)));runtimeGuard()
 const native=spawnSync(process.execPath,['--input-type=module'],{cwd:work,env,input:'const cfg='+JSON.stringify(stageCfg)+';\n'+codeFiles[phase],timeout:remaining,maxBuffer:65536}),complete=native.error===undefined&&native.status!==null&&native.signal===null
 function preserve(buffer,stream){const all=buffer??Buffer.alloc(0);assert.ok(Buffer.isBuffer(all));const retained=all.subarray(0,262144),pins=[];for(let offset=0,index=0;offset<retained.length||index===0;index++){const bytes=retained.subarray(offset,Math.min(offset+16000,retained.length));const body={schema:'runtime-alias-physical-metadata-native-chunk/v1',phase,stream,offset,bytes:bytes.length,sha256:hash(bytes),data:bytes.toString('base64')};pins.push(saveBounded('launcher-package-runtime-alias-physical-metadata-attempt-01-'+phase+'-native-'+stream+'-'+String(index).padStart(2,'0')+'.json',body,'nativeChunk'));offset+=bytes.length;if(offset===retained.length)break}return{bytes:all.length,sha256:hash(all),retainedBytes:retained.length,completeNativeBytesRetained:complete&&retained.length===all.length,pins}}
 const stdout=preserve(native.stdout,'stdout'),stderr=preserve(native.stderr,'stderr')
 const raw=saveBounded('launcher-package-runtime-alias-physical-metadata-attempt-01-'+phase+'-native-01.json',{schema:'runtime-alias-physical-metadata-parent-native/v1',phase,scope:cfg.scope,code,review,parent:cfg.parent,envelope:cfg.envelope,status:native.status,signal:native.signal===null?null:String(native.signal).slice(0,128),error:native.error?{name:String(native.error.name).slice(0,80),message:String(native.error.message).slice(0,2048),code:native.error.code===undefined?null:String(native.error.code).slice(0,128)}:null,stdout,stderr,directChildTerminal:complete,descendantQuiescenceIndependentlyAttested:false,parentOriginalPayloadQueries:0},'nativeRaw')
 syncWork();console.log(JSON.stringify({phase,raw}))
 assert.equal(native.error,undefined);assert.equal(native.status,0);assert.equal(native.signal,null);assert.equal(native.stderr.length,0);assert.equal(stdout.completeNativeBytesRetained,true);assert.equal(stderr.completeNativeBytesRetained,true)
 const text=new TextDecoder('utf8',{fatal:true,ignoreBOM:true}).decode(native.stdout);assert.equal(Buffer.byteLength(text),native.stdout.length);assert.equal(text.trimEnd().split('\n').length,1)
 const packet=JSON.parse(text);assert.ok(packet.receipt);assertFlags(packet);runtimeGuard()
 return{raw,packet}
}


const driverCfg={scope:cfg.scope,code:cfg.driver,review:cfg.driverReview,envelope:cfg.envelope},driverRun=run('driver',cfg.driver,cfg.driverReview,driverCfg),returnedPin=driverRun.packet.receipt
assert.equal(returnedPin.name,scope.controlNames.returned);const returned=JSON.parse(auth(returnedPin).content);assert.equal(returned.schema,'runtime-alias-physical-metadata-return/v1');assert.equal(returned.head,scope.head);assert.deepEqual(returned.scope,cfg.scope);assert.deepEqual(returned.code,cfg.driver);assert.equal(returned.callerAcceptancePending,true);assert.equal(returned.records,59570);assert.equal(returned.originalRuntimePayloadBodyQueries,0);assert.equal(returned.allSourceAliasLiteralAndTerminalMetadataMatchesExpected,true);assertFlags(returned)
const expectedDriverPacket={receipt:returnedPin,root:returned.root,rootIdentity:returned.rootIdentity,result:returned.result,summary:returned.summary,ownFiles:returned.ownFiles,ownBytes:returned.ownBytes,records:returned.records,allSourceAliasLiteralAndTerminalMetadataMatchesExpected:true,plannedPhysicalCost:returned.plannedPhysicalCost,expectedLiteralBytes:returned.expectedLiteralBytes,...flags};assert.deepEqual(driverRun.packet,expectedDriverPacket);assert.deepEqual(returned.plannedPhysicalCost,scope.source.plannedPhysicalCost);assert.ok(Number.isSafeInteger(returned.expectedLiteralBytes)&&returned.expectedLiteralBytes>=18831&&returned.expectedLiteralBytes<=3690876)
assert.equal(returned.started.name,scope.controlNames.started);const started=JSON.parse(auth(returned.started).content);assert.equal(started.schema,'runtime-alias-physical-metadata-started/v1');assert.deepEqual(started.scope,cfg.scope);assert.deepEqual(started.code,cfg.driver);assert.deepEqual(started.review,cfg.driverReview);assert.deepEqual(started.envelope,cfg.envelope);assert.equal(started.head,scope.head);assert.equal(started.allSourceAliasLiteralAndTerminalMetadataMatchesExpected,false);assertFlags(started)
assert.equal(returned.sourceStarted.name,scope.controlNames.sourceStarted);const sourceStarted=JSON.parse(auth(returned.sourceStarted).content);assert.equal(sourceStarted.schema,'runtime-alias-physical-metadata-source-started/v1');assert.deepEqual(sourceStarted.scope,cfg.scope);assert.deepEqual(sourceStarted.code,cfg.driver);assert.deepEqual(sourceStarted.review,cfg.driverReview);assert.deepEqual(sourceStarted.envelope,cfg.envelope);assert.equal(sourceStarted.head,scope.head);assert.equal(sourceStarted.allRequestsAndGuardPathsPrevalidated,true);assert.equal(sourceStarted.outputDirectoryRowsAreExpectedMetadataOnly,true);assert.equal(sourceStarted.regularFileBodyQueriesAllowed,false);assert.deepEqual(sourceStarted.sourceReturned,scope.source.returned);assert.equal(sourceStarted.sourceWireSha256,scope.source.wireSha256);assert.deepEqual(sourceStarted.expectedPhysicalCost,returned.plannedPhysicalCost);assert.equal(sourceStarted.expectedLiteralBytes,returned.expectedLiteralBytes);assert.equal(sourceStarted.allSourceAliasLiteralAndTerminalMetadataMatchesExpected,false);assert.equal(sourceStarted.originalRuntimePayloadBodyQueries,0);assertFlags(sourceStarted)
const callerCfg={scope:cfg.scope,driver:cfg.driver,code:cfg.caller,review:cfg.callerReview,envelope:cfg.envelope,returned:returnedPin},callerRun=run('caller',cfg.caller,cfg.callerReview,callerCfg),acceptancePin=callerRun.packet.receipt
assert.equal(acceptancePin.name,scope.controlNames.callerAcceptance);const acceptance=JSON.parse(auth(acceptancePin).content);assert.equal(acceptance.schema,'runtime-alias-physical-metadata-caller-acceptance/v1');assert.equal(acceptance.head,scope.head);assert.deepEqual(acceptance.scope,cfg.scope);assert.deepEqual(acceptance.driver,cfg.driver);assert.deepEqual(acceptance.code,cfg.caller);assert.deepEqual(acceptance.review,cfg.callerReview);assert.deepEqual(acceptance.returned,returnedPin);assert.equal(acceptance.root,returned.root);assert.deepEqual(acceptance.rootIdentity,returned.rootIdentity);assert.deepEqual(acceptance.result,returned.result);assert.deepEqual(acceptance.sourceStarted,returned.sourceStarted);assert.equal(acceptance.stats.files,returned.ownFiles);assert.equal(acceptance.stats.bytes,returned.ownBytes);assert.equal(acceptance.stats.records,59570);assert.equal(acceptance.expectedLiteralBytes,returned.expectedLiteralBytes);assert.deepEqual(acceptance.plannedPhysicalCost,returned.plannedPhysicalCost)
for(const key of['allNewOwnOutputBodiesAndFull7Verified','exactNamespaceVerified','indexAndRecordContinuityVerified','rootTagsAndLogicalOrdinalSpansVerified','ancestorUnionsAndLogicalCostsIndependentlyVerified','observationTuplesAndExpectedLiteralDigestsIndependentlyVerified','acceptedInputParameterWireProjectedFromNewOutputAndMatched','physicalSourceChecksAttestedByPinnedDriver','allSourceAliasLiteralAndTerminalMetadataMatchesExpected'])assert.equal(acceptance[key],true)
assert.equal(acceptance.originalPhysicalSourceQueriesIndependentlyReplayed,false);assert.equal(acceptance.aliasSemanticsIndependentlyRecomputed,false);assert.equal(acceptance.originalRuntimePayloadBodyQueries,0);assert.equal(acceptance.sourceProjectionSha256,scope.source.wireSha256);assert.equal(acceptance.projectedInputWireBytes,scope.source.wireBytes);assertFlags(acceptance)
const expectedObservations={directoriesExpectedMetadataOnly:40739,aliasesChecked:18831,distinctTerminalRequests:4856,individualAliasLiteralAndIdentityMatches:18831,individualTerminalMetadataMatches:18831,expectedLiteralBytes:returned.expectedLiteralBytes,allSourceAliasLiteralAndTerminalMetadataMatchesExpected:true,physicalSourceChecksAttestedByPinnedDriver:true,physicalChainsIndependentlyVerified:false,regularFileBodyQueries:0};assert.deepEqual(acceptance.observations,expectedObservations)
const expectedCallerPacket={receipt:acceptancePin,root:acceptance.root,stats:acceptance.stats,observations:acceptance.observations,plannedPhysicalCost:acceptance.plannedPhysicalCost,expectedLiteralBytes:acceptance.expectedLiteralBytes,allNewOwnOutputBodiesAndFull7Verified:true,allSourceAliasLiteralAndTerminalMetadataMatchesExpected:true,...flags};assert.deepEqual(callerRun.packet,expectedCallerPacket)
for(const p of[cfg.scope,cfg.driver,cfg.caller,cfg.parent,cfg.envelope,cfg.driverReview,cfg.callerReview,cfg.parentReview])auth(p,false);currentGit()
const body={schema:'runtime-alias-physical-metadata-parent-acceptance/v1',head:scope.head,scope:cfg.scope,driver:cfg.driver,caller:cfg.caller,parent:cfg.parent,envelope:cfg.envelope,driverReview:cfg.driverReview,callerReview:cfg.callerReview,parentReview:cfg.parentReview,driverNative:driverRun.raw,callerNative:callerRun.raw,returned:returnedPin,callerAcceptance:acceptancePin,sourceStarted:returned.sourceStarted,root:returned.root,rootIdentity:returned.rootIdentity,stats:acceptance.stats,observations:acceptance.observations,plannedPhysicalCost:acceptance.plannedPhysicalCost,expectedLiteralBytes:acceptance.expectedLiteralBytes,sourceProjectionSha256:acceptance.sourceProjectionSha256,projectedInputWireBytes:acceptance.projectedInputWireBytes,bothDirectChildrenTerminalStatus0:true,driverReceiptAuthenticatedBeforeCallerStart:true,onlyActualReturnedPinInjectedIntoCaller:true,nativeReturnsMatchedSavedReceipts:true,descendantQuiescenceIndependentlyAttested:false,physicalSourceChecksAttestedByPinnedDriver:true,newOwnObservationTuplesSourceParameterWireAncestorCostsIndependentlyVerified:true,parentOriginalSourceOr896BulkOrCompletedTestsReplayed:false,allSourceAliasLiteralAndTerminalMetadataMatchesExpected:true,originalRuntimePayloadBodyQueries:0,...flags}
const receipt=saveBounded('launcher-package-runtime-alias-physical-metadata-parent-result-01.json',body,'parentResult');syncWork();console.log(JSON.stringify({receipt,...body}))
