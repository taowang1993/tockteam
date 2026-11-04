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



const cfg={"scope":{"name":"launcher-package-current-helper-correspondence-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-helper-correspondence-scope-01.json","bytes":39958,"sha256":"9861bbebe22b912785c0b4dc1bfe01f1f05246f54f516d333f3cc1106353990b","identity":{"dev":"16777234","ino":"522059317","uid":"501","mode":"33152","size":"39958","mtimeNs":"1793827272492971779","ctimeNs":"1793827272492971779"}},"controller":{"name":"launcher-package-current-helper-correspondence-controller-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-helper-correspondence-controller-01.mjs","bytes":17319,"sha256":"d90a67a65f4c4823116eed95d0818c24619e5606ddf2659b997fb322679e9e5f","identity":{"dev":"16777234","ino":"522059338","uid":"501","mode":"33152","size":"17319","mtimeNs":"1793827328428731830","ctimeNs":"1793827328428731830"}},"syntax":{"name":"launcher-package-current-helper-correspondence-controller-syntax-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-current-helper-correspondence-controller-syntax-01.json","bytes":550,"sha256":"56f90519c3d4e73c8d5da0128e60acaea8d82f3227643f24df9b232f53751fd4","identity":{"dev":"16777234","ino":"522059339","uid":"501","mode":"33152","size":"550","mtimeNs":"1793827328433627143","ctimeNs":"1793827328433627143"}}};
const rawName='launcher-package-current-helper-correspondence-caller-raw-01.json',acceptanceName='launcher-package-current-helper-correspondence-caller-acceptance-01.json',failureName='launcher-package-current-helper-correspondence-caller-failure-01.json';
const childEnvironment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'};
const fixedNodeIdentity={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'};
function read(pin){assert.deepEqual(full(lstatSync(pin.path,{bigint:true})),pin.identity);const f=checkedFile(pin.path,65536,true);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f}
function metadata(pin){assert.equal(realpathSync(pin.path),pin.path);const st=lstatSync(pin.path,{bigint:true});assert.ok(st.isFile()&&!st.isSymbolicLink()&&st.uid===BigInt(process.getuid())&&st.nlink===1n&&(st.mode&0o022n)===0n);assert.deepEqual(full(st),pin.identity);assert.equal(st.size,BigInt(pin.bytes))}
function controls(){assert.deepEqual({...process.env},childEnvironment);assert.equal(realpathSync(process.execPath),process.execPath);assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),fixedNodeIdentity);assert.deepEqual(folderIdentity(),bootstrapFolder);for(const pin of Object.values(cfg))metadata(pin)}
function repositoryGuard(){assert.equal(git(['rev-parse','HEAD']).toString('utf8').trim(),'f282d0f21271e4ab27707ecbc091cb8dc20631f6');assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0)}
function syncWork(){const id=full(lstatSync(work,{bigint:true})),fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[];try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),id);fsyncSync(fd);assert.deepEqual(full(fstatSync(fd,{bigint:true})),id)}catch(error){errors.push(error)}try{closeSync(fd)}catch(error){errors.push(error)}if(errors.length)throw new AggregateError(errors,'Own directory sync/close failed');assert.deepEqual(full(lstatSync(work,{bigint:true})),id);assert.deepEqual(folderIdentity(),bootstrapFolder)}
let phase='caller-preflight',rawPin,resultPin;
try{
 controls();const scope=JSON.parse(read(cfg.scope).content.toString('utf8')),syntax=JSON.parse(read(cfg.syntax).content.toString('utf8')),controller=read(cfg.controller);
 assert.deepEqual(syntax.source,cfg.controller);assert.equal(syntax.status,0);assert.equal(syntax.signal,null);assert.equal(syntax.stdout,'');assert.equal(syntax.stderr,'');assert.equal(syntax.syntaxOnly,true);assert.equal(syntax.sourceNotEvaluated,true);
 assert.equal(scope.schema,'current-app-builder-helper-artifact-correspondence-scope/v1');assert.equal(scope.members.length,25);assert.equal(scope.knownDirectories.length,9);assert.equal(scope.newNeededDirectories.length,2);
 for(const name of [rawName,acceptanceName,failureName,scope.outputs.result,scope.outputs.failure]){assert.equal(basename(name),name);assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})}
 const acceptedCopies=[];
 for(const p of scope.artifactAcceptances){const a=JSON.parse(read(p).content.toString('utf8'));assert.equal(a.independentBodyHashAndFull7Checks,true);acceptedCopies.push(...a.memberCopies)}
 assert.equal(acceptedCopies.length,25);for(let i=0;i<25;i++)assert.deepEqual(scope.members[i].artifactOwnCopy,acceptedCopies[i]);
 repositoryGuard();controls();phase='source-child';
 const {spawnSync}=await import('node:child_process');
 const actual=spawnSync(process.execPath,['--input-type=module'],{input:controller.content,cwd:repo,env:childEnvironment,maxBuffer:65536,timeout:30000});
 const raw={status:actual.status,signal:actual.signal,error:actual.error?{name:actual.error.name,message:actual.error.message,code:actual.error.code??null}:null,stdout:actual.stdout?.toString('utf8')??'',stderr:actual.stderr?.toString('utf8')??'',terminal:true,childSource:cfg.controller};
 rawPin=saveNew(rawName,JSON.stringify(raw)+'\n');
 assert.equal(actual.error,undefined);assert.equal(actual.status,0);assert.equal(actual.signal,null);assert.equal(raw.stderr,'');controls();
 const returned=JSON.parse(raw.stdout);assert.equal(returned.sourceComplete,true);assert.equal(returned.files,25);assert.equal(returned.bodyBytes,222569);
 assert.equal(returned.currentHelperCorrespondenceAccepted,true);assert.equal(returned.toolExecutionAdmitted,false);assert.equal(returned.wholeGoalComplete,false);
 resultPin=returned.result;assert.equal(resultPin.path,join(work,scope.outputs.result));assert.equal(resultPin.name,scope.outputs.result);assert.equal(Number(resultPin.identity.mode)&0o777,0o600);
 phase='own-result-join';
 const result=JSON.parse(read(resultPin).content.toString('utf8'));
 assert.equal(result.schema,'current-app-builder-helper-artifact-correspondence-result/v1');assert.deepEqual(result.scope,cfg.scope);assert.equal(result.head,scope.head);assert.deepEqual(result.reader,scope.reader);
 assert.equal(result.rows.length,25);assert.equal(result.metadataCapturedForAllLeavesBeforeAnyBody,true);assert.equal(result.directories.length,11);
 assert.equal(new Set(result.directories.map(d=>d.path)).size,11);
 assert.deepEqual(result.directories.slice(0,9),scope.knownDirectories.map(d=>({...d,previouslyKnown:true})));
 assert.deepEqual(result.directories.slice(9).map(d=>d.path),scope.newNeededDirectories);
 for(const d of result.directories.slice(9)){assert.equal(d.previouslyKnown,false);assert.equal(d.identity.uid,'501');assert.equal(BigInt(d.identity.mode)&0o170000n,0o040000n);assert.equal(BigInt(d.identity.mode)&0o022n,0n)}
 assert.deepEqual(result.knownManifestMetadataOnly,scope.knownManifestMetadataOnly);
 let bytes=0,readCalls=0;const currentSources=[];
 for(let i=0;i<25;i++){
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
 assert.equal(bytes,222569);assert.equal(result.sourceBodyBytes,bytes);assert.equal(result.sourceReadCalls,readCalls);assert.equal(result.successfulClosedCoreCalls,25);
 assert.equal(result.relativeCurrentHelperArtifactCorrespondenceVerified,true);assert.equal(result.sourcePinDigestVerifiedByThisRead,false);
 assert.match(result.sourceElapsedNsBeforeResultWrite,/^[0-9]+$/);assert.ok(BigInt(result.sourceElapsedNsBeforeResultWrite)<20000000000n);
 for(const key of ['physicalPostReadVerified','sourceCodeEvaluated','archiveReaderInvoked','networkInvoked','provenanceSignaturesVerified','completeRuntimeImportClosureEstablished','fullToolPayloadCorrespondenceVerified','policyAccepted','toolExecutionAdmitted','physicalClosureAdmitted','copyEligible','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(result[key],false,key);
 assert.equal(result.old20BodyQueries,0);controls();repositoryGuard();
 for(const m of scope.members)metadata(m.artifactOwnCopy);for(const p of scope.artifactAcceptances)metadata(p);metadata(resultPin);metadata(rawPin);
 const acceptance={schema:'current-app-builder-helper-artifact-correspondence-caller-acceptance/v1',scope:cfg.scope,controller:cfg.controller,syntax:cfg.syntax,raw:rawPin,result:resultPin,head:scope.head,
   fileCount:25,totalCurrentSourceBodyBytes:bytes,totalSourceReadCalls:readCalls,successfulClosedCoreCalls:25,currentSources,
   sourceAllMetadataBeforeBodies:true,independentOwnArtifactBodyHashesAndFull7Checks:true,independentOwnMetadataJoins:true,
   relativeCurrentHelperArtifactCorrespondenceVerified:true,genericCoreSourcePinDigestVerifiedByThisRead:false,
   physicalSourceQueriesByCaller:0,physicalPostReadVerified:false,archiveReaderInvokedByCaller:false,sourceCodeEvaluated:false,
   provenanceSignaturesVerified:false,fullToolPayloadCorrespondenceVerified:false,completeRuntimeImportClosureEstablished:false,policyAccepted:false,toolExecutionAdmitted:false,physicalClosureAdmitted:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false};
 const pin=saveNew(acceptanceName,JSON.stringify(acceptance)+'\n');syncWork();controls();repositoryGuard();metadata(resultPin);metadata(rawPin);metadata(pin);for(const m of scope.members)metadata(m.artifactOwnCopy);
 console.log(JSON.stringify({acceptance:pin,result:resultPin,raw:rawPin,relativeCurrentHelperArtifactCorrespondenceVerified:true,toolExecutionAdmitted:false,wholeGoalComplete:false}));
}catch(error){
 const pin=saveNew(failureName,JSON.stringify({schema:'current-app-builder-helper-artifact-correspondence-caller-failure/v1',phase,scope:cfg.scope,controller:cfg.controller,raw:rawPin??null,result:resultPin??null,error:{name:String(error?.name??'Error').slice(0,80),message:String(error?.message??error).slice(0,600),code:error?.code??null},noPhysicalSourceRequery:true,toolExecutionAdmitted:false,wholeGoalComplete:false})+'\n');
 syncWork();console.log(JSON.stringify({failure:pin,phase}));process.exitCode=1;
}
