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



assert.ok(cfg && ['red','green'].includes(cfg.phase))
assert.equal(cfg.module.name,'launcher-package-runtime-file-copy-01.mjs');assert.equal(cfg.module.path,join(work,'launcher-package-runtime-file-copy-01.mjs'));assert.equal(cfg.redModule.name,cfg.module.name);assert.equal(cfg.redModule.path,cfg.module.path);assert.equal(cfg.test.name,'launcher-package-runtime-file-copy-test-03.mjs');assert.equal(cfg.test.path,join(work,cfg.test.name));if(cfg.phase==='red')assert.deepEqual(cfg.module,cfg.redModule)
const sourceWork=directoryPin(work), expectedNode={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'}
function guard(){assert.deepEqual(directoryPin(work),sourceWork);assert.equal(realpathSync(process.execPath),process.execPath);assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),expectedNode);assert.deepEqual({...process.env},{HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'})}
function auth(p,retain=true){guard();assert.equal(dirname(p.path),work);assert.equal(basename(p.path),p.name);const f=checkedFile(p.path,65536,retain);guard();assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
const scope=JSON.parse(auth(cfg.scope).content),syntax=JSON.parse(auth(cfg.syntax).content),review=JSON.parse(auth(cfg.review).content)
assert.equal(scope.schema,'runtime-file-copy-unit-scope/v1');assert.equal(scope.originalSourceOrCandidateOrPayloadQueriesByTests,0);assert.equal(scope.expectedCases,8);assert.equal(scope.privateWorkFixturesOnly,true);assert.equal(scope.maximumFixtureRoots,8);assert.equal(scope.maximumSingleSeedBytes,131073);assert.equal(scope.maximumAggregateSeedBytes,1048576);assert.equal(scope.maximumFixtureLogicalFileBytes,4194304);assert.equal(scope.maximumHelperInvocations,11);assert.equal(scope.maximumNativeRetainedPerStream,262144);assert.equal(scope.maximumNativeChunksPerStream,17);assert.equal(scope.normalRetainedControlBytes,65536);assert.equal(scope.originalCopierAndCoreUnchanged,true);assert.equal(scope.copyEligible,false)

assert.deepEqual(syntax.testFile,cfg.test);assert.deepEqual(syntax.redModule,cfg.redModule);assert.equal(syntax.status,0);assert.equal(syntax.signal,null);assert.equal(syntax.error,null);assert.equal(syntax.stdout,'');assert.equal(syntax.stderr,'');assert.equal(syntax.testExecuted,false)

for(const key of ['scope','test','module','runner','redModule'])assert.deepEqual(review[key],cfg[key])
assert.equal(review.phase,cfg.phase);assert.deepEqual(review.reviewReferences,['code simplification','security and hardening','performance optimization']);assert.equal(review.currentMaterialFindings,0);assert.equal(review.rootLiteralReviewPassed,true);assert.equal(review.independentStrongAllThreePassed,true);assert.equal(review.privateFixtureTestGo,true);assert.equal(review.actualPackageOwnerGo,false)
auth(cfg.test);auth(cfg.module);auth(cfg.redSource);auth(cfg.runner)
if(cfg.phase==='red'){assert.equal(cfg.module.sha256,cfg.redSource.sha256);assert.equal(cfg.module.bytes,cfg.redSource.bytes)}else{const red=JSON.parse(auth(cfg.redReceipt).content);assert.equal(red.phase,'red');assert.equal(red.genuineBehaviorRed,true);assert.deepEqual(red.module,cfg.redModule);assert.deepEqual(red.redSource,cfg.redSource);assert.equal(red.module.bytes,cfg.redSource.bytes);assert.equal(red.module.sha256,cfg.redSource.sha256);assert.deepEqual(red.scope,cfg.scope);assert.deepEqual(red.runner,cfg.runner);assert.equal(red.head,cfg.head);assert.deepEqual(red.test,cfg.test);assert.equal(red.counts.tests,8);assert.equal(red.counts.fail,8);assert.equal(red.counts.pass,0);assert.equal(red.assertionFailures,8);assert.notEqual(cfg.module.sha256,cfg.redSource.sha256)}
assert.equal(git(['rev-parse','HEAD']).toString().trim(),cfg.head);assert.equal(git(['symbolic-ref','--short','HEAD']).toString().trim(),'main');assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0)
const stem='launcher-package-runtime-file-copy-'+cfg.phase
for(const label of ['raw','receipt'])assert.throws(()=>lstatSync(join(work,stem+'-'+label+'-01.json')),{code:'ENOENT'})
for(const stream of ['stdout','stderr'])for(let index=0;index<17;index++)assert.throws(()=>lstatSync(join(work,stem+'-stream-'+stream+'-'+String(index).padStart(2,'0')+'.json')),{code:'ENOENT'})
function syncWork(){const id=full(lstatSync(work,{bigint:true})),fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[];try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),id);fsyncSync(fd)}catch(e){errors.push(e)}try{closeSync(fd)}catch(e){errors.push(e)}if(errors.length)throw new AggregateError(errors,'TDD WORK sync/close failed');assert.deepEqual(full(lstatSync(work,{bigint:true})),id)}
const args=['--test','--test-reporter=tap','--test-concurrency=4','--test-timeout=30000',cfg.test.path]
const {spawnSync}=await import('node:child_process')
const actual=spawnSync(process.execPath,args,{cwd:work,env:{HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'},timeout:45000,maxBuffer:262144})
function keep(bytes,stream){assert.ok(Buffer.isBuffer(bytes));const kept=bytes.subarray(0,262144),pins=[];for(let offset=0,index=0;offset<kept.length||index===0;offset+=16000,index++){assert.ok(index<17);const part=kept.subarray(offset,Math.min(offset+16000,kept.length)),data=part.toString('base64');assert.ok(Buffer.from(data,'base64').equals(part));pins.push(saveNew(stem+'-stream-'+stream+'-'+String(index).padStart(2,'0')+'.json',JSON.stringify({schema:'runtime-file-copy-native-stream-chunk/v1',stream,offset,bytes:part.length,sha256:hash(part),encoding:'base64',data})+'\n'))}return {bytes:bytes.length,sha256:hash(bytes),retainedBytes:kept.length,encoding:'base64',nativeChunkBytes:16000,pins,completeNativeBytesRetained:actual.error===undefined&&actual.status!==null&&actual.signal===null&&kept.length===bytes.length}}
const stdout=keep(actual.stdout??Buffer.alloc(0),'stdout'),stderr=keep(actual.stderr??Buffer.alloc(0),'stderr')
const raw=saveNew(stem+'-raw-01.json',JSON.stringify({schema:'runtime-file-copy-tdd-native-return/v1',phase:cfg.phase,head:cfg.head,scope:cfg.scope,module:cfg.module,test:cfg.test,runner:cfg.runner,review:cfg.review,args,status:actual.status,signal:actual.signal,error:actual.error?{name:String(actual.error.name).slice(0,80),message:String(actual.error.message).slice(0,2048),code:String(actual.error.code??'').slice(0,128)}:null,stdout,stderr,directChildTerminal:actual.error===undefined&&actual.status!==null&&actual.signal===null,descendantQuiescenceIndependentlyAttested:false,originalPackageOrStageQueriesByTests:0})+'\n')
syncWork();console.log(JSON.stringify({raw}))
assert.equal(actual.error,undefined);assert.equal(actual.signal,null);assert.equal(actual.status,cfg.phase==='red'?1:0);assert.equal(stderr.bytes,0);assert.equal(stdout.completeNativeBytesRetained,true);assert.equal(stderr.completeNativeBytesRetained,true)
const tap=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(actual.stdout),counts={}
for(const label of ['tests','pass','fail','cancelled','skipped','todo']){const match=tap.match(new RegExp('^# '+label+' ([0-9]+)$','m'));assert.ok(match);counts[label]=Number(match[1])}
assert.equal(counts.tests,8);assert.equal(counts.cancelled,0);assert.equal(counts.skipped,0);assert.equal(counts.todo,0)
const assertionFailures=[...tap.matchAll(/^\s+code: ['"]?ERR_ASSERTION['"]?\s*$/gm)].length
if(cfg.phase==='red'){assert.equal(counts.pass,0);assert.equal(counts.fail,8);assert.equal(assertionFailures,8);assert.ok(!/ERR_MODULE_NOT_FOUND|SyntaxError|ReferenceError|TypeError/.test(tap))}else{assert.equal(counts.pass,8);assert.equal(counts.fail,0);assert.equal(assertionFailures,0)}
for(const p of [cfg.scope,cfg.syntax,cfg.test,cfg.module,cfg.redSource,cfg.runner,cfg.review])auth(p,false)
assert.equal(git(['rev-parse','HEAD']).toString().trim(),cfg.head);assert.equal(git(['symbolic-ref','--short','HEAD']).toString().trim(),'main');assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);guard()
const receipt=saveNew(stem+'-receipt-01.json',JSON.stringify({schema:'runtime-file-copy-tdd-acceptance/v1',phase:cfg.phase,head:cfg.head,scope:cfg.scope,module:cfg.module,test:cfg.test,runner:cfg.runner,review:cfg.review,redSource:cfg.redSource,redModule:cfg.redModule,redReceipt:cfg.redReceipt??null,raw,counts,assertionFailures,genuineBehaviorRed:cfg.phase==='red',allEightPrivateRuntimeFileCopyCasesPassed:cfg.phase==='green',allOwnInputPinsUnchanged:true,testSourceUnchangedAcrossRedAndGreen:cfg.phase==='green',legacyGlobalHelperCasesUnchanged:60,legacyPrivateHelperCasesUnchanged:47,priorNewAncestorGuardCasesSeparate:4,priorNewRowNormalizerCasesSeparate:6,priorNewRuntimeInventoryJoinCasesSeparate:8,priorRuntimeAliasResolutionCasesSeparate:8,priorJoinedControlHeaderCasesSeparate:6,priorAliasTerminalMetadataCasesSeparate:6,newRuntimeFileCopyCasesSeparate:8,nativeStreamsFullyRetainedAsBoundedBase64Json:true,normalRetainedFileBytes:65536,originalSourceBodiesNotRead:true,privateFixtureIoOnly:true,originalRuntimePayloadCopyExecuted:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false})+'\n')
guard()
const finalWorkIdentity=full(lstatSync(work,{bigint:true})),syncFd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),syncErrors=[]
try{assert.deepEqual(full(fstatSync(syncFd,{bigint:true})),finalWorkIdentity);fsyncSync(syncFd);assert.deepEqual(full(fstatSync(syncFd,{bigint:true})),finalWorkIdentity)}catch(error){syncErrors.push(error)}
try{closeSync(syncFd)}catch(error){syncErrors.push(error)}
if(syncErrors.length)throw new AggregateError(syncErrors,'Own TDD evidence directory sync/close failed')
assert.deepEqual(full(lstatSync(work,{bigint:true})),finalWorkIdentity);guard()
console.log(JSON.stringify({receipt,raw,stdout,stderr,counts,assertionFailures,phase:cfg.phase,privateFixtureComponentOnly:true,actualPackageOwnerGo:false}))
