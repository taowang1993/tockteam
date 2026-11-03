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


const head="c0660a494d2f4cf8b460824b7c4b2df7f65239cb",role='js-yaml',selectionPin={"name":"launcher-package-lock-yaml-parser-selection-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-lock-yaml-parser-selection-01.json","bytes":4235,"sha256":"0551e08e5af4ce99c718bbf6c35e4cda3930c10c0e6f2763cd240f0ed2243227","identity":{"dev":"16777234","ino":"521888376","uid":"501","mode":"33152","size":"4235","mtimeNs":"1793676105090362549","ctimeNs":"1793676105090362549"}},codePins=[{"name":"launcher-package-capture-tree-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-capture-tree-01.mjs","bytes":7180,"sha256":"ff65833d3970e2cef03147e05c0aefa493000da937e637c84f060100ed34ab0d","identity":{"dev":"16777234","ino":"521833727","uid":"501","mode":"33152","size":"7180","mtimeNs":"1793630183709529755","ctimeNs":"1793630183709529755"}},{"name":"launcher-package-tree-verifier-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tree-verifier-01.mjs","bytes":14360,"sha256":"8cf7c7982d63b2bb766073691fe100750282cd1c689d5ddb8b9f177b4e99b4c2","identity":{"dev":"16777234","ino":"521812408","uid":"501","mode":"33152","size":"14360","mtimeNs":"1793616418298784799","ctimeNs":"1793616418298784799"}},{"name":"launcher-build-tree-node-ports-01.mjs","bytes":7904,"sha256":"1897c4bea813bfeb389de720cad2d87a9211d2e6192490b405f859258c02a206","identity":{"dev":"16777234","ino":"521778917","uid":"501","mode":"33152","size":"7904","mtimeNs":"1793590588486366197","ctimeNs":"1793590588486366197"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-tree-node-ports-01.mjs"}],readerPins=[{"name":"launcher-build-json-parser-loader-01.mjs","bytes":2672,"sha256":"f6b2a7ee885a343d26f8adef36fec379e18f3a78575af2303cde3bcdef8f37df","identity":{"dev":"16777234","ino":"521775008","uid":"501","mode":"33152","size":"2672","mtimeNs":"1793585294243749705","ctimeNs":"1793585294243749705"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-json-parser-loader-01.mjs"},{"name":"launcher-build-inventory-projector-01.mjs","bytes":11023,"sha256":"3ee6a4c6ba4aa8d401e2a0055513097ad487c101d7175cb7364c01390f6a13b8","identity":{"dev":"16777234","ino":"521775006","uid":"501","mode":"33152","size":"11023","mtimeNs":"1793586097442201191","ctimeNs":"1793586097442201191"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-inventory-projector-01.mjs"},{"name":"launcher-build-sealed-json-array-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-sealed-json-array-01.mjs","bytes":4997,"sha256":"36f38faab34e9933f8d2d2cc0ddc1741ff6f8c463e248ba2883c051ef3e2917b","identity":{"dev":"16777234","ino":"521784128","uid":"501","mode":"33152","size":"4997","mtimeNs":"1793593211409221673","ctimeNs":"1793593211409221673"}}],parserPins=[{"name":"package.json","bytes":551,"sha256":"fd84a394475582d3aca1da89b9d2dbb193ba7952da9f8c01a5a5474505185a29","identity":{"dev":"16777234","ino":"469489436","uid":"501","mode":"33188","size":"551","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369355473"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/package.json"},{"name":"jsonparse.js","bytes":15570,"sha256":"8fee0da896c802ccc73d8f0db740625ad0dd6b403a7bc5c86f4afdd17ba8941e","identity":{"dev":"16777234","ino":"469489439","uid":"501","mode":"33188","size":"15570","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369711973"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/jsonparse.js"}],nodePin={"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}}
function check(p,retain=true){const f=checkedFile(p.path,retain?65536:Math.max(1,p.bytes),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
const selection=JSON.parse(check(selectionPin).content.toString()),root=selection.package.path,base=selection.base.path
assert.equal(selection.schema,'launcher-package-lock-yaml-parser-selection/v1');assert.equal(selection.head,head);assert.equal(selection.libraryExecutionAdmitted,false);assert.equal(basename(root),role);assert.equal(dirname(root),base)
const limits={maxEntries:512,maxEncodedRecordsBytes:262144,maxSingleFileBytes:1048576,maxTotalPayloadHashBytes:4194304,maxDatasetBytes:327680,wallMs:90000}
assert.deepEqual(selection.proposedCaptureBounds,limits)
function guardKnown(){
 check(selectionPin);check(selection.source,false)
 for(const row of [{path:root,identity:selection.package.rootIdentity},selection.base]){const s=lstatSync(row.path,{bigint:true});assert.ok(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===501n&&(Number(s.mode)&0o022)===0);assert.equal(realpathSync(row.path),row.path);assert.deepEqual(full(s),row.identity)}
 for(const p of selection.knownFiles){assert.ok(p.path.startsWith(root+'/'));check(p)}
 for(const p of [...codePins,...readerPins,...parserPins])check(p)
 assert.deepEqual(bootstrapHelper(),helperIdentity)
}
function cleanGit(){assert.equal(git(['rev-parse','HEAD']).toString().trim(),head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0)}

const {spawnSync}=await import('node:child_process')
const workerPin={"name":"launcher-package-lock-yaml-payload-worker-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-lock-yaml-payload-worker-01.mjs","bytes":12710,"sha256":"cd720dd5b3be4360533be72f13105420a12c88e166aa96f570dda7c2a55052ef","identity":{"dev":"16777234","ino":"521888581","uid":"501","mode":"33152","size":"12710","mtimeNs":"1793676227156877526","ctimeNs":"1793676227156877526"}},callerPath=join(work,'launcher-package-lock-yaml-payload-caller-01.mjs'),cf=checkedFile(callerPath,65536)
const callerPin={name:basename(callerPath),path:callerPath,bytes:cf.bytes,sha256:cf.sha256,identity:cf.identity}
const preflightPath=join(work,'launcher-package-lock-yaml-payload-preflight-01.json'),pf=checkedFile(preflightPath,65536),preflight=JSON.parse(pf.content.toString())
const preflightPin={name:basename(preflightPath),path:preflightPath,bytes:pf.bytes,sha256:pf.sha256,identity:pf.identity}
const outputNames=['launcher-package-lock-yaml-payload-candidate-01.json','launcher-package-lock-yaml-payload-result-01.json','launcher-package-lock-yaml-payload-external-01.json','launcher-package-lock-yaml-payload-root-admission-01.json','launcher-package-lock-yaml-payload-worker-stdout-01.txt','launcher-package-lock-yaml-payload-worker-stderr-01.txt']
assert.equal(preflight.schema,'launcher-package-lock-yaml-payload-readonly-preflight/v1');assert.equal(preflight.rootAndStrongAllThreeReferenceReviewPassed,true)
assert.equal(preflight.libraryExecutionAdmitted,false);assert.equal(preflight.packageExecutionAdmitted,false);assert.equal(preflight.actualPackageOwnerGo,false)
for(const [key,value]of Object.entries({head,worker:workerPin,caller:callerPin,nodePin,selection:selectionPin,codePins,readerPins,parserPins,limits,outputNames}))assert.deepEqual(preflight[key],value,'Preflight binding differs: '+key)
function guardInputs(){guardKnown();for(const p of [workerPin,callerPin,preflightPin])check(p)}
guardInputs();cleanGit();check(nodePin,false)
for(const name of outputNames)assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
const env={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'},args=['--input-type=module'],started=new Date().toISOString()
const run=spawnSync(nodePin.path,args,{input:check(workerPin).content,cwd:repo,env,timeout:90000,maxBuffer:32768})
const stdout=run.stdout??Buffer.alloc(0),stderr=run.stderr??Buffer.alloc(0)
const stdoutFile=saveNew(outputNames[4],stdout),stderrFile=saveNew(outputNames[5],stderr)
const external=saveNew(outputNames[2],JSON.stringify({schema:'launcher-package-lock-yaml-payload-external/v1',head,worker:workerPin,caller:callerPin,preflight:preflightPin,nodePin,command:{executable:nodePin.path,args,cwd:repo,env},started,finished:new Date().toISOString(),actualWorkerPid:run.pid,status:run.status,signal:run.signal,error:run.error?String(run.error.stack??run.error):null,stdoutFile,stderrFile,libraryExecutionAdmitted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false})+'\n')
assert.equal(run.status,0,'Candidate capture failed; raw terminal retained');assert.equal(run.signal,null);assert.equal(run.error,undefined)
const text=stdout.toString();assert.ok(Buffer.from(text).equals(stdout));const lines=text.trim().split('\n');assert.equal(lines.length,1)
const summary=JSON.parse(lines[0]),dataset=summary.dataset,result=summary.result,counts=summary.counts
assert.equal(dataset.path,join(work,outputNames[0]));assert.equal(dataset.name,outputNames[0]);assert.ok(Number.isSafeInteger(dataset.bytes)&&dataset.bytes>0&&dataset.bytes<=327680)
assert.equal(result.path,join(work,outputNames[1]));assert.equal(result.name,outputNames[1]);assert.ok(result.bytes>0&&result.bytes<=65536)
check(dataset,false);const resultData=JSON.parse(check(result).content.toString())
assert.deepEqual(resultData.dataset,dataset);assert.deepEqual(resultData.counts,counts);assert.equal(resultData.head,head);assert.deepEqual(resultData.sourceSelection,selectionPin);assert.deepEqual(resultData.codePins,codePins);assert.deepEqual(resultData.nodePin,nodePin);assert.deepEqual(resultData.limits,limits)
assert.equal(resultData.snapshotComplete,true);assert.equal(resultData.allKnownAndCapturedIdentitiesStableAfterWrite,true);assert.equal(resultData.libraryExecutionAdmitted,false);assert.equal(resultData.packageExecutionAdmitted,false);assert.equal(resultData.actualPackageOwnerGo,false)
assert.equal(summary.libraryExecutionAdmitted,false);assert.equal(summary.packageExecutionAdmitted,false);assert.equal(summary.snapshotComplete,true);assert.equal(summary.allKnownAndCapturedIdentitiesStableAfterWrite,true)
assert.ok(Number.isSafeInteger(counts.entries)&&counts.entries>=1&&counts.entries<=512)
for(const key of ['files','directories','symlinks','fileBytes'])assert.ok(Number.isSafeInteger(counts[key])&&counts[key]>=0)
assert.ok(counts.directories>=1&&counts.entries===counts.files+counts.directories+counts.symlinks&&counts.fileBytes<=2097152)
assert.equal(summary.payloadHashBytes,2*counts.fileBytes);assert.equal(summary.payloadHashCalls,2*counts.files);assert.ok(summary.retainedRecordsJsonBytes<=262144);assert.match(summary.metadataSha256,/^[a-f0-9]{64}$/)
guardInputs();cleanGit()
const {loadPinnedJsonParser}=await import(pathToFileURL(readerPins[0].path).href),{readPinnedJsonArray}=await import(pathToFileURL(readerPins[2].path).href)
const {createInventoryTreeVerifier}=await import(pathToFileURL(codePins[1].path).href),{createNodeInventoryPorts}=await import(pathToFileURL(codePins[2].path).href)
guardInputs()
const Parser=loadPinnedJsonParser(),ports=createNodeInventoryPorts(base),native=value=>JSON.parse(JSON.stringify(value))
let verificationHashBytes=0,verificationHashCalls=0,latestRows
async function verifyPass(){
 const records=[],byPath=new Map();let encoded=2,control
 const recordSeal=await readPinnedJsonArray({source:dataset,Parser,arrayKey:'records',expectedCount:counts.entries,onRow(value){
  const bytes=Buffer.byteLength(JSON.stringify(value));assert.ok(bytes<=65536);encoded+=bytes+(records.length?1:0);assert.ok(encoded<=262144)
  const item=native(value);assert.deepEqual(Object.keys(item).sort(),['identity','row']);assert.deepEqual(Object.keys(item.identity).sort(),['ctimeNs','dev','ino','mode','mtimeNs','size','uid'])
  assert.ok(!byPath.has(item.row.path),'Duplicate candidate path');byPath.set(item.row.path,item);records.push(item)
 }})
 const controlSeal=await readPinnedJsonArray({source:dataset,Parser,arrayKey:'controls',expectedCount:1,onRow(value){assert.equal(control,undefined);control=native(value)}})
 assert.equal(recordSeal.complete,true);assert.equal(controlSeal.complete,true);assert.equal(encoded,summary.retainedRecordsJsonBytes)
 const counted={entries:records.length,files:0,directories:0,symlinks:0,fileBytes:0}
 for(const item of records){if(Object.hasOwn(item.row,'bytes')){counted.files++;counted.fileBytes+=item.row.bytes}else if(Object.hasOwn(item.row,'directory'))counted.directories++;else if(Object.hasOwn(item.row,'symlink'))counted.symlinks++;else assert.fail('Unknown inventory row')}
 assert.deepEqual(counted,counts)
 const expectedControl={schema:'launcher-package-lock-yaml-payload-control/v1',head,role,sourceRoot:{path:root,identity:selection.package.rootIdentity},base:selection.base,sourceSelection:selectionPin,codePins,nodePin,limits,counts,metadataSha256:summary.metadataSha256,retainedRecordsJsonBytes:encoded,payloadHashBytes:summary.payloadHashBytes,payloadHashCalls:summary.payloadHashCalls,snapshotComplete:true,rawLiteralLinksOnly:true,libraryExecutionAdmitted:false,actualPackageOwnerGo:false,packageExecutionAdmitted:false,wholeGoalComplete:false}
 assert.deepEqual(control,expectedControl)
 const verifiedPorts={
  ...ports,
  stat(path){const expected=byPath.get(path);assert.ok(expected,'Unknown captured path');const id=ports.stat(path);assert.deepEqual(id,expected.identity,'Captured source identity changed');return id},
  hashFile(path,bytes,id){assert.ok(bytes<=1048576&&verificationHashBytes+bytes<=4194304,'Independent hash byte cap exceeded');verificationHashBytes+=bytes;verificationHashCalls++;return ports.hashFile(path,bytes,id)}
 }
 const verifier=createInventoryTreeVerifier(verifiedPorts,{root:role,uid:501,expectedEntries:counts.entries,expectedFiles:counts.files,expectedDirectories:counts.directories,expectedSymlinks:counts.symlinks,expectedFileBytes:counts.fileBytes})
 for(const item of records)verifier.consume(item.row)
 const measured=verifier.finish();assert.equal(measured.metadataSha256,summary.metadataSha256);assert.equal(verifier.verifyPostRead().postReadVerified,true)
 guardInputs();check(dataset,false);check(result);cleanGit()
 latestRows=records
 return{recordSeal,controlSeal,counts,encodedRecordsBytes:encoded,metadataSha256:measured.metadataSha256,originalCapturedIdentitiesMatched:true,postReadVerified:true}
}
const first=await verifyPass(),second=await verifyPass();assert.deepEqual(second,first)
assert.equal(verificationHashBytes,2*counts.fileBytes);assert.equal(verificationHashCalls,2*counts.files)
const admission=saveNew(outputNames[3],JSON.stringify({schema:'launcher-package-lock-yaml-payload-root-admission/v1',head,provisionalUntilObservedCallerTerminal:true,worker:workerPin,caller:callerPin,preflight:preflightPin,external,dataset,result,sourceSelection:selectionPin,nodePin,codePins,readerPins,parserPins,firstIndependentRead:first,secondIndependentRead:second,verificationHashBytes,verificationHashCalls,combinedPayloadHashBytes:summary.payloadHashBytes+verificationHashBytes,combinedPayloadHashMaxBytes:8388608,rawLiteralLinksOnly:true,libraryExecutionAdmitted:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,noAcquisitionBuilderSigningAppNativeOrInstalledActions:true,wholeGoalComplete:false},null,2)+'\n')
guardInputs();check(dataset,false);check(result);cleanGit()
for(const item of latestRows){assert.deepEqual(ports.stat(item.row.path),item.identity,'Captured source changed after admission write');if(Object.hasOwn(item.row,'symlink'))assert.equal(ports.readLink(item.row.path),item.row.symlink)}
assert.deepEqual(full(lstatSync(nodePin.path,{bigint:true})),nodePin.identity)
console.log(JSON.stringify({external,admission,dataset,result,counts,sourceMetadataSha256:summary.metadataSha256,allPostchecksPassed:true,libraryExecutionAdmitted:false,packageExecutionAdmitted:false}))
