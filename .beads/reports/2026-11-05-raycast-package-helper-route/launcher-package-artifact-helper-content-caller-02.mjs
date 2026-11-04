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
const scopePin={"name":"launcher-package-artifact-helper-content-scope-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-artifact-helper-content-scope-02.json","bytes":8037,"sha256":"6dfb0177cd4951a458e605f8fd6a1e1106df689210699595f9e1a2e23477f5de","identity":{"dev":"16777234","ino":"522057294","uid":"501","mode":"33152","size":"8037","mtimeNs":"1793824808275598239","ctimeNs":"1793824808275598239"}}
const controller={"name":"launcher-package-artifact-helper-content-controller-02.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-artifact-helper-content-controller-02.mjs","bytes":20213,"sha256":"aba297f1b20f93b5ac9b6902de5206888ef5eeb8e0f3532d108720a4f0935bea","identity":{"dev":"16777234","ino":"522057320","uid":"501","mode":"33152","size":"20213","mtimeNs":"1793824857580690591","ctimeNs":"1793824857580690591"}},syntax={"name":"launcher-package-artifact-helper-content-controller-syntax-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-artifact-helper-content-controller-syntax-02.json","bytes":551,"sha256":"87317ddb67377bd9b1fee0638b20d8de16b20216999c820dc31e9872906962e0","identity":{"dev":"16777234","ino":"522057321","uid":"501","mode":"33152","size":"551","mtimeNs":"1793824857608359829","ctimeNs":"1793824857608359829"}}
const environment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'}
assert.deepEqual({...process.env},environment)
function verify(pin,retain=false){assert.equal(realpathSync(pin.path),pin.path);assert.deepEqual(full(lstatSync(pin.path,{bigint:true})),pin.identity);const f=checkedFile(pin.path,65536,retain);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f}
const scope=JSON.parse(verify(scopePin,true).content.toString('utf8'))
const nodeIdentity={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'}
const rawName='launcher-package-artifact-helper-content-caller-raw-01.json',acceptanceName='launcher-package-artifact-helper-content-caller-acceptance-01.json',failureName='launcher-package-artifact-helper-content-caller-failure-01.json'
let rawPin=null,phase='preflight'
function identityAt(path,identity){assert.equal(realpathSync(path),path);assert.deepEqual(full(lstatSync(path,{bigint:true})),identity)}
function guard(){assert.deepEqual(folderIdentity(),bootstrapFolder);identityAt(process.execPath,nodeIdentity);for(const pin of [scopePin,controller,syntax])identityAt(pin.path,pin.identity)}
function syncWork(){const id=full(lstatSync(work,{bigint:true})),errors=[];let fd;try{assert.deepEqual(folderIdentity(),bootstrapFolder);fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY);assert.deepEqual(full(fstatSync(fd,{bigint:true})),id);fsyncSync(fd);assert.deepEqual(full(lstatSync(work,{bigint:true})),id)}catch(error){errors.push(error)}if(fd!==undefined)try{closeSync(fd)}catch(error){errors.push(error)}if(errors.length)throw new AggregateError(errors,'Own content-caller WORK sync/close failed')}
const errorRecord=error=>({name:String(error?.name??'Error').slice(0,100),code:String(error?.code??'').slice(0,100),message:String(error?.message??error).slice(0,2048)})
try{
 guard();assert.equal(scope.head,'f282d0f21271e4ab27707ecbc091cb8dc20631f6');const source=verify(controller,true).content,syntaxData=JSON.parse(verify(syntax,true).content.toString('utf8'));assert.deepEqual(syntaxData.source,controller);assert.equal(syntaxData.status,0);assert.equal(syntaxData.signal,null);assert.equal(syntaxData.syntaxOnly,true);assert.equal(syntaxData.evaluated,false);assert.equal(syntaxData.stdout,'');assert.equal(syntaxData.stderr,'');assert.equal(syntaxData.nativeReadersRun,0)
 assert.equal(git(['rev-parse','HEAD']).toString('utf8').trim(),scope.head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).length,0)
 assert.equal(scope.members.length,10);assert.equal(new Set(scope.members.map(m=>m.member)).size,10);for(const member of scope.members)assert.equal(member.expectedSha256BeforeRead,null);for(const name of [rawName,acceptanceName,failureName,'launcher-package-artifact-helper-content-result-01.json','launcher-package-artifact-helper-content-failure-01.json',...scope.members.map(m=>m.outputName)])assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
 guard();phase='controller-run';const actual=spawnSync(process.execPath,['--input-type=module'],{input:source,cwd:work,env:environment,maxBuffer:65536,timeout:70000,killSignal:'SIGKILL'});const stdout=actual.stdout??Buffer.alloc(0),stderr=actual.stderr??Buffer.alloc(0)
 const raw={schema:'official-app-builder-artifact-helper-content-caller-raw/v1',scope:scopePin,controller,syntax,status:actual.status,signal:actual.signal,error:actual.error?errorRecord(actual.error):null,stdoutBytes:stdout.length,stdoutSha256:hash(stdout),stdoutPrefixBase64:stdout.subarray(0,8192).toString('base64'),stdoutPrefixTruncated:stdout.length>8192,stderrBytes:stderr.length,stderrSha256:hash(stderr),stderrPrefixBase64:stderr.subarray(0,8192).toString('base64'),stderrPrefixTruncated:stderr.length>8192,terminal:true,descendantAbsenceIndependentlyCensused:false}
 rawPin=saveNew(rawName,JSON.stringify(raw)+'\n');syncWork()
 if(actual.error)throw actual.error
 assert.equal(actual.status,0);assert.equal(actual.signal,null);assert.equal(stderr.length,0);assert.equal(raw.stdoutPrefixTruncated,false);guard();phase='independent-output-check'
 const emitted=JSON.parse(stdout.toString('utf8'));assert.equal(emitted.artifactCandidateOnly,true);assert.equal(emitted.memberCount,10);const resultPin=emitted.result;assert.equal(resultPin.name,'launcher-package-artifact-helper-content-result-01.json');assert.equal(resultPin.path,join(work,resultPin.name))
 const result=JSON.parse(verify(resultPin,true).content.toString('utf8'));assert.equal(result.schema,'official-app-builder-artifact-helper-content-result/v1');assert.equal(result.head,scope.head);assert.deepEqual(result.scope,scopePin);assert.deepEqual(result.archive,scope.archive);assert.deepEqual(result.priorArtifactAcceptance,scope.priorArtifactAcceptance);assert.deepEqual(result.nameAcceptance,scope.nameAcceptance);assert.equal(result.contentsReadAsOwnTextData,true);assert.equal(result.currentInstalledHelperCorrespondenceVerified,false);assert.equal(result.artifactCandidateOnly,true);assert.equal(result.memberCount,10);assert.equal(result.members.length,10);assert.equal(result.reader.memberCount,10);assert.equal(result.totalReturnedBodyBytes,emitted.totalReturnedBodyBytes);assert.ok(result.totalReturnedBodyBytes<=scope.limits.totalReturnedBodyBytes)
 for(const field of ['archiveHashRechecked','versionProbeReplayed','nameListingReplayed','oldTwentyMemberComparisonReplayed','nativeArchivePathExtraction','wholeArchiveConsumptionMeasured','nativeCompressedReadBytesMeasured','freshArchiveDigestVerification','signedProvenanceVerified','currentInstalledHelperCorrespondenceVerified','packageCodeEvaluated','fullPayloadOrImportClosureEstablished','toolExecutionAdmitted','policyAccepted','physicalClosureAdmitted','copyEligible','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(result[field],false)
 assert.equal(result.elapsedNsSampledBeforeResultWrite, String(result.elapsedNsSampledBeforeResultWrite));assert.ok(/^[0-9]+$/u.test(result.elapsedNsSampledBeforeResultWrite));assert.equal(result.reader.path,scope.reader.path);assert.deepEqual(result.reader.identity,scope.reader.identity);assert.deepEqual(result.reader.argsTemplate,['-xOf','-','--','<exactmember>']);identityAt(scope.archive.path,scope.archive.identity);identityAt(scope.reader.path,scope.reader.identity);const readerMode=BigInt(scope.reader.identity.mode);assert.equal(scope.reader.identity.uid,'0');assert.equal(readerMode&0o170000n,0o100000n);assert.equal(readerMode&0o022n,0n);assert.equal(readerMode&0o7000n,0n);assert.notEqual(readerMode&0o111n,0n)
 const prior=JSON.parse(verify(scope.priorArtifactAcceptance,true).content.toString('utf8'));assert.equal(prior.relativeSelectedMemberCorrespondenceAccepted,true);assert.equal(prior.currentPhysicalToolSourceRead,false);const priorResult=JSON.parse(verify(prior.result,true).content.toString('utf8'));assert.deepEqual(priorResult.reader.identity,scope.reader.identity);assert.equal(priorResult.acquisitions.find(x=>x.package==='app-builder-lib').integrity,scope.previouslyVerifiedArtifactSri)
 const nameAcceptance=JSON.parse(verify(scope.nameAcceptance,true).content.toString('utf8'));assert.equal(nameAcceptance.nativeNameReadAccepted,true);assert.deepEqual(result.nameResult,nameAcceptance.result);assert.deepEqual(result.rawNameInput,nameAcceptance.rawNames);assert.equal(nameAcceptance.returnedNameCount,487);const nameResult=JSON.parse(verify(nameAcceptance.result,true).content.toString('utf8'));assert.deepEqual(nameResult.archive,scope.archive);assert.deepEqual(nameResult.reader.identity,scope.reader.identity);assert.equal(nameResult.returnedNames.length,487);const nameBody=verify(nameAcceptance.rawNames,true).content,nameText=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(nameBody);assert.ok(Buffer.from(nameText,'utf8').equals(nameBody));assert.ok(nameText.endsWith('\n'));const acceptedNames=nameText.slice(0,-1).split('\n');assert.deepEqual(acceptedNames,nameResult.returnedNames);const namesSet=new Set(acceptedNames);assert.equal(namesSet.size,487)
 const roots=result.reader.roots;assert.equal(roots.length,10);assert.equal(new Set(roots.map(root=>root.path)).size,10);const copyPins=[],nativeJoins=[];let total=0
 for(let i=0;i<10;i++){
  const expected=scope.members[i],receipt=result.members[i];assert.equal(receipt.member,expected.member);assert.equal(receipt.memberPresentInAcceptedOwn487Names,true);assert.ok(namesSet.has(expected.member));assert.equal(receipt.outputName,expected.outputName);assert.equal(receipt.output.name,expected.outputName);assert.equal(receipt.output.path,join(work,expected.outputName));assert.deepEqual(receipt.args,['-xOf','-','--',expected.member]);assert.equal(receipt.status,0);assert.equal(receipt.signal,null);assert.equal(receipt.error,null);assert.equal(receipt.sourceFdOpened,true);assert.equal(receipt.sourceFdClosed,true);assert.equal(receipt.sourceIdentityMatched,true);assert.equal(receipt.sourcePinDigestVerifiedByThisRead,false);assert.equal(receipt.stderrBytes,0);assert.equal(receipt.stderrSha256,hash(Buffer.alloc(0)));assert.equal(receipt.contentUtf8Strict,true);assert.equal(receipt.contentUtf8BomPreserved,true);assert.equal(receipt.contentRoundTripExact,true)
  const root=roots[i];assert.equal(root.path,receipt.cwd);assert.equal(dirname(root.path),work);assert.ok(basename(root.path).startsWith(scope.reader.workingDirectoryPrefix));assert.deepEqual(root.identity,receipt.cwdIdentity);assert.equal(receipt.cwdWasFreshAndEmpty,true);identityAt(root.path,root.identity);const st=lstatSync(root.path,{bigint:true});assert.ok(st.isDirectory()&&!st.isSymbolicLink()&&st.uid===BigInt(process.getuid())&&(st.mode&0o777n)===0o700n&&(st.mode&0o022n)===0n&&(st.mode&0o7000n)===0n);assert.deepEqual(readdirSync(root.path),[])
  assert.equal(receipt.output.identity.uid,String(process.getuid()));assert.equal(Number(receipt.output.identity.mode)&0o777,0o600);const body=verify(receipt.output,true).content;assert.ok(body.length>0);assert.ok(body.length<=scope.limits.perMemberStdoutBytes);assert.equal(body.length,receipt.stdoutBytes);assert.equal(body.length,receipt.output.bytes);const bodySha=hash(body);assert.equal(bodySha,receipt.sha256);assert.equal(bodySha,receipt.memberSha256FirstSeal);assert.equal(bodySha,receipt.output.sha256);const text=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(body);assert.ok(Buffer.from(text,'utf8').equals(body));assert.equal(receipt.copyReceipt.bytes,body.length);assert.equal(receipt.copyReceipt.sha256,bodySha);assert.equal(receipt.copyReceipt.sourceClosed,true);assert.equal(receipt.copyReceipt.destinationClosed,true);assert.equal(receipt.copyReceipt.bodyBytesMatched,true);assert.equal(receipt.copyReceipt.fullSevenFieldIdentityVerified,true);total+=body.length;assert.ok(total<=scope.limits.totalReturnedBodyBytes);copyPins.push(receipt.output);nativeJoins.push({member:receipt.member,args:receipt.args,status:receipt.status,signal:receipt.signal,sourceFdOpened:receipt.sourceFdOpened,sourceFdClosed:receipt.sourceFdClosed,sourceIdentityMatched:receipt.sourceIdentityMatched,stdoutBytes:receipt.stdoutBytes,sha256:receipt.sha256,stderrBytes:receipt.stderrBytes,output:receipt.output})
 }
 assert.equal(total,result.totalReturnedBodyBytes);assert.equal(copyPins.length,10);assert.equal(new Set(copyPins.map(p=>p.name)).size,10);assert.equal(new Set(nativeJoins.map(r=>r.member)).size,10)
 guard();identityAt(scope.archive.path,scope.archive.identity);identityAt(scope.reader.path,scope.reader.identity);for(const pin of copyPins)identityAt(pin.path,pin.identity);for(const root of roots){identityAt(root.path,root.identity);assert.deepEqual(readdirSync(root.path),[])}assert.equal(git(['rev-parse','HEAD']).toString('utf8').trim(),scope.head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).length,0);const acceptance={schema:'official-app-builder-artifact-helper-content-caller-acceptance/v1',scope:scopePin,controller,syntax,raw:rawPin,result:resultPin,priorAcceptance:scope.priorArtifactAcceptance,nameAcceptance:scope.nameAcceptance,nameResult:nameAcceptance.result,memberCount:10,totalReturnedBodyBytes:total,memberCopies:copyPins,nativeReceiptsJoined:nativeJoins,independentBodyHashAndFull7Checks:true,strictUtf8RoundTrips:true,archiveReaderAndFreshCwdMetadataChecked:true,archiveBytesReadByCaller:0,nativeReaderReplayedByCaller:false,currentInstalledHelperCorrespondenceVerified:false,artifactCandidateOnly:true,wholeArchiveConsumptionMeasured:false,nativeCompressedReadBytesMeasured:false,freshArchiveDigestVerification:false,signedProvenanceVerified:false,fullPayloadOrImportClosureEstablished:false,toolExecutionAdmitted:false,policyAccepted:false,physicalClosureAdmitted:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
 const pin=saveNew(acceptanceName,JSON.stringify(acceptance)+'\n');syncWork();console.log(JSON.stringify({acceptance:pin,memberCount:10,totalReturnedBodyBytes:total,artifactCandidateOnly:true,currentInstalledHelperCorrespondenceVerified:false}))
}catch(error){const failure={schema:'official-app-builder-artifact-helper-content-caller-failure/v1',phase,scope:scopePin,controller,syntax,raw:rawPin,error:errorRecord(error),partialOutputsPreserved:true,archiveBytesReadByCaller:0,nativeReaderReplayedByCaller:false,artifactCandidateOnly:false,packageExecutionAdmitted:false,wholeGoalComplete:false};let pin;try{pin=saveNew(failureName,JSON.stringify(failure)+'\n');syncWork()}catch(saveError){console.error(JSON.stringify({primary:errorRecord(error),save:errorRecord(saveError)}))}console.log(JSON.stringify({artifactCandidateOnly:false,failure:pin??null,error:errorRecord(error)}));process.exitCode=1}
