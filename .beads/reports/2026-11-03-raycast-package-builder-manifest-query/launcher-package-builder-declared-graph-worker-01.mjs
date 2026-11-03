import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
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


const {readlinkSync}=await import('node:fs')
const pnpmRoot=join(repo,'node_modules/.pnpm'),head='0c7cd2c0134cea19066a9de3d500271fcb703b99'
const codePins=[{"name":"launcher-package-declared-graph-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-declared-graph-01.mjs","bytes":4947,"sha256":"fd931ac2721ede1dc7f8169a2e699f648c600f0b5b31c7ff19858a000dad5042","identity":{"dev":"16777234","ino":"521867193","uid":"501","mode":"33152","size":"4947","mtimeNs":"1793666680698058693","ctimeNs":"1793666680698058693"}},{"name":"launcher-package-declared-graph-node-ports-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-declared-graph-node-ports-01.mjs","bytes":7833,"sha256":"c3174f608d45bed15a63f862fbde07a7e106e597648c8789e25a643ae1a7b7d5","identity":{"dev":"16777234","ino":"521876086","uid":"501","mode":"33152","size":"7833","mtimeNs":"1793667336134171807","ctimeNs":"1793667336134171807"}}],controlPins=[{"name":"launcher-package-tool-root-declarations-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-root-declarations-01.json","bytes":8724,"sha256":"74076a6c145dbf0fd67f2b2beaa039b29f8d3ae8d6694abd92aa15a86253c050","identity":{"dev":"16777234","ino":"521835466","uid":"501","mode":"33152","size":"8724","mtimeNs":"1793633006342003603","ctimeNs":"1793633006342003603"}},{"name":"launcher-package-tool-direct-aliases-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-direct-aliases-01.json","bytes":13988,"sha256":"cbd02cebd60db291e0c3f161f09d3e4c4548ce1f7712f77939e8d473a98b2390","identity":{"dev":"16777234","ino":"521866651","uid":"501","mode":"33152","size":"13988","mtimeNs":"1793662014563192773","ctimeNs":"1793662014563192773"}},{"name":"launcher-package-tool-direct-manifests-01.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-tool-direct-manifests-01.json","bytes":22924,"sha256":"4729fec4899eb7b7c58e300127ea3f534ff0d18b16fcdf96a8d688b0a87159bc","identity":{"dev":"16777234","ino":"521867046","uid":"501","mode":"33152","size":"22924","mtimeNs":"1793662468358800573","ctimeNs":"1793662468358800573"}}]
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
function guardInputs(){assert.deepEqual(bootstrapHelper(),helperIdentity);for(const p of [...codePins,...controlPins])pinned(p)}
function saveCandidate(name,value){
 assert.ok(name==='launcher-package-builder-declared-graph-candidate-01.json')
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
const {collectDeclaredSiblingGraph}=await import(pathToFileURL(codePins[0].path).href)
const {createDeclaredSiblingNodePorts}=await import(pathToFileURL(codePins[1].path).href)
guardInputs()
const ports=createDeclaredSiblingNodePorts({rootPrefix:pnpmRoot}),started=new Date().toISOString()
process.stderr.write(JSON.stringify({phase:'reading-builder-declared-sibling-manifests',seed:seed.root.path})+'\n')
let graph,diagnostic=null
try{graph=collectDeclaredSiblingGraph(ports,{rootPrefix:pnpmRoot,roots:[seed.root.path],maxNodes:512,maxEdges:4096,maxEncodedBytes:1572864})}
catch(error){
 if(error.name!=='AssertionError'||!String(error.message).startsWith('Missing aliases are not implemented'))throw error
 diagnostic={name:error.name,message:error.message}
}
const sourceSeal=graph?.sourceSeal??ports.finish()
assert.equal(sourceSeal.complete,true);assert.ok(sourceSeal.retainedWitnessJsonBytes<=1572864)
const missingAliases=sourceSeal.witnesses.filter(row=>row.kind==='absent-alias').map(row=>row.path)
if(diagnostic)assert.equal(missingAliases.length,1);else assert.equal(missingAliases.length,0)
if(graph){assert.equal(graph.traversalComplete,true);assert.equal(graph.actualDependencyResolution,false);assert.equal(graph.dependencyGraphAdmitted,false);assert.equal(graph.toolExecutionAdmitted,false)}
guardInputs();guardBaseline()
const {sourceSeal:ignored,...graphProjection}=graph??{}
const {witnesses:records,...readSetSeal}=sourceSeal
const result={
 schema:'launcher-package-builder-declared-graph-candidate/v1',head,provisionalUntilObservedExternalTerminal:true,started,finished:new Date().toISOString(),
 scope:'One fixed builder seed; named manifests and declared sibling alias metadata only',
 sourcePins:controlPins,codePins,seed:{root:seed.root,manifest:seed.source,name:seed.manifest.name,version:seed.manifest.version},
 limits:{maxNodes:512,maxEdges:4096,perManifestInputBytes:65536,retainedGraphJsonBytes:1572864,retainedWitnessJsonBytes:1572864,controlReserveBytes:1048576,selectedMetadataOutputBytes:4194304,noTotalHeapBoundClaim:true},
 traversalComplete:!!graph,graph:graph?graphProjection:null,diagnostic,missingAliases,sourceSeal:readSetSeal,records,
 knownDirectoriesManifestsAndAliasesStable:true,actualDependencyResolution:false,dependencyGraphAdmitted:false,toolExecutionAdmitted:false,noPackageOwnerGoAcquisitionBuilderSigningAppNativeInstalledEffects:true,wholeGoalComplete:false
}
const resultPin=saveCandidate('launcher-package-builder-declared-graph-candidate-01.json',result)
guardInputs();guardBaseline();assert.deepEqual(ports.finish(),sourceSeal)
const saved=checkedFile(resultPin.path,resultPin.bytes,false);assert.equal(saved.sha256,resultPin.sha256);assert.deepEqual(saved.identity,resultPin.identity)
process.stderr.write(JSON.stringify({phase:'builder-manifest-candidate-saved',traversalComplete:result.traversalComplete,missingAliases:missingAliases.length,witnesses:sourceSeal.witnesses.length})+'\n')
console.log(JSON.stringify({result:resultPin,traversalComplete:result.traversalComplete,nodes:graph?.nodes.length??null,edges:graph?.edges.length??null,missingAliases,witnessRows:records.length,retainedWitnessJsonBytes:sourceSeal.retainedWitnessJsonBytes,retainedGraphJsonBytes:graph?.retainedGraphJsonBytes??0,sourceSealed:true,allOriginalBaselineAndInputsStableAfterWrite:true,noChildProcesses:true,toolExecutionAdmitted:false}))
