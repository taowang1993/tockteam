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


const {spawnSync}=await import('node:child_process')
assert.equal(process.platform,'darwin');assert.equal(process.arch,'arm64');assert.equal(process.getuid(),501);assert.equal(process.cwd(),repo)
const readerPin={"name":"launcher-package-production-payload-reader-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-payload-reader-01.mjs","bytes":14938,"sha256":"2dc0eb3df8a0064e540c74243dec36a1f8825171629d4994cbd15c33553428b9","identity":{"dev":"16777234","ino":"521916037","uid":"501","mode":"33152","size":"14938","mtimeNs":"1793702287711326128","ctimeNs":"1793702287711326128"}},config={"inputs":{"name":"launcher-package-production-payload-inputs-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-payload-inputs-candidate-01.json","bytes":21462,"sha256":"2f0a8052f82f86be882cb19cc91a1347ba440f9408d4ef4a21afac3e394edb5d","identity":{"dev":"16777234","ino":"521912130","uid":"501","mode":"33152","size":"21462","mtimeNs":"1793697240698495776","ctimeNs":"1793697240698495776"}},"inputRootCheck":{"name":"launcher-package-production-payload-inputs-root-check-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-payload-inputs-root-check-01.json","bytes":4348,"sha256":"de0c45f3abaa93a5bbc6a224dae5dc9242583f08fe7f538c9c5a7f2cd399ad07","identity":{"dev":"16777234","ino":"521912511","uid":"501","mode":"33152","size":"4348","mtimeNs":"1793697566845562832","ctimeNs":"1793697566845562832"}},"capture":{"name":"launcher-package-production-payload-capture-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-payload-capture-01.mjs","bytes":9370,"sha256":"0e4631c12f458bca58a090959a66937989d93e7668337be94cb27068bb64d197","identity":{"dev":"16777234","ino":"521912930","uid":"501","mode":"33152","size":"9370","mtimeNs":"1793698800978831274","ctimeNs":"1793698800978831274"}},"tree":{"name":"launcher-package-capture-tree-01.mjs","bytes":7180,"sha256":"ff65833d3970e2cef03147e05c0aefa493000da937e637c84f060100ed34ab0d","identity":{"dev":"16777234","ino":"521833727","uid":"501","mode":"33152","size":"7180","mtimeNs":"1793630183709529755","ctimeNs":"1793630183709529755"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-capture-tree-01.mjs"},"verifier":{"name":"launcher-package-tree-verifier-01.mjs","bytes":14360,"sha256":"8cf7c7982d63b2bb766073691fe100750282cd1c689d5ddb8b9f177b4e99b4c2","identity":{"dev":"16777234","ino":"521812408","uid":"501","mode":"33152","size":"14360","mtimeNs":"1793616418298784799","ctimeNs":"1793616418298784799"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tree-verifier-01.mjs"},"ports":{"name":"launcher-build-tree-node-ports-01.mjs","bytes":7904,"sha256":"1897c4bea813bfeb389de720cad2d87a9211d2e6192490b405f859258c02a206","identity":{"dev":"16777234","ino":"521778917","uid":"501","mode":"33152","size":"7904","mtimeNs":"1793590588486366197","ctimeNs":"1793590588486366197"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-tree-node-ports-01.mjs"},"limits":{"maxPortCalls":2000000,"maxHashBytes":32184736,"deadlineMs":60000,"maxOriginalGuardCalls":20000,"maxCapturedIdentityPostcheckCalls":20000,"maxRecordsJsonBytes":4194304}},sessionPin={"name":"launcher-package-production-payload-session-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-payload-session-01.mjs","bytes":16938,"sha256":"8059766acd51f9713a850ddf4c9ce5d1ebd02299328858dab59bc1d79fa68ead","identity":{"dev":"16777234","ino":"521913283","uid":"501","mode":"33152","size":"16938","mtimeNs":"1793700608264029857","ctimeNs":"1793700608264029857"}},environmentPin={"name":"launcher-package-namespace-environment-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-namespace-environment-01.mjs","bytes":1506,"sha256":"3dd812eb1ea424b12bc57b8afa9a0d624a23955fc2a9638b365356c383bd083e","identity":{"dev":"16777234","ino":"521909187","uid":"501","mode":"33152","size":"1506","mtimeNs":"1793694385171252627","ctimeNs":"1793694385171252627"}},nodePin={"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}},readerPins=[{"name":"launcher-build-json-parser-loader-01.mjs","bytes":2672,"sha256":"f6b2a7ee885a343d26f8adef36fec379e18f3a78575af2303cde3bcdef8f37df","identity":{"dev":"16777234","ino":"521775008","uid":"501","mode":"33152","size":"2672","mtimeNs":"1793585294243749705","ctimeNs":"1793585294243749705"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-json-parser-loader-01.mjs"},{"name":"launcher-build-inventory-projector-01.mjs","bytes":11023,"sha256":"3ee6a4c6ba4aa8d401e2a0055513097ad487c101d7175cb7364c01390f6a13b8","identity":{"dev":"16777234","ino":"521775006","uid":"501","mode":"33152","size":"11023","mtimeNs":"1793586097442201191","ctimeNs":"1793586097442201191"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-inventory-projector-01.mjs"},{"name":"launcher-build-sealed-json-array-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-sealed-json-array-01.mjs","bytes":4997,"sha256":"36f38faab34e9933f8d2d2cc0ddc1741ff6f8c463e248ba2883c051ef3e2917b","identity":{"dev":"16777234","ino":"521784128","uid":"501","mode":"33152","size":"4997","mtimeNs":"1793593211409221673","ctimeNs":"1793593211409221673"}}],parserPins=[{"name":"package.json","bytes":551,"sha256":"fd84a394475582d3aca1da89b9d2dbb193ba7952da9f8c01a5a5474505185a29","identity":{"dev":"16777234","ino":"469489436","uid":"501","mode":"33188","size":"551","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369355473"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/package.json"},{"name":"jsonparse.js","bytes":15570,"sha256":"8fee0da896c802ccc73d8f0db740625ad0dd6b403a7bc5c86f4afdd17ba8941e","identity":{"dev":"16777234","ino":"469489439","uid":"501","mode":"33188","size":"15570","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369711973"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/jsonparse.js"}],outputs={"dataset":"launcher-package-production-payload-candidate-01.json","result":"launcher-package-production-payload-result-01.json","workerStdout":"launcher-package-production-payload-worker-stdout-01.txt","workerStderr":"launcher-package-production-payload-worker-stderr-01.txt","workerObserved":"launcher-package-production-payload-worker-observed-01.json","admission":"launcher-package-production-payload-root-admission-01.json"};
const callerPath=join(work,'launcher-package-production-payload-caller-01.mjs'),pfPath=join(work,'launcher-package-production-payload-preflight-01.json')
assert.equal(import.meta.url,pathToFileURL(callerPath).href)
function check(p,retain=true){const f=checkedFile(p.path,retain?65536:Math.max(1,p.bytes),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
const own=checkedFile(callerPath,65536),callerPin={name:basename(callerPath),path:callerPath,bytes:own.bytes,sha256:own.sha256,identity:own.identity},pf=checkedFile(pfPath,65536),preflightPin={name:basename(pfPath),path:pfPath,bytes:pf.bytes,sha256:pf.sha256,identity:pf.identity},preflight=JSON.parse(pf.content.toString())
assert.equal(preflight.schema,'launcher-package-production-payload-preflight/v1');assert.match(preflight.head,/^[a-f0-9]{40}$/)
assert.equal(preflight.oneReadOnlyPayloadCaptureGo,true);assert.equal(preflight.rootAndStrongAllThreeReferenceReviewPassed,true)
for(const [key,value]of Object.entries({reader:readerPin,caller:callerPin,session:sessionPin,nodePin,environment:environmentPin,config,outputs,readerPins,parserPins,maxDatasetBytes:4194304,readerTimeoutMs:90000,combinedPayloadHashMaxBytes:67108864}))assert.deepEqual(preflight[key],value,'Preflight caller binding differs: '+key)
for(const key of ['packageExecutionAdmitted','actualPackageOwnerGo','sourcePayloadProvenanceAttested','productionClosureAdmitted','wholeGoalComplete'])assert.equal(preflight[key],false)
const head=preflight.head,artifactPins=[readerPin,callerPin,preflightPin,sessionPin,environmentPin,config.inputs,config.inputRootCheck,config.capture,config.tree,config.verifier,config.ports,...readerPins,...parserPins]
for(const p of artifactPins)check(p)
check(nodePin,false)
const {assertNamespaceEnvironment}=await import(pathToFileURL(environmentPin.path).href)
assertNamespaceEnvironment(process.env)
function guardArtifacts(){for(const p of artifactPins)check(p);assert.deepEqual(full(lstatSync(nodePin.path,{bigint:true})),nodePin.identity);assertNamespaceEnvironment(process.env)}
function cleanGit(){assert.equal(git(['rev-parse','HEAD']).toString().trim(),head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0)}
guardArtifacts();cleanGit()
for(const name of Object.values(outputs))assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
const env={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'},args=['--input-type=module'],started=new Date().toISOString(),readerBody=check(readerPin).content
const run=spawnSync(nodePin.path,args,{input:readerBody,cwd:repo,env,timeout:90000,killSignal:'SIGKILL',maxBuffer:32768})
const stdout=run.stdout??Buffer.alloc(0),stderr=run.stderr??Buffer.alloc(0),stdoutFile=saveNew(outputs.workerStdout,stdout),stderrFile=saveNew(outputs.workerStderr,stderr)
const workerObserved=saveNew(outputs.workerObserved,JSON.stringify({schema:'launcher-package-production-payload-worker-observed/v1',head,reader:readerPin,caller:callerPin,preflight:preflightPin,nodePin,command:{executable:nodePin.path,args,cwd:repo,env,inputBytes:readerBody.length,inputSha256:hash(readerBody)},started,finished:new Date().toISOString(),actualCallerPid:process.pid,actualWorkerPid:run.pid??null,status:run.status,signal:run.signal,error:run.error?String(run.error.stack??run.error):null,stdoutFile,stderrFile,rawSavedBeforeStatusAssertions:true,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false})+'\n')
assert.equal(run.status,0,'Payload reader failed; original raw terminal preserved');assert.equal(run.signal,null);assert.equal(run.error,undefined)
assert.ok(Number.isSafeInteger(run.pid)&&run.pid>0)
const outputText=stdout.toString();assert.ok(Buffer.from(outputText).equals(stdout));const lines=outputText.trim().split('\n');assert.equal(lines.length,1)
const summary=JSON.parse(lines[0]);assert.equal(summary.actualWorkerPid,run.pid);assert.equal(summary.captureComplete,true);assert.equal(summary.allPostchecksPassed,true)
for(const key of ['packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(summary[key],false)
assert.equal(summary.candidatePendingActualWorkerAndCallerTerminal,true)
const dataset=summary.dataset,result=summary.result
for(const [pin,name,maximum]of [[dataset,outputs.dataset,4194304],[result,outputs.result,65536]]){assert.equal(pin.name,name);assert.equal(pin.path,join(work,name));assert.ok(Number.isSafeInteger(pin.bytes)&&pin.bytes>0&&pin.bytes<=maximum)}
check(dataset,false);const resultData=JSON.parse(check(result).content.toString())
assert.equal(resultData.schema,'launcher-package-production-payload-result/v1');assert.equal(resultData.head,head);assert.deepEqual(resultData.dataset,dataset);assert.equal(resultData.allCapturedIdentitiesStableAfterDatasetWrite,true);assert.equal(resultData.candidatePendingActualWorkerAndCallerTerminal,true)
for(const key of ['packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(resultData[key],false)
function stats(value,postchecks){assert.equal(value.failed,false);assert.equal(value.completedRoots,84);assert.equal(value.hashCalls,8252);assert.equal(value.hashBytes,32184736);assert.equal(value.capturedIdentityPostcheckCalls,postchecks);assert.ok(Number.isSafeInteger(value.portCalls)&&value.portCalls>=0&&value.portCalls<=2000000);assert.ok(Number.isSafeInteger(value.originalGuardCalls)&&value.originalGuardCalls>=0&&value.originalGuardCalls<=20000);assert.ok(Number.isFinite(value.observedElapsedMs)&&value.observedElapsedMs>=0&&value.observedElapsedMs<=60000);assert.ok(Number.isSafeInteger(value.encodedRecordsBytes)&&value.encodedRecordsBytes>0&&value.encodedRecordsBytes<=4194304)}
stats(summary.statistics,13542);stats(resultData.afterDatasetWrite,9028);stats(resultData.control.statistics,4514)
guardArtifacts();cleanGit()
const {loadPinnedJsonParser}=await import(pathToFileURL(readerPins[0].path).href),{readPinnedJsonArray}=await import(pathToFileURL(readerPins[2].path).href),{preparePayloadPlan,runPinnedProductionPayloadCapture}=await import(pathToFileURL(sessionPin.path).href)
guardArtifacts()
const selection=JSON.parse(check(config.inputs).content.toString()),data=new Map(selection.inputPins.map(pin=>[pin.name,JSON.parse(check(pin).content.toString())]))
const plan=preparePayloadPlan({selection,namespace:data.get('launcher-package-production-namespace-candidate-01.json'),sourceRoots:data.get('launcher-package-production-source-roots-candidate-01.json'),namespaceInputs:data.get('launcher-package-production-namespace-inputs-candidate-01.json')})
const byIndex=new Map(plan.plans.map(item=>[item.index,item])),Parser=loadPinnedJsonParser(),FIELDS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs'],records=[]
let encodedRecordsBytes=2,control
function native(value){const encoded=JSON.stringify(value);assert.ok(Buffer.byteLength(encoded)<=65536,'Complete parser row exceeds caller cap');return JSON.parse(encoded)}
const recordSeal=await readPinnedJsonArray({source:dataset,Parser,arrayKey:'records',expectedCount:4514,onRow(value){const item=native(value);assert.deepEqual(Object.keys(item).sort(),['identity','row','sourceRootIndex']);assert.ok(Number.isSafeInteger(item.sourceRootIndex)&&byIndex.has(item.sourceRootIndex));assert.deepEqual(Object.keys(item.identity).sort(),[...FIELDS].sort());const planned=byIndex.get(item.sourceRootIndex);assert.ok(typeof item.row.path==='string'&&(item.row.path===planned.root||item.row.path.startsWith(planned.root+'/')));assert.ok(item.row.path.split('/').every(part=>part&&part!=='.'&&part!=='..')&&!item.row.path.includes('\0'));const bytes=Buffer.byteLength(JSON.stringify(item));encodedRecordsBytes+=bytes+(records.length?1:0);assert.ok(encodedRecordsBytes<=4194304);records.push(item)}})
const controlSeal=await readPinnedJsonArray({source:dataset,Parser,arrayKey:'controls',expectedCount:1,onRow(value){assert.equal(control,undefined);control=native(value)}})
assert.equal(recordSeal.complete,true);assert.equal(controlSeal.complete,true);assert.deepEqual(control,resultData.control)
for(const [key,value]of Object.entries({schema:'launcher-package-production-payload-control/v1',head,actualWorkerPid:run.pid,sourceSelection:config.inputs,sourceSelectionRootCheck:config.inputRootCheck,session:sessionPin,codePins:[config.capture,config.tree,config.verifier,config.ports],nodePin,environment:environmentPin,limits:config.limits,maxDatasetBytes:4194304,totals:plan.totals,originalParentDirectoriesVerified:177,originalRootAndManifestIdentitiesVerified:84,perRootPayloadHashPasses:2,captureComplete:true,atomicSnapshot:false,sourcePayloadProvenanceAttested:false,productionClosureAdmitted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}))assert.deepEqual(control[key],value,'Candidate control differs: '+key)
assert.equal(encodedRecordsBytes,control.statistics.encodedRecordsBytes);assert.deepEqual(summary.totals,plan.totals);assert.equal(control.rootSummaries.length,84)
const groups=new Map(plan.plans.map(item=>[item.index,[]]))
for(const record of records)groups.get(record.sourceRootIndex).push(record)
for(let ordinal=0;ordinal<plan.plans.length;ordinal++){
 const item=plan.plans[ordinal],group=groups.get(item.index),expected=item.request.namespace,metadata=createHash('sha256')
 let metadataBytes=0,legacyBytes=2,files=0,directories=0,fileBytes=0,maxFileBytes=0
 assert.equal(group.length,expected.entries);assert.equal(control.rootSummaries[ordinal].sourceRootIndex,item.index);assert.deepEqual(control.rootSummaries[ordinal].namespace,expected)
 const seen=new Set()
 for(const record of group){
  const row=record.row,id=Object.fromEntries(FIELDS.map(key=>[key,record.identity[key]]));assert.ok(!seen.has(row.path));seen.add(row.path)
  const directory=Object.hasOwn(row,'directory');assert.ok(directory||Object.hasOwn(row,'bytes'));assert.ok(!Object.hasOwn(row,'symlink'))
  if(directory){assert.deepEqual(Object.keys(row),['path','directory','mode']);assert.equal(row.directory,true);directories++}
  else{assert.deepEqual(Object.keys(row),['path','bytes','sha256','mode']);assert.ok(Number.isSafeInteger(row.bytes)&&row.bytes>=0&&row.bytes<=expected.maxFileBytes);assert.match(row.sha256,/^[a-f0-9]{64}$/);files++;fileBytes+=row.bytes;maxFileBytes=Math.max(maxFileBytes,row.bytes)}
  const line=JSON.stringify({kind:directory?'directory':'file',path:row.path,identity:id})+'\n';metadata.update(line);metadataBytes+=Buffer.byteLength(line);legacyBytes+=Buffer.byteLength(JSON.stringify({row,identity:record.identity}))+(legacyBytes>2?1:0)
 }
 assert.deepEqual({metadataSha256:metadata.digest('hex'),metadataBytesPerPass:metadataBytes,legacyCaptureRecordsJsonBytes:legacyBytes,entries:group.length,files,directories,symlinks:0,logicalFileBytes:fileBytes,maxFileBytes},expected)
 const rootRecord=group.find(record=>record.row.path===item.root),manifest=group.find(record=>record.row.path===item.root+'/package.json');assert.ok(rootRecord&&manifest);assert.deepEqual(rootRecord.identity,item.identity);assert.deepEqual(manifest.identity,item.manifestIdentity);assert.equal(manifest.row.bytes,item.manifestBytes);assert.equal(manifest.row.sha256,item.manifestSha256)
}
guardArtifacts();check(dataset,false);check(result);cleanGit()
const independent=await runPinnedProductionPayloadCapture(config)
assert.deepEqual(independent.totals,plan.totals);assert.deepEqual(independent.rootSummaries,control.rootSummaries);assert.equal(independent.records.length,records.length)
for(let index=0;index<records.length;index++)assert.deepEqual(independent.records[index],records[index],'Independent captured record differs at '+index)
independent.guardCapturedIdentities();guardArtifacts();check(dataset,false);check(result);cleanGit()
const independentStatistics=independent.snapshot();stats(independentStatistics,4514)
assert.equal(independentStatistics.hashBytes+summary.statistics.hashBytes,64369472);assert.ok(64369472<=67108864)
const rowsHash=createHash('sha256');rowsHash.update('[');for(let i=0;i<records.length;i++)rowsHash.update((i?',':'')+JSON.stringify(records[i]));rowsHash.update(']')
const summariesJson=JSON.stringify(control.rootSummaries);assert.ok(Buffer.byteLength(summariesJson)<=65536)
const admission=saveNew(outputs.admission,JSON.stringify({schema:'launcher-package-production-payload-root-admission/v1',head,reader:readerPin,caller:callerPin,preflight:preflightPin,session:sessionPin,nodePin,workerObserved,dataset,result,recordSeal,controlSeal,totals:plan.totals,recordsSha256:rowsHash.digest('hex'),rootSummariesSha256:hash(Buffer.from(summariesJson)),workerStatistics:summary.statistics,independentStatistics,independentAll4514RecordsAnd84SummariesMatched:true,combinedPayloadHashBytes:64369472,combinedPayloadHashMaxBytes:67108864,actualWorkerPid:run.pid,workerStatus:run.status,workerSignal:run.signal,actualCallerPid:process.pid,candidatePendingActualCallerTerminal:true,finitePayloadObservationAccepted:false,atomicSnapshot:false,sourcePayloadProvenanceAttested:false,productionClosureAdmitted:false,sourceProjectionAdmitted:false,actualDependencyResolution:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false})+'\n')
independent.guardCapturedIdentities();guardArtifacts();check(dataset,false);check(result);cleanGit()
stats(independent.snapshot(),9028)
console.log(JSON.stringify({actualCallerPid:process.pid,actualWorkerPid:run.pid,workerObserved,admission,dataset,result,totals:plan.totals,independentStatistics:independent.snapshot(),allPostchecksPassed:true,candidatePendingActualCallerTerminal:true,finitePayloadObservationAccepted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}))
