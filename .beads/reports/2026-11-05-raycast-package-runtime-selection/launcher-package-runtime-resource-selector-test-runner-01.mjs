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



assert.ok(cfg&&['red','green'].includes(cfg.stage));
const environment={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1',__CF_USER_TEXT_ENCODING:'0x1F5:0x0:0x52'},nodeId={dev:'16777234',ino:'469485738',uid:'501',mode:'33261',size:'121911744',mtimeNs:'1787733929000000000',ctimeNs:'1792374337724547415'};
function fixed(){assert.deepEqual({...process.env},environment);assert.equal(process.arch,'arm64');assert.equal(realpathSync(process.execPath),process.execPath);assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),nodeId);assert.deepEqual(folderIdentity(),bootstrapFolder)}
function auth(p){const f=checkedFile(p.path,65536);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
fixed();const scope=JSON.parse(auth(cfg.scope).content),policy=JSON.parse(auth(cfg.review).content);assert.equal(scope.schema,'runtime-resource-selector-private-test-scope/v1');assert.equal(scope.testCases,8);assert.equal(scope.privateFixtures,0);assert.equal(scope.head,cfg.expectedParent);
assert.equal(policy.schema,'runtime-resource-selector-test-launch-review/v1');assert.equal(policy.stage,cfg.stage);for(const k of ['scope','test','implementation','runner'])assert.deepEqual(policy[k],cfg[k]);assert.deepEqual(policy.reviewReferences,['code simplification','security and hardening','performance optimization']);assert.equal(policy.materialFindings,0);assert.equal(policy.rootAllThreePassed,true);assert.equal(policy.independentAllThreePassed,true);assert.equal(policy.privateEightPureTestsGo,true);assert.equal(policy.actualPackageOwnerGo,false);
for(const p of [cfg.scope,cfg.test,cfg.implementation,cfg.runner,cfg.review])auth(p);
assert.equal(cfg.test.path,join(work,'launcher-package-runtime-resource-selector-test-01.mjs'));assert.equal(cfg.implementation.path,join(work,'launcher-package-runtime-resource-selector-01.mjs'));
for(const [p,s]of [[cfg.test,cfg.testSyntax],[cfg.runner,cfg.runnerSyntax],[cfg.implementation,cfg.implementationSyntax]]){const r=JSON.parse(auth(s).content);assert.deepEqual(r.code,p);assert.equal(r.status,0);assert.equal(r.signal,null);assert.equal(r.error,null);assert.equal(r.stdout,'');assert.equal(r.stderr,'')}
assert.equal(git(['rev-parse','HEAD']).toString().trim(),cfg.expectedParent);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
const stem='launcher-package-runtime-resource-selector-'+cfg.stage+'-';for(const label of['stdout','stderr'])for(let i=0;i<5;i++)assert.throws(()=>lstatSync(join(work,stem+'native-'+label+'-'+String(i).padStart(2,'0')+'.json')),{code:'ENOENT'});for(const name of['raw-01.json','receipt-01.json'])assert.throws(()=>lstatSync(join(work,stem+name)),{code:'ENOENT'});
for(const p of [cfg.scope,cfg.test,cfg.implementation,cfg.runner,cfg.review]){const fd=openSync(p.path,constants.O_RDWR|constants.O_NOFOLLOW|constants.O_NONBLOCK),es=[];try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),p.identity);fsyncSync(fd)}catch(e){es.push(e)}try{closeSync(fd)}catch(e){es.push(e)}if(es.length)throw new AggregateError(es,'Owned test input sync failed');auth(p)}
const args=['--test','--test-reporter=tap','--test-concurrency=4','--test-timeout=30000',cfg.test.path],{spawnSync}=await import('node:child_process');
const native=spawnSync(process.execPath,args,{cwd:work,env:environment,timeout:45000,maxBuffer:65536});const terminal=native.error===undefined&&native.status!==null&&native.signal===null;
function capture(label,buffer){const bytes=buffer??Buffer.alloc(0);assert.ok(Buffer.isBuffer(bytes));const kept=bytes.subarray(0,65536),pins=[];for(let offset=0,i=0;offset<kept.length||i===0;i++){assert.ok(i<5);const part=kept.subarray(offset,Math.min(offset+16000,kept.length)),s=JSON.stringify({schema:'runtime-resource-selector-test-native-chunk/v1',stage:cfg.stage,stream:label,offset,bytes:part.length,sha256:hash(part),data:part.toString('base64')})+'\n';assert.ok(Buffer.byteLength(s)<=22000);pins.push(saveNew(stem+'native-'+label+'-'+String(i).padStart(2,'0')+'.json',s));offset+=part.length;if(offset===kept.length)break}return{bytes:bytes.length,sha256:hash(bytes),retainedBytes:kept.length,completeNativeBytesRetained:terminal&&kept.length===bytes.length,pins}}
const stdout=capture('stdout',native.stdout),stderr=capture('stderr',native.stderr),rawValue={schema:'runtime-resource-selector-test-native/v1',stage:cfg.stage,args,scope:cfg.scope,test:cfg.test,implementation:cfg.implementation,runner:cfg.runner,review:cfg.review,status:native.status,signal:native.signal===null?null:String(native.signal).slice(0,80),error:native.error?{name:String(native.error.name).slice(0,80),message:String(native.error.message).slice(0,600),code:String(native.error.code??'').slice(0,80)}:null,stdout,stderr,directChildTerminal:terminal,descendantQuiescenceIndependentlyAttested:false},encoded=JSON.stringify(rawValue)+'\n';assert.ok(Buffer.byteLength(encoded)<=32768);const raw=saveNew(stem+'raw-01.json',encoded);
function syncWork(){const id=full(lstatSync(work,{bigint:true})),fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),es=[];try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),id);fsyncSync(fd)}catch(e){es.push(e)}try{closeSync(fd)}catch(e){es.push(e)}if(es.length)throw new AggregateError(es,'OWN runner sync failed');assert.deepEqual(full(lstatSync(work,{bigint:true})),id)}
syncWork();console.log(JSON.stringify({raw}));assert.equal(native.error,undefined);assert.equal(native.signal,null);assert.equal(native.status,cfg.stage==='red'?1:0);assert.equal(stdout.completeNativeBytesRetained,true);assert.equal(stderr.completeNativeBytesRetained,true);assert.equal(stderr.bytes,0);fixed();
for(const p of [cfg.scope,cfg.test,cfg.implementation,cfg.runner,cfg.review])auth(p);
const tap=new TextDecoder('utf8',{fatal:true,ignoreBOM:true}).decode(native.stdout),count=re=>(tap.match(re)??[]).length,expectedPass=cfg.stage==='red'?0:8,expectedFail=8-expectedPass;
assert.equal(count(/^ok \d+ /gm),expectedPass);assert.equal(count(/^not ok \d+ /gm),expectedFail);
for(const [label,n]of Object.entries({tests:8,pass:expectedPass,fail:expectedFail,cancelled:0,skipped:0,todo:0}))assert.match(tap,new RegExp('^# '+label+' '+n+'$','m'));
if(cfg.stage==='red'){assert.equal(count(/^\s*code: 'ERR_ASSERTION'$/gm),8);assert.doesNotMatch(tap,/ERR_MODULE_NOT_FOUND|ERR_TEST_FAILURE|SyntaxError|ReferenceError|TypeError/)}
const receipt=saveNew(stem+'receipt-01.json',JSON.stringify({schema:'runtime-resource-selector-private-test-receipt/v1',stage:cfg.stage,scope:cfg.scope,test:cfg.test,implementation:cfg.implementation,runner:cfg.runner,review:cfg.review,raw,tests:8,pass:expectedPass,fail:expectedFail,assertionFailures:cfg.stage==='red'?8:0,nativeStatus:native.status,privateFixtures:0,originalSourceQueries:0,candidatePacketReads:0,actualRuntimeCopyQueries:0,pureOwnTestsOnly:true,samePinnedInputsBeforeAndAfter:true,selectorSemanticsAdmitted:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false})+'\n');syncWork();console.log(JSON.stringify({receipt,raw,stage:cfg.stage,tests:8,pass:expectedPass,fail:expectedFail,actualPackageOwnerGo:false,wholeGoalComplete:false}));
