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
const readerPin={"name":"launcher-package-tool-payload-reader-02.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-reader-02.mjs","bytes":23586,"sha256":"63105cb22faf4caac506f2d2e9ec8f135ca5553533aa21ca92477b27f53ad1b6","identity":{"dev":"16777234","ino":"521938257","uid":"501","mode":"33152","size":"23586","mtimeNs":"1793729800233223061","ctimeNs":"1793729800233223061"}},config={"inputs":{"name":"launcher-package-tool-payload-root-inputs-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-root-inputs-candidate-01.json","bytes":8805,"sha256":"da858e545bdfe99f5520c3ee907fc758c1ecbb4c1a96892b2d168036cc3458ec","identity":{"dev":"16777234","ino":"521918530","uid":"501","mode":"33152","size":"8805","mtimeNs":"1793705675935122923","ctimeNs":"1793705675935122923"}},"inputRootCheck":{"name":"launcher-package-tool-payload-root-inputs-root-check-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-root-inputs-root-check-01.json","bytes":14929,"sha256":"5cb8e663e0cb05336b52e01c68d39da1c43f7ad216387c7d33fc68620261443d","identity":{"dev":"16777234","ino":"521919557","uid":"501","mode":"33152","size":"14929","mtimeNs":"1793706326298617171","ctimeNs":"1793706326298617171"}},"namespaceObservation":{"name":"launcher-package-tool-namespace-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-candidate-01.json","bytes":91997,"sha256":"ad2e8d08df9866521060ce4f03ae6017e1eb613349711ab4ea321178bad47674","identity":{"dev":"16777234","ino":"521927040","uid":"501","mode":"33152","size":"91997","mtimeNs":"1793715734096822973","ctimeNs":"1793715734096822973"}},"namespaceBinding":{"name":"launcher-package-tool-namespace-terminal-binding-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-terminal-binding-01.json","bytes":7511,"sha256":"2d88be5aadffb9e003a7c6abd6441acfefabad37caed7e747c4414e4e90b2287","identity":{"dev":"16777234","ino":"521927105","uid":"501","mode":"33152","size":"7511","mtimeNs":"1793715924481157405","ctimeNs":"1793715924481157405"}},"plan":{"name":"launcher-package-tool-payload-plan-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-plan-01.mjs","bytes":8231,"sha256":"9e95bb0478c5e2a30ed774a4a3cab1072b40e5f8d38f600a977ed2883c77ee0d","identity":{"dev":"16777234","ino":"521930192","uid":"501","mode":"33152","size":"8231","mtimeNs":"1793719589293482506","ctimeNs":"1793719589293482506"}},"namespacePlan":{"name":"launcher-package-tool-namespace-plan-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-namespace-plan-01.mjs","bytes":13869,"sha256":"50d815b7dd92465a7ee95456ec6d076d5e0cd09ae23f3d70596b931e17acafb7","identity":{"dev":"16777234","ino":"521919667","uid":"501","mode":"33152","size":"13869","mtimeNs":"1793708087138228876","ctimeNs":"1793708087138228876"}},"capture":{"name":"launcher-package-tool-payload-capture-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-capture-01.mjs","bytes":9623,"sha256":"081bf4a95ca85006fabf8584beac9e485292cebe8c9c6be286aa1d3d479b9f5f","identity":{"dev":"16777234","ino":"521928041","uid":"501","mode":"33152","size":"9623","mtimeNs":"1793718307505365639","ctimeNs":"1793718307505365639"}},"tree":{"name":"launcher-package-capture-tree-01.mjs","bytes":7180,"sha256":"ff65833d3970e2cef03147e05c0aefa493000da937e637c84f060100ed34ab0d","identity":{"dev":"16777234","ino":"521833727","uid":"501","mode":"33152","size":"7180","mtimeNs":"1793630183709529755","ctimeNs":"1793630183709529755"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-capture-tree-01.mjs"},"verifier":{"name":"launcher-package-tree-verifier-01.mjs","bytes":14360,"sha256":"8cf7c7982d63b2bb766073691fe100750282cd1c689d5ddb8b9f177b4e99b4c2","identity":{"dev":"16777234","ino":"521812408","uid":"501","mode":"33152","size":"14360","mtimeNs":"1793616418298784799","ctimeNs":"1793616418298784799"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tree-verifier-01.mjs"},"ports":{"name":"launcher-build-tree-node-ports-01.mjs","bytes":7904,"sha256":"1897c4bea813bfeb389de720cad2d87a9211d2e6192490b405f859258c02a206","identity":{"dev":"16777234","ino":"521778917","uid":"501","mode":"33152","size":"7904","mtimeNs":"1793590588486366197","ctimeNs":"1793590588486366197"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-tree-node-ports-01.mjs"},"parserLoader":{"name":"launcher-build-json-parser-loader-01.mjs","bytes":2672,"sha256":"f6b2a7ee885a343d26f8adef36fec379e18f3a78575af2303cde3bcdef8f37df","identity":{"dev":"16777234","ino":"521775008","uid":"501","mode":"33152","size":"2672","mtimeNs":"1793585294243749705","ctimeNs":"1793585294243749705"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-json-parser-loader-01.mjs"},"projector":{"name":"launcher-build-inventory-projector-01.mjs","bytes":11023,"sha256":"3ee6a4c6ba4aa8d401e2a0055513097ad487c101d7175cb7364c01390f6a13b8","identity":{"dev":"16777234","ino":"521775006","uid":"501","mode":"33152","size":"11023","mtimeNs":"1793586097442201191","ctimeNs":"1793586097442201191"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-inventory-projector-01.mjs"},"sealed":{"name":"launcher-build-sealed-json-array-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-sealed-json-array-01.mjs","bytes":4997,"sha256":"36f38faab34e9933f8d2d2cc0ddc1741ff6f8c463e248ba2883c051ef3e2917b","identity":{"dev":"16777234","ino":"521784128","uid":"501","mode":"33152","size":"4997","mtimeNs":"1793593211409221673","ctimeNs":"1793593211409221673"}},"parserPins":[{"name":"package.json","bytes":551,"sha256":"fd84a394475582d3aca1da89b9d2dbb193ba7952da9f8c01a5a5474505185a29","identity":{"dev":"16777234","ino":"469489436","uid":"501","mode":"33188","size":"551","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369355473"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/package.json"},{"name":"jsonparse.js","bytes":15570,"sha256":"8fee0da896c802ccc73d8f0db740625ad0dd6b403a7bc5c86f4afdd17ba8941e","identity":{"dev":"16777234","ino":"469489439","uid":"501","mode":"33188","size":"15570","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369711973"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/jsonparse.js"}],"limits":{"maxTotalPortCalls":2000000,"maxHashBytes":137954692,"deadlineMs":60000,"maxOriginalGuardCalls":20000,"maxCapturedIdentityPostcheckCalls":20000,"maxRecordsJsonBytes":4194304}},sessionPin={"name":"launcher-package-tool-payload-session-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-session-01.mjs","bytes":25418,"sha256":"1be92d936d80a603da277104746bb608610a9c66b949667acb01f81bcf9b41d5","identity":{"dev":"16777234","ino":"521931649","uid":"501","mode":"33152","size":"25418","mtimeNs":"1793721784999229488","ctimeNs":"1793721784999229488"}},rowVerifierPin={"name":"launcher-package-tool-payload-row-verifier-02.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-row-verifier-02.mjs","bytes":9960,"sha256":"73d83891be0ceee569751b1abfeb8209da99054257498d037419610d39cae90d","identity":{"dev":"16777234","ino":"521937852","uid":"501","mode":"33152","size":"9960","mtimeNs":"1793729366592111874","ctimeNs":"1793729366592111874"}},environmentPin={"name":"launcher-package-namespace-environment-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-namespace-environment-01.mjs","bytes":1506,"sha256":"3dd812eb1ea424b12bc57b8afa9a0d624a23955fc2a9638b365356c383bd083e","identity":{"dev":"16777234","ino":"521909187","uid":"501","mode":"33152","size":"1506","mtimeNs":"1793694385171252627","ctimeNs":"1793694385171252627"}},coldLoaderPin={"name":"launcher-package-tool-payload-session-cold-loader-contract-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-payload-session-cold-loader-contract-02.json","bytes":9189,"sha256":"1516ce1fbfa671227ef8c360cbe2b679d105067c04aad1b128df503855872435","identity":{"dev":"16777234","ino":"521938249","uid":"501","mode":"33152","size":"9189","mtimeNs":"1793729778416567478","ctimeNs":"1793729778416567478"}},nodePin={"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}},outputs={"dataset":"launcher-package-tool-payload-candidate-02.json","result":"launcher-package-tool-payload-result-02.json","workerStdout":"launcher-package-tool-payload-worker-stdout-02.txt","workerStderr":"launcher-package-tool-payload-worker-stderr-02.txt","workerObserved":"launcher-package-tool-payload-worker-observed-02.json","admission":"launcher-package-tool-payload-root-admission-02.json"};
const callerPath=join(work,'launcher-package-tool-payload-caller-02.mjs'),pfPath=join(work,'launcher-package-tool-payload-preflight-02.json')
assert.equal(import.meta.url,pathToFileURL(callerPath).href)
function check(p,retain=true){
 assert.ok(Number.isSafeInteger(p.bytes)&&p.bytes>0&&(retain?p.bytes<=65536:p.bytes<=4194304||p.path===nodePin.path&&p.bytes===121911744),'Artifact byte bound differs')
 const f=checkedFile(p.path,retain?65536:Math.max(1,p.bytes),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f
}
function actualPin(path){const f=checkedFile(path,65536);return{name:basename(path),path,bytes:f.bytes,sha256:f.sha256,identity:f.identity}}
const callerPin=actualPin(callerPath),preflightPin=actualPin(pfPath),preflight=JSON.parse(check(preflightPin).content.toString())
assert.equal(preflight.schema,'launcher-package-tool-payload-preflight/v1');assert.match(preflight.head,/^[a-f0-9]{40}$/)
assert.equal(preflight.oneReadOnlyToolPayloadCaptureGo,true);assert.equal(preflight.rootAndStrongAllThreeReferenceReviewPassed,true);assert.equal(preflight.coldLoaderContractEstablished,true)
for(const [key,value]of Object.entries({reader:readerPin,caller:callerPin,session:sessionPin,rowVerifier:rowVerifierPin,nodePin,environment:environmentPin,coldLoaderContract:coldLoaderPin,config,outputs,maxDatasetBytes:4194304,readerTimeoutMs:90000,maxCombinedPayloadHashBytes:275909384,maxCombinedLogicalPortCalls:4000000}))assert.deepEqual(preflight[key],value,'Preflight caller binding differs: '+key)
for(const key of ['packageExecutionAdmitted','actualPackageOwnerGo','sourcePayloadProvenanceAttested','sourceProjectionAdmitted','actualDependencyResolution','productionClosureAdmitted','wholeGoalComplete'])assert.equal(preflight[key],false)
const head=preflight.head,artifactPins=[readerPin,callerPin,preflightPin,sessionPin,rowVerifierPin,environmentPin,coldLoaderPin,...Object.entries(config).filter(([key])=>key!=='limits'&&key!=='parserPins').map(([,pin])=>pin),...config.parserPins]
for(const p of artifactPins)check(p,p.bytes<=65536)
const index=JSON.parse(check(config.inputs).content.toString());assert.equal(index.shards.length,9)
const sourcePins=[config.inputs,config.inputRootCheck,index.productionSource,...index.shards.map(s=>s.pin),config.namespaceObservation,config.namespaceBinding]
artifactPins.push(index.productionSource,...index.shards.map(s=>s.pin));for(const p of sourcePins){assert.equal(dirname(p.path),work);check(p,p.bytes<=65536)}
const coldContract=JSON.parse(check(coldLoaderPin).content.toString());assert.equal(coldContract.schema,'launcher-package-tool-payload-session-cold-loader-contract/v1');assert.deepEqual(coldContract.session,sessionPin);assert.deepEqual(coldContract.rowVerifier,rowVerifierPin)
check(nodePin,false)
const {assertNamespaceEnvironment}=await import(pathToFileURL(environmentPin.path).href)
assertNamespaceEnvironment(process.env)
function guardArtifacts(){for(const p of artifactPins)check(p,p.bytes<=65536);assert.deepEqual(full(lstatSync(nodePin.path,{bigint:true})),nodePin.identity);assertNamespaceEnvironment(process.env)}
function cleanGit(){assert.equal(git(['rev-parse','HEAD']).toString().trim(),head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0)}
guardArtifacts();cleanGit()
for(const name of Object.values(outputs))assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
const env={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'},args=['--input-type=module'],started=new Date().toISOString(),readerBody=check(readerPin).content
const run=spawnSync(nodePin.path,args,{input:readerBody,cwd:repo,env,timeout:90000,killSignal:'SIGKILL',maxBuffer:32768})
const stdout=run.stdout??Buffer.alloc(0),stderr=run.stderr??Buffer.alloc(0),stdoutFile=saveNew(outputs.workerStdout,stdout),stderrFile=saveNew(outputs.workerStderr,stderr)
const workerObserved=saveNew(outputs.workerObserved,JSON.stringify({schema:'launcher-package-tool-payload-worker-observed/v1',head,reader:readerPin,caller:callerPin,preflight:preflightPin,nodePin,command:{executable:nodePin.path,args,cwd:repo,env,inputBytes:readerBody.length,inputSha256:hash(readerBody)},started,finished:new Date().toISOString(),actualCallerPid:process.pid,actualWorkerPid:run.pid??null,status:run.status,signal:run.signal,error:run.error?String(run.error.stack??run.error):null,stdoutFile,stderrFile,rawSavedBeforeStatusAssertions:true,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false})+'\n')
assert.equal(run.status,0,'Payload reader failed; original raw terminal preserved');assert.equal(run.signal,null);assert.equal(run.error,undefined);assert.equal(stderr.length,0);assert.ok(Number.isSafeInteger(run.pid)&&run.pid>0)
const outputText=stdout.toString();assert.ok(Buffer.from(outputText).equals(stdout));const lines=outputText.trim().split('\n');assert.equal(lines.length,1)
const summary=JSON.parse(lines[0]);assert.equal(summary.actualWorkerPid,run.pid);assert.equal(summary.captureComplete,true);assert.equal(summary.allPostchecksPassed,true);assert.equal(summary.allInternalCapturedIdentitiesRestatted,true);assert.equal(summary.candidatePendingActualWorkerAndCallerTerminal,true)
for(const key of ['finitePayloadObservationAccepted','packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(summary[key],false)
const dataset=summary.dataset,result=summary.result
for(const [pin,name,maximum]of [[dataset,outputs.dataset,4194304],[result,outputs.result,65536]]){assert.equal(pin.name,name);assert.equal(pin.path,join(work,name));assert.ok(Number.isSafeInteger(pin.bytes)&&pin.bytes>0&&pin.bytes<=maximum)}
check(dataset,false);const resultData=JSON.parse(check(result).content.toString());assert.equal(resultData.schema,'launcher-package-tool-payload-result/v1');assert.equal(resultData.head,head);assert.deepEqual(resultData.dataset,dataset);assert.equal(resultData.allCapturedIdentitiesStableAfterDatasetWrite,true);assert.equal(resultData.candidatePendingActualWorkerAndCallerTerminal,true)
for(const key of ['packageExecutionAdmitted','actualPackageOwnerGo','wholeGoalComplete'])assert.equal(resultData[key],false)
guardArtifacts();cleanGit()
// Only authenticated first-party helpers are imported. No target module is loaded.
const {loadPinnedJsonParser}=await import(pathToFileURL(config.parserLoader.path).href)
const {readPinnedJsonArray}=await import(pathToFileURL(config.sealed.path).href)
const {prepareToolPayloadPlan}=await import(pathToFileURL(config.plan.path).href)
const {runPinnedToolPayloadCapture}=await import(pathToFileURL(sessionPin.path).href)
const {verifyToolPayloadRows}=await import(pathToFileURL(rowVerifierPin.path).href)
guardArtifacts()
const Parser=loadPinnedJsonParser(),namespaceRows=[];let namespaceControl
function native(value){const text=JSON.stringify(value);assert.ok(Buffer.byteLength(text)<=65536,'Complete parser row exceeds caller cap');const row=JSON.parse(text);assert.ok(row&&typeof row==='object'&&!Array.isArray(row));return row}
const namespaceRowSeal=await readPinnedJsonArray({source:config.namespaceObservation,Parser,arrayKey:'rows',expectedCount:245,onRow(value){namespaceRows.push(native(value))}})
const namespaceControlSeal=await readPinnedJsonArray({source:config.namespaceObservation,Parser,arrayKey:'controls',expectedCount:1,onRow(value){assert.equal(namespaceControl,undefined);namespaceControl=native(value)}})
const namespaceBinding=JSON.parse(check(config.namespaceBinding).content.toString());assert.deepEqual(namespaceRowSeal,namespaceBinding.rowSeal);assert.deepEqual(namespaceControlSeal,namespaceBinding.controlSeal)
const plan=prepareToolPayloadPlan({index,shards:index.shards.map(s=>JSON.parse(check(s.pin).content.toString())),productionRoots:JSON.parse(check(index.productionSource).content.toString()),namespaceRows})
const records=[],rootSummaries=[];let control
const recordSeal=await readPinnedJsonArray({source:dataset,Parser,arrayKey:'records',expectedCount:7529,onRow(value){records.push(native(value))}})
const rootSummarySeal=await readPinnedJsonArray({source:dataset,Parser,arrayKey:'rootSummaries',expectedCount:245,onRow(value){rootSummaries.push(native(value))}})
const controlSeal=await readPinnedJsonArray({source:dataset,Parser,arrayKey:'controls',expectedCount:1,onRow(value){assert.equal(control,undefined);control=native(value)}})
for(const seal of [recordSeal,rootSummarySeal,controlSeal])assert.equal(seal.complete,true)
assert.deepEqual(control,resultData.control)
const verification=verifyToolPayloadRows({plan,records,rootSummaries,statistics:control.statistics,postcheckPasses:0})
verifyToolPayloadRows({plan,records,rootSummaries,statistics:resultData.afterDatasetWrite,postcheckPasses:1})
verifyToolPayloadRows({plan,records,rootSummaries,statistics:summary.statistics,postcheckPasses:2})
assert.equal(control.statistics.originalGuardCalls,4516);assert.equal(resultData.afterDatasetWrite.originalGuardCalls,6530);assert.equal(summary.statistics.originalGuardCalls,8544)
const codePins=[sessionPin,rowVerifierPin,config.plan,config.namespacePlan,config.capture,config.tree,config.verifier,config.ports,config.parserLoader,config.projector,config.sealed,...config.parserPins]
const expectedControl={schema:'launcher-package-tool-payload-control/v1',head,actualWorkerPid:run.pid,sourceSelection:config.inputs,sourceSelectionRootCheck:config.inputRootCheck,sourcePins,session:sessionPin,rowVerifier:rowVerifierPin,codePins,nodePin,environment:environmentPin,coldLoaderContract:coldLoaderPin,coldLoaderContractEstablishedByFrozenCaller:true,limits:config.limits,maxDatasetBytes:4194304,totals:plan.totals,verification,statistics:control.statistics,rootSummaryCount:245,recordCount:7529,originalDirectoriesVerified:762,originalParentDirectoriesVerified:517,originalRootAndManifestIdentitiesVerified:245,perRootPayloadHashPasses:2,captureComplete:true,atomicSnapshot:false,contentHashed:true,manifestPayloadRehashed:true,noTotalHeapBoundClaim:true,sourcePayloadProvenanceAttested:false,sourceProjectionAdmitted:false,actualDependencyResolution:false,productionClosureAdmitted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}
assert.deepEqual(control,expectedControl);assert.deepEqual(summary.verification,verification);assert.deepEqual(summary.totals,plan.totals)
guardArtifacts();check(dataset,false);check(result);cleanGit()
// Exactly one production argument: this independent actor uses the real providers.
const independent=await runPinnedToolPayloadCapture(config)
assert.equal(independent.fixtureMode,false);assert.equal(independent.captureComplete,true);assert.equal(independent.perRootPayloadHashPasses,2);assert.equal(independent.originalDirectoriesVerified,762);assert.equal(independent.originalParentDirectoriesVerified,517);assert.equal(independent.originalRootAndManifestIdentitiesVerified,245)
assert.deepEqual(independent.totals,plan.totals);assert.equal(independent.records.length,records.length);assert.deepEqual(independent.rootSummaries,rootSummaries)
for(let index=0;index<records.length;index++)assert.deepEqual(independent.records[index],records[index],'Independent captured record differs at '+index)
verifyToolPayloadRows({plan,records:independent.records,rootSummaries:independent.rootSummaries,statistics:independent.snapshot(),postcheckPasses:0});assert.equal(independent.snapshot().originalGuardCalls,4516)
independent.guardCapturedIdentities();guardArtifacts();check(dataset,false);check(result);cleanGit()
const independentStatistics=independent.snapshot();assert.equal(independentStatistics.originalGuardCalls,6530);verifyToolPayloadRows({plan,records:independent.records,rootSummaries:independent.rootSummaries,statistics:independentStatistics,postcheckPasses:1})
const combinedPayloadHashBytes=summary.statistics.hashBytes+independentStatistics.hashBytes;assert.equal(combinedPayloadHashBytes,275909384);assert.ok(combinedPayloadHashBytes<=preflight.maxCombinedPayloadHashBytes)
const finalCombinedLogicalPortCalls=summary.statistics.portCalls+independentStatistics.portCalls+records.length;assert.ok(finalCombinedLogicalPortCalls<=preflight.maxCombinedLogicalPortCalls)
const admission=saveNew(outputs.admission,JSON.stringify({schema:'launcher-package-tool-payload-root-admission/v1',head,reader:readerPin,caller:callerPin,preflight:preflightPin,session:sessionPin,rowVerifier:rowVerifierPin,coldLoaderContract:coldLoaderPin,nodePin,workerObserved,dataset,result,recordSeal,rootSummarySeal,controlSeal,totals:plan.totals,verification,workerStatistics:summary.statistics,independentStatistics,independentAll7529RecordsAnd245SummariesMatched:true,combinedPayloadHashBytes,maxCombinedPayloadHashBytes:275909384,finalCombinedLogicalPortCalls,maxCombinedLogicalPortCalls:4000000,actualWorkerPid:run.pid,workerStatus:run.status,workerSignal:run.signal,actualCallerPid:process.pid,allInternalCapturedIdentitiesRestatted:true,candidatePendingActualCallerTerminal:true,finitePayloadObservationAccepted:false,atomicSnapshot:false,sourcePayloadProvenanceAttested:false,sourceProjectionAdmitted:false,actualDependencyResolution:false,productionClosureAdmitted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false})+'\n')
independent.guardCapturedIdentities();guardArtifacts();check(dataset,false);check(result);cleanGit()
const finalStatistics=independent.snapshot();assert.equal(finalStatistics.originalGuardCalls,8544);verifyToolPayloadRows({plan,records:independent.records,rootSummaries:independent.rootSummaries,statistics:finalStatistics,postcheckPasses:2})
assert.equal(summary.statistics.portCalls+finalStatistics.portCalls,finalCombinedLogicalPortCalls)
console.log(JSON.stringify({actualCallerPid:process.pid,actualWorkerPid:run.pid,workerObserved,admission,dataset,result,totals:plan.totals,verification,independentStatistics:finalStatistics,finalCombinedLogicalPortCalls,combinedPayloadHashBytes,allPostchecksPassed:true,allInternalCapturedIdentitiesRestatted:true,candidatePendingActualCallerTerminal:true,finitePayloadObservationAccepted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false}))
