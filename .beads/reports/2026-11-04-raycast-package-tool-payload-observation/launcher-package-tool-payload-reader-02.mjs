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
const config={"inputs":{"name":"launcher-package-tool-payload-root-inputs-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-root-inputs-candidate-01.json","bytes":8805,"sha256":"da858e545bdfe99f5520c3ee907fc758c1ecbb4c1a96892b2d168036cc3458ec","identity":{"dev":"16777234","ino":"521918530","uid":"501","mode":"33152","size":"8805","mtimeNs":"1793705675935122923","ctimeNs":"1793705675935122923"}},"inputRootCheck":{"name":"launcher-package-tool-payload-root-inputs-root-check-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-root-inputs-root-check-01.json","bytes":14929,"sha256":"5cb8e663e0cb05336b52e01c68d39da1c43f7ad216387c7d33fc68620261443d","identity":{"dev":"16777234","ino":"521919557","uid":"501","mode":"33152","size":"14929","mtimeNs":"1793706326298617171","ctimeNs":"1793706326298617171"}},"namespaceObservation":{"name":"launcher-package-tool-namespace-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-candidate-01.json","bytes":91997,"sha256":"ad2e8d08df9866521060ce4f03ae6017e1eb613349711ab4ea321178bad47674","identity":{"dev":"16777234","ino":"521927040","uid":"501","mode":"33152","size":"91997","mtimeNs":"1793715734096822973","ctimeNs":"1793715734096822973"}},"namespaceBinding":{"name":"launcher-package-tool-namespace-terminal-binding-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-terminal-binding-01.json","bytes":7511,"sha256":"2d88be5aadffb9e003a7c6abd6441acfefabad37caed7e747c4414e4e90b2287","identity":{"dev":"16777234","ino":"521927105","uid":"501","mode":"33152","size":"7511","mtimeNs":"1793715924481157405","ctimeNs":"1793715924481157405"}},"plan":{"name":"launcher-package-tool-payload-plan-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-plan-01.mjs","bytes":8231,"sha256":"9e95bb0478c5e2a30ed774a4a3cab1072b40e5f8d38f600a977ed2883c77ee0d","identity":{"dev":"16777234","ino":"521930192","uid":"501","mode":"33152","size":"8231","mtimeNs":"1793719589293482506","ctimeNs":"1793719589293482506"}},"namespacePlan":{"name":"launcher-package-tool-namespace-plan-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-plan-01.mjs","bytes":13869,"sha256":"50d815b7dd92465a7ee95456ec6d076d5e0cd09ae23f3d70596b931e17acafb7","identity":{"dev":"16777234","ino":"521919667","uid":"501","mode":"33152","size":"13869","mtimeNs":"1793708087138228876","ctimeNs":"1793708087138228876"}},"capture":{"name":"launcher-package-tool-payload-capture-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-capture-01.mjs","bytes":9623,"sha256":"081bf4a95ca85006fabf8584beac9e485292cebe8c9c6be286aa1d3d479b9f5f","identity":{"dev":"16777234","ino":"521928041","uid":"501","mode":"33152","size":"9623","mtimeNs":"1793718307505365639","ctimeNs":"1793718307505365639"}},"tree":{"name":"launcher-package-capture-tree-01.mjs","bytes":7180,"sha256":"ff65833d3970e2cef03147e05c0aefa493000da937e637c84f060100ed34ab0d","identity":{"dev":"16777234","ino":"521833727","uid":"501","mode":"33152","size":"7180","mtimeNs":"1793630183709529755","ctimeNs":"1793630183709529755"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-capture-tree-01.mjs"},"verifier":{"name":"launcher-package-tree-verifier-01.mjs","bytes":14360,"sha256":"8cf7c7982d63b2bb766073691fe100750282cd1c689d5ddb8b9f177b4e99b4c2","identity":{"dev":"16777234","ino":"521812408","uid":"501","mode":"33152","size":"14360","mtimeNs":"1793616418298784799","ctimeNs":"1793616418298784799"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tree-verifier-01.mjs"},"ports":{"name":"launcher-build-tree-node-ports-01.mjs","bytes":7904,"sha256":"1897c4bea813bfeb389de720cad2d87a9211d2e6192490b405f859258c02a206","identity":{"dev":"16777234","ino":"521778917","uid":"501","mode":"33152","size":"7904","mtimeNs":"1793590588486366197","ctimeNs":"1793590588486366197"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-tree-node-ports-01.mjs"},"parserLoader":{"name":"launcher-build-json-parser-loader-01.mjs","bytes":2672,"sha256":"f6b2a7ee885a343d26f8adef36fec379e18f3a78575af2303cde3bcdef8f37df","identity":{"dev":"16777234","ino":"521775008","uid":"501","mode":"33152","size":"2672","mtimeNs":"1793585294243749705","ctimeNs":"1793585294243749705"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-json-parser-loader-01.mjs"},"projector":{"name":"launcher-build-inventory-projector-01.mjs","bytes":11023,"sha256":"3ee6a4c6ba4aa8d401e2a0055513097ad487c101d7175cb7364c01390f6a13b8","identity":{"dev":"16777234","ino":"521775006","uid":"501","mode":"33152","size":"11023","mtimeNs":"1793586097442201191","ctimeNs":"1793586097442201191"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-inventory-projector-01.mjs"},"sealed":{"name":"launcher-build-sealed-json-array-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-sealed-json-array-01.mjs","bytes":4997,"sha256":"36f38faab34e9933f8d2d2cc0ddc1741ff6f8c463e248ba2883c051ef3e2917b","identity":{"dev":"16777234","ino":"521784128","uid":"501","mode":"33152","size":"4997","mtimeNs":"1793593211409221673","ctimeNs":"1793593211409221673"}},"parserPins":[{"name":"package.json","bytes":551,"sha256":"fd84a394475582d3aca1da89b9d2dbb193ba7952da9f8c01a5a5474505185a29","identity":{"dev":"16777234","ino":"469489436","uid":"501","mode":"33188","size":"551","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369355473"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/package.json"},{"name":"jsonparse.js","bytes":15570,"sha256":"8fee0da896c802ccc73d8f0db740625ad0dd6b403a7bc5c86f4afdd17ba8941e","identity":{"dev":"16777234","ino":"469489439","uid":"501","mode":"33188","size":"15570","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369711973"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/jsonparse.js"}],"limits":{"maxTotalPortCalls":2000000,"maxHashBytes":137954692,"deadlineMs":60000,"maxOriginalGuardCalls":20000,"maxCapturedIdentityPostcheckCalls":20000,"maxRecordsJsonBytes":4194304}},sessionPin={"name":"launcher-package-tool-payload-session-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-session-01.mjs","bytes":25418,"sha256":"1be92d936d80a603da277104746bb608610a9c66b949667acb01f81bcf9b41d5","identity":{"dev":"16777234","ino":"521931649","uid":"501","mode":"33152","size":"25418","mtimeNs":"1793721784999229488","ctimeNs":"1793721784999229488"}},rowVerifierPin={"name":"launcher-package-tool-payload-row-verifier-02.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-row-verifier-02.mjs","bytes":9960,"sha256":"73d83891be0ceee569751b1abfeb8209da99054257498d037419610d39cae90d","identity":{"dev":"16777234","ino":"521937852","uid":"501","mode":"33152","size":"9960","mtimeNs":"1793729366592111874","ctimeNs":"1793729366592111874"}},nodePin={"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}},environmentPin={"name":"launcher-package-namespace-environment-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-namespace-environment-01.mjs","bytes":1506,"sha256":"3dd812eb1ea424b12bc57b8afa9a0d624a23955fc2a9638b365356c383bd083e","identity":{"dev":"16777234","ino":"521909187","uid":"501","mode":"33152","size":"1506","mtimeNs":"1793694385171252627","ctimeNs":"1793694385171252627"}},coldLoaderPin={"name":"launcher-package-tool-payload-session-cold-loader-contract-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-session-cold-loader-contract-02.json","bytes":9189,"sha256":"1516ce1fbfa671227ef8c360cbe2b679d105067c04aad1b128df503855872435","identity":{"dev":"16777234","ino":"521938249","uid":"501","mode":"33152","size":"9189","mtimeNs":"1793729778416567478","ctimeNs":"1793729778416567478"}},outputs={"dataset":"launcher-package-tool-payload-candidate-02.json","result":"launcher-package-tool-payload-result-02.json","workerStdout":"launcher-package-tool-payload-worker-stdout-02.txt","workerStderr":"launcher-package-tool-payload-worker-stderr-02.txt","workerObserved":"launcher-package-tool-payload-worker-observed-02.json","admission":"launcher-package-tool-payload-root-admission-02.json"};
const selfPath=join(work,'launcher-package-tool-payload-reader-02.mjs'),pfPath=join(work,'launcher-package-tool-payload-preflight-02.json')
function check(p,retain=true){
 assert.ok(Number.isSafeInteger(p.bytes)&&p.bytes>0&&(retain?p.bytes<=65536:p.bytes<=4194304||p.path===nodePin.path&&p.bytes===121911744),'Artifact byte bound differs')
 const f=checkedFile(p.path,retain?65536:Math.max(1,p.bytes),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f
}
function actualPin(path){const f=checkedFile(path,65536);return{name:basename(path),path,bytes:f.bytes,sha256:f.sha256,identity:f.identity}}
const selfPin=actualPin(selfPath),preflightPin=actualPin(pfPath),preflight=JSON.parse(check(preflightPin).content.toString())
assert.equal(preflight.schema,'launcher-package-tool-payload-preflight/v1');assert.match(preflight.head,/^[a-f0-9]{40}$/)
assert.equal(preflight.oneReadOnlyToolPayloadCaptureGo,true);assert.equal(preflight.rootAndStrongAllThreeReferenceReviewPassed,true);assert.equal(preflight.coldLoaderContractEstablished,true)
for(const [key,value]of Object.entries({reader:selfPin,session:sessionPin,rowVerifier:rowVerifierPin,nodePin,environment:environmentPin,coldLoaderContract:coldLoaderPin,config,outputs,maxDatasetBytes:4194304}))assert.deepEqual(preflight[key],value,'Preflight reader binding differs: '+key)
for(const key of ['packageExecutionAdmitted','actualPackageOwnerGo','sourcePayloadProvenanceAttested','sourceProjectionAdmitted','actualDependencyResolution','productionClosureAdmitted','wholeGoalComplete'])assert.equal(preflight[key],false)
const artifactPins=[selfPin,preflightPin,sessionPin,rowVerifierPin,environmentPin,coldLoaderPin,...Object.entries(config).filter(([key])=>key!=='limits'&&key!=='parserPins').map(([,pin])=>pin),...config.parserPins]
for(const p of artifactPins)check(p,p.bytes<=65536)
const index=JSON.parse(check(config.inputs).content.toString());assert.equal(index.shards.length,9)
const sourcePins=[config.inputs,config.inputRootCheck,index.productionSource,...index.shards.map(s=>s.pin),config.namespaceObservation,config.namespaceBinding]
artifactPins.push(index.productionSource,...index.shards.map(s=>s.pin));for(const p of sourcePins){assert.equal(dirname(p.path),work);check(p,p.bytes<=65536)}
const coldContract=JSON.parse(check(coldLoaderPin).content.toString());assert.equal(coldContract.schema,'launcher-package-tool-payload-session-cold-loader-contract/v1');assert.deepEqual(coldContract.session,sessionPin);assert.deepEqual(coldContract.rowVerifier,rowVerifierPin)
check(nodePin,false)
const {assertNamespaceEnvironment}=await import(pathToFileURL(environmentPin.path).href)
assertNamespaceEnvironment(process.env)
function guardArtifacts(){for(const p of artifactPins)check(p,p.bytes<=65536);assert.deepEqual(full(lstatSync(nodePin.path,{bigint:true})),nodePin.identity);assertNamespaceEnvironment(process.env)}
guardArtifacts()
for(const name of [outputs.dataset,outputs.result])assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
// The complete cold caller entry establishes the earlier module/loader history.
const {runPinnedToolPayloadCapture}=await import(pathToFileURL(sessionPin.path).href)
const {verifyToolPayloadRows}=await import(pathToFileURL(rowVerifierPin.path).href)
guardArtifacts()
const captured=await runPinnedToolPayloadCapture(config)
assert.equal(captured.fixtureMode,false);assert.equal(captured.captureComplete,true);assert.equal(captured.originalDirectoriesVerified,762);assert.equal(captured.originalParentDirectoriesVerified,517);assert.equal(captured.originalRootAndManifestIdentitiesVerified,245)
assert.equal(captured.perRootPayloadHashPasses,2);assert.equal(captured.records.length,7529);assert.equal(captured.rootSummaries.length,245)
// Obtain the independent native plan from authenticated saved inputs, without
// querying target paths. The parser emits complete bounded object rows.
const {loadPinnedJsonParser}=await import(pathToFileURL(config.parserLoader.path).href)
const {readPinnedJsonArray}=await import(pathToFileURL(config.sealed.path).href)
const {prepareToolPayloadPlan}=await import(pathToFileURL(config.plan.path).href)
guardArtifacts()
const Parser=loadPinnedJsonParser(),namespaceRows=[];let namespaceControl
function native(value){const text=JSON.stringify(value);assert.ok(Buffer.byteLength(text)<=65536,'Complete parser row exceeds its bound');const row=JSON.parse(text);assert.ok(row&&typeof row==='object'&&!Array.isArray(row));return row}
const namespaceRowSeal=await readPinnedJsonArray({source:config.namespaceObservation,Parser,arrayKey:'rows',expectedCount:245,onRow(value){namespaceRows.push(native(value))}})
const namespaceControlSeal=await readPinnedJsonArray({source:config.namespaceObservation,Parser,arrayKey:'controls',expectedCount:1,onRow(value){assert.equal(namespaceControl,undefined);namespaceControl=native(value)}})
const namespaceBinding=JSON.parse(check(config.namespaceBinding).content.toString());assert.deepEqual(namespaceRowSeal,namespaceBinding.rowSeal);assert.deepEqual(namespaceControlSeal,namespaceBinding.controlSeal)
const plan=prepareToolPayloadPlan({index,shards:index.shards.map(s=>JSON.parse(check(s.pin).content.toString())),productionRoots:JSON.parse(check(index.productionSource).content.toString()),namespaceRows})
const verification=verifyToolPayloadRows({plan,records:captured.records,rootSummaries:captured.rootSummaries,statistics:captured.snapshot(),postcheckPasses:0})
assert.equal(captured.snapshot().originalGuardCalls,4516);guardArtifacts()
function streamNew(name,chunks,maximum){
 const path=join(work,name),folder=directoryPin(work);assert.throws(()=>lstatSync(path),{code:'ENOENT'})
 const fd=openSync(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW|constants.O_NONBLOCK,0o600),errors=[],digest=createHash('sha256');let total=0,identity
 try{
  const stat=fstatSync(fd,{bigint:true});assert.ok(stat.isFile()&&stat.uid===501n);assert.equal(stat.nlink,1n);assert.equal(stat.size,0n);fchmodSync(fd,0o600);identity=full(fstatSync(fd,{bigint:true}))
  for(const value of chunks){
   const bytes=Buffer.from(value);assert.ok(bytes.length<=65536&&total+bytes.length<=maximum);assert.deepEqual(directoryPin(work),folder);assert.deepEqual(full(fstatSync(fd,{bigint:true})),identity);assert.deepEqual(full(lstatSync(path,{bigint:true})),identity);assert.equal(lstatSync(path,{bigint:true}).nlink,1n)
   writeFileSync(fd,bytes);digest.update(bytes);total+=bytes.length;identity=full(fstatSync(fd,{bigint:true}));assert.equal(identity.size,String(total));assert.deepEqual(full(lstatSync(path,{bigint:true})),identity)
  }
  fsyncSync(fd);identity=full(fstatSync(fd,{bigint:true}))
 }catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length)throw new AggregateError(errors,'Candidate dataset write or close failed; preserve partial output')
 const sha256=digest.digest('hex'),readback=checkedFile(path,Math.max(1,total),false);assert.equal(readback.bytes,total);assert.equal(readback.sha256,sha256);assert.deepEqual(readback.identity,identity);assert.equal(lstatSync(path,{bigint:true}).nlink,1n);assert.deepEqual(directoryPin(work),folder)
 return{name,path,bytes:total,sha256,identity}
}
const codePins=[sessionPin,rowVerifierPin,config.plan,config.namespacePlan,config.capture,config.tree,config.verifier,config.ports,config.parserLoader,config.projector,config.sealed,...config.parserPins]
const control={schema:'launcher-package-tool-payload-control/v1',head:preflight.head,actualWorkerPid:process.pid,sourceSelection:config.inputs,sourceSelectionRootCheck:config.inputRootCheck,sourcePins,session:sessionPin,rowVerifier:rowVerifierPin,codePins,nodePin,environment:environmentPin,coldLoaderContract:coldLoaderPin,coldLoaderContractEstablishedByFrozenCaller:true,limits:config.limits,maxDatasetBytes:4194304,totals:captured.totals,verification,statistics:captured.snapshot(),rootSummaryCount:245,recordCount:7529,originalDirectoriesVerified:762,originalParentDirectoriesVerified:517,originalRootAndManifestIdentitiesVerified:245,perRootPayloadHashPasses:2,captureComplete:true,atomicSnapshot:false,contentHashed:true,manifestPayloadRehashed:true,noTotalHeapBoundClaim:true,sourcePayloadProvenanceAttested:false,sourceProjectionAdmitted:false,actualDependencyResolution:false,productionClosureAdmitted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
const controlText=JSON.stringify(control);assert.ok(Buffer.byteLength(controlText)<=65536)
function* chunks(){
 yield '{"schema":"launcher-package-tool-payload-candidate/v1","controls":[';yield controlText;yield '],"rootSummaries":['
 for(let i=0;i<captured.rootSummaries.length;i++){if(i)yield ',';const text=JSON.stringify(captured.rootSummaries[i]);assert.ok(Buffer.byteLength(text)<=65536);yield text}
 yield '],"records":['
 for(let i=0;i<captured.records.length;i++){if(i)yield ',';const text=JSON.stringify(captured.records[i]);assert.ok(Buffer.byteLength(text)<=65536);yield text}
 yield ']}\n'
}
const dataset=streamNew(outputs.dataset,chunks(),4194304)
captured.guardCapturedIdentities();guardArtifacts()
verifyToolPayloadRows({plan,records:captured.records,rootSummaries:captured.rootSummaries,statistics:captured.snapshot(),postcheckPasses:1});assert.equal(captured.snapshot().originalGuardCalls,6530)
const result=saveNew(outputs.result,JSON.stringify({schema:'launcher-package-tool-payload-result/v1',head:preflight.head,dataset,control,afterDatasetWrite:captured.snapshot(),allCapturedIdentitiesStableAfterDatasetWrite:true,candidatePendingActualWorkerAndCallerTerminal:true,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false})+'\n')
captured.guardCapturedIdentities();guardArtifacts()
const statistics=captured.snapshot();assert.equal(statistics.originalGuardCalls,8544);verifyToolPayloadRows({plan,records:captured.records,rootSummaries:captured.rootSummaries,statistics,postcheckPasses:2})
check(dataset,false);check(result)
console.log(JSON.stringify({actualWorkerPid:process.pid,result,dataset,totals:captured.totals,verification,statistics,captureComplete:true,allPostchecksPassed:true,allInternalCapturedIdentitiesRestatted:true,candidatePendingActualWorkerAndCallerTerminal:true,finitePayloadObservationAccepted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}))
