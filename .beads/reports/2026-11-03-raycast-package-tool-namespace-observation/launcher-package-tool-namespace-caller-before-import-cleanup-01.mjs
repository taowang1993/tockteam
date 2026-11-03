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
const readerPin={"name":"launcher-package-tool-namespace-reader-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-reader-01.mjs","bytes":16737,"sha256":"74afc8bca86507694816869659a679ede499767874d4829917b4ffb1cdd55b6b","identity":{"dev":"16777234","ino":"521924082","uid":"501","mode":"33152","size":"16737","mtimeNs":"1793711423431623080","ctimeNs":"1793711423431623080"}},config={"inputs":{"name":"launcher-package-tool-payload-root-inputs-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-root-inputs-candidate-01.json","bytes":8805,"sha256":"da858e545bdfe99f5520c3ee907fc758c1ecbb4c1a96892b2d168036cc3458ec","identity":{"dev":"16777234","ino":"521918530","uid":"501","mode":"33152","size":"8805","mtimeNs":"1793705675935122923","ctimeNs":"1793705675935122923"}},"inputRootCheck":{"name":"launcher-package-tool-payload-root-inputs-root-check-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-root-inputs-root-check-01.json","bytes":14929,"sha256":"5cb8e663e0cb05336b52e01c68d39da1c43f7ad216387c7d33fc68620261443d","identity":{"dev":"16777234","ino":"521919557","uid":"501","mode":"33152","size":"14929","mtimeNs":"1793706326298617171","ctimeNs":"1793706326298617171"}},"plan":{"name":"launcher-package-tool-namespace-plan-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-plan-01.mjs","bytes":13869,"sha256":"50d815b7dd92465a7ee95456ec6d076d5e0cd09ae23f3d70596b931e17acafb7","identity":{"dev":"16777234","ino":"521919667","uid":"501","mode":"33152","size":"13869","mtimeNs":"1793708087138228876","ctimeNs":"1793708087138228876"}},"namespace":{"name":"launcher-package-namespace-summary-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-namespace-summary-01.mjs","bytes":9268,"sha256":"2e1ea1f53f45c1ae37ed0eea73fb3ca84d86b05680998c429e875a83740e6964","identity":{"dev":"16777234","ino":"521905142","uid":"501","mode":"33152","size":"9268","mtimeNs":"1793690313048862394","ctimeNs":"1793690313048862394"}},"ports":{"name":"launcher-build-tree-node-ports-01.mjs","bytes":7904,"sha256":"1897c4bea813bfeb389de720cad2d87a9211d2e6192490b405f859258c02a206","identity":{"dev":"16777234","ino":"521778917","uid":"501","mode":"33152","size":"7904","mtimeNs":"1793590588486366197","ctimeNs":"1793590588486366197"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-tree-node-ports-01.mjs"},"limits":{"maxTotalPortCalls":2000000,"deadlineMs":60000,"maxOriginalGuardCalls":20000,"maxRowsJsonBytes":4194304,"maxEntriesPerRoot":300000,"maxMetadataBytesPerRoot":4194304,"maxPortCallsPerRoot":1000000}},sessionPin={"name":"launcher-package-tool-namespace-session-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-session-01.mjs","bytes":16356,"sha256":"316e02acbb305162f6f1ebbf652d484dc1981b429be36aafd03b6131f07b5d1b","identity":{"dev":"16777234","ino":"521921476","uid":"501","mode":"33152","size":"16356","mtimeNs":"1793710502427958011","ctimeNs":"1793710502427958011"}},environmentPin={"name":"launcher-package-namespace-environment-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-namespace-environment-01.mjs","bytes":1506,"sha256":"3dd812eb1ea424b12bc57b8afa9a0d624a23955fc2a9638b365356c383bd083e","identity":{"dev":"16777234","ino":"521909187","uid":"501","mode":"33152","size":"1506","mtimeNs":"1793694385171252627","ctimeNs":"1793694385171252627"}},coldLoaderPin={"name":"launcher-package-tool-namespace-session-cold-loader-contract-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-session-cold-loader-contract-01.json","bytes":3970,"sha256":"76846416bdd7104b844333ed15cf85d76c1eb05d8238b6aa0df413cd949fa08a","identity":{"dev":"16777234","ino":"521923620","uid":"501","mode":"33152","size":"3970","mtimeNs":"1793710979473289777","ctimeNs":"1793710979473289777"}},nodePin={"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}},readerPins=[{"name":"launcher-build-json-parser-loader-01.mjs","bytes":2672,"sha256":"f6b2a7ee885a343d26f8adef36fec379e18f3a78575af2303cde3bcdef8f37df","identity":{"dev":"16777234","ino":"521775008","uid":"501","mode":"33152","size":"2672","mtimeNs":"1793585294243749705","ctimeNs":"1793585294243749705"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-json-parser-loader-01.mjs"},{"name":"launcher-build-inventory-projector-01.mjs","bytes":11023,"sha256":"3ee6a4c6ba4aa8d401e2a0055513097ad487c101d7175cb7364c01390f6a13b8","identity":{"dev":"16777234","ino":"521775006","uid":"501","mode":"33152","size":"11023","mtimeNs":"1793586097442201191","ctimeNs":"1793586097442201191"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-inventory-projector-01.mjs"},{"name":"launcher-build-sealed-json-array-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-sealed-json-array-01.mjs","bytes":4997,"sha256":"36f38faab34e9933f8d2d2cc0ddc1741ff6f8c463e248ba2883c051ef3e2917b","identity":{"dev":"16777234","ino":"521784128","uid":"501","mode":"33152","size":"4997","mtimeNs":"1793593211409221673","ctimeNs":"1793593211409221673"}}],parserPins=[{"name":"package.json","bytes":551,"sha256":"fd84a394475582d3aca1da89b9d2dbb193ba7952da9f8c01a5a5474505185a29","identity":{"dev":"16777234","ino":"469489436","uid":"501","mode":"33188","size":"551","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369355473"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/package.json"},{"name":"jsonparse.js","bytes":15570,"sha256":"8fee0da896c802ccc73d8f0db740625ad0dd6b403a7bc5c86f4afdd17ba8941e","identity":{"dev":"16777234","ino":"469489439","uid":"501","mode":"33188","size":"15570","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369711973"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/jsonparse.js"}],outputs={"dataset":"launcher-package-tool-namespace-candidate-01.json","result":"launcher-package-tool-namespace-result-01.json","workerStdout":"launcher-package-tool-namespace-worker-stdout-01.txt","workerStderr":"launcher-package-tool-namespace-worker-stderr-01.txt","workerObserved":"launcher-package-tool-namespace-worker-observed-01.json","admission":"launcher-package-tool-namespace-root-admission-01.json"};
const callerPath=join(work,'launcher-package-tool-namespace-caller-01.mjs'),pfPath=join(work,'launcher-package-tool-namespace-preflight-01.json')
assert.equal(import.meta.url,pathToFileURL(callerPath).href)
function check(p,retain=true){
 assert.ok(Number.isSafeInteger(p.bytes)&&p.bytes>=0&&(retain?p.bytes<=65536:p.bytes<=4194304||p.path===nodePin.path&&p.bytes===121911744))
 const f=checkedFile(p.path,retain?65536:Math.max(1,p.bytes),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f
}
function actualPin(path){const f=checkedFile(path,65536);return{name:basename(path),path,bytes:f.bytes,sha256:f.sha256,identity:f.identity}}
const callerPin=actualPin(callerPath),preflightPin=actualPin(pfPath),preflight=JSON.parse(check(preflightPin).content.toString())
assert.equal(preflight.schema,'launcher-package-tool-namespace-preflight/v1');assert.match(preflight.head,/^[a-f0-9]{40}$/)
assert.equal(preflight.oneReadOnlyToolNamespaceCensusGo,true);assert.equal(preflight.rootAndStrongAllThreeReferenceReviewPassed,true);assert.equal(preflight.coldLoaderContractEstablished,true)
for(const [key,value]of Object.entries({reader:readerPin,caller:callerPin,session:sessionPin,nodePin,environment:environmentPin,coldLoaderContract:coldLoaderPin,config,outputs,readerPins,parserPins,maxDatasetBytes:4194304,readerTimeoutMs:90000,maxCombinedLogicalPortCalls:4000000}))assert.deepEqual(preflight[key],value,'Preflight caller binding differs: '+key)
for(const key of ['packageExecutionAdmitted','actualPackageOwnerGo','sourcePayloadProvenanceAttested','sourceProjectionAdmitted','actualDependencyResolution','productionClosureAdmitted','wholeGoalComplete'])assert.equal(preflight[key],false)
const head=preflight.head,artifactPins=[readerPin,callerPin,preflightPin,sessionPin,environmentPin,coldLoaderPin,config.inputs,config.inputRootCheck,config.plan,config.namespace,config.ports,...readerPins,...parserPins]
for(const p of artifactPins)check(p)
const index=JSON.parse(check(config.inputs).content.toString());assert.equal(index.shards.length,9)
const sourcePins=[config.inputs,config.inputRootCheck,config.plan,config.namespace,config.ports,index.productionSource,...index.shards.map(s=>s.pin)]
artifactPins.push(index.productionSource,...index.shards.map(s=>s.pin));for(const p of sourcePins){assert.equal(dirname(p.path),work);check(p)}
const coldContract=JSON.parse(check(coldLoaderPin).content.toString());assert.equal(coldContract.schema,'launcher-package-tool-namespace-session-cold-loader-contract/v1');assert.deepEqual(coldContract.session,sessionPin)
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
const workerObserved=saveNew(outputs.workerObserved,JSON.stringify({schema:'launcher-package-tool-namespace-worker-observed/v1',head,reader:readerPin,caller:callerPin,preflight:preflightPin,nodePin,command:{executable:nodePin.path,args,cwd:repo,env,inputBytes:readerBody.length,inputSha256:hash(readerBody)},started,finished:new Date().toISOString(),actualCallerPid:process.pid,actualWorkerPid:run.pid??null,status:run.status,signal:run.signal,error:run.error?String(run.error.stack??run.error):null,stdoutFile,stderrFile,rawSavedBeforeStatusAssertions:true,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false})+'\n')
assert.equal(run.status,0,'Namespace reader failed; original terminal preserved');assert.equal(run.signal,null);assert.equal(run.error,undefined)
assert.ok(Number.isSafeInteger(run.pid)&&run.pid>0)
const outputText=stdout.toString();assert.ok(Buffer.from(outputText).equals(stdout));const lines=outputText.trim().split('\n');assert.equal(lines.length,1)
const summary=JSON.parse(lines[0]);assert.equal(summary.actualWorkerPid,run.pid)
assert.equal(summary.captureComplete,true);assert.equal(summary.allPostchecksPassed,true);assert.equal(summary.originalBindingsStableAfterOutputs,true);assert.equal(summary.allInternalCapturedIdentitiesRestatted,false)
assert.equal(summary.candidatePendingActualWorkerAndCallerTerminal,true)
for(const key of ['packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(summary[key],false)
const dataset=summary.dataset,result=summary.result
for(const [pin,name,max]of [[dataset,outputs.dataset,4194304],[result,outputs.result,65536]]){assert.equal(pin.name,name);assert.equal(pin.path,join(work,name));assert.ok(Number.isSafeInteger(pin.bytes)&&pin.bytes>0&&pin.bytes<=max)}
check(dataset,false);const resultData=JSON.parse(check(result).content.toString())
assert.equal(resultData.schema,'launcher-package-tool-namespace-result/v1');assert.equal(resultData.head,head);assert.deepEqual(resultData.dataset,dataset)
assert.equal(resultData.originalBindingsStableAfterDatasetWrite,true);assert.equal(resultData.allInternalCapturedIdentitiesRestatted,false);assert.equal(resultData.candidatePendingActualWorkerAndCallerTerminal,true)
for(const key of ['packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(resultData[key],false)
function stats(s,guards){
 assert.equal(s.failed,false);assert.equal(s.originalGuardCalls,guards)
 assert.ok(Number.isSafeInteger(s.portCalls)&&s.portCalls>0&&s.portCalls<=2000000)
 assert.ok(Number.isSafeInteger(s.rowsJsonBytes)&&s.rowsJsonBytes>0&&s.rowsJsonBytes<=4194304)
 assert.ok(Number.isFinite(s.elapsedMs)&&s.elapsedMs>=0&&s.elapsedMs<=60000)
}
stats(summary.statistics,6530);stats(resultData.afterDatasetWrite,5523);stats(resultData.control.statistics,4516)
guardArtifacts();cleanGit()
// These imports occur only after their authenticated first-party bytes have been
// checked in this fresh process. None registers a loader or imports target code.
const {loadPinnedJsonParser}=await import(pathToFileURL(readerPins[0].path).href)
const {readPinnedJsonArray}=await import(pathToFileURL(readerPins[2].path).href)
const {prepareToolNamespacePlan}=await import(pathToFileURL(config.plan.path).href)
const {runPinnedToolNamespaceCensus}=await import(pathToFileURL(sessionPin.path).href)
guardArtifacts()
const productionRoots=JSON.parse(check(index.productionSource).content.toString()),shards=index.shards.map(s=>JSON.parse(check(s.pin).content.toString()))
const plan=prepareToolNamespacePlan({index,shards,productionRoots}),Parser=loadPinnedJsonParser(),rows=[]
let control,rowsJsonBytes=2
const rowHash=createHash('sha256');rowHash.update('[')
const namespaceKeys=['metadataSha256','metadataBytesPerPass','legacyCaptureRecordsJsonBytes','entries','files','directories','symlinks','logicalFileBytes','maxFileBytes','perPassPortCalls','totalPortCalls']
function native(value){const encoded=JSON.stringify(value);assert.ok(Buffer.byteLength(encoded)<=65536,'Complete parser row exceeds caller cap');return JSON.parse(encoded)}
const rowSeal=await readPinnedJsonArray({source:dataset,Parser,arrayKey:'rows',expectedCount:245,onRow(value){
 const item=native(value);assert.ok(item&&typeof item==='object'&&!Array.isArray(item));assert.deepEqual(Object.keys(item).sort(),['namespace','sourceNodeIndex'])
 assert.equal(item.sourceNodeIndex,plan.plans[rows.length].sourceNodeIndex)
 const n=item.namespace;assert.ok(n&&typeof n==='object'&&!Array.isArray(n));assert.deepEqual(Object.keys(n).sort(),[...namespaceKeys].sort());assert.match(n.metadataSha256,/^[a-f0-9]{64}$/)
 for(const key of namespaceKeys.filter(k=>k!=='metadataSha256'))assert.ok(Number.isSafeInteger(n[key])&&n[key]>=0)
 assert.ok(n.entries>=1&&n.entries<=300000&&n.directories>=1&&n.metadataBytesPerPass>0&&n.metadataBytesPerPass<=4194304)
 assert.equal(n.entries,n.files+n.directories+n.symlinks);assert.ok(n.logicalFileBytes<=1024**4&&n.maxFileBytes<=n.logicalFileBytes)
 assert.ok(n.legacyCaptureRecordsJsonBytes>=2&&n.perPassPortCalls>0&&n.totalPortCalls<=1000000);assert.equal(n.totalPortCalls,n.perPassPortCalls*2)
 const encoded=JSON.stringify(item);rowsJsonBytes+=Buffer.byteLength(encoded)+(rows.length?1:0);assert.ok(rowsJsonBytes<=4194304)
 if(rows.length)rowHash.update(',');rowHash.update(encoded);rows.push(item)
}})
const controlSeal=await readPinnedJsonArray({source:dataset,Parser,arrayKey:'controls',expectedCount:1,onRow(value){assert.equal(control,undefined);control=native(value)}})
rowHash.update(']');const rowsSha256=rowHash.digest('hex')
assert.equal(rowSeal.complete,true);assert.equal(controlSeal.complete,true);assert.deepEqual(control,resultData.control)
for(const [key,value]of Object.entries({schema:'launcher-package-tool-namespace-control/v1',head,actualWorkerPid:run.pid,sourceSelection:config.inputs,sourceSelectionRootCheck:config.inputRootCheck,sourcePins,session:sessionPin,codePins:[config.plan,config.namespace,config.ports],nodePin,environment:environmentPin,coldLoaderContract:coldLoaderPin,coldLoaderContractEstablishedByFrozenCaller:true,limits:config.limits,maxDatasetBytes:4194304,rowsSha256,originalDirectoriesVerified:762,originalParentDirectoriesVerified:517,originalRootAndManifestIdentitiesVerified:245,perRootPasses:2,captureComplete:true,atomicSnapshot:false,contentHashed:false,manifestPayloadRehashed:false,rawLiteralLinksOnly:true,noTotalHeapBoundClaim:true,sourcePayloadProvenanceAttested:false,sourceProjectionAdmitted:false,actualDependencyResolution:false,productionClosureAdmitted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}))assert.deepEqual(control[key],value,'Candidate control differs: '+key)
assert.equal(rowsJsonBytes,control.statistics.rowsJsonBytes)
const totals={roots:245,entries:0,files:0,directories:0,symlinks:0,logicalFileBytes:0,maxFileBytes:0,metadataBytesPerPassSum:0,legacyCaptureRecordsJsonBytesSum:0,maxLegacyCaptureRecordsJsonBytes:0,portCalls:0,originalDirectories:762,rootManifests:245}
for(const {namespace:n}of rows){
 totals.entries+=n.entries;totals.files+=n.files;totals.directories+=n.directories;totals.symlinks+=n.symlinks;totals.logicalFileBytes+=n.logicalFileBytes;totals.maxFileBytes=Math.max(totals.maxFileBytes,n.maxFileBytes);totals.metadataBytesPerPassSum+=n.metadataBytesPerPass;totals.legacyCaptureRecordsJsonBytesSum+=n.legacyCaptureRecordsJsonBytes;totals.maxLegacyCaptureRecordsJsonBytes=Math.max(totals.maxLegacyCaptureRecordsJsonBytes,n.legacyCaptureRecordsJsonBytes);totals.portCalls+=n.totalPortCalls
}
for(const n of Object.values(totals))assert.ok(Number.isSafeInteger(n)&&n>=0)
assert.deepEqual(control.totals,totals);assert.deepEqual(summary.totals,totals);assert.equal(control.statistics.portCalls,totals.portCalls);assert.equal(summary.statistics.portCalls,totals.portCalls)
guardArtifacts();check(dataset,false);check(result);cleanGit()
// EXACTLY one production argument, in the independently fresh caller process.
const independent=await runPinnedToolNamespaceCensus(config)
assert.equal(independent.fixtureMode,false);assert.equal(independent.perRootPasses,2);assert.deepEqual(independent.totals,totals);assert.equal(independent.rows.length,245);assert.equal(independent.rowsSha256,rowsSha256)
for(let i=0;i<rows.length;i++)assert.deepEqual(independent.rows[i],rows[i],'Independent namespace row differs at '+i)
stats(independent.snapshot(),4516)
independent.guardOriginals();guardArtifacts();check(dataset,false);check(result);cleanGit();stats(independent.snapshot(),5523)
const independentStatistics=independent.snapshot(),combinedLogicalPortCalls=summary.statistics.portCalls+independentStatistics.portCalls
assert.ok(combinedLogicalPortCalls<=4000000)
const admission=saveNew(outputs.admission,JSON.stringify({schema:'launcher-package-tool-namespace-root-admission/v1',head,reader:readerPin,caller:callerPin,preflight:preflightPin,session:sessionPin,coldLoaderContract:coldLoaderPin,nodePin,workerObserved,dataset,result,rowSeal,controlSeal,totals,rowsSha256,workerStatistics:summary.statistics,independentStatistics,independentAll245NamespaceRowsMatched:true,combinedLogicalPortCalls,maxCombinedLogicalPortCalls:4000000,actualWorkerPid:run.pid,workerStatus:run.status,workerSignal:run.signal,actualCallerPid:process.pid,originalBindingsStableAfterOutputGuards:true,allInternalCapturedIdentitiesRestatted:false,candidatePendingActualCallerTerminal:true,finiteNamespaceObservationAccepted:false,atomicSnapshot:false,contentHashed:false,sourcePayloadProvenanceAttested:false,productionClosureAdmitted:false,sourceProjectionAdmitted:false,actualDependencyResolution:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false})+'\n')
independent.guardOriginals();guardArtifacts();check(dataset,false);check(result);cleanGit();stats(independent.snapshot(),6530)
console.log(JSON.stringify({actualCallerPid:process.pid,actualWorkerPid:run.pid,workerObserved,admission,dataset,result,totals,independentStatistics:independent.snapshot(),rowsSha256,allPostchecksPassed:true,originalBindingsStableAfterOutputGuards:true,allInternalCapturedIdentitiesRestatted:false,candidatePendingActualCallerTerminal:true,finiteNamespaceObservationAccepted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}))
