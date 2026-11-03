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


const {fchmodSync}=await import('node:fs')
assert.equal(process.platform,'darwin');assert.equal(process.arch,'arm64');assert.equal(process.getuid(),501);assert.equal(process.cwd(),repo)
const config={"inputs":{"name":"launcher-package-tool-payload-root-inputs-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-root-inputs-candidate-01.json","bytes":8805,"sha256":"da858e545bdfe99f5520c3ee907fc758c1ecbb4c1a96892b2d168036cc3458ec","identity":{"dev":"16777234","ino":"521918530","uid":"501","mode":"33152","size":"8805","mtimeNs":"1793705675935122923","ctimeNs":"1793705675935122923"}},"inputRootCheck":{"name":"launcher-package-tool-payload-root-inputs-root-check-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-root-inputs-root-check-01.json","bytes":14929,"sha256":"5cb8e663e0cb05336b52e01c68d39da1c43f7ad216387c7d33fc68620261443d","identity":{"dev":"16777234","ino":"521919557","uid":"501","mode":"33152","size":"14929","mtimeNs":"1793706326298617171","ctimeNs":"1793706326298617171"}},"plan":{"name":"launcher-package-tool-namespace-plan-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-plan-01.mjs","bytes":13869,"sha256":"50d815b7dd92465a7ee95456ec6d076d5e0cd09ae23f3d70596b931e17acafb7","identity":{"dev":"16777234","ino":"521919667","uid":"501","mode":"33152","size":"13869","mtimeNs":"1793708087138228876","ctimeNs":"1793708087138228876"}},"namespace":{"name":"launcher-package-namespace-summary-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-namespace-summary-01.mjs","bytes":9268,"sha256":"2e1ea1f53f45c1ae37ed0eea73fb3ca84d86b05680998c429e875a83740e6964","identity":{"dev":"16777234","ino":"521905142","uid":"501","mode":"33152","size":"9268","mtimeNs":"1793690313048862394","ctimeNs":"1793690313048862394"}},"ports":{"name":"launcher-build-tree-node-ports-01.mjs","bytes":7904,"sha256":"1897c4bea813bfeb389de720cad2d87a9211d2e6192490b405f859258c02a206","identity":{"dev":"16777234","ino":"521778917","uid":"501","mode":"33152","size":"7904","mtimeNs":"1793590588486366197","ctimeNs":"1793590588486366197"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-tree-node-ports-01.mjs"},"limits":{"maxTotalPortCalls":2000000,"deadlineMs":60000,"maxOriginalGuardCalls":20000,"maxRowsJsonBytes":4194304,"maxEntriesPerRoot":300000,"maxMetadataBytesPerRoot":4194304,"maxPortCallsPerRoot":1000000}},sessionPin={"name":"launcher-package-tool-namespace-session-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-session-01.mjs","bytes":16356,"sha256":"316e02acbb305162f6f1ebbf652d484dc1981b429be36aafd03b6131f07b5d1b","identity":{"dev":"16777234","ino":"521921476","uid":"501","mode":"33152","size":"16356","mtimeNs":"1793710502427958011","ctimeNs":"1793710502427958011"}},nodePin={"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}},environmentPin={"name":"launcher-package-namespace-environment-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-namespace-environment-01.mjs","bytes":1506,"sha256":"3dd812eb1ea424b12bc57b8afa9a0d624a23955fc2a9638b365356c383bd083e","identity":{"dev":"16777234","ino":"521909187","uid":"501","mode":"33152","size":"1506","mtimeNs":"1793694385171252627","ctimeNs":"1793694385171252627"}},coldLoaderPin={"name":"launcher-package-tool-namespace-session-cold-loader-contract-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-session-cold-loader-contract-01.json","bytes":3970,"sha256":"76846416bdd7104b844333ed15cf85d76c1eb05d8238b6aa0df413cd949fa08a","identity":{"dev":"16777234","ino":"521923620","uid":"501","mode":"33152","size":"3970","mtimeNs":"1793710979473289777","ctimeNs":"1793710979473289777"}},outputs={"dataset":"launcher-package-tool-namespace-candidate-01.json","result":"launcher-package-tool-namespace-result-01.json","workerStdout":"launcher-package-tool-namespace-worker-stdout-01.txt","workerStderr":"launcher-package-tool-namespace-worker-stderr-01.txt","workerObserved":"launcher-package-tool-namespace-worker-observed-01.json","admission":"launcher-package-tool-namespace-root-admission-01.json"};

const selfPath=join(work,'launcher-package-tool-namespace-reader-01.mjs'),pfPath=join(work,'launcher-package-tool-namespace-preflight-01.json')
function check(p,retain=true){
 assert.ok(Number.isSafeInteger(p.bytes)&&p.bytes>0&&(retain?p.bytes<=65536:p.bytes<=4194304||p.path===nodePin.path&&p.bytes===121911744))
 const f=checkedFile(p.path,retain?65536:p.bytes,retain)
 assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f
}
function actualPin(path){const f=checkedFile(path,65536);return{name:basename(path),path,bytes:f.bytes,sha256:f.sha256,identity:f.identity}}
const selfPin=actualPin(selfPath),preflightPin=actualPin(pfPath),preflight=JSON.parse(check(preflightPin).content.toString())
assert.equal(preflight.schema,'launcher-package-tool-namespace-preflight/v1');assert.match(preflight.head,/^[a-f0-9]{40}$/)
assert.equal(preflight.coldLoaderContractEstablished,true);assert.equal(preflight.oneReadOnlyToolNamespaceCensusGo,true);assert.equal(preflight.rootAndStrongAllThreeReferenceReviewPassed,true)
for(const [key,value]of Object.entries({reader:selfPin,session:sessionPin,nodePin,environment:environmentPin,coldLoaderContract:coldLoaderPin,config,outputs,maxDatasetBytes:4194304}))assert.deepEqual(preflight[key],value,'Preflight reader binding differs: '+key)
for(const key of ['packageExecutionAdmitted','actualPackageOwnerGo','sourcePayloadProvenanceAttested','sourceProjectionAdmitted','actualDependencyResolution','productionClosureAdmitted','wholeGoalComplete'])assert.equal(preflight[key],false)
const artifactPins=[selfPin,preflightPin,sessionPin,environmentPin,coldLoaderPin,config.inputs,config.inputRootCheck,config.plan,config.namespace,config.ports]
for(const p of artifactPins){assert.equal(dirname(p.path),work);check(p)}
const coldContract=JSON.parse(check(coldLoaderPin).content.toString());assert.equal(coldContract.schema,'launcher-package-tool-namespace-session-cold-loader-contract/v1');assert.deepEqual(coldContract.session,sessionPin)
const index=JSON.parse(check(config.inputs).content.toString())
assert.equal(index.shards.length,9)
const sourcePins=[...artifactPins.slice(5),index.productionSource,...index.shards.map(s=>s.pin)]
for(const p of sourcePins){assert.equal(dirname(p.path),work);check(p)}
artifactPins.push(index.productionSource,...index.shards.map(s=>s.pin))
check(nodePin,false)
const {assertNamespaceEnvironment}=await import(pathToFileURL(environmentPin.path).href)
const environment=assertNamespaceEnvironment(process.env),head=preflight.head
function guardArtifacts(){for(const p of artifactPins)check(p);assert.deepEqual(full(lstatSync(nodePin.path,{bigint:true})),nodePin.identity);assertNamespaceEnvironment(process.env)}
guardArtifacts()
for(const name of [outputs.dataset,outputs.result])assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
const {runPinnedToolNamespaceCensus}=await import(pathToFileURL(sessionPin.path).href)
guardArtifacts()
// EXACTLY one production argument. Fixture callbacks cannot enter this reader.
const captured=await runPinnedToolNamespaceCensus(config)
assert.equal(captured.fixtureMode,false);assert.equal(captured.rows.length,245);assert.equal(captured.perRootPasses,2)
assert.equal(captured.originalDirectoriesVerified,762);assert.equal(captured.originalParentDirectoriesVerified,517);assert.equal(captured.originalRootAndManifestIdentitiesVerified,245)
function stats(s,originalGuardCalls){
 assert.equal(s.failed,false);assert.equal(s.originalGuardCalls,originalGuardCalls)
 assert.ok(Number.isSafeInteger(s.portCalls)&&s.portCalls>0&&s.portCalls<=2000000)
 assert.ok(Number.isSafeInteger(s.rowsJsonBytes)&&s.rowsJsonBytes>0&&s.rowsJsonBytes<=4194304)
 assert.ok(Number.isFinite(s.elapsedMs)&&s.elapsedMs>=0&&s.elapsedMs<=60000)
}
guardArtifacts();stats(captured.snapshot(),4516)
function streamNew(name,chunks,maximum){
 const path=join(work,name),folder=directoryPin(work);assert.throws(()=>lstatSync(path),{code:'ENOENT'});
 const fd=openSync(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW|constants.O_NONBLOCK,0o600),errors=[],digest=createHash('sha256');let total=0,identity;
 try{
  const s=fstatSync(fd,{bigint:true});assert.ok(s.isFile()&&s.uid===501n);assert.equal(s.nlink,1n);assert.equal(s.size,0n);fchmodSync(fd,0o600);identity=full(fstatSync(fd,{bigint:true}));
  for(const value of chunks){
   const bytes=Buffer.from(value);assert.ok(bytes.length<=65536&&total+bytes.length<=maximum);assert.deepEqual(directoryPin(work),folder);assert.deepEqual(full(fstatSync(fd,{bigint:true})),identity);assert.deepEqual(full(lstatSync(path,{bigint:true})),identity);assert.equal(lstatSync(path,{bigint:true}).nlink,1n);
   writeFileSync(fd,bytes);digest.update(bytes);total+=bytes.length;identity=full(fstatSync(fd,{bigint:true}));assert.equal(identity.size,String(total));assert.deepEqual(full(lstatSync(path,{bigint:true})),identity)
  }
  fsyncSync(fd);identity=full(fstatSync(fd,{bigint:true}))
 }catch(e){errors.push(e)}
 try{closeSync(fd)}catch(e){errors.push(e)}if(errors.length)throw new AggregateError(errors,'Candidate dataset write or close failed; preserve partial output');
 const sha256=digest.digest('hex'),readback=checkedFile(path,Math.max(1,total),false);assert.equal(readback.bytes,total);assert.equal(readback.sha256,sha256);assert.deepEqual(readback.identity,identity);assert.equal(lstatSync(path,{bigint:true}).nlink,1n);assert.deepEqual(directoryPin(work),folder);
 return{name,path,bytes:total,sha256,identity}
}

const control={schema:'launcher-package-tool-namespace-control/v1',head,actualWorkerPid:process.pid,sourceSelection:config.inputs,sourceSelectionRootCheck:config.inputRootCheck,sourcePins,session:sessionPin,codePins:[config.plan,config.namespace,config.ports],nodePin,environment:environmentPin,coldLoaderContract:coldLoaderPin,coldLoaderContractEstablishedByFrozenCaller:true,limits:config.limits,maxDatasetBytes:4194304,totals:captured.totals,rowsSha256:captured.rowsSha256,statistics:captured.snapshot(),originalDirectoriesVerified:762,originalParentDirectoriesVerified:517,originalRootAndManifestIdentitiesVerified:245,perRootPasses:2,captureComplete:true,atomicSnapshot:false,contentHashed:false,manifestPayloadRehashed:false,rawLiteralLinksOnly:true,noTotalHeapBoundClaim:true,sourcePayloadProvenanceAttested:false,sourceProjectionAdmitted:false,actualDependencyResolution:false,productionClosureAdmitted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
assert.ok(Buffer.byteLength(JSON.stringify(control))<=65536)
function* chunks(){
 yield '{"schema":"launcher-package-tool-namespace-candidate/v1","controls":['+JSON.stringify(control)+'],"rows":['
 for(let i=0;i<captured.rows.length;i++){const row=JSON.stringify(captured.rows[i]);assert.ok(Buffer.byteLength(row)<=65536);yield(i?',':'')+row}
 yield ']}\n'
}
const dataset=streamNew(outputs.dataset,chunks(),4194304)
// These postchecks cover the original saved parents, roots, manifests and all
// code/input pins. Namespace summaries do not retain every internal identity.
captured.guardOriginals();guardArtifacts();stats(captured.snapshot(),5523)
const result=saveNew(outputs.result,JSON.stringify({schema:'launcher-package-tool-namespace-result/v1',head,dataset,control,afterDatasetWrite:captured.snapshot(),environment,originalBindingsStableAfterDatasetWrite:true,allInternalCapturedIdentitiesRestatted:false,candidatePendingActualWorkerAndCallerTerminal:true,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false})+'\n')
captured.guardOriginals();guardArtifacts();stats(captured.snapshot(),6530)
console.log(JSON.stringify({actualWorkerPid:process.pid,result,dataset,totals:captured.totals,statistics:captured.snapshot(),captureComplete:true,originalBindingsStableAfterOutputs:true,allInternalCapturedIdentitiesRestatted:false,allPostchecksPassed:true,candidatePendingActualWorkerAndCallerTerminal:true,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}))
