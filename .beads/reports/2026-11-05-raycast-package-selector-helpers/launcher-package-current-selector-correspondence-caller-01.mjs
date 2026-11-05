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



const rawName='launcher-package-current-selector-correspondence-caller-raw-01.json',acceptanceName='launcher-package-current-selector-correspondence-caller-acceptance-01.json',failureName='launcher-package-current-selector-correspondence-caller-failure-01.json';
const childEnvironment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'};
const fixedNodeIdentity={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'};
function read(pin){assert.deepEqual(full(lstatSync(pin.path,{bigint:true})),pin.identity);const f=checkedFile(pin.path,65536,true);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f}
function metadata(pin){assert.equal(realpathSync(pin.path),pin.path);const st=lstatSync(pin.path,{bigint:true});assert.ok(st.isFile()&&!st.isSymbolicLink()&&st.uid===BigInt(process.getuid())&&st.nlink===1n&&(st.mode&0o022n)===0n);assert.deepEqual(full(st),pin.identity);assert.equal(st.size,BigInt(pin.bytes))}
function controls(){assert.deepEqual({...process.env},childEnvironment);assert.equal(realpathSync(process.execPath),process.execPath);assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),fixedNodeIdentity);assert.deepEqual(folderIdentity(),bootstrapFolder);for(const pin of Object.values(cfg))metadata(pin)}
function repositoryGuard(){assert.equal(git(['rev-parse','HEAD']).toString('utf8').trim(),'6410a41bef04ed5e350e532850cd953022d13257');assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0)}
function syncWork(){const id=full(lstatSync(work,{bigint:true})),fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[];try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),id);fsyncSync(fd);assert.deepEqual(full(fstatSync(fd,{bigint:true})),id)}catch(error){errors.push(error)}try{closeSync(fd)}catch(error){errors.push(error)}if(errors.length)throw new AggregateError(errors,'Own directory sync/close failed');assert.deepEqual(full(lstatSync(work,{bigint:true})),id);assert.deepEqual(folderIdentity(),bootstrapFolder)}
let phase='caller-preflight',rawPin,resultPin;
try{
 controls();const scope=JSON.parse(read(cfg.scope).content.toString('utf8')),syntax=JSON.parse(read(cfg.syntax).content.toString('utf8')),controller=read(cfg.controller);
 assert.deepEqual(syntax.source,cfg.controller);assert.equal(syntax.status,0);assert.equal(syntax.signal,null);assert.equal(syntax.stdout,'');assert.equal(syntax.stderr,'');assert.equal(syntax.syntaxOnly,true);assert.equal(syntax.evaluated,false);
 assert.equal(scope.schema,'current-app-builder-selector-artifact-correspondence-scope/v1');
 const policy=JSON.parse(read(cfg.review).content.toString('utf8'));assert.equal(policy.schema,'selector-current-helper-launch-review/v1');assert.deepEqual(policy.scope,cfg.scope);assert.deepEqual(policy.controller,cfg.controller);assert.deepEqual(policy.controllerSyntax,cfg.syntax);read(policy.caller);assert.deepEqual(policy.reviewReferences,['code simplification','security and hardening','performance optimization']);assert.equal(policy.currentMaterialFindings,0);assert.equal(policy.rootLiteralReviewPassed,true);assert.equal(policy.independentStrongAllThreePassed,true);assert.equal(policy.twoCurrentHelpersObservationGo,true);assert.equal(policy.actualPackageOwnerGo,false)
assert.equal(scope.members.length,2);assert.equal(scope.knownDirectories.length,8);assert.equal(scope.newNeededDirectories.length,0);
 for(const label of['stdout','stderr'])for(let index=0;index<5;index++)assert.throws(()=>lstatSync(join(work,'launcher-package-current-selector-native-'+label+'-'+String(index).padStart(2,'0')+'.json')),{code:'ENOENT'});for(const name of [rawName,acceptanceName,failureName,scope.outputs.result,scope.outputs.failure]){assert.equal(basename(name),name);assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})}
 const acceptedCopies=[];
 for(const p of scope.artifactAcceptances){const a=JSON.parse(read(p).content.toString('utf8'));assert.equal(a.independentBodyHashAndFull7Checks,true);acceptedCopies.push(...a.memberCopies)}
 assert.equal(acceptedCopies.length,2);for(let i=0;i<2;i++)assert.deepEqual(scope.members[i].artifactOwnCopy,acceptedCopies[i]);
 repositoryGuard();controls();phase='source-child';
 const {spawnSync}=await import('node:child_process');
 const actual=spawnSync(process.execPath,['--input-type=module'],{input:'const cfg='+JSON.stringify({review:cfg.review})+';\n'+controller.content.toString('utf8'),cwd:repo,env:childEnvironment,maxBuffer:65536,timeout:30000});
 const directChildTerminal=actual.error===undefined&&actual.status!==null&&actual.signal===null
 function keep(buffer,label){const all=buffer??Buffer.alloc(0),kept=all.subarray(0,65536),pins=[];assert.ok(Buffer.isBuffer(all))
  for(let offset=0,index=0;offset<kept.length||index===0;offset+=16000,index++){assert.ok(index<5);const bytes=kept.subarray(offset,Math.min(offset+16000,kept.length));pins.push(saveNew('launcher-package-current-selector-native-'+label+'-'+String(index).padStart(2,'0')+'.json',JSON.stringify({schema:'current-selector-native-chunk/v1',stream:label,offset,bytes:bytes.length,sha256:hash(bytes),data:bytes.toString('base64')})+'\n'))}
  return{bytes:all.length,sha256:hash(all),retainedBytes:kept.length,pins,completeNativeBytesRetained:directChildTerminal&&kept.length===all.length}
 }
 const stdout=keep(actual.stdout,'stdout'),stderr=keep(actual.stderr,'stderr'),raw={status:actual.status,signal:actual.signal,error:actual.error?{name:String(actual.error.name).slice(0,80),message:String(actual.error.message).slice(0,600),code:String(actual.error.code??'').slice(0,80)}:null,stdout,stderr,terminal:directChildTerminal,childSource:cfg.controller,descendantQuiescenceIndependentlyAttested:false}
 rawPin=saveNew(rawName,JSON.stringify(raw)+'\n');
 assert.equal(actual.error,undefined);assert.equal(actual.status,0);assert.equal(actual.signal,null);assert.equal(stderr.bytes,0);assert.equal(stdout.completeNativeBytesRetained,true);assert.equal(stderr.completeNativeBytesRetained,true);controls();
 const returned=JSON.parse(new TextDecoder('utf8',{fatal:true,ignoreBOM:true}).decode(actual.stdout));assert.equal(returned.sourceComplete,true);assert.equal(returned.files,2);assert.equal(returned.bodyBytes,15791);
 assert.equal(returned.currentHelperCorrespondenceAccepted,true);assert.equal(returned.toolExecutionAdmitted,false);assert.equal(returned.wholeGoalComplete,false);
 resultPin=returned.result;assert.equal(resultPin.path,join(work,scope.outputs.result));assert.equal(resultPin.name,scope.outputs.result);assert.equal(Number(resultPin.identity.mode)&0o777,0o600);
 phase='own-result-join';
 const result=JSON.parse(read(resultPin).content.toString('utf8'));
 assert.equal(result.schema,'current-app-builder-selector-artifact-correspondence-result/v1');assert.deepEqual(result.scope,cfg.scope);assert.equal(result.head,scope.head);assert.deepEqual(result.reader,scope.reader);
 assert.equal(result.rows.length,2);assert.equal(result.metadataCapturedForAllLeavesBeforeAnyBody,true);assert.equal(result.directories.length,8);
 assert.equal(new Set(result.directories.map(d=>d.path)).size,8);
 assert.deepEqual(result.directories.slice(0,8),scope.knownDirectories.map(d=>({...d,previouslyKnown:true})));
 assert.deepEqual(result.directories.slice(8).map(d=>d.path),scope.newNeededDirectories);
 for(const d of result.directories.slice(8)){assert.equal(d.previouslyKnown,false);assert.equal(d.identity.uid,'501');assert.equal(BigInt(d.identity.mode)&0o170000n,0o040000n);assert.equal(BigInt(d.identity.mode)&0o022n,0n)}
 assert.deepEqual(result.knownManifestMetadataOnly,scope.knownManifestMetadataOnly);
 let bytes=0,readCalls=0;const currentSources=[];
 for(let i=0;i<2;i++){
   const row=result.rows[i],m=scope.members[i],r=row.coreReceipt;
   assert.equal(row.member,m.member);assert.equal(row.artifactOwnCopyIndex,i);assert.equal(row.relativeWholeRangeExpectedSha256Matched,true);
   assert.equal(row.sourcePin.path,m.path);assert.equal(row.sourcePin.bytes,m.bytes);assert.equal(row.sourcePin.sha256,m.sha256);
   assert.equal(row.sourcePin.identity.size,String(m.bytes));assert.equal(row.sourcePin.identity.uid,'501');
   assert.equal(BigInt(row.sourcePin.identity.mode)&0o170000n,0o100000n);assert.equal(BigInt(row.sourcePin.identity.mode)&0o022n,0n);
   assert.deepEqual(r.range,{start:0,endExclusive:m.bytes,bytes:m.bytes,mode:'streamed-hash',chunkBytes:65536});
   assert.equal(r.content,null);assert.equal(r.bytes,m.bytes);assert.equal(r.sha256,m.sha256);assert.equal(r.sourceClosed,true);assert.equal(r.sourceIdentityMatched,true);
   assert.equal(r.expectedSpanDigestMatched,true);assert.equal(r.sourcePinDigestVerifiedByThisRead,false);
   assert.ok(Number.isSafeInteger(r.readCalls)&&r.readCalls>=1);assert.ok(Number.isSafeInteger(r.guardCalls)&&r.guardCalls>=5);
   const artifact=read(m.artifactOwnCopy);assert.equal(artifact.bytes,r.bytes);assert.equal(artifact.sha256,r.sha256);
   bytes+=r.bytes;readCalls+=r.readCalls;currentSources.push({member:m.member,sourcePin:row.sourcePin,artifactOwnCopy:m.artifactOwnCopy});
 }
 assert.equal(bytes,15791);assert.equal(result.sourceBodyBytes,bytes);assert.equal(result.sourceReadCalls,readCalls);assert.equal(result.successfulClosedCoreCalls,2);
 assert.equal(result.relativeCurrentHelperArtifactCorrespondenceVerified,true);assert.equal(result.sourcePinDigestVerifiedByThisRead,false);
 assert.match(result.sourceElapsedNsBeforeResultWrite,/^[0-9]+$/);assert.ok(BigInt(result.sourceElapsedNsBeforeResultWrite)<20000000000n);
 for(const key of ['physicalPostReadVerified','sourceCodeEvaluated','archiveReaderInvoked','networkInvoked','provenanceSignaturesVerified','completeRuntimeImportClosureEstablished','fullToolPayloadCorrespondenceVerified','policyAccepted','toolExecutionAdmitted','physicalClosureAdmitted','copyEligible','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(result[key],false,key);
 assert.equal(result.old20BodyQueries,0);controls();repositoryGuard();
 for(const m of scope.members)metadata(m.artifactOwnCopy);for(const p of scope.artifactAcceptances)metadata(p);metadata(resultPin);metadata(rawPin);
 const acceptance={schema:'current-app-builder-selector-artifact-correspondence-caller-acceptance/v1',scope:cfg.scope,controller:cfg.controller,syntax:cfg.syntax,raw:rawPin,result:resultPin,head:scope.head,
   fileCount:2,totalCurrentSourceBodyBytes:bytes,totalSourceReadCalls:readCalls,successfulClosedCoreCalls:2,currentSources,
   sourceAllMetadataBeforeBodies:true,fullBoundedNativeStreamsSavedBeforeSemanticAssertions:true,independentOwnArtifactBodyHashesAndFull7Checks:true,independentOwnMetadataJoins:true,
   relativeCurrentHelperArtifactCorrespondenceVerified:true,genericCoreSourcePinDigestVerifiedByThisRead:false,
   physicalSourceQueriesByCaller:0,physicalPostReadVerified:false,archiveReaderInvokedByCaller:false,sourceCodeEvaluated:false,
   provenanceSignaturesVerified:false,fullToolPayloadCorrespondenceVerified:false,completeRuntimeImportClosureEstablished:false,policyAccepted:false,toolExecutionAdmitted:false,physicalClosureAdmitted:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false};
 const pin=saveNew(acceptanceName,JSON.stringify(acceptance)+'\n');syncWork();controls();repositoryGuard();metadata(resultPin);metadata(rawPin);metadata(pin);for(const m of scope.members)metadata(m.artifactOwnCopy);
 console.log(JSON.stringify({acceptance:pin,result:resultPin,raw:rawPin,relativeCurrentHelperArtifactCorrespondenceVerified:true,toolExecutionAdmitted:false,wholeGoalComplete:false}));
}catch(error){
 const pin=saveNew(failureName,JSON.stringify({schema:'current-app-builder-selector-artifact-correspondence-caller-failure/v1',phase,scope:cfg.scope,controller:cfg.controller,raw:rawPin??null,result:resultPin??null,error:{name:String(error?.name??'Error').slice(0,80),message:String(error?.message??error).slice(0,600),code:String(error?.code??'').slice(0,80)},noPhysicalSourceRequery:true,toolExecutionAdmitted:false,wholeGoalComplete:false})+'\n');
 syncWork();console.log(JSON.stringify({failure:pin,phase}));process.exitCode=1;
}
