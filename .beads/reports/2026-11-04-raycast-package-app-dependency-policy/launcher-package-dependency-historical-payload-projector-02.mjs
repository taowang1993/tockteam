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



const cfg={"scopeData":{"schema":"historical-production-payload-metadata-projection-scope/v1","task":"tockteam-qwzg.10.5.12.13","head":"f3aaa40c2023d061d2d627206286b75643b803d9","purpose":"New material source-copy prerequisite: recover exact historical per-file names, modes, identities and hashes for the84 non-YAML production roots from already sealed OWN metadata, to combine later with the separately authenticated small YAML records for85 selected production roots. No original payload producer rerun or current package-content query.","dataset":{"name":"launcher-package-production-payload-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-payload-candidate-01.json","bytes":1566084,"sha256":"b33ea223a9121f21d5c664672e8455af3f8c757a91baca7a82b656455a17a79c","identity":{"dev":"16777234","ino":"521918234","uid":"501","mode":"33152","size":"1566084","mtimeNs":"1793705399625583120","ctimeNs":"1793705399625583120"}},"expectedRecords":4514,"datasetCap":4194304,"expectedDatasetBytes":1566084,"readPasses":2,"totalDatasetBytesAcrossPasses":3132168,"sourceNativeWholeJsonOrWholeBufferForbidden":true,"normalRetainedFileCap":65536,"readerPins":[{"name":"launcher-build-json-parser-loader-01.mjs","bytes":2672,"sha256":"f6b2a7ee885a343d26f8adef36fec379e18f3a78575af2303cde3bcdef8f37df","identity":{"dev":"16777234","ino":"521775008","uid":"501","mode":"33152","size":"2672","mtimeNs":"1793585294243749705","ctimeNs":"1793585294243749705"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-json-parser-loader-01.mjs"},{"name":"launcher-build-inventory-projector-01.mjs","bytes":11023,"sha256":"3ee6a4c6ba4aa8d401e2a0055513097ad487c101d7175cb7364c01390f6a13b8","identity":{"dev":"16777234","ino":"521775006","uid":"501","mode":"33152","size":"11023","mtimeNs":"1793586097442201191","ctimeNs":"1793586097442201191"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-inventory-projector-01.mjs"},{"name":"launcher-build-sealed-json-array-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-sealed-json-array-01.mjs","bytes":4997,"sha256":"36f38faab34e9933f8d2d2cc0ddc1741ff6f8c463e248ba2883c051ef3e2917b","identity":{"dev":"16777234","ino":"521784128","uid":"501","mode":"33152","size":"4997","mtimeNs":"1793593211409221673","ctimeNs":"1793593211409221673"}}],"parserPins":[{"name":"package.json","bytes":551,"sha256":"fd84a394475582d3aca1da89b9d2dbb193ba7952da9f8c01a5a5474505185a29","identity":{"dev":"16777234","ino":"469489436","uid":"501","mode":"33188","size":"551","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369355473"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/package.json"},{"name":"jsonparse.js","bytes":15570,"sha256":"8fee0da896c802ccc73d8f0db740625ad0dd6b403a7bc5c86f4afdd17ba8941e","identity":{"dev":"16777234","ino":"469489439","uid":"501","mode":"33188","size":"15570","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369711973"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/jsonparse.js"}],"parserException":{"sourceCodeReadAndEvaluationOnlyForExistingPinnedJsonparse131":true,"packageManifestBytes":551,"parserCodeBytes":15570,"vmInitializationTimeoutMs":1000,"vmNotClaimedAsSecuritySandbox":true,"noProductOrPackageBuilderOrNativeModuleLoad":true,"explicitlySuppliedHostCapabilities":["module","Buffer"]},"reusedReader":{"name":"readPinnedJsonArray","perFileExistingModuleCapUnchanged":true,"callerDatasetCap4194304":true,"preflightShaAndFull7BeforeCallbacks":true,"secondSameFdShaAndFull7WithStrictParserEof":true,"chunkMaximum65536":true,"eachNativeCompleteRowMaximum65536":true,"expectedRows4514":true,"sourceClosedBeforeAccepted":true,"provisionalCallbacksUntilReturned":true,"transientReturnedRowsArrayPer65536ByteWrite":"The existing projector returns a transient array containing at most4514 accepted rows per chunk; a single call could contain all4514. There is no lower row-count or peak-heap claim.","selectedParserArraySlots":"The selected parser array may retain4514 sparse slots while completed row references are released; this does not imply no transient full row array."},"outputs":{"freshOwnDirectoryUnder":"/Users/taowang/Documents/Codex/2026-10-31/read/work","prefix":"launcher-package-historical-production-records-","directoryMode":"0700","fileMode":"0600","exclusive":true,"maxFileBytes":65536,"maxFiles":128,"maxTotalBytes":2097152,"streamSerializedRowsIntoBoundedShards":true,"allShardResultsProvisionalUntilSourceSuccessAndCallerAcceptance":true,"noDeletionOnFailure":true,"full7AndExactKnownNamesAroundOwnCreates":true,"maxShardBytes":32768,"noCallerAccumulatedAllRecordsArrayOrWholeDatasetText":true},"failurePolicy":{"stopSourceIOLetExistingReaderCloseFirst":true,"noOriginalSourceOrGitPostqueryAfterReadFailure":true,"saveOnlyBoundedOwnFailureMetadataIfOwnRootGuardsPass":true,"noRetryOrBaselineAdoption":true},"outsideScope":["all current package dependency directories, payloads and links","original lock, graph or forest","tool payload dataset2493329; not needed for production-first policy","current stage/resource inventory","actual package owner, acquisition, copying, build, signing, app, native, GUI, installed actions"],"readOnlySavedMetadataScopeRootApproved":true,"strongLiteralCodeReviewRequiredBeforeEvaluation":true,"newCurrentPackageSourceIoGo":false,"actualPackageOwnerGo":false,"packageExecutionAdmitted":false,"wholeInventoryAdmitted":false,"sourcePayloadProvenanceAttested":false,"sourceProjectionAdmitted":false,"physicalClosureAdmitted":false,"destinationInventoryAdmitted":false,"copyEligible":false,"wholeGoalComplete":false,"reviewCorrection":{"materialClaimCodeMismatchCaughtBeforeAnyEvaluation":true,"previousClaim":"No all4514records array","correctedClaim":"No caller accumulation; transient library per-chunk array may contain all4514 accepted rows","existingReaderProjectorAndCapsUnchanged":true,"noOriginalDatasetReadBeforeCorrection":true,"notATestRed":true}},"nodeIdentity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}},scope=cfg.scopeData;
const runtimePin=()=>{assert.equal(realpathSync(process.execPath),process.execPath);assert.deepEqual(full(lstatSync(process.execPath,{bigint:true})),cfg.nodeIdentity)};
function environment(){assert.deepEqual(Object.keys(process.env).sort(),['HOME','PATH','LANG','LC_ALL','NODE_DISABLE_COMPILE_CACHE','__CF_USER_TEXT_ENCODING'].sort());assert.equal(process.env.HOME,'/Users/taowang');assert.equal(process.env.PATH,'/usr/bin:/bin');assert.equal(process.env.LANG,'C');assert.equal(process.env.LC_ALL,'C');assert.equal(process.env.NODE_DISABLE_COMPILE_CACHE,'1');assert.equal(process.env.__CF_USER_TEXT_ENCODING,'0x1F5:0x0:0x52')}
function check(p,retain=false){assert.ok(p.bytes>0&&p.bytes<=65536);const f=checkedFile(p.path,65536,retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
runtimePin();environment();assert.equal(scope.dataset.bytes,1566084);assert.ok(scope.dataset.bytes<=4194304);assert.equal(scope.expectedRecords,4514);assert.equal(scope.actualPackageOwnerGo,false);assert.equal(scope.newCurrentPackageSourceIoGo,false);
assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);
for(const p of scope.readerPins)check(p);const loaderPin=scope.readerPins.find(p=>p.name==='launcher-build-json-parser-loader-01.mjs'),readerPin=scope.readerPins.find(p=>p.name==='launcher-build-sealed-json-array-01.mjs');
assert.ok(loaderPin&&readerPin);const {loadPinnedJsonParser}=await import(pathToFileURL(loaderPin.path).href),{readPinnedJsonArray}=await import(pathToFileURL(readerPin.path).href);for(const p of scope.readerPins)check(p);
const {mkdtempSync}=await import('node:fs'),workPin=directoryPin(work),root=mkdtempSync(join(work,scope.outputs.prefix));assert.equal(dirname(root),work);assert.equal(realpathSync(root),root);
let rootIdentity=full(lstatSync(root,{bigint:true}));assert.equal(Number(rootIdentity.mode)&0o777,0o700);assert.equal(rootIdentity.uid,String(process.getuid()));assert.deepEqual(readdirSync(root),[]);assert.deepEqual(directoryPin(work),workPin);
const files=[],knownNames=new Set();let outputBytes=0,rows=0,firstRecordIndex=0,currentRows=0,serializedRows='',terminal=false;const shardPins=[];
function ownGuard(){assert.deepEqual(directoryPin(work),workPin);assert.equal(realpathSync(root),root);assert.deepEqual(full(lstatSync(root,{bigint:true})),rootIdentity);assert.deepEqual(readdirSync(root).sort(),[...knownNames].sort())}
function saveMetadata(name,body,maxBytes=65536){const data=Buffer.from(body);assert.ok(data.length<=maxBytes&&maxBytes<=65536);assert.ok(outputBytes+data.length<=2097152);assert.ok(files.length<128);assert.ok(name&&!name.includes('/')&&!knownNames.has(name));ownGuard();const path=join(root,name);assert.throws(()=>lstatSync(path),{code:'ENOENT'});
 const fd=openSync(path,constants.O_WRONLY|constants.O_CREAT|constants.O_EXCL|constants.O_NOFOLLOW,0o600),errors=[];let identity;
 try{writeFileSync(fd,data);fsyncSync(fd);identity=full(fstatSync(fd,{bigint:true}));assert.equal(identity.size,String(data.length));assert.equal(Number(identity.mode)&0o777,0o600)}catch(error){errors.push(error)}
 try{closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length===1)throw errors[0];if(errors.length>1)throw new AggregateError(errors,'Own metadata create/close failed');
 const next=full(lstatSync(root,{bigint:true}));for(const key of ['dev','ino','uid','mode'])assert.equal(next[key],rootIdentity[key]);rootIdentity=next;knownNames.add(name);
 const f=checkedFile(path,65536,false);assert.equal(f.bytes,data.length);assert.equal(f.sha256,hash(data));assert.deepEqual(f.identity,identity);const pin={name,path,bytes:f.bytes,sha256:f.sha256,identity:f.identity};files.push(pin);outputBytes+=data.length;ownGuard();return pin;}
const shardText=(serialized=serializedRows,count=currentRows)=>JSON.stringify({schema:'historical-production-record-shard/v1',sourceSha256:scope.dataset.sha256,firstRecordIndex,recordCount:count}).slice(0,-1)+',"records":['+serialized+'],"provisionalUntilCallerAcceptance":true}\n';
function flush(){if(!currentRows)return;const body=shardText();assert.ok(Buffer.byteLength(body)<=32768);const pin=saveMetadata('records-'+String(shardPins.length).padStart(3,'0')+'.json',body,32768);shardPins.push({...pin,firstRecordIndex,recordCount:currentRows});firstRecordIndex+=currentRows;currentRows=0;serializedRows=''}
function record(row){assert.equal(terminal,false);assert.ok(row&&typeof row==='object'&&!Array.isArray(row));const encoded=JSON.stringify(row);assert.ok(Buffer.byteLength(encoded)<=65536);const next=serializedRows+(currentRows?',':'')+encoded;
 if(Buffer.byteLength(shardText(next,currentRows+1))>32768){flush();assert.ok(Buffer.byteLength(shardText(encoded,1))<=32768);serializedRows=encoded;currentRows=1}else{serializedRows=next;currentRows++}
 rows++;assert.ok(rows<=4514);}
let result=null,error=null;
try{const Parser=loadPinnedJsonParser();result=await readPinnedJsonArray({source:scope.dataset,Parser,arrayKey:'records',expectedCount:4514,onRow:record});terminal=true;assert.equal(result.complete,true);assert.equal(result.rows,4514);assert.equal(result.bytes,scope.dataset.bytes);assert.equal(result.sha256,scope.dataset.sha256);assert.equal(rows,4514);flush();assert.equal(firstRecordIndex,4514);runtimePin();environment();for(const p of scope.readerPins)check(p);assert.equal(git(['rev-parse','HEAD']).toString().trim(),scope.head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);ownGuard();}
catch(caught){terminal=true;error={name:String(caught?.name??'Error'),message:String(caught?.message??caught).slice(0,4096),stack:String(caught?.stack??'').slice(0,8192)}}
const raw=saveMetadata('result.json',JSON.stringify({schema:'historical-production-record-projection/v1',head:scope.head,root,rootIdentityBeforeOwnResultCreate:rootIdentity,dataset:scope.dataset,readerPins:scope.readerPins,parserPins:scope.parserPins,result,error,recordsSeen:rows,recordsFlushed:firstRecordIndex,shards:shardPins,sourceNativeWholeJsonOrWholeBufferUsed:false,callerDidNotAccumulateWholeRecordsArray:true,libraryReturnedRowsArrayMaximum4514PerChunk:true,selectedParserSparseSlotsMayReach4514:true,noLowerRowRetentionOrPeakHeapClaim:true,callerDatasetCap:4194304,normalRetainedFileCap:65536,sourceDatasetPasses:error?null:2,expectedDatasetPassesOnSuccess:2,expectedDatasetBytesAcrossPasses:3132168,partialSourceBytesUnknownOnFailure:!!error,projectedMetadataOnly:true,allProjectedRowsProvisionalUntilCallerAcceptance:true,currentPackageDependencyTreeOrPayloadQueried:false,onlyPreviouslyPinnedJsonParserCodeReadException:true,originalProducerReplayed:false,currentPackageSourceIoGo:false,wholeInventoryAdmitted:false,sourcePayloadProvenanceAttested:false,sourceProjectionAdmitted:false,physicalClosureAdmitted:false,destinationInventoryAdmitted:false,copyEligible:false,packageExecutionAdmitted:false,actualPackageOwnerGo:false,wholeGoalComplete:false})+'\n');ownGuard();
const fd=openSync(root,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[];try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),rootIdentity);fsyncSync(fd)}catch(caught){errors.push(caught)}try{closeSync(fd)}catch(caught){errors.push(caught)}if(errors.length)throw new AggregateError(errors,'Own metadata root sync/close failed');ownGuard();
console.log(JSON.stringify({raw,root,rootIdentityObservedAfterOwnResultCreate:rootIdentity,files:files.length,outputBytes,recordsSeen:rows,recordsFlushed:firstRecordIndex,success:!error}));if(error)process.exitCode=1;
