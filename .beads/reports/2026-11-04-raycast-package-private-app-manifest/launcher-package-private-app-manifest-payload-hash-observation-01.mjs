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


const p={"scope":{"name":"launcher-package-private-app-manifest-payload-hash-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-private-app-manifest-payload-hash-scope-01.json","bytes":4114,"sha256":"8dcfedd97a51947f9a70a343426e1824023175adaeb72038bcaab4dc37d832ec","identity":{"dev":"16777234","ino":"521969996","uid":"501","mode":"33152","size":"4114","mtimeNs":"1793748573915128247","ctimeNs":"1793748573915128247"}},"authority":{"name":"launcher-package-private-app-manifest-payload-authority-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-private-app-manifest-payload-authority-candidate-01.json","bytes":17121,"sha256":"aa6069554d1382b43694a9b5b9d33074f8e0804e5bdaad3110566be316a7b5ab","identity":{"dev":"16777234","ino":"521969818","uid":"501","mode":"33152","size":"17121","mtimeNs":"1793748271738551793","ctimeNs":"1793748271738551793"}},"shapes":{"name":"launcher-package-private-app-manifest-path-shapes-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-private-app-manifest-path-shapes-01.json","bytes":8798,"sha256":"35c41629e8988c86deb1b693965c31fb099d5b508e2263aaed4185d4d827e6ac","identity":{"dev":"16777234","ino":"521968171","uid":"501","mode":"33152","size":"8798","mtimeNs":"1793747902545892253","ctimeNs":"1793747902545892253"}},"head":"a9579981271207986082141d0fb3dfaef7b04548"};
function check(pin){const f=checkedFile(pin.path,65536);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f}
const scope=JSON.parse(check(p.scope).content),authority=JSON.parse(check(p.authority).content),shapes=JSON.parse(check(p.shapes).content);
assert.equal(scope.rootReadOnlyEvidenceScopeDecision,true);assert.equal(scope.actualPackageOwnerGo,false);assert.deepEqual(scope.authority,p.authority);assert.deepEqual(scope.shapes,p.shapes);
assert.deepEqual(authority.expected.map(row=>row.path),scope.paths);assert.equal(authority.totalExpectedBytes,5242103);assert.equal(scope.exactExpectedTotalBytes,5242103);
assert.equal(git(['rev-parse','HEAD']).toString().trim(),p.head);assert.equal(git(['status','--porcelain=v1','-z']).length,0);
const expectedEnvironment={...scope.explicitEnvIArguments,...scope.onlyObservedRuntimeStartupAllowance};
assert.deepEqual(Object.keys(process.env).sort(),Object.keys(expectedEnvironment).sort());for(const[key,value]of Object.entries(expectedEnvironment))assert.equal(process.env[key],value);
const runtimeIdentity={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'};
assert.equal(realpathSync(process.execPath),process.execPath);assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),runtimeIdentity);
for(const name of ['launcher-package-private-app-manifest-payload-hashes-raw-01.json'])assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'});
const ancestors=shapes.ancestors;assert.deepEqual(ancestors.map(row=>row.path),scope.sourceAncestors);
function guardAncestors(){
 for(const row of ancestors){const stat=lstatSync(row.path,{bigint:true});assert.ok(row.eligibleForShapeLookup&&stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===501n&&(Number(stat.mode)&0o022)===0);assert.deepEqual(full(stat),row.identity);assert.equal(realpathSync(row.path),row.path);}
}
guardAncestors();
const buffer=Buffer.alloc(65536),results=[],errors=[];let totalReadBytes=0;
for(const expected of authority.expected){
 const path=join(repo,expected.path),result={path:expected.path,absolutePath:path,expectedBytes:expected.bytes,expectedSha256:expected.sha256,expectedMode:expected.mode,authorityKind:expected.authorityKind,readBytes:0,eofComplete:false,sha256:null,hashMatchesExpected:false,sourceClosed:false,pathAndDescriptorChecksPassed:false};
 let fd;const fileErrors=[];const digest=createHash('sha256');
 function guardPath(){
  guardAncestors();assert.equal(path,repo+'/'+expected.path);assert.equal(realpathSync(path),path);
  const stat=lstatSync(path,{bigint:true});assert.ok(stat.isFile()&&!stat.isSymbolicLink());assert.equal(stat.uid,501n);assert.equal(stat.nlink,1n);assert.deepEqual(full(stat),expected.observedShapeIdentity);assert.equal(stat.size,BigInt(expected.bytes));assert.equal(Number(stat.mode),expected.mode);
  return full(stat);
 }
 function guardDescriptor(){
  const stat=fstatSync(fd,{bigint:true});assert.ok(stat.isFile());assert.equal(stat.uid,501n);assert.equal(stat.nlink,1n);assert.deepEqual(full(stat),expected.observedShapeIdentity);return full(stat);
 }
 try{
  result.before=guardPath();fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);guardDescriptor();guardPath();
  while(result.readBytes<=expected.bytes){
   guardPath();guardDescriptor();const available=Math.min(buffer.length,expected.bytes+1-result.readBytes);assert.ok(available>0);
   const count=readSync(fd,buffer,0,available,null);assert.ok(Number.isSafeInteger(count)&&count>=0&&count<=available);
   if(count===0){result.eofComplete=true;break;}
   result.readBytes+=count;totalReadBytes+=count;digest.update(buffer.subarray(0,count));
   if(result.readBytes>expected.bytes)break;
  }
  result.sha256=digest.digest('hex');result.hashMatchesExpected=result.sha256===expected.sha256;
  guardDescriptor();result.after=guardPath();result.pathAndDescriptorChecksPassed=true;
 }catch(error){fileErrors.push({name:error.name,message:error.message,stack:error.stack??null});}
 finally{
  if(fd!==undefined){try{closeSync(fd);result.sourceClosed=true;}catch(error){fileErrors.push({name:error.name,message:error.message,stack:error.stack??null});}fd=undefined;}
 }
 if(fileErrors.length===0){try{result.afterClose=guardPath();}catch(error){fileErrors.push({name:error.name,message:error.message,stack:error.stack??null});}}
 result.errors=fileErrors;results.push(result);
 if(fileErrors.length||!result.hashMatchesExpected||!result.eofComplete||result.readBytes!==expected.bytes){errors.push({path:expected.path,guardErrors:fileErrors,hashMatchesExpected:result.hashMatchesExpected,eofComplete:result.eofComplete,readBytes:result.readBytes,expectedBytes:expected.bytes});break;}
}
try{guardAncestors();check(p.scope);check(p.authority);check(p.shapes);assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),runtimeIdentity);assert.equal(git(['rev-parse','HEAD']).toString().trim(),p.head);assert.equal(git(['status','--porcelain=v1','-z']).length,0);}catch(error){errors.push({phase:'final-input-and-source-guards',name:error.name,message:error.message,stack:error.stack??null});}
const rawData={schema:'private-app-manifest-payload-hashes-raw/v1',head:p.head,inputs:p,results,errors,totalReadBytes,expectedTotalBytes:5242103,expectedFileCount:10,completedFileCount:results.length,oneReusedPayloadBufferBytes:65536,wholePayloadBodiesRetained:false,bodySourceTextParsedPrintedOrExecuted:false,sourceDataHashesOnly:true,noCurrentNodeModulesOrOldOwnersQueried:true,directoryEntriesEnumerated:false,noProducerOrFinishedTestsReplayed:true,normalRetainedFileCap:65536,explicitEnvIArguments:scope.explicitEnvIArguments,observedRuntimeEnvironmentKeys:Object.keys(process.env).sort(),observedStartupAllowance:scope.onlyObservedRuntimeStartupAllowance,runtimeIdentityChecked:true,runtimeBodyNotRehashedForThisObservation:true,rawSavedBeforeFinalOutcomeAndHashAssertions:true,callerTerminalPending:true,finiteTenFileObservationOnly:true,sourcePayloadProvenanceAttested:false,sourceProjectionAdmitted:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false};
const raw=saveNew('launcher-package-private-app-manifest-payload-hashes-raw-01.json',JSON.stringify(rawData,null,2)+'\n');console.log(JSON.stringify({raw}));
assert.equal(errors.length,0);assert.equal(results.length,10);assert.equal(totalReadBytes,5242103);
for(const result of results){assert.equal(result.errors.length,0);assert.equal(result.readBytes,result.expectedBytes);assert.equal(result.eofComplete,true);assert.equal(result.sha256,result.expectedSha256);assert.equal(result.hashMatchesExpected,true);assert.equal(result.sourceClosed,true);assert.equal(result.pathAndDescriptorChecksPassed,true);}
assert.deepEqual(JSON.parse(check(raw).content),rawData);
console.log(JSON.stringify({files:10,bytes:totalReadBytes,allTenExpectedHashesMatched:true,allSourceDescriptorsClosed:true,rawSavedBeforeFinalAssertions:true,sourceSpent:true,actualPackageOwnerGo:false,wholeGoalComplete:false}));
