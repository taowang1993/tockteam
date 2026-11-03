import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync, fsyncSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, posix } from 'node:path'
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

const {fchmodSync}=await import('node:fs');
guardInputs();check(nodePin,false);
const {collectDeclaredSiblingGraph}=await import(pathToFileURL(codePins[0].path).href),{createDeclaredSiblingNodePorts}=await import(pathToFileURL(codePins[1].path).href),{createCapturedReadSetVerifier}=await import(pathToFileURL(codePins[2].path).href),{reconcileDeclaredGraphReadSet}=await import(pathToFileURL(codePins[4].path).href);
guardInputs();const verifyPublic=createCapturedReadSetVerifier({rootPrefix:rootModules}),verifyGraphRow=createCapturedReadSetVerifier({rootPrefix:pnpmRoot});rootGuard(verifyPublic);
const datasetName='launcher-package-production-declared-graph-candidate-01.json';assert.throws(()=>lstatSync(join(work,datasetName)),{code:'ENOENT'});
const ports=createDeclaredSiblingNodePorts({rootPrefix:pnpmRoot}),started=new Date().toISOString();
process.stderr.write(JSON.stringify({phase:'enumerating-declared-siblings-from-all-ten-production-roots',roots:10,executionAdmitted:false})+'\n');
const graph=collectDeclaredSiblingGraph(ports,{rootPrefix:pnpmRoot,roots:seeds,maxNodes:limits.maxNodes,maxEdges:limits.maxEdges,maxEncodedBytes:limits.graphBytes}),records=graph.sourceSeal.witnesses;
const derived=reconcileDeclaredGraphReadSet({rootPrefix:pnpmRoot,seeds,nodes:graph.nodes,edges:graph.edges,records}),stats=compact(derived);
assert.equal(stats.seedCount,10);assert.equal(graph.retainedGraphJsonBytes,stats.retainedGraphJsonBytes);assert.equal(graph.sourceSeal.retainedWitnessJsonBytes,stats.retainedWitnessJsonBytes);assert.equal(graph.unresolvedEdges,stats.unresolvedEdges);assert.equal(graph.traversalComplete,stats.traversalComplete);
for(let i=0;i<10;i++){const node=graph.nodes[i],row=selection.rootEntries[i];assert.equal(node.path,row.root.path);assert.deepEqual(node.rootIdentity,row.root.identity);assert.deepEqual(node.manifest,row.manifest);assert.equal(node.declarations.name,row.name);assert.equal(node.declarations.version,row.specifier);}
for(const row of records)verifyGraphRow(row);guardInputs();rootGuard(verifyPublic);
const {witnesses:ignored,...sourceSeal}=graph.sourceSeal,control={schema:'launcher-package-production-declared-graph-control/v1',head,scope:'Read-only declared siblings from ten production roots requiring existing alias-parent chains and targets',started,finished:new Date().toISOString(),provisionalUntilObservedExternalTerminal:true,sourceSelection:selectionPin,sourceSelectionTerminalBinding:selectionBinding,sourceManifest:selection.sourceManifest,codePins,readerPins,parserPins,nodePin,limits,failurePolicy,seedPaths:seeds,rootSelectionCount:10,stats,sourceSeal,allSelectedRootAliasesAndManifestsStable:true,sourcePayloadProvenanceAttested:false,actualDependencyResolution:false,productionClosureAdmitted:false,dependencyGraphAdmitted:false,toolExecutionAdmitted:false,noPackageOwnerGoAcquisitionBuilderSigningAppNativeInstalledEffects:true,wholeGoalComplete:false};
assert.ok(Buffer.byteLength(JSON.stringify(control))+128<=limits.controlBytes);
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
function* chunks(){
 yield '{"schema":"launcher-package-production-declared-graph-candidate/v1","controls":['+JSON.stringify(control)+']';
 for(const [key,rows]of[['rootSelections',selection.rootEntries],['nodes',graph.nodes],['edges',graph.edges],['records',records]]){yield ',"'+key+'":[';for(let i=0;i<rows.length;i++){if(i)yield ',';const text=JSON.stringify(rows[i]);assert.ok(Buffer.byteLength(text)<=limits.recordBytes);yield text;}yield ']';}
 yield '}\n';
}
const dataset=streamNew(datasetName,chunks(),limits.datasetBytes),folderId=full(lstatSync(work,{bigint:true})),fd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),errors=[];
try{assert.deepEqual(full(fstatSync(fd,{bigint:true})),folderId);fsyncSync(fd);}catch(e){errors.push(e);}try{closeSync(fd);}catch(e){errors.push(e);}if(errors.length)throw new AggregateError(errors,'Output directory sync/close failed');
guardInputs();rootGuard(verifyPublic);assert.deepEqual(ports.finish(),graph.sourceSeal);check(dataset,false);
console.log(JSON.stringify({dataset,stats,controlSha256:hash(Buffer.from(JSON.stringify(control))),allSelectedRootAliasesAndManifestsStableAfterWrite:true,allRecordedSourcePostreadsPassed:true,noChildProcesses:true,actualDependencyResolution:false,productionClosureAdmitted:false,dependencyGraphAdmitted:false,toolExecutionAdmitted:false}));
