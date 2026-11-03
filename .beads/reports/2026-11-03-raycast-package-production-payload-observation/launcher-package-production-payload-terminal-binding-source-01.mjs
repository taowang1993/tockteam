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


const actualToolPin={"name":"launcher-package-production-payload-actual-tool-return-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-payload-actual-tool-return-01.json","bytes":7923,"sha256":"516ba855a41a4c9bd47770ce49c8cf51aec732123a1f4b9b4d25005ecb1056e6","identity":{"dev":"16777234","ino":"521918272","uid":"501","mode":"33152","size":"7923","mtimeNs":"1793705433302387025","ctimeNs":"1793705433302387025"}},rootGoPin={"name":"launcher-package-production-payload-final-launch-root-go-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-payload-final-launch-root-go-01.json","bytes":18122,"sha256":"f8a0991d4cdfa01d4637bb2aba63e3f1a4bb603ff04cc1b4670627eee1e07850","identity":{"dev":"16777234","ino":"521918228","uid":"501","mode":"33152","size":"18122","mtimeNs":"1793705391246062787","ctimeNs":"1793705391246062787"}},strongPin={"name":"launcher-package-production-payload-final-launch-strong-review-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-payload-final-launch-strong-review-01.json","bytes":28303,"sha256":"0df05498d06f1d73e2906267f78141585edf72b3a59f10238031f4b3c2856346","identity":{"dev":"16777234","ino":"521918168","uid":"501","mode":"33152","size":"28303","mtimeNs":"1793705273055682210","ctimeNs":"1793705273055682210"}};
function check(p,retain=true){const maximum=retain?65536:4194304;assert.ok(p.bytes<=maximum);const f=checkedFile(p.path,maximum,retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
const tool=JSON.parse(check(actualToolPin).content),go=JSON.parse(check(rootGoPin).content),strong=JSON.parse(check(strongPin).content);assert.equal(tool.terminal.exit_code,0);assert.equal(tool.actualToolHandleRetired,true);assert.equal(tool.packetSpentDoNotReplay,true);assert.ok(Number.isSafeInteger(tool.initial.session_id)&&tool.initial.session_id>0);assert.equal(go.oneReadOnlyPayloadCaptureGo,true);
for(const p of [...strong.reviewedPins,...strong.additionalPins])check(p);
const allLines=(tool.initial.output+tool.terminal.output).trim().split('\n').map(s=>JSON.parse(s));assert.equal(allLines.length,3);const [start,statusLine,final]=allLines;assert.equal(start.phase,'payload-supervisor-starting');assert.equal(final.phase,'payload-supervisor-function-returned');assert.equal(final.spentDoNotReplay,true);assert.equal(final.allPostchecksPassed,true);
const pfPin=go.preflight,pf=JSON.parse(check(pfPin).content),head=pf.head,supervisor=JSON.parse(check(final.observed).content),admission=JSON.parse(check(final.admission).content),worker=JSON.parse(check(final.workerObserved).content),result=JSON.parse(check(final.result).content);
for(const p of [final.dataset])check(p,false);
for(const d of [supervisor,admission,worker,result])assert.equal(d.head,head);
assert.equal(supervisor.actualSupervisorPid,start.actualSupervisorPid);assert.equal(supervisor.actualSupervisorPid,final.actualSupervisorPid);assert.equal(supervisor.actualCallerPid,final.actualCallerPid);assert.deepEqual(supervisor.status,statusLine.status);
const status=supervisor.status;for(const key of ['spawned','closed','terminalConfirmed','rawComplete'])assert.equal(status[key],true);assert.equal(status.code,0);for(const key of ['signal','reason'])assert.equal(status[key],null);assert.deepEqual(status.errors,[]);assert.deepEqual(status.killAttempts,[]);assert.equal(status.actualPid,final.actualCallerPid);assert.ok(status.elapsedMs<=180000);
assert.deepEqual(supervisor.preflight,pfPin);assert.deepEqual(supervisor.inner,go.inner);assert.deepEqual(supervisor.options,pf.outerOptions);assert.deepEqual(supervisor.environment,pf.outerEnvironment);assert.deepEqual(supervisor.nodeArgs,pf.outerNodeArgs);assert.equal(supervisor.runtimeEnvironment.providedEnvironmentValidated,true);
const callerOut=check(supervisor.stdout).content,callerErr=check(supervisor.stderr).content;assert.equal(callerErr.length,0);assert.equal(status.receivedBytes.stdout,callerOut.length);assert.equal(status.receivedBytes.stderr,0);assert.deepEqual(status.receivedBytes,status.retainedBytes);
const callerLines=callerOut.toString().trim().split('\n').map(s=>JSON.parse(s));assert.equal(callerLines.length,2);const [callerSummary,returned]=callerLines;assert.equal(returned.role,'payload-caller-module-returned');assert.equal(returned.actualCallerPid,final.actualCallerPid);assert.equal(callerSummary.actualCallerPid,final.actualCallerPid);assert.equal(callerSummary.actualWorkerPid,final.actualWorkerPid);assert.equal(callerSummary.allPostchecksPassed,true);
assert.equal(worker.status,0);assert.equal(worker.signal,null);assert.equal(worker.error,null);assert.equal(worker.actualCallerPid,final.actualCallerPid);assert.equal(worker.actualWorkerPid,final.actualWorkerPid);assert.deepEqual(worker.reader,pf.reader);assert.deepEqual(worker.caller,pf.caller);assert.deepEqual(worker.preflight,pfPin);assert.equal(worker.command.inputSha256,pf.reader.sha256);assert.deepEqual(worker.command.env,pf.outerEnvironment);
const workerOut=check(worker.stdoutFile).content,workerErr=check(worker.stderrFile).content;assert.equal(workerErr.length,0);const workerLines=workerOut.toString().trim().split('\n').map(s=>JSON.parse(s));assert.equal(workerLines.length,1);const workerSummary=workerLines[0];assert.equal(workerSummary.actualWorkerPid,final.actualWorkerPid);assert.equal(workerSummary.allPostchecksPassed,true);assert.equal(workerSummary.captureComplete,true);
for(const s of [callerSummary,workerSummary,admission,result]){assert.deepEqual(s.dataset,final.dataset);if(s.result)assert.deepEqual(s.result,final.result)}
assert.deepEqual(admission.workerObserved,final.workerObserved);assert.equal(admission.workerStatus,0);assert.equal(admission.workerSignal,null);assert.equal(admission.independentAll4514RecordsAnd84SummariesMatched,true);
const session=pf.session;check(session);
const {preparePayloadPlan}=await import(pathToFileURL(session.path).href);
const selection=JSON.parse(check(pf.config.inputs).content),inputs=new Map(selection.inputPins.map(p=>[p.name,JSON.parse(check(p).content)]));
const plan=preparePayloadPlan({selection,namespace:inputs.get('launcher-package-production-namespace-candidate-01.json'),sourceRoots:inputs.get('launcher-package-production-source-roots-candidate-01.json'),namespaceInputs:inputs.get('launcher-package-production-namespace-inputs-candidate-01.json')});
const {loadPinnedJsonParser}=await import(pathToFileURL(pf.readerPins[0].path).href),{readPinnedJsonArray}=await import(pathToFileURL(pf.readerPins[2].path).href),Parser=loadPinnedJsonParser(),FIELDS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs'];
const groups=new Map(plan.plans.map(p=>[p.index,{plan:p,hash:createHash('sha256'),entries:0,files:0,directories:0,logicalFileBytes:0,maxFileBytes:0,metadataBytesPerPass:0,legacyCaptureRecordsJsonBytes:2,root:false,manifest:false,paths:new Set()}])),rowsHash=createHash('sha256');let count=0,encodedRecordsBytes=2,control;rowsHash.update('[');
const native=value=>{const encoded=JSON.stringify(value);assert.ok(Buffer.byteLength(encoded)<=65536);return JSON.parse(encoded)};
const recordSeal=await readPinnedJsonArray({source:final.dataset,Parser,arrayKey:'records',expectedCount:4514,onRow(value){
 const r=native(value);assert.deepEqual(Object.keys(r).sort(),['identity','row','sourceRootIndex']);assert.deepEqual(Object.keys(r.identity).sort(),[...FIELDS].sort());const g=groups.get(r.sourceRootIndex);assert.ok(g);const row=r.row;assert.ok(row.path===g.plan.root||row.path.startsWith(g.plan.root+'/'));assert.ok(row.path.split('/').every(x=>x!=='.'&&x!=='..')&&!row.path.includes('\0'));assert.ok(!g.paths.has(row.path));g.paths.add(row.path);
 const encoded=JSON.stringify(r);rowsHash.update((count?',':'')+encoded);encodedRecordsBytes+=Buffer.byteLength(encoded)+(count?1:0);assert.ok(encodedRecordsBytes<=4194304);count++;
 const directory=Object.hasOwn(row,'directory');if(directory){assert.deepEqual(Object.keys(row),['path','directory','mode']);assert.equal(row.directory,true);g.directories++}else{assert.deepEqual(Object.keys(row),['path','bytes','sha256','mode']);assert.ok(Number.isSafeInteger(row.bytes)&&row.bytes>=0&&row.bytes<=g.plan.request.namespace.maxFileBytes);assert.match(row.sha256,/^[a-f0-9]{64}$/);g.files++;g.logicalFileBytes+=row.bytes;g.maxFileBytes=Math.max(g.maxFileBytes,row.bytes)}
 const line=JSON.stringify({kind:directory?'directory':'file',path:row.path,identity:Object.fromEntries(FIELDS.map(k=>[k,r.identity[k]]))})+'\n';g.hash.update(line);g.metadataBytesPerPass+=Buffer.byteLength(line);g.legacyCaptureRecordsJsonBytes+=Buffer.byteLength(JSON.stringify({row,identity:r.identity}))+(g.entries?1:0);g.entries++;
 if(row.path===g.plan.root){assert.equal(directory,true);assert.deepEqual(r.identity,g.plan.identity);g.root=true}
 if(row.path===g.plan.root+'/package.json'){assert.equal(directory,false);assert.deepEqual(r.identity,g.plan.manifestIdentity);assert.equal(row.bytes,g.plan.manifestBytes);assert.equal(row.sha256,g.plan.manifestSha256);g.manifest=true}
}});
const controlSeal=await readPinnedJsonArray({source:final.dataset,Parser,arrayKey:'controls',expectedCount:1,onRow(v){assert.equal(control,undefined);control=native(v)}});
assert.equal(recordSeal.complete,true);assert.equal(controlSeal.complete,true);rowsHash.update(']');const recordsSha256=rowsHash.digest('hex');assert.equal(recordsSha256,admission.recordsSha256);assert.deepEqual(control,result.control);assert.equal(control.actualWorkerPid,final.actualWorkerPid);assert.equal(control.rootSummaries.length,84);assert.deepEqual(control.totals,plan.totals);
for(let ordinal=0;ordinal<plan.plans.length;ordinal++){const p=plan.plans[ordinal],g=groups.get(p.index);assert.equal(g.root,true);assert.equal(g.manifest,true);const ns={metadataSha256:g.hash.digest('hex'),metadataBytesPerPass:g.metadataBytesPerPass,legacyCaptureRecordsJsonBytes:g.legacyCaptureRecordsJsonBytes,entries:g.entries,files:g.files,directories:g.directories,symlinks:0,logicalFileBytes:g.logicalFileBytes,maxFileBytes:g.maxFileBytes};assert.deepEqual(ns,p.request.namespace);assert.equal(control.rootSummaries[ordinal].sourceRootIndex,p.index);assert.deepEqual(control.rootSummaries[ordinal].namespace,ns)}
const rootSummariesSha256=hash(Buffer.from(JSON.stringify(control.rootSummaries)));assert.equal(rootSummariesSha256,admission.rootSummariesSha256);assert.deepEqual(admission.totals,plan.totals);assert.deepEqual(final.totals,plan.totals);assert.equal(encodedRecordsBytes,1525875);
function stats(s,post){assert.equal(s.failed,false);assert.equal(s.completedRoots,84);assert.equal(s.hashCalls,8252);assert.equal(s.hashBytes,32184736);assert.equal(s.portCalls,125840);assert.equal(s.capturedIdentityPostcheckCalls,post);assert.equal(s.encodedRecordsBytes,encodedRecordsBytes);assert.ok(s.observedElapsedMs<=60000);assert.ok(s.originalGuardCalls<=20000)}
stats(control.statistics,4514);stats(result.afterDatasetWrite,9028);stats(workerSummary.statistics,13542);stats(admission.independentStatistics,4514);stats(callerSummary.independentStatistics,9028);assert.equal(admission.combinedPayloadHashBytes,64369472);assert.equal(admission.combinedPayloadHashMaxBytes,67108864);
for(const d of [control,admission,supervisor])for(const key of ['sourcePayloadProvenanceAttested','productionClosureAdmitted','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(d[key],false);
for(const p of [...strong.reviewedPins,...strong.additionalPins,actualToolPin,rootGoPin,strongPin,final.observed,final.admission,final.workerObserved,final.result,supervisor.stdout,supervisor.stderr,worker.stdoutFile,worker.stderrFile])check(p);check(final.dataset,false);assert.deepEqual(full(lstatSync(pf.nodePin.path,{bigint:true})),pf.nodePin.identity);assert.equal(git(['rev-parse','HEAD']).toString().trim(),head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
const report={schema:'launcher-package-production-payload-terminal-binding/v1',head,actualTool:actualToolPin,rootGo:rootGoPin,strongFinalLaunchReview:strongPin,preflight:pfPin,supervisorObserved:final.observed,workerObserved:final.workerObserved,callerRaw:{stdout:supervisor.stdout,stderr:supervisor.stderr},workerRaw:{stdout:worker.stdoutFile,stderr:worker.stderrFile},dataset:final.dataset,result:final.result,provisionalAdmission:final.admission,rootSavedRecordSeal:recordSeal,rootSavedControlSeal:controlSeal,recordsSha256,rootSummariesSha256,totals:plan.totals,encodedRecordsBytes,workerStatistics:workerSummary.statistics,independentFinalStatistics:callerSummary.independentStatistics,combinedPayloadHashBytes:64369472,combinedPayloadHashMaxBytes:67108864,actualSupervisorPid:final.actualSupervisorPid,actualCallerPid:final.actualCallerPid,actualWorkerPid:final.actualWorkerPid,actualExternalToolStatus:0,actualCallerStatus:0,actualWorkerStatus:0,allThreeActorsTerminalAndRetired:true,actualToolSessionRetired:true,neverQueryRetiredHandles:true,rootAll4514SavedRecordsAnd84NamespaceRootManifestJoinsVerified:true,allExactCodeInputOutputPinsStable:true,gitClean:true,supervisedElapsedMs:status.elapsedMs,finitePayloadObservationAccepted:true,atomicSnapshot:false,sourcePayloadProvenanceAttested:false,sourceProjectionAdmitted:false,actualDependencyResolution:false,productionClosureAdmitted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false,packetSpentDoNotReplay:true,limits:'Finite current identity/hash observation only; no source provenance, atomic snapshot, actual resolution, full-stage cost, original-stage join, package or full-goal acceptance.'};
console.log(JSON.stringify({terminalBinding:saveNew('launcher-package-production-payload-terminal-binding-01.json',JSON.stringify(report)+'\n'),totals:plan.totals,recordsSha256,rootSummariesSha256,supervisedElapsedMs:status.elapsedMs}));
