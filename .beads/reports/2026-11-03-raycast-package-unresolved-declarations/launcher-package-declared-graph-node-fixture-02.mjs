import assert from 'node:assert/strict'
import { createDeclaredSiblingNodePorts } from './launcher-package-declared-graph-node-ports-01.mjs'
import { lstatSync, mkdirSync, mkdtempSync, chmodSync, readlinkSync, readdirSync, realpathSync, rmdirSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { tmpdir } from 'node:os'

const full = stat => Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(key => [key,String(stat[key])]))
const fixed = identity => Object.fromEntries(['dev','ino','uid','mode'].map(key => [key,identity[key]]))
const parentLiteral = '../../leaf@1.0.0/node_modules/leaf'
const leafLiteral = '../../parent@1.0.0/node_modules/parent'

export function createDeclaredGraphNodeFixture(variant = 'ordinary') {
  assert.ok(['ordinary','cycle','missing','outside','oversize','symlink-manifest','mixed'].includes(variant))
  const created = [], directories = [], leaves = [], children = new Map(), pins = new Map(), linkTargets = new Map()
  const fixtureRoot = mkdtempSync(join(realpathSync(tmpdir()), 'launcher-declared-node-fixture-'))
  const rootEntry = { path:fixtureRoot, kind:'directory' }
  created.push(rootEntry); directories.push(rootEntry); children.set(fixtureRoot,new Set())
  let active = true
  pins.set(fixtureRoot, full(lstatSync(fixtureRoot, { bigint:true })))

  function refreshPins() {
    for (const entry of created) {
      const actual=full(lstatSync(entry.path,{bigint:true})),old=pins.get(entry.path)
      if(old&&entry.kind!=='directory')assert.deepEqual(actual,old,'Fixture leaf changed outside its setup helper')
      if(old&&entry.kind==='directory')for(const key of ['dev','ino','uid','mode'])assert.equal(actual[key],old[key],'Fixture directory identity changed during setup')
      pins.set(entry.path,actual)
    }
  }
  function addChild(parent,path){children.get(parent).add(basename(path))}
  function trackDirectory(path){
    mkdirSync(path,{mode:0o700})
    const entry={path,kind:'directory'};created.push(entry);directories.push(entry);children.set(path,new Set())
    addChild(dirname(path),path);refreshPins();return path
  }
  function trackFile(path,bytes){
    writeFileSync(path,bytes,{flag:'wx',mode:0o600})
    const entry={path,kind:'file'};created.push(entry);leaves.push(entry);addChild(dirname(path),path);refreshPins();return path
  }
  function trackLink(path,target){
    symlinkSync(target,path)
    const entry={path,kind:'symlink'};created.push(entry);leaves.push(entry);linkTargets.set(path,target);addChild(dirname(path),path);refreshPins();return path
  }
  function verifyAll(){
    for(const entry of created){
      const stat=lstatSync(entry.path,{bigint:true});assert.deepEqual(full(stat),pins.get(entry.path),'Fixture path changed; preserving it')
      if(entry.kind==='directory'){
        assert.ok(stat.isDirectory()&&!stat.isSymbolicLink());assert.equal(realpathSync(entry.path),entry.path)
        assert.deepEqual(readdirSync(entry.path).sort(),[...children.get(entry.path)].sort())
      }else if(entry.kind==='file')assert.ok(stat.isFile()&&!stat.isSymbolicLink())
      else{assert.ok(stat.isSymbolicLink());assert.equal(readlinkSync(entry.path),linkTargets.get(entry.path))}
    }
  }
    const rootPrefix=trackDirectory(join(trackDirectory(join(fixtureRoot,'node_modules')),'.pnpm'))
  const parentPackage=trackDirectory(join(rootPrefix,'parent@1.0.0'))
  const parentModules=trackDirectory(join(parentPackage,'node_modules'))
  const parentRoot=trackDirectory(join(parentModules,'parent'))
  const leafPackage=trackDirectory(join(rootPrefix,'leaf@1.0.0'))
  const leafModules=trackDirectory(join(leafPackage,'node_modules'))
  const leafRoot=trackDirectory(join(leafModules,'leaf'))
  const parentAliasPath=join(parentModules,'leaf'),leafAliasPath=join(leafModules,'parent')
  const parentManifest=join(parentRoot,'package.json'),leafManifest=join(leafRoot,'package.json')
  const parentDeclarations={name:'parent',version:'1.0.0',dependencies:variant==='mixed'?{'a-missing':'1','leaf':'1.0.0'}:{leaf:'1.0.0'}}
  const leafDeclarations={name:'leaf',version:'1.0.0',...(variant==='cycle'?{dependencies:{parent:'1.0.0'}}:{})}
  let parentBytes=Buffer.from(JSON.stringify(parentDeclarations))
  const leafBytes=Buffer.from(JSON.stringify(leafDeclarations))
  if(variant==='oversize')parentBytes=Buffer.alloc(65537,0x78)
  if(variant==='symlink-manifest')trackLink(parentManifest,'missing-parent-manifest-target')
  else trackFile(parentManifest,parentBytes)
  trackFile(leafManifest,leafBytes)
  if(variant!=='missing')trackLink(parentAliasPath,variant==='outside'?'../../../outside-target':parentLiteral)
  if(variant==='cycle')trackLink(leafAliasPath,leafLiteral)
  const ports=createDeclaredSiblingNodePorts({rootPrefix})

  function identity(path){const selected=pins.get(path);assert.ok(selected,'Path is not owned by this fixture');return {...selected}}
  function assertPinned(path){assert.deepEqual(full(lstatSync(path,{bigint:true})),pins.get(path),'Fixture path changed before mutation')}
  function mutateParentManifest(){
    assert.ok(variant!=='symlink-manifest'&&variant!=='oversize')
    assertPinned(parentManifest);assert.ok(lstatSync(parentManifest,{bigint:true}).isFile())
    const parentId=pins.get(parentRoot);assertPinned(parentRoot)
    const changed=Buffer.from(JSON.stringify({name:'parent',version:'1.0.0',dependencies:{leaf:'2.0.0'}}))
    writeFileSync(parentManifest,changed)
    pins.set(parentManifest,full(lstatSync(parentManifest,{bigint:true})))
    assert.deepEqual(full(lstatSync(parentRoot,{bigint:true})),parentId)
  }
  function mutateParentAliasLiteral(){
    assert.ok(variant!=='missing')
    assertPinned(parentAliasPath);assert.equal(readlinkSync(parentAliasPath),linkTargets.get(parentAliasPath))
    const parentId=pins.get(parentModules);assert.deepEqual(full(lstatSync(parentModules,{bigint:true})),parentId)
    unlinkSync(parentAliasPath)
    const changed='../../leaf@1.0.0/node_modules/leaf/changed'
    symlinkSync(changed,parentAliasPath);linkTargets.set(parentAliasPath,changed)
    pins.set(parentAliasPath,full(lstatSync(parentAliasPath,{bigint:true})))
    pins.set(parentModules,full(lstatSync(parentModules,{bigint:true})))
    assert.deepEqual(fixed(full(lstatSync(parentModules,{bigint:true}))),fixed(parentId))
    assert.deepEqual(readdirSync(parentModules).sort(),[...children.get(parentModules)].sort())
  }
  function mutateParentDirectoryMode(){
    assertPinned(parentRoot)
    const before=pins.get(parentRoot);assert.equal(Number(before.mode)&0o777,0o700)
    chmodSync(parentRoot,0o750)
    pins.set(parentRoot,full(lstatSync(parentRoot,{bigint:true})))
    assert.equal(Number(pins.get(parentRoot).mode)&0o777,0o750)
  }
  function cleanup(){
    if(!active)return
    verifyAll()
    for(const entry of leaves){
      const parent=dirname(entry.path)
      assert.deepEqual(full(lstatSync(parent,{bigint:true})),pins.get(parent))
      assert.deepEqual(readdirSync(parent).sort(),[...children.get(parent)].sort())
      assert.deepEqual(full(lstatSync(entry.path,{bigint:true})),pins.get(entry.path))
      if(entry.kind==='symlink')assert.equal(readlinkSync(entry.path),linkTargets.get(entry.path))
      unlinkSync(entry.path);children.get(parent).delete(basename(entry.path))
      assert.deepEqual(readdirSync(parent).sort(),[...children.get(parent)].sort())
      pins.set(parent,full(lstatSync(parent,{bigint:true})))
    }
    for(const entry of [...directories].reverse()){
      assert.deepEqual(full(lstatSync(entry.path,{bigint:true})),pins.get(entry.path))
      assert.deepEqual(readdirSync(entry.path).sort(),[...children.get(entry.path)].sort())
      assert.equal(children.get(entry.path).size,0)
      rmdirSync(entry.path)
      const parent=dirname(entry.path)
      if(children.has(parent)){
        children.get(parent).delete(basename(entry.path))
        assert.deepEqual(readdirSync(parent).sort(),[...children.get(parent)].sort())
        pins.set(parent,full(lstatSync(parent,{bigint:true})))
      }
    }
    assert.throws(()=>lstatSync(fixtureRoot),{code:'ENOENT'});active=false
  }

  return {
    variant,rootPrefix,parentRoot,leafRoot,parentPackage,parentModules,leafPackage,leafModules,
    parentManifest,leafManifest,parentAliasPath,leafAliasPath,parentBytes,leafBytes,
    parentLiteral,leafLiteral,ports,identity,cleanup,mutateParentManifest,mutateParentAliasLiteral,mutateParentDirectoryMode,
  }
}
