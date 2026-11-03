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


const head='6385062c90a356a82617998a5a6c05e8a22553be',selectionPin={"name":"launcher-package-production-root-selection-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-root-selection-01.json","bytes":18251,"sha256":"25de893309b8d4e4ef15e9e9c92f958e46f6f6f7309c215cf450fb2e8aa77f7f","identity":{"dev":"16777234","ino":"521898431","uid":"501","mode":"33152","size":"18251","mtimeNs":"1793682444095638379","ctimeNs":"1793682444095638379"}},selectionBinding={"name":"launcher-package-production-root-selection-terminal-binding-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-root-selection-terminal-binding-01.json","bytes":4395,"sha256":"633b06796444cf3e1fda629fd0f31bae0dd8789e9ac1c4d63bb7d46dc3a44277","identity":{"dev":"16777234","ino":"521898452","uid":"501","mode":"33152","size":"4395","mtimeNs":"1793682492494513740","ctimeNs":"1793682492494513740"}},codePins=[{"name":"launcher-package-declared-graph-03.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-declared-graph-03.mjs","bytes":5927,"sha256":"cac301fc1403956166672cf353f7677a37e87c0f9d2d2dbf305cb0f72a01495a","identity":{"dev":"16777234","ino":"521891576","uid":"501","mode":"33152","size":"5927","mtimeNs":"1793681329850144132","ctimeNs":"1793681329850144132"}},{"name":"launcher-package-declared-graph-node-ports-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-declared-graph-node-ports-01.mjs","bytes":7833,"sha256":"c3174f608d45bed15a63f862fbde07a7e106e597648c8789e25a643ae1a7b7d5","identity":{"dev":"16777234","ino":"521876086","uid":"501","mode":"33152","size":"7833","mtimeNs":"1793667336134171807","ctimeNs":"1793667336134171807"}},{"name":"launcher-package-captured-read-set-verifier-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-captured-read-set-verifier-01.mjs","bytes":3239,"sha256":"4a73c2bd86ba8d84ac6a8907cc88126670a2a73a50727c3cb9f8a01920ed7215","identity":{"dev":"16777234","ino":"521882463","uid":"501","mode":"33152","size":"3239","mtimeNs":"1793672801621381724","ctimeNs":"1793672801621381724"}},{"name":"launcher-package-captured-identity-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-captured-identity-01.mjs","bytes":419,"sha256":"f9bc2c32c5cbe16f0aec67b69fac49a4bb773cc94a9de77ea3850235a74a9c6d","identity":{"dev":"16777234","ino":"521879293","uid":"501","mode":"33152","size":"419","mtimeNs":"1793668634695328181","ctimeNs":"1793668634695328181"}},{"name":"launcher-package-declared-graph-read-set-02.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-declared-graph-read-set-02.mjs","bytes":10359,"sha256":"2696dd1e093d3bff6b6c8675f2b14fb891fd89dd7e1aeda98dfbd64ef685b6e7","identity":{"dev":"16777234","ino":"521896669","uid":"501","mode":"33152","size":"10359","mtimeNs":"1793681329853787977","ctimeNs":"1793681329853787977"}}],readerPins=[{"name":"launcher-build-json-parser-loader-01.mjs","bytes":2672,"sha256":"f6b2a7ee885a343d26f8adef36fec379e18f3a78575af2303cde3bcdef8f37df","identity":{"dev":"16777234","ino":"521775008","uid":"501","mode":"33152","size":"2672","mtimeNs":"1793585294243749705","ctimeNs":"1793585294243749705"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-json-parser-loader-01.mjs"},{"name":"launcher-build-inventory-projector-01.mjs","bytes":11023,"sha256":"3ee6a4c6ba4aa8d401e2a0055513097ad487c101d7175cb7364c01390f6a13b8","identity":{"dev":"16777234","ino":"521775006","uid":"501","mode":"33152","size":"11023","mtimeNs":"1793586097442201191","ctimeNs":"1793586097442201191"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-inventory-projector-01.mjs"},{"name":"launcher-build-sealed-json-array-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-sealed-json-array-01.mjs","bytes":4997,"sha256":"36f38faab34e9933f8d2d2cc0ddc1741ff6f8c463e248ba2883c051ef3e2917b","identity":{"dev":"16777234","ino":"521784128","uid":"501","mode":"33152","size":"4997","mtimeNs":"1793593211409221673","ctimeNs":"1793593211409221673"}}],parserPins=[{"name":"package.json","bytes":551,"sha256":"fd84a394475582d3aca1da89b9d2dbb193ba7952da9f8c01a5a5474505185a29","identity":{"dev":"16777234","ino":"469489436","uid":"501","mode":"33188","size":"551","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369355473"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/package.json"},{"name":"jsonparse.js","bytes":15570,"sha256":"8fee0da896c802ccc73d8f0db740625ad0dd6b403a7bc5c86f4afdd17ba8941e","identity":{"dev":"16777234","ino":"469489439","uid":"501","mode":"33188","size":"15570","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369711973"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/jsonparse.js"}],nodePin={"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}};
function check(p,retain=true){const f=checkedFile(p.path,retain?65536:Math.max(1,p.bytes),retain);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f;}
const selection=JSON.parse(check(selectionPin).content.toString()),binding=JSON.parse(check(selectionBinding).content.toString());
assert.equal(selection.schema,'launcher-package-production-root-selection/v1');assert.equal(selection.head,head);assert.equal(selection.rootCount,10);assert.equal(selection.rootEntries.length,10);assert.equal(selection.allSourceNamesSpecifiersAndTargetManifestVersionsMatch,true);assert.equal(selection.productionClosureAdmitted,false);assert.equal(binding.readerTerminalStatus,0);assert.equal(binding.actualToolExitStatus,0);assert.deepEqual(binding.output,selectionPin);
const rootModules=selection.publicNodeModulesDirectory.path,pnpmRoot=selection.originalPnpmPrefix.path,seeds=selection.rootEntries.map(row=>row.root.path);
assert.equal(rootModules,join(repo,'node_modules'));assert.equal(pnpmRoot,join(rootModules,'.pnpm'));assert.equal(new Set(seeds).size,10);
const limits={maxNodes:512,maxEdges:4096,maxWitnessRows:8192,manifestBytes:65536,recordBytes:65536,graphBytes:1572864,witnessBytes:1572864,controlBytes:65536,datasetBytes:4194304,wallMs:90000};
const failurePolicy={"absentAliasLeaf":"record-only-beneath-existing-canonical-parent-chain","missingAliasParent":"abort-without-candidate","missingAliasTarget":"abort-without-candidate","unsupportedFilesystemShape":"abort-without-candidate","absentParentWitnessSupport":false};
function guardInputs(){for(const p of [selectionPin,selectionBinding,selection.sourceManifest,...codePins,...readerPins,...parserPins])check(p);assert.deepEqual(full(lstatSync(nodePin.path,{bigint:true})),nodePin.identity);assert.deepEqual(bootstrapHelper(),helperIdentity);}
function rootGuard(verifyPublicRow){
 const source=JSON.parse(check(selection.sourceManifest).content.toString());assert.deepEqual(Object.keys(source.dependencies).sort(),selection.rootEntries.map(row=>row.name));
 verifyPublicRow({kind:'directory',...selection.publicNodeModulesDirectory});verifyPublicRow({kind:'directory',...selection.originalPnpmPrefix});
 for(const row of selection.rootEntries){
  assert.equal(row.specifier,source.dependencies[row.name]);assert.equal(row.alias.path,join(rootModules,row.name));
  verifyPublicRow({kind:'alias',...row.alias});verifyPublicRow({kind:'directory',...row.root});verifyPublicRow({kind:'manifest',...row.manifest});
  assert.equal(realpathSync(row.alias.path),row.root.path);const pkg=JSON.parse(check(row.manifest).content.toString());assert.equal(pkg.name,row.name);assert.equal(pkg.version,row.specifier);
 }
}
function compact(derived){const {missingAliasPaths,...stats}=derived,text=JSON.stringify(missingAliasPaths);return{...stats,uniqueMissingAliases:missingAliasPaths.length,missingAliasPathsBytes:Buffer.byteLength(text),missingAliasPathsSha256:hash(Buffer.from(text))};}

const workerPin={"name":"launcher-package-production-declared-graph-worker-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-production-declared-graph-worker-01.mjs","bytes":18413,"sha256":"b9560f4e29888691797de54cef1bce7b9af6c34bd9cd2d9f0bd14e3e162b31e0","identity":{"dev":"16777234","ino":"521898536","uid":"501","mode":"33152","size":"18413","mtimeNs":"1793683446433673310","ctimeNs":"1793683446433673310"}},callerPath=join(work,'launcher-package-production-declared-graph-caller-01.mjs'),cf=checkedFile(callerPath,65536),callerPin={name:basename(callerPath),path:callerPath,bytes:cf.bytes,sha256:cf.sha256,identity:cf.identity};
const preflightPath=join(work,'launcher-package-production-declared-graph-preflight-01.json'),pf=checkedFile(preflightPath,65536),preflightPin={name:basename(preflightPath),path:preflightPath,bytes:pf.bytes,sha256:pf.sha256,identity:pf.identity},preflight=JSON.parse(pf.content.toString());
const outputNames=['launcher-package-production-declared-graph-candidate-01.json','launcher-package-production-declared-graph-external-01.json','launcher-package-production-declared-graph-root-admission-01.json','launcher-package-production-declared-graph-worker-stdout-01.txt','launcher-package-production-declared-graph-worker-stderr-01.txt'];
assert.equal(preflight.schema,'launcher-package-production-declared-graph-preflight/v1');assert.equal(preflight.rootAndStrongAllThreeReferenceReviewPassed,true);assert.equal(preflight.oneReadOnlyForestQueryGo,true);assert.equal(preflight.packageExecutionAdmitted,false);assert.equal(preflight.actualPackageOwnerGo,false);
for(const [key,value]of Object.entries({head,worker:workerPin,caller:callerPin,selection:selectionPin,selectionBinding,codePins,readerPins,parserPins,nodePin,limits,failurePolicy,outputNames}))assert.deepEqual(preflight[key],value,'Preflight binding differs: '+key);
function cleanGit(){assert.equal(git(['rev-parse','HEAD']).toString().trim(),head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0);}
function allInputs(){guardInputs();for(const p of [workerPin,callerPin,preflightPin])check(p);}
allInputs();cleanGit();check(nodePin,false);for(const name of outputNames)assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'});
const {createCapturedReadSetVerifier}=await import(pathToFileURL(codePins[2].path).href),{reconcileDeclaredGraphReadSet}=await import(pathToFileURL(codePins[4].path).href);
const verifyPublic=createCapturedReadSetVerifier({rootPrefix:rootModules}),verifyRow=createCapturedReadSetVerifier({rootPrefix:pnpmRoot});allInputs();rootGuard(verifyPublic);
const {spawnSync}=await import('node:child_process'),env={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'},args=['--input-type=module'],started=new Date().toISOString();
const run=spawnSync(nodePin.path,args,{input:check(workerPin).content,cwd:repo,env,timeout:limits.wallMs,maxBuffer:32768});
const stdout=run.stdout??Buffer.alloc(0),stderr=run.stderr??Buffer.alloc(0),stdoutFile=saveNew(outputNames[3],stdout),stderrFile=saveNew(outputNames[4],stderr);
const external=saveNew(outputNames[1],JSON.stringify({schema:'launcher-package-production-declared-graph-external/v1',head,worker:workerPin,caller:callerPin,preflight:preflightPin,selection:selectionPin,selectionBinding,nodePin,command:{executable:nodePin.path,args,cwd:repo,env},started,finished:new Date().toISOString(),actualWorkerPid:run.pid,status:run.status,signal:run.signal,error:run.error?String(run.error.stack??run.error):null,stdoutFile,stderrFile,productionClosureAdmitted:false,packageExecutionAdmitted:false})+'\n');
assert.equal(run.status,0,'Production metadata query failed; preserve outputs and do not replay');assert.equal(run.signal,null);assert.equal(run.error,undefined);
const lines=stdout.toString().trim().split('\n');assert.equal(lines.length,1);assert.ok(Buffer.from(stdout.toString()).equals(stdout));const summary=JSON.parse(lines[0]),dataset=summary.dataset,stats=summary.stats;
assert.equal(dataset.name,outputNames[0]);assert.equal(dataset.path,join(work,outputNames[0]));assert.ok(Number.isSafeInteger(dataset.bytes)&&dataset.bytes>0&&dataset.bytes<=limits.datasetBytes);check(dataset,false);
assert.equal(stats.seedCount,10);assert.ok(Number.isSafeInteger(stats.nodeCount)&&stats.nodeCount>=10&&stats.nodeCount<=limits.maxNodes);assert.ok(Number.isSafeInteger(stats.edgeCount)&&stats.edgeCount>=0&&stats.edgeCount<=limits.maxEdges);assert.ok(Number.isSafeInteger(stats.witnessRows)&&stats.witnessRows>=1&&stats.witnessRows<=limits.maxWitnessRows);
for(const key of ['allSelectedRootAliasesAndManifestsStableAfterWrite','allRecordedSourcePostreadsPassed','noChildProcesses'])assert.equal(summary[key],true);
for(const key of ['actualDependencyResolution','productionClosureAdmitted','dependencyGraphAdmitted','toolExecutionAdmitted'])assert.equal(summary[key],false);
allInputs();rootGuard(verifyPublic);cleanGit();
const {loadPinnedJsonParser}=await import(pathToFileURL(readerPins[0].path).href),{readPinnedJsonArray}=await import(pathToFileURL(readerPins[2].path).href);allInputs();const Parser=loadPinnedJsonParser(),native=x=>JSON.parse(JSON.stringify(x));
let latestRecords;
async function verifyPass(){
 const arrays={rootSelections:[],nodes:[],edges:[],records:[],controls:[]},seals={},bounds={rootSelections:65536,nodes:limits.graphBytes,edges:limits.graphBytes,records:limits.witnessBytes,controls:limits.controlBytes},counts={rootSelections:10,nodes:stats.nodeCount,edges:stats.edgeCount,records:stats.witnessRows,controls:1};
 for(const key of ['rootSelections','nodes','edges','records','controls']){
  let encoded=2;
  seals[key]=await readPinnedJsonArray({source:dataset,Parser,arrayKey:key,expectedCount:counts[key],onRow(value){
   const text=JSON.stringify(value),bytes=Buffer.byteLength(text);assert.ok(bytes<=limits.recordBytes);encoded+=bytes+(arrays[key].length?1:0);assert.ok(encoded<=bounds[key]+2);const row=native(value);arrays[key].push(row);if(key==='records')verifyRow(row);
  }});
  assert.equal(seals[key].complete,true);
 }
 assert.deepEqual(arrays.rootSelections,selection.rootEntries);const control=arrays.controls[0];
 assert.equal(control.schema,'launcher-package-production-declared-graph-control/v1');assert.equal(control.head,head);assert.equal(control.rootSelectionCount,10);assert.deepEqual(control.seedPaths,seeds);
 for(const [key,value]of Object.entries({sourceSelection:selectionPin,sourceSelectionTerminalBinding:selectionBinding,sourceManifest:selection.sourceManifest,codePins,readerPins,parserPins,nodePin,limits,failurePolicy}))assert.deepEqual(control[key],value);
 for(const key of ['allSelectedRootAliasesAndManifestsStable','noPackageOwnerGoAcquisitionBuilderSigningAppNativeInstalledEffects'])assert.equal(control[key],true);
 for(const key of ['sourcePayloadProvenanceAttested','actualDependencyResolution','productionClosureAdmitted','dependencyGraphAdmitted','toolExecutionAdmitted','wholeGoalComplete'])assert.equal(control[key],false);
 assert.match(control.started,/^\d{4}-/);assert.match(control.finished,/^\d{4}-/);assert.equal(control.provisionalUntilObservedExternalTerminal,true);assert.equal(hash(Buffer.from(JSON.stringify(control))),summary.controlSha256);
 const keys=['name','version','dependencies','optionalDependencies','peerDependencies','peerDependenciesMeta'];
 for(const node of arrays.nodes){
  const f=check(node.manifest),text=f.content.toString();assert.ok(Buffer.from(text).equals(f.content));const pkg=JSON.parse(text),decl={};for(const key of keys)if(Object.hasOwn(pkg,key))decl[key]=pkg[key];assert.deepEqual(node.declarations,decl,'Graph declaration differs from actual authenticated manifest body');
 }
 for(let i=0;i<10;i++){const n=arrays.nodes[i],r=selection.rootEntries[i];assert.equal(n.path,r.root.path);assert.deepEqual(n.rootIdentity,r.root.identity);assert.deepEqual(n.manifest,r.manifest);assert.equal(n.declarations.name,r.name);assert.equal(n.declarations.version,r.specifier);}
 const derived=reconcileDeclaredGraphReadSet({rootPrefix:pnpmRoot,seeds,nodes:arrays.nodes,edges:arrays.edges,records:arrays.records}),calculated=compact(derived);assert.deepEqual(calculated,stats);assert.deepEqual(control.stats,stats);assert.equal(control.sourceSeal.complete,true);assert.equal(control.sourceSeal.retainedWitnessJsonBytes,stats.retainedWitnessJsonBytes);assert.equal(control.sourceSeal.maxWitnessBytes,limits.witnessBytes);
 allInputs();rootGuard(verifyPublic);check(dataset,false);cleanGit();latestRecords=arrays.records;
 return{seals,stats:calculated,actualManifestDeclarationsMatched:arrays.nodes.length,allCapturedRowsPhysicallyVerified:true,allRootSelectionsExactlyMatched:true};
}
const first=await verifyPass(),second=await verifyPass(),third=await verifyPass();assert.deepEqual(second,first);assert.deepEqual(third,first);
const admission=saveNew(outputNames[2],JSON.stringify({schema:'launcher-package-production-declared-graph-root-admission/v1',head,provisionalUntilObservedCallerTerminal:true,worker:workerPin,caller:callerPin,preflight:preflightPin,selection:selectionPin,selectionBinding,external,dataset,firstIndependentRead:first,secondIndependentRead:second,thirdIndependentRead:third,allActualManifestDeclarationsAndCompleteGraphWitnessSetsMatched:true,rootCount:10,declarationWalkComplete:true,actualDependencyResolution:false,productionClosureAdmitted:false,dependencyGraphAdmitted:false,toolExecutionAdmitted:false,noPackageOwnerGoAcquisitionBuilderSigningAppNativeInstalledEffects:true,wholeGoalComplete:false},null,2)+'\n');
allInputs();rootGuard(verifyPublic);check(dataset,false);check(admission);for(const row of latestRecords)verifyRow(row);cleanGit();
console.log(JSON.stringify({external,admission,dataset,stats,rootCount:10,allPostchecksPassed:true,actualDependencyResolution:false,productionClosureAdmitted:false,dependencyGraphAdmitted:false,toolExecutionAdmitted:false}));
