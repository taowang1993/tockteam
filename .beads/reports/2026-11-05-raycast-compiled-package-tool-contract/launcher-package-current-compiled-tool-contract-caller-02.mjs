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



import { spawnSync } from 'node:child_process'
const pins = {"scope":{"name":"launcher-package-current-compiled-tool-contract-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-compiled-tool-contract-scope-01.json","bytes":10131,"sha256":"2b611cf8ac8346aa1c9bbfc0b5bd2f1a643bf1bb16cccd2d29fb9b41b364c3c1","identity":{"dev":"16777234","ino":"522046503","uid":"501","mode":"33152","size":"10131","mtimeNs":"1793814406405136292","ctimeNs":"1793814406405136292"}},"code":{"name":"launcher-package-current-compiled-tool-contract-observer-03.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-compiled-tool-contract-observer-03.mjs","bytes":19114,"sha256":"44f00d6770a55aaa9c9fe1fa297d241c9b3f5c5dc1997f1d667b7bd33bb3cf3c","identity":{"dev":"16777234","ino":"522051203","uid":"501","mode":"33152","size":"19114","mtimeNs":"1793814884818629262","ctimeNs":"1793814884818629262"}},"syntax":{"name":"launcher-package-current-compiled-tool-contract-syntax-03.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-compiled-tool-contract-syntax-03.json","bytes":580,"sha256":"edc5e343cc4168dcfdd4fd6af880a47b6257be2ea7d7d9e4e564f8d96620402a","identity":{"dev":"16777234","ino":"522051204","uid":"501","mode":"33152","size":"580","mtimeNs":"1793814884846531891","ctimeNs":"1793814884846531891"}}}
function ownPinned(p,retain=false) {
  assert.ok(p.path.startsWith(work + '/'))
  const f=checkedFile(p.path,65536,retain)
  assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity)
  return f
}
for(const p of Object.values(pins))ownPinned(p)
const cfg=JSON.parse(ownPinned(pins.scope,true).content)
const syntax=JSON.parse(ownPinned(pins.syntax,true).content)
assert.deepEqual(syntax.code,pins.code);assert.equal(syntax.status,0);assert.equal(syntax.syntaxOnly,true)
assert.equal(cfg.packages.length,2);assert.equal(cfg.compiledLeaves.length,8)
const code=ownPinned(pins.code,true)
const childEnv={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'}
assert.deepEqual(folderIdentity(),bootstrapFolder)
const outputNames=[
 'launcher-package-current-compiled-tool-contract-child-stdout-02.txt',
 'launcher-package-current-compiled-tool-contract-child-stderr-02.txt',
 'launcher-package-current-compiled-tool-contract-caller-raw-02.json',
 'launcher-package-current-compiled-tool-contract-caller-acceptance-02.json',
 'launcher-package-current-compiled-tool-contract-result-03.json',
 ...cfg.packages.map(p=>'launcher-package-current-tool-'+p.name+'-manifest-01.json'),
 ...cfg.compiledLeaves.map(l=>l.outputName),
]
assert.equal(outputNames.length,15);assert.equal(new Set(outputNames).size,15)
for(const name of outputNames) {
 assert.ok(/^[A-Za-z0-9.-]+$/.test(name))
 assert.deepEqual(folderIdentity(),bootstrapFolder)
 assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
}
const startedAt=new Date().toISOString()
const child=spawnSync(process.execPath,['--input-type=module'],{input:code.content,cwd:repo,env:childEnv,timeout:60000,killSignal:'SIGTERM',maxBuffer:65536})
const endedAt=new Date().toISOString()
assert.deepEqual(folderIdentity(),bootstrapFolder)
const stdout=saveNew('launcher-package-current-compiled-tool-contract-child-stdout-02.txt',child.stdout ?? Buffer.alloc(0))
const stderr=saveNew('launcher-package-current-compiled-tool-contract-child-stderr-02.txt',child.stderr ?? Buffer.alloc(0))
const raw=saveNew('launcher-package-current-compiled-tool-contract-caller-raw-02.json',JSON.stringify({
  schema:'current-compiled-tool-contract-caller-raw/v1',pins,startedAt,endedAt,
  status:child.status,signal:child.signal,error:child.error ? {name:child.error.name,code:child.error.code,message:String(child.error.message).slice(0,2048)} : null,
  stdout,stderr,childTimeoutMs:60000,noKernelLevelDeadlineClaim:true,
  rawSavedBeforeTerminalAssertions:true,sourceCode01And02NeverEvaluated:true,
  toolExecutionAdmitted:false,actualPackageOwnerGo:false
},null,2)+'\n')
console.log(JSON.stringify({raw}))
assert.equal(child.error,undefined);assert.equal(child.status,0);assert.equal(child.signal,null)
assert.equal(stderr.bytes,0)
const emitted=JSON.parse(ownPinned(stdout,true).content)
assert.equal(emitted.failed,false);assert.equal(emitted.policyAccepted,false);assert.equal(emitted.actualPackageOwnerGo,false)
const resultPin=emitted.resultPin
assert.equal(resultPin.path,join(work,'launcher-package-current-compiled-tool-contract-result-03.json'))
const result=JSON.parse(ownPinned(resultPin,true).content)
assert.equal(result.schema,'current-compiled-darwin-route-contract-observation/v1')
assert.deepEqual(result.scopePin,pins.scope);assert.equal(result.head,cfg.head)
assert.equal(result.state.failed,false);assert.equal(result.error,null);assert.equal(result.state.phase,'complete')
assert.equal(result.currentCompiledToolLeafObservationPendingCallerTerminal,true)
assert.equal(result.currentPackageCodeEvaluated,false);assert.equal(result.namespaceEnumerated,false)
assert.equal(result.sourceCorrespondenceToOfficialPublishedArtifactVerified,false)
assert.equal(result.completeRuntimeImportClosureEstablished,false)
for(const flag of ['npmAttestationSignaturesCryptographicallyVerified','policyAccepted','toolExecutionAdmitted','sourcePayloadProvenanceAttested','physicalClosureAdmitted','copyEligible','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(result[flag],false)
assert.equal(result.sourceFiles.length,10);assert.equal(result.copies.length,10)
const expectedFiles=cfg.packages.map(p=>({path:p.manifest.path,outputName:'launcher-package-current-tool-'+p.name+'-manifest-01.json',package:p.name,known:p.manifest}))
for(const leaf of cfg.compiledLeaves) {
 const p=cfg.packages.find(p=>p.name===leaf.package)
 expectedFiles.push({path:p.path+'/'+leaf.relativePath,outputName:leaf.outputName,package:p.name,known:null})
}
const expectedDirectoryPaths=new Set(cfg.knownDirectories.map(d=>d.path))
for(const p of cfg.packages) {
 let parent=dirname(p.path)
 while(parent!==repo+'/node_modules/.pnpm') {expectedDirectoryPaths.add(parent);parent=dirname(parent)}
 expectedDirectoryPaths.add(p.path)
}
for(const leaf of cfg.compiledLeaves) {
 const p=cfg.packages.find(p=>p.name===leaf.package)
 let parent=dirname(p.path+'/'+leaf.relativePath)
 while(parent!==p.path) {expectedDirectoryPaths.add(parent);parent=dirname(parent)}
}
assert.equal(result.directories.length,expectedDirectoryPaths.size)
assert.equal(new Set(result.directories.map(d=>d.path)).size,result.directories.length)
assert.ok(result.directories.every(d=>expectedDirectoryPaths.has(d.path)))
for(const d of [...cfg.knownDirectories,...cfg.packages]) {
 const actual=result.directories.find(a=>a.path===d.path)
 assert.deepEqual(actual.identity,d.identity)
 assert.equal(actual.identityRecordedBeforeObservation,true);assert.equal(actual.firstObservedNow,false)
}
let actualBytes=0,actualReadCalls=0,expectedHashes=0,firstObserved=0
const copiedPins=[]
for(let i=0;i<expectedFiles.length;i++) {
 const expected=expectedFiles[i],file=result.sourceFiles[i],copy=result.copies[i]
 assert.equal(file.path,expected.path);assert.equal(file.outputName,expected.outputName);assert.equal(file.package,expected.package)
 assert.ok(Number.isSafeInteger(file.bytes)&&file.bytes>=0&&file.bytes<=65536)
 assert.equal(file.identity.size,String(file.bytes))
 assert.deepEqual(copy.source,{...file,observedSha256:copy.receipt.sha256})
 assert.equal(copy.copy.path,join(work,expected.outputName))
 const bytes=ownPinned(copy.copy)
 assert.equal(bytes.sha256,copy.receipt.sha256);assert.equal(bytes.bytes,file.bytes)
 assert.equal(copy.receipt.bytes,file.bytes);assert.equal(copy.receipt.content,null)
 assert.equal(copy.receipt.contentRetainedByReader,true);assert.equal(copy.receipt.contentRehashedBeforeSaving,true)
 assert.deepEqual(copy.receipt.range,{start:0,endExclusive:file.bytes,bytes:file.bytes,mode:'retained',chunkBytes:65536})
 assert.equal(copy.receipt.sourceClosed,true);assert.equal(copy.receipt.sourceIdentityMatched,true)
 assert.equal(copy.receipt.sourcePinDigestVerifiedByThisRead,false)
 if(expected.known) {
  assert.deepEqual(file.identity,expected.known.identity);assert.equal(file.bytes,expected.known.bytes);assert.equal(file.sha256,expected.known.sha256)
  assert.equal(bytes.sha256,expected.known.sha256);assert.equal(copy.receipt.expectedSpanDigestMatched,true);expectedHashes++
 } else {
  assert.equal(Object.hasOwn(file,'sha256'),false);assert.equal(copy.receipt.expectedSpanDigestMatched,null);firstObserved++
 }
 actualBytes+=bytes.bytes;actualReadCalls+=copy.receipt.readCalls;copiedPins.push(copy.copy)
}
assert.ok(actualBytes<=cfg.limits.sourceBodyBytes)
assert.equal(actualBytes,result.state.payloadBytes);assert.equal(actualReadCalls,result.state.payloadReadCalls)
assert.equal(expectedHashes,2);assert.equal(firstObserved,8)
assert.equal(result.state.successfulClosedReceipts,10);assert.equal(result.state.expectedWholeHashesMatched,2)
assert.equal(result.state.compiledFirstObservationHashes,8);assert.equal(result.state.unknownBodyBytesOnFailedRead,false)
for(const p of Object.values(pins))ownPinned(p)
const acceptance=saveNew('launcher-package-current-compiled-tool-contract-caller-acceptance-02.json',JSON.stringify({
 schema:'current-compiled-tool-contract-caller-acceptance/v1',pins,raw,resultPin,
 childStatus:0,childSignal:null,stdout,stderr,expectedFiles:10,copiedPins,actualBytes,actualReadCalls,
 knownManifestHashesMatched:2,compiledLeafFirstObservationHashes:8,
 exactDirectoryMetadataRecords:result.directories.length,
 currentCompiledToolLeafObservationAccepted:true,ownCopiedBodiesAndF7IndependentlyChecked:true,
 independentCurrentPhysicalSourcePostAuthentication:false,
 sourceCorrespondenceToOfficialPublishedArtifactVerified:false,completeRuntimeImportClosureEstablished:false,
 sourceCode01And02NeverEvaluated:true,noNewTests:true,genuineGlobalTests:60,genuinePrivateTests:47,
 npmAttestationSignaturesCryptographicallyVerified:false,policyAccepted:false,toolExecutionAdmitted:false,
 sourcePayloadProvenanceAttested:false,physicalClosureAdmitted:false,copyEligible:false,
 packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false
},null,2)+'\n')
assert.deepEqual(folderIdentity(),bootstrapFolder)
const fd=openSync(work,constants.O_RDONLY | constants.O_NOFOLLOW),errors=[]
try{fsyncSync(fd)}catch(error){errors.push(error)}
try{closeSync(fd)}catch(error){errors.push(error)}
if(errors.length===1)throw errors[0]
if(errors.length>1)throw new AggregateError(errors,'Own caller work sync/close failed')
assert.deepEqual(folderIdentity(),bootstrapFolder)
console.log(JSON.stringify({raw,acceptance,resultPin,actualBytes,actualReadCalls,currentCompiledToolLeafObservationAccepted:true,policyAccepted:false,actualPackageOwnerGo:false}))
