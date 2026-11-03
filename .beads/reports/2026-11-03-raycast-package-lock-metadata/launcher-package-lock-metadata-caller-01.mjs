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


const head='e975ad6c2af617fd949c7dfbca3052c1765c5435',specPin={"name":"launcher-package-lock-metadata-spec-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-lock-metadata-spec-01.json","bytes":22926,"sha256":"fab1af0053e1c943c8f2329da5d0c2ecbae971e4894644433cd99ae9b9d7fc22","identity":{"dev":"16777234","ino":"521891222","uid":"501","mode":"33152","size":"22926","mtimeNs":"1793679480585705984","ctimeNs":"1793679480585705984"}};
function check(p,retain=true){const f=checkedFile(p.path,retain?65536:Math.max(1,p.bytes),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
const spec=JSON.parse(check(specPin).content.toString());assert.equal(spec.schema,'launcher-package-lock-metadata-spec/v1');assert.equal(spec.head,head);assert.equal(spec.fixedDataParserExecutionAdmitted,false);assert.equal(spec.packageExecutionAdmitted,false);assert.equal(spec.modules.length,25);assert.equal(spec.modules.reduce((n,p)=>n+p.bytes,0),111448);
const preflightPath=join(work,'launcher-package-lock-metadata-preflight-01.json'),pf=checkedFile(preflightPath,65536),preflightPin={name:basename(preflightPath),path:preflightPath,bytes:pf.bytes,sha256:pf.sha256,identity:pf.identity},preflight=JSON.parse(pf.content.toString());
assert.equal(preflight.schema,'launcher-package-lock-metadata-preflight/v1');assert.equal(preflight.head,head);assert.deepEqual(preflight.spec,specPin);assert.deepEqual(preflight.nodePin,spec.nodePin);assert.deepEqual(preflight.outputNames,spec.outputNames);assert.equal(preflight.rootAndStrongAllThreeReferenceReviewPassed,true);assert.equal(preflight.fixedDataParserExecutionAdmitted,true);assert.equal(preflight.actualPackageOwnerGo,false);assert.equal(preflight.packageExecutionAdmitted,false);
function guardInputs(){
 check(specPin);check(preflightPin);
 for(const p of [spec.helper,spec.sourceInventory,spec.sourcePayload,spec.sourceSelection,...spec.modules,...spec.readerPins,...spec.parserPins,preflight.worker,preflight.caller])check(p);
 for(const p of spec.sourceDirectories){assert.equal(realpathSync(p.path),p.path);const s=lstatSync(p.path,{bigint:true});assert.ok(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===501n&&(Number(s.mode)&0o022)===0);assert.deepEqual(full(s),p.identity);}
 assert.deepEqual(full(lstatSync(spec.nodePin.path,{bigint:true})),spec.nodePin.identity);assert.deepEqual(bootstrapHelper(),helperIdentity);
}
function cleanGit(){assert.equal(git(['rev-parse','HEAD']).toString().trim(),head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);}
function fixedLockBlob(){
 assert.equal(spec.lock.commit,'0745183c1715c27001ffdd3be860ca96c6557bb6');assert.equal(spec.lock.path,'pnpm-lock.yaml');assert.equal(spec.lock.bytes,579061);assert.equal(spec.lock.sha256,'57884c0efc5dd6cd89cdc6a473ba27d82137f6c16ba7868f2bc614db863ae457');
 // Explicit immutable, known metadata exception; checkedFile retains its 64 KiB cap.
 const bytes=git(['show',spec.lock.commit+':'+spec.lock.path],spec.lock.bytes+1);assert.equal(bytes.length,spec.lock.bytes);assert.equal(hash(bytes),spec.lock.sha256);
 const text=bytes.toString();assert.ok(Buffer.from(text).equals(bytes)&&!text.includes('\0'));return text;
}

const workerPin={"name":"launcher-package-lock-metadata-worker-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-lock-metadata-worker-01.mjs","bytes":13912,"sha256":"b58aa9adb21489e08d06a6f9f9f4d58e6c8c0c0a1da823c33538637218567f4a","identity":{"dev":"16777234","ino":"521891283","uid":"501","mode":"33152","size":"13912","mtimeNs":"1793679537145772376","ctimeNs":"1793679537145772376"}},callerPath=join(work,'launcher-package-lock-metadata-caller-01.mjs'),cf=checkedFile(callerPath,65536),callerPin={name:basename(callerPath),path:callerPath,bytes:cf.bytes,sha256:cf.sha256,identity:cf.identity};
assert.deepEqual(preflight.worker,workerPin);assert.deepEqual(preflight.caller,callerPin);
guardInputs();cleanGit();check(spec.nodePin,false);fixedLockBlob();
for(const name of spec.outputNames)assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'});
const {spawnSync}=await import('node:child_process'),env={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'},args=['--input-type=module'],started=new Date().toISOString();
const run=spawnSync(spec.nodePin.path,args,{input:check(workerPin).content,cwd:repo,env,timeout:spec.limits.wallMs,maxBuffer:32768});
const stdout=run.stdout??Buffer.alloc(0),stderr=run.stderr??Buffer.alloc(0),stdoutFile=saveNew(spec.outputNames[4],stdout),stderrFile=saveNew(spec.outputNames[5],stderr);
const external=saveNew(spec.outputNames[2],JSON.stringify({schema:'launcher-package-lock-metadata-external/v1',head,spec:specPin,preflight:preflightPin,worker:workerPin,caller:callerPin,nodePin:spec.nodePin,command:{executable:spec.nodePin.path,args,cwd:repo,env},started,finished:new Date().toISOString(),actualWorkerPid:run.pid,status:run.status,signal:run.signal,error:run.error?String(run.error.stack??run.error):null,stdoutFile,stderrFile,actualPackageOwnerGo:false,packageExecutionAdmitted:false})+'\n');
assert.equal(run.status,0,'Fixed parser run failed; preserve raw terminal and any outputs');assert.equal(run.signal,null);assert.equal(run.error,undefined);
const text=stdout.toString();assert.ok(Buffer.from(text).equals(stdout));const lines=text.trim().split('\n');assert.equal(lines.length,1);const summary=JSON.parse(lines[0]);
const dataset=summary.dataset,result=summary.result;
for(const [p,name,maximum]of[[dataset,spec.outputNames[0],spec.limits.maxDatasetBytes],[result,spec.outputNames[1],65536]]){assert.equal(p.name,name);assert.equal(p.path,join(work,name));assert.ok(Number.isSafeInteger(p.bytes)&&p.bytes>0&&p.bytes<=maximum);check(p,false);}
const resultData=JSON.parse(check(result).content.toString());assert.equal(resultData.schema,'launcher-package-lock-metadata-result/v1');assert.equal(resultData.head,head);assert.deepEqual(resultData.dataset,dataset);assert.deepEqual(resultData.spec,specPin);assert.deepEqual(resultData.preflight,preflightPin);assert.deepEqual(resultData.sourceLock,spec.lock);
for(const key of ['actualLibraryLoaded','fixedLockParsed','allInputIdentitiesAndHashesStableAfterWrite'])assert.equal(resultData[key],true);
for(const key of ['productionClosureAdmitted','actualPackageOwnerGo','packageExecutionAdmitted','wholeGoalComplete'])assert.equal(resultData[key],false);
for(const key of ['actualLibraryLoaded','fixedLockParsed','allPostchecksPassed'])assert.equal(summary[key],true);
assert.equal(summary.productionClosureAdmitted,false);assert.equal(summary.packageExecutionAdmitted,false);
const counts=summary.counts;assert.deepEqual(Object.keys(counts).sort(),['importers','packages','root','snapshots']);
for(const n of Object.values(counts))assert.ok(Number.isSafeInteger(n)&&n>=1&&n<=spec.limits.maxRows);
assert.equal(counts.root,4);assert.ok(Number.isSafeInteger(summary.rowCount)&&summary.rowCount<=spec.limits.maxRows);assert.equal(summary.rowCount,Object.values(counts).reduce((a,b)=>a+b,0));
assert.ok(Number.isSafeInteger(summary.encodedRecordsBytes)&&summary.encodedRecordsBytes>=2&&summary.encodedRecordsBytes<=spec.limits.maxDatasetBytes);
assert.ok(Number.isSafeInteger(summary.maxObservedRowBytes)&&summary.maxObservedRowBytes>=1&&summary.maxObservedRowBytes<=spec.limits.maxRowBytes);assert.match(summary.recordsSha256,/^[a-f0-9]{64}$/);
guardInputs();cleanGit();
const {loadPinnedJsonParser}=await import(pathToFileURL(spec.readerPins[0].path).href),{readPinnedJsonArray}=await import(pathToFileURL(spec.readerPins[2].path).href);guardInputs();
const Parser=loadPinnedJsonParser(),native=value=>JSON.parse(JSON.stringify(value));
async function verifyPass(){
 const counted={root:0,importers:0,packages:0,snapshots:0},rootKeys=spec.topKeys.filter(k=>!spec.mapSections.includes(k)),lastKeys=new Map(),rank={root:0,importers:1,packages:2,snapshots:3},digest=createHash('sha256');
 let observed=0,encodedRecordsBytes=2,maxObservedRowBytes=0,previousRank=-1,control;
 digest.update('[');
 const recordSeal=await readPinnedJsonArray({source:dataset,Parser,arrayKey:'records',expectedCount:summary.rowCount,onRow(value){
  const serialized=JSON.stringify(value),bytes=Buffer.byteLength(serialized);assert.ok(bytes>0&&bytes<=spec.limits.maxRowBytes);const row=native(value);assert.deepEqual(Object.keys(row).sort(),['key','section','value']);
  assert.ok(Object.hasOwn(rank,row.section));assert.equal(typeof row.key,'string');assert.ok(row.key.length>0&&!row.key.includes('\0')&&Buffer.from(row.key).toString()===row.key);
  assert.ok(rank[row.section]>=previousRank);previousRank=rank[row.section];
  if(row.section==='root'){assert.equal(row.key,rootKeys[counted.root]);if(row.key==='lockfileVersion')assert.equal(row.value,'9.0');}else{const last=lastKeys.get(row.section);assert.ok(last===undefined||last<row.key,'Duplicate or out-of-order metadata key');lastKeys.set(row.section,row.key);}
  if(observed++){encodedRecordsBytes++;digest.update(',');}encodedRecordsBytes+=bytes;assert.ok(encodedRecordsBytes<=spec.limits.maxDatasetBytes);maxObservedRowBytes=Math.max(maxObservedRowBytes,bytes);digest.update(serialized);counted[row.section]++;
 }});
 digest.update(']');const recordsSha256=digest.digest('hex');
 const controlSeal=await readPinnedJsonArray({source:dataset,Parser,arrayKey:'controls',expectedCount:1,onRow(value){assert.equal(control,undefined);control=native(value);}});
 assert.equal(recordSeal.complete,true);assert.equal(controlSeal.complete,true);assert.deepEqual(counted,counts);assert.equal(observed,summary.rowCount);assert.equal(encodedRecordsBytes,summary.encodedRecordsBytes);assert.equal(maxObservedRowBytes,summary.maxObservedRowBytes);assert.equal(recordsSha256,summary.recordsSha256);
 const expectedControl={schema:'launcher-package-lock-metadata-control/v1',head,spec:specPin,preflight:preflightPin,lock:spec.lock,topKeys:spec.topKeys,counts,rowCount:observed,encodedRecordsBytes,maxObservedRowBytes,recordsSha256,actualLibraryLoaded:true,fixedLockParsed:true,metadataCandidateOnly:true,productionClosureAdmitted:false,actualPackageOwnerGo:false,packageExecutionAdmitted:false,wholeGoalComplete:false};
 assert.deepEqual(control,expectedControl);assert.deepEqual(resultData.control,expectedControl);guardInputs();check(dataset,false);check(result);cleanGit();
 return{recordSeal,controlSeal,counts:counted,rowCount:observed,encodedRecordsBytes,maxObservedRowBytes,recordsSha256,allKeysUniqueAndSorted:true,sourceLockBlobVerified:true};
}
const first=await verifyPass(),second=await verifyPass();assert.deepEqual(second,first);
const admission=saveNew(spec.outputNames[3],JSON.stringify({schema:'launcher-package-lock-metadata-root-admission/v1',head,provisionalUntilObservedCallerTerminal:true,spec:specPin,preflight:preflightPin,worker:workerPin,caller:callerPin,external,dataset,result,sourceLock:spec.lock,firstIndependentRead:first,secondIndependentRead:second,actualLibraryLoaded:true,fixedLockParsed:true,metadataCandidateOnly:true,productionClosureAdmitted:false,actualPackageOwnerGo:false,packageExecutionAdmitted:false,noAcquisitionBuilderSigningAppNativeOrInstalledActions:true,wholeGoalComplete:false},null,2)+'\n');
guardInputs();check(dataset,false);check(result);check(admission);cleanGit();
console.log(JSON.stringify({external,admission,dataset,result,counts,rowCount:summary.rowCount,recordsSha256:summary.recordsSha256,actualLibraryLoaded:true,fixedLockParsed:true,allPostchecksPassed:true,productionClosureAdmitted:false,packageExecutionAdmitted:false}));
