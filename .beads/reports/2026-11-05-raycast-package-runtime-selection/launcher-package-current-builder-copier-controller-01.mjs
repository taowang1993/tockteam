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



const started=process.hrtime.bigint(),environment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'};
const nodeId={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'};
let phase='own-preflight',scope,readerPin,dirs=[],leaves=[],rows=[],bodyBytes=0,sourceComplete=false,attempts=0,writtenBytes=0;
const resultName='launcher-package-current-builder-copier-result-01.json',failureName='launcher-package-current-builder-copier-failure-01.json';
function deadline(){assert.ok(process.hrtime.bigint()-started<20000000000n,'Source acceptance deadline exceeded')}
function own(p){deadline();const f=checkedFile(p.path,65536);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);deadline();return f}
function fileMeta(p){assert.equal(realpathSync(p.path),p.path);const st=lstatSync(p.path,{bigint:true});assert.ok(st.isFile()&&!st.isSymbolicLink()&&st.uid===BigInt(process.getuid())&&st.nlink===1n&&(st.mode&0o022n)===0n);assert.deepEqual(full(st),p.identity);assert.equal(st.size,BigInt(p.bytes))}
function dirMeta(p){assert.equal(realpathSync(p.path),p.path);const st=lstatSync(p.path,{bigint:true});assert.ok(st.isDirectory()&&!st.isSymbolicLink()&&st.uid===BigInt(process.getuid())&&(st.mode&0o022n)===0n);assert.deepEqual(full(st),p.identity)}
function controls(){deadline();assert.deepEqual({...process.env},environment);assert.equal(process.arch,'arm64');assert.equal(realpathSync(process.execPath),process.execPath);assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),nodeId);assert.deepEqual(folderIdentity(),bootstrapFolder);fileMeta(cfg.scope);fileMeta({path:helperPath,bytes:12476,identity:helperIdentity});if(readerPin)fileMeta(readerPin)}
function guard(){controls();for(const d of dirs)dirMeta(d);for(const l of leaves)fileMeta(l.sourcePin);deadline();return true}
function remaining(){deadline();return Math.max(1,Math.min(20000,Number((20000000000n-(process.hrtime.bigint()-started))/1000000n)))}
function repoGuard(){controls();for(const args of [['rev-parse','HEAD'],['status','--porcelain=v1','-z','--untracked-files=all']]){checkGitConfig();const b=execFileSync('/usr/bin/git',[...gitBase,...args],{cwd:repo,env:gitEnvironment,timeout:remaining(),maxBuffer:65536});checkGitConfig();if(args[0]==='rev-parse')assert.equal(b.toString().trim(),scope.head);else assert.equal(b.length,0)}deadline()}
function syncWork(){const id=full(lstatSync(work,{bigint:true})),fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),es=[];try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),id);fsyncSync(fd)}catch(e){es.push(e)}try{closeSync(fd)}catch(e){es.push(e)}if(es.length)throw new AggregateError(es,'OWN WORK sync failed');assert.deepEqual(full(lstatSync(work,{bigint:true})),id);assert.deepEqual(folderIdentity(),bootstrapFolder)}
function saveBounded(name,content){const n=Buffer.byteLength(content);if(name===resultName||name===failureName)assert.ok(n<=32768);attempts++;writtenBytes+=n;assert.ok(attempts<=5&&writtenBytes<=262144);return saveNew(name,content)}
function describe(e,depth=0){const r={name:String(e?.name??'Error').slice(0,80),message:String(e?.message??e).slice(0,600),code:String(e?.code??'').slice(0,80)};if(depth<1&&Array.isArray(e?.errors))r.errors=e.errors.slice(0,2).map(x=>describe(x,1));return r}
try{
 controls();scope=JSON.parse(own(cfg.scope).content);assert.equal(scope.schema,'current-builder-copier-source-scope/v1');assert.equal(scope.head,cfg.expectedParent);
 assert.equal(scope.packageName,'builder-util');assert.equal(scope.version,'26.15.3');assert.equal(scope.members.length,3);
 assert.deepEqual(scope.members.map(m=>m.relativePath),['package.json','out/fs.js','out/util.js']);assert.equal(scope.knownTopParents.length,3);assert.equal(scope.newNeededParents.length,3);
 assert.equal(scope.limits.perFile,65536);assert.equal(scope.limits.sourceBodyBytes,196608);assert.equal(scope.limits.globalDeadlineMs,20000);assert.equal(scope.limits.chunkBytes,65536);
 const selected=JSON.parse(own(scope.rootSelection).content),coverage=selected.coverage.find(r=>r[0]===87);assert.ok(coverage);assert.equal(coverage[2],'builder-util');assert.equal(coverage[3],scope.version);
 assert.equal(scope.packageRoot.path,join(repo,'node_modules/.pnpm',coverage[1]));assert.deepEqual(scope.packageRoot.identity,Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map((k,i)=>[k,coverage[8][i]])));
 assert.equal(scope.manifest.path,join(scope.packageRoot.path,'package.json'));assert.equal(scope.manifest.bytes,coverage[9]);assert.equal(scope.manifest.sha256,coverage[10]);assert.deepEqual(scope.manifest.identity,Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map((k,i)=>[k,coverage[11][i]])));
 const policy=JSON.parse(own(cfg.review).content);assert.equal(policy.schema,'current-builder-copier-launch-review/v1');assert.deepEqual(policy.scope,cfg.scope);assert.deepEqual(policy.controller,cfg.controller);assert.deepEqual(policy.caller,cfg.caller);assert.deepEqual(policy.reviewReferences,['code simplification','security and hardening','performance optimization']);assert.equal(policy.materialFindings,0);assert.equal(policy.rootAllThreePassed,true);assert.equal(policy.independentAllThreePassed,true);assert.equal(policy.threeInertSourceReadsGo,true);assert.equal(policy.actualPackageOwnerGo,false);
 own(cfg.controller);own(cfg.caller);
 for(const name of [resultName,failureName,...scope.members.map(m=>m.copyName)]){assert.equal(basename(name),name);assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})}
 assert.equal(new Set(scope.members.map(m=>m.copyName)).size,3);
 readerPin=scope.reader;assert.equal(readerPin.bytes,7788);assert.equal(readerPin.sha256,'0e9c4bdb1f688a238d7cb5b77e41341d28974e388b84cc027bb37a358f3fa23a');own(readerPin);const {readPinnedFileSpan}=await import(pathToFileURL(readerPin.path).href);own(readerPin);
 repoGuard();phase='parent-metadata';
 dirs=scope.knownTopParents.map(p=>({...p,previouslyKnown:true}));guard();
 const root=scope.packageRoot.path;
 assert.deepEqual(dirs.map(d=>d.path),[repo,join(repo,'node_modules'),join(repo,'node_modules/.pnpm')]);
 assert.deepEqual(scope.newNeededParents,[dirname(dirname(root)),dirname(root),join(root,'out')]);
 const steps=[{path:dirname(dirname(root)),known:false},{path:dirname(root),known:false},{...scope.packageRoot,known:true},{path:join(root,'out'),known:false}];
 for(const step of steps){guard();assert.ok(dirs.some(d=>d.path===dirname(step.path)));assert.equal(realpathSync(step.path),step.path);const st=lstatSync(step.path,{bigint:true});assert.ok(st.isDirectory()&&!st.isSymbolicLink()&&st.uid===BigInt(process.getuid())&&(st.mode&0o022n)===0n);const id=full(st);for(const s of Object.values(id))assert.ok(s.length<=64);if(step.known)assert.deepEqual(id,step.identity);dirs.push({path:step.path,identity:Object.freeze(id),previouslyKnown:step.known});guard()}
 phase='all-leaf-metadata-before-any-body';
 for(const m of scope.members){guard();const path=join(root,m.relativePath);assert.ok(dirs.some(d=>d.path===dirname(path)));assert.equal(realpathSync(path),path);const st=lstatSync(path,{bigint:true});assert.ok(st.isFile()&&!st.isSymbolicLink()&&st.uid===BigInt(process.getuid())&&st.nlink===1n&&(st.mode&0o022n)===0n);assert.ok(st.size>0n&&st.size<=65536n);const id=full(st);for(const s of Object.values(id))assert.ok(s.length<=64);if(m.previouslyKnownManifest){assert.equal(path,scope.manifest.path);assert.deepEqual(id,scope.manifest.identity);assert.equal(Number(st.size),m.expectedBytes);assert.equal(m.expectedSha256,scope.manifest.sha256)}else{assert.equal(m.expectedBytes,null);assert.equal(m.expectedSha256,null)}
 const sourcePin=Object.freeze({path,bytes:Number(st.size),identity:Object.freeze(id),...(m.expectedSha256===null?{}:{sha256:m.expectedSha256})});leaves.push({relativePath:m.relativePath,sourcePin,copyName:m.copyName,previouslyKnownManifest:m.previouslyKnownManifest});guard()}
 assert.equal(leaves.length,3);assert.ok(leaves.reduce((n,l)=>n+l.sourcePin.bytes,0)<=196608);
 phase='first-copier-body-observations';
 for(const leaf of leaves){guard();const bytes=leaf.sourcePin.bytes;assert.ok(bodyBytes+bytes<=196608);const receipt=readPinnedFileSpan({sourcePin:leaf.sourcePin,range:{start:0,endExclusive:bytes,bytes,mode:'retained',chunkBytes:65536},byteBudget:bytes,guardSource:guard,...(leaf.previouslyKnownManifest?{expectedSpanSha256:leaf.sourcePin.sha256}:{})});assert.ok(Buffer.isBuffer(receipt.content));assert.equal(receipt.bytes,bytes);assert.equal(receipt.sha256,hash(receipt.content));assert.equal(receipt.sourceClosed,true);assert.equal(receipt.sourceIdentityMatched,true);assert.equal(receipt.sourcePinDigestVerifiedByThisRead,false);assert.equal(receipt.expectedSpanDigestMatched,leaf.previouslyKnownManifest?true:null);assert.ok(receipt.readCalls>=1&&receipt.readCalls<=bytes);assert.ok(receipt.guardCalls<=bytes+4);
 const body=receipt.content,decoded=body.toString('utf8');assert.ok(Buffer.from(decoded).equals(body));const copy=saveBounded(leaf.copyName,body);assert.equal(copy.bytes,bytes);assert.equal(copy.sha256,receipt.sha256);const {content,...coreReceipt}=receipt;rows.push({...leaf,copy,coreReceipt,wholeRangeObservedSha256:receipt.sha256,expectedArtifactHashWasNotAvailable:!leaf.previouslyKnownManifest});bodyBytes+=bytes;guard()}
 assert.equal(rows.length,3);guard();repoGuard();guard();sourceComplete=true;phase='own-result';
 const value={schema:'current-builder-copier-source-result/v1',scope:cfg.scope,head:scope.head,reader:readerPin,directories:dirs,rows,metadataForAllLeavesCapturedBeforeAnyBody:true,sourceBodyBytes:bodyBytes,sourceReadCalls:rows.reduce((n,r)=>n+r.coreReceipt.readCalls,0),closedCoreCalls:3,ownWritesBeforeResult:{attempts,writtenBytes},sourceElapsedNsBeforeResultWrite:String(process.hrtime.bigint()-started),scopeIsInertTextObservationOnly:true,sourcePinDigestVerifiedByThisRead:false,sourceCodeEvaluated:false,priorSelectorBodyQueries:0,archiveReaderInvoked:false,networkInvoked:false,artifactCorrespondenceVerified:false,selectorSemanticsAdmitted:false,physicalClosureAdmitted:false,copyEligible:false,toolExecutionAdmitted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false};
 const result=saveBounded(resultName,JSON.stringify(value)+'\n');guard();syncWork();guard();repoGuard();guard();console.log(JSON.stringify({result,copies:rows.map(r=>r.copy),sourceComplete:true,files:3,sourceBodyBytes:bodyBytes,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}));
}catch(error){const failure=saveBounded(failureName,JSON.stringify({schema:'current-builder-copier-source-failure/v1',scope:cfg.scope,phase,error:describe(error),sourceComplete,sourceBodyBytes:bodyBytes,capturedLeaves:leaves.length,rows,sourceStoppedAfterFailure:true,noOriginalChecksAfterFailure:true,actualPackageOwnerGo:false,wholeGoalComplete:false})+'\n');syncWork();console.log(JSON.stringify({failure,sourceComplete:false,phase,error:describe(error)}));process.exitCode=1}
