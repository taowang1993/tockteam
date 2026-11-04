const archiveClockStart=process.hrtime.bigint()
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



import { request as httpsRequest } from 'node:https'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeSync } from 'node:fs'
const clockStart = archiveClockStart
const environment = { HOME:'/Users/taowang', PATH:'/usr/bin:/bin', LANG:'C', LC_ALL:'C', NODE_DISABLE_COMPILE_CACHE:'1', __CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52' }
assert.deepEqual(Object.fromEntries(Object.entries(process.env).sort()),Object.fromEntries(Object.entries(environment).sort()))
const scopePin = {"name":"launcher-package-official-archive-comparison-scope-04.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-official-archive-comparison-scope-04.json","bytes":23854,"sha256":"27a94be3650612abdfefafe0a40210019906ffe78cb16676a55421a8ca3ba35d","identity":{"dev":"16777234","ino":"522055222","uid":"501","mode":"33152","size":"23854","mtimeNs":"1793821677819448841","ctimeNs":"1793821677819448841"}}
const verify = (pin, retain=false) => {
  const item=checkedFile(pin.path,65536,retain)
  assert.equal(item.bytes,pin.bytes);assert.equal(item.sha256,pin.sha256);assert.deepEqual(item.identity,pin.identity)
  return item
}
const scope=JSON.parse(verify(scopePin,true).content.toString('utf8'))
const nodeIdentity={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'}
const repoIdentity={dev:'16777234',ino:'1959328',uid:'501',mode:'16877',size:'1504',mtimeNs:'1793598824127554712',ctimeNs:'1793598824127554712'}
const outputName='launcher-package-official-archive-comparison-result-02.json'
const failureName='launcher-package-official-archive-comparison-failure-02.json'
let readerRoot=null, readerIdentity=null, tarIdentity=null
const archivePins=[], acquisitions=[], hashReceipts=[], comparisons=[], childReceipts=[]
let inFlightAcquisition=null
let phase='preflight'
function deadline() {
  const remaining=scope.limits.absoluteObservationDeadlineMs-Number((process.hrtime.bigint()-clockStart)/1000000n)
  assert.ok(remaining>0,'Global observation deadline expired')
  return remaining
}
function identityAt(path,identity) {
  assert.equal(realpathSync(path),path);assert.deepEqual(full(lstatSync(path,{bigint:true})),identity)
}
function guardControl() {
  deadline();assert.deepEqual(folderIdentity(),bootstrapFolder)
  identityAt(repo,repoIdentity);identityAt(process.execPath,nodeIdentity)
  identityAt(scopePin.path,scopePin.identity);identityAt(scope.reader.path,scope.reader.identity)
  for(const item of scope.selectedMembers) identityAt(item.currentOwnCopy.path,item.currentOwnCopy.identity)
  if(readerRoot!==null) {
    identityAt(readerRoot,readerIdentity);assert.deepEqual(readdirSync(readerRoot),[])
  }
  if(tarIdentity!==null) identityAt('/usr/bin/bsdtar',tarIdentity)
  deadline()
}
function guardedGit(args) {
  guardControl();checkGitConfig()
  const result=execFileSync('/usr/bin/git',[...gitBase,...args],{cwd:repo,env:gitEnvironment,maxBuffer:65536,timeout:Math.min(30000,deadline())})
  checkGitConfig();guardControl();return result
}
function cleanHead() {
  assert.equal(guardedGit(['rev-parse','HEAD']).toString('utf8').trim(),scope.head)
  assert.equal(guardedGit(['status','--porcelain=v1','--untracked-files=all']).length,0)
}
function absent(path) { assert.throws(()=>lstatSync(path),{code:'ENOENT'}) }
function archiveGuard(pin,fd) {
  guardControl();identityAt(pin.path,pin.identity)
  const st=lstatSync(pin.path,{bigint:true})
  assert.ok(st.isFile()&&!st.isSymbolicLink()&&st.nlink===1n&&st.uid===BigInt(process.getuid())&&(st.mode&0o777n)===0o600n)
  if(fd!==undefined) assert.deepEqual(full(fstatSync(fd,{bigint:true})),pin.identity)
  deadline()
}
function syncWork() {
  const errors=[];let fd
  try {assert.deepEqual(folderIdentity(),bootstrapFolder);fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW);fsyncSync(fd);assert.deepEqual(folderIdentity(),bootstrapFolder)}catch(error){errors.push(error)}
  if(fd!==undefined)try{closeSync(fd)}catch(error){errors.push(error)}
  if(errors.length)throw new AggregateError(errors,'Work sync or close failed')
}
function errorRecord(error) {
  return {name:String(error?.name??'Error').slice(0,100),code:String(error?.code??'').slice(0,100),message:String(error?.message??error).slice(0,2048)}
}
async function acquire(artifact) {
  const path=join(work,artifact.outputName),errors=[]
  let fd,bytes=0,networkReturnedBytes=0,readCalls=0,writeCalls=0,current=null,network=null,closeSucceeded=false
  inFlightAcquisition={package:artifact.name,url:artifact.url,path,fullySealedAndClosed:false}
  const sha512=createHash('sha512'),sha256=createHash('sha256')
  function mutableGuard() {
    guardControl();identityAt(path,current);assert.deepEqual(full(fstatSync(fd,{bigint:true})),current)
    assert.equal(Number(current.size),bytes);assert.equal(lstatSync(path,{bigint:true}).nlink,1n)
  }
  try {
    guardControl();absent(path)
    fd=openSync(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600)
    current=full(fstatSync(fd,{bigint:true}))
    assert.equal(current.uid,String(process.getuid()));assert.equal(Number(current.mode)&0o777,0o600);assert.equal(current.size,'0')
    mutableGuard()
    network=await new Promise((resolve,reject)=>{
      let req,res,timer,failure=null,ended=false,requestClosed=false,responseClosed=false,declared=null
      let completed=false
      const finish=()=>{
        if(completed||!requestClosed||(res&&!responseClosed))return
        if(!failure&&!ended)return
        completed=true;clearTimeout(timer)
        if(failure)reject(failure)
        else resolve({status:200,declaredContentLength:declared,responseComplete:res.complete,responseEnded:ended,requestClosed,responseClosed,redirects:0,retries:0,anonymous:true})
      }
      const fail=error=>{
        if(!failure)failure=error
        res?.destroy();req?.destroy()
        finish()
      }
      try {
        const url=new URL(artifact.url)
        assert.equal(url.protocol,'https:');assert.equal(url.hostname,'registry.npmjs.org')
        assert.equal(url.port,'');assert.equal(url.username,'');assert.equal(url.password,'');assert.equal(url.search,'');assert.equal(url.hash,'')
        const timeoutMs=Math.min(scope.limits.httpDeadlineMs,deadline())
        req=httpsRequest(url,{method:'GET',agent:false,rejectUnauthorized:true,headers:{Accept:'application/octet-stream','Accept-Encoding':'identity'}},response=>{
          res=response
          res.on('error',fail)
          res.on('aborted',()=>fail(new Error('HTTP response aborted')))
          res.on('close',()=>{responseClosed=true;if(!ended&&!failure)fail(new Error('HTTP response closed before end'));finish()})
          res.on('end',()=>{
            try {
              mutableGuard();assert.equal(res.complete,true)
              if(declared!==null)assert.equal(bytes,declared)
              assert.ok(bytes>0);ended=true;finish()
            }catch(error){fail(error)}
          })
          try {
            mutableGuard();assert.equal(res.statusCode,200)
            assert.ok(res.headers['content-encoding']===undefined||res.headers['content-encoding']==='identity','Unexpected response encoding')
            const length=res.headers['content-length']
            if(length!==undefined){assert.equal(typeof length,'string');assert.match(length,/^(0|[1-9][0-9]*)$/);declared=Number(length);assert.ok(Number.isSafeInteger(declared)&&declared>0&&declared<=scope.limits.compressedBytesPerArtifact)}
          }catch(error){fail(error);return}
          res.on('readable',()=>{
            if(failure)return
            try {
              while(true){
                mutableGuard()
                const pending=res.readableLength
                if(pending>0&&bytes===scope.limits.compressedBytesPerArtifact)throw new Error('Compressed artifact byte limit exceeded')
                const wanted=Math.min(scope.limits.networkChunkBytes,pending||scope.limits.networkChunkBytes,scope.limits.compressedBytesPerArtifact-bytes||scope.limits.networkChunkBytes)
                const chunk=res.read(wanted)
                if(chunk===null)break
                readCalls++;assert.ok(Buffer.isBuffer(chunk)&&chunk.length>0&&chunk.length<=65536)
                networkReturnedBytes+=chunk.length
                assert.ok(bytes+chunk.length<=scope.limits.compressedBytesPerArtifact)
                assert.ok(archivePins.reduce((sum,p)=>sum+p.bytes,0)+bytes+chunk.length<=scope.limits.totalCompressedBytes)
                let offset=0
                while(offset<chunk.length){
                  mutableGuard()
                  const count=writeSync(fd,chunk,offset,chunk.length-offset,null)
                  writeCalls++;assert.ok(Number.isSafeInteger(count)&&count>0&&count<=chunk.length-offset)
                  const next=full(fstatSync(fd,{bigint:true}))
                  for(const key of ['dev','ino','uid','mode'])assert.equal(next[key],current[key])
                  bytes+=count;offset+=count;assert.equal(next.size,String(bytes));current=next
                  mutableGuard()
                }
                sha512.update(chunk);sha256.update(chunk)
              }
            }catch(error){fail(error)}
          })
        })
        req.on('error',fail)
        req.on('close',()=>{requestClosed=true;if(!res&&!failure)fail(new Error('Request closed before response'));finish()})
        timer=setTimeout(()=>fail(new Error('HTTP observation deadline exceeded')),timeoutMs)
        req.end()
      }catch(error){
        if(!req){clearTimeout(timer);reject(error)}
        else fail(error)
      }
    })
    mutableGuard()
    const actualIntegrity='sha512-'+sha512.digest('base64')
    assert.equal(actualIntegrity,artifact.integrity,'Registry archive SRI mismatch')
    const actualSha256=sha256.digest('hex')
    fsyncSync(fd)
    mutableGuard()
    const pin={name:artifact.outputName,path,bytes,sha256:actualSha256,identity:current}
    acquisitions.push({package:artifact.name,url:artifact.url,bytes,sha256:actualSha256,integrity:actualIntegrity,expectedSriMatched:true,networkReadCalls:readCalls,writeCalls,network})
    return pin
  }catch(error){errors.push(error)}
  finally {
    const descriptorOpened=fd!==undefined
    if(fd!==undefined)try{closeSync(fd);closeSucceeded=true}catch(error){errors.push(error)}
    fd=undefined
    if(errors.length)inFlightAcquisition={...inFlightAcquisition,networkReturnedBytes,writtenBytes:bytes,readCalls,writeCalls,lastObservedIdentity:current,descriptorOpened,descriptorCloseSucceeded:closeSucceeded,lastObservedIdentityIsFinalFailurePin:false,partialFileSha256Sealed:false}
    else inFlightAcquisition=null
    if(errors.length)throw new AggregateError(errors,'Archive acquisition or descriptor close failed',{cause:errors[0]})
  }
}
function runTar(args,pin=null) {
  let fd,actual;const errors=[]
  try {
    guardControl()
    if(pin){archiveGuard(pin);fd=openSync(pin.path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);archiveGuard(pin,fd)}
    actual=spawnSync('/usr/bin/bsdtar',args,{cwd:readerRoot,env:environment,stdio:[fd===undefined?'ignore':fd,'pipe','pipe'],maxBuffer:65536,timeout:Math.min(scope.limits.tarChildTimeoutMs,deadline()),killSignal:'SIGKILL'})
    childReceipts.push({args,status:actual.status,signal:actual.signal,error:actual.error?errorRecord(actual.error):null,stdoutBytes:actual.stdout?.length??0,stdoutSha256:actual.stdout?hash(actual.stdout):null,stderrBytes:actual.stderr?.length??0,stderr:actual.stderr?.subarray(0,2048).toString('utf8')??'',stderrTruncated:(actual.stderr?.length??0)>2048,nativeCompressedReadBytes:null})
    if(actual.error)throw actual.error
    assert.equal(actual.status,0);assert.equal(actual.signal,null)
    assert.ok(Buffer.isBuffer(actual.stdout)&&actual.stdout.length<=65536)
    assert.ok(Buffer.isBuffer(actual.stderr));assert.equal(actual.stderr.length,0)
    guardControl();if(pin)archiveGuard(pin,fd)
  }catch(error){errors.push(error)}
  finally {if(fd!==undefined)try{closeSync(fd)}catch(error){errors.push(error)}}
  if(errors.length)throw new AggregateError(errors,'System data reader or descriptor close failed',{cause:errors[0]})
  return actual.stdout
}
try {
  assert.equal(scope.schema,'official-package-archive-selected-member-comparison-scope/v1')
  assert.equal(scope.head,'7ab8037b077e72803d109502a9a97f8b73da937b')
  assert.equal(scope.artifacts.length,2);assert.equal(scope.selectedMembers.length,20)
  assert.equal(new Set(scope.selectedMembers.map(x=>x.package+'\0'+x.member)).size,20)
  assert.equal(scope.archiveAcquisitionForThisComparisonAdmitted,false)
  const names=[outputName,failureName,...scope.artifacts.map(x=>x.outputName)]
  assert.equal(new Set(names).size,names.length);for(const name of names){assert.equal(basename(name),name);absent(join(work,name))}
  guardControl();cleanHead()
  verify(scope.reader)
  for(const artifact of scope.artifacts){
    const metadata=JSON.parse(verify(artifact.metadataBody,true).content.toString('utf8'))
    verify(artifact.metadataRecord)
    assert.equal(metadata.name,artifact.name);assert.equal(metadata.version,artifact.version)
    assert.equal(metadata.dist.tarball,artifact.url);assert.equal(metadata.dist.integrity,artifact.integrity)
    assert.equal(metadata.dist.fileCount,artifact.declaredFiles);assert.equal(metadata.dist.unpackedSize,artifact.declaredUnpackedBytes)
    const sri=artifact.integrity.slice('sha512-'.length)
    assert.equal(artifact.integrity,'sha512-'+sri);assert.equal(Buffer.from(sri,'base64').length,64);assert.equal(Buffer.from(sri,'base64').toString('base64'),sri)
  }
  for(const member of scope.selectedMembers){
    assert.ok(scope.artifacts.some(x=>x.name===member.package))
    assert.match(member.member,/^package\/(?:package\.json|out\/[A-Za-z0-9_/-]+\.js)$/)
    assert.ok(!member.member.split('/').includes('..'))
    assert.equal(member.bytes,member.currentOwnCopy.bytes);assert.equal(member.sha256,member.currentOwnCopy.sha256)
    assert.ok(member.bytes<=scope.limits.memberExpectedMaximumBytes);verify(member.currentOwnCopy)
  }
  const {readPinnedFileSpan}=await import(pathToFileURL(scope.reader.path).href)
  verify(scope.reader)
  phase='system-reader-preflight'
  guardControl();readerRoot=mkdtempSync(join(work,scope.readerWorkingDirectory.prefix))
  readerIdentity=full(lstatSync(readerRoot,{bigint:true}))
  assert.equal(Number(readerIdentity.mode)&0o777,0o700);assert.equal(readerIdentity.uid,String(process.getuid()))
  assert.equal(realpathSync('/usr/bin/bsdtar'),'/usr/bin/bsdtar')
  const tar=lstatSync('/usr/bin/bsdtar',{bigint:true})
  assert.ok(tar.isFile()&&!tar.isSymbolicLink()&&tar.uid===0n&&(tar.mode&0o022n)===0n&&(tar.mode&0o7000n)===0n&&(tar.mode&0o111n)!==0n)
  tarIdentity=full(tar);guardControl()
  const version=runTar(['--version']).toString('utf8')
  assert.match(version,/^bsdtar [0-9]+\.[0-9]+\.[0-9]+ - libarchive /)
  phase='archive-acquisition'
  for(const artifact of scope.artifacts){const pin=await acquire(artifact);archivePins.push(pin);archiveGuard(pin)}
  function sealArchive(pin,stage) {
    const receipt=readPinnedFileSpan({sourcePin:pin,range:{start:0,endExclusive:pin.bytes,bytes:pin.bytes,mode:'streamed-hash',chunkBytes:65536},byteBudget:8388608,expectedSpanSha256:pin.sha256,guardSource:()=>{archiveGuard(pin)}})
    assert.equal(receipt.sourceClosed,true);assert.equal(receipt.sourceIdentityMatched,true);assert.equal(receipt.expectedSpanDigestMatched,true);assert.equal(receipt.sourcePinDigestVerifiedByThisRead,false);assert.equal(receipt.content,null)
    hashReceipts.push({package:scope.artifacts[archivePins.indexOf(pin)].name,stage,receipt})
  }
  phase='archive-pre-comparison-hashes'
  for(const pin of archivePins)sealArchive(pin,'before-members')
  phase='selected-member-comparisons'
  for(const member of scope.selectedMembers){
    const index=scope.artifacts.findIndex(x=>x.name===member.package),pin=archivePins[index]
    const expected=verify(member.currentOwnCopy,true).content
    const observed=runTar(['-xOf','-','--',member.member],pin)
    assert.equal(observed.length,member.bytes);assert.equal(hash(observed),member.sha256);assert.ok(observed.equals(expected))
    verify(member.currentOwnCopy)
    comparisons.push({package:member.package,member:member.member,currentOwnCopy:member.currentOwnCopy,bytes:observed.length,sha256:hash(observed),exactBytesMatched:true,expectedSha256Matched:true,readerDescriptorClosed:true,currentPhysicalSourceRead:false})
  }
  phase='archive-post-comparison-hashes'
  for(const pin of archivePins)sealArchive(pin,'after-members')
  guardControl();cleanHead()
  phase='save-result'
  const result={schema:'official-package-archive-selected-member-comparison-result/v1',head:scope.head,scope:scopePin,comparisonAccepted:true,artifacts:archivePins,acquisitions,reader:{path:'/usr/bin/bsdtar',identity:tarIdentity,version,workingDirectory:readerRoot,workingDirectoryIdentity:readerIdentity,workingDirectoryEmpty:true},hashReceipts,comparisons,childReceipts,selectedMemberCount:20,selectedMemberBytes:comparisons.reduce((sum,x)=>sum+x.bytes,0),observationElapsedNsSampledBeforeResultWrite:String(process.hrtime.bigint()-clockStart),allOperationDescriptorsClosed:true,currentPhysicalToolSourceBodyReads:0,packageCodeEvaluated:false,filesystemExtraction:false,provenanceSignaturesVerified:false,archiveMemberTypeOrUniquenessVerified:false,fullToolPayloadVerified:false,toolExecutionAdmitted:false,policyAccepted:false,physicalClosureAdmitted:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
  const resultPin=saveNew(outputName,JSON.stringify(result)+'\n')
  syncWork();guardControl();console.log(JSON.stringify({result:resultPin,comparisonAccepted:true,selectedMembers:20}))
}catch(error){
  const failure={schema:'official-package-archive-selected-member-comparison-failure/v1',phase,inFlightAcquisition,readerWorkingDirectory:readerRoot,readerWorkingDirectoryLastObservedIdentity:readerIdentity,readerWorkingDirectoryFinalFailureAuthentication:false,readerIdentity:tarIdentity,errors:[errorRecord(error),...(error instanceof AggregateError?error.errors.slice(0,6).map(errorRecord):[])],archivePins,acquisitions,completedMembers:comparisons.length,childReceipts,observationElapsedNs:String(process.hrtime.bigint()-clockStart),provisionalFilesPreserved:true,comparisonAccepted:false,toolExecutionAdmitted:false,packageExecutionAdmitted:false,wholeGoalComplete:false}
  let failurePin
  try{failurePin=saveNew(failureName,JSON.stringify(failure)+'\n');syncWork()}catch(saveError){console.error(JSON.stringify({primary:errorRecord(error),failureSave:errorRecord(saveError)}))}
  console.log(JSON.stringify({comparisonAccepted:false,failure:failurePin??null,phase,error:errorRecord(error)}))
  process.exitCode=1
}
