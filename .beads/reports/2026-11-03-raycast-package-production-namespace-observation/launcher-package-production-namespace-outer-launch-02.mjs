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


const environmentGuard={"name":"launcher-package-namespace-environment-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-namespace-environment-01.mjs","bytes":1506,"sha256":"3dd812eb1ea424b12bc57b8afa9a0d624a23955fc2a9638b365356c383bd083e","identity":{"dev":"16777234","ino":"521909187","uid":"501","mode":"33152","size":"1506","mtimeNs":"1793694385171252627","ctimeNs":"1793694385171252627"}};check(environmentGuard);
const {assertNamespaceEnvironment}=await import(pathToFileURL(environmentGuard.path).href);
const runtimeEnvironment=assertNamespaceEnvironment(Object.fromEntries(Object.entries(process.env)));
const preflightPin={"name":"launcher-package-production-namespace-preflight-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-namespace-preflight-02.json","bytes":12678,"sha256":"7c87a67394422af8a80e65441088daf06424b65538f1481e9219e32b59970772","identity":{"dev":"16777234","ino":"521909584","uid":"501","mode":"33152","size":"12678","mtimeNs":"1793694663783997684","ctimeNs":"1793694663783997684"}},inner={"name":"launcher-package-production-namespace-inner-launch-02.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-namespace-inner-launch-02.mjs","bytes":6206,"sha256":"d340455cd5600884ffaa4eb445843dd65eefd7f1eab43f7e9c9218a6200dc30e","identity":{"dev":"16777234","ino":"521909614","uid":"501","mode":"33152","size":"6206","mtimeNs":"1793694728326416073","ctimeNs":"1793694728326416073"}},watchdog={"name":"launcher-package-node-group-watchdog-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-node-group-watchdog-01.mjs","bytes":5444,"sha256":"1d470f1ea0fdbb339aa931836983392ed11548159beacb1b181877ecc84da8ac","identity":{"dev":"16777234","ino":"521907919","uid":"501","mode":"33152","size":"5444","mtimeNs":"1793692416971604750","ctimeNs":"1793692416971604750"}};
function check(p,retain=true){const f=checkedFile(p.path,retain?65536:Math.max(1,p.bytes),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
const data=JSON.parse(check(preflightPin).content);assert.equal(data.oneReadOnlyNamespaceCensusGo,true);assert.equal(data.fullPayloadCaptureGo,false);assert.equal(data.packageExecutionAdmitted,false);assert.deepEqual(data.watchdog,watchdog);assert.deepEqual(data.environmentGuard,environmentGuard);
for(const p of [inner,watchdog,data.rootReview,data.strongReview,data.watchdogRootReview,data.watchdogStrongReview,data.watchdogScope,data.environmentRootReview,environmentGuard,data.reader,data.caller,...data.codePins,data.config.inputs,data.config.roots])check(p);
check(data.nodePin,false);
assert.equal(git(['rev-parse','HEAD']).toString().trim(),data.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
for(const name of [...data.outputNames,...data.outerOutputNames])assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'});
const input=check(inner).content.toString();assert.ok(Buffer.from(input).equals(check(inner).content));
const {superviseNodeGroup}=await import(pathToFileURL(watchdog.path).href);check(watchdog);
console.log(JSON.stringify({phase:'namespace-supervisor-starting',actualSupervisorPid:process.pid,head:data.head,preflight:preflightPin,inner,watchdog,options:data.outerOptions}));
const started=new Date().toISOString(),run=await superviseNodeGroup({input,...data.outerOptions});
const stdout=saveNew(data.outerOutputNames[0],run.stdout),stderr=saveNew(data.outerOutputNames[1],run.stderr);
const {stdout:rawOut,stderr:rawErr,...status}=run;
const observed=saveNew(data.outerOutputNames[2],JSON.stringify({schema:'launcher-package-production-namespace-supervisor-observed/v1',head:data.head,preflight:preflightPin,inner,watchdog,nodePin:data.nodePin,options:data.outerOptions,environment:data.outerEnvironment,nodeArgs:data.outerNodeArgs,runtimeEnvironment,actualSupervisorPid:process.pid,actualCallerPid:run.actualPid,started,finished:new Date().toISOString(),status,stdout,stderr,actualSupervisorTerminalPendingTool:true,finiteNamespaceMetadataAccepted:false,fullPayloadCaptureGo:false,packageExecutionAdmitted:false,wholeGoalComplete:false},null,2)+'\n');
console.log(JSON.stringify({observed,stdout,stderr,actualSupervisorPid:process.pid,actualCallerPid:run.actualPid,status}));
assert.equal(run.spawned,true);assert.equal(run.closed,true);assert.equal(run.terminalConfirmed,true);assert.equal(run.code,0);assert.equal(run.signal,null);assert.equal(run.reason,null);assert.equal(run.rawComplete,true);assert.deepEqual(run.errors,[]);assert.deepEqual(run.killAttempts,[]);
assert.ok(Number.isSafeInteger(run.actualPid)&&run.actualPid>0);const raw=check(stdout).content.toString();assert.ok(Buffer.from(raw).equals(check(stdout).content));
const lines=raw.trim().split('\n').map(line=>JSON.parse(line));assert.equal(lines.length,3);
const returned=lines[2];assert.equal(returned.role,'namespace-caller-function-returned');assert.equal(returned.actualCallerPid,run.actualPid);assert.equal(returned.actualCallerTerminalPendingOuterClose,true);
assert.equal(returned.result.terminalReaderStatus,0);assert.equal(returned.result.actualReaderPid,lines[0].actualReaderPid);assert.equal(returned.result.actualReaderPid,lines[1].actualReaderPid);
assert.equal(lines[1].allPostchecksPassed,true);assert.equal(lines[1].independentCallerTwoPassMatched,true);assert.equal(lines[1].spentDoNotReplay,true);
const candidate=returned.result.summary.output;check(candidate);assert.equal(candidate.path,join(work,data.outputNames[0]));check(returned.result.admission);check(returned.result.observed);
for(const p of [inner,watchdog,preflightPin,data.rootReview,data.strongReview,data.watchdogRootReview,data.watchdogStrongReview,data.watchdogScope,data.environmentRootReview,environmentGuard,data.reader,data.caller,...data.codePins,data.config.inputs,data.config.roots])check(p);
assert.deepEqual(full(lstatSync(data.nodePin.path,{bigint:true})),data.nodePin.identity);
assert.equal(git(['rev-parse','HEAD']).toString().trim(),data.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
console.log(JSON.stringify({phase:'namespace-supervisor-function-returned',actualSupervisorPid:process.pid,actualCallerPid:run.actualPid,actualReaderPid:returned.result.actualReaderPid,observed,candidate,admission:returned.result.admission,callerClosedStatus:0,readerClosedStatus:0,allPostchecksPassed:true,actualSupervisorTerminalPendingTool:true,fullPayloadCaptureGo:false,packageExecutionAdmitted:false,wholeGoalComplete:false,spentDoNotReplay:true}));
