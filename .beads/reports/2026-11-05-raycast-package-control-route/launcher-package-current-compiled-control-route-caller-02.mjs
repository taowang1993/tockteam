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



import {spawnSync} from 'node:child_process'
const pins={"scope":{"name":"launcher-package-current-compiled-control-route-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-compiled-control-route-scope-01.json","bytes":17546,"sha256":"d1015261de5df150ab3329a4cfb951a0f6e375ce60a8389b3cadb9c87d722750","identity":{"dev":"16777234","ino":"522052345","uid":"501","mode":"33152","size":"17546","mtimeNs":"1793816512503903469","ctimeNs":"1793816512503903469"}},"code":{"name":"launcher-package-current-compiled-control-route-observer-02.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-compiled-control-route-observer-02.mjs","bytes":16811,"sha256":"eef3ae97d7eadf6dcd3b652efb3aff700b34a49e2915fa12d0fa0944d2f0f2e3","identity":{"dev":"16777234","ino":"522052384","uid":"501","mode":"33152","size":"16811","mtimeNs":"1793816664774114005","ctimeNs":"1793816664774114005"}},"syntax":{"name":"launcher-package-current-compiled-control-route-syntax-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-compiled-control-route-syntax-02.json","bytes":576,"sha256":"273eae8d459acd87ab76bbd7e46544ff9302fcdda552ff6374086b31acbaf9e2","identity":{"dev":"16777234","ino":"522052385","uid":"501","mode":"33152","size":"576","mtimeNs":"1793816664802816264","ctimeNs":"1793816664802816264"}}}
function ownPinned(p,retain=false){
 assert.ok(p.path.startsWith(work+'/'))
 const f=checkedFile(p.path,65536,retain)
 assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity)
 return f
}
for(const p of Object.values(pins))ownPinned(p)
const cfg=JSON.parse(ownPinned(pins.scope,true).content),syntax=JSON.parse(ownPinned(pins.syntax,true).content)
assert.equal(cfg.head,'816405c6f5f70e2db810dbcb5e85a00b8ef0911f')
assert.equal(cfg.knownDirectories.length,10);assert.equal(cfg.knownFiles.length,7);assert.equal(cfg.newCompiledLeaves.length,10)
assert.deepEqual(syntax.code,pins.code);assert.equal(syntax.syntaxOnly,true);assert.equal(syntax.status,0)
assert.equal(syntax.currentToolSourceQueries,0);assert.equal(syntax.prior01NeverEvaluated,true);assert.equal(syntax.timerSampleBeforeResultWrite,true)
const code=ownPinned(pins.code,true)
const names=['launcher-package-current-compiled-control-route-result-01.json',
 'launcher-package-current-compiled-control-route-caller-stdout-01.txt',
 'launcher-package-current-compiled-control-route-caller-stderr-01.txt',
 'launcher-package-current-compiled-control-route-caller-raw-01.json',
 'launcher-package-current-compiled-control-route-caller-acceptance-01.json',
 ...cfg.newCompiledLeaves.map(l=>l.outputName)]
assert.equal(names.length,15);assert.equal(new Set(names).size,15)
for(const name of names){
 assert.ok(/^[A-Za-z0-9.-]+$/.test(name))
 assert.deepEqual(folderIdentity(),bootstrapFolder)
 assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
}
const startedAt=new Date().toISOString()
const child=spawnSync(process.execPath,['--input-type=module'],{input:code.content,cwd:repo,
 env:{HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'},
 timeout:60000,killSignal:'SIGTERM',maxBuffer:65536})
const endedAt=new Date().toISOString()
assert.deepEqual(folderIdentity(),bootstrapFolder)
const stdout=saveNew('launcher-package-current-compiled-control-route-caller-stdout-01.txt',child.stdout??Buffer.alloc(0))
const stderr=saveNew('launcher-package-current-compiled-control-route-caller-stderr-01.txt',child.stderr??Buffer.alloc(0))
const raw=saveNew('launcher-package-current-compiled-control-route-caller-raw-01.json',JSON.stringify({
 schema:'current-compiled-control-route-caller-raw/v1',pins,startedAt,endedAt,status:child.status,signal:child.signal,
 error:child.error?{name:child.error.name,code:child.error.code,message:String(child.error.message).slice(0,2048)}:null,
 stdout,stderr,rawSavedBeforeTerminalAssertions:true,timeoutMs:60000,notKernelLevelDeadline:true,
 policyAccepted:false,actualPackageOwnerGo:false
},null,2)+'\n')
function syncWork(){
 assert.deepEqual(folderIdentity(),bootstrapFolder)
 const id=full(lstatSync(work,{bigint:true})),fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[]
 try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),id);fsyncSync(fd)}catch(e){errors.push(e)}
 try{closeSync(fd)}catch(e){errors.push(e)}
 if(errors.length)throw new AggregateError(errors,'Own control-caller WORK sync/close failed')
 assert.deepEqual(full(lstatSync(work,{bigint:true})),id);assert.deepEqual(folderIdentity(),bootstrapFolder)
}
syncWork()
console.log(JSON.stringify({raw}))
assert.equal(child.error,undefined);assert.equal(child.status,0);assert.equal(child.signal,null);assert.equal(stderr.bytes,0)
const emitted=JSON.parse(ownPinned(stdout,true).content)
assert.equal(emitted.failed,false);assert.equal(emitted.oldBodyReads,0);assert.equal(emitted.policyAccepted,false);assert.equal(emitted.actualPackageOwnerGo,false)
const resultPin=emitted.resultPin
assert.equal(resultPin.path,join(work,'launcher-package-current-compiled-control-route-result-01.json'))
const result=JSON.parse(ownPinned(resultPin,true).content)
assert.equal(result.schema,'current-compiled-control-route-observation/v1')
assert.deepEqual(result.scopePin,pins.scope);assert.equal(result.head,cfg.head)
assert.equal(result.state.failed,false);assert.equal(result.error,null);assert.equal(result.state.phase,'complete')
assert.equal(result.currentCompiledControlLeafObservationPendingCallerTerminal,true)
assert.equal(result.oldSevenBodyHashesRecomputed,false);assert.equal(result.oldBodyReads,0)
assert.equal(result.codeOrPackageModulesEvaluated,false);assert.equal(result.namespaceEnumerated,false);assert.equal(result.sourceObserverReplayed,false)
assert.match(result.elapsedNsBeforeResultWrite,/^[0-9]+$/)
for(const flag of ['sourceCorrespondenceToPublishedArtifactVerified','completeRuntimeImportClosureEstablished','npmAttestationSignaturesCryptographicallyVerified','policyAccepted','toolExecutionAdmitted','sourcePayloadProvenanceAttested','physicalClosureAdmitted','destinationInventoryAdmitted','copyEligible','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(result[flag],false)
assert.equal(result.knownFileMetadata.length,7)
for(let i=0;i<7;i++)assert.deepEqual(result.knownFileMetadata[i],{...cfg.knownFiles[i],bodyHashRecomputedThisPhase:false})
const expectedDirs=new Set(cfg.knownDirectories.map(d=>d.path))
for(const leaf of cfg.newCompiledLeaves){
 assert.equal(leaf.path,cfg.toolRoot+'/'+leaf.relativePath)
 let parent=dirname(leaf.path)
 while(parent!==cfg.toolRoot){
  assert.ok(parent.startsWith(cfg.toolRoot+'/'))
  expectedDirs.add(parent);parent=dirname(parent)
 }
}
assert.equal(result.directories.length,expectedDirs.size)
assert.ok(result.directories.length<=20)
assert.equal(new Set(result.directories.map(d=>d.path)).size,result.directories.length)
assert.ok(result.directories.every(d=>expectedDirs.has(d.path)))
for(const d of cfg.knownDirectories){
 const actual=result.directories.find(a=>a.path===d.path)
 assert.deepEqual(actual.identity,d.identity)
 assert.equal(actual.identityRecordedBeforeObservation,true);assert.equal(actual.firstObservedNow,false)
}
assert.equal(result.newFileMetadata.length,10);assert.equal(result.copies.length,10)
let actualBytes=0,actualReadCalls=0
const copyPins=[]
for(let i=0;i<10;i++){
 const leaf=cfg.newCompiledLeaves[i],file=result.newFileMetadata[i],copy=result.copies[i]
 assert.equal(file.path,leaf.path);assert.equal(file.relativePath,leaf.relativePath);assert.equal(file.outputName,leaf.outputName)
 assert.ok(Number.isSafeInteger(file.bytes)&&file.bytes>=0&&file.bytes<=65536)
 assert.equal(file.identity.size,String(file.bytes));assert.equal(Object.hasOwn(file,'sha256'),false)
 assert.deepEqual(copy.source,{...file,observedSha256:copy.receipt.sha256})
 assert.equal(copy.copy.path,join(work,leaf.outputName))
 const copied=ownPinned(copy.copy)
 assert.equal(copied.sha256,copy.receipt.sha256);assert.equal(copied.bytes,file.bytes)
 assert.equal(copy.receipt.bytes,file.bytes);assert.equal(copy.receipt.content,null)
 assert.equal(copy.receipt.contentRehashedBeforeOwnCopy,true)
 assert.deepEqual(copy.receipt.range,{start:0,endExclusive:file.bytes,bytes:file.bytes,mode:'retained',chunkBytes:65536})
 assert.equal(copy.receipt.sourceClosed,true);assert.equal(copy.receipt.sourceIdentityMatched,true)
 assert.equal(copy.receipt.expectedSpanDigestMatched,null);assert.equal(copy.receipt.sourcePinDigestVerifiedByThisRead,false)
 actualBytes+=copied.bytes;actualReadCalls+=copy.receipt.readCalls;copyPins.push(copy.copy)
}
assert.ok(actualBytes<=524288)
assert.equal(actualBytes,result.state.actualBodyBytes);assert.equal(actualReadCalls,result.state.actualReadCalls)
assert.equal(result.state.oldFileBodyReads,0);assert.equal(result.state.knownFileMetadataCount,7)
assert.equal(result.state.newFileMetadataCount,10);assert.equal(result.state.successfulClosedReceipts,10)
assert.equal(result.state.unknownBodyBytesOnFailedRead,false)
for(const p of Object.values(pins))ownPinned(p)
const acceptance=saveNew('launcher-package-current-compiled-control-route-caller-acceptance-01.json',JSON.stringify({
 schema:'current-compiled-control-route-caller-acceptance/v1',pins,raw,resultPin,stdout,stderr,childStatus:0,childSignal:null,
 knownFilesMetadataOnly:7,knownFileBodyReads:0,newCompiledLeavesFirstObserved:10,
 actualBytes,actualReadCalls,directoryMetadataRecords:result.directories.length,copyPins,
 currentCompiledControlLeafObservationAccepted:true,onlyOwnCopiesIndependentlyRehashed:true,
 independentCurrentPhysicalSourcePostAuthentication:false,
 noNewTests:true,genuinePackagingHelperGlobalTests:60,genuinePackagingHelperPrivateTests:47,
 priorObserver01NeverEvaluated:true,sourceCorrespondenceToPublishedArtifactVerified:false,
 completeRuntimeImportClosureEstablished:false,npmAttestationSignaturesCryptographicallyVerified:false,
 policyAccepted:false,toolExecutionAdmitted:false,sourcePayloadProvenanceAttested:false,
 physicalClosureAdmitted:false,destinationInventoryAdmitted:false,copyEligible:false,
 packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false
},null,2)+'\n')
syncWork()
console.log(JSON.stringify({raw,resultPin,acceptance,actualBytes,actualReadCalls,currentCompiledControlLeafObservationAccepted:true,policyAccepted:false,actualPackageOwnerGo:false}))
