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



const environment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'};
const nodeId={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'};
assert.deepEqual({...process.env},environment);assert.equal(process.arch,'arm64');assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),nodeId);assert.equal(realpathSync(process.execPath),process.execPath);
function auth(p){const f=checkedFile(p.path,65536);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
const scope=JSON.parse(auth(cfg.scope).content),policy=JSON.parse(auth(cfg.review).content);
assert.equal(scope.schema,'current-builder-copier-source-scope/v1');assert.equal(policy.schema,'current-builder-copier-launch-review/v1');assert.deepEqual(policy.scope,cfg.scope);assert.deepEqual(policy.controller,cfg.controller);assert.deepEqual(policy.caller,cfg.caller);assert.deepEqual(policy.reviewReferences,['code simplification','security and hardening','performance optimization']);assert.equal(policy.materialFindings,0);assert.equal(policy.rootAllThreePassed,true);assert.equal(policy.independentAllThreePassed,true);assert.equal(policy.threeInertSourceReadsGo,true);assert.equal(policy.actualPackageOwnerGo,false);assert.equal(scope.head,cfg.expectedParent);
for(const pair of [[cfg.controller,cfg.controllerSyntax],[cfg.caller,cfg.callerSyntax]]){auth(pair[0]);const syntax=JSON.parse(auth(pair[1]).content);assert.deepEqual(syntax.code,pair[0]);assert.equal(syntax.status,0);assert.equal(syntax.signal,null);assert.equal(syntax.error,null);assert.equal(syntax.stdout,'');assert.equal(syntax.stderr,'')}
assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(git(['symbolic-ref','--short','HEAD']).toString().trim(),'main');assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
const stem='launcher-package-current-builder-copier-';
for(const stream of ['stdout','stderr'])for(let i=0;i<5;i++)assert.throws(()=>lstatSync(join(work,stem+'native-'+stream+'-'+String(i).padStart(2,'0')+'.json')),{code:'ENOENT'});
for(const name of ['caller-raw-01.json','caller-acceptance-01.json'])assert.throws(()=>lstatSync(join(work,stem+name)),{code:'ENOENT'});
for(const p of [cfg.scope,cfg.controller,cfg.caller,cfg.review]){const fd=openSync(p.path,constants.O_RDWR|constants.O_NOFOLLOW|constants.O_NONBLOCK),es=[];try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),p.identity);fsyncSync(fd)}catch(e){es.push(e)}try{closeSync(fd)}catch(e){es.push(e)}if(es.length)throw new AggregateError(es,'OWN code durability failed');auth(p)}
const {spawnSync}=await import('node:child_process'),source=auth(cfg.controller).content.toString('utf8');
const native=spawnSync(process.execPath,['--input-type=module'],{cwd:work,env:environment,input:'const cfg='+JSON.stringify(cfg)+';\n'+source,timeout:30000,maxBuffer:65536});
const terminal=native.error===undefined&&native.status!==null&&native.signal===null;
function capture(stream,buffer){const bytes=buffer??Buffer.alloc(0);assert.ok(Buffer.isBuffer(bytes));const retained=bytes.subarray(0,65536),pins=[];for(let offset=0,i=0;offset<retained.length||i===0;i++){assert.ok(i<5);const part=retained.subarray(offset,Math.min(offset+16000,retained.length));const value={schema:'current-builder-copier-native-chunk/v1',stream,offset,bytes:part.length,sha256:hash(part),data:part.toString('base64')},encoded=JSON.stringify(value)+'\n';assert.ok(Buffer.byteLength(encoded)<=22000);pins.push(saveNew(stem+'native-'+stream+'-'+String(i).padStart(2,'0')+'.json',encoded));offset+=part.length;if(offset===retained.length)break}return{bytes:bytes.length,sha256:hash(bytes),retainedBytes:retained.length,completeNativeBytesRetained:terminal&&bytes.length===retained.length,pins}}
const stdout=capture('stdout',native.stdout),stderr=capture('stderr',native.stderr);
const rawValue={schema:'current-builder-copier-caller-native/v1',scope:cfg.scope,controller:cfg.controller,caller:cfg.caller,review:cfg.review,status:native.status,signal:native.signal===null?null:String(native.signal).slice(0,80),error:native.error?{name:String(native.error.name).slice(0,80),message:String(native.error.message).slice(0,600),code:String(native.error.code??'').slice(0,80)}:null,stdout,stderr,directChildTerminal:terminal,descendantQuiescenceIndependentlyAttested:false},rawText=JSON.stringify(rawValue)+'\n';assert.ok(Buffer.byteLength(rawText)<=32768);const raw=saveNew(stem+'caller-raw-01.json',rawText);
function syncWork(){const id=full(lstatSync(work,{bigint:true})),fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),es=[];try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),id);fsyncSync(fd)}catch(e){es.push(e)}try{closeSync(fd)}catch(e){es.push(e)}if(es.length)throw new AggregateError(es,'OWN caller WORK sync failed');assert.deepEqual(full(lstatSync(work,{bigint:true})),id);assert.deepEqual(folderIdentity(),bootstrapFolder)}
syncWork();console.log(JSON.stringify({raw}));assert.equal(native.error,undefined);assert.equal(native.status,0);assert.equal(native.signal,null);assert.equal(stdout.completeNativeBytesRetained,true);assert.equal(stderr.completeNativeBytesRetained,true);assert.equal(stderr.bytes,0);
const decoded=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(native.stdout);const returned=JSON.parse(decoded);assert.equal(returned.sourceComplete,true);assert.equal(returned.files,3);assert.equal(returned.actualPackageOwnerGo,false);assert.equal(returned.wholeGoalComplete,false);
const resultPin=returned.result;assert.equal(resultPin.path,join(work,stem+'result-01.json'));const result=JSON.parse(auth(resultPin).content);assert.equal(result.schema,'current-builder-copier-source-result/v1');assert.deepEqual(result.scope,cfg.scope);assert.equal(result.head,scope.head);assert.equal(result.rows.length,3);assert.equal(result.closedCoreCalls,3);assert.equal(result.metadataForAllLeavesCapturedBeforeAnyBody,true);assert.equal(result.artifactCorrespondenceVerified,false);assert.equal(result.selectorSemanticsAdmitted,false);assert.equal(result.sourceCodeEvaluated,false);assert.equal(result.sourcePinDigestVerifiedByThisRead,false);assert.equal(result.actualPackageOwnerGo,false);assert.equal(result.wholeGoalComplete,false);
assert.deepEqual(result.directories.map(d=>d.path),[...scope.knownTopParents.map(d=>d.path),...scope.newNeededParents.slice(0,2),scope.packageRoot.path,scope.newNeededParents[2]]);
assert.deepEqual(result.directories.slice(0,3).map(({previouslyKnown,...p})=>p),scope.knownTopParents);
assert.deepEqual(result.directories[5].identity,scope.packageRoot.identity);
const copies=[];let sum=0,calls=0;
for(let i=0;i<3;i++){const row=result.rows[i],member=scope.members[i],receipt=row.coreReceipt;assert.equal(row.relativePath,member.relativePath);assert.equal(row.sourcePin.path,join(scope.packageRoot.path,member.relativePath));assert.equal(row.copy.path,join(work,member.copyName));assert.equal(row.copy.name,member.copyName);const body=auth(row.copy);assert.equal(body.bytes,row.sourcePin.bytes);assert.equal(body.sha256,row.wholeRangeObservedSha256);assert.equal(body.sha256,receipt.sha256);assert.equal(receipt.bytes,body.bytes);assert.equal(receipt.sourceClosed,true);assert.equal(receipt.sourceIdentityMatched,true);assert.equal(receipt.sourcePinDigestVerifiedByThisRead,false);assert.equal(receipt.expectedSpanDigestMatched,i===0?true:null);assert.equal(receipt.range.start,0);assert.equal(receipt.range.endExclusive,body.bytes);assert.equal(receipt.range.bytes,body.bytes);assert.equal(receipt.range.mode,'retained');assert.equal(receipt.range.chunkBytes,65536);assert.ok(body.bytes>0&&body.bytes<=65536);assert.ok(receipt.readCalls>=1&&receipt.readCalls<=body.bytes);assert.ok(receipt.guardCalls<=body.bytes+4);assert.equal(row.sourcePin.identity.size,String(body.bytes));if(i===0){assert.deepEqual(row.sourcePin.identity,scope.manifest.identity);assert.equal(body.sha256,scope.manifest.sha256);assert.equal(body.bytes,scope.manifest.bytes)}else{assert.equal(row.expectedArtifactHashWasNotAvailable,true);assert.equal(Object.hasOwn(row.sourcePin,'sha256'),false)}copies.push(row.copy);sum+=body.bytes;calls+=receipt.readCalls}
assert.equal(sum,result.sourceBodyBytes);assert.equal(sum,returned.sourceBodyBytes);assert.ok(sum<=196608);assert.equal(calls,result.sourceReadCalls);assert.deepEqual(copies,returned.copies);
const acceptance=saveNew(stem+'caller-acceptance-01.json',JSON.stringify({schema:'current-builder-copier-caller-acceptance/v1',scope:cfg.scope,controller:cfg.controller,controllerSyntax:cfg.controllerSyntax,caller:cfg.caller,callerSyntax:cfg.callerSyntax,review:cfg.review,result:resultPin,raw,copies,sourceBodyBytes:sum,sourceReadCalls:calls,independentOwnCopyBodiesAndFull7Matched:true,independentNativeControlJoin:true,noOriginalSourceReread:true,artifactCorrespondenceVerified:false,selectorSemanticsAdmitted:false,sourceCodeEvaluated:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false})+'\n');syncWork();
console.log(JSON.stringify({acceptance,result:resultPin,raw,copies,sourceBodyBytes:sum,files:3,actualPackageOwnerGo:false,wholeGoalComplete:false}));
