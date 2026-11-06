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



const cfg={"head":"6514bd86cb103ce37a75f757306b2c6a24ecab21","runtime":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-adapter-runtime-02","resultName":"descriptor-cache-adapter-functional-result-02.json","source":{"name":"descriptor-cache-adapter-02.cc","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-adapter-02.cc","bytes":6138,"sha256":"6243efbe3ca610cb5a5ec5bdc299f3cba7478a150d083dd6aead241b689c958b","identity":{"dev":"16777234","ino":"525621334","uid":"501","mode":"33152","size":"6138","mtimeNs":"1794003336939462176","ctimeNs":"1794003336939462176"}},"test":{"name":"descriptor-cache-adapter-argument-checks-02.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-adapter-argument-checks-02.mjs","bytes":2329,"sha256":"abd9412492f1244503a7c518825b8cce9c314ffd0fe74eb75a2e51374a595c92","identity":{"dev":"16777234","ino":"525621335","uid":"501","mode":"33152","size":"2329","mtimeNs":"1794003336943972112","ctimeNs":"1794003336943972112"}},"toolchain":{"compiler":{"path":"/Library/Developer/CommandLineTools/usr/bin/clang","bytes":124676976,"sha256":"1590ac950a3d627817d09ade5cb60b2115f17a72182a3141e010b4bcc482a0c9","identity":{"dev":"16777234","ino":"152531087","uid":"0","mode":"33261","size":"124676976","mtimeNs":"1787717326000000000","ctimeNs":"1789082126700554003"}},"sdk":"/Library/Developer/CommandLineTools/SDKs/MacOSX27.0.sdk","sdkIdentity":{"dev":"16777234","ino":"152534517","uid":"0","mode":"16877"},"systemHeaders":[{"path":"/Library/Developer/CommandLineTools/SDKs/MacOSX27.0.sdk/usr/include/sys/fcntl.h","bytes":27609,"sha256":"9aca8ca87031ab7b670617e5af8b15a0cad8f34f7ab3bdb5dd799eb153b3ad0e","identity":{"dev":"16777234","ino":"152574664","uid":"0","mode":"33060","size":"27609","mtimeNs":"1786505159000000000","ctimeNs":"1789082105723578431"}},{"path":"/Library/Developer/CommandLineTools/SDKs/MacOSX27.0.sdk/usr/include/sys/stat.h","bytes":20838,"sha256":"1546ce7485287bec0d15a643ef5d5f882d21272f2f089fed71c36457e609b92a","identity":{"dev":"16777234","ino":"152574735","uid":"0","mode":"33060","size":"20838","mtimeNs":"1786505159000000000","ctimeNs":"1789082105723782183"}},{"path":"/Library/Developer/CommandLineTools/SDKs/MacOSX27.0.sdk/usr/include/unistd.h","bytes":31225,"sha256":"8d535079658f063bcef358ef4c1c1b52b8e88dacfc22cbf4db0f6bf8abe40637","identity":{"dev":"16777234","ino":"152574856","uid":"0","mode":"33060","size":"31225","mtimeNs":"1786219723000000000","ctimeNs":"1789082105686772981"}},{"path":"/Library/Developer/CommandLineTools/SDKs/MacOSX27.0.sdk/SDKSettings.json","bytes":7948,"sha256":"7b93ad7e534cc4b31c6a4e39d19b5e0288acf2168c2649479a796d1cb51939fb","identity":{"dev":"16777234","ino":"152534519","uid":"0","mode":"33188","size":"7948","mtimeNs":"1786217774000000000","ctimeNs":"1789082110313234687"}}],"include":"/Users/taowang/projects/tockteam/.stage/node-runtime/include/node","headers":[{"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/include/node/node_api.h","bytes":10370,"sha256":"2d4560831e525b47b060ec8a0864ab73993df9e20215ce9f0fe7b24cd31af32a","identity":{"dev":"16777234","ino":"469485784","uid":"501","mode":"33188","size":"10370","mtimeNs":"1787733581000000000","ctimeNs":"1792374336701626125"}},{"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/include/node/node_api_types.h","bytes":1930,"sha256":"a25356630d3058f0a0c8937d9f297e9471e037fda58c2696d8a505c2bd99cb00","identity":{"dev":"16777234","ino":"469485753","uid":"501","mode":"33188","size":"1930","mtimeNs":"1787733581000000000","ctimeNs":"1792374336667748673"}},{"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/include/node/js_native_api.h","bytes":33158,"sha256":"8808ef8899a1691411928ef5dd7dae0537aedc93d3a34e223b2d89692e79c788","identity":{"dev":"16777234","ino":"469485803","uid":"501","mode":"33188","size":"33158","mtimeNs":"1787733581000000000","ctimeNs":"1792374336720307372"}},{"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/include/node/js_native_api_types.h","bytes":7871,"sha256":"4f19cb90d240765cc0961d92a1ee20f65fdc50db7de1ab0a5cb6bc227224e1a0","identity":{"dev":"16777234","ino":"469485775","uid":"501","mode":"33188","size":"7871","mtimeNs":"1787733581000000000","ctimeNs":"1792374336691761127"}}],"scope":"Selected immutable toolchain and Node-API inputs; not a full SDK/header byte-closure claim","compilerExecuted":false,"resourceSampled":false},"compilerEntry":{"path":"/Library/Developer/CommandLineTools/usr/bin/clang++","realpath":"/Library/Developer/CommandLineTools/usr/bin/clang","identity":{"dev":"16777234","ino":"152531089","uid":"0","mode":"41453","size":"5","mtimeNs":"1789082005869118800","ctimeNs":"1789082126770058778"},"kind":"symlink"},"testDataBytes":8192,"maximumAdapterCalls":29,"environment":{"HOME":"/Users/taowang","PATH":"/usr/bin:/bin","LANG":"C","LC_ALL":"C","NODE_DISABLE_COMPILE_CACHE":"1","__CF_USER_TEXT_ENCODING":"0x1F5:0x0:0x52"},"floors":{"total":8589934592,"free":536870912,"available":4294967296,"constraint":4294967296,"disk":12884901888,"rss":2147483648},"compiledInput":{"result":{"name":"descriptor-cache-adapter-functional-result-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-adapter-functional-result-01.json","bytes":5343,"sha256":"70bdd96e52c0c43a2fcedc89d7ec3a6d308e891ce2093b0e00a593be2f133d0a","identity":{"dev":"16777234","ino":"525622005","uid":"501","mode":"33152","size":"5343","mtimeNs":"1794004686871359281","ctimeNs":"1794004686871359281"}},"terminal":{"name":"descriptor-cache-adapter-functional-terminal-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-adapter-functional-terminal-01.json","bytes":3989,"sha256":"294ee1a3f9a2f7d3cc0141ce5506cb20546ee2de61fc52c342e0cb9e23ec3787","identity":{"dev":"16777234","ino":"525622127","uid":"501","mode":"33152","size":"3989","mtimeNs":"1794005030464767844","ctimeNs":"1794005030464767844"}},"binary":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-adapter-runtime-01/adapter.node","bytes":51536,"sha256":"ed4457ed0e82d10a511e2a751c1f8bb9aa3d25e3056de62d2c688405b0d56cc4","identity":{"dev":"16777234","ino":"525622002","uid":"501","mode":"33216","size":"51536","mtimeNs":"1794004686857427807","ctimeNs":"1794004686857427807"}},"dependencies":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-adapter-runtime-01/dependencies.d","bytes":612,"sha256":"f293336e72125fa349fe7aedbea65e6ef474f1624c36501acc9fa72863e16ade"},"runtime":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-adapter-runtime-01","identity":{"dev":"16777234","ino":"525621997","uid":"501","mode":"16832"},"entries":["adapter.node","dependencies.d"]},"postAdmittedSdkDependency":{"path":"/Library/Developer/CommandLineTools/SDKs/MacOSX27.0.sdk/SDKSettings.json","bytes":7948,"sha256":"7b93ad7e534cc4b31c6a4e39d19b5e0288acf2168c2649479a796d1cb51939fb","identity":{"dev":"16777234","ino":"152534519","uid":"0","mode":"33188","size":"7948","mtimeNs":"1786217774000000000","ctimeNs":"1789082110313234687"}},"priorRunStrictFailure":true}};

import { totalmem, freemem } from 'node:os'
import { mkdirSync, rmdirSync, unlinkSync, fchmodSync, statfsSync, writeSync } from 'node:fs'
import { createRequire } from 'node:module'
const state={schema:'descriptor-cache-adapter-functional/v1',head:cfg.head,phase:'preflight',compilerInvocations:0,compiler:null,nativeLoadAttempted:false,nativeLoaded:false,adapterCalls:0,policyCallsAttempted:0,policyCallsAccepted:0,unknownPolicyStateCalls:0,resources:[],checks:[],fixtureCreated:false,cleanup:{closed:[],removedFiles:[],fixtureRemoved:false,tmpRemoved:false,preserved:[],errors:[]},wholeGoalComplete:false};
function diagnostic(error){
 const text=(value,max)=>String(value??'').slice(0,max);
 return{name:text(error?.name,128),code:typeof error?.code==='string'?text(error.code,128):null,message:text(error?.message??error,1024),stack:text(error?.stack,2048),policyAttempted:typeof error?.policyAttempted==='boolean'?error.policyAttempted:null,policyCallAccepted:typeof error?.policyCallAccepted==='boolean'?error.policyCallAccepted:null,errno:Number.isInteger(error?.errno)?error.errno:null};
}
const dataFiles=new Map(),descriptors=new Map();
let fixtureIdentity=null,tmpIdentity=null,runtimeIdentity=null,mainError=null;
const stable=s=>Object.fromEntries(['dev','ino','uid','mode'].map(k=>[k,String(s[k])]));
function cookie(path,expected){const s=lstatSync(path,{bigint:true});assert.ok(s.isDirectory()&&!s.isSymbolicLink());assert.deepEqual(stable(s),expected);return s}
function resources(phase){
 const disk=statfsSync(work,{bigint:true}),r={phase,total:totalmem(),free:freemem(),available:process.availableMemory(),constraint:process.constrainedMemory(),rss:process.memoryUsage.rss(),disk:Number(disk.bavail*disk.bsize)};
 r.pass=r.total>=cfg.floors.total&&r.free>=cfg.floors.free&&r.available>=cfg.floors.available&&(r.constraint===0||r.constraint>=cfg.floors.constraint)&&r.rss<=cfg.floors.rss&&r.disk>=cfg.floors.disk;
 state.resources.push(r);console.log(JSON.stringify({event:'resource',...r}));assert.ok(r.pass,'Unchanged resource floor refused '+phase);
}
function systemFile(expected){
 const before=lstatSync(expected.path,{bigint:true});assert.equal(realpathSync(expected.path),expected.path);assert.ok(before.isFile()&&!before.isSymbolicLink()&&before.uid===0n&&(Number(before.mode)&0o022)===0);assert.deepEqual(full(before),expected.identity);
 const fd=openSync(expected.path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK),digest=createHash('sha256'),buffer=Buffer.alloc(65536);let bytes=0;
 try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),expected.identity);while(true){const n=readSync(fd,buffer,0,buffer.length,null);if(!n)break;bytes+=n;assert.ok(bytes<=expected.bytes);digest.update(buffer.subarray(0,n))}assert.equal(bytes,expected.bytes);assert.equal(digest.digest('hex'),expected.sha256);assert.deepEqual(full(fstatSync(fd,{bigint:true})),expected.identity);assert.deepEqual(full(lstatSync(expected.path,{bigint:true})),expected.identity)}finally{closeSync(fd)}
}
function selectedInputs(){
 for(const p of [cfg.source,cfg.test,...cfg.toolchain.headers]){const f=checkedFile(p.path,65536);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity)}
 systemFile(cfg.toolchain.compiler);for(const p of cfg.toolchain.systemHeaders)systemFile(p);
 assert.equal(realpathSync(cfg.compilerEntry.path),cfg.toolchain.compiler.path);assert.deepEqual(full(lstatSync(cfg.compilerEntry.path,{bigint:true})),cfg.compilerEntry.identity);
 assert.equal(realpathSync(cfg.toolchain.sdk),cfg.toolchain.sdk);cookie(cfg.toolchain.sdk,cfg.toolchain.sdkIdentity);
 const n=checkedFile(process.execPath,512*1024**2,false);assert.equal(n.sha256,'9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a');
 assert.equal(git(['rev-parse','HEAD']).toString().trim(),cfg.head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all'],262144).toString().trimEnd(),'');
}
function absent(path){assert.throws(()=>lstatSync(path),{code:'ENOENT'})}
function ownDirectory(path){absent(path);mkdirSync(path,{mode:0o700});const s=lstatSync(path,{bigint:true});assert.ok(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===BigInt(process.getuid())&&(Number(s.mode)&0o777)===0o700);return stable(s)}
function openOwned(path,flags,kind){
 absent(path);const fd=openSync(path,flags,0o600),record={path,kind,identity:null};descriptors.set(fd,record);
 const s=fstatSync(fd,{bigint:true});record.identity=full(s);assert.ok(s.isFile()&&s.uid===BigInt(process.getuid())&&(Number(s.mode)&0o7777)===0o600&&s.nlink===1n);assert.deepEqual(full(lstatSync(path,{bigint:true})),record.identity);
 dataFiles.set(path,{identity:record.identity});return fd;
}
function acknowledge(fd){const r=descriptors.get(fd);assert.ok(r);const s=fstatSync(fd,{bigint:true});assert.equal(String(s.dev),r.identity.dev);assert.equal(String(s.ino),r.identity.ino);assert.deepEqual(full(lstatSync(r.path,{bigint:true})),full(s));r.identity=full(s);dataFiles.get(r.path).identity=r.identity;return s}
function writeBytes(fd,bytes){
 const r=descriptors.get(fd);assert.ok(r&&r.kind==='file');assert.ok(bytes.length<=4096);let total=0;
 while(total<bytes.length){const n=writeSync(fd,bytes,total,bytes.length-total,total);assert.ok(n>0);total+=n}
 fsyncSync(fd);const s=acknowledge(fd);assert.equal(Number(s.size),bytes.length);
}
function readBytes(fd,expected){
 const actual=Buffer.alloc(expected.length);let total=0;
 while(total<actual.length){const n=readSync(fd,actual,total,actual.length-total,total);assert.ok(n>0);total+=n}
 assert.ok(actual.equals(expected));const one=Buffer.alloc(1);assert.equal(readSync(fd,one,0,1,expected.length),0);return hash(actual);
}
function closeOwned(fd){
 const r=descriptors.get(fd);assert.ok(r?.identity,'Descriptor has no creator identity');const s=fstatSync(fd,{bigint:true});assert.equal(String(s.dev),r.identity.dev);assert.equal(String(s.ino),r.identity.ino);
 closeSync(fd);descriptors.delete(fd);state.cleanup.closed.push({fd,path:r.path});
}
function refusal(name,apply,args,code){
 let error;try{apply(...args)}catch(e){error=e}assert.ok(error,name+' must refuse');assert.equal(error.code,code);assert.equal(error.policyAttempted,false);assert.equal(error.policyCallAccepted,false);state.checks.push({name,code:error.code,errno:error.errno,policyAttempted:error.policyAttempted,policyCallAccepted:error.policyCallAccepted});
}
const fixture=join(cfg.runtime,'fixture'),tmp=join(cfg.runtime,'tmp');
try{
 assert.deepEqual({...process.env},cfg.environment);assert.equal(process.platform,'darwin');assert.equal(process.arch,'arm64');assert.equal(process.versions.napi,'10');
 absent(join(work,cfg.resultName));absent(cfg.runtime);resources('before-input-check');selectedInputs();
 state.phase='admit-compiled-input';
 const originalFile=checkedFile(cfg.compiledInput.result.path,65536);assert.equal(originalFile.sha256,cfg.compiledInput.result.sha256);assert.deepEqual(originalFile.identity,cfg.compiledInput.result.identity);const original=JSON.parse(originalFile.content);
 assert.equal(original.pass,false);assert.equal(original.compilerInvocations,1);assert.equal(original.compiler.status,0);assert.equal(original.compiler.signal,null);assert.equal(original.compiler.normalClose,true);assert.equal(original.compiler.captureOverflow,false);assert.equal(original.nativeLoadAttempted,false);assert.equal(original.nativeLoaded,false);assert.equal(original.adapterCalls,0);assert.equal(original.fixtureCreated,false);assert.equal(original.cleanup.pass,true);assert.ok(original.resources.every(row=>row.pass));assert.equal(original.error.code,'ERR_ASSERTION');assert.ok(original.error.message.includes(cfg.compiledInput.postAdmittedSdkDependency.path));
 const terminal=checkedFile(cfg.compiledInput.terminal.path,65536);assert.equal(terminal.sha256,cfg.compiledInput.terminal.sha256);assert.deepEqual(terminal.identity,cfg.compiledInput.terminal.identity);
 cookie(cfg.compiledInput.runtime.path,cfg.compiledInput.runtime.identity);assert.deepEqual(readdirSync(cfg.compiledInput.runtime.path).sort(),['adapter.node','dependencies.d']);
 const binary=checkedFile(cfg.compiledInput.binary.path,2*1024**2,false),dep=checkedFile(cfg.compiledInput.dependencies.path,65536);assert.equal(binary.sha256,cfg.compiledInput.binary.sha256);assert.deepEqual(binary.identity,cfg.compiledInput.binary.identity);assert.equal(dep.sha256,cfg.compiledInput.dependencies.sha256);
 state.compiledInput={result:cfg.compiledInput.result,terminal:cfg.compiledInput.terminal,originalCompilerStatus:0,originalRunPass:false,extraSdkDependency:cfg.compiledInput.postAdmittedSdkDependency,fullSdkClosureClaimed:false};state.binary=cfg.compiledInput.binary;state.dependencies={path:cfg.compiledInput.dependencies.path,bytes:dep.bytes,sha256:dep.sha256};
 const depText=dep.content.toString().replace(/\\\n/gu,' '),colon=depText.indexOf(':');assert.ok(colon>0);assert.equal(depText.slice(0,colon).trim(),cfg.compiledInput.binary.path);assert.deepEqual(depText.slice(colon+1).trim().split(/\s+/u).sort(),[cfg.source.path,...cfg.toolchain.headers.map(x=>x.path),cfg.compiledInput.postAdmittedSdkDependency.path].sort());
 resources('before-runtime-creation');process.umask(0o077);runtimeIdentity=ownDirectory(cfg.runtime);
 selectedInputs();resources('before-native-load');
 for(const p of [cfg.source,cfg.test]){const f=checkedFile(p.path,65536);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity)}
 const freshBinary=checkedFile(state.binary.path,2*1024**2,false);assert.equal(freshBinary.sha256,state.binary.sha256);assert.deepEqual(freshBinary.identity,state.binary.identity);
 const load=createRequire(pathToFileURL(join(work,'descriptor-cache-adapter-functional-driver-02.mjs')));state.nativeLoadAttempted=true;const addon=load(state.binary.path);state.nativeLoaded=true;
 assert.deepEqual(Object.getOwnPropertyNames(addon),['applyNoCache']);assert.equal(typeof addon.applyNoCache,'function');assert.equal(checkedFile(state.binary.path,2*1024**2,false).sha256,state.binary.sha256);
 const {runDescriptorAdapterArgumentChecks}=await import(pathToFileURL(cfg.test.path).href);
 cookie(cfg.runtime,runtimeIdentity);fixtureIdentity=ownDirectory(fixture);state.fixtureCreated=true;
 const a=openOwned(join(fixture,'a.bin'),constants.O_RDWR|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,'file'),b=openOwned(join(fixture,'b.bin'),constants.O_RDWR|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,'file');
 const aBytes=Buffer.from(Array.from({length:4096},(_,i)=>(i*17+3)%256)),bBytes=Buffer.alloc(4096,0x5a);writeBytes(a,aBytes);writeBytes(b,bBytes);
 const aStat=fstatSync(a,{bigint:true}),bStat=fstatSync(b,{bigint:true}),owned={fd:a,dev:aStat.dev,ino:aStat.ino};
 const apply=(...args)=>{state.adapterCalls++;assert.ok(state.adapterCalls<=cfg.maximumAdapterCalls);try{const out=addon.applyNoCache(...args);state.policyCallsAttempted++;state.policyCallsAccepted++;return out}catch(e){if(e.policyAttempted===true)state.policyCallsAttempted++;if(e.policyCallAccepted===true)state.policyCallsAccepted++;if(typeof e.policyAttempted!=='boolean'||typeof e.policyCallAccepted!=='boolean')state.unknownPolicyStateCalls++;throw e}};
 state.argumentResult=runDescriptorAdapterArgumentChecks(apply,owned);assert.deepEqual(state.argumentResult,{argumentChecks:22,coercions:0});
 refusal('device mismatch',apply,[a,aStat.dev+1n,aStat.ino],'ERR_DESCRIPTOR_CACHE_IDENTITY');
 refusal('inode mismatch',apply,[a,aStat.dev,aStat.ino+1n],'ERR_DESCRIPTOR_CACHE_IDENTITY');
 refusal('different owned file',apply,[a,bStat.dev,bStat.ino],'ERR_DESCRIPTOR_CACHE_IDENTITY');
 fchmodSync(b,0o700);acknowledge(b);refusal('mode0700',apply,[b,bStat.dev,bStat.ino],'ERR_DESCRIPTOR_CACHE_IDENTITY');fchmodSync(b,0o600);acknowledge(b);
 const directoryFd=openSync(fixture,constants.O_RDONLY|constants.O_DIRECTORY|constants.O_NOFOLLOW),directoryRecord={path:fixture,kind:'directory',identity:null};descriptors.set(directoryFd,directoryRecord);const d=fstatSync(directoryFd,{bigint:true});directoryRecord.identity=full(d);assert.deepEqual(stable(d),fixtureIdentity);
 refusal('owned directory',apply,[directoryFd,d.dev,d.ino],'ERR_DESCRIPTOR_CACHE_IDENTITY');
 assert.equal(readBytes(b,bBytes),hash(bBytes));closeOwned(b);
 refusal('just-closed owned descriptor',apply,[b,bStat.dev,bStat.ino],'ERR_DESCRIPTOR_CACHE_FSTAT');
 const before=full(fstatSync(a,{bigint:true}));assert.equal(apply(a,aStat.dev,aStat.ino),undefined);assert.deepEqual(full(fstatSync(a,{bigint:true})),before);state.checks.push({name:'accepted command and unchanged postcall metadata',policyAttempted:true,policyCallAccepted:true});
 assert.equal(readBytes(a,aBytes),hash(aBytes));writeBytes(a,aBytes);assert.equal(readBytes(a,aBytes),hash(aBytes));state.data={bytes:8192,aSha256:hash(aBytes),bSha256:hash(bBytes),aVerifiedAfterAcceptedCall:true,bVerifiedBeforeAcceptedCall:true};
 assert.equal(state.adapterCalls,29);assert.equal(state.policyCallsAttempted,1);assert.equal(state.policyCallsAccepted,1);assert.equal(state.unknownPolicyStateCalls,0);
 state.phase='functional-complete';selectedInputs();const postBinary=checkedFile(state.binary.path,2*1024**2,false);assert.equal(postBinary.sha256,state.binary.sha256);assert.deepEqual(postBinary.identity,state.binary.identity);resources('after-functional');
}catch(error){mainError=error;state.error=diagnostic(error);state.phase='failed'}
finally{
 for(const fd of [...descriptors.keys()].reverse()){try{closeOwned(fd)}catch(e){state.cleanup.errors.push({operation:'close',fd,message:diagnostic(e).message.slice(0,512)})}}
 if(fixtureIdentity){
  try{
   assert.equal(descriptors.size,0,'Owned descriptors remain unresolved');cookie(fixture,fixtureIdentity);assert.deepEqual(readdirSync(fixture).sort(),[...dataFiles.keys()].map(path=>basename(path)).sort());
   for(const [path,entry]of dataFiles){const s=lstatSync(path,{bigint:true});assert.ok(s.isFile()&&!s.isSymbolicLink());assert.deepEqual(full(s),entry.identity)}
   for(const [path,entry]of dataFiles){assert.deepEqual(full(lstatSync(path,{bigint:true})),entry.identity);unlinkSync(path);state.cleanup.removedFiles.push(path)}
   cookie(fixture,fixtureIdentity);assert.deepEqual(readdirSync(fixture),[]);rmdirSync(fixture);state.cleanup.fixtureRemoved=true;
  }catch(e){state.cleanup.errors.push({operation:'fixture removal',message:diagnostic(e).message.slice(0,512)});state.cleanup.preserved.push(fixture)}
 }
 if(tmpIdentity&&state.compiler?.normalClose){
  try{cookie(tmp,tmpIdentity);assert.deepEqual(readdirSync(tmp),[]);rmdirSync(tmp);state.cleanup.tmpRemoved=true}catch(e){state.cleanup.errors.push({operation:'temp removal',message:diagnostic(e).message.slice(0,512)});state.cleanup.preserved.push(tmp)}
 }
 if(runtimeIdentity){
  try{cookie(cfg.runtime,runtimeIdentity);const entries=readdirSync(cfg.runtime).sort();assert.ok(entries.every(name=>['adapter.node','dependencies.d','fixture','tmp'].includes(name)),'Unexpected runtime entry');state.retainedRuntime={path:cfg.runtime,identity:runtimeIdentity,entries}}
  catch(e){state.cleanup.errors.push({operation:'runtime observation',message:diagnostic(e).message.slice(0,512)});state.cleanup.preserved.push(cfg.runtime)}
 }
 state.cleanup.unresolvedDescriptors=[...descriptors.keys()];state.cleanup.pass=descriptors.size===0&&state.cleanup.errors.length===0&&(!state.fixtureCreated||state.cleanup.fixtureRemoved)&&(!tmpIdentity||state.cleanup.tmpRemoved);
 state.pass=!mainError&&state.phase==='functional-complete'&&state.cleanup.pass;
 let serialized=JSON.stringify(state,null,2)+'\n';
 if(Buffer.byteLength(serialized)>60000){
  state.pass=false;
  serialized=JSON.stringify({schema:state.schema,head:state.head,pass:false,receiptOverflow:true,detailsOmitted:true,phase:state.phase,compiler:state.compiler,nativeLoadAttempted:state.nativeLoadAttempted,nativeLoaded:state.nativeLoaded,adapterCalls:state.adapterCalls,policyCallsAttempted:state.policyCallsAttempted,policyCallsAccepted:state.policyCallsAccepted,unknownPolicyStateCalls:state.unknownPolicyStateCalls,error:state.error??null,resources:state.resources,cleanup:{pass:state.cleanup.pass,closed:state.cleanup.closed.length,removedFiles:state.cleanup.removedFiles.length,preserved:state.cleanup.preserved,unresolvedDescriptors:state.cleanup.unresolvedDescriptors},wholeGoalComplete:false},null,2)+'\n';
 }
 const record=saveNew(cfg.resultName,serialized);console.log(JSON.stringify({event:'result',record,pass:state.pass,compilerStatus:state.compiler?.status,nativeLoaded:state.nativeLoaded,adapterCalls:state.adapterCalls,policyCallsAccepted:state.policyCallsAccepted,cleanup:state.cleanup,error:state.error??null}));if(!state.pass)process.exitCode=1;
}
