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



const cfg={"pins":{"result":{"name":"descriptor-cache-setup-promise-read-red-result-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-setup-promise-read-red-result-01.json","bytes":7650,"sha256":"2b3cd7e868a789767eeb6c3931b651420277de94aaf5a6165fdfeab15d609fbc","identity":{"dev":"16777234","ino":"525641052","uid":"501","mode":"33152","size":"7650","mtimeNs":"1794019556374571636","ctimeNs":"1794019556374571636"}},"terminal":{"name":"descriptor-cache-setup-promise-read-red-terminal-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-setup-promise-read-red-terminal-01.json","bytes":2178,"sha256":"a53ee087cc4bee6a15edfd6012b4a5cbccc911d3587ea07bd25441de538e08c2","identity":{"dev":"16777234","ino":"525641092","uid":"501","mode":"33152","size":"2178","mtimeNs":"1794019630044314797","ctimeNs":"1794019630044314797"}},"rootGo":{"name":"descriptor-cache-setup-promise-read-red-root-go-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-setup-promise-read-red-root-go-01.json","bytes":3871,"sha256":"c78a89378bc832233e7414f3102cc3beaad7e2af7287e13abe154b4d6d016c2c","identity":{"dev":"16777234","ino":"525641043","uid":"501","mode":"33152","size":"3871","mtimeNs":"1794019546981072815","ctimeNs":"1794019546981072815"}},"scope":{"name":"descriptor-cache-setup-promise-read-red-scope-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-setup-promise-read-red-scope-01.json","bytes":11694,"sha256":"2dc5038f8c380827607f7e9b46daf477ef0240cb1c0da92b16af754fd694ce9f","identity":{"dev":"16777234","ino":"525640883","uid":"501","mode":"33152","size":"11694","mtimeNs":"1794019202226919948","ctimeNs":"1794019202226919948"}},"driver":{"name":"descriptor-cache-setup-promise-read-red-driver-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-setup-promise-read-red-driver-01.mjs","bytes":12301,"sha256":"db47afa876d04f96294dfd770f56ebfe40d80ee28bca14c61585692fa692c26a","identity":{"dev":"16777234","ino":"525640894","uid":"501","mode":"33152","size":"12301","mtimeNs":"1794019244264480456","ctimeNs":"1794019244264480456"}},"review":{"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/descriptor-cache-setup-promise-read-red-review-02.json","bytes":3724,"sha256":"15a03a1ee73d2cd1fb5eeeb054109468820a3ee154676b9fc4a7bf0cdde6a2d3","identity":{"dev":"16777234","ino":"525641008","uid":"501","mode":"33152","size":"3724","mtimeNs":"1794019491500204922","ctimeNs":"1794019491500204922"}}},"expectedOriginalClassification":{"behavioralRedAccepted":false,"problems":[{"name":"AssertionError","message":"Expected values to be strictly deep-equal:\n+ actual - expected\n\n  [\n    [\n      '/Users/taowang/Documents/Codex/2026-10-31/read/work/tockteam-user-raycast-roster-3392c9d1-9b63-41fc-adb2-1c9b1370d6cf.noindex/payload.bin',\n      'r',\n+     null\n    ]\n  ]\n"}]},"rootDecision":"GO_SINGLE_PROMISE_READ_BASELINE_RED","reviewDecision":"GO_FOR_ONE_BOUNDED_BASELINE_RED","previousAdmissionKey":"previousNumericGreen","previousAdmissionDecision":"ACCEPT_NUMERIC_WRITER_VERTICAL_GREEN","physicalChildStatus":1,"resultName":"descriptor-cache-setup-promise-read-saved-validation-01.json"};

function readPin(pin){const f=checkedFile(pin.path,65536);assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity);return f}
const pins=cfg.pins,saved=JSON.parse(readPin(pins.result).content),terminal=JSON.parse(readPin(pins.terminal).content),rootGo=JSON.parse(readPin(pins.rootGo).content),scope=JSON.parse(readPin(pins.scope).content),review=JSON.parse(readPin(pins.review).content);
readPin(pins.driver);assert.equal(terminal.actualTool.exit_code,2);assert.equal(terminal.actualTool.session_id,undefined);assert.equal(terminal.retired,true);assert.equal(terminal.strictWrapperRefusalPreserved,true);
assert.equal(rootGo.decision,cfg.rootDecision);assert.equal(rootGo.materialFindingCount,0);assert.deepEqual(rootGo.rootPerspectives,['code simplification','security and hardening','performance optimization']);
assert.equal(review.decision,cfg.reviewDecision);assert.equal(review.materialFindingCount,0);assert.equal(review.allThreeReferencesApplied,true);assert.equal(review.head,scope.head);
assert.equal(rootGo.head,scope.head);assert.deepEqual(rootGo.test,scope.inputs[0]);assert.deepEqual(rootGo.witness,scope.inputs[1]);assert.deepEqual(rootGo.scope,pins.scope);assert.deepEqual(rootGo.driver,pins.driver);assert.deepEqual(rootGo.independent,pins.review);assert.deepEqual(saved.scope,pins.scope);
assert.deepEqual(rootGo[cfg.previousAdmissionKey],scope[cfg.previousAdmissionKey]);assert.equal(JSON.parse(readPin(rootGo[cfg.previousAdmissionKey]).content).decision,cfg.previousAdmissionDecision);
const actualOutput=JSON.parse(terminal.actualTool.output);assert.deepEqual(actualOutput.record,pins.result);assert.deepEqual(actualOutput.classification,saved.classification);assert.equal(actualOutput.childStatus,saved.child.status);assert.equal(actualOutput.childSignal,saved.child.signal);assert.deepEqual(actualOutput.stdout,saved.stdout);assert.deepEqual(actualOutput.stderr,saved.stderr);
assert.deepEqual(saved.classification,cfg.expectedOriginalClassification);assert.equal(saved.classification.problems.length,1);assert.equal(saved.classification.problems[0].name,'AssertionError');assert.equal(saved.classification.behavioralRedAccepted,false);assert.match(saved.classification.problems[0].message,/\+\s+null\n/u);
assert.equal(saved.child.status,cfg.physicalChildStatus);assert.equal(saved.child.signal,null);assert.equal(saved.child.error,null);assert.equal(saved.postError,null);
for(const pin of scope.inputs)readPin(pin);
const result={status:saved.child.status,signal:saved.child.signal,error:saved.child.error??undefined,stdout:readPin(saved.stdout).content.toString(),stderr:readPin(saved.stderr).content.toString()},postError=saved.postError;
const classification={savedEvidenceChecksPassed:false,problems:[]};let cleanup=null,resources=null;
try{
 assert.equal(result.status,1);assert.equal(result.signal,null);assert.equal(result.error,undefined);assert.equal(postError,null);assert.equal(result.stderr,'');
 const tap=result.stdout;assert.ok(/^not ok 1 - Bulk Readonly Opens Are Refused Before Native Promise I\/O$/m.test(tap));assert.equal((tap.match(/^not ok /gm)||[]).length,1);assert.equal((tap.match(/^ok /gm)||[]).length,0);
 for(const line of ['# tests 1','# pass 0','# fail 1','# cancelled 0','# skipped 0','# todo 0'])assert.ok(tap.split(/\r?\n/u).includes(line));assert.ok(tap.includes(scope.acceptance.expectedFailure));assert.ok(/^\s+code: 'ERR_ASSERTION'$/m.test(tap));assert.ok(/^\s+name: 'AssertionError'$/m.test(tap));
 const diagnostics=tap.split(/\r?\n/u).flatMap(line=>{const m=/^\s*# (\{.*\})\s*$/u.exec(line);return m?[JSON.parse(m[1])]:[]});assert.equal(diagnostics.length,2);cleanup=diagnostics.find(r=>r.event==='bulk-promise-read-cleanup');resources=diagnostics.find(r=>r.event==='bulk-promise-read-resources');assert.ok(cleanup&&resources);assert.equal(cleanup.primaryError,null);assert.deepEqual(cleanup.cleanupErrors,[]);assert.equal(cleanup.removed,true);
 for(const key of scope.acceptance.requireLifecycleFlags)assert.equal(cleanup.lifecycle[key],true);
 assert.equal(cleanup.seedWriteReturnWasUndefined,true);assert.deepEqual(cleanup.seedReceipt.totals,{files:1,directories:1,bytes:1048576,symlinks:0});assert.match(cleanup.seedReceipt.sha256,/^[a-f0-9]{64}$/u);
 assert.equal(cleanup.nativeOpenCount,1);assert.deepEqual(cleanup.nativeOpenArgs,[[cleanup.root+'/payload.bin','r',null]]);assert.equal(cleanup.operationPromiseReturned,true);assert.equal(cleanup.operationPromiseIdentity,true);assert.equal(cleanup.handleOpened,true);assert.equal(cleanup.handleClosed,true);assert.equal(cleanup.syncError,null);assert.equal(cleanup.asyncError,null);
 for(const s of [cleanup.preOperationSnapshot,cleanup.postOperationSnapshot,cleanup.cleanupSnapshot,cleanup.resourceStateBeforeRestore]){assert.equal(s.failed,false);assert.equal(s.openDescriptors,0);assert.equal(s.openFileHandles,0);assert.equal(s.pendingOperations,0)}
 assert.equal(cleanup.cleanupSnapshot.restored,true);for(const s of [cleanup.postOperationSnapshot,cleanup.cleanupSnapshot]){assert.equal(s.mutationEvents,cleanup.preOperationSnapshot.mutationEvents);assert.equal(s.eventSha256,cleanup.preOperationSnapshot.eventSha256)}
 assert.deepEqual(cleanup.preOperationPolicySnapshot,cleanup.postOperationPolicySnapshot);assert.equal(cleanup.preOperationPolicySnapshot.attempts,3);assert.equal(cleanup.preOperationPolicySnapshot.returnedUndefined,3);assert.equal(cleanup.preOperationPolicySnapshot.errors,0);assert.equal(cleanup.preOperationPolicySnapshot.unknownOutcomes,0);
 assert.equal(cleanup.policyCallbacks.length,3);for(const c of cleanup.policyCallbacks){assert.equal(c.dev,c.actualDev);assert.equal(c.ino,c.actualIno);assert.equal(c.uid,String(process.getuid()));assert.equal(c.permissionBits,0o600);assert.equal(c.nlink,'1');assert.equal(c.regular,true)}
 assert.equal(cleanup.restoredReadHash,hash(Buffer.alloc(1048576,0x5a)));assert.equal(cleanup.callbacksBeforeRestoredRead,3);assert.equal(cleanup.callbacksAfterRestoredRead,3);
 assert.ok(cleanup.root.startsWith(work+'/tockteam-user-raycast-roster-')&&cleanup.root.endsWith('.noindex'));assert.throws(()=>lstatSync(cleanup.root),{code:'ENOENT'});assert.deepEqual(resources.samples.map(s=>s.phase),scope.resources.samples);for(const s of resources.samples)assert.ok(s.pass&&s.total>=8589934592&&s.free>=536870912&&s.available>=4294967296&&(s.constraint===0||s.constraint>=4294967296)&&s.rss<=2147483648&&s.disk>=12884901888);
 classification.nativeOpenBeforeGuardCounterexample=true;classification.savedEvidenceChecksPassed=true;
}catch(error){classification.problems.push({name:error.name,message:String(error.message).slice(0,2048)})}

const record=saveNew(cfg.resultName,JSON.stringify({schema:'bulk-policy-saved-promise-read-baseline/v1',input:pins,classification,originalToolStatus:2,originalChildStatus:1,originalWrapperFailurePreserved:true,originalWrapperReclassified:false,newTestExecutions:0,newResourceSamples:0,nativeCalls:0,argumentProtocol:'Original openAsync passes path, flags, and mode; omitted mode is undefined and serializes as null in the saved positional array',cleanupRoot:cleanup?.root??null,removed:cleanup?.removed??false,resourceRowsRead:resources?.samples?.length??0,wholeGoalComplete:false},null,2)+'\n');
console.log(JSON.stringify({record,classification,originalWrapperFailurePreserved:true,newTestExecutions:0,newResourceSamples:0}));process.exitCode=classification.savedEvidenceChecksPassed?0:2;
