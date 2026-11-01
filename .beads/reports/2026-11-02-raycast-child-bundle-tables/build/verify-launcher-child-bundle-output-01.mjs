import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { closeSync, constants, fstatSync, lstatSync, openSync, readSync, readdirSync, realpathSync, fsyncSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
const repo = '/Users/taowang/projects/tockteam', work = '/Users/taowang/Documents/Codex/2026-10-31/read/work'
assert.equal(process.argv.length, 2)
assert.equal(process.argv[1], join(work, 'verify-launcher-child-bundle-output-01.mjs'))
assert.equal(process.execPath, join(repo, '.stage/node-runtime/bin/node'))
assert.equal(process.version, 'v24.20.0'); assert.equal(process.versions.modules, '137')
assert.equal(process.versions.v8, '13.6.233.17-node.53'); assert.deepEqual(process.execArgv, [])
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

import { opendirSync } from 'node:fs'
const resultPin={"name":"result.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-02.noindex/result.json","bytes":22207,"sha256":"4060d79633eb9bd08158bec8e72d39282370b5be5616a36e7a698215dceffea6","identity":{"dev":"16777234","ino":"521758252","uid":"501","mode":"33152","size":"22207","mtimeNs":"1793575340254390833","ctimeNs":"1793575340254390833"}}
const configPin={"name":"launcher-table-child-build-config-02.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-config-02.json","bytes":15233,"sha256":"50550cffc6b95f594600a593cb295198685c6c5fe45f8d5721d571fc0215b910","identity":{"dev":"16777234","ino":"521756992","uid":"501","mode":"33152","size":"15233","mtimeNs":"1793575254685899835","ctimeNs":"1793575254685899835"}}
const driverPin={"name":"launcher-table-child-build-driver-05.mjs","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-driver-05.mjs","bytes":33117,"sha256":"45d760e083d601ad12da451d844b0fc19b4d3653c36831b1bb358d0de41e9103","identity":{"dev":"16777234","ino":"521757002","uid":"501","mode":"33152","size":"33117","mtimeNs":"1793575265526649148","ctimeNs":"1793575265526649148"}}
const rootGoPin={"name":"launcher-table-child-build-root-go-05.json","path":"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-root-go-05.json","bytes":5361,"sha256":"abd12f6fbdf8779c17e2e30c7b6c2aff50b13d27f627a2429b152945a5de4c43","identity":{"dev":"16777234","ino":"521757090","uid":"501","mode":"33152","size":"5361","mtimeNs":"1793575335468464946","ctimeNs":"1793575335468464946"}}
const nativeHistory={"environmentRefusal04":{"chunk_id":"c0e15e","wall_time_seconds":0.000006334,"exit_code":1,"original_token_count":344,"output":"node:internal/modules/run_main:107\n    triggerUncaughtException(\n    ^\n\nAssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:\n+ actual - expected\n... Skipped lines\n\n  {\n    ESBUILD_MAX_BUFFER: '65536',\n    ESBUILD_WORKER_THREADS: '0',\n    HOME: '/Users/taowang',\n    LANG: 'C',\n...\n    TMPDIR: '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-01.noindex/tmp',\n+   __CF_USER_TEXT_ENCODING: '0x1F5:0x0:0x52'\n  }\n\n    at file:///Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-driver-04.mjs:80:8 {\n  generatedMessage: true,\n  code: 'ERR_ASSERTION',\n  actual: {\n    HOME: '/Users/taowang',\n    PATH: '/usr/bin:/bin',\n    LANG: 'C',\n    LC_ALL: 'C',\n    NODE_DISABLE_COMPILE_CACHE: '1',\n    ESBUILD_WORKER_THREADS: '0',\n    ESBUILD_MAX_BUFFER: '65536',\n    TMPDIR: '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-01.noindex/tmp',\n    __CF_USER_TEXT_ENCODING: '0x1F5:0x0:0x52'\n  },\n  expected: {\n    HOME: '/Users/taowang',\n    PATH: '/usr/bin:/bin',\n    LANG: 'C',\n    LC_ALL: 'C',\n    NODE_DISABLE_COMPILE_CACHE: '1',\n    ESBUILD_WORKER_THREADS: '0',\n    ESBUILD_MAX_BUFFER: '65536',\n    TMPDIR: '/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-01.noindex/tmp'\n  },\n  operator: 'deepStrictEqual',\n  diff: 'simple'\n}\n\nNode.js v24.20.0\n"},"environmentProbe05":{"chunk_id":"a0b0de","wall_time_seconds":0.000006709,"exit_code":0,"original_token_count":69,"output":"{\"metadataEnvironmentProbe\":true,\"exactEnvironmentMatched\":true,\"keys\":[\"ESBUILD_MAX_BUFFER\",\"ESBUILD_WORKER_THREADS\",\"HOME\",\"LANG\",\"LC_ALL\",\"NODE_DISABLE_COMPILE_CACHE\",\"PATH\",\"TMPDIR\",\"__CF_USER_TEXT_ENCODING\"],\"compilerOrBuilderImported\":false,\"profileRootCreated\":false}\n"},"staticBuild05":{"chunk_id":"35793d","wall_time_seconds":1.899214542,"exit_code":0,"original_token_count":309,"output":"{\"phase\":\"built\",\"id\":\"google-translate\",\"beforeBytes\":425603,\"afterBytes\":423777,\"savedBytes\":1826}\n{\"phase\":\"built\",\"id\":\"kaomoji-search\",\"beforeBytes\":339801,\"afterBytes\":337975,\"savedBytes\":1826}\n{\"phase\":\"built\",\"id\":\"can-i-use\",\"beforeBytes\":267237,\"afterBytes\":265331,\"savedBytes\":1906}\n{\"complete\":true,\"result\":{\"name\":\"result.json\",\"path\":\"/Users/taowang/Documents/Codex/2026-10-31/read/work/launcher-table-child-build-02.noindex/result.json\",\"bytes\":22207,\"sha256\":\"4060d79633eb9bd08158bec8e72d39282370b5be5616a36e7a698215dceffea6\",\"identity\":{\"dev\":\"16777234\",\"ino\":\"521758252\",\"uid\":\"501\",\"mode\":\"33152\",\"size\":\"22207\",\"mtimeNs\":\"1793575340254390833\",\"ctimeNs\":\"1793575340254390833\"}},\"bundles\":[{\"id\":\"google-translate\",\"before\":425603,\"after\":423777,\"saved\":1826},{\"id\":\"kaomoji-search\",\"before\":339801,\"after\":337975,\"saved\":1826},{\"id\":\"can-i-use\",\"before\":267237,\"after\":265331,\"saved\":1906}],\"lifecycle\":{\"compilerSpawnCalls\":1,\"nativeAddonAttempts\":0,\"compilerClosed\":true,\"compilerStreamsClosed\":true,\"groupEmptyBeforeRetirement\":true,\"compilerRetired\":true,\"pendingBuildSettled\":true,\"temporaryDirectoryRemoved\":true,\"wrappersRestored\":true,\"signalListenersRemoved\":true},\"failures\":[],\"profileRootCreated\":true}\n"}}
function verify(pin,retain=false,max=pin.bytes){
 const f=checkedFile(pin.path,max,retain)
 assert.equal(f.bytes,pin.bytes);assert.equal(f.sha256,pin.sha256);assert.deepEqual(f.identity,pin.identity)
 return f
}
const result=JSON.parse(verify(resultPin,true,65536).content.toString('utf8'))
const config=JSON.parse(verify(configPin,true,65536).content.toString('utf8'))
verify(driverPin);verify(rootGoPin)
assert.equal(result.complete,true);assert.equal(result.failures.length,0)
assert.equal(result.head,config.head);assert.deepEqual(result.configPin,configPin)
assert.deepEqual(directoryPin(result.root.path,true),result.root)
assert.deepEqual(directoryPin(result.outputs.path,true),result.outputs)
assert.throws(()=>lstatSync(join(result.root.path,'tmp')),{code:'ENOENT'})
function names(path,max){
 const directory=opendirSync(path,{bufferSize:1}),list=[],errors=[]
 try{for(;;){const entry=directory.readSync();if(entry===null)break;assert.ok(list.length<max);assert.ok(!entry.isSymbolicLink());list.push(entry.name)}}catch(error){errors.push(error)}
 try{directory.closeSync()}catch(error){errors.push(error)}
 if(errors.length===1)throw errors[0]
 if(errors.length>1)throw new AggregateError(errors,'Directory read and close failed',{cause:errors[0]})
 return list.sort()
}
const expectedRootNames=['packages','result.json',...result.bundles.flatMap(row=>['build-'+row.id+'.json',row.id+'.diff'])].sort()
assert.deepEqual(names(result.root.path,8),expectedRootNames)
assert.deepEqual(names(result.outputs.path,3),config.baseline.map(row=>row.directory).sort())
const registry=JSON.parse(verify(config.registry,true,65536).content.toString('utf8'))
assert.deepEqual(directoryPin(config.registryRoot.path,true),config.registryRoot)
const sources=[]
for(const part of registry.source.parts){
 const value=JSON.parse(verify(part,true,65536).content.toString('utf8'))
 assert.equal(value.head,config.head);assert.equal(value.firstIndex,sources.length);sources.push(...value.rows)
}
assert.equal(sources.length,793);assert.equal(sources.reduce((sum,row)=>sum+row.bytes,0),18013760)
const inputPins=[...sources,...registry.artifacts,registry.runtime,...registry.esbuild.toolchain]
for(const pin of inputPins)verify(pin)
const expectedSizes=[['google-translate',425603,423777,1826],['kaomoji-search',339801,337975,1826],['can-i-use',267237,265331,1906]]
assert.deepEqual(result.bundles.map(row=>[row.id,row.beforeChildBytes,row.afterChildBytes,row.savedBytes]),expectedSizes)
const metadataLeaves=[],deltaRows=[]
for(const old of config.baseline){
 assert.deepEqual(directoryPin(old.path),old.pin)
 assert.deepEqual(names(old.path,5),old.files.map(row=>row.name).sort())
 for(const pin of old.files)verify(pin)
 const row=result.bundles.find(row=>row.id===old.id)
 assert.deepEqual(directoryPin(row.path,true),row.directory)
 assert.deepEqual(names(row.path,5),row.files.map(file=>file.name).sort())
 for(const pin of row.files)verify(pin)
 const child=row.files.find(file=>file.name==='child.mjs')
 const build=row.files.find(file=>file.name==='build.json')
 assert.deepEqual(JSON.parse(verify(build,true,65536).content.toString('utf8')),row.identity)
 assert.equal(child.sha256,row.identity.childSha256);assert.equal(child.bytes,row.afterChildBytes)
 assert.equal(row.savedBytes,row.beforeChildBytes-row.afterChildBytes)
 assert.equal(row.admissionPassed,true)
 const changed=Object.keys(old.identity).filter(key=>old.identity[key]!==row.identity[key]).sort()
 assert.deepEqual(changed,['childSha256','metadataSha256'])
 for(const before of old.files.filter(file=>!['child.mjs','build.json'].includes(file.name))){
  const after=row.files.find(file=>file.name===before.name)
  assert.equal(after.bytes,before.bytes);assert.equal(after.sha256,before.sha256)
 }
 assert.deepEqual(row.scan.tables,[])
 if(row.id!=='can-i-use')assert.deepEqual(row.scan.settingDeclarations,[
  'LAUNCHER_COMMAND_SHORTCUT_SETTING','LAUNCHER_EXTENSION_APPEARANCES_SETTING','LAUNCHER_SHOW_INSTALLED_COMMANDS_SETTING'])
 const text=verify(row.diff,true,65536).content.toString('utf8')
 const lines=text.split('\n')
 assert.equal(lines.filter(line=>line.startsWith('+')&&!line.startsWith('+++')).length,0)
 const deleted=lines.filter(line=>line.startsWith('-')&&!line.startsWith('---'))
 const deletedBytes=deleted.reduce((sum,line)=>sum+Buffer.byteLength(line.slice(1)+'\n'),0)
 assert.equal(deletedBytes,row.savedBytes)
 const path=join(result.root.path,'build-'+row.id+'.json'),saved=checkedFile(path,65536)
 const original={...row};delete original.diff
 assert.deepEqual(JSON.parse(saved.content.toString('utf8')),original)
 metadataLeaves.push({path,bytes:saved.bytes,sha256:saved.sha256,identity:saved.identity})
 deltaRows.push({id:row.id,before:row.beforeChildBytes,after:row.afterChildBytes,saved:row.savedBytes,
  diffDeletedLines:deleted.length,diffDeletedBytes:deletedBytes,diffAddedLines:0})
}
assert.equal(deltaRows.reduce((sum,row)=>sum+row.saved,0),5558)
for(const key of ['compilerClosed','compilerStreamsClosed','groupEmptyBeforeRetirement','compilerRetired',
 'pendingBuildSettled','temporaryDirectoryRemoved','wrappersRestored','signalListenersRemoved'])assert.equal(result.lifecycle[key],true)
assert.equal(result.lifecycle.compilerSpawnCalls,1);assert.equal(result.lifecycle.nativeAddonAttempts,0)
assert.deepEqual(result.actor.exit,{code:0,signal:null});assert.deepEqual(result.actor.close,{code:0,signal:null})
assert.equal(result.actor.closed,true);assert.equal(result.actor.retired,true)
assert.equal(result.actor.stderrBytes,0);assert.equal(result.actor.protocolBytes,5151);assert.equal(result.actor.errors.length,0)
assert.ok(Object.values(result.actor.streamsClosed).every(Boolean))
assert.equal(result.tarCalls.length,3);assert.ok(result.tarCalls.every(row=>row.synchronousCompletion===true))
assert.equal(result.checks.length,12)
const git=(args,max=65536)=>execFileSync('/usr/bin/git',args,{cwd:repo,maxBuffer:max,timeout:10000})
assert.equal(git(['rev-parse','HEAD']).toString().trim(),config.head)
assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).length,0)
const sourceCommitFiles=[
 ['src/launcher-command-shortcuts.ts',6054,'74ae5986fab81250076ac05dec34fdafcd1539d91bf3d018863ed3ae6d91273c'],
 ['src/launcher-extension-appearances.ts',3973,'82a2a908d225abd04df149c755a577565477b9bc5c704a06d91bb2dc13cea3b9'],
 ['tests/launcher-settings-key-bundle.test.ts',2468,'816a1daa7975358b485f5ed6af3459c176792c2e547f686ec3db6f2c65c352e7'],
]
for(const[path,bytes,sha256]of sourceCommitFiles){
 const live=checkedFile(join(repo,path),65536),blob=git(['show',config.head+':'+path])
 assert.equal(live.bytes,bytes);assert.equal(live.sha256,sha256);assert.equal(blob.length,bytes);assert.equal(hash(blob),sha256)
}
verify(resultPin);verify(configPin);verify(driverPin)
assert.deepEqual(directoryPin(result.root.path,true),result.root)
assert.equal(git(['status','--porcelain=v1','--untracked-files=all']).length,0)
const history=saveNew('launcher-table-child-build-actual-history-01.json',JSON.stringify({schemaVersion:1,
 originalNativeToolReturns:nativeHistory,interpretation:{actualStaticBuilds:3,successfulStaticProfiles:1,
 earlierEnvironmentRefusalSpentNoBuild:true,oldInvocationNotReplayed:true,
 allActualInvocationsTerminal:true,noRetiredActorQueriesPerformedByThisVerifier:true}},null,2)+'\n')
const proof=saveNew('launcher-table-child-build-independent-output-check-01.json',JSON.stringify({schemaVersion:1,
 resultPin,configPin,driverPin,rootGoPin,head:config.head,root:result.root,
 sourcePinsVerified:sources.length,sourceBytes:registry.source.bytes,totalInputPinsVerified:inputPins.length,
 baselineFilesVerified:15,livePackageFilesVerified:15,sourceCommitFilesByteEqualGit:true,
 directoryEntrySetsMatched:true,onlyExpectedRootLeavesPresent:true,metadataLeaves,deltaRows,totalSavedBytes:5558,
 actualLifecycleDataConsistent:true,originalNativeApiHistory:history,
 noRetiredActorQueries:true,noCompilerOrBuilderOrExtensionImport:true,
 metadataOnly:true,fullGoalComplete:false},null,2)+'\n')
console.log(JSON.stringify({proof,history,actualStaticBuilds:3,totalSavedBytes:5558,head:config.head,workingTreeClean:true}))
