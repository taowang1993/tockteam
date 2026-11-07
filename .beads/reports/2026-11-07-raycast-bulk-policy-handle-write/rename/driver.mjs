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



import {spawnSync} from 'node:child_process';
const scopePin={"name":"descriptor-cache-setup-rename-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-setup-rename-scope-01.json","bytes":12252,"sha256":"34a5430258f21bf68720c406d16601bd91513cb437c1df86a6e75a0a40a9aabe","identity":{"dev":"16777234","ino":"525642694","uid":"501","mode":"33152","size":"12252","mtimeNs":"1794022305786581620","ctimeNs":"1794022305786581620"}};
const scoped=checkedFile(scopePin.path,65536);assert.equal(scoped.sha256,scopePin.sha256);assert.deepEqual(scoped.identity,scopePin.identity);const scope=JSON.parse(scoped.content);
assert.equal(scope.target,'prototype');assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'');assert.deepEqual(directoryPin(work),scope.work);
function inputsCurrent(){for(const row of scope.inputs){const f=checkedFile(row.path,65536);assert.equal(f.bytes,row.bytes);assert.equal(f.sha256,row.sha256);assert.deepEqual(f.identity,row.identity)}const n=checkedFile(scope.node.path,256*1024**2,false);assert.equal(n.bytes,scope.node.bytes);assert.equal(n.sha256,scope.node.sha256);assert.deepEqual(n.identity,scope.node.identity)}
inputsCurrent();
const prior=checkedFile(scope.previousNumericGreen.path,65536);assert.equal(prior.sha256,scope.previousNumericGreen.sha256);assert.deepEqual(prior.identity,scope.previousNumericGreen.identity);assert.equal(JSON.parse(prior.content).decision,'ACCEPT_NUMERIC_WRITER_VERTICAL_GREEN');
const readGreen=checkedFile(scope.previousPromiseReadGreen.path,65536);assert.equal(readGreen.sha256,scope.previousPromiseReadGreen.sha256);assert.deepEqual(readGreen.identity,scope.previousPromiseReadGreen.identity);assert.equal(JSON.parse(readGreen.content).decision,'ACCEPT_PROMISE_READ_VERTICAL_GREEN');
const handleGreen=checkedFile(scope.previousHandleWriteGreen.path,65536);assert.equal(handleGreen.sha256,scope.previousHandleWriteGreen.sha256);assert.deepEqual(handleGreen.identity,scope.previousHandleWriteGreen.identity);assert.equal(JSON.parse(handleGreen.content).decision,'ACCEPT_FILEHANDLE_WRITE_VERTICAL_GREEN');
const result=spawnSync(scope.node.path,scope.argv,{cwd:work,env:scope.env,encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:60000,killSignal:'SIGTERM',maxBuffer:65536});
const stdout=saveNew('descriptor-cache-setup-rename-01.stdout.log',result.stdout??''),stderr=saveNew('descriptor-cache-setup-rename-01.stderr.log',result.stderr??'');let postError=null;
try{inputsCurrent();assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'');assert.deepEqual(directoryPin(work),scope.work)}catch(error){postError={name:error.name,message:String(error.message).slice(0,2048)}}



const classification={renameProofAccepted:false,problems:[]};let cleanup=null,resources=null;
try{
 assert.equal(result.status,0);assert.equal(result.signal,null);assert.equal(result.error,undefined);assert.equal(postError,null);assert.equal(result.stderr,'');
 const tap=result.stdout;assert.ok(/^ok 1 - Bulk Rename Verifies the Moved Source Creator at Both Paths$/m.test(tap));assert.equal((tap.match(/^not ok /gm)||[]).length,0);assert.equal((tap.match(/^ok /gm)||[]).length,1);for(const line of ['# tests 1','# pass 1','# fail 0','# cancelled 0','# skipped 0','# todo 0'])assert.ok(tap.split(/\r?\n/u).includes(line));
 const diagnostics=tap.split(/\r?\n/u).flatMap(line=>{const m=/^\s*# (\{.*\})\s*$/u.exec(line);return m?[JSON.parse(m[1])]:[]});assert.equal(diagnostics.length,2);cleanup=diagnostics.find(r=>r.event==='bulk-rename-policy-cleanup');resources=diagnostics.find(r=>r.event==='bulk-rename-policy-resources');assert.ok(cleanup&&resources);assert.equal(cleanup.primaryError,null);assert.deepEqual(cleanup.cleanupErrors,[]);assert.equal(cleanup.removed,true);for(const key of scope.acceptance.requireLifecycleFlags)assert.equal(cleanup.lifecycle[key],true);
 const source=cleanup.root+'/source.bin',destination=cleanup.root+'/destination.bin',src=cleanup.sourceCreator,dst=cleanup.destinationCreator,moved=cleanup.destinationAfterRename,payloadHash=hash(Buffer.alloc(1048576,0x5a));
 assert.equal(cleanup.distinctCreators,true);assert.notDeepEqual([src.dev,src.ino],[dst.dev,dst.ino]);assert.equal(src.path,'source.bin');assert.equal(dst.path,'destination.bin');
 for(const row of [src,dst,moved]){assert.equal(row.kind,'file');assert.equal(row.uid,String(process.getuid()));assert.match(row.dev,/^[0-9]+$/u);assert.match(row.ino,/^[0-9]+$/u);assert.equal(row.mode&0o7777,0o600)}
 assert.equal(src.bytes,1048576);assert.equal(src.sha256,payloadHash);assert.equal(dst.bytes,29);assert.equal(dst.sha256,hash(Buffer.from('existing destination fixture\n')));assert.equal(moved.path,'destination.bin');for(const key of ['dev','ino','uid','mode','bytes','sha256'])assert.equal(moved[key],src[key]);
 assert.equal(cleanup.renameResultWasUndefined,true);assert.equal(cleanup.sourceAbsentAfterRename,true);assert.deepEqual(cleanup.preReceipt.totals,{files:2,directories:1,bytes:1048605,symlinks:0});assert.deepEqual(cleanup.postReceipt.totals,{files:1,directories:1,bytes:1048576,symlinks:0});assert.match(cleanup.preReceipt.sha256,/^[a-f0-9]{64}$/u);assert.match(cleanup.postReceipt.sha256,/^[a-f0-9]{64}$/u);
 const pre=cleanup.preRenameSnapshot,post=cleanup.postRenameSnapshot,settled=cleanup.cleanupSnapshot;for(const s of [pre,post,settled]){assert.equal(s.failed,false);assert.equal(s.openDescriptors,0);assert.equal(s.openFileHandles,0);assert.equal(s.pendingOperations,0)}
 assert.equal(pre.liveFiles,2);assert.equal(post.liveFiles,1);assert.equal(pre.liveBytes,1048605);assert.equal(post.liveBytes,1048576);assert.equal(post.mutationEvents,pre.mutationEvents+1);assert.notEqual(post.eventSha256,pre.eventSha256);assert.equal(settled.mutationEvents,post.mutationEvents);assert.equal(settled.eventSha256,post.eventSha256);assert.equal(settled.restored,true);
 assert.ok(Array.isArray(cleanup.openRows)&&cleanup.openRows.length<=128);assert.equal(cleanup.policyCalls.length,6);assert.deepEqual(cleanup.policyCalls.map(c=>c.phase),['source-seed','source-seed','pre-receipt','rename','rename','post-receipt']);const rename=cleanup.policyCalls.filter(c=>c.phase==='rename');assert.deepEqual(rename.map(c=>c.path),[source,destination]);
 for(const [i,c] of cleanup.policyCalls.entries()){assert.equal(c.fdOpen,true);assert.equal(c.devType,'bigint');assert.equal(c.inoType,'bigint');assert.equal(c.dev,src.dev);assert.equal(c.ino,src.ino);assert.equal(c.actualDev,src.dev);assert.equal(c.actualIno,src.ino);assert.equal(c.uid,src.uid);assert.equal(c.regular,true);assert.equal(c.permissionBits,0o600);assert.equal(c.nlink,'1');assert.equal(c.flags,i===0?'wx':260);assert.equal(c.size,i===0?'0':'1048576');assert.ok(cleanup.openRows.some(r=>r.fd===c.fd&&r.path===c.path&&r.flags===c.flags&&r.phase===c.phase))}
 assert.equal(cleanup.restoredReadHash,payloadHash);assert.equal(cleanup.callbacksBeforeRestoredRead,6);assert.equal(cleanup.callbacksAfterRestoredRead,6);
 assert.ok(cleanup.root.startsWith(work+'/tockteam-user-raycast-roster-')&&cleanup.root.endsWith('.noindex'));assert.throws(()=>lstatSync(cleanup.root),{code:'ENOENT'});assert.deepEqual(resources.samples.map(s=>s.phase),scope.resources.samples);for(const s of resources.samples)assert.ok(s.pass&&s.total>=8589934592&&s.free>=536870912&&s.available>=4294967296&&(s.constraint===0||s.constraint>=4294967296)&&s.rss<=2147483648&&s.disk>=12884901888);
 classification.renameProofAccepted=true;
}catch(error){classification.problems.push({name:error.name,message:String(error.message).slice(0,2048)})}
const record=saveNew('descriptor-cache-setup-rename-result-01.json',JSON.stringify({schema:'bulk-policy-rename-test-run/v1',target:scope.target,scope:scopePin,child:{status:result.status,signal:result.signal,pid:result.pid,error:result.error?{name:result.error.name,code:result.error.code,message:result.error.message}:null},stdout,stderr,postError,classification,cleanup,resources,notActualToolTerminal:true,wholeGoalComplete:false},null,2)+'\n');
console.log(JSON.stringify({record,childStatus:result.status,childSignal:result.signal,classification,stdout,stderr,postError}));process.exitCode=classification.renameProofAccepted?0:2;
