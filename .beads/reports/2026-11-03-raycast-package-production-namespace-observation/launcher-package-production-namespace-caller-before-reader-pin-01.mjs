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


const {spawnSync}=await import('node:child_process');
const expectedConfig={"inputs":{"name":"launcher-package-production-namespace-inputs-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-namespace-inputs-candidate-01.json","bytes":34934,"sha256":"502a7f1a439570566bdbf327fa830b56185d038a02cd34d4ac4c56e5cb24e6e5","identity":{"dev":"16777234","ino":"521906075","uid":"501","mode":"33152","size":"34934","mtimeNs":"1793690031215883026","ctimeNs":"1793690031215883026"}},"roots":{"name":"launcher-package-production-source-roots-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-source-roots-candidate-01.json","bytes":39861,"sha256":"68b75709f853fc38717f781bd3dd25ac1b4c3ae8c1afa5331201916648c63d8e","identity":{"dev":"16777234","ino":"521901820","uid":"501","mode":"33152","size":"39861","mtimeNs":"1793686059040193061","ctimeNs":"1793686059040193061"}},"namespace":{"name":"launcher-package-namespace-summary-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-namespace-summary-01.mjs","bytes":9268,"sha256":"2e1ea1f53f45c1ae37ed0eea73fb3ca84d86b05680998c429e875a83740e6964","identity":{"dev":"16777234","ino":"521905142","uid":"501","mode":"33152","size":"9268","mtimeNs":"1793690313048862394","ctimeNs":"1793690313048862394"}},"ports":{"name":"launcher-build-tree-node-ports-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-tree-node-ports-01.mjs","bytes":7904,"sha256":"1897c4bea813bfeb389de720cad2d87a9211d2e6192490b405f859258c02a206","identity":{"dev":"16777234","ino":"521778917","uid":"501","mode":"33152","size":"7904","mtimeNs":"1793590588486366197","ctimeNs":"1793590588486366197"}},"maxTotalPortCalls":2000000,"deadlineMs":60000},expectedCodePins=[{"name":"launcher-package-production-namespace-session-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-namespace-session-01.mjs","bytes":9482,"sha256":"c77c25dd335a1c609d93b032b736ee142b218ab5aef95b83b79c9e801f2ffaed","identity":{"dev":"16777234","ino":"521906341","uid":"501","mode":"33152","size":"9482","mtimeNs":"1793690547122515876","ctimeNs":"1793690547122515876"}},{"name":"launcher-package-namespace-summary-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-namespace-summary-01.mjs","bytes":9268,"sha256":"2e1ea1f53f45c1ae37ed0eea73fb3ca84d86b05680998c429e875a83740e6964","identity":{"dev":"16777234","ino":"521905142","uid":"501","mode":"33152","size":"9268","mtimeNs":"1793690313048862394","ctimeNs":"1793690313048862394"}},{"name":"launcher-build-tree-node-ports-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-tree-node-ports-01.mjs","bytes":7904,"sha256":"1897c4bea813bfeb389de720cad2d87a9211d2e6192490b405f859258c02a206","identity":{"dev":"16777234","ino":"521778917","uid":"501","mode":"33152","size":"7904","mtimeNs":"1793590588486366197","ctimeNs":"1793590588486366197"}}],expectedReader={"name":"launcher-package-production-namespace-reader-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-namespace-reader-01.mjs","bytes":10874,"sha256":"3c3c8c474b94f37b93aaf823b36aba3fee212d5b2422c0c59b345c32bb7cd76a","identity":{"dev":"16777234","ino":"521906382","uid":"501","mode":"33152","size":"10874","mtimeNs":"1793690636904267754","ctimeNs":"1793690636904267754"}},expectedNode={"name":"node","path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}};
function check(p,retain=true){const f=checkedFile(p.path,retain?65536:Math.max(1,p.bytes),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
let attempted=false;
export async function runProductionNamespaceCensus({preflightPin}){
 assert.equal(attempted,false,'This caller is single use');attempted=true;
 const preflight=JSON.parse(check(preflightPin).content);
 assert.equal(preflight.schema,'launcher-package-production-namespace-preflight/v1');
 assert.equal(preflight.oneReadOnlyNamespaceCensusGo,true);assert.equal(preflight.fullPayloadCaptureGo,false);assert.equal(preflight.packageExecutionAdmitted,false);assert.equal(preflight.wholeGoalComplete,false);
 assert.match(preflight.head,/^[a-f0-9]{40}$/);assert.equal(pathToFileURL(preflight.caller.path).href,import.meta.url);
 assert.deepEqual(preflight.config,expectedConfig);assert.deepEqual(preflight.codePins,expectedCodePins);assert.deepEqual(preflight.reader,expectedReader);assert.deepEqual(preflight.nodePin,expectedNode);
 const names=['launcher-package-production-namespace-candidate-01.json','launcher-package-production-namespace-stdout-01.txt','launcher-package-production-namespace-stderr-01.txt','launcher-package-production-namespace-observed-01.json','launcher-package-production-namespace-root-admission-01.json'];
 assert.deepEqual(preflight.outputNames,names);
 for(const p of [preflight.reader,preflight.caller,preflight.rootReview,preflight.strongReview,...preflight.codePins,expectedConfig.inputs,expectedConfig.roots])check(p);check(preflight.nodePin,false);
 for(const name of names)assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'});
 assert.equal(git(['rev-parse','HEAD']).toString().trim(),preflight.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
 const env={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'},args=['--input-type=module'];
 const started=new Date().toISOString(),run=spawnSync(preflight.nodePin.path,args,{input:check(preflight.reader).content,cwd:repo,env,timeout:90000,killSignal:'SIGKILL',maxBuffer:32768});
 const stdout=saveNew(names[1],run.stdout??Buffer.alloc(0)),stderr=saveNew(names[2],run.stderr??Buffer.alloc(0));
 const observed=saveNew(names[3],JSON.stringify({schema:'launcher-package-production-namespace-observed/v1',head:preflight.head,reader:preflight.reader,caller:preflight.caller,preflight:preflightPin,config:expectedConfig,codePins:expectedCodePins,nodePin:expectedNode,command:{executable:expectedNode.path,args,cwd:repo,env,timeout:90000,killSignal:'SIGKILL',maxBuffer:32768},started,finished:new Date().toISOString(),actualReaderPid:run.pid,status:run.status,signal:run.signal,error:run.error?String(run.error.stack??run.error):null,stdout,stderr,fullPayloadCaptured:false,packageExecutionAdmitted:false},null,2)+'\n');
 console.log(JSON.stringify({observed,stdout,stderr,status:run.status,signal:run.signal,error:run.error?String(run.error):null,actualReaderPid:run.pid}));
 assert.equal(run.status,0,'Namespace reader failed; preserve all evidence and do not replay');assert.equal(run.signal,null);assert.equal(run.error,undefined);
 const lines=check(stdout).content.toString().trim().split('\n');assert.equal(lines.length,1);
 const summary=JSON.parse(lines[0]),candidatePin=summary.output;assert.equal(candidatePin.path,join(work,names[0]));assert.ok(candidatePin.bytes<=65536);
 const data=JSON.parse(check(candidatePin).content);assert.equal(data.schema,'launcher-package-production-namespace-candidate/v1');
 assert.deepEqual(data.config,expectedConfig);assert.deepEqual(data.codePins,expectedCodePins);assert.deepEqual(data.nodePin,expectedNode);
 assert.deepEqual(data.rowFields,['sourceRootIndex','metadataSha256','metadataBytesPerPass','legacyCaptureRecordsJsonBytes','entries','files','directories','symlinks','logicalFileBytes','maxFileBytes','portCallsForTwoPasses']);
 assert.equal(data.rows.length,85);for(let i=0;i<85;i++){const r=data.rows[i];assert.equal(r.length,11);assert.equal(r[0],i);assert.match(r[1],/^[a-f0-9]{64}$/);for(let j=2;j<11;j++)assert.ok(Number.isSafeInteger(r[j])&&r[j]>=0);assert.ok(r[2]>0&&r[2]<=67108864);assert.ok(r[3]>=2);assert.ok(r[4]>0&&r[4]<=300000);assert.equal(r[4],r[5]+r[6]+r[7]);assert.ok(r[6]>0);assert.ok(r[8]<=1024**4);assert.ok(r[9]<=r[8]);assert.ok(r[10]>0&&r[10]<=1000000)}
 assert.equal(data.rowsSha256,hash(Buffer.from(JSON.stringify(data.rows))));
 assert.equal(data.namespaceObserved,true);assert.equal(data.candidateOnly,true);assert.equal(data.rawLiteralLinksOnly,true);assert.equal(data.noTotalHeapBoundClaim,true);assert.equal(data.perRootPasses,2);assert.equal(data.originalParentDirectoriesVerified,177);assert.equal(data.originalRootAndManifestIdentitiesVerified,85);
 for(const k of ['atomicSnapshot','contentHashed','manifestPayloadRehashed','sourceProjectionAdmitted','symlinkContainmentAdmitted','actualDependencyResolution','sourcePayloadProvenanceAttested','productionClosureAdmitted','packageExecutionAdmitted','wholeGoalComplete'])assert.equal(data[k],false);
 assert.equal(summary.rowsSha256,data.rowsSha256);assert.deepEqual(summary.totals,data.totals);assert.equal(summary.allOriginalRootParentManifestIdentitiesRecheckedAfterSave,true);assert.equal(summary.spentDoNotReplay,true);
 for(const p of [preflight.reader,preflight.caller,preflightPin,...preflight.codePins,expectedConfig.inputs,expectedConfig.roots])check(p);
 // Fresh objects and a separate two-pass observation in the caller, after the
 // actual child has closed. No captured namespace row is trusted by itself.
 const {runPinnedProductionNamespaceCensus}=await import(pathToFileURL(preflight.codePins[0].path).href);
 const independent=await runPinnedProductionNamespaceCensus(expectedConfig);
 assert.deepEqual(independent.rows,data.rows);assert.deepEqual(independent.totals,data.totals);assert.equal(independent.rowsSha256,data.rowsSha256);
 independent.guardOriginals();check(candidatePin);
 const admission=saveNew(names[4],JSON.stringify({schema:'launcher-package-production-namespace-root-admission/v1',head:preflight.head,preflight:preflightPin,reader:preflight.reader,caller:preflight.caller,candidate:candidatePin,observed,actualReaderPid:run.pid,readerStatus:0,readerSignal:null,independentCallerTwoPassSummaryMatched:true,rowsSha256:data.rowsSha256,totals:data.totals,independentObservedElapsedMs:independent.observedElapsedMs,originalRootParentManifestPinsVerified:true,perRootTotalObservedPasses:4,combinedPortCalls:data.totals.portCalls+independent.totals.portCalls,combinedPortCallCap:4000000,candidatePendingActualCallerTerminal:true,finiteNamespaceMetadataAccepted:false,atomicSnapshot:false,contentHashed:false,manifestPayloadRehashed:false,symlinkContainmentAdmitted:false,actualDependencyResolution:false,sourceProjectionAdmitted:false,sourcePayloadProvenanceAttested:false,productionClosureAdmitted:false,packageExecutionAdmitted:false,wholeGoalComplete:false},null,2)+'\n');
 independent.guardOriginals();for(const p of [candidatePin,preflight.reader,preflight.caller,preflightPin,...preflight.codePins,expectedConfig.inputs,expectedConfig.roots])check(p);
 assert.deepEqual(full(lstatSync(expectedNode.path,{bigint:true})),expectedNode.identity);
 assert.equal(git(['rev-parse','HEAD']).toString().trim(),preflight.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
 console.log(JSON.stringify({summary,observed,admission,actualReaderPid:run.pid,terminalReaderStatus:0,independentCallerTwoPassMatched:true,combinedPortCalls:data.totals.portCalls+independent.totals.portCalls,allPostchecksPassed:true,fullPayloadCaptured:false,packageExecutionAdmitted:false,spentDoNotReplay:true}));
 return {summary,observed,admission,actualReaderPid:run.pid,terminalReaderStatus:0};
}
