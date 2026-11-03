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

const workerPin={"name":"launcher-package-builder-declared-graph-worker-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-package-builder-declared-graph-worker-01.mjs","bytes":12761,"sha256":"da35c408e67d5f1e455ef6bf200b0ccdf56ce0b2694d89b4d051684cc3bd64e2","identity":{"dev":"16777234","ino":"521878900","uid":"501","mode":"33152","size":"12761","mtimeNs":"1793668049766608689","ctimeNs":"1793668049766608689"}},readerPins=[{"name":"launcher-build-json-parser-loader-01.mjs","bytes":2672,"sha256":"f6b2a7ee885a343d26f8adef36fec379e18f3a78575af2303cde3bcdef8f37df","identity":{"dev":"16777234","ino":"521775008","uid":"501","mode":"33152","size":"2672","mtimeNs":"1793585294243749705","ctimeNs":"1793585294243749705"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-json-parser-loader-01.mjs"},{"name":"launcher-build-inventory-projector-01.mjs","bytes":11023,"sha256":"3ee6a4c6ba4aa8d401e2a0055513097ad487c101d7175cb7364c01390f6a13b8","identity":{"dev":"16777234","ino":"521775006","uid":"501","mode":"33152","size":"11023","mtimeNs":"1793586097442201191","ctimeNs":"1793586097442201191"},"path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-inventory-projector-01.mjs"},{"name":"launcher-build-sealed-json-array-01.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-build-sealed-json-array-01.mjs","bytes":4997,"sha256":"36f38faab34e9933f8d2d2cc0ddc1741ff6f8c463e248ba2883c051ef3e2917b","identity":{"dev":"16777234","ino":"521784128","uid":"501","mode":"33152","size":"4997","mtimeNs":"1793593211409221673","ctimeNs":"1793593211409221673"}}],parserPins=[{"name":"package.json","bytes":551,"sha256":"fd84a394475582d3aca1da89b9d2dbb193ba7952da9f8c01a5a5474505185a29","identity":{"dev":"16777234","ino":"469489436","uid":"501","mode":"33188","size":"551","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369355473"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/package.json"},{"name":"jsonparse.js","bytes":15570,"sha256":"8fee0da896c802ccc73d8f0db740625ad0dd6b403a7bc5c86f4afdd17ba8941e","identity":{"dev":"16777234","ino":"469489439","uid":"501","mode":"33188","size":"15570","mtimeNs":"1753893905000000000","ctimeNs":"1792374337369711973"},"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/lib/node_modules/npm/node_modules/jsonparse/jsonparse.js"}],nodePin={"path":"/Users/taowang/projects/tockteam/.stage/node-runtime/bin/node","bytes":121911744,"sha256":"9d050fd455b56426e25d4d603c7c501cbb2630348e836cf221dcce748e90588a","identity":{"dev":"16777234","ino":"469485738","uid":"501","mode":"33261","size":"121911744","mtimeNs":"1787733929000000000","ctimeNs":"1792374337724547415"}};

const {spawnSync}=await import('node:child_process'),{posix}=await import('node:path')
const callerPath=join(work,'launcher-package-builder-declared-graph-caller-01.mjs'),callerFile=checkedFile(callerPath,65536)
const callerPin={name:basename(callerPath),path:callerPath,bytes:callerFile.bytes,sha256:callerFile.sha256,identity:callerFile.identity}
const preflightPath=join(work,'launcher-package-builder-declared-graph-read-only-preflight-01.json'),preflightFile=checkedFile(preflightPath,65536),preflight=JSON.parse(preflightFile.content.toString())
const preflightPin={name:basename(preflightPath),path:preflightPath,bytes:preflightFile.bytes,sha256:preflightFile.sha256,identity:preflightFile.identity}
assert.equal(preflight.schema,'launcher-package-builder-manifest-read-only-preflight/v1')
assert.equal(preflight.head,head);assert.equal(preflight.scope,'Read-only single-builder declared-sibling manifest query')
assert.equal(preflight.rootAndStrongAllThreeReferenceReviewPassed,true);assert.equal(preflight.packageExecutionAdmitted,false)
assert.deepEqual(preflight.caller,callerPin);assert.deepEqual(preflight.worker,workerPin);assert.deepEqual(preflight.nodePin,nodePin)
assert.deepEqual(preflight.codePins,codePins);assert.deepEqual(preflight.controlPins,controlPins);assert.deepEqual(preflight.readerPins,readerPins);assert.deepEqual(preflight.parserPins,parserPins)
function guardInputs(){assert.deepEqual(bootstrapHelper(),helperIdentity);for(const p of [callerPin,preflightPin,workerPin,...codePins,...controlPins,...readerPins,...parserPins])pinned(p)}
function cleanGit(){assert.equal(git(['rev-parse','HEAD']).toString().trim(),head);assert.equal(git(['status','--porcelain=v1','-z','--untracked-files=all']).length,0)}
guardInputs();cleanGit();guardBaseline()
const runtime=checkedFile(nodePin.path,nodePin.bytes,false);assert.equal(runtime.sha256,nodePin.sha256);assert.deepEqual(runtime.identity,nodePin.identity)
for(const name of ['launcher-package-builder-declared-graph-candidate-01.json','launcher-package-builder-declared-graph-external-01.json','launcher-package-builder-declared-graph-root-admission-01.json'])assert.throws(()=>lstatSync(join(work,name)),{code:'ENOENT'})
const worker=pinned(workerPin),env={HOME:'/Users/taowang',PATH:'/usr/bin:/bin',LANG:'C',LC_ALL:'C',NODE_DISABLE_COMPILE_CACHE:'1'},args=['--input-type=module'],started=new Date().toISOString()
const run=spawnSync(nodePin.path,args,{input:worker.content,cwd:repo,env,encoding:'utf8',timeout:90000,maxBuffer:32768})
const external=saveNew('launcher-package-builder-declared-graph-external-01.json',JSON.stringify({schema:'launcher-package-builder-declared-graph-external/v1',head,caller:callerPin,worker:workerPin,preflight:preflightPin,nodePin,command:{executable:nodePin.path,args,cwd:repo,env},childWallLimitMs:90000,stdoutStderrLimitBytes:32768,started,finished:new Date().toISOString(),actualChildPid:run.pid,status:run.status,signal:run.signal,error:run.error?String(run.error.stack??run.error):null,stdout:run.stdout,stderr:run.stderr,noPackageOrAppActions:true,provisionalUntilPostchecks:true})+'\n')
assert.equal(run.status,0,'Read-only worker failed; raw external receipt preserved');assert.equal(run.signal,null);assert.equal(run.error,undefined)
const lines=run.stdout.trim().split('\n');assert.equal(lines.length,1)
const summary=JSON.parse(lines[0]),result=summary.result
assert.equal(result.name,'launcher-package-builder-declared-graph-candidate-01.json');assert.equal(result.path,join(work,result.name))
assert.ok(Number.isSafeInteger(result.bytes)&&result.bytes>0&&result.bytes<=4194304);assert.match(result.sha256,/^[a-f0-9]{64}$/)
assert.equal(summary.sourceSealed,true);assert.equal(summary.allOriginalBaselineAndInputsStableAfterWrite,true);assert.equal(summary.noChildProcesses,true);assert.equal(summary.toolExecutionAdmitted,false)
assert.equal(typeof summary.traversalComplete,'boolean');assert.ok(Number.isSafeInteger(summary.witnessRows)&&summary.witnessRows>0&&summary.witnessRows<=8192)
assert.ok(Number.isSafeInteger(summary.retainedWitnessJsonBytes)&&summary.retainedWitnessJsonBytes>=2&&summary.retainedWitnessJsonBytes<=1572864)
assert.ok(Number.isSafeInteger(summary.retainedGraphJsonBytes)&&summary.retainedGraphJsonBytes>=0&&summary.retainedGraphJsonBytes<=1572864)
assert.ok(result.bytes-summary.retainedGraphJsonBytes-summary.retainedWitnessJsonBytes<=1048576)
guardInputs();cleanGit();guardBaseline()
const saved=checkedFile(result.path,result.bytes,false);assert.equal(saved.sha256,result.sha256);assert.deepEqual(saved.identity,result.identity)
assert.equal(Number(saved.identity.mode)&0o777,0o600)
const {loadPinnedJsonParser}=await import(pathToFileURL(readerPins[0].path).href)
const {readPinnedJsonArray}=await import(pathToFileURL(readerPins[2].path).href)
guardInputs()
const Parser=loadPinnedJsonParser()
function selected(path,allowPrefix=false){
 assert.ok(typeof path==='string'&&path.length>0&&Buffer.byteLength(path)<=4096&&!path.includes('\0')&&Buffer.from(path).toString()===path)
 assert.ok(posix.isAbsolute(path)&&posix.resolve(path)===path&&path.split('/').filter(Boolean).length<=64)
 assert.ok((allowPrefix&&path===pnpmRoot)||path.startsWith(pnpmRoot+'/'),'Witness path is outside selected prefix')
 return path
}
function verifyPhysicalRow(row){
 assert.ok(row&&typeof row==='object'&&!Array.isArray(row))
 selected(row.path,row.kind==='directory')
 if(row.kind==='directory'){
  assert.deepEqual(Object.keys(row).sort(),['identity','kind','path'])
  const s=lstatSync(row.path,{bigint:true});assert.ok(s.isDirectory()&&!s.isSymbolicLink()&&s.uid===BigInt(process.getuid())&&(Number(s.mode)&0o022)===0)
  assert.deepEqual(full(s),row.identity);assert.equal(realpathSync(row.path),row.path)
 }else if(row.kind==='manifest'){
  assert.deepEqual(Object.keys(row).sort(),['bytes','identity','kind','path','sha256'])
  assert.ok(row.path.endsWith('/package.json')&&Number.isSafeInteger(row.bytes)&&row.bytes>=0&&row.bytes<=65536);assert.match(row.sha256,/^[a-f0-9]{64}$/)
  const s=lstatSync(row.path,{bigint:true});assert.ok(s.isFile()&&!s.isSymbolicLink());assert.deepEqual(full(s),row.identity)
  const file=checkedFile(row.path,65536,false);assert.equal(file.bytes,row.bytes);assert.equal(file.sha256,row.sha256);assert.deepEqual(file.identity,row.identity)
 }else if(row.kind==='alias'){
  assert.deepEqual(Object.keys(row).sort(),['identity','kind','literalTarget','path'])
  const s=lstatSync(row.path,{bigint:true});assert.ok(s.isSymbolicLink()&&s.uid===BigInt(process.getuid())&&s.size>0n&&s.size<=4096n);assert.deepEqual(full(s),row.identity)
  const bytes=readlinkSync(row.path,{encoding:'buffer'}),literal=bytes.toString();assert.ok(bytes.length<=4096&&Buffer.from(literal).equals(bytes));assert.equal(bytes.length,Number(s.size));assert.equal(literal,row.literalTarget)
  assert.ok(literal.length>0&&!literal.includes('\0')&&!literal.includes('\\')&&!posix.isAbsolute(literal));selected(posix.resolve(posix.dirname(row.path),literal))
  assert.deepEqual(full(lstatSync(row.path,{bigint:true})),row.identity)
 }else{
  assert.equal(row.kind,'absent-alias');assert.deepEqual(Object.keys(row).sort(),['kind','path']);assert.throws(()=>lstatSync(row.path),{code:'ENOENT'})
 }
}
async function readAndVerifySet(){
 const seen=new Set(),counts={directory:0,manifest:0,alias:0,'absent-alias':0},missing=[];let encoded=2
 const seal=await readPinnedJsonArray({source:result,Parser,arrayKey:'records',expectedCount:summary.witnessRows,onRow(row){
  const bytes=Buffer.byteLength(JSON.stringify(row));assert.ok(bytes<=65536);encoded+=bytes+(seen.size?1:0);assert.ok(encoded<=1572864)
  assert.ok(!seen.has(row.path),'Duplicate witness path');seen.add(row.path);verifyPhysicalRow(row);counts[row.kind]++
  if(row.kind==='absent-alias')missing.push(row.path)
 }})
 assert.equal(seal.complete,true);assert.equal(seen.size,summary.witnessRows);assert.equal(encoded,summary.retainedWitnessJsonBytes)
 assert.deepEqual(missing,summary.missingAliases)
 if(summary.traversalComplete){assert.equal(counts.manifest,summary.nodes);assert.ok(summary.nodes>=11&&summary.nodes<=512);assert.ok(summary.edges>=10&&summary.edges<=4096);assert.equal(missing.length,0)}
 else{assert.equal(summary.nodes,null);assert.equal(summary.edges,null);assert.equal(missing.length,1)}
 return {seal,counts,encodedWitnessBytes:encoded}
}
const first=await readAndVerifySet()
guardInputs();guardBaseline();cleanGit()
const second=await readAndVerifySet()
assert.deepEqual(second,first);guardInputs();guardBaseline();cleanGit()
assert.deepEqual(full(lstatSync(nodePin.path,{bigint:true})),nodePin.identity)
const finalResult=checkedFile(result.path,result.bytes,false);assert.equal(finalResult.sha256,result.sha256);assert.deepEqual(finalResult.identity,result.identity)
const admission=saveNew('launcher-package-builder-declared-graph-root-admission-01.json',JSON.stringify({schema:'launcher-package-builder-declared-graph-root-admission/v1',head,externalTerminal:external,result,preflight:preflightPin,caller:callerPin,worker:workerPin,nodePin,readerPins,parserPins,summary,independentSavedReadSet:first,secondIndependentSavedReadSet:second,originalBaselineAndCodePinsStable:true,sourceFDPrehashSecondHashStrictParserEOFCountsAndClose:true,allRecordedPhysicalRowsStable:true,traversalComplete:summary.traversalComplete,actualDependencyResolution:false,dependencyGraphAdmitted:false,toolExecutionAdmitted:false,noPackageOwnerGoAcquisitionBuilderSigningAppNativeInstalledEffects:true,wholeGoalComplete:false})+'\n')
guardInputs();guardBaseline();cleanGit()
console.log(JSON.stringify({external,admission,result,traversalComplete:summary.traversalComplete,nodes:summary.nodes,edges:summary.edges,witnessRows:summary.witnessRows,missingAliases:summary.missingAliases,allPostchecksPassed:true,toolExecutionAdmitted:false}))
