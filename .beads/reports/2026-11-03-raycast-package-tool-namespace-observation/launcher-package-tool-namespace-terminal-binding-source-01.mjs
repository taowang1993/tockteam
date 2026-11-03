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


const rawPin={"name":"launcher-package-tool-namespace-actual-tool-return-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-actual-tool-return-01.json","bytes":8336,"sha256":"c4ce8ba3b2b3b3528b23bb546eff0cc1d38648287a88797cbb31cebf65950778","identity":{"dev":"16777234","ino":"521927067","uid":"501","mode":"33152","size":"8336","mtimeNs":"1793715783824304598","ctimeNs":"1793715783824304598"}},packetPin={"name":"launcher-package-tool-namespace-exact-tool-packet-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-exact-tool-packet-01.json","bytes":47033,"sha256":"a50bd46ffb7731d9db9d689882570fe0515c5000326f405909ecc60f3f1e8e1a","identity":{"dev":"16777234","ino":"521926466","uid":"501","mode":"33152","size":"47033","mtimeNs":"1793714636907426135","ctimeNs":"1793714636907426135"}},goPin={"name":"launcher-package-tool-namespace-final-launch-root-go-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-final-launch-root-go-01.json","bytes":22217,"sha256":"64b4a1cc31d1a5cde4c1d3b38c5170b2fcd41a9e393d1133610fdb86ee97d7bb","identity":{"dev":"16777234","ino":"521927012","uid":"501","mode":"33152","size":"22217","mtimeNs":"1793715684902800099","ctimeNs":"1793715684902800099"}},reviewPin={"name":"launcher-package-tool-namespace-final-launch-strong-review-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-final-launch-strong-review-01.json","bytes":36303,"sha256":"7c579337909c9b071f4257218551fcf1a41c6f30ac815d215fbecc7a9f1c09a2","identity":{"dev":"16777234","ino":"521926897","uid":"501","mode":"33152","size":"36303","mtimeNs":"1793715500995050058","ctimeNs":"1793715500995050058"}};
const emptyNames=new Set(['launcher-package-tool-namespace-worker-stderr-01.txt','launcher-package-tool-namespace-caller-stderr-01.txt']);
function check(p,large=false){
 assert.ok(Number.isSafeInteger(p.bytes)&&(p.bytes>0||p.bytes===0&&emptyNames.has(p.name)&&p.sha256==='e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'));
 assert.ok(p.bytes<=(large?4194304:65536));
 const f=checkedFile(p.path,large?Math.max(1,p.bytes):65536,!large);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f
}
const raw=JSON.parse(check(rawPin).content.toString()),packet=JSON.parse(check(packetPin).content.toString()),go=JSON.parse(check(goPin).content.toString()),review=JSON.parse(check(reviewPin).content.toString());
assert.equal(raw.final.exit_code,0);assert.equal(raw.actualToolSession,55203);assert.equal(raw.initial.session_id,raw.actualToolSession);assert.equal(raw.sessionRetiredAfterObservedTerminal,true);assert.equal(raw.rawSavedBeforeRootStatusAssertions,true);
assert.deepEqual(raw.exactToolPacket,packetPin);assert.deepEqual(raw.rootGo,goPin);assert.equal(raw.actualRequestedArgumentsSha256,hash(Buffer.from(JSON.stringify(packet.toolArguments))));assert.equal(raw.actualRequestedCommandSha256,hash(Buffer.from(packet.toolArguments.cmd)));assert.equal(raw.actualRequestedCommandBytes,Buffer.byteLength(packet.toolArguments.cmd));
assert.equal(go.actualToolLaunchGo,true);assert.equal(go.oneReadOnlyToolNamespaceQueryGo,true);assert.deepEqual(go.exactToolPacket,packetPin);assert.deepEqual(go.finalStrongReview,reviewPin);assert.deepEqual(review.verdict.materialFindings,[]);
const frames=(raw.initial.output+raw.final.output).trim().split('\n').map(s=>JSON.parse(s));assert.equal(frames.length,3);
const [start,observedFrame,last]=frames;assert.equal(start.phase,'tool-namespace-supervisor-starting');assert.equal(last.phase,'tool-namespace-supervisor-function-returned');
for(const key of ['actualSupervisorPid','actualCallerPid','actualWorkerPid'])assert.ok(Number.isSafeInteger(last[key])&&last[key]>0);
assert.equal(new Set([last.actualSupervisorPid,last.actualCallerPid,last.actualWorkerPid]).size,3);assert.equal(start.actualSupervisorPid,last.actualSupervisorPid);assert.equal(observedFrame.actualSupervisorPid,last.actualSupervisorPid);assert.equal(observedFrame.actualCallerPid,last.actualCallerPid);
assert.equal(last.callerClosedStatus,0);assert.equal(last.workerClosedStatus,0);assert.equal(last.allPostchecksPassed,true);assert.equal(last.spentDoNotReplay,true);assert.equal(last.finiteNamespaceObservationAccepted,false);
const preflight=JSON.parse(check(packet.preflight).content.toString()),config=preflight.config,head=preflight.head;
function artifacts(){for(const p of packet.pins)check(p);check(packetPin);check(goPin);check(reviewPin);assert.deepEqual(full(lstatSync(packet.nodePin.path,{bigint:true})),packet.nodePin.identity);assert.equal(git(['rev-parse','HEAD']).toString().trim(),head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0)}
artifacts();assert.equal(go.head,head);assert.equal(packet.head,head);
const supervised=JSON.parse(check(last.observed).content.toString()),worker=JSON.parse(check(last.workerObserved).content.toString()),admission=JSON.parse(check(last.admission).content.toString()),result=JSON.parse(check(last.result).content.toString());
assert.deepEqual(observedFrame.observed,last.observed);assert.deepEqual(supervised.status,observedFrame.status);
const status=supervised.status;for(const key of ['spawned','closed','terminalConfirmed','rawComplete'])assert.equal(status[key],true);
assert.equal(status.code,0);assert.equal(status.signal,null);assert.equal(status.reason,null);assert.deepEqual(status.errors,[]);assert.deepEqual(status.killAttempts,[]);assert.equal(status.actualPid,last.actualCallerPid);assert.equal(supervised.rawSavedBeforeStatusAssertions,true);assert.equal(supervised.actualSupervisorPid,last.actualSupervisorPid);assert.equal(supervised.actualCallerPid,last.actualCallerPid);
assert.deepEqual(supervised.preflight,packet.preflight);assert.deepEqual(supervised.inner,packet.inner);assert.deepEqual(supervised.nodePin,packet.nodePin);assert.deepEqual(supervised.options,preflight.outerOptions);assert.deepEqual(supervised.environment,preflight.outerEnvironment);assert.deepEqual(supervised.nodeArgs,preflight.outerNodeArgs);
const callerOut=check(supervised.stdout).content.toString(),callerErr=check(supervised.stderr);assert.equal(callerErr.bytes,0);
const [callerSummary,returned]=callerOut.trim().split('\n').map(s=>JSON.parse(s));assert.equal(returned.role,'tool-namespace-caller-module-returned');assert.equal(returned.actualCallerPid,last.actualCallerPid);assert.equal(returned.actualCallerTerminalPendingOuterClose,true);
assert.equal(callerSummary.actualCallerPid,last.actualCallerPid);assert.equal(callerSummary.actualWorkerPid,last.actualWorkerPid);assert.equal(callerSummary.allPostchecksPassed,true);assert.equal(callerSummary.originalBindingsStableAfterOutputGuards,true);assert.equal(callerSummary.allInternalCapturedIdentitiesRestatted,false);
assert.equal(worker.status,0);assert.equal(worker.signal,null);assert.equal(worker.error,null);assert.equal(worker.actualCallerPid,last.actualCallerPid);assert.equal(worker.actualWorkerPid,last.actualWorkerPid);assert.equal(worker.rawSavedBeforeStatusAssertions,true);
assert.deepEqual(worker.reader,preflight.reader);assert.deepEqual(worker.caller,preflight.caller);assert.deepEqual(worker.preflight,packet.preflight);assert.deepEqual(worker.nodePin,packet.nodePin);assert.equal(worker.command.inputBytes,preflight.reader.bytes);assert.equal(worker.command.inputSha256,preflight.reader.sha256);assert.deepEqual(worker.command.args,['--input-type=module']);assert.deepEqual(worker.command.env,preflight.outerEnvironment);assert.equal(worker.command.cwd,repo);
const workerOut=check(worker.stdoutFile).content.toString(),workerErr=check(worker.stderrFile);assert.equal(workerErr.bytes,0);
const workerSummary=JSON.parse(workerOut.trim());assert.equal(workerSummary.actualWorkerPid,last.actualWorkerPid);assert.equal(workerSummary.allPostchecksPassed,true);assert.equal(workerSummary.originalBindingsStableAfterOutputs,true);assert.equal(workerSummary.allInternalCapturedIdentitiesRestatted,false);
const outputPins=[last.dataset,last.result,last.admission,last.workerObserved,last.observed,supervised.stdout,supervised.stderr,worker.stdoutFile,worker.stderrFile];
assert.deepEqual(outputPins.map(p=>p.name).sort(),[...Object.values(preflight.outputs),...preflight.outerOutputNames].sort());
for(const p of outputPins){assert.equal(p.path,join(work,p.name));check(p,p.name===preflight.outputs.dataset)}
assert.deepEqual(result.dataset,last.dataset);assert.deepEqual(workerSummary.dataset,last.dataset);assert.deepEqual(callerSummary.dataset,last.dataset);assert.deepEqual(admission.dataset,last.dataset);
assert.deepEqual(workerSummary.result,last.result);assert.deepEqual(callerSummary.result,last.result);assert.deepEqual(admission.result,last.result);
assert.equal(result.originalBindingsStableAfterDatasetWrite,true);assert.equal(result.allInternalCapturedIdentitiesRestatted,false);assert.equal(admission.independentAll245NamespaceRowsMatched,true);assert.equal(admission.allInternalCapturedIdentitiesRestatted,false);
const index=JSON.parse(check(config.inputs).content.toString()),productionRoots=JSON.parse(check(index.productionSource).content.toString()),shards=index.shards.map(s=>JSON.parse(check(s.pin).content.toString()));
const sourcePins=[config.inputs,config.inputRootCheck,config.plan,config.namespace,config.ports,index.productionSource,...index.shards.map(s=>s.pin)];
for(const p of [...preflight.readerPins,...preflight.parserPins,...sourcePins])check(p);
const {loadPinnedJsonParser}=await import(pathToFileURL(preflight.readerPins[0].path).href),{readPinnedJsonArray}=await import(pathToFileURL(preflight.readerPins[2].path).href),{prepareToolNamespacePlan}=await import(pathToFileURL(config.plan.path).href);
const plan=prepareToolNamespacePlan({index,shards,productionRoots}),Parser=loadPinnedJsonParser(),rows=[],digest=createHash('sha256');digest.update('[');
let encodedRows=2,control;
function native(v){const s=JSON.stringify(v);assert.ok(Buffer.byteLength(s)<=65536);return JSON.parse(s)}
const namespaceKeys=['metadataSha256','metadataBytesPerPass','legacyCaptureRecordsJsonBytes','entries','files','directories','symlinks','logicalFileBytes','maxFileBytes','perPassPortCalls','totalPortCalls'];
const rowSeal=await readPinnedJsonArray({source:last.dataset,Parser,arrayKey:'rows',expectedCount:245,onRow(value){
 const row=native(value);assert.ok(row&&typeof row==='object'&&!Array.isArray(row));assert.deepEqual(Object.keys(row).sort(),['namespace','sourceNodeIndex']);assert.equal(row.sourceNodeIndex,plan.plans[rows.length].sourceNodeIndex);
 const n=row.namespace;assert.ok(n&&typeof n==='object'&&!Array.isArray(n));assert.deepEqual(Object.keys(n).sort(),[...namespaceKeys].sort());assert.match(n.metadataSha256,/^[a-f0-9]{64}$/);
 for(const key of namespaceKeys.filter(k=>k!=='metadataSha256'))assert.ok(Number.isSafeInteger(n[key])&&n[key]>=0);
 assert.ok(n.entries>0&&n.entries<=300000&&n.directories>0&&n.metadataBytesPerPass>0&&n.metadataBytesPerPass<=4194304);assert.equal(n.entries,n.files+n.directories+n.symlinks);assert.ok(n.logicalFileBytes<=1024**4&&n.maxFileBytes<=n.logicalFileBytes);assert.ok(n.legacyCaptureRecordsJsonBytes>=2&&n.perPassPortCalls>0&&n.totalPortCalls<=1000000);assert.equal(n.totalPortCalls,n.perPassPortCalls*2);
 const s=JSON.stringify(row);encodedRows+=Buffer.byteLength(s)+(rows.length?1:0);assert.ok(encodedRows<=4194304);if(rows.length)digest.update(',');digest.update(s);rows.push(row)
}});
const controlSeal=await readPinnedJsonArray({source:last.dataset,Parser,arrayKey:'controls',expectedCount:1,onRow(v){assert.equal(control,undefined);control=native(v)}});
digest.update(']');const rowsSha256=digest.digest('hex');assert.equal(rowSeal.complete,true);assert.equal(controlSeal.complete,true);assert.deepEqual(rowSeal,admission.rowSeal);assert.deepEqual(controlSeal,admission.controlSeal);assert.deepEqual(control,result.control);
const totals={roots:245,entries:0,files:0,directories:0,symlinks:0,logicalFileBytes:0,maxFileBytes:0,metadataBytesPerPassSum:0,legacyCaptureRecordsJsonBytesSum:0,maxLegacyCaptureRecordsJsonBytes:0,portCalls:0,originalDirectories:762,rootManifests:245};
for(const {namespace:n}of rows){totals.entries+=n.entries;totals.files+=n.files;totals.directories+=n.directories;totals.symlinks+=n.symlinks;totals.logicalFileBytes+=n.logicalFileBytes;totals.maxFileBytes=Math.max(totals.maxFileBytes,n.maxFileBytes);totals.metadataBytesPerPassSum+=n.metadataBytesPerPass;totals.legacyCaptureRecordsJsonBytesSum+=n.legacyCaptureRecordsJsonBytes;totals.maxLegacyCaptureRecordsJsonBytes=Math.max(totals.maxLegacyCaptureRecordsJsonBytes,n.legacyCaptureRecordsJsonBytes);totals.portCalls+=n.totalPortCalls}
for(const n of Object.values(totals))assert.ok(Number.isSafeInteger(n)&&n>=0);
for(const v of [control,admission,callerSummary,last]){assert.deepEqual(v.totals,totals);assert.equal(v.rowsSha256,rowsSha256)}
assert.deepEqual(workerSummary.totals,totals);
for(const[k,v]of Object.entries({schema:'launcher-package-tool-namespace-control/v1',head,actualWorkerPid:last.actualWorkerPid,sourceSelection:config.inputs,sourceSelectionRootCheck:config.inputRootCheck,sourcePins,session:preflight.session,codePins:[config.plan,config.namespace,config.ports],nodePin:preflight.nodePin,environment:preflight.environment,coldLoaderContract:preflight.coldLoaderContract,coldLoaderContractEstablishedByFrozenCaller:true,limits:config.limits,maxDatasetBytes:4194304,originalDirectoriesVerified:762,originalParentDirectoriesVerified:517,originalRootAndManifestIdentitiesVerified:245,perRootPasses:2,captureComplete:true,atomicSnapshot:false,contentHashed:false,manifestPayloadRehashed:false,rawLiteralLinksOnly:true,noTotalHeapBoundClaim:true,sourcePayloadProvenanceAttested:false,sourceProjectionAdmitted:false,actualDependencyResolution:false,productionClosureAdmitted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}))assert.deepEqual(control[k],v);
function stats(s,guards){assert.equal(s.failed,false);assert.equal(s.originalGuardCalls,guards);assert.equal(s.portCalls,totals.portCalls);assert.equal(s.rowsJsonBytes,encodedRows);assert.ok(Number.isFinite(s.elapsedMs)&&s.elapsedMs>=0&&s.elapsedMs<=60000)}
stats(control.statistics,4516);stats(result.afterDatasetWrite,5523);stats(workerSummary.statistics,6530);stats(admission.workerStatistics,6530);stats(admission.independentStatistics,5523);stats(callerSummary.independentStatistics,6530);
assert.equal(admission.combinedLogicalPortCalls,totals.portCalls*2);assert.ok(admission.combinedLogicalPortCalls<=4000000);
assert.equal(status.receivedBytes.stdout,Buffer.byteLength(callerOut));assert.equal(status.receivedBytes.stderr,0);assert.equal(status.retainedBytes.stdout,status.receivedBytes.stdout);assert.equal(status.retainedBytes.stderr,0);
artifacts();for(const p of outputPins)check(p,p.name===preflight.outputs.dataset);
const binding={schema:'launcher-package-tool-namespace-terminal-binding/v1',head,actualTool:rawPin,exactToolPacket:packetPin,rootGo:goPin,finalStrongReview:reviewPin,outputs:outputPins,rowSeal,controlSeal,rowsSha256,encodedRowsBytes:encodedRows,totals,actualSupervisorPid:last.actualSupervisorPid,actualCallerPid:last.actualCallerPid,actualWorkerPid:last.actualWorkerPid,actualToolTerminalStatus:0,allThreeActorTerminalsObserved:true,allHandlesRetiredNeverQueryAgain:true,all245SavedRowsAndCountsDigestBound:true,callerIndependentAll245RowsMatched:true,rawTerminalSavedBeforeAssertions:true,currentSourceRuntimeOutputPinsAndHeadVerified:true,workerStatistics:workerSummary.statistics,callerStatistics:callerSummary.independentStatistics,supervisedElapsedMs:status.elapsedMs,combinedLogicalPortCalls:admission.combinedLogicalPortCalls,metadataOnly:true,targetPayloadOpenedOrHashed:false,allInternalCapturedIdentitiesRestatted:false,finiteNamespaceObservationAccepted:true,atomicSnapshot:false,sourcePayloadProvenanceAttested:false,sourceProjectionAdmitted:false,actualDependencyResolution:false,productionClosureAdmitted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false,spentDoNotReplay:true};
console.log(JSON.stringify({binding:saveNew('launcher-package-tool-namespace-terminal-binding-01.json',JSON.stringify(binding)+'\n'),totals,rowsSha256,encodedRowsBytes:encodedRows,combinedLogicalPortCalls:admission.combinedLogicalPortCalls}));
