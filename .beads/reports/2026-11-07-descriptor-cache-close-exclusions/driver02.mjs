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
const scopePin={"name":"descriptor-cache-setup-close-exclusions-scope-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-setup-close-exclusions-scope-02.json","bytes":15498,"sha256":"41189992668e75839852dffb1e36527d41fcfcf11d3f70d26052d2c754c8b835","identity":{"dev":"16777234","ino":"525644901","uid":"501","mode":"33152","size":"15498","mtimeNs":"1794025384787925394","ctimeNs":"1794025384787925394"}};
const scoped=checkedFile(scopePin.path,65536);assert.equal(scoped.sha256,scopePin.sha256);assert.deepEqual(scoped.identity,scopePin.identity);const scope=JSON.parse(scoped.content);
assert.equal(scope.target,'prototype');assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'');assert.deepEqual(directoryPin(work),scope.work);
function inputsCurrent(){for(const row of scope.inputs){const f=checkedFile(row.path,65536);assert.equal(f.bytes,row.bytes);assert.equal(f.sha256,row.sha256);assert.deepEqual(f.identity,row.identity)}const n=checkedFile(scope.node.path,256*1024**2,false);assert.equal(n.bytes,scope.node.bytes);assert.equal(n.sha256,scope.node.sha256);assert.deepEqual(n.identity,scope.node.identity)}
inputsCurrent();
const prior=checkedFile(scope.previousNumericGreen.path,65536);assert.equal(prior.sha256,scope.previousNumericGreen.sha256);assert.deepEqual(prior.identity,scope.previousNumericGreen.identity);assert.equal(JSON.parse(prior.content).decision,'ACCEPT_NUMERIC_WRITER_VERTICAL_GREEN');
const readGreen=checkedFile(scope.previousPromiseReadGreen.path,65536);assert.equal(readGreen.sha256,scope.previousPromiseReadGreen.sha256);assert.deepEqual(readGreen.identity,scope.previousPromiseReadGreen.identity);assert.equal(JSON.parse(readGreen.content).decision,'ACCEPT_PROMISE_READ_VERTICAL_GREEN');
const handleGreen=checkedFile(scope.previousHandleWriteGreen.path,65536);assert.equal(handleGreen.sha256,scope.previousHandleWriteGreen.sha256);assert.deepEqual(handleGreen.identity,scope.previousHandleWriteGreen.identity);assert.equal(JSON.parse(handleGreen.content).decision,'ACCEPT_FILEHANDLE_WRITE_VERTICAL_GREEN');
const renameProof=checkedFile(scope.previousRenameProof.path,65536);assert.equal(renameProof.sha256,scope.previousRenameProof.sha256);assert.deepEqual(renameProof.identity,scope.previousRenameProof.identity);assert.equal(JSON.parse(renameProof.content).decision,'ACCEPT_FINITE_RENAME_OVERWRITE_CREATOR_PROOF');
const smallPrior=checkedFile(scope.previousSmallPromiseCompatibility.path,65536);assert.equal(smallPrior.sha256,scope.previousSmallPromiseCompatibility.sha256);assert.deepEqual(smallPrior.identity,scope.previousSmallPromiseCompatibility.identity);assert.equal(JSON.parse(smallPrior.content).decision,'ACCEPT_FINITE_SMALL_PROMISE_COMPATIBILITY_CONTROL');
const failurePrior=checkedFile(scope.previousFailureControls.path,65536);assert.equal(failurePrior.sha256,scope.previousFailureControls.sha256);assert.deepEqual(failurePrior.identity,scope.previousFailureControls.identity);assert.equal(JSON.parse(failurePrior.content).decision,'ACCEPT_FINITE_SIX_CASE_FAILURE_CONTROLS');
const result=spawnSync(scope.node.path,scope.argv,{cwd:work,env:scope.env,encoding:'utf8',stdio:['ignore','pipe','pipe'],timeout:60000,killSignal:'SIGTERM',maxBuffer:65536});
const stdout=saveNew('descriptor-cache-setup-close-exclusions-01.stdout.log',result.stdout??''),stderr=saveNew('descriptor-cache-setup-close-exclusions-01.stderr.log',result.stderr??'');let postError=null;
try{inputsCurrent();assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).toString(),'');assert.deepEqual(directoryPin(work),scope.work)}catch(error){postError={name:error.name,message:String(error.message).slice(0,2048)}}






const classification={closeExclusionsAccepted:false,problems:[]};let phase1=null,phase2=null,resources=null;
try{
 assert.equal(result.status,0);assert.equal(result.signal,null);assert.equal(result.error,undefined);assert.equal(postError,null);assert.equal(result.stderr,'');const tap=result.stdout;assert.ok(tap.split(/\r?\n/u).includes('ok 1 - '+scope.acceptance.testTitle));assert.equal((tap.match(/^not ok /gm)||[]).length,0);assert.equal((tap.match(/^ok /gm)||[]).length,1);for(const line of ['# tests 1','# pass 1','# fail 0','# cancelled 0','# skipped 0','# todo 0'])assert.ok(tap.split(/\r?\n/u).includes(line));
 const diagnostics=tap.split(/\r?\n/u).flatMap(line=>{const m=/^\s*# (\{.*\})\s*$/u.exec(line);return m?[JSON.parse(m[1])]:[]});assert.equal(diagnostics.length,3);phase1=diagnostics.find(r=>r.event===scope.acceptance.phases[0]);phase2=diagnostics.find(r=>r.event===scope.acceptance.phases[1]);resources=diagnostics.find(r=>r.event==='bulk-policy-close-exclusions-resources');assert.ok(phase1&&phase2&&resources);assert.equal(phase1.phase,1);assert.equal(phase2.phase,2);
 for(const p of [phase1,phase2]){assert.equal(p.primaryError,null);assert.deepEqual(p.cleanupErrors,[]);assert.equal(p.drained,true);assert.equal(p.restored,true);for(const key of ['openDescriptors','openFileHandles','pendingOperations'])assert.equal(p.cleanupSnapshot[key],0);assert.equal(p.cleanupSnapshot.restored,true);assert.equal(p.cleanupSnapshot.installed,false)}
 const a=phase1;assert.equal(a.writerReturned,false);assert.equal(a.writerErrorType,'AggregateError');assert.equal(a.writerErrorHasExactErrors,true);assert.equal(a.writerErrorCauseIsPolicy,true);assert.equal(a.callbackCount,1);assert.equal(a.closeFaultThrows,1);assert.equal(a.closeFaultArmed,false);assert.equal(a.failedCaptureRefused,true);assert.equal(a.failedSealRefused,true);assert.equal(a.removed,true);assert.equal(a.cleanupSnapshot.failed,true);for(const key of ['rootCreated','emptyRootReceipt','writerAttempted','callbackEntered','candidateReceiptCaptured','candidateReceiptBound','policyErrorThrown','closeFaultThrown','descriptorProbed','failedCaptureRefused','failedSealRefused','knownDescriptorClosed','drained','hooksRestored','removed'])assert.equal(a.lifecycle[key],true);
 const cb=a.callbackRecord;assert.ok(Number.isSafeInteger(cb.fd)&&cb.fd>=0);assert.equal(cb.sameDev,true);assert.equal(cb.sameIno,true);assert.equal(cb.regular,true);assert.equal(cb.mode,0o600);assert.equal(cb.uid,String(process.getuid()));assert.equal(cb.nlink,'1');assert.equal(cb.identity.size,'0');assert.deepEqual(a.immediateFstat,{open:true,identity:cb.identity,size:'0'});assert.deepEqual(a.callerCloseProbe,{open:false,code:'EBADF'});assert.equal(a.afterFailureSnapshot.failed,true);assert.equal(a.afterFailureSnapshot.openDescriptors,1);assert.equal(a.afterFailureSnapshot.openFileHandles,0);assert.equal(a.afterFailureSnapshot.pendingOperations,0);
 for(const s of [a.afterReceiptSnapshot,a.afterFailureSnapshot,a.cleanupSnapshot]){assert.equal(s.mutationEvents,a.beforeReceiptSnapshot.mutationEvents);assert.equal(s.eventSha256,a.beforeReceiptSnapshot.eventSha256)}for(const [k,n]of Object.entries({attempts:1,returnedUndefined:0,errors:1,unknownOutcomes:0}))assert.equal(a.afterFailurePolicy[k]-a.preFailurePolicy[k],n);
 const rb=a.receiptBinding;assert.equal(rb.entryMatchesFd,true);assert.equal(rb.receiptMatchesRoot,true);assert.deepEqual(rb.fdBefore,cb.identity);assert.deepEqual(rb.fdAfter,cb.identity);for(const k of ['dev','ino','uid','ctimeNs'])assert.equal(rb.entry[k],cb.identity[k]);assert.equal(rb.entry.mode,Number(cb.identity.mode));assert.equal(rb.entry.bytes,0);assert.equal(rb.entry.sha256,hash(Buffer.alloc(0)));
 const b=phase2;assert.equal(b.callbacks,0);assert.deepEqual(b.callbackRecords,[]);assert.equal(b.sealed,true);assert.equal(b.innerRemoved,true);assert.equal(b.outsideRemoved,true);assert.equal(b.cleanupSnapshot.failed,false);assert.equal(b.lifecycle.readonlyOpens,3);assert.equal(b.lifecycle.readonlyCloses,3);for(const key of ['innerRootCreated','outsideRootCreated','outsideSeeded','innerSeeded','healthyReceiptCaptured','sealed','ordinaryReadsVerified','drained','hooksRestored','innerRemoved','outsideRemoved'])assert.equal(b.lifecycle[key],true);assert.deepEqual(b.readOpens.map(r=>r.kind),['small-file','root-directory','outside-bulk-file']);assert.equal(b.readOpens[0].size,'17');assert.equal(b.readOpens[0].directory,false);assert.equal(b.readOpens[1].directory,true);assert.equal(b.readOpens[2].size,'1048576');assert.equal(b.readOpens[2].directory,false);for(const r of b.readOpens){assert.ok(Number.isSafeInteger(r.fd)&&r.fd>=0);assert.equal(r.identity.uid,String(process.getuid()));assert.equal(r.identity.mode,r.directory?'16832':'33152')}
 assert.equal(b.preReadSnapshot.failed,false);assert.equal(b.postReadSnapshot.failed,false);assert.equal(b.preReadSnapshot.mutationEvents,1);assert.equal(b.postReadSnapshot.mutationEvents,b.preReadSnapshot.mutationEvents);assert.equal(b.postReadSnapshot.eventSha256,b.preReadSnapshot.eventSha256);assert.equal(b.cleanupSnapshot.mutationEvents,b.preReadSnapshot.mutationEvents);assert.equal(b.cleanupSnapshot.eventSha256,b.preReadSnapshot.eventSha256);assert.deepEqual(b.postPolicy,b.prePolicy);assert.equal(b.postPolicy.enabled,true);assert.equal(b.postPolicy.thresholdBytes,1048576);for(const k of ['attempts','returnedUndefined','errors','unknownOutcomes'])assert.equal(b.postPolicy[k],0);
 const roots=[a.root,b.innerRoot,b.outsideRoot];assert.equal(new Set(roots).size,3);for(const root of roots){assert.ok(root.startsWith(work+'/tockteam-user-raycast-roster-')&&root.endsWith('.noindex'));assert.throws(()=>lstatSync(root),{code:'ENOENT'})}assert.equal(resources.rootsRemoved,3);assert.equal(resources.closeFaultThrows,1);assert.equal(resources.closeFaultArmed,false);assert.equal(resources.closeSpyRestored,true);assert.equal(resources.globalsRestored,true);assert.deepEqual(resources.samples.map(s=>s.phase),scope.resources.samples);assert.equal(resources.samples.length,2);for(const s of resources.samples)assert.ok(s.pass&&s.total>=8589934592&&s.free>=536870912&&s.available>=4294967296&&(s.constraint===0||s.constraint>=4294967296)&&s.rss<=2147483648&&s.disk>=12884901888);
 classification.closeExclusionsAccepted=true;
}catch(error){classification.problems.push({name:error.name,message:String(error.message).slice(0,2048)})}
const record=saveNew('descriptor-cache-setup-close-exclusions-result-01.json',JSON.stringify({schema:'bulk-policy-close-exclusions-test-run/v1',target:scope.target,scope:scopePin,child:{status:result.status,signal:result.signal,pid:result.pid,error:result.error?{name:result.error.name,code:result.error.code,message:result.error.message}:null},stdout,stderr,postError,classification,phase1,phase2,resources,notActualToolTerminal:true,wholeGoalComplete:false},null,2)+'\n');console.log(JSON.stringify({record,childStatus:result.status,childSignal:result.signal,classification,stdout,stderr,postError}));process.exitCode=classification.closeExclusionsAccepted?0:2;
