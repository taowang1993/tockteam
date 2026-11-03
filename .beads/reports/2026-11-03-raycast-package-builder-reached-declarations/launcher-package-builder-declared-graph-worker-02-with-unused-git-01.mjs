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


const {readlinkSync}=await import('node:fs')
const pnpmRoot=join(repo,'node_modules/.pnpm'),head="2d8cbed2f018d7c7575a6c4b672f61bdb4e117f7"
const codePins=[{"name":"launcher-package-declared-graph-02.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-declared-graph-02.mjs","bytes":5435,"sha256":"2d126a64af5b91452a1b800a2ce4856a205a034c4b637cf4b76dc4402e091015","identity":{"dev":"16777234","ino":"521880709","uid":"501","mode":"33152","size":"5435","mtimeNs":"1793670182128013810","ctimeNs":"1793670182128013810"}},{"name":"launcher-package-declared-graph-node-ports-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-declared-graph-node-ports-01.mjs","bytes":7833,"sha256":"c3174f608d45bed15a63f862fbde07a7e106e597648c8789e25a643ae1a7b7d5","identity":{"dev":"16777234","ino":"521876086","uid":"501","mode":"33152","size":"7833","mtimeNs":"1793667336134171807","ctimeNs":"1793667336134171807"}},{"name":"launcher-package-captured-read-set-verifier-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-captured-read-set-verifier-01.mjs","bytes":3239,"sha256":"4a73c2bd86ba8d84ac6a8907cc88126670a2a73a50727c3cb9f8a01920ed7215","identity":{"dev":"16777234","ino":"521882463","uid":"501","mode":"33152","size":"3239","mtimeNs":"1793672801621381724","ctimeNs":"1793672801621381724"}},{"name":"launcher-package-captured-identity-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-captured-identity-01.mjs","bytes":419,"sha256":"f9bc2c32c5cbe16f0aec67b69fac49a4bb773cc94a9de77ea3850235a74a9c6d","identity":{"dev":"16777234","ino":"521879293","uid":"501","mode":"33152","size":"419","mtimeNs":"1793668634695328181","ctimeNs":"1793668634695328181"}},{"name":"launcher-package-declared-graph-read-set-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-declared-graph-read-set-01.mjs","bytes":9881,"sha256":"7f2731bf0646c99c661b2452dea1d2cbe186420f950739853fa61f1f2c4f69d8","identity":{"dev":"16777234","ino":"521883338","uid":"501","mode":"33152","size":"9881","mtimeNs":"1793673525887933310","ctimeNs":"1793673525887933310"}}],controlPins=[{"name":"launcher-package-tool-root-declarations-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-root-declarations-01.json","bytes":8724,"sha256":"74076a6c145dbf0fd67f2b2beaa039b29f8d3ae8d6694abd92aa15a86253c050","identity":{"dev":"16777234","ino":"521835466","uid":"501","mode":"33152","size":"8724","mtimeNs":"1793633006342003603","ctimeNs":"1793633006342003603"}},{"name":"launcher-package-tool-direct-aliases-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-direct-aliases-01.json","bytes":13988,"sha256":"cbd02cebd60db291e0c3f161f09d3e4c4548ce1f7712f77939e8d473a98b2390","identity":{"dev":"16777234","ino":"521866651","uid":"501","mode":"33152","size":"13988","mtimeNs":"1793662014563192773","ctimeNs":"1793662014563192773"}},{"name":"launcher-package-tool-direct-manifests-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-direct-manifests-01.json","bytes":22924,"sha256":"4729fec4899eb7b7c58e300127ea3f534ff0d18b16fcdf96a8d688b0a87159bc","identity":{"dev":"16777234","ino":"521867046","uid":"501","mode":"33152","size":"22924","mtimeNs":"1793662468358800573","ctimeNs":"1793662468358800573"}}],readerPins=[{"name":"launcher-build-json-parser-loader-01.mjs","bytes":2672,"sha256":"f6b2a7ee885a343d26f8adef36fec379e18f3a78575af2303cde3bcdef8f37df","identity":{"dev":"16777234","ino":"521775008","uid":"501","mode":"33152","size":"2672","mtimeNs":"1793585294243749705","ctimeNs":"1793585294243749705"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-json-parser-loader-01.mjs"},{"name":"launcher-build-inventory-projector-01.mjs","bytes":11023,"sha256":"3ee6a4c6ba4aa8d401e2a0055513097ad487c101d7175cb7364c01390f6a13b8","identity":{"dev":"16777234","ino":"521775006","uid":"501","mode":"33152","size":"11023","mtimeNs":"1793586097442201191","ctimeNs":"1793586097442201191"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-inventory-projector-01.mjs"},{"name":"launcher-build-sealed-json-array-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-sealed-json-array-01.mjs","bytes":4997,"sha256":"36f38faab34e9933f8d2d2cc0ddc1741ff6f8c463e248ba2883c051ef3e2917b","identity":{"dev":"16777234","ino":"521784128","uid":"501","mode":"33152","size":"4997","mtimeNs":"1793593211409221673","ctimeNs":"1793593211409221673"}}],parserPins=[{"name":"package.json","bytes":551,"sha256":"fd84a394475582d3aca1da89b9d2dbb193ba7952da9f8c01a5a5474505185a29","identity":{"dev":"16777234","ino":"469489436","uid":"501","mode":"33188","size":"551","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369355473"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/package.json"},{"name":"jsonparse.js","bytes":15570,"sha256":"8fee0da896c802ccc73d8f0db740625ad0dd6b403a7bc5c86f4afdd17ba8941e","identity":{"dev":"16777234","ino":"469489439","uid":"501","mode":"33188","size":"15570","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369711973"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/jsonparse.js"}],priorResult={"name":"launcher-package-builder-declared-graph-candidate-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-builder-declared-graph-candidate-01.json","bytes":314634,"sha256":"c2f5f3bdfd0e9c620941d6386ee121008231ab154c1bc2bea5acfec7e026e42f","identity":{"dev":"16777234","ino":"521879170","uid":"501","mode":"33152","size":"314634","mtimeNs":"1793668448232422535","ctimeNs":"1793668448232422535"}},priorControlPins=[{"name":"launcher-package-builder-declared-graph-external-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-builder-declared-graph-external-01.json","bytes":3620,"sha256":"bfb9a49bc67d3bc689acd28898400b7ac070c28c4528b0a5804076f46d80c881","identity":{"dev":"16777234","ino":"521879171","uid":"501","mode":"33152","size":"3620","mtimeNs":"1793668448254186563","ctimeNs":"1793668448254186563"}},{"name":"launcher-package-builder-declared-graph-root-admission-saved-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-builder-declared-graph-root-admission-saved-01.json","bytes":7487,"sha256":"182f68a0c58a95c9ffa679ea4c80495bb90f7b06156daa87e4827637a5c77f48","identity":{"dev":"16777234","ino":"521879603","uid":"501","mode":"33152","size":"7487","mtimeNs":"1793668965563266926","ctimeNs":"1793668965563266926"}},{"name":"launcher-package-builder-declared-graph-saved-consumer-observed-terminal-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-builder-declared-graph-saved-consumer-observed-terminal-01.json","bytes":5322,"sha256":"c4c7d05cfb67ba719605032d35b4d97b238ac55190216a31fd20f930a0a39799","identity":{"dev":"16777234","ino":"521879631","uid":"501","mode":"33152","size":"5322","mtimeNs":"1793669063768162021","ctimeNs":"1793669063768162021"}}],nodePin={"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}}
function pinned(p){const f=checkedFile(p.path,65536);assert.equal(f.bytes,p.bytes);assert.equal(f.sha256,p.sha256);assert.deepEqual(f.identity,p.identity);return f}
const controls=controlPins.map(p=>({pin:p,data:JSON.parse(pinned(p).content.toString())}))
const declarations=controls[0].data,aliases=controls[1].data,direct=controls[2].data
assert.equal(declarations.schema,'launcher-package-tool-root-declarations/v1')
assert.equal(aliases.schema,'launcher-package-tool-direct-aliases/v1')
assert.equal(direct.schema,'launcher-package-tool-direct-manifests/v1')
assert.deepEqual(aliases.source,controlPins[0])
assert.equal(direct.source.sha256,controlPins[1].sha256)
const seed=declarations.declarations.find(row=>row.role==='electron-builder')
assert.ok(seed);assert.equal(seed.manifest.name,'electron-builder');assert.equal(seed.manifest.version,'26.15.3')
assert.equal(Object.keys(seed.manifest.dependencies).length,10)
const knownAliases=aliases.edges.filter(row=>row.role==='electron-builder'),knownNodes=direct.nodes.filter(row=>row.role==='electron-builder')
assert.equal(knownAliases.length,10);assert.equal(knownNodes.length,10)
const knownDirectories=[...aliases.directories.filter(row=>row.path===seed.root.path||row.path===seed.base.path),...knownNodes.map(row=>({path:row.normalizedCanonicalTarget,identity:row.targetRootIdentity}))]
assert.equal(knownDirectories.length,12)
const knownManifests=[seed.source,...knownNodes.map(row=>row.manifest)]
function trueKnownDirectory(row){
 assert.ok(row.path.startsWith(pnpmRoot+'/'))
 const stat=lstatSync(row.path,{bigint:true})
 assert.ok(stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===BigInt(process.getuid())&&(Number(stat.mode)&0o022)===0)
 assert.equal(realpathSync(row.path),row.path);assert.deepEqual(full(stat),row.identity,'Known directory drift')
}
function guardBaseline(){
 for(const row of knownDirectories)trueKnownDirectory(row)
 for(const row of knownManifests){
  const before=lstatSync(row.path,{bigint:true});assert.ok(before.isFile()&&!before.isSymbolicLink())
  assert.deepEqual(full(before),row.identity,'Known manifest drift')
  const f=checkedFile(row.path,65536);assert.equal(f.bytes,row.bytes);assert.equal(f.sha256,row.sha256,'Known manifest SHA drift');assert.deepEqual(f.identity,row.identity)
 }
 for(const row of knownAliases){
  const stat=lstatSync(row.aliasPath,{bigint:true})
  assert.ok(stat.isSymbolicLink()&&stat.uid===BigInt(process.getuid()))
  assert.deepEqual(full(stat),row.identity,'Known alias drift');assert.equal(readlinkSync(row.aliasPath),row.literalTarget,'Known alias literal drift')
 }
}
assert.equal(knownManifests.length,11)

function guardPriorFile(){
 const f=checkedFile(priorResult.path,priorResult.bytes,false)
 assert.equal(f.bytes,priorResult.bytes);assert.equal(f.sha256,priorResult.sha256);assert.deepEqual(f.identity,priorResult.identity)
}
function guardInputs(){
 assert.deepEqual(bootstrapHelper(),helperIdentity)
 for(const p of [...codePins,...controlPins,...readerPins,...parserPins,...priorControlPins])pinned(p)
 guardPriorFile()
}
guardInputs()
const {loadPinnedJsonParser}=await import(pathToFileURL(readerPins[0].path).href)
const {readPinnedJsonArray}=await import(pathToFileURL(readerPins[2].path).href)
const {createCapturedReadSetVerifier}=await import(pathToFileURL(codePins[2].path).href)
const {reconcileDeclaredGraphReadSet}=await import(pathToFileURL(codePins[4].path).href)
guardInputs()
const Parser=loadPinnedJsonParser(),verifyCapturedRow=createCapturedReadSetVerifier({rootPrefix:pnpmRoot})
const native=value=>JSON.parse(JSON.stringify(value))
async function readPriorSet(matchRecords){
 const seen=new Set(),counts={directory:0,manifest:0,alias:0,'absent-alias':0},missing=[];let encoded=2
 const seal=await readPinnedJsonArray({source:priorResult,Parser,arrayKey:'records',expectedCount:1006,onRow(row){
  const bytes=Buffer.byteLength(JSON.stringify(row));assert.ok(bytes<=65536);encoded+=bytes+(seen.size?1:0);assert.ok(encoded<=1572864)
  assert.ok(!seen.has(row.path),'Duplicate prior witness');seen.add(row.path);verifyCapturedRow(row);counts[row.kind]++
  if(row.kind==='absent-alias')missing.push(row.path)
  if(matchRecords){assert.ok(matchRecords.has(row.path),'Previously captured row was omitted');assert.deepEqual(native(row),native(matchRecords.get(row.path)),'Previously captured row was replaced')}
 }})
 assert.equal(seal.complete,true);assert.equal(seen.size,1006);assert.equal(encoded,310403)
 assert.deepEqual(counts,{directory:615,manifest:111,alias:279,'absent-alias':1})
 assert.deepEqual(missing,["/Users/taowang/projects/tockteam/node_modules/.pnpm/electron-winstaller@5.4.0_supports-color@7.2.0/node_modules/@electron/windows-sign"])
 return {seal,counts,encodedWitnessBytes:encoded}
}
function compactDerived(derived){
 const {missingAliasPaths,...stats}=derived,text=JSON.stringify(missingAliasPaths)
 return {...stats,uniqueMissingAliases:missingAliasPaths.length,missingAliasPathsBytes:Buffer.byteLength(text),missingAliasPathsSha256:hash(Buffer.from(text))}
}
const scope='Read-only single-builder reached-declaration enumeration with unresolved aliases'
const limits={maxNodes:512,maxEdges:4096,maxWitnessRows:8192,perManifestInputBytes:65536,perRecordBytes:65536,retainedGraphJsonBytes:1572864,retainedWitnessJsonBytes:1572864,controlRowBytes:65536,controlReserveBytes:1048576,selectedMetadataOutputBytes:4194304,noTotalHeapBoundClaim:true}
function saveCandidate(name,value){
 assert.ok(name==='launcher-package-builder-declared-graph-candidate-02.json')
 const text=JSON.stringify(value),bytes=Buffer.from(text);assert.ok(bytes.length<=4194304,'Candidate exceeds its selected-metadata byte bound')
 const path=join(work,name);assert.throws(()=>lstatSync(path),{code:'ENOENT'});const folder=directoryPin(work),fd=openSync(path,'wx',0o600),errors=[];let identity
 try{writeFileSync(fd,bytes);fsyncSync(fd);identity=full(fstatSync(fd,{bigint:true}))}catch(e){errors.push(e)}
 try{closeSync(fd)}catch(e){errors.push(e)}
 if(errors.length)throw new AggregateError(errors,'Candidate write/close failed')
 const saved=checkedFile(path,bytes.length,false);assert.equal(saved.bytes,bytes.length);assert.equal(saved.sha256,hash(bytes));assert.deepEqual(saved.identity,identity);assert.deepEqual(directoryPin(work),folder)
 const dfd=openSync(work,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_DIRECTORY),syncErrors=[]
 try{fsyncSync(dfd)}catch(e){syncErrors.push(e)}try{closeSync(dfd)}catch(e){syncErrors.push(e)}
 if(syncErrors.length)throw new AggregateError(syncErrors,'Candidate directory sync/close failed')
 assert.deepEqual(full(lstatSync(path,{bigint:true})),identity)
 return {name,path,bytes:saved.bytes,sha256:saved.sha256,identity}
}

guardInputs();guardBaseline()
const beforePrior=await readPriorSet()
const {collectDeclaredSiblingGraph}=await import(pathToFileURL(codePins[0].path).href)
const {createDeclaredSiblingNodePorts}=await import(pathToFileURL(codePins[1].path).href)
guardInputs()
const ports=createDeclaredSiblingNodePorts({rootPrefix:pnpmRoot}),started=new Date().toISOString()
process.stderr.write(JSON.stringify({phase:'enumerating-reached-builder-declarations-with-unresolved-aliases',seed:seed.root.path})+'\n')
const graph=collectDeclaredSiblingGraph(ports,{rootPrefix:pnpmRoot,roots:[seed.root.path],maxNodes:512,maxEdges:4096,maxEncodedBytes:1572864})
const records=graph.sourceSeal.witnesses
const derived=reconcileDeclaredGraphReadSet({rootPrefix:pnpmRoot,seed:seed.root.path,nodes:graph.nodes,edges:graph.edges,records}),stats=compactDerived(derived)
assert.equal(graph.declarationWalkComplete,stats.declarationWalkComplete);assert.equal(graph.traversalComplete,stats.traversalComplete)
assert.equal(graph.unresolvedEdges,stats.unresolvedEdges);assert.equal(graph.retainedGraphJsonBytes,stats.retainedGraphJsonBytes)
assert.equal(graph.sourceSeal.retainedWitnessJsonBytes,stats.retainedWitnessJsonBytes)
assert.ok(stats.unresolvedEdges>=1);assert.equal(stats.traversalComplete,false)
const newRows=new Map(records.map(row=>[row.path,row]))
guardInputs();guardBaseline();const afterPrior=await readPriorSet(newRows);assert.deepEqual(afterPrior,beforePrior)
const {witnesses:ignored,...sourceSeal}=graph.sourceSeal
const control={
 schema:'launcher-package-builder-reached-declarations-control/v2',head,scope,provisionalUntilObservedExternalTerminal:true,started,finished:new Date().toISOString(),
 codePins,controlPins,readerPins,parserPins,priorResult,priorControlPins,nodePin,
 seed:{root:seed.root,manifest:seed.source,name:seed.manifest.name,version:seed.manifest.version},
 limits,stats,sourceSeal,priorReadSetBefore:beforePrior,priorReadSetAfter:afterPrior,
 originalBaselineStable:true,allPriorCapturedRowsRetainedAndStable:true,actualDependencyResolution:false,dependencyGraphAdmitted:false,toolExecutionAdmitted:false,
 noPackageOwnerGoAcquisitionBuilderSigningAppNativeInstalledEffects:true,wholeGoalComplete:false
}
const controlText=JSON.stringify(control);assert.ok(Buffer.byteLength(controlText)<=65536,'Control row exceeds its bound')
const result={schema:'launcher-package-builder-reached-declarations-candidate/v2',controls:[control],nodes:graph.nodes,edges:graph.edges,records}
const resultPin=saveCandidate('launcher-package-builder-declared-graph-candidate-02.json',result)
guardInputs();guardBaseline();assert.deepEqual(ports.finish(),graph.sourceSeal)
assert.deepEqual(await readPriorSet(newRows),beforePrior)
const saved=checkedFile(resultPin.path,resultPin.bytes,false);assert.equal(saved.sha256,resultPin.sha256);assert.deepEqual(saved.identity,resultPin.identity)
process.stderr.write(JSON.stringify({phase:'reached-declarations-candidate-saved',nodes:stats.nodeCount,edges:stats.edgeCount,witnesses:stats.witnessRows,unresolvedEdges:stats.unresolvedEdges})+'\n')
console.log(JSON.stringify({result:resultPin,stats,controlSha256:hash(Buffer.from(controlText)),sourceSealed:true,allPriorCapturedRowsRetainedAndStable:true,allOriginalBaselineAndInputsStableAfterWrite:true,noChildProcesses:true,toolExecutionAdmitted:false}))
