const archiveNameClockStart=process.hrtime.bigint()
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
import {mkdtempSync} from 'node:fs'
const scopePin={"name":"launcher-package-app-builder-archive-name-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-app-builder-archive-name-scope-01.json","bytes":3700,"sha256":"fc712d5f20511d5f1dc7882ab58e1af9eabe11c8d801da0ae619145f2189b303","identity":{"dev":"16777234","ino":"522056184","uid":"501","mode":"33152","size":"3700","mtimeNs":"1793822777180276180","ctimeNs":"1793822777180276180"}}
const environment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'}
assert.deepEqual({...process.env},environment)
function verify(pin,retain=false){assert.equal(realpathSync(pin.path),pin.path);assert.deepEqual(full(lstatSync(pin.path,{bigint:true})),pin.identity);const f=checkedFile(pin.path,65536,retain);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f}
const scope=JSON.parse(verify(scopePin,true).content.toString('utf8')),archive=scope.archive
const nodeIdentity={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'}
const repoIdentity={dev:'16777234',ino:'1959328',uid:'501',mode:'16877',size:'1504',mtimeNs:'1793598824127554712',ctimeNs:'1793598824127554712'}
const rawName='launcher-package-app-builder-archive-member-names-01.txt',resultName='launcher-package-app-builder-archive-name-result-01.json',failureName='launcher-package-app-builder-archive-name-failure-01.json'
let readerRoot=null,readerIdentity=null,fd,descriptorOpened=false,descriptorClosed=false,actual=null,rawPin=null,phase='preflight'
function remaining(){const ms=scope.limits.globalDeadlineMs-Number((process.hrtime.bigint()-archiveNameClockStart)/1000000n);assert.ok(ms>0,'Archive name observation deadline expired');return ms}
function identityAt(path,identity){assert.equal(realpathSync(path),path);assert.deepEqual(full(lstatSync(path,{bigint:true})),identity)}
function guard(){
 remaining();assert.deepEqual(folderIdentity(),bootstrapFolder);identityAt(repo,repoIdentity);identityAt(process.execPath,nodeIdentity);identityAt(scopePin.path,scopePin.identity)
 identityAt(scope.reader.path,scope.reader.identity);const reader=lstatSync(scope.reader.path,{bigint:true})
 assert.ok(reader.isFile()&&!reader.isSymbolicLink()&&reader.uid===0n&&(reader.mode&0o022n)===0n&&(reader.mode&0o7000n)===0n&&(reader.mode&0o111n)!==0n)
 identityAt(archive.path,archive.identity);const file=lstatSync(archive.path,{bigint:true})
 assert.ok(file.isFile()&&!file.isSymbolicLink()&&file.uid===BigInt(process.getuid())&&file.nlink===1n&&(file.mode&0o777n)===0o600n)
 if(fd!==undefined)assert.deepEqual(full(fstatSync(fd,{bigint:true})),archive.identity)
 if(readerRoot!==null){identityAt(readerRoot,readerIdentity);assert.deepEqual(readdirSync(readerRoot),[])}
 remaining()
}
function boundedGit(args){guard();checkGitConfig();const body=execFileSync('/usr/bin/git',[...gitBase,...args],{cwd:repo,env:gitEnvironment,maxBuffer:65536,timeout:Math.min(30000,remaining())});checkGitConfig();guard();return body}
function syncWork(){const id=full(lstatSync(work,{bigint:true})),errors=[];let syncFd;try{assert.deepEqual(folderIdentity(),bootstrapFolder);syncFd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY);assert.deepEqual(full(fstatSync(syncFd,{bigint:true})),id);fsyncSync(syncFd);assert.deepEqual(full(lstatSync(work,{bigint:true})),id)}catch(error){errors.push(error)}if(syncFd!==undefined)try{closeSync(syncFd)}catch(error){errors.push(error)}if(errors.length)throw new AggregateError(errors,'Own name-output sync/close failed')}
const errorRecord=error=>({name:String(error?.name??'Error').slice(0,100),code:String(error?.code??'').slice(0,100),message:String(error?.message??error).slice(0,2048)})
function nativeReceipt(){
 const stdout=actual?.stdout??Buffer.alloc(0),stderr=actual?.stderr??Buffer.alloc(0)
 return {args:scope.reader.args,status:actual?.status??null,signal:actual?.signal??null,error:actual?.error?errorRecord(actual.error):null,stdoutBytes:stdout.length,stdoutSha256:hash(stdout),stderrBytes:stderr.length,stderrSha256:hash(stderr),stderrPrefixBase64:stderr.subarray(0,2048).toString('base64'),stderrPrefixTruncated:stderr.length>2048,nativeCompressedReadBytes:null,stdoutPrefixBase64:stdout.subarray(0,2048).toString('base64'),stdoutPrefixTruncated:stdout.length>2048}
}
try{
 assert.equal(scope.schema,'official-app-builder-archive-member-name-read-scope/v1');assert.equal(scope.head,'f282d0f21271e4ab27707ecbc091cb8dc20631f6');assert.equal(scope.reader.path,'/usr/bin/bsdtar');assert.deepEqual(scope.reader.args,['-tf','-']);assert.equal(scope.nativeReadAdmitted,false)
 for(const name of [rawName,resultName,failureName])assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
 const prior=JSON.parse(verify(scope.priorAcceptance,true).content.toString('utf8'));assert.equal(prior.relativeSelectedMemberCorrespondenceAccepted,true)
 assert.deepEqual(prior.parentHashes.find(x=>x.artifact.path===archive.path)?.artifact,archive)
 const priorResult=JSON.parse(verify(prior.result,true).content.toString('utf8'))
 assert.deepEqual(priorResult.reader.identity,scope.reader.identity);assert.equal(priorResult.reader.path,scope.reader.path);assert.equal(priorResult.reader.version,scope.reader.previousVersion)
 assert.equal(priorResult.acquisitions.find(x=>x.package==='app-builder-lib').integrity,scope.previouslyVerifiedArtifactSri)
 guard();assert.equal(boundedGit(['rev-parse','HEAD']).toString('utf8').trim(),scope.head);assert.equal(boundedGit(['status','--porcelain=v1','--untracked-files=all']).length,0);guard()
 phase='reader-directory';readerRoot=mkdtempSync(join(work,scope.reader.workingDirectoryPrefix));readerIdentity=full(lstatSync(readerRoot,{bigint:true}));assert.equal(readerIdentity.uid,String(process.getuid()));assert.equal(Number(readerIdentity.mode)&0o777,0o700);guard()
 phase='read-member-names'
 const errors=[]
 try{
  guard();fd=openSync(archive.path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);descriptorOpened=true;guard()
  actual=spawnSync(scope.reader.path,scope.reader.args,{cwd:readerRoot,env:environment,stdio:[fd,'pipe','pipe'],maxBuffer:65536,timeout:Math.min(scope.limits.childTimeoutMs,remaining()),killSignal:'SIGKILL'})
  if(actual.error)throw actual.error
  assert.equal(actual.status,0);assert.equal(actual.signal,null);assert.ok(Buffer.isBuffer(actual.stdout)&&actual.stdout.length>0&&actual.stdout.length<=65536);assert.ok(Buffer.isBuffer(actual.stderr));assert.equal(actual.stderr.length,0);guard()
 }catch(error){errors.push(error)}
 finally{if(fd!==undefined)try{closeSync(fd);descriptorClosed=true}catch(error){errors.push(error)}fd=undefined}
 if(errors.length)throw new AggregateError(errors,'Name reader or archive descriptor close failed',{cause:errors[0]})
 guard();rawPin=saveNew(rawName,actual.stdout);phase='validate-returned-name-data'
 const decoded=new TextDecoder('utf-8',{fatal:true}).decode(actual.stdout);assert.ok(Buffer.from(decoded).equals(actual.stdout));assert.ok(decoded.endsWith('\n'))
 let count=0;for(const character of decoded)if(character==='\n'){count++;assert.ok(count<=scope.limits.returnedNames)}
 assert.ok(count>0);const names=decoded.slice(0,-1).split('\n');assert.equal(names.length,count);assert.equal(new Set(names).size,count)
 for(const name of names){assert.ok(Buffer.byteLength(name)<=scope.limits.oneNameUtf8Bytes);assert.match(name,/^package\/[A-Za-z0-9._/\-]*$/);const parts=name.replace(/\/$/,'').split('/');assert.equal(parts[0],'package');assert.ok(parts.every(part=>part!==''&&part!=='.'&&part!=='..'))}
 guard();assert.equal(boundedGit(['rev-parse','HEAD']).toString('utf8').trim(),scope.head);assert.equal(boundedGit(['status','--porcelain=v1','--untracked-files=all']).length,0);phase='save-result'
 const result={schema:'official-app-builder-archive-member-name-read-result/v1',head:scope.head,scope:scopePin,archive,priorAcceptance:scope.priorAcceptance,reader:{path:scope.reader.path,identity:scope.reader.identity,previousVersion:scope.reader.previousVersion,workingDirectory:readerRoot,workingDirectoryIdentity:readerIdentity,workingDirectoryEmpty:true},rawNames:rawPin,native:nativeReceipt(),descriptorOpened,descriptorClosed,returnedNames:names,returnedNameCount:names.length,uniqueReturnedNameCount:count,declaredNpmFileCount:scope.declaredNpmFileCount,returnedCountEqualsDeclaredNpmFileCount:names.length===scope.declaredNpmFileCount,strictUtf8AndLexicalPathsAccepted:true,elapsedNsSampledBeforeResultWrite:String(process.hrtime.bigint()-archiveNameClockStart),freshArchiveDigestVerification:false,versionProbeReplayed:false,archiveEntryTypesVerified:false,wholeArchiveConsumptionMeasured:false,currentInstalledToolPayloadRead:false,newNamesCorrespondToCurrentTools:false,packageCodeEvaluated:false,filesystemExtraction:false,toolExecutionAdmitted:false,policyAccepted:false,physicalClosureAdmitted:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
 const pin=saveNew(resultName,JSON.stringify(result)+'\n');syncWork();guard();console.log(JSON.stringify({result:pin,returnedNameCount:names.length,nameDataAccepted:true}))
}catch(error){
 const failure={schema:'official-app-builder-archive-name-read-failure/v1',phase,scope:scopePin,archive,readerRoot,readerLastObservedIdentity:readerIdentity,readerFinalFailureAuthentication:false,descriptorOpened,descriptorClosed,rawNames:rawPin,native:actual?nativeReceipt():null,errors:[errorRecord(error),...(error instanceof AggregateError?error.errors.slice(0,6).map(errorRecord):[])],provisionalFilesPreserved:true,nameDataAccepted:false,packageExecutionAdmitted:false,wholeGoalComplete:false}
 let pin;try{pin=saveNew(failureName,JSON.stringify(failure)+'\n');syncWork()}catch(saveError){console.error(JSON.stringify({primary:errorRecord(error),save:errorRecord(saveError)}))}
 console.log(JSON.stringify({nameDataAccepted:false,failure:pin??null,error:errorRecord(error)}));process.exitCode=1
}
