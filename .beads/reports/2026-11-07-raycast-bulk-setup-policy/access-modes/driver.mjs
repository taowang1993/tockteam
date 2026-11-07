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



const cfg={"head":"b08a9e7fd1c9a50fbd37d0be242774c007db7626","issue":"tockteam-qwzg.8.13.8.1.9.2.3.17","environment":{"HOME":"/Users/taowang","PATH":"/usr/bin:/bin","LANG":"C","LC_ALL":"C","NODE_DISABLE_COMPILE_CACHE":"1","__CF_USER_TEXT_ENCODING":"0x1F5:0x0:0x52"},"runtime":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-access-modes.noindex-01","resultName":"descriptor-cache-access-modes-result-01.json","binary":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-adapter-runtime-01/adapter.node","bytes":51536,"sha256":"ed4457ed0e82d10a511e2a751c1f8bb9aa3d25e3056de62d2c688405b0d56cc4","identity":{"dev":"16777234","ino":"525622002","uid":"501","mode":"33216","size":"51536","mtimeNs":"1794004686857427807","ctimeNs":"1794004686857427807"}},"source":{"name":"descriptor-cache-adapter-02.cc","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-adapter-02.cc","bytes":6138,"sha256":"6243efbe3ca610cb5a5ec5bdc299f3cba7478a150d083dd6aead241b689c958b","identity":{"dev":"16777234","ino":"525621334","uid":"501","mode":"33152","size":"6138","mtimeNs":"1794003336939462176","ctimeNs":"1794003336939462176"}},"acceptedReceipt":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-adapter-functional-result-02.json","bytes":6519,"sha256":"0c9f809fcefff337ae2031755e5b5533f0b086ea7c5e7f05dc4b7dbbb02e7fe7"},"floors":{"total":8589934592,"free":536870912,"available":4294967296,"constraint":4294967296,"rss":2147483648,"disk":12884901888}};

import { totalmem, freemem } from 'node:os'
import { mkdirSync, rmdirSync, unlinkSync, statfsSync, writeSync } from 'node:fs'
import { createRequire } from 'node:module'
const state={schema:'descriptor-cache-access-modes/v1',head:cfg.head,compilerInvocations:0,nativeLoadAttempted:false,nativeLoaded:false,adapterInvocations:0,commandsReportedAccepted:0,resources:[],modeChecks:[],closed:[],removedFile:false,removedRoot:false,errors:[],wholeGoalComplete:false};
const handles=new Map();let rootIdentity=null,fileIdentity=null,mainError=null;
const file=join(cfg.runtime,'payload.bin'),data=Buffer.alloc(8192,0x67);
const stable=s=>Object.fromEntries(['dev','ino','uid','mode'].map(k=>[k,String(s[k])]));
function diagnostic(e){return{name:String(e?.name??'Error').slice(0,128),code:typeof e?.code==='string'?e.code.slice(0,128):null,message:String(e?.message??e).slice(0,1024),stack:String(e?.stack??'').slice(0,2048),policyAttempted:typeof e?.policyAttempted==='boolean'?e.policyAttempted:null,policyCallAccepted:typeof e?.policyCallAccepted==='boolean'?e.policyCallAccepted:null,errno:Number.isInteger(e?.errno)?e.errno:null}}
function resources(phase){
 const fs=statfsSync(work,{bigint:true}),r={phase,total:totalmem(),free:freemem(),available:process.availableMemory(),constraint:process.constrainedMemory(),rss:process.memoryUsage.rss(),disk:Number(fs.bavail*fs.bsize)};
 r.pass=r.total>=cfg.floors.total&&r.free>=cfg.floors.free&&r.available>=cfg.floors.available&&(r.constraint===0||r.constraint>=cfg.floors.constraint)&&r.rss<=cfg.floors.rss&&r.disk>=cfg.floors.disk;
 state.resources.push(r);console.log(JSON.stringify({event:'resource',...r}));assert.ok(r.pass,'Unchanged resource floor refused '+phase);
}
function absent(path){assert.throws(()=>lstatSync(path),{code:'ENOENT'})}
function checkInputs(){
 const source=checkedFile(cfg.source.path,65536),binary=checkedFile(cfg.binary.path,65536),receipt=checkedFile(cfg.acceptedReceipt.path,65536);
 for(const [actual,expected]of [[source,cfg.source],[binary,cfg.binary]]){assert.equal(actual.bytes,expected.bytes);assert.equal(actual.sha256,expected.sha256);assert.deepEqual(actual.identity,expected.identity)}
 assert.equal(receipt.bytes,cfg.acceptedReceipt.bytes);assert.equal(receipt.sha256,cfg.acceptedReceipt.sha256);const prior=JSON.parse(receipt.content);assert.equal(prior.pass,true);assert.equal(prior.nativeLoaded,true);assert.equal(prior.binary.sha256,cfg.binary.sha256);
 assert.equal(git(['rev-parse','HEAD']).toString().trim(),cfg.head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all'],262144).toString().trimEnd(),'');
 const node=checkedFile(process.execPath,512*1024**2,false);assert.equal(node.sha256,'9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a');
}
function rootCurrent(){const s=lstatSync(cfg.runtime,{bigint:true});assert.ok(s.isDirectory()&&!s.isSymbolicLink());assert.deepEqual(stable(s),rootIdentity)}
function register(fd,access){const r={access,identity:null};handles.set(fd,r);const s=fstatSync(fd,{bigint:true});r.identity=full(s);assert.ok(s.isFile()&&s.uid===BigInt(process.getuid())&&(Number(s.mode)&0o7777)===0o600&&s.nlink===1n);assert.deepEqual(full(lstatSync(file,{bigint:true})),r.identity);if(fileIdentity){assert.deepEqual(r.identity,fileIdentity)}else{fileIdentity=r.identity}return s}
function closeOwned(fd){const r=handles.get(fd);assert.ok(r?.identity);const s=fstatSync(fd,{bigint:true});assert.equal(String(s.dev),r.identity.dev);assert.equal(String(s.ino),r.identity.ino);closeSync(fd);handles.delete(fd);state.closed.push({fd,access:r.access})}
function apply(addon,fd,access,flags){const before=fstatSync(fd,{bigint:true}),selected=full(before);state.adapterInvocations++;assert.ok(state.adapterInvocations<=2);assert.equal(addon.applyNoCache(fd,before.dev,before.ino),undefined);state.commandsReportedAccepted++;assert.deepEqual(full(fstatSync(fd,{bigint:true})),selected);state.modeChecks.push({access,flags,pre: selected,post:full(fstatSync(fd,{bigint:true})),callAccepted:true})}
try{
 assert.deepEqual({...process.env},cfg.environment);assert.equal(process.platform,'darwin');assert.equal(process.arch,'arm64');absent(cfg.runtime);absent(join(work,cfg.resultName));
 resources('before-input-check');checkInputs();resources('before-native-load');
 const fresh=checkedFile(cfg.binary.path,65536);assert.equal(fresh.sha256,cfg.binary.sha256);assert.deepEqual(fresh.identity,cfg.binary.identity);
 state.nativeLoadAttempted=true;const addon=createRequire(pathToFileURL(join(work,'descriptor-cache-access-modes-driver-01.mjs')))(cfg.binary.path);state.nativeLoaded=true;assert.deepEqual(Object.getOwnPropertyNames(addon),['applyNoCache']);resources('before-fixture');
 process.umask(0o077);mkdirSync(cfg.runtime,{mode:0o700});const root=lstatSync(cfg.runtime,{bigint:true});assert.ok(root.isDirectory()&&!root.isSymbolicLink()&&root.uid===BigInt(process.getuid())&&(Number(root.mode)&0o777)===0o700);assert.equal(realpathSync(cfg.runtime),cfg.runtime);rootIdentity=stable(root);assert.deepEqual(readdirSync(cfg.runtime),[]);
 const writer=openSync(file,'wx',0o600);register(writer,'write-only');apply(addon,writer,'O_WRONLY','wx');
 let written=0;while(written<data.length){const n=writeSync(writer,data,written,data.length-written,null);assert.ok(n>0);written+=n}fsyncSync(writer);
 const wrote=fstatSync(writer,{bigint:true});assert.equal(Number(wrote.size),data.length);fileIdentity=full(wrote);handles.get(writer).identity=fileIdentity;assert.deepEqual(full(lstatSync(file,{bigint:true})),fileIdentity);closeOwned(writer);
 const flags=constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK,reader=openSync(file,flags);register(reader,'read-only');apply(addon,reader,'O_RDONLY|O_NOFOLLOW|O_NONBLOCK',flags);
 const bytes=Buffer.alloc(data.length);let total=0;while(total<bytes.length){const n=readSync(reader,bytes,total,bytes.length-total,null);assert.ok(n>0);total+=n}const one=Buffer.alloc(1);assert.equal(readSync(reader,one,0,1,null),0);assert.ok(bytes.equals(data));assert.deepEqual(full(fstatSync(reader,{bigint:true})),fileIdentity);state.data={bytes:total,sha256:hash(bytes),matches:true,eof:true};closeOwned(reader);
 assert.equal(state.adapterInvocations,2);assert.equal(state.commandsReportedAccepted,2);checkInputs();resources('after-functional');
}catch(e){mainError=e;state.error=diagnostic(e)}
finally{
 for(const fd of [...handles.keys()]){try{closeOwned(fd)}catch(e){state.errors.push({operation:'close',fd,message:diagnostic(e).message.slice(0,512)})}}
 if(rootIdentity){try{rootCurrent();assert.equal(handles.size,0);assert.deepEqual(readdirSync(cfg.runtime).sort(),fileIdentity?['payload.bin']:[]);if(fileIdentity){assert.deepEqual(full(lstatSync(file,{bigint:true})),fileIdentity);unlinkSync(file);state.removedFile=true}rootCurrent();assert.deepEqual(readdirSync(cfg.runtime),[]);rmdirSync(cfg.runtime);state.removedRoot=true}catch(e){state.errors.push({operation:'cleanup',message:diagnostic(e).message.slice(0,512)});state.preservedRoot=cfg.runtime}}
 state.unresolvedDescriptors=[...handles.keys()];state.cleanupPass=handles.size===0&&state.errors.length===0&&(!rootIdentity||state.removedRoot);
 state.pass=!mainError&&state.modeChecks.length===2&&state.commandsReportedAccepted===2&&state.data?.matches===true&&state.cleanupPass;
 const record=saveNew(cfg.resultName,JSON.stringify(state,null,2)+'\n');console.log(JSON.stringify({event:'result',record,pass:state.pass,nativeLoaded:state.nativeLoaded,compilerInvocations:0,modeChecks:state.modeChecks.map(x=>x.access),accepted:state.commandsReportedAccepted,cleanupPass:state.cleanupPass,error:state.error??null}));if(!state.pass)process.exitCode=1;
}
