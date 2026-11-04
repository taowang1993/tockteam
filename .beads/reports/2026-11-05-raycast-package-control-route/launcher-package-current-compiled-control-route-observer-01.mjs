const controlStartedAt=process.hrtime.bigint()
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



const scopePin={"name":"launcher-package-current-compiled-control-route-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-compiled-control-route-scope-01.json","bytes":17546,"sha256":"d1015261de5df150ab3329a4cfb951a0f6e375ce60a8389b3cadb9c87d722750","identity":{"dev":"16777234","ino":"522052345","uid":"501","mode":"33152","size":"17546","mtimeNs":"1793816512503903469","ctimeNs":"1793816512503903469"}}
function ownPinned(pin,retain=false){
 assert.ok(pin.path.startsWith(work+'/'))
 const f=checkedFile(pin.path,65536,retain)
 assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity)
 return f
}
const cfg=JSON.parse(ownPinned(scopePin,true).content)
assert.equal(cfg.schema,'current-compiled-package-control-route-readonly-scope/v1')
assert.equal(cfg.head,'816405c6f5f70e2db810dbcb5e85a00b8ef0911f')
assert.equal(cfg.knownDirectories.length,10);assert.equal(cfg.knownFiles.length,7);assert.equal(cfg.newCompiledLeaves.length,10)
assert.deepEqual(cfg.limits,{newBodyFiles:10,oldBodyFiles:0,retainedPerFile:65536,aggregateBodyBytes:524288,maximumDirectories:20,deadlineMs:20000})
assert.deepEqual({...process.env},{HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'})
assert.equal(process.platform,'darwin');assert.equal(process.arch,'arm64')
const nodeIdentity={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'}
assert.equal(realpathSync(process.execPath),process.execPath)
assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),nodeIdentity)
ownPinned(cfg.reference);ownPinned(cfg.priorAssessment);ownPinned(cfg.reader)
const {readPinnedFileSpan}=await import(pathToFileURL(cfg.reader.path).href)
ownPinned(cfg.reader);assert.equal(typeof readPinnedFileSpan,'function')
const directories=new Map(),knownFiles=[],newFiles=[],copies=[]
const state={phase:'before-current-source-io',failed:false,guardCalls:0,knownFileMetadataCount:0,newFileMetadataCount:0,
 oldFileBodyReads:0,actualBodyBytes:0,actualReadCalls:0,successfulClosedReceipts:0,unknownBodyBytesOnFailedRead:false}
function deadline(){
 assert.ok(process.hrtime.bigint()-controlStartedAt<=BigInt(cfg.limits.deadlineMs)*1000000n,'Control-leaf source/Git deadline exceeded')
}
function workGuard(){assert.deepEqual(folderIdentity(),bootstrapFolder)}
function safeDirectory(path,expected){
 deadline()
 const stat=lstatSync(path,{bigint:true})
 assert.ok(stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===BigInt(process.getuid())&&(stat.mode&0o022n)===0n)
 const identity=full(stat)
 if(expected)assert.deepEqual(identity,expected)
 assert.equal(realpathSync(path),path)
 assert.deepEqual(full(lstatSync(path,{bigint:true})),identity)
 deadline();return identity
}
function fileMetadata(file){
 deadline()
 assert.ok(directories.has(dirname(file.path)))
 const stat=lstatSync(file.path,{bigint:true})
 assert.ok(stat.isFile()&&!stat.isSymbolicLink()&&stat.uid===BigInt(process.getuid())&&stat.nlink===1n&&(stat.mode&0o022n)===0n)
 assert.deepEqual(full(stat),file.identity)
 assert.equal(realpathSync(file.path),file.path)
 assert.deepEqual(full(lstatSync(file.path,{bigint:true})),file.identity)
 deadline()
}
function guardSources(){
 assert.equal(state.failed,false);deadline();workGuard();state.guardCalls++
 assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),nodeIdentity)
 for(const d of directories.values())safeDirectory(d.path,d.identity)
 for(const f of knownFiles)fileMetadata(f)
 for(const f of newFiles)fileMetadata(f)
 deadline()
}
function addDirectory(path,expected,authority){
 guardSources()
 if(directories.has(path)){
  if(expected)assert.deepEqual(directories.get(path).identity,expected)
  safeDirectory(path,directories.get(path).identity);return
 }
 assert.ok(directories.size<cfg.limits.maximumDirectories)
 assert.ok(path===repo||directories.has(dirname(path)),'Known parent must be checked before child capture')
 const identity=safeDirectory(path,expected)
 directories.set(path,{path,identity,authority,identityRecordedBeforeObservation:!!expected,firstObservedNow:!expected})
 guardSources()
}
function newFile(leaf){
 guardSources()
 assert.ok(newFiles.length<10)
 assert.ok(directories.has(dirname(leaf.path)))
 assert.ok(!knownFiles.some(f=>f.path===leaf.path)&&!newFiles.some(f=>f.path===leaf.path||f.outputName===leaf.outputName))
 const stat=lstatSync(leaf.path,{bigint:true})
 assert.ok(stat.isFile()&&!stat.isSymbolicLink()&&stat.uid===BigInt(process.getuid())&&stat.nlink===1n&&(stat.mode&0o022n)===0n)
 const identity=full(stat),bytes=Number(stat.size)
 assert.ok(Number.isSafeInteger(bytes)&&bytes>=0&&bytes<=65536,'Required compiled control leaf is oversized')
 assert.equal(realpathSync(leaf.path),leaf.path)
 assert.deepEqual(full(lstatSync(leaf.path,{bigint:true})),identity)
 const file={path:leaf.path,relativePath:leaf.relativePath,outputName:leaf.outputName,bytes,identity,
  authority:'first-observed-current-control-leaf-no-historical-hash'}
 newFiles.push(file);state.newFileMetadataCount++;guardSources()
}
function routeGit(args){
 deadline();checkGitConfig()
 const result=execFileSync('/usr/bin/git',[...gitBase,...args],{cwd:repo,env:gitEnvironment,maxBuffer:65536,timeout:5000})
 checkGitConfig();deadline();return result
}
let errorNodesRemaining=4
function boundedError(error,depth=0){
 if(!error||depth>2||errorNodesRemaining--<=0)return null
 return {name:String(error.name).slice(0,64),code:error.code===undefined?null:String(error.code).slice(0,64),
  message:String(error.message).slice(0,512),stack:String(error.stack??'').slice(0,1024),
  cause:error.cause?boundedError(error.cause,depth+1):null,
  errors:error instanceof AggregateError?Array.from(error.errors).slice(0,2).map(e=>boundedError(e,depth+1)):[]}
}
let error=null
try{
 deadline()
 const names=['launcher-package-current-compiled-control-route-result-01.json',...cfg.newCompiledLeaves.map(l=>l.outputName)]
 assert.equal(names.length,11);assert.equal(new Set(names).size,11)
 for(const name of names){
  assert.ok(/^[A-Za-z0-9.-]+$/.test(name));workGuard()
  assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
 }
 assert.equal(routeGit(['rev-parse','HEAD']).toString().trim(),cfg.head)
 assert.equal(routeGit(['symbolic-ref','--short','HEAD']).toString().trim(),'main')
 assert.equal(routeGit(['status','--porcelain=v1','-z','--untracked-files=normal']).length,0)
 state.phase='known-directory-and-file-metadata'
 for(const d of cfg.knownDirectories)addDirectory(d.path,d.identity,'recorded-prior-current-epoch-full7')
 assert.ok(directories.has(cfg.toolRoot))
 for(const f of cfg.knownFiles){
  assert.ok(f.path.startsWith(cfg.toolRoot+'/'))
  guardSources();fileMetadata(f)
  knownFiles.push({...f,bodyHashRecomputedThisPhase:false})
  state.knownFileMetadataCount++;guardSources()
 }
 assert.equal(knownFiles.length,7)
 state.phase='new-control-leaf-metadata-before-any-new-body'
 for(const leaf of cfg.newCompiledLeaves){
  assert.equal(leaf.path,cfg.toolRoot+'/'+leaf.relativePath)
  const parts=leaf.relativePath.split('/')
  assert.equal(parts[0],'out')
  assert.ok(parts.every(s=>/^[A-Za-z][A-Za-z0-9.]*$/.test(s)&&s!=='.'&&s!=='..'))
  let parent=cfg.toolRoot
  for(const part of parts.slice(0,-1)){parent+='/'+part;addDirectory(parent,null,'run-only-first-observation')}
  newFile(leaf)
 }
 assert.equal(newFiles.length,10)
 const plannedBytes=newFiles.reduce((n,f)=>n+f.bytes,0)
 assert.ok(plannedBytes<=cfg.limits.aggregateBodyBytes)
 guardSources()
 state.phase='one-retained-full-range-read-per-new-control-leaf'
 for(const file of newFiles){
  guardSources()
  let receipt
  try{
   receipt=readPinnedFileSpan({sourcePin:{path:file.path,bytes:file.bytes,identity:file.identity},
    range:{start:0,endExclusive:file.bytes,bytes:file.bytes,mode:'retained',chunkBytes:65536},
    byteBudget:file.bytes,guardSource:guardSources})
  }catch(error){state.unknownBodyBytesOnFailedRead=true;throw error}
  assert.ok(Buffer.isBuffer(receipt.content))
  assert.equal(receipt.bytes,file.bytes);assert.equal(receipt.content.length,file.bytes)
  assert.equal(hash(receipt.content),receipt.sha256)
  assert.equal(receipt.sourceClosed,true);assert.equal(receipt.sourceIdentityMatched,true)
  assert.equal(receipt.expectedSpanDigestMatched,null);assert.equal(receipt.sourcePinDigestVerifiedByThisRead,false)
  state.actualBodyBytes+=receipt.bytes;state.actualReadCalls+=receipt.readCalls;state.successfulClosedReceipts++
  guardSources()
  const copy=saveNew(file.outputName,receipt.content);assert.equal(copy.sha256,receipt.sha256)
  copies.push({source:{...file,observedSha256:receipt.sha256},
   receipt:{...receipt,content:null,contentRehashedBeforeOwnCopy:true},copy,
   claim:'First-observed current compiled control contents; no old or published-artifact digest expectation'})
  deadline()
 }
 assert.equal(state.actualBodyBytes,plannedBytes);assert.equal(state.oldFileBodyReads,0)
 assert.equal(state.successfulClosedReceipts,10)
 guardSources()
 assert.equal(routeGit(['rev-parse','HEAD']).toString().trim(),cfg.head)
 assert.equal(routeGit(['status','--porcelain=v1','-z','--untracked-files=normal']).length,0)
 deadline();state.phase='complete'
}catch(failure){state.failed=true;error=boundedError(failure)}
workGuard()
const result={schema:'current-compiled-control-route-observation/v1',scopePin,head:cfg.head,
 directories:Array.from(directories.values()),knownFileMetadata:knownFiles,newFileMetadata:newFiles,copies,state,error,
 elapsedNsIncludingFinalization:String(process.hrtime.bigint()-controlStartedAt),
 sourceGitDeadlineCheckedBeforeFinalization:true,notKernelLevelDeadline:true,
 currentCompiledControlLeafObservationPendingCallerTerminal:!state.failed,
 oldSevenBodyHashesRecomputed:false,oldBodyReads:0,codeOrPackageModulesEvaluated:false,namespaceEnumerated:false,
 sourceObserverReplayed:false,bodyPassesPerNewLeafMaximum:1,noBeyondRangeEofProbe:true,
 fullRangeSizeAndFull7SealsUsed:true,currentCopiedControlLeafFirstHashesOnly:true,
 sourceCorrespondenceToPublishedArtifactVerified:false,completeRuntimeImportClosureEstablished:false,
 npmAttestationSignaturesCryptographicallyVerified:false,policyAccepted:false,toolExecutionAdmitted:false,
 sourcePayloadProvenanceAttested:false,physicalClosureAdmitted:false,destinationInventoryAdmitted:false,
 copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
const resultPin=saveNew('launcher-package-current-compiled-control-route-result-01.json',JSON.stringify(result,null,2)+'\n')
workGuard()
const dirIdentity=full(lstatSync(work,{bigint:true})),fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[]
try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),dirIdentity);fsyncSync(fd)}catch(e){errors.push(e)}
try{closeSync(fd)}catch(e){errors.push(e)}
if(errors.length)throw new AggregateError(errors,'Own control-observer WORK sync/close failed')
assert.deepEqual(full(lstatSync(work,{bigint:true})),dirIdentity);workGuard()
console.log(JSON.stringify({resultPin,failed:state.failed,oldBodyReads:0,policyAccepted:false,actualPackageOwnerGo:false}))
if(state.failed)process.exitCode=1
