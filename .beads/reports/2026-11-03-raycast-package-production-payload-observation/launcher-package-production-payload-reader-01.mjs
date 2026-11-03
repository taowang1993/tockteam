import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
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



const {fchmodSync}=await import('node:fs')
assert.equal(process.platform,'darwin');assert.equal(process.arch,'arm64');assert.equal(process.getuid(),501);assert.equal(process.cwd(),repo)
const config={"inputs":{"name":"launcher-package-production-payload-inputs-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-payload-inputs-candidate-01.json","bytes":21462,"sha256":"2f0a8052f82f86be882cb19cc91a1347ba440f9408d4ef4a21afac3e394edb5d","identity":{"dev":"16777234","ino":"521912130","uid":"501","mode":"33152","size":"21462","mtimeNs":"1793697240698495776","ctimeNs":"1793697240698495776"}},"inputRootCheck":{"name":"launcher-package-production-payload-inputs-root-check-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-payload-inputs-root-check-01.json","bytes":4348,"sha256":"de0c45f3abaa93a5bbc6a224dae5dc9242583f08fe7f538c9c5a7f2cd399ad07","identity":{"dev":"16777234","ino":"521912511","uid":"501","mode":"33152","size":"4348","mtimeNs":"1793697566845562832","ctimeNs":"1793697566845562832"}},"capture":{"name":"launcher-package-production-payload-capture-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-payload-capture-01.mjs","bytes":9370,"sha256":"0e4631c12f458bca58a090959a66937989d93e7668337be94cb27068bb64d197","identity":{"dev":"16777234","ino":"521912930","uid":"501","mode":"33152","size":"9370","mtimeNs":"1793698800978831274","ctimeNs":"1793698800978831274"}},"tree":{"name":"launcher-package-capture-tree-01.mjs","bytes":7180,"sha256":"ff65833d3970e2cef03147e05c0aefa493000da937e637c84f060100ed34ab0d","identity":{"dev":"16777234","ino":"521833727","uid":"501","mode":"33152","size":"7180","mtimeNs":"1793630183709529755","ctimeNs":"1793630183709529755"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-capture-tree-01.mjs"},"verifier":{"name":"launcher-package-tree-verifier-01.mjs","bytes":14360,"sha256":"8cf7c7982d63b2bb766073691fe100750282cd1c689d5ddb8b9f177b4e99b4c2","identity":{"dev":"16777234","ino":"521812408","uid":"501","mode":"33152","size":"14360","mtimeNs":"1793616418298784799","ctimeNs":"1793616418298784799"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tree-verifier-01.mjs"},"ports":{"name":"launcher-build-tree-node-ports-01.mjs","bytes":7904,"sha256":"1897c4bea813bfeb389de720cad2d87a9211d2e6192490b405f859258c02a206","identity":{"dev":"16777234","ino":"521778917","uid":"501","mode":"33152","size":"7904","mtimeNs":"1793590588486366197","ctimeNs":"1793590588486366197"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-tree-node-ports-01.mjs"},"limits":{"maxPortCalls":2000000,"maxHashBytes":32184736,"deadlineMs":60000,"maxOriginalGuardCalls":20000,"maxCapturedIdentityPostcheckCalls":20000,"maxRecordsJsonBytes":4194304}},sessionPin={"name":"launcher-package-production-payload-session-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-payload-session-01.mjs","bytes":16938,"sha256":"8059766acd51f9713a850ddf4c9ce5d1ebd02299328858dab59bc1d79fa68ead","identity":{"dev":"16777234","ino":"521913283","uid":"501","mode":"33152","size":"16938","mtimeNs":"1793700608264029857","ctimeNs":"1793700608264029857"}},nodePin={"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}},environmentPin={"name":"launcher-package-namespace-environment-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-namespace-environment-01.mjs","bytes":1506,"sha256":"3dd812eb1ea424b12bc57b8afa9a0d624a23955fc2a9638b365356c383bd083e","identity":{"dev":"16777234","ino":"521909187","uid":"501","mode":"33152","size":"1506","mtimeNs":"1793694385171252627","ctimeNs":"1793694385171252627"}},outputs={"dataset":"launcher-package-production-payload-candidate-01.json","result":"launcher-package-production-payload-result-01.json","workerStdout":"launcher-package-production-payload-worker-stdout-01.txt","workerStderr":"launcher-package-production-payload-worker-stderr-01.txt","workerObserved":"launcher-package-production-payload-worker-observed-01.json","admission":"launcher-package-production-payload-root-admission-01.json"};
const selfPath=join(work,'launcher-package-production-payload-reader-01.mjs'),pfPath=join(work,'launcher-package-production-payload-preflight-01.json')
function check(p,retain=true){const f=checkedFile(p.path,retain?65536:Math.max(1,p.bytes),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
const own=checkedFile(selfPath,65536),selfPin={name:basename(selfPath),path:selfPath,bytes:own.bytes,sha256:own.sha256,identity:own.identity}
const pf=checkedFile(pfPath,65536),preflightPin={name:basename(pfPath),path:pfPath,bytes:pf.bytes,sha256:pf.sha256,identity:pf.identity},preflight=JSON.parse(pf.content.toString())
assert.equal(preflight.schema,'launcher-package-production-payload-preflight/v1');assert.match(preflight.head,/^[a-f0-9]{40}$/)
assert.equal(preflight.oneReadOnlyPayloadCaptureGo,true);assert.equal(preflight.rootAndStrongAllThreeReferenceReviewPassed,true)
for(const [key,value]of Object.entries({reader:selfPin,session:sessionPin,nodePin,environment:environmentPin,config,outputs,maxDatasetBytes:4194304}))assert.deepEqual(preflight[key],value,'Preflight reader binding differs: '+key)
for(const key of ['packageExecutionAdmitted','actualPackageOwnerGo','sourcePayloadProvenanceAttested','productionClosureAdmitted','wholeGoalComplete'])assert.equal(preflight[key],false)
const artifactPins=[selfPin,preflightPin,sessionPin,environmentPin,config.inputs,config.inputRootCheck,config.capture,config.tree,config.verifier,config.ports]
for(const p of artifactPins){assert.equal(dirname(p.path),work);check(p)}
check(nodePin,false)
const {assertNamespaceEnvironment}=await import(pathToFileURL(environmentPin.path).href)
const environment=assertNamespaceEnvironment(process.env)
const head=preflight.head
function guardArtifacts(){for(const p of artifactPins)check(p);assert.deepEqual(full(lstatSync(nodePin.path,{bigint:true})),nodePin.identity);assertNamespaceEnvironment(process.env)}
guardArtifacts()
for(const name of [outputs.dataset,outputs.result])assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
const {runPinnedProductionPayloadCapture}=await import(pathToFileURL(sessionPin.path).href)
guardArtifacts()
const captured=await runPinnedProductionPayloadCapture(config)
assert.equal(captured.originalParentDirectoriesVerified,177);assert.equal(captured.originalRootAndManifestIdentitiesVerified,84)
assert.equal(captured.perRootPayloadHashPasses,2);assert.equal(captured.records.length,4514)
captured.guardCapturedIdentities();guardArtifacts()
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

const control={schema:'launcher-package-production-payload-control/v1',head,actualWorkerPid:process.pid,sourceSelection:config.inputs,sourceSelectionRootCheck:config.inputRootCheck,session:sessionPin,codePins:[config.capture,config.tree,config.verifier,config.ports],nodePin,environment:environmentPin,limits:config.limits,maxDatasetBytes:4194304,totals:captured.totals,rootSummaries:captured.rootSummaries,statistics:captured.snapshot(),originalParentDirectoriesVerified:177,originalRootAndManifestIdentitiesVerified:84,perRootPayloadHashPasses:2,captureComplete:true,atomicSnapshot:false,sourcePayloadProvenanceAttested:false,productionClosureAdmitted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
assert.ok(Buffer.byteLength(JSON.stringify(control))<=65536)
function* chunks(){
 yield '{"schema":"launcher-package-production-payload-candidate/v1","controls":['+JSON.stringify(control)+'],"records":['
 for(let i=0;i<captured.records.length;i++)yield(i?',':'')+JSON.stringify(captured.records[i])
 yield ']}\n'
}
const dataset=streamNew(outputs.dataset,chunks(),4194304)
captured.guardCapturedIdentities();guardArtifacts()
const result=saveNew(outputs.result,JSON.stringify({schema:'launcher-package-production-payload-result/v1',head,dataset,control,afterDatasetWrite:captured.snapshot(),environment,allCapturedIdentitiesStableAfterDatasetWrite:true,candidatePendingActualWorkerAndCallerTerminal:true,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false})+'\n')
captured.guardCapturedIdentities();guardArtifacts()
const statistics=captured.snapshot();assert.equal(statistics.failed,false);assert.equal(statistics.completedRoots,84);assert.equal(statistics.hashCalls,8252);assert.equal(statistics.hashBytes,32184736);assert.equal(statistics.capturedIdentityPostcheckCalls,13542)
console.log(JSON.stringify({actualWorkerPid:process.pid,result,dataset,totals:captured.totals,statistics,captureComplete:true,allPostchecksPassed:true,candidatePendingActualWorkerAndCallerTerminal:true,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}))
