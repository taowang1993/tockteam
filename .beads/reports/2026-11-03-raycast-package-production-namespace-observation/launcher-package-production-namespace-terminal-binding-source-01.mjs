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


const candidate={"name":"launcher-package-production-namespace-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-namespace-candidate-01.json","bytes":13630,"sha256":"bafa2976f968f65ec4ce51766d269aa97a3c03f7e49f0c8287aa61a1f351ee96","identity":{"dev":"16777234","ino":"521910347","uid":"501","mode":"33152","size":"13630","mtimeNs":"1793695310943224680","ctimeNs":"1793695310943224680"}},tool={"name":"launcher-package-production-namespace-original-tool-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-namespace-original-tool-01.json","bytes":24361,"sha256":"745a592d96f3a3d4bbb401d7a247077820032cfea4d8e53c0ffc7dbc1c2d5fa9","identity":{"dev":"16777234","ino":"521910414","uid":"501","mode":"33152","size":"24361","mtimeNs":"1793695399146929666","ctimeNs":"1793695399146929666"}},outerObserved={"name":"launcher-package-production-namespace-supervisor-observed-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-namespace-supervisor-observed-01.json","bytes":4486,"sha256":"1b46a016352d93fc209c8ac1e04fe9f6b3c0268cffa30aa2f4eb1e85fcc0db2c","identity":{"dev":"16777234","ino":"521910355","uid":"501","mode":"33152","size":"4486","mtimeNs":"1793695311826995438","ctimeNs":"1793695311826995438"}},admissionPin={"name":"launcher-package-production-namespace-root-admission-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-namespace-root-admission-01.json","bytes":3986,"sha256":"fa0827ff8f5a7e28bc60fd6efed02096b43284ae9e0507916836a2a210f5fdea","identity":{"dev":"16777234","ino":"521910352","uid":"501","mode":"33152","size":"3986","mtimeNs":"1793695311716340469","ctimeNs":"1793695311716340469"}},preflightPin={"name":"launcher-package-production-namespace-preflight-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-namespace-preflight-02.json","bytes":12678,"sha256":"7c87a67394422af8a80e65441088daf06424b65538f1481e9219e32b59970772","identity":{"dev":"16777234","ino":"521909584","uid":"501","mode":"33152","size":"12678","mtimeNs":"1793694663783997684","ctimeNs":"1793694663783997684"}},bindingPin={"name":"launcher-package-production-namespace-outer-binding-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-namespace-outer-binding-02.json","bytes":18312,"sha256":"220f5a58f48f857175c2a41f737b6ac052b82d42074d540c84ac4998dda6b99b","identity":{"dev":"16777234","ino":"521909912","uid":"501","mode":"33152","size":"18312","mtimeNs":"1793694812995682045","ctimeNs":"1793694812995682045"}},finalReview={"name":"launcher-package-production-namespace-final-launch-review-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-namespace-final-launch-review-02.json","bytes":10273,"sha256":"7abd9fa295a54dc860ce8e69dc943efd1849bdd3719b622938861a152b45b13c","identity":{"dev":"16777234","ino":"521910193","uid":"501","mode":"33188","size":"10273","mtimeNs":"1793695156816204907","ctimeNs":"1793695156816204907"}};
function check(p,retain=true){const f=checkedFile(p.path,retain?65536:Math.max(1,p.bytes),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
const actual=JSON.parse(check(tool).content);assert.equal(actual.terminal.exit_code,0);assert.equal(actual.initial.session_id,86700);
const out=JSON.parse(check(outerObserved).content),pf=JSON.parse(check(preflightPin).content),data=JSON.parse(check(candidate).content),admission=JSON.parse(check(admissionPin).content);
assert.deepEqual(out.preflight,preflightPin);assert.equal(out.actualSupervisorPid,34907);assert.equal(out.actualCallerPid,34916);
assert.equal(out.status.closed,true);assert.equal(out.status.terminalConfirmed,true);assert.equal(out.status.code,0);assert.equal(out.status.signal,null);assert.equal(out.status.reason,null);assert.equal(out.status.rawComplete,true);assert.deepEqual(out.status.errors,[]);assert.deepEqual(out.status.killAttempts,[]);
const callerRaw=check(out.stdout),callerLines=callerRaw.content.toString().trim().split('\n').map(JSON.parse);check(out.stderr,false);assert.equal(out.stderr.bytes,0);assert.equal(callerLines.length,3);
const returned=callerLines[2];assert.equal(returned.role,'namespace-caller-function-returned');assert.equal(returned.actualCallerPid,34916);assert.equal(returned.runtimeEnvironment.providedEnvironmentValidated,true);
const callerObserved=callerLines[0].observed,caller=JSON.parse(check(callerObserved).content);assert.equal(caller.actualReaderPid,34927);assert.equal(caller.status,0);assert.equal(caller.signal,null);assert.equal(caller.error,null);
const readerRaw=check(caller.stdout),readerLines=readerRaw.content.toString().trim().split('\n').map(JSON.parse);assert.equal(readerLines.length,1);check(caller.stderr,false);assert.equal(caller.stderr.bytes,0);
assert.deepEqual(readerLines[0].output,candidate);assert.deepEqual(returned.result.summary,readerLines[0]);assert.deepEqual(returned.result.admission,admissionPin);assert.deepEqual(returned.result.observed,callerObserved);
assert.equal(callerLines[1].allPostchecksPassed,true);assert.equal(callerLines[1].independentCallerTwoPassMatched,true);assert.equal(callerLines[1].actualReaderPid,34927);assert.equal(returned.result.actualReaderPid,34927);
assert.deepEqual(data.config,pf.config);assert.deepEqual(data.codePins,pf.codePins);assert.deepEqual(data.nodePin,pf.nodePin);
const totals={roots:85,entries:0,files:0,directories:0,symlinks:0,logicalFileBytes:0,maxFileBytes:0,metadataBytesPerPassSum:0,legacyCaptureRecordsJsonBytesSum:0,maxLegacyCaptureRecordsJsonBytes:0,portCalls:0};
assert.equal(data.rows.length,85);let fit=0;
for(let i=0;i<85;i++){const r=data.rows[i];assert.equal(r[0],i);assert.equal(r.length,11);assert.match(r[1],/^[a-f0-9]{64}$/);for(const n of r.slice(2))assert.ok(Number.isSafeInteger(n)&&n>=0);assert.equal(r[4],r[5]+r[6]+r[7]);assert.ok(r[4]>0&&r[4]<=300000&&r[10]>0&&r[10]<=1000000);
 totals.entries+=r[4];totals.files+=r[5];totals.directories+=r[6];totals.symlinks+=r[7];totals.logicalFileBytes+=r[8];totals.maxFileBytes=Math.max(totals.maxFileBytes,r[9]);totals.metadataBytesPerPassSum+=r[2];totals.legacyCaptureRecordsJsonBytesSum+=r[3];totals.maxLegacyCaptureRecordsJsonBytes=Math.max(totals.maxLegacyCaptureRecordsJsonBytes,r[3]);totals.portCalls+=r[10];if(r[3]<=4194304)fit++;
}
assert.deepEqual(data.totals,totals);assert.equal(hash(Buffer.from(JSON.stringify(data.rows))),data.rowsSha256);assert.deepEqual(readerLines[0].totals,totals);assert.deepEqual(admission.totals,totals);
assert.equal(admission.actualReaderPid,34927);assert.equal(admission.readerStatus,0);assert.equal(admission.readerSignal,null);assert.equal(admission.independentCallerTwoPassSummaryMatched,true);assert.equal(admission.rowsSha256,data.rowsSha256);assert.equal(admission.perRootTotalObservedPasses,4);assert.equal(admission.combinedPortCalls,totals.portCalls*2);assert.equal(admission.candidatePendingActualCallerTerminal,true);assert.equal(admission.finiteNamespaceMetadataAccepted,false);
for(const k of ['atomicSnapshot','contentHashed','manifestPayloadRehashed','sourceProjectionAdmitted','sourcePayloadProvenanceAttested','productionClosureAdmitted','packageExecutionAdmitted','wholeGoalComplete']){assert.equal(data[k],false);assert.equal(admission[k],false)}
for(const p of [tool,candidate,outerObserved,admissionPin,callerObserved,out.stdout,out.stderr,caller.stdout,caller.stderr,preflightPin,bindingPin,finalReview,pf.reader,pf.caller,...pf.codePins,pf.config.inputs,pf.config.roots,pf.watchdog,pf.environmentGuard,pf.rootReview,pf.strongReview,pf.watchdogRootReview,pf.watchdogStrongReview,pf.watchdogScope,pf.environmentRootReview])check(p,p.bytes>0&&p.bytes<=65536);
assert.equal(git(['rev-parse','HEAD']).toString().trim(),pf.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
const receipt=saveNew('launcher-package-production-namespace-terminal-binding-01.json',JSON.stringify({schema:'launcher-package-production-namespace-terminal-binding/v1',head:pf.head,preflight:preflightPin,binding:bindingPin,finalLaunchReview:finalReview,originalTool:tool,candidate,supervisorObserved:outerObserved,callerObserved,rootAdmission:admissionPin,raw:{callerStdout:out.stdout,callerStderr:out.stderr,readerStdout:caller.stdout,readerStderr:caller.stderr},actualTerminal:{supervisor:{pid:34907,actualToolExitCode:0,execSession:86700,retiredNeverQuery:true},caller:{pid:34916,closed:true,status:0,signal:null,retiredNeverQuery:true},reader:{pid:34927,closedStatus:0,signal:null,retiredNeverQuery:true}},allRawBodiesAndFull7PinsVerified:true,independentCallerTwoPassMatched:true,perRootObservedPasses:4,rowsSha256:data.rowsSha256,totals,combinedPortCalls:totals.portCalls*2,all85LegacyRecordWidthsFit4MiB:fit===85,observedSupervisorElapsedMs:out.status.elapsedMs,observedReaderElapsedMs:data.observedElapsedMs,observedCallerElapsedMs:admission.independentObservedElapsedMs,finiteNamespaceMetadataAccepted:true,firstOuterAbortPreserved:true,actualQuerySucceededOnce:true,spentNeverEditOrReplay:true,atomicSnapshot:false,contentHashed:false,manifestPayloadRehashed:false,symlinkContainmentAdmitted:false,actualDependencyResolution:false,sourceProjectionAdmitted:false,sourcePayloadProvenanceAttested:false,productionClosureAdmitted:false,fullPayloadCaptureGo:false,actualPackageOwnerGo:false,packageExecutionAdmitted:false,wholeGoalComplete:false},null,2)+'\n');
console.log(JSON.stringify({receipt,totals,rowsSha256:data.rowsSha256,combinedPortCalls:totals.portCalls*2,all85Fit4MiB:fit===85,actualQuerySucceededOnce:true,allActorsTerminalAndRetired:true}));
