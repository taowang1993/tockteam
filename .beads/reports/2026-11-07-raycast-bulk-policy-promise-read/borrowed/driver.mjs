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
const scopePin={"name":"descriptor-cache-setup-borrowed-failure-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-setup-borrowed-failure-scope-01.json","bytes":11744,"sha256":"6350e9b652d4da7323af19842f130047399282944fd21127a05760579e64e644","identity":{"dev":"16777234","ino":"525641503","uid":"501","mode":"33152","size":"11744","mtimeNs":"1794020395829460533","ctimeNs":"1794020395829460533"}};
const scoped=checkedFile(scopePin.path,65536);assert.equal(scoped.sha256,scopePin.sha256);assert.deepEqual(scoped.identity,scopePin.identity);const scope=JSON.parse(scoped.content);
assert.equal(scope.target,'prototype');assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'');assert.deepEqual(directoryPin(work),scope.work);
function inputsCurrent(){for(const row of scope.inputs){const f=checkedFile(row.path,65536);assert.equal(f.bytes,row.bytes);assert.equal(f.sha256,row.sha256);assert.deepEqual(f.identity,row.identity)}const n=checkedFile(scope.node.path,256*1024**2,false);assert.equal(n.bytes,scope.node.bytes);assert.equal(n.sha256,scope.node.sha256);assert.deepEqual(n.identity,scope.node.identity)}
inputsCurrent();
const prior=checkedFile(scope.previousNumericGreen.path,65536);assert.equal(prior.sha256,scope.previousNumericGreen.sha256);assert.deepEqual(prior.identity,scope.previousNumericGreen.identity);assert.equal(JSON.parse(prior.content).decision,'ACCEPT_NUMERIC_WRITER_VERTICAL_GREEN');
const readGreen=checkedFile(scope.previousPromiseReadGreen.path,65536);assert.equal(readGreen.sha256,scope.previousPromiseReadGreen.sha256);assert.deepEqual(readGreen.identity,scope.previousPromiseReadGreen.identity);assert.equal(JSON.parse(readGreen.content).decision,'ACCEPT_PROMISE_READ_VERTICAL_GREEN');
const result=spawnSync(scope.node.path,scope.argv,{cwd:work,env:scope.env,encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:60000,killSignal:'SIGTERM',maxBuffer:65536});
const stdout=saveNew('descriptor-cache-setup-borrowed-failure-01.stdout.log',result.stdout??''),stderr=saveNew('descriptor-cache-setup-borrowed-failure-01.stderr.log',result.stderr??'');let postError=null;
try{inputsCurrent();assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'');assert.deepEqual(directoryPin(work),scope.work)}catch(error){postError={name:error.name,message:String(error.message).slice(0,2048)}}


const classification={custodyCheckAccepted:false,problems:[]};let cleanup=null,resources=null;
try{
 assert.equal(result.status,0);assert.equal(result.signal,null);assert.equal(result.error,undefined);assert.equal(postError,null);assert.equal(result.stderr,'');
 const tap=result.stdout;assert.ok(/^ok 1 - Bulk Policy Failure Leaves a Borrowed Descriptor with Its Caller$/m.test(tap));assert.equal((tap.match(/^not ok /gm)||[]).length,0);assert.equal((tap.match(/^ok /gm)||[]).length,1);for(const line of ['# tests 1','# pass 1','# fail 0','# cancelled 0','# skipped 0','# todo 0'])assert.ok(tap.split(/\r?\n/u).includes(line));
 const diagnostics=tap.split(/\r?\n/u).flatMap(line=>{const m=/^\s*# (\{.*\})\s*$/u.exec(line);return m?[JSON.parse(m[1])]:[]});assert.equal(diagnostics.length,2);cleanup=diagnostics.find(r=>r.event==='bulk-borrowed-descriptor-failure-cleanup');resources=diagnostics.find(r=>r.event==='bulk-borrowed-descriptor-resources');assert.ok(cleanup&&resources);
 assert.equal(cleanup.primaryError,null);assert.deepEqual(cleanup.cleanupErrors,[]);assert.equal(cleanup.removed,true);assert.equal(cleanup.drained,true);assert.equal(cleanup.restored,true);for(const key of scope.acceptance.requireLifecycleFlags)assert.equal(cleanup.lifecycle[key],true);
 assert.ok(Number.isSafeInteger(cleanup.callerFd)&&cleanup.callerFd>=0);assert.equal(cleanup.callbackCount,1);assert.equal(cleanup.writeReturned,false);assert.equal(cleanup.writeErrorIsInjected,true);assert.equal(cleanup.writeError,'injected borrowed-descriptor policy refusal');assert.deepEqual(cleanup.injectedErrorDataFlags,{policyAttempted:true,policyCallAccepted:false,policyAttemptedOwnData:true,policyCallAcceptedOwnData:true});
 const c=cleanup.callbackRecord,b=cleanup.candidateReceiptBinding,probe=cleanup.postAttemptFstat;assert.equal(c.fd,cleanup.callerFd);assert.equal(c.devType,'bigint');assert.equal(c.inoType,'bigint');assert.equal(c.dev,c.actualDev);assert.equal(c.ino,c.actualIno);assert.equal(c.uid,String(process.getuid()));assert.equal(c.regular,true);assert.equal(c.permissionBits,0o600);assert.equal(c.nlink,'1');assert.equal(c.size,'0');
 assert.equal(b.entryMatchesFd,true);assert.equal(b.receiptMatchesRoot,true);assert.equal(b.entryPath,'payload.bin');assert.equal(b.entryKind,'file');assert.equal(b.entryDev,c.dev);assert.equal(b.entryIno,c.ino);assert.equal(b.entryUid,c.uid);assert.equal(String(b.entryMode),b.fdBefore.mode);assert.equal(b.entryCtimeNs,b.fdBefore.ctimeNs);assert.equal(b.entryBytes,0);assert.equal(b.entrySha256,hash(Buffer.alloc(0)));assert.equal(b.receiptOwner.path,cleanup.root);assert.equal(b.receiptOwner.canonical,cleanup.root);assert.equal(b.receiptOwner.uid,String(process.getuid()));assert.equal(b.receiptOwner.mode&0o7777,0o700);assert.deepEqual(b.fdAfter,b.fdBefore);
 assert.equal(probe.fd,cleanup.callerFd);assert.equal(probe.open,true);assert.equal(probe.regular,true);assert.equal(probe.nlink,'1');assert.equal(probe.size,'0');assert.deepEqual(Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(key=>[key,probe[key]])),b.fdBefore);
 assert.equal(cleanup.callerCloseCompleted,true);assert.deepEqual(cleanup.postCallerCloseProbe,{open:false,code:'EBADF'});
 const pre=cleanup.preAttemptSnapshot,post=cleanup.postAttemptSnapshot;assert.equal(pre.failed,false);assert.equal(pre.openDescriptors,1);assert.equal(post.failed,true);assert.equal(post.openDescriptors,1);for(const s of [pre,post]){assert.equal(s.openFileHandles,0);assert.equal(s.pendingOperations,0)}
 for(const s of [cleanup.cleanupSnapshot,cleanup.restoredSnapshot]){assert.equal(s.failed,true);assert.equal(s.openDescriptors,0);assert.equal(s.openFileHandles,0);assert.equal(s.pendingOperations,0)}assert.equal(cleanup.restoredSnapshot.restored,true);
 assert.deepEqual(Object.keys(post).sort(),['createdDirectories','createdFiles','eventSha256','failed','installed','liveBytes','liveDirectories','liveFiles','mutationEvents','openDescriptors','openFileHandles','pendingOperations','removedDirectories','removedFiles','restored','trackedEntries'].sort());
 for(const s of [post,cleanup.cleanupSnapshot,cleanup.restoredSnapshot]){assert.equal(s.mutationEvents,pre.mutationEvents);assert.equal(s.eventSha256,pre.eventSha256)}
 const p=cleanup.postAttemptPolicySnapshot,p0=cleanup.preAttemptPolicySnapshot;assert.equal(p0.attempts,0);assert.equal(p.enabled,true);assert.equal(p.thresholdBytes,1048576);for(const [key,value]of Object.entries(scope.acceptance.expectedPolicyLedger))assert.equal(p[key],value);assert.match(p.eventSha256,/^[a-f0-9]{64}$/u);assert.notEqual(p.eventSha256,p0.eventSha256);
 assert.ok(cleanup.root.startsWith(work+'/tockteam-user-raycast-roster-')&&cleanup.root.endsWith('.noindex'));assert.throws(()=>lstatSync(cleanup.root),{code:'ENOENT'});assert.deepEqual(resources.samples.map(s=>s.phase),scope.resources.samples);for(const s of resources.samples)assert.ok(s.pass&&s.total>=8589934592&&s.free>=536870912&&s.available>=4294967296&&(s.constraint===0||s.constraint>=4294967296)&&s.rss<=2147483648&&s.disk>=12884901888);
 classification.custodyCheckAccepted=true;
}catch(error){classification.problems.push({name:error.name,message:String(error.message).slice(0,2048)})}
const record=saveNew('descriptor-cache-setup-borrowed-failure-result-01.json',JSON.stringify({schema:'bulk-policy-borrowed-custody-test-run/v1',target:scope.target,scope:scopePin,child:{status:result.status,signal:result.signal,pid:result.pid,error:result.error?{name:result.error.name,code:result.error.code,message:result.error.message}:null},stdout,stderr,postError,classification,cleanup,resources,notActualToolTerminal:true,injectedFlagsAreNotActualNativeState:true,wholeGoalComplete:false},null,2)+'\n');
console.log(JSON.stringify({record,childStatus:result.status,childSignal:result.signal,classification,stdout,stderr,postError}));process.exitCode=classification.custodyCheckAccepted?0:2;
