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
const environment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'}
assert.deepEqual(Object.fromEntries(Object.entries(process.env).sort()),Object.fromEntries(Object.entries(environment).sort()))
const controller={"name":"launcher-package-official-archive-comparison-controller-04.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-official-archive-comparison-controller-04.mjs","bytes":24336,"sha256":"65c2453e571a7a501e9c327eb23dd5a8262865ef14745c3e18661e1596a8a0c0","identity":{"dev":"16777234","ino":"522055227","uid":"501","mode":"33152","size":"24336","mtimeNs":"1793821692896399004","ctimeNs":"1793821692896399004"}}
const syntax={"name":"launcher-package-official-archive-comparison-controller-syntax-04.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-official-archive-comparison-controller-syntax-04.json","bytes":577,"sha256":"1de6dc37bde16e8ea941f52813f4328bc24306a2c225c3fc33d0c8789edee8e5","identity":{"dev":"16777234","ino":"522055228","uid":"501","mode":"33152","size":"577","mtimeNs":"1793821692923904729","ctimeNs":"1793821692923904729"}}
const scopePin={"name":"launcher-package-official-archive-comparison-scope-04.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-official-archive-comparison-scope-04.json","bytes":23854,"sha256":"27a94be3650612abdfefafe0a40210019906ffe78cb16676a55421a8ca3ba35d","identity":{"dev":"16777234","ino":"522055222","uid":"501","mode":"33152","size":"23854","mtimeNs":"1793821677819448841","ctimeNs":"1793821677819448841"}}
const expectedNode={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'}
const expectedRepo={dev:'16777234',ino:'1959328',uid:'501',mode:'16877',size:'1504',mtimeNs:'1793598824127554712',ctimeNs:'1793598824127554712'}
const rawName='launcher-package-official-archive-comparison-caller-raw-02.json'
const acceptanceName='launcher-package-official-archive-comparison-caller-acceptance-02.json'
const failureName='launcher-package-official-archive-comparison-caller-failure-02.json'
let phase='preflight',rawPin=null
function verify(pin,retain=false) {
  const f=checkedFile(pin.path,65536,retain);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f
}
const scope=JSON.parse(verify(scopePin,true).content.toString('utf8'))
function identityAt(path,identity) {assert.equal(realpathSync(path),path);assert.deepEqual(full(lstatSync(path,{bigint:true})),identity)}
function guard() {
  assert.deepEqual(folderIdentity(),bootstrapFolder);identityAt(repo,expectedRepo);identityAt(process.execPath,expectedNode)
  for(const pin of [controller,syntax,scopePin,scope.reader,...scope.selectedMembers.map(x=>x.currentOwnCopy)])identityAt(pin.path,pin.identity)
}
function syncWork() {
  let fd;const errors=[]
  try{assert.deepEqual(folderIdentity(),bootstrapFolder);fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW);fsyncSync(fd);assert.deepEqual(folderIdentity(),bootstrapFolder)}catch(error){errors.push(error)}
  if(fd!==undefined)try{closeSync(fd)}catch(error){errors.push(error)}
  if(errors.length)throw new AggregateError(errors,'Caller work sync or close failed')
}
const errorRecord=error=>({name:String(error?.name??'Error').slice(0,100),code:String(error?.code??'').slice(0,100),message:String(error?.message??error).slice(0,2048)})
try{
  guard()
  assert.equal(git(['rev-parse','HEAD']).toString('utf8').trim(),scope.head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).length,0)
  const source=verify(controller,true).content,checkedSyntax=JSON.parse(verify(syntax,true).content.toString('utf8'))
  assert.deepEqual(checkedSyntax.source,controller);assert.equal(checkedSyntax.syntaxOnly,true);assert.equal(checkedSyntax.status,0)
  assert.equal(checkedSyntax.stdout,'');assert.equal(checkedSyntax.stderr,'');assert.equal(checkedSyntax.controllerEvaluated,false)
  assert.equal(checkedSyntax.archiveAcquisitions,0);assert.equal(checkedSyntax.tarInvocations,0)
  verify(scope.reader)
  assert.equal(scope.artifacts.length,2);assert.equal(scope.selectedMembers.length,20)
  for(const item of scope.selectedMembers)verify(item.currentOwnCopy)
  const names=[rawName,acceptanceName,failureName,'launcher-package-official-archive-comparison-result-02.json','launcher-package-official-archive-comparison-failure-02.json',...scope.artifacts.map(x=>x.outputName)]
  assert.equal(new Set(names).size,names.length)
  for(const name of names){assert.equal(basename(name),name);assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})}
  guard();phase='controller-execution'
  const actual=spawnSync(process.execPath,['--input-type=module'],{input:source,cwd:work,env:environment,maxBuffer:16384,timeout:70000,killSignal:'SIGKILL'})
  const stdout=actual.stdout??Buffer.alloc(0),stderr=actual.stderr??Buffer.alloc(0)
  const raw={controller,scope:scopePin,status:actual.status,signal:actual.signal,error:actual.error?errorRecord(actual.error):null,pid:actual.pid??null,stdout:stdout.subarray(0,4096).toString('utf8'),stderr:stderr.subarray(0,4096).toString('utf8'),stdoutBytes:stdout.length,stderrBytes:stderr.length,stdoutSha256:hash(stdout),stderrSha256:hash(stderr),stdoutTruncated:stdout.length>4096,stderrTruncated:stderr.length>4096,childReturnedTerminal:true,descendantAbsenceIndependentlyCensused:false}
  rawPin=saveNew(rawName,JSON.stringify(raw)+'\n');syncWork()
  if(actual.error)throw actual.error
  assert.equal(actual.status,0);assert.equal(actual.signal,null);assert.equal(stderr.length,0);assert.equal(raw.stdoutTruncated,false)
  guard();phase='result-acceptance'
  const returned=JSON.parse(stdout.toString('utf8'))
  assert.equal(returned.comparisonAccepted,true);assert.equal(returned.selectedMembers,20)
  const resultPin=returned.result
  assert.equal(resultPin.name,'launcher-package-official-archive-comparison-result-02.json');assert.equal(resultPin.path,join(work,resultPin.name))
  const result=JSON.parse(verify(resultPin,true).content.toString('utf8'))
  assert.equal(result.schema,'official-package-archive-selected-member-comparison-result/v1');assert.deepEqual(result.scope,scopePin);assert.equal(result.head,scope.head);assert.equal(result.comparisonAccepted,true)
  assert.equal(result.artifacts.length,2);assert.equal(result.acquisitions.length,2);assert.equal(result.hashReceipts.length,4)
  assert.equal(result.comparisons.length,20);assert.equal(result.selectedMemberCount,20)
  assert.equal(result.selectedMemberBytes,scope.selectedMembers.reduce((sum,x)=>sum+x.bytes,0))
  assert.equal(result.currentPhysicalToolSourceBodyReads,0)
  for(const field of ['packageCodeEvaluated','filesystemExtraction','provenanceSignaturesVerified','archiveMemberTypeOrUniquenessVerified','fullToolPayloadVerified','toolExecutionAdmitted','policyAccepted','physicalClosureAdmitted','copyEligible','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(result[field],false)
  assert.equal(result.allOperationDescriptorsClosed,true)
  assert.equal(result.reader.path,'/usr/bin/bsdtar');identityAt(result.reader.path,result.reader.identity)
  const tarMode=BigInt(result.reader.identity.mode)
  assert.equal(result.reader.identity.uid,'0');assert.equal(tarMode&0o170000n,0o100000n);assert.equal(tarMode&0o022n,0n);assert.equal(tarMode&0o7000n,0n);assert.notEqual(tarMode&0o111n,0n)
  assert.match(result.reader.version,/^bsdtar [0-9]+\.[0-9]+\.[0-9]+ - libarchive /)
  const root=result.reader.workingDirectory
  assert.equal(dirname(root),work);assert.ok(basename(root).startsWith(scope.readerWorkingDirectory.prefix))
  assert.equal(result.reader.workingDirectoryIdentity.uid,String(process.getuid()));assert.equal(Number(result.reader.workingDirectoryIdentity.mode)&0o777,0o700)
  identityAt(root,result.reader.workingDirectoryIdentity);assert.deepEqual(readdirSync(root),[]);assert.equal(result.reader.workingDirectoryEmpty,true)
  let total=0
  for(let index=0;index<2;index++){
    const planned=scope.artifacts[index],pin=result.artifacts[index],acquisition=result.acquisitions[index]
    assert.equal(pin.name,planned.outputName);assert.equal(pin.path,join(work,planned.outputName))
    assert.ok(Number.isSafeInteger(pin.bytes)&&pin.bytes>0&&pin.bytes<=2097152);assert.match(pin.sha256,/^[a-f0-9]{64}$/);assert.equal(pin.identity.size,String(pin.bytes));total+=pin.bytes
    assert.equal(acquisition.package,planned.name);assert.equal(acquisition.url,planned.url);assert.equal(acquisition.integrity,planned.integrity);assert.equal(acquisition.bytes,pin.bytes);assert.equal(acquisition.sha256,pin.sha256);assert.equal(acquisition.expectedSriMatched,true)
    assert.ok(acquisition.networkReadCalls>0&&acquisition.writeCalls>=acquisition.networkReadCalls)
    for(const field of ['responseComplete','responseEnded','requestClosed','responseClosed','anonymous'])assert.equal(acquisition.network[field],true)
    assert.equal(acquisition.network.status,200);assert.equal(acquisition.network.redirects,0);assert.equal(acquisition.network.retries,0)
    if(acquisition.network.declaredContentLength!==null)assert.equal(acquisition.network.declaredContentLength,pin.bytes)
    for(const stage of ['before-members','after-members']){
      const joined=result.hashReceipts.filter(x=>x.package===planned.name&&x.stage===stage);assert.equal(joined.length,1)
      const r=joined[0].receipt
      assert.equal(r.bytes,pin.bytes);assert.equal(r.sha256,pin.sha256);assert.equal(r.content,null);assert.equal(r.sourceClosed,true);assert.equal(r.sourceIdentityMatched,true);assert.equal(r.expectedSpanDigestMatched,true);assert.equal(r.sourcePinDigestVerifiedByThisRead,false)
      assert.deepEqual(r.range,{start:0,endExclusive:pin.bytes,bytes:pin.bytes,mode:'streamed-hash',chunkBytes:65536});assert.ok(r.readCalls>0&&r.guardCalls>0)
    }
  }
  assert.ok(total<=4194304)
  assert.equal(result.childReceipts.length,21)
  for(let index=0;index<21;index++){
    const r=result.childReceipts[index]
    assert.equal(r.status,0);assert.equal(r.signal,null);assert.equal(r.error,null);assert.equal(r.stderrBytes,0);assert.equal(r.stderr,'');assert.equal(r.stderrTruncated,false);assert.equal(r.nativeCompressedReadBytes,null)
    if(index===0){assert.deepEqual(r.args,['--version']);assert.equal(r.stdoutBytes,Buffer.byteLength(result.reader.version));assert.equal(r.stdoutSha256,hash(Buffer.from(result.reader.version)))}
    else{const planned=scope.selectedMembers[index-1];assert.deepEqual(r.args,['-xOf','-','--',planned.member]);assert.equal(r.stdoutBytes,planned.bytes);assert.equal(r.stdoutSha256,planned.sha256)}
  }
  for(let index=0;index<20;index++){
    const planned=scope.selectedMembers[index],observed=result.comparisons[index]
    assert.equal(observed.package,planned.package);assert.equal(observed.member,planned.member);assert.deepEqual(observed.currentOwnCopy,planned.currentOwnCopy)
    assert.equal(observed.bytes,planned.bytes);assert.equal(observed.sha256,planned.sha256)
    assert.equal(observed.exactBytesMatched,true);assert.equal(observed.expectedSha256Matched,true);assert.equal(observed.readerDescriptorClosed,true);assert.equal(observed.currentPhysicalSourceRead,false)
    verify(planned.currentOwnCopy)
  }
  phase='caller-independent-own-archive-sha256'
  const {readPinnedFileSpan}=await import(pathToFileURL(scope.reader.path).href)
  verify(scope.reader)
  const parentHashes=[]
  for(const pin of result.artifacts){
    const r=readPinnedFileSpan({sourcePin:pin,range:{start:0,endExclusive:pin.bytes,bytes:pin.bytes,mode:'streamed-hash',chunkBytes:65536},byteBudget:8388608,expectedSpanSha256:pin.sha256,guardSource:()=>{guard();identityAt(root,result.reader.workingDirectoryIdentity);assert.deepEqual(readdirSync(root),[]);identityAt(pin.path,pin.identity)}})
    assert.equal(r.sourceClosed,true);assert.equal(r.sourceIdentityMatched,true);assert.equal(r.expectedSpanDigestMatched,true);assert.equal(r.sourcePinDigestVerifiedByThisRead,false);assert.equal(r.content,null)
    parentHashes.push({artifact:pin,receipt:r})
  }
  guard();identityAt(root,result.reader.workingDirectoryIdentity);assert.deepEqual(readdirSync(root),[])
  assert.equal(git(['rev-parse','HEAD']).toString('utf8').trim(),scope.head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).length,0)
  phase='save-acceptance'
  const acceptance={schema:'official-package-archive-selected-member-comparison-caller-acceptance/v1',controller,syntax,scope:scopePin,raw:rawPin,result:resultPin,head:scope.head,selectedMembers:20,selectedMemberBytes:result.selectedMemberBytes,compressedArchiveBytes:total,parentHashes,ownCopyPinsAndBodiesVerified:true,controllerReturnedTerminalZero:true,allChildReceiptsJoined:true,parentIndependentlyExtractedMembers:false,parentIndependentlyVerifiedNpmSha512:false,relativeSelectedMemberCorrespondenceAccepted:true,currentPhysicalToolSourceRead:false,packageCodeEvaluated:false,signaturesVerified:false,fullToolPayloadVerified:false,toolExecutionAdmitted:false,policyAccepted:false,physicalClosureAdmitted:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
  const pin=saveNew(acceptanceName,JSON.stringify(acceptance)+'\n');syncWork();console.log(JSON.stringify({acceptance:pin,relativeSelectedMemberCorrespondenceAccepted:true}))
}catch(error){
  const failure={phase,controller,scope:scopePin,raw:rawPin,error:errorRecord(error),accepted:false,provisionalFilesPreserved:true,toolExecutionAdmitted:false,packageExecutionAdmitted:false,wholeGoalComplete:false}
  let pin
  try{pin=saveNew(failureName,JSON.stringify(failure)+'\n');syncWork()}catch(saveError){console.error(JSON.stringify({primary:errorRecord(error),save:errorRecord(saveError)}))}
  console.log(JSON.stringify({accepted:false,failure:pin??null,phase,error:errorRecord(error)}));process.exitCode=1
}
