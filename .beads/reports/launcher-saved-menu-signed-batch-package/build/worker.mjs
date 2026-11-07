import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {createRequire} from 'node:module'
import {dirname,join} from 'node:path'
const scope=JSON.parse(process.env.TOCKTEAM_PRIVATE_PACKAGE_SCOPE)
delete process.env.TOCKTEAM_PRIVATE_PACKAGE_SCOPE
const sha=b=>createHash('sha256').update(b).digest('hex')
const full=s=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(k=>[k,String(s[k])]))
assert.equal(process.execPath,scope.node.path);assert.equal(process.version,'v24.20.0');assert.equal(process.arch,'arm64')
assert.equal(process.env.HOME,'/Users/taowang');assert.equal(process.env.CSC_IDENTITY_AUTO_DISCOVERY,'false')
assert.equal(fs.realpathSync(scope.project),scope.project)

function readPin(pin, max = 65536) {
  assert.ok(Number.isSafeInteger(pin.bytes)&&pin.bytes>=0&&pin.bytes<=max)
  const before=fs.lstatSync(pin.path,{bigint:true})
  assert.ok(before.isFile()&&!before.isSymbolicLink()&&before.uid===BigInt(process.getuid()))
  assert.equal(fs.realpathSync(pin.path),pin.path)
  assert.deepEqual(full(before),pin.identity)
  const fd=fs.openSync(pin.path,fs.constants.O_RDONLY|fs.constants.O_NOFOLLOW|fs.constants.O_NONBLOCK)
  try {
    assert.deepEqual(full(fs.fstatSync(fd,{bigint:true})),pin.identity)
    const bytes=Buffer.alloc(pin.bytes+1)
    let offset=0
    while(offset<bytes.length){
      const size=fs.readSync(fd,bytes,offset,bytes.length-offset,null)
      if(!size)break
      offset+=size
    }
    assert.equal(offset,pin.bytes)
    const exact=bytes.subarray(0,offset)
    assert.equal(sha(exact),pin.sha256)
    assert.deepEqual(full(fs.fstatSync(fd,{bigint:true})),pin.identity)
    assert.deepEqual(full(fs.lstatSync(pin.path,{bigint:true})),pin.identity)
    return exact
  } finally { fs.closeSync(fd) }
}
const pinned=new Map(scope.workerInputPins.map(pin=>[pin.path,readPin(pin)]))
const config=JSON.parse(pinned.get(scope.config.path))
assert.equal(config.extends,null);assert.equal(config.npmRebuild,false);assert.equal(config.nodeGypRebuild,false)
assert.equal(config.forceCodeSigning,false);assert.equal(config.mac.identity,null);assert.equal(config.mac.notarize,false);assert.equal(config.publish,null)
for(const k of ['beforePack','afterPack','beforeBuild','afterSign','afterAllArtifactBuild','artifactBuildStarted','artifactBuildCompleted'])assert.equal(Object.hasOwn(config,k),false)

const clone = JSON.parse(pinned.get(scope.clone.path))
assert.equal(clone.schema,'saved-menu-product-private-app-clone/v1')
assert.equal(clone.head,scope.expectedHead)
assert.equal(clone.app,config.directories.app)
assert.equal(config.directories.buildResources,join(clone.app,'assets'))
assert.equal(clone.rows.length,237)
assert.equal(clone.rows.filter(row=>!row.directory).length,216)
const { fingerprintMacBundleFile } = await import("data:text/javascript;base64,"+pinned.get("/Users/taowang/projects/tockteam/scripts/raycast-private-bundle.mjs").toString("base64"))
const expectedPaths = new Set(clone.rows.map(row=>row.path))
function checkAppClone(when) {
  const stat=fs.lstatSync(clone.app,{bigint:true})
  assert.ok(stat.isDirectory()&&!stat.isSymbolicLink())
  assert.deepEqual(Object.fromEntries(['dev','ino','uid','mode'].map(key=>[key,Number(stat[key])])),Object.fromEntries(['dev','ino','uid','mode'].map(key=>[key,clone.appOwner[key]])))
  assert.equal(fs.realpathSync(clone.app),clone.app)
  const alias=join(clone.app,'node_modules')
  assert.equal(clone.alias.path,alias)
  assert.ok(fs.lstatSync(alias,{bigint:true}).isSymbolicLink())
  assert.equal(fs.readlinkSync(alias),clone.alias.literal)
  assert.equal(fs.realpathSync(alias),clone.alias.resolvedTarget)
  const seen = new Set()
  function visit(relative) {
    const directory=join(clone.app,relative)
    for(const name of fs.readdirSync(directory)){
      const path=relative?relative+'/'+name:name
      if(path==='node_modules')continue
      assert.ok(expectedPaths.has(path)&&!seen.has(path),'Unexpected first-party input')
      seen.add(path)
      const info=fs.lstatSync(join(clone.app,path),{bigint:true})
      assert.ok(!info.isSymbolicLink())
      if(info.isDirectory())visit(path)
    }
  }
  visit('')
  assert.deepEqual(seen,expectedPaths)
  let bytes=0
  for(const row of clone.rows){
    const path=join(clone.app,row.path), info=fs.lstatSync(path,{bigint:true})
    assert.equal(Number(info.mode),row.mode)
    if(row.directory){assert.ok(info.isDirectory());continue}
    assert.ok(info.isFile()&&info.nlink===1n&&info.size<=16n*1024n*1024n)
    assert.equal(Number(info.size),row.bytes)
    bytes+=row.bytes
    assert.ok(bytes<=128*1024*1024)
    assert.deepEqual(fingerprintMacBundleFile(path),{bytes:row.bytes,sha256:row.sha256})
  }
  console.log(JSON.stringify({phase:'private-app-input-verified',when,files:216,bytes}))
}
checkAppClone('before-builder-import')


const depScope = scope.dependencies
const dependency = JSON.parse(pinned.get(depScope.result.path))
const layout = JSON.parse(pinned.get(depScope.layout.path))
assert.equal(dependency.schema,'private-dependency-copy-result/v1')
assert.equal(dependency.privateDependencyCopyComplete,true)
assert.equal(dependency.root,depScope.root)
const dependencyRows = JSON.parse(readPin(depScope.inventory,4*1024*1024))
assert.equal(dependencyRows.schema,'private-dependency-destination-inventory/v1')
assert.equal(dependencyRows.records.length,12088)
assert.equal(dependencyRows.head,dependency.head)
const layoutRows=kind=>{
  const rows=layout.shards.filter(shard=>shard.kind===kind).flatMap(shard=>JSON.parse(pinned.get(shard.pin.path)).rows)
  const seal=layout.outputSeals[kind], wire=Buffer.from(JSON.stringify(rows))
  assert.deepEqual([rows.length,wire.length,sha(wire)],[seal.rows,seal.bytes,seal.sha256])
  return rows
}
const mounts=new Map(layoutRows('mounts').map(row=>[row.index,row.destination]))
assert.equal(mounts.size,330)
const expectedDeps = new Map([['',{kind:'d'}],['payload',{kind:'d'}]])
for(const path of layoutRows('structuralPaths')) expectedDeps.set(join('payload',path),{kind:'d'})
for(const [index,suffix,kind,identity,sha256] of dependencyRows.records) {
  assert.ok(mounts.has(index)&&(kind==='d'||kind==='f')&&identity.length===7)
  const path=join('payload',mounts.get(index),suffix)
  expectedDeps.set(path,{kind,identity,sha256})
}
for(const row of layoutRows('links')) {
  expectedDeps.set(join('payload',row.destination),{kind:'l',literal:row.literalTarget,target:join(depScope.root,'payload',row.targetDestination)})
}
const absent=layoutRows('unresolvedAliases')
assert.equal(absent.length,1)
for(const row of absent) expectedDeps.delete(join('payload',row.destination))
const identityKeys=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']

const wiring = JSON.parse(pinned.get(depScope.wiring.path))
assert.equal(wiring.schema,'private-app-dependency-wiring-result/v1')
assert.equal(wiring.privateAppDependencyWiringComplete,true)
assert.equal(wiring.dependencyRoot,depScope.root)
assert.deepEqual(wiring.dependencyRootIdentity,dependency.rootIdentity)
assert.equal(wiring.dependencyNodeModules,clone.alias.resolvedTarget)
assert.equal(wiring.directAliases.length,10)
for(const alias of wiring.directAliases) {
  const prefix=depScope.root+'/'
  assert.ok(alias.path.startsWith(prefix)&&alias.targetRoot.startsWith(prefix))
  const relative=alias.path.slice(prefix.length)
  assert.ok(!expectedDeps.has(relative))
  expectedDeps.set(relative,{kind:'l',literal:alias.literalTarget,target:alias.targetRoot,
    identity:identityKeys.map(key=>alias.identity[key])})
}

const checkDependencyTree = when => {
  assert.equal(fs.realpathSync(depScope.root),depScope.root)
  assert.deepEqual(full(fs.lstatSync(depScope.root,{bigint:true})),dependency.rootIdentity)
  assert.equal(clone.alias.resolvedTarget,join(depScope.root,'payload/node_modules'))
  assert.ok(scope.builderRoot.startsWith(clone.alias.resolvedTarget+'/.pnpm/'))
  for(const row of dependency.wiringDirectoryIdentities) {
    const path=join(depScope.root,row.path), expected=path===wiring.dependencyNodeModules?wiring.dependencyNodeModulesIdentity:row.identity
    assert.deepEqual(full(fs.lstatSync(path,{bigint:true})),expected)
  }
  const counts={directories:0,files:0,aliases:0,bytes:0}
  const seen=new Set()
  function visit(relative) {
    const expected=expectedDeps.get(relative), path=join(depScope.root,relative)
    assert.ok(expected&&!seen.has(relative),'Unexpected dependency path: '+relative)
    seen.add(relative)
    const stat=fs.lstatSync(path,{bigint:true})
    assert.equal(stat.uid,BigInt(process.getuid()))
    if(expected.identity) assert.deepEqual(identityKeys.map(key=>String(stat[key])),expected.identity)
    if(expected.kind==='d') {
      assert.ok(stat.isDirectory()&&!stat.isSymbolicLink())
      counts.directories++
      for(const name of fs.readdirSync(path).sort()) visit(relative?relative+'/'+name:name)
    } else if(expected.kind==='l') {
      assert.ok(stat.isSymbolicLink())
      assert.equal(fs.readlinkSync(path),expected.literal)
      assert.equal(fs.realpathSync(path),expected.target)
      counts.aliases++
    } else {
      assert.ok(stat.isFile()&&stat.nlink===1n)
      const checked=fingerprintMacBundleFile(path)
      assert.deepEqual(checked,{bytes:Number(stat.size),sha256:expected.sha256})
      assert.deepEqual(identityKeys.map(key=>String(fs.lstatSync(path,{bigint:true})[key])),expected.identity)
      counts.files++
      counts.bytes+=checked.bytes
    }
  }
  visit('')
  assert.equal(seen.size,expectedDeps.size)
  assert.deepEqual([counts.files,counts.aliases,counts.bytes],[10790,558,86031275])
  for(const row of absent)assert.throws(()=>fs.lstatSync(join(depScope.root,'payload',row.destination)),{code:'ENOENT'})
  assert.deepEqual(full(fs.lstatSync(depScope.root,{bigint:true})),dependency.rootIdentity)
  console.log(JSON.stringify({phase:'private-builder-dependencies-verified',when,...counts}))
}
checkDependencyTree('before-builder-import')

const req=createRequire(join(scope.project,'package.json'))
console.log(JSON.stringify({phase:'loading-private-builder',pid:process.pid,tool:scope.builderRoot}))
const {build,Platform,Arch}=req(scope.builderRoot)
console.log(JSON.stringify({phase:'private-directory-package-build',pid:process.pid}))
let artifacts
try { artifacts=await build({projectDir:scope.project,targets:Platform.MAC.createTarget(['dir'],Arch.arm64),config,publish:'never'}) }
finally { checkAppClone('after-builder-exit');checkDependencyTree('after-builder-exit') }
console.log(JSON.stringify({phase:'private-package-build-complete',artifacts,launched:false,installed:false}))
