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


const {spawnSync}=await import('node:child_process'),{posix}=await import('node:path');
function check(p,retain=true){const f=checkedFile(p.path,retain?65536:Math.max(1,p.bytes),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f;}
let attempted=false;
export async function runOptionalAliasProbe({preflightPin}){
 assert.equal(attempted,false,'This caller is single use');attempted=true;
 const preflight=JSON.parse(check(preflightPin).content);assert.equal(preflight.schema,'launcher-package-production-optional-alias-probe-preflight/v1');assert.equal(preflight.oneReadOnlyAliasProbeGo,true);assert.equal(preflight.fullGraphQueryGo,false);assert.equal(preflight.packageExecutionAdmitted,false);
 assert.equal(preflight.head,'c86c34ee47b7e6ce8f6e80912684fd195292a915');assert.equal(pathToFileURL(preflight.caller.path).href,import.meta.url);
 const names=['launcher-package-production-optional-alias-probe-candidate-01.json','launcher-package-production-optional-alias-probe-stdout-01.txt','launcher-package-production-optional-alias-probe-stderr-01.txt','launcher-package-production-optional-alias-probe-observed-01.json','launcher-package-production-optional-alias-probe-root-admission-01.json'];assert.deepEqual(preflight.outputNames,names);
 const input=JSON.parse(check(preflight.inputs).content),b=input.selectedBaselines,baseline=[...b.savedWitnesses.directories,...b.savedWitnesses.manifests].map(r=>r.row),baselineMap=new Map(baseline.map(r=>[r.path,r])),planned=input.expectedFutureRead;
 assert.equal(baselineMap.size,9);assert.equal(input.actualPhysicalAliasProbe,false);
 for(const p of [preflight.reader,preflight.caller,preflight.inputs,preflight.root,preflight.strong,...preflight.codePins])check(p);check(preflight.nodePin,false);
 for(const name of names)assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'});
 assert.equal(git(['rev-parse','HEAD']).toString().trim(),preflight.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
 const env={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'},args=['--input-type=module'],started=new Date().toISOString(),run=spawnSync(preflight.nodePin.path,args,{input:check(preflight.reader).content,cwd:repo,env,timeout:90000,maxBuffer:32768});
 const stdout=saveNew(names[1],run.stdout??Buffer.alloc(0)),stderr=saveNew(names[2],run.stderr??Buffer.alloc(0)),observed=saveNew(names[3],JSON.stringify({schema:'launcher-package-production-optional-alias-probe-observed/v1',head:preflight.head,reader:preflight.reader,caller:preflight.caller,preflight:preflightPin,nodePin:preflight.nodePin,command:{executable:preflight.nodePin.path,args,cwd:repo,env},started,finished:new Date().toISOString(),actualReaderPid:run.pid,status:run.status,signal:run.signal,error:run.error?String(run.error.stack??run.error):null,stdout,stderr,fullGraphQueryRun:false,packageExecutionAdmitted:false},null,2)+'\n');
 console.log(JSON.stringify({observed,stdout,stderr,status:run.status,signal:run.signal,error:run.error?String(run.error):null,actualReaderPid:run.pid}));
 assert.equal(run.status,0,'Physical optional-alias reader failed; preserve artifacts and do not replay');assert.equal(run.signal,null);assert.equal(run.error,undefined);
 const lines=check(stdout).content.toString().trim().split('\n');assert.equal(lines.length,1);const summary=JSON.parse(lines[0]),candidatePin=summary.output;assert.equal(candidatePin.path,join(work,names[0]));assert.ok(candidatePin.bytes<=65536);const data=JSON.parse(check(candidatePin).content);
 assert.equal(data.schema,'launcher-package-production-optional-alias-probe-candidate/v1');assert.equal(data.head,preflight.head);assert.deepEqual(data.input,preflight.inputs);assert.deepEqual(data.codePins,preflight.codePins);assert.deepEqual(data.nodePin,preflight.nodePin);
 assert.deepEqual(data.manifestNodes,[b.productionForestDebugNode51.row,b.builderSupportsColorNode.row]);assert.deepEqual(data.lockReference,b.reachabilityOptionalEdge);assert.deepEqual(data.expectedTarget,planned.target);
 assert.equal(data.records.length,10);assert.equal(new Set(data.records.map(r=>r.path)).size,10);assert.equal(data.recordSha256,hash(Buffer.from(JSON.stringify(data.records))));
 assert.deepEqual(new Set(data.records.map(r=>r.path)),new Set([...baselineMap.keys(),planned.aliasPath]));for(const row of data.records)if(row.path!==planned.aliasPath)assert.deepEqual(row,baselineMap.get(row.path));
 const alias=data.records.find(r=>r.path===planned.aliasPath);assert.deepEqual(data.alias,alias);assert.ok(alias.kind==='alias'||alias.kind==='absent-alias');assert.equal(data.status,alias.kind==='alias'?'present':'missing');
 if(alias.kind==='alias')assert.equal(posix.resolve(dirname(alias.path),alias.literalTarget),planned.target.path);
 assert.equal(data.aliasIsFirstCapture,true);assert.equal(data.aliasTargetWasFollowed,false);assert.equal(data.aliasTargetLexicallyMatchesSavedTarget,data.status==='present');assert.equal(data.sourceWitnessesMatchOriginal,true);assert.equal(data.actualManifestNodesMatchSaved,true);
 assert.equal(summary.nodeCount,2);assert.equal(summary.recordCount,10);assert.equal(summary.recordSha256,data.recordSha256);assert.equal(summary.status,data.status);assert.equal(summary.allOriginalRowsAndNewAliasRecheckedAfterSave,true);assert.equal(summary.postReadPasses,2);
 for(const key of ['actualDependencyResolution','productionClosureAdmitted','sourceProjectionAdmitted','sourcePayloadProvenanceAttested','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(data[key],false);
 const {createCapturedReadSetVerifier}=await import(pathToFileURL(preflight.codePins[1].path).href),verify=createCapturedReadSetVerifier({rootPrefix:'/Users/taowang/projects/tockteam/node_modules/.pnpm'}),passes=[];
 function independentPass(label){
  for(const row of data.records)verify(row);
  for(const node of data.manifestNodes){
   const f=check(node.manifest),raw=f.content.toString();assert.ok(Buffer.from(raw).equals(f.content));const parsed=JSON.parse(raw);assert.ok(parsed&&typeof parsed==='object'&&!Array.isArray(parsed));const declarations={};for(const key of ['name','version','dependencies','optionalDependencies','peerDependencies','peerDependenciesMeta'])if(Object.hasOwn(parsed,key))declarations[key]=parsed[key];assert.deepEqual(declarations,node.declarations);
  }
  check(candidatePin);check(preflight.inputs);check(preflight.reader);check(preflight.caller);check(preflightPin);passes.push({label,rows:10,nodes:2,recordSha256:data.recordSha256,allPhysicalRowsVerified:true,allActualManifestDeclarationsMatch:true});
 }
 independentPass('after-reader-terminal');for(const p of preflight.codePins)check(p);independentPass('before-admission');
 const admission=saveNew(names[4],JSON.stringify({schema:'launcher-package-production-optional-alias-probe-root-admission/v1',head:preflight.head,preflight:preflightPin,reader:preflight.reader,caller:preflight.caller,inputs:preflight.inputs,candidate:candidatePin,observed,actualReaderPid:run.pid,readerStatus:0,readerSignal:null,passes,aliasStatus:data.status,recordSha256:data.recordSha256,originalBaselineRowsMatched:9,firstCapturedAliasRows:1,candidatePendingActualCallerTerminal:true,actualDependencyResolution:false,productionClosureAdmitted:false,sourceProjectionAdmitted:false,sourcePayloadProvenanceAttested:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false},null,2)+'\n');
 independentPass('after-admission-write');assert.deepEqual(full(lstatSync(preflight.nodePin.path,{bigint:true})),preflight.nodePin.identity);assert.equal(git(['rev-parse','HEAD']).toString().trim(),preflight.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
 console.log(JSON.stringify({summary,observed,admission,passes,actualReaderPid:run.pid,terminalReaderStatus:0,allPostchecksPassed:true,fullGraphQueryRun:false,packageExecutionAdmitted:false,spentDoNotReplay:true}));
 return {summary,observed,admission,passes,actualReaderPid:run.pid,terminalReaderStatus:0};
}
