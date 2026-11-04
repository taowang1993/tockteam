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
const scopePin={"name":"launcher-package-app-builder-archive-name-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-app-builder-archive-name-scope-01.json","bytes":3700,"sha256":"fc712d5f20511d5f1dc7882ab58e1af9eabe11c8d801da0ae619145f2189b303","identity":{"dev":"16777234","ino":"522056184","uid":"501","mode":"33152","size":"3700","mtimeNs":"1793822777180276180","ctimeNs":"1793822777180276180"}},controller={"name":"launcher-package-app-builder-archive-name-controller-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-app-builder-archive-name-controller-01.mjs","bytes":15688,"sha256":"26e3cab03d414847108410e36e43d8955a0a40ba715ed4e772f376a29e8c3fad","identity":{"dev":"16777234","ino":"522056233","uid":"501","mode":"33152","size":"15688","mtimeNs":"1793822892669207054","ctimeNs":"1793822892669207054"}},syntax={"name":"launcher-package-app-builder-archive-name-controller-syntax-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-app-builder-archive-name-controller-syntax-01.json","bytes":539,"sha256":"59efe1d1e578bc64a46b6221f23d390f271cc962981e648d7343e945c60359cd","identity":{"dev":"16777234","ino":"522056234","uid":"501","mode":"33152","size":"539","mtimeNs":"1793822892696773587","ctimeNs":"1793822892696773587"}}
const environment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'}
assert.deepEqual({...process.env},environment)
function verify(pin,retain=false){assert.equal(realpathSync(pin.path),pin.path);assert.deepEqual(full(lstatSync(pin.path,{bigint:true})),pin.identity);const f=checkedFile(pin.path,65536,retain);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f}
const scope=JSON.parse(verify(scopePin,true).content.toString('utf8'))
const nodeIdentity={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'}
const rawName='launcher-package-app-builder-archive-name-caller-raw-01.json',acceptanceName='launcher-package-app-builder-archive-name-caller-acceptance-01.json',failureName='launcher-package-app-builder-archive-name-caller-failure-01.json'
let rawPin=null,phase='preflight'
function identityAt(path,identity){assert.equal(realpathSync(path),path);assert.deepEqual(full(lstatSync(path,{bigint:true})),identity)}
function guard(){assert.deepEqual(folderIdentity(),bootstrapFolder);identityAt(process.execPath,nodeIdentity);for(const pin of [scopePin,controller,syntax])identityAt(pin.path,pin.identity)}
function syncWork(){const id=full(lstatSync(work,{bigint:true})),errors=[];let fd;try{assert.deepEqual(folderIdentity(),bootstrapFolder);fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY);assert.deepEqual(full(fstatSync(fd,{bigint:true})),id);fsyncSync(fd);assert.deepEqual(full(lstatSync(work,{bigint:true})),id)}catch(error){errors.push(error)}if(fd!==undefined)try{closeSync(fd)}catch(error){errors.push(error)}if(errors.length)throw new AggregateError(errors,'Caller name-data sync/close failed')}
const errorRecord=error=>({name:String(error?.name??'Error').slice(0,100),code:String(error?.code??'').slice(0,100),message:String(error?.message??error).slice(0,2048)})
try{
 guard();const source=verify(controller,true).content,syntaxData=JSON.parse(verify(syntax,true).content.toString('utf8'));assert.deepEqual(syntaxData.source,controller);assert.equal(syntaxData.status,0);assert.equal(syntaxData.syntaxOnly,true);assert.equal(syntaxData.evaluated,false);assert.equal(syntaxData.stdout,'');assert.equal(syntaxData.stderr,'');assert.equal(syntaxData.nativeReadersRun,0)
 assert.equal(scope.head,'f282d0f21271e4ab27707ecbc091cb8dc20631f6');assert.equal(git(['rev-parse','HEAD']).toString('utf8').trim(),scope.head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).length,0)
 for(const name of [rawName,acceptanceName,failureName,'launcher-package-app-builder-archive-member-names-01.txt','launcher-package-app-builder-archive-name-result-01.json','launcher-package-app-builder-archive-name-failure-01.json'])assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
 guard();phase='controller-execution';const actual=spawnSync(process.execPath,['--input-type=module'],{input:source,cwd:work,env:environment,maxBuffer:16384,timeout:30000,killSignal:'SIGKILL'})
 const stdout=actual.stdout??Buffer.alloc(0),stderr=actual.stderr??Buffer.alloc(0)
 const raw={scope:scopePin,controller,status:actual.status,signal:actual.signal,error:actual.error?errorRecord(actual.error):null,stdout:stdout.subarray(0,4096).toString('utf8'),stderr:stderr.subarray(0,4096).toString('utf8'),stdoutBytes:stdout.length,stderrBytes:stderr.length,stdoutSha256:hash(stdout),stderrSha256:hash(stderr),stdoutTruncated:stdout.length>4096,stderrTruncated:stderr.length>4096,terminal:true,descendantAbsenceIndependentlyCensused:false}
 rawPin=saveNew(rawName,JSON.stringify(raw)+'\n');syncWork()
 if(actual.error)throw actual.error
 assert.equal(actual.status,0);assert.equal(actual.signal,null);assert.equal(stderr.length,0);assert.equal(raw.stdoutTruncated,false);guard();phase='accept-name-data'
 const returned=JSON.parse(stdout.toString('utf8'));assert.equal(returned.nameDataAccepted,true)
 const resultPin=returned.result;assert.equal(resultPin.name,'launcher-package-app-builder-archive-name-result-01.json');assert.equal(resultPin.path,join(work,resultPin.name))
 const result=JSON.parse(verify(resultPin,true).content.toString('utf8'));assert.equal(result.schema,'official-app-builder-archive-member-name-read-result/v1');assert.equal(result.head,scope.head);assert.deepEqual(result.scope,scopePin);assert.deepEqual(result.archive,scope.archive);assert.deepEqual(result.priorAcceptance,scope.priorAcceptance);assert.equal(result.descriptorOpened,true);assert.equal(result.descriptorClosed,true)
 const rawNames=result.rawNames;assert.equal(rawNames.name,'launcher-package-app-builder-archive-member-names-01.txt');assert.equal(rawNames.path,join(work,rawNames.name));const body=verify(rawNames,true).content
 const decoded=new TextDecoder('utf-8',{fatal:true}).decode(body);assert.ok(Buffer.from(decoded).equals(body));assert.ok(decoded.endsWith('\n'));let count=0;for(const c of decoded)if(c==='\n'){count++;assert.ok(count<=scope.limits.returnedNames)}assert.ok(count>0)
 const names=decoded.slice(0,-1).split('\n');assert.equal(names.length,count);assert.equal(new Set(names).size,count)
 const namesDigest=createHash('sha256')
 for(const name of names){assert.ok(Buffer.byteLength(name)<=scope.limits.oneNameUtf8Bytes);assert.match(name,/^package\/[A-Za-z0-9._/\-]*$/);const parts=name.replace(/\/$/,'').split('/');assert.equal(parts[0],'package');assert.ok(parts.every(part=>part!==''&&part!=='.'&&part!=='..'));namesDigest.update(JSON.stringify(name)+'\n')}
 assert.deepEqual(result.returnedNames,names);assert.equal(returned.returnedNameCount,count);assert.equal(result.returnedNameCount,count);assert.equal(result.uniqueReturnedNameCount,count);assert.equal(result.declaredNpmFileCount,scope.declaredNpmFileCount);assert.equal(result.returnedCountEqualsDeclaredNpmFileCount,count===scope.declaredNpmFileCount);assert.equal(result.strictUtf8AndLexicalPathsAccepted,true)
 const r=result.native;assert.deepEqual(r.args,['-tf','-']);assert.equal(r.status,0);assert.equal(r.signal,null);assert.equal(r.error,null);assert.equal(r.stdoutBytes,body.length);assert.equal(r.stdoutSha256,hash(body));assert.equal(r.stdoutPrefixBase64,body.subarray(0,2048).toString('base64'));assert.equal(r.stdoutPrefixTruncated,body.length>2048);assert.equal(r.stderrBytes,0);assert.equal(r.stderrSha256,hash(Buffer.alloc(0)));assert.equal(r.stderrPrefixBase64,'');assert.equal(r.stderrPrefixTruncated,false);assert.equal(r.nativeCompressedReadBytes,null)
 for(const field of ['freshArchiveDigestVerification','versionProbeReplayed','archiveEntryTypesVerified','wholeArchiveConsumptionMeasured','currentInstalledToolPayloadRead','newNamesCorrespondToCurrentTools','packageCodeEvaluated','filesystemExtraction','toolExecutionAdmitted','policyAccepted','physicalClosureAdmitted','copyEligible','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(result[field],false)
 assert.equal(result.reader.path,scope.reader.path);assert.deepEqual(result.reader.identity,scope.reader.identity);assert.equal(result.reader.previousVersion,scope.reader.previousVersion);identityAt(scope.reader.path,scope.reader.identity);const readerMode=BigInt(scope.reader.identity.mode);assert.equal(scope.reader.identity.uid,'0');assert.equal(readerMode&0o170000n,0o100000n);assert.equal(readerMode&0o022n,0n);assert.equal(readerMode&0o7000n,0n);assert.notEqual(readerMode&0o111n,0n);identityAt(scope.archive.path,scope.archive.identity)
 const root=result.reader.workingDirectory;assert.equal(dirname(root),work);assert.ok(basename(root).startsWith(scope.reader.workingDirectoryPrefix));assert.equal(result.reader.workingDirectoryIdentity.uid,String(process.getuid()));assert.equal(Number(result.reader.workingDirectoryIdentity.mode)&0o777,0o700);identityAt(root,result.reader.workingDirectoryIdentity);assert.deepEqual(readdirSync(root),[]);assert.equal(result.reader.workingDirectoryEmpty,true)
 guard();assert.equal(git(['rev-parse','HEAD']).toString('utf8').trim(),scope.head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).length,0)
 const candidateMembers=names.filter(name=>/^package\/out\/(?:electron\/(?:electronMac|electronGet|electronVersion)\.js|util\/(?:electronGet|iconConverter|macosIconComposer|appFileCopier|yarn|packageMetadata)\.js|node-module-collector\/.*\.js)$/.test(name))
 const acceptance={schema:'official-app-builder-archive-member-name-caller-acceptance/v1',scope:scopePin,controller,syntax,raw:rawPin,result:resultPin,rawNames,returnedNameCount:count,namesLineSha256:namesDigest.digest('hex'),nativeNameReadAccepted:true,independentlyParsedOwnRawNames:true,candidateMembers,candidateNamesAreNotCurrentToolObservations:true,readerClosed:true,parentRehashedArchive:false,parentReplayedNativeReader:false,currentInstalledToolPayloadRead:false,wholeInventoryOrClosureClaim:false,toolExecutionAdmitted:false,policyAccepted:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
 const pin=saveNew(acceptanceName,JSON.stringify(acceptance)+'\n');syncWork();console.log(JSON.stringify({acceptance:pin,returnedNameCount:count,nativeNameReadAccepted:true}))
}catch(error){
 const failure={phase,scope:scopePin,controller,raw:rawPin,error:errorRecord(error),provisionalFilesPreserved:true,nativeNameReadAccepted:false,packageExecutionAdmitted:false,wholeGoalComplete:false}
 let pin;try{pin=saveNew(failureName,JSON.stringify(failure)+'\n');syncWork()}catch(saveError){console.error(JSON.stringify({primary:errorRecord(error),save:errorRecord(saveError)}))}
 console.log(JSON.stringify({nativeNameReadAccepted:false,failure:pin??null,error:errorRecord(error)}));process.exitCode=1
}
