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
const scopePin={"name":"descriptor-cache-setup-native-smoke-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-setup-native-smoke-scope-01.json","bytes":17594,"sha256":"b7368646fb24c3d01eff84c271a927d71ffd67b9d1e670559948122f5d86140d","identity":{"dev":"16777234","ino":"525650177","uid":"501","mode":"33152","size":"17594","mtimeNs":"1794025814862803672","ctimeNs":"1794025814862803672"}};
const scoped=checkedFile(scopePin.path,65536);assert.equal(scoped.sha256,scopePin.sha256);assert.deepEqual(scoped.identity,scopePin.identity);const scope=JSON.parse(scoped.content);
assert.equal(scope.target,'prototype');assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'');assert.deepEqual(directoryPin(work),scope.work);
function inputsCurrent(){assert.deepEqual(directoryPin(dirname(scope.nativeBinary.path)),scope.nativeBinaryDirectory);for(const row of scope.inputs){const f=checkedFile(row.path,65536);assert.equal(f.bytes,row.bytes);assert.equal(f.sha256,row.sha256);assert.deepEqual(f.identity,row.identity)}const n=checkedFile(scope.node.path,256*1024**2,false);assert.equal(n.bytes,scope.node.bytes);assert.equal(n.sha256,scope.node.sha256);assert.deepEqual(n.identity,scope.node.identity)}
inputsCurrent();
const prior=checkedFile(scope.previousNumericGreen.path,65536);assert.equal(prior.sha256,scope.previousNumericGreen.sha256);assert.deepEqual(prior.identity,scope.previousNumericGreen.identity);assert.equal(JSON.parse(prior.content).decision,'ACCEPT_NUMERIC_WRITER_VERTICAL_GREEN');
const readGreen=checkedFile(scope.previousPromiseReadGreen.path,65536);assert.equal(readGreen.sha256,scope.previousPromiseReadGreen.sha256);assert.deepEqual(readGreen.identity,scope.previousPromiseReadGreen.identity);assert.equal(JSON.parse(readGreen.content).decision,'ACCEPT_PROMISE_READ_VERTICAL_GREEN');
const handleGreen=checkedFile(scope.previousHandleWriteGreen.path,65536);assert.equal(handleGreen.sha256,scope.previousHandleWriteGreen.sha256);assert.deepEqual(handleGreen.identity,scope.previousHandleWriteGreen.identity);assert.equal(JSON.parse(handleGreen.content).decision,'ACCEPT_FILEHANDLE_WRITE_VERTICAL_GREEN');
const renameProof=checkedFile(scope.previousRenameProof.path,65536);assert.equal(renameProof.sha256,scope.previousRenameProof.sha256);assert.deepEqual(renameProof.identity,scope.previousRenameProof.identity);assert.equal(JSON.parse(renameProof.content).decision,'ACCEPT_FINITE_RENAME_OVERWRITE_CREATOR_PROOF');
const smallPrior=checkedFile(scope.previousSmallPromiseCompatibility.path,65536);assert.equal(smallPrior.sha256,scope.previousSmallPromiseCompatibility.sha256);assert.deepEqual(smallPrior.identity,scope.previousSmallPromiseCompatibility.identity);assert.equal(JSON.parse(smallPrior.content).decision,'ACCEPT_FINITE_SMALL_PROMISE_COMPATIBILITY_CONTROL');
const failurePrior=checkedFile(scope.previousFailureControls.path,65536);assert.equal(failurePrior.sha256,scope.previousFailureControls.sha256);assert.deepEqual(failurePrior.identity,scope.previousFailureControls.identity);assert.equal(JSON.parse(failurePrior.content).decision,'ACCEPT_FINITE_SIX_CASE_FAILURE_CONTROLS');
const closePrior=checkedFile(scope.previousCloseExclusions.path,65536);assert.equal(closePrior.sha256,scope.previousCloseExclusions.sha256);assert.deepEqual(closePrior.identity,scope.previousCloseExclusions.identity);assert.equal(JSON.parse(closePrior.content).decision,'ACCEPT_FINITE_CLOSE_AND_EXCLUSION_CONTROLS');
const result=spawnSync(scope.node.path,scope.argv,{cwd:work,env:scope.env,encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:60000,killSignal:'SIGTERM',maxBuffer:65536});
const stdout=saveNew('descriptor-cache-setup-native-smoke-01.stdout.log',result.stdout??''),stderr=saveNew('descriptor-cache-setup-native-smoke-01.stderr.log',result.stderr??'');let postError=null;
try{inputsCurrent();assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'');assert.deepEqual(directoryPin(work),scope.work)}catch(error){postError={name:error.name,message:String(error.message).slice(0,2048)}}







const classification={nativeSmokeAccepted:false,problems:[]};let cleanup=null,resources=null;
try{
 assert.equal(result.status,0);assert.equal(result.signal,null);assert.equal(result.error,undefined);assert.equal(postError,null);assert.equal(result.stderr,'');const tap=result.stdout;assert.ok(tap.split(/\r?\n/u).includes('ok 1 - '+scope.acceptance.testTitle));assert.equal((tap.match(/^not ok /gm)||[]).length,0);assert.equal((tap.match(/^ok /gm)||[]).length,1);for(const line of ['# tests 1','# pass 1','# fail 0','# cancelled 0','# skipped 0','# todo 0'])assert.ok(tap.split(/\r?\n/u).includes(line));
 const diagnostics=tap.split(/\r?\n/u).flatMap(line=>{const m=/^\s*# (\{.*\})\s*$/u.exec(line);return m?[JSON.parse(m[1])]:[]});assert.equal(diagnostics.length,2);cleanup=diagnostics.find(r=>r.event==='native-bulk-policy-smoke-cleanup');resources=diagnostics.find(r=>r.event==='native-bulk-policy-smoke-resources');assert.ok(cleanup&&resources);
 const c=cleanup;assert.equal(c.primaryError,null);assert.deepEqual(c.cleanupErrors,[]);for(const k of ['writerReturned','writeReturnWasUndefined','callerClosed','drained','restored','sealed','restoredBytesMatch','removed'])assert.equal(c[k],true,k);assert.equal(c.writerErrorType,null);assert.equal(c.writerErrorMessage,null);for(const k of ['rootCreated','artifactAuthenticated','adapterLoaded','writerAttempted','emptyReceiptCaptured','emptyReceiptBound','writerReturned','explicitReadonlyOpened','explicitReadonlyRead','explicitReadonlyClosed','finalReceiptCaptured','sealed','restoredReadVerified','drained','hooksRestored','removed'])assert.equal(c.lifecycle[k],true,k);
 assert.equal(c.artifactPin.path,scope.nativeBinary.path);assert.equal(c.artifactPin.bytes,scope.nativeBinary.bytes);assert.equal(c.artifactPin.sha256,scope.nativeBinary.sha256);assert.deepEqual(c.artifactPin.identity,scope.nativeBinary.identity);assert.deepEqual(c.artifactPin.directory,scope.nativeBinaryDirectory);
 assert.equal(c.callbackCount,4);assert.equal(c.callbackRecords.length,4);assert.deepEqual(c.callbackRecords.map(r=>r.before.size),scope.policy.expectedSelectedSizes);for(const [i,r]of c.callbackRecords.entries()){assert.equal(r.index,i+1);assert.ok(Number.isSafeInteger(r.fd)&&r.fd>=0);assert.equal(r.regular,true);assert.equal(r.uid,String(process.getuid()));assert.equal(r.permissionBits,0o600);assert.equal(r.nlink,'1');assert.equal(r.sameDev,true);assert.equal(r.sameIno,true);assert.equal(r.dev,r.before.dev);assert.equal(r.ino,r.before.ino);assert.deepEqual(r.after,r.before);assert.equal(r.adapterCalled,true);assert.equal(r.adapterReturnedUndefined,true);assert.equal(r.errorType,null);assert.equal(r.errorMessage,null)}
 const empty=c.candidateReceipt,first=c.callbackRecords[0];assert.ok(empty);assert.equal(empty.epochStable,true);assert.deepEqual(empty.fdBefore,first.before);assert.deepEqual(empty.fdAfter,first.before);for(const k of ['dev','ino','uid','ctimeNs'])assert.equal(empty.entry[k],first.before[k]);assert.equal(empty.entry.mode,Number(first.before.mode));assert.equal(empty.entry.bytes,0);assert.equal(empty.entry.sha256,hash(Buffer.alloc(0)));assert.deepEqual(empty.totals,{files:1,directories:1,bytes:0,symlinks:0});assert.equal(empty.root,c.root);assert.equal(empty.canonical,c.root);
 assert.equal(c.preWriterSnapshot.mutationEvents,0);assert.equal(c.postWriterSnapshot.mutationEvents,2);assert.notEqual(c.postWriterSnapshot.eventSha256,c.preWriterSnapshot.eventSha256);const schema=['createdDirectories','createdFiles','eventSha256','failed','installed','liveBytes','liveDirectories','liveFiles','mutationEvents','openDescriptors','openFileHandles','pendingOperations','removedDirectories','removedFiles','restored','trackedEntries'].sort();for(const s of [c.preWriterSnapshot,c.postWriterSnapshot,c.readonlyBefore,c.readonlyAfter,c.postCaptureSnapshot,c.cleanupSnapshot]){assert.deepEqual(Object.keys(s).sort(),schema);assert.equal(s.failed,false)}
 for(const s of [c.readonlyBefore,c.readonlyAfter,c.postCaptureSnapshot,c.cleanupSnapshot]){assert.equal(s.mutationEvents,c.postWriterSnapshot.mutationEvents);assert.equal(s.eventSha256,c.postWriterSnapshot.eventSha256)}assert.equal(c.readonlyAfter.openDescriptors,1);for(const s of [c.postWriterSnapshot,c.postCaptureSnapshot,c.cleanupSnapshot])for(const k of ['openDescriptors','openFileHandles','pendingOperations'])assert.equal(s[k],0);assert.equal(c.cleanupSnapshot.restored,true);assert.equal(c.cleanupSnapshot.installed,false);
 for(const p of [c.prePolicy,c.postPolicy,c.postCapturePolicy]){assert.equal(p.enabled,true);assert.equal(p.thresholdBytes,1048576);assert.equal(p.errors,0);assert.equal(p.unknownOutcomes,0);assert.match(p.eventSha256,/^[a-f0-9]{64}$/u)}assert.equal(c.prePolicy.attempts,0);assert.equal(c.prePolicy.returnedUndefined,0);assert.equal(c.postPolicy.attempts,2);assert.equal(c.postPolicy.returnedUndefined,2);assert.equal(c.postCapturePolicy.attempts,4);assert.equal(c.postCapturePolicy.returnedUndefined,4);assert.notEqual(c.postCapturePolicy.eventSha256,c.prePolicy.eventSha256);
 assert.deepEqual(c.receipt.totals,{files:1,directories:1,bytes:1048576,symlinks:0});assert.equal(c.receipt.root,c.root);assert.equal(c.receipt.canonical,c.root);assert.equal(c.receipt.entry.kind,'file');assert.equal(c.receipt.entry.bytes,1048576);assert.equal(c.receipt.entry.sha256,hash(Buffer.alloc(1048576,0x5a)));assert.equal(Number(c.receipt.entry.mode)&0o7777,0o600);for(const k of ['dev','ino','uid'])assert.equal(c.receipt.entry[k],first.before[k]);assert.ok(Number.isSafeInteger(c.callerFd)&&c.callerFd>=0);assert.equal(c.callerFd,c.callbackRecords[2].fd);
 assert.ok(c.root.startsWith(work+'/tockteam-user-raycast-roster-')&&c.root.endsWith('.noindex'));assert.throws(()=>lstatSync(c.root),{code:'ENOENT'});assert.deepEqual(resources.samples.map(s=>s.phase),scope.resources.samples);assert.equal(resources.samples.length,2);for(const s of resources.samples)assert.ok(s.pass&&s.total>=8589934592&&s.free>=536870912&&s.available>=4294967296&&(s.constraint===0||s.constraint>=4294967296)&&s.rss<=2147483648&&s.disk>=12884901888);
 classification.nativeSmokeAccepted=true;
}catch(error){classification.problems.push({name:error.name,message:String(error.message).slice(0,2048)})}
const record=saveNew('descriptor-cache-setup-native-smoke-result-01.json',JSON.stringify({schema:'bulk-policy-native-smoke-test-run/v1',target:scope.target,scope:scopePin,child:{status:result.status,signal:result.signal,pid:result.pid,error:result.error?{name:result.error.name,code:result.error.code,message:result.error.message}:null},stdout,stderr,postError,classification,cleanup,resources,notActualToolTerminal:true,wholeGoalComplete:false},null,2)+'\n');console.log(JSON.stringify({record,childStatus:result.status,childSignal:result.signal,classification,stdout,stderr,postError}));process.exitCode=classification.nativeSmokeAccepted?0:2;
