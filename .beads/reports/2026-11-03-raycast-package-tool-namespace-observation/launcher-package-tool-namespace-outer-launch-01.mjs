import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, realpathSync, fsyncSync, writeFileSync } from 'node:fs'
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


assert.equal(process.platform,'darwin');assert.equal(process.arch,'arm64');assert.equal(process.getuid(),501);assert.equal(process.cwd(),repo)
const preflightPin={"name":"launcher-package-tool-namespace-preflight-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-preflight-01.json","bytes":15043,"sha256":"eebfde54ff6f1070c48c9023dfe0a939fbbab8b7667707dd790e07711a0e739e","identity":{"dev":"16777234","ino":"521926447","uid":"501","mode":"33152","size":"15043","mtimeNs":"1793714609967812386","ctimeNs":"1793714609967812386"}},inner={"name":"launcher-package-tool-namespace-inner-launch-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-inner-launch-01.mjs","bytes":7390,"sha256":"d345392936c585176a8be87d2741c2fc3fdb083aa8e210507b85899f66d2fb34","identity":{"dev":"16777234","ino":"521926449","uid":"501","mode":"33152","size":"7390","mtimeNs":"1793714610034114945","ctimeNs":"1793714610034114945"}},watchdog={"name":"launcher-package-node-group-watchdog-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-node-group-watchdog-01.mjs","bytes":5444,"sha256":"1d470f1ea0fdbb339aa931836983392ed11548159beacb1b181877ecc84da8ac","identity":{"dev":"16777234","ino":"521907919","uid":"501","mode":"33152","size":"5444","mtimeNs":"1793692416971604750","ctimeNs":"1793692416971604750"}},environment={"name":"launcher-package-namespace-environment-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-namespace-environment-01.mjs","bytes":1506,"sha256":"3dd812eb1ea424b12bc57b8afa9a0d624a23955fc2a9638b365356c383bd083e","identity":{"dev":"16777234","ino":"521909187","uid":"501","mode":"33152","size":"1506","mtimeNs":"1793694385171252627","ctimeNs":"1793694385171252627"}},coldLoaderContract={"name":"launcher-package-tool-namespace-session-cold-loader-contract-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-session-cold-loader-contract-01.json","bytes":3970,"sha256":"76846416bdd7104b844333ed15cf85d76c1eb05d8238b6aa0df413cd949fa08a","identity":{"dev":"16777234","ino":"521923620","uid":"501","mode":"33152","size":"3970","mtimeNs":"1793710979473289777","ctimeNs":"1793710979473289777"}};
function check(p,retain=true){assert.ok(Number.isSafeInteger(p.bytes)&&p.bytes>=0&&(retain?p.bytes<=65536:p.bytes<=4194304||p.path===data.nodePin.path&&p.bytes===121911744));const f=checkedFile(p.path,retain?65536:Math.max(1,p.bytes),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
for(const p of [preflightPin,inner,watchdog,environment,coldLoaderContract])check(p)
const {assertNamespaceEnvironment}=await import(pathToFileURL(environment.path).href)
const runtimeEnvironment=assertNamespaceEnvironment(Object.fromEntries(Object.entries(process.env))),data=JSON.parse(check(preflightPin).content.toString())
assert.equal(data.schema,'launcher-package-tool-namespace-preflight/v1')
assert.equal(data.oneReadOnlyToolNamespaceCensusGo,true);assert.equal(data.rootAndStrongAllThreeReferenceReviewPassed,true);assert.equal(data.coldLoaderContractEstablished,true)
assert.equal(data.outerFinalReviewRequired,true);assert.equal(data.exactExternalLaunchBindingRequired,true)
for(const key of ['packageExecutionAdmitted','actualPackageOwnerGo','sourcePayloadProvenanceAttested','sourceProjectionAdmitted','actualDependencyResolution','productionClosureAdmitted','wholeGoalComplete'])assert.equal(data[key],false)
assert.deepEqual(data.watchdog,watchdog);assert.deepEqual(data.environment,environment);assert.deepEqual(data.coldLoaderContract,coldLoaderContract)
assert.deepEqual(data.outerOptions,{timeoutMs:180000,drainMs:5000,maxOutputBytes:32768})
assert.deepEqual(data.outerEnvironment,{HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'})
assert.deepEqual(data.outerNodeArgs,['--input-type=module']);assert.equal(data.outerShell,'/bin/zsh');assert.equal(data.outerShellLogin,false)
const pins=[preflightPin,inner,watchdog,environment,coldLoaderContract,data.coldEntryMap,data.rootSourceReview,data.strongSourceReview,data.rootSourcePinCheck,data.sessionRootReview,data.sessionStrongReview,data.sessionStrongReviewRootCheck,data.watchdogRootReview,data.watchdogStrongReview,data.watchdogScope,data.environmentRootReview,data.reader,data.caller,data.session,data.config.inputs,data.config.inputRootCheck,data.config.plan,data.config.namespace,data.config.ports,...data.readerPins,...data.parserPins]
const index=JSON.parse(check(data.config.inputs).content.toString());assert.equal(index.shards.length,9)
pins.push(index.productionSource,...index.shards.map(s=>s.pin))
function artifacts(){for(const p of pins)check(p);assert.deepEqual(full(lstatSync(data.nodePin.path,{bigint:true})),data.nodePin.identity);assertNamespaceEnvironment(process.env)}
function cleanGit(){assert.equal(git(['rev-parse','HEAD']).toString().trim(),data.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0)}
artifacts();check(data.nodePin,false);cleanGit()
assert.equal(new Set([...Object.values(data.outputs),...data.outerOutputNames]).size,9)
for(const name of [...Object.values(data.outputs),...data.outerOutputNames]){assert.equal(basename(name),name);assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})}
const input=check(inner).content.toString();assert.ok(Buffer.from(input).equals(check(inner).content))
const {superviseNodeGroup}=await import(pathToFileURL(watchdog.path).href);check(watchdog)
console.log(JSON.stringify({phase:'tool-namespace-supervisor-starting',actualSupervisorPid:process.pid,head:data.head,preflight:preflightPin,inner,watchdog,options:data.outerOptions}))
const started=new Date().toISOString(),run=await superviseNodeGroup({input,...data.outerOptions})
const stdout=saveNew(data.outerOutputNames[0],run.stdout),stderr=saveNew(data.outerOutputNames[1],run.stderr)
const {stdout:rawOut,stderr:rawErr,...status}=run
const observed=saveNew(data.outerOutputNames[2],JSON.stringify({schema:'launcher-package-tool-namespace-supervisor-observed/v1',head:data.head,preflight:preflightPin,inner,watchdog,nodePin:data.nodePin,options:data.outerOptions,environment:data.outerEnvironment,nodeArgs:data.outerNodeArgs,runtimeEnvironment,actualSupervisorPid:process.pid,actualCallerPid:run.actualPid,started,finished:new Date().toISOString(),status,stdout,stderr,rawSavedBeforeStatusAssertions:true,actualSupervisorTerminalPendingTool:true,finiteNamespaceObservationAccepted:false,atomicSnapshot:false,contentHashed:false,sourcePayloadProvenanceAttested:false,productionClosureAdmitted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false})+'\n')
console.log(JSON.stringify({observed,stdout,stderr,actualSupervisorPid:process.pid,actualCallerPid:run.actualPid,status}))
assert.equal(run.spawned,true);assert.equal(run.closed,true);assert.equal(run.terminalConfirmed,true);assert.equal(run.code,0);assert.equal(run.signal,null);assert.equal(run.reason,null)
assert.equal(run.rawComplete,true);assert.deepEqual(run.errors,[]);assert.deepEqual(run.killAttempts,[])
assert.ok(Number.isSafeInteger(run.actualPid)&&run.actualPid>0)
const raw=check(stdout).content.toString();assert.ok(Buffer.from(raw).equals(check(stdout).content))
const lines=raw.trim().split('\n').map(line=>JSON.parse(line));assert.equal(lines.length,2)
const [summary,returned]=lines
assert.equal(returned.role,'tool-namespace-caller-module-returned');assert.equal(returned.actualCallerPid,run.actualPid);assert.equal(returned.actualCallerTerminalPendingOuterClose,true)
assert.equal(summary.actualCallerPid,run.actualPid);assert.ok(Number.isSafeInteger(summary.actualWorkerPid)&&summary.actualWorkerPid>0);assert.notEqual(summary.actualWorkerPid,run.actualPid)
assert.equal(summary.allPostchecksPassed,true);assert.equal(summary.candidatePendingActualCallerTerminal,true);assert.equal(summary.finiteNamespaceObservationAccepted,false)
assert.equal(summary.originalBindingsStableAfterOutputGuards,true);assert.equal(summary.allInternalCapturedIdentitiesRestatted,false)
for(const key of ['packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(summary[key],false)
for(const [p,key,max]of [[summary.dataset,'dataset',4194304],[summary.result,'result',65536],[summary.admission,'admission',65536],[summary.workerObserved,'workerObserved',65536]]){
 assert.equal(p.name,data.outputs[key]);assert.equal(p.path,join(work,data.outputs[key]));assert.ok(Number.isSafeInteger(p.bytes)&&p.bytes>0&&p.bytes<=max);check(p,key!=='dataset')
}
const admission=JSON.parse(check(summary.admission).content.toString()),worker=JSON.parse(check(summary.workerObserved).content.toString())
assert.equal(admission.actualCallerPid,run.actualPid);assert.equal(admission.actualWorkerPid,summary.actualWorkerPid)
assert.equal(admission.workerStatus,0);assert.equal(admission.workerSignal,null);assert.equal(admission.independentAll245NamespaceRowsMatched,true)
assert.ok(Number.isSafeInteger(admission.combinedLogicalPortCalls)&&admission.combinedLogicalPortCalls>0&&admission.combinedLogicalPortCalls<=4000000)
assert.equal(admission.combinedLogicalPortCalls,summary.totals.portCalls*2);assert.equal(admission.maxCombinedLogicalPortCalls,4000000)
assert.equal(admission.finiteNamespaceObservationAccepted,false);assert.equal(admission.candidatePendingActualCallerTerminal,true)
assert.equal(admission.originalBindingsStableAfterOutputGuards,true);assert.equal(admission.allInternalCapturedIdentitiesRestatted,false)
assert.deepEqual(admission.dataset,summary.dataset);assert.deepEqual(admission.result,summary.result);assert.deepEqual(admission.totals,summary.totals);assert.equal(admission.rowsSha256,summary.rowsSha256)
assert.equal(worker.status,0);assert.equal(worker.signal,null);assert.equal(worker.error,null);assert.equal(worker.actualCallerPid,run.actualPid);assert.equal(worker.actualWorkerPid,summary.actualWorkerPid)
for(const p of [worker.stdoutFile,worker.stderrFile]){assert.ok(p.name===data.outputs.workerStdout||p.name===data.outputs.workerStderr);assert.equal(p.path,join(work,p.name));check(p)}
artifacts();cleanGit()
console.log(JSON.stringify({phase:'tool-namespace-supervisor-function-returned',actualSupervisorPid:process.pid,actualCallerPid:run.actualPid,actualWorkerPid:summary.actualWorkerPid,observed,dataset:summary.dataset,result:summary.result,admission:summary.admission,workerObserved:summary.workerObserved,totals:summary.totals,rowsSha256:summary.rowsSha256,callerClosedStatus:0,workerClosedStatus:0,allPostchecksPassed:true,actualSupervisorTerminalPendingTool:true,finiteNamespaceObservationAccepted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false,spentDoNotReplay:true}))
