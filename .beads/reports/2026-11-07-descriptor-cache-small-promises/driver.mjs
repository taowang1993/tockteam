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
const scopePin={"name":"descriptor-cache-setup-small-promises-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-setup-small-promises-scope-01.json","bytes":12813,"sha256":"3a3b2528f1611fad646c32ae25fdac8581a3806f2344f91b5e30c4fd46885d9b","identity":{"dev":"16777234","ino":"525643618","uid":"501","mode":"33152","size":"12813","mtimeNs":"1794023357345845341","ctimeNs":"1794023357345845341"}};
const scoped=checkedFile(scopePin.path,65536);assert.equal(scoped.sha256,scopePin.sha256);assert.deepEqual(scoped.identity,scopePin.identity);const scope=JSON.parse(scoped.content);
assert.equal(scope.target,'prototype');assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'');assert.deepEqual(directoryPin(work),scope.work);
function inputsCurrent(){for(const row of scope.inputs){const f=checkedFile(row.path,65536);assert.equal(f.bytes,row.bytes);assert.equal(f.sha256,row.sha256);assert.deepEqual(f.identity,row.identity)}const n=checkedFile(scope.node.path,256*1024**2,false);assert.equal(n.bytes,scope.node.bytes);assert.equal(n.sha256,scope.node.sha256);assert.deepEqual(n.identity,scope.node.identity)}
inputsCurrent();
const prior=checkedFile(scope.previousNumericGreen.path,65536);assert.equal(prior.sha256,scope.previousNumericGreen.sha256);assert.deepEqual(prior.identity,scope.previousNumericGreen.identity);assert.equal(JSON.parse(prior.content).decision,'ACCEPT_NUMERIC_WRITER_VERTICAL_GREEN');
const readGreen=checkedFile(scope.previousPromiseReadGreen.path,65536);assert.equal(readGreen.sha256,scope.previousPromiseReadGreen.sha256);assert.deepEqual(readGreen.identity,scope.previousPromiseReadGreen.identity);assert.equal(JSON.parse(readGreen.content).decision,'ACCEPT_PROMISE_READ_VERTICAL_GREEN');
const handleGreen=checkedFile(scope.previousHandleWriteGreen.path,65536);assert.equal(handleGreen.sha256,scope.previousHandleWriteGreen.sha256);assert.deepEqual(handleGreen.identity,scope.previousHandleWriteGreen.identity);assert.equal(JSON.parse(handleGreen.content).decision,'ACCEPT_FILEHANDLE_WRITE_VERTICAL_GREEN');
const renameProof=checkedFile(scope.previousRenameProof.path,65536);assert.equal(renameProof.sha256,scope.previousRenameProof.sha256);assert.deepEqual(renameProof.identity,scope.previousRenameProof.identity);assert.equal(JSON.parse(renameProof.content).decision,'ACCEPT_FINITE_RENAME_OVERWRITE_CREATOR_PROOF');
const result=spawnSync(scope.node.path,scope.argv,{cwd:work,env:scope.env,encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:60000,killSignal:'SIGTERM',maxBuffer:65536});
const stdout=saveNew('descriptor-cache-setup-small-promises-01.stdout.log',result.stdout??''),stderr=saveNew('descriptor-cache-setup-small-promises-01.stderr.log',result.stderr??'');let postError=null;
try{inputsCurrent();assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'');assert.deepEqual(directoryPin(work),scope.work)}catch(error){postError={name:error.name,message:String(error.message).slice(0,2048)}}




const classification={smallPromiseCompatibilityAccepted:false,problems:[]};let cleanup=null,resources=null;
try{
 assert.equal(result.status,0);assert.equal(result.signal,null);assert.equal(result.error,undefined);assert.equal(postError,null);assert.equal(result.stderr,'');
 const tap=result.stdout;assert.ok(/^ok 1 - Small FileHandle Promises Preserve Ordinary Metadata Operations$/m.test(tap));assert.equal((tap.match(/^not ok /gm)||[]).length,0);assert.equal((tap.match(/^ok /gm)||[]).length,1);for(const line of ['# tests 1','# pass 1','# fail 0','# cancelled 0','# skipped 0','# todo 0'])assert.ok(tap.split(/\r?\n/u).includes(line));
 const diagnostics=tap.split(/\r?\n/u).flatMap(line=>{const m=/^\s*# (\{.*\})\s*$/u.exec(line);return m?[JSON.parse(m[1])]:[]});assert.equal(diagnostics.length,2);cleanup=diagnostics.find(r=>r.event==='small-promises-cleanup');resources=diagnostics.find(r=>r.event==='small-promises-resources');assert.ok(cleanup&&resources);
 assert.equal(cleanup.primaryError,null);assert.deepEqual(cleanup.cleanupErrors,[]);assert.equal(cleanup.removed,true);assert.equal(cleanup.drained,true);assert.equal(cleanup.restored,true);for(const key of scope.acceptance.requireLifecycleFlags)assert.equal(cleanup.lifecycle[key],true);
 assert.equal(cleanup.payloadBytes,17);assert.deepEqual(cleanup.openCalls,[{arity:3,flags:'wx',modeWasUndefined:false,modeValue:0o600},{arity:3,flags:'r',modeWasUndefined:true,modeValue:null}]);
 for(const key of ['wxPromiseNative','readPromiseNative','wxPromiseMatched','readPromiseMatched','writePromiseNative','syncPromiseNative','writeClosePromiseNative','readClosePromiseNative','writeResultIsUndefined','syncResultIsUndefined','writeCloseResultIsUndefined','readCloseResultIsUndefined','writeHandleClosed','readHandleClosed','writeHandleRetired','readHandleRetired'])assert.equal(cleanup[key],true);
 for(const fd of [cleanup.writeHandleFd,cleanup.readHandleFd])assert.ok(Number.isSafeInteger(fd)&&fd>=0);
 assert.deepEqual(cleanup.readOnlyBefore,cleanup.readOnlyAfter);assert.equal(cleanup.readOnlyBefore.mutationEvents,3);assert.match(cleanup.readOnlyBefore.eventSha256,/^[a-f0-9]{64}$/u);
 for(const s of [cleanup.readOnlyAfter,cleanup.postReadSnapshot,cleanup.cleanupSnapshot]){assert.equal(s.openDescriptors,0);assert.equal(s.openFileHandles,0);assert.equal(s.pendingOperations,0);assert.equal(s.mutationEvents,cleanup.readOnlyBefore.mutationEvents);assert.equal(s.eventSha256,cleanup.readOnlyBefore.eventSha256)}assert.equal(cleanup.postReadSnapshot.failed,false);assert.equal(cleanup.cleanupSnapshot.failed,false);assert.equal(cleanup.cleanupSnapshot.restored,true);
 const p=cleanup.postReadPolicySnapshot;assert.deepEqual(p,cleanup.prePolicySnapshot);assert.equal(p.enabled,true);assert.equal(p.thresholdBytes,1048576);for(const k of ['attempts','returnedUndefined','errors','unknownOutcomes'])assert.equal(p[k],0);assert.match(p.eventSha256,/^[a-f0-9]{64}$/u);assert.deepEqual(cleanup.policyCalls,[]);assert.equal(cleanup.ordinaryReadCallbackCountBefore,0);assert.equal(cleanup.ordinaryReadCallbackCountAfter,0);
 assert.deepEqual(cleanup.receipt.totals,{files:1,directories:1,bytes:17,symlinks:0});assert.match(cleanup.receipt.sha256,/^[a-f0-9]{64}$/u);assert.equal(cleanup.readResultLength,17);assert.equal(cleanup.restoredHash,hash(Buffer.from('{"fixture":true}\n')));
 assert.ok(cleanup.root.startsWith(work+'/tockteam-user-raycast-roster-')&&cleanup.root.endsWith('.noindex'));assert.throws(()=>lstatSync(cleanup.root),{code:'ENOENT'});assert.deepEqual(resources.samples.map(s=>s.phase),scope.resources.samples);for(const s of resources.samples)assert.ok(s.pass&&s.total>=8589934592&&s.free>=536870912&&s.available>=4294967296&&(s.constraint===0||s.constraint>=4294967296)&&s.rss<=2147483648&&s.disk>=12884901888);
 classification.smallPromiseCompatibilityAccepted=true;
}catch(error){classification.problems.push({name:error.name,message:String(error.message).slice(0,2048)})}
const record=saveNew('descriptor-cache-setup-small-promises-result-01.json',JSON.stringify({schema:'bulk-policy-small-promises-test-run/v1',target:scope.target,scope:scopePin,child:{status:result.status,signal:result.signal,pid:result.pid,error:result.error?{name:result.error.name,code:result.error.code,message:result.error.message}:null},stdout,stderr,postError,classification,cleanup,resources,notActualToolTerminal:true,wholeGoalComplete:false},null,2)+'\n');
console.log(JSON.stringify({record,childStatus:result.status,childSignal:result.signal,classification,stdout,stderr,postError}));process.exitCode=classification.smallPromiseCompatibilityAccepted?0:2;
