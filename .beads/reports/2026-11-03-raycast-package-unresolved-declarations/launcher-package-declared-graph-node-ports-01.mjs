import assert from 'node:assert/strict'
import { lstatSync, readlinkSync, realpathSync } from 'node:fs'
import { posix } from 'node:path'
import { checkedFile } from './saved-menu-snapshot-custody-prepare.mjs'

const fields=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const full=stat=>Object.fromEntries(fields.map(key=>[key,String(stat[key])]))
const clone=value=>JSON.parse(JSON.stringify(value))
const declarationKeys=['name','version','dependencies','optionalDependencies','peerDependencies','peerDependenciesMeta']

// Only named manifests and sibling alias metadata are read. This is neither
// Node resolution nor a payload inventory or an execution admission.
export function createDeclaredSiblingNodePorts({rootPrefix}) {
 const uid=BigInt(process.getuid()),witnesses=new Map(),nodes=new Set()
 const maxWitnessBytes=1572864
 let retainedWitnessJsonBytes=2,finished=false,sealed
 function selectedPath(path,allowPrefix=false) {
  assert.ok(typeof path==='string'&&path.length>0&&!path.includes('\0')&&Buffer.from(path).toString()===path&&Buffer.byteLength(path)<=4096,'Invalid source path')
  assert.ok(posix.isAbsolute(path)&&posix.resolve(path)===path&&path.split('/').filter(Boolean).length<=64,'Invalid normalized source path')
  assert.ok((allowPrefix&&path===rootPrefix)||path.startsWith(rootPrefix+'/'),'Source path is outside the selected prefix')
  return path
 }
 selectedPath(rootPrefix,true)
 assert.ok(rootPrefix.length>1&&!rootPrefix.endsWith('/'),'Invalid source prefix')
 function remember(row) {
  const old=witnesses.get(row.path)
  if(old){assert.deepEqual(row,old,'Recorded source changed');return old}
  assert.ok(witnesses.size<8192,'Read-set count exceeds its bound')
  const text=JSON.stringify(row),cost=Buffer.byteLength(text)+(witnesses.size?1:0)
  assert.ok(cost<=65536&&retainedWitnessJsonBytes+cost<=maxWitnessBytes,'Read-set encoded budget exceeded')
  const saved=clone(row)
  if(saved.identity)Object.freeze(saved.identity)
  Object.freeze(saved);witnesses.set(row.path,saved);retainedWitnessJsonBytes+=cost
  return saved
 }
 function directoryAt(path) {
  const stat=lstatSync(path,{bigint:true})
  assert.ok(stat.isDirectory()&&!stat.isSymbolicLink()&&stat.uid===uid&&(Number(stat.mode)&0o022)===0,'Expected an owned true directory')
  assert.equal(realpathSync(path),path,'Source directory is not canonical')
  return remember({kind:'directory',path,identity:full(stat)})
 }
 function directory(path) {
  selectedPath(path,true)
  directoryAt(rootPrefix)
  let current=rootPrefix
  for(const part of path.slice(rootPrefix.length).split('/').filter(Boolean)){current=posix.join(current,part);directoryAt(current)}
  return witnesses.get(path)
 }
 function packageBase(path) {
  selectedPath(path)
  const parts=path.slice(rootPrefix.length+1).split('/')
  assert.ok((parts.length===3&&!parts[2].startsWith('@'))||(parts.length===4&&parts[2].startsWith('@')),'Unsupported package-root layout')
  assert.equal(parts[1],'node_modules','Unsupported package-root layout')
  return posix.join(rootPrefix,parts[0],'node_modules')
 }
 function manifestAt(path) {
  const stat=lstatSync(path,{bigint:true})
  assert.ok(stat.isFile()&&!stat.isSymbolicLink()&&stat.uid===uid&&(Number(stat.mode)&0o022)===0,'Expected an owned regular manifest')
  assert.ok(stat.size>=0n&&stat.size<=65536n,'Manifest exceeds its input byte bound')
  const file=checkedFile(path,65536)
  assert.deepEqual(file.identity,full(stat),'Manifest changed before its read')
  return file
 }
 function aliasAt(path) {
  const before=lstatSync(path,{bigint:true})
  assert.ok(before.isSymbolicLink()&&before.uid===uid,'Expected an owned sibling symlink')
  assert.ok(before.size>0n&&before.size<=4096n,'Alias literal exceeds its byte bound')
  const bytes=readlinkSync(path,{encoding:'buffer'}),literalTarget=bytes.toString()
  assert.ok(bytes.length<=4096&&Buffer.from(literalTarget).equals(bytes)&&literalTarget.length>0&&!literalTarget.includes('\0')&&!literalTarget.includes('\\')&&!posix.isAbsolute(literalTarget),'Invalid alias literal')
  const parts=literalTarget.split('/')
  assert.ok(parts.every(part=>part.length>0),'Alias literal has empty components')
  let ordinary=false
  for(const part of parts){if(part==='.'||part==='..')assert.equal(ordinary,false,'Alias dot components must lead');else ordinary=true}
  assert.equal(bytes.length,Number(before.size),'Alias literal size changed')
  assert.deepEqual(full(lstatSync(path,{bigint:true})),full(before),'Alias changed during its read')
  return {kind:'alias',path,identity:full(before),literalTarget}
 }
 function openTraversal(){assert.equal(finished,false,'Source traversal is already sealed')}
 return {
  readNode(path) {
   openTraversal();packageBase(path)
   const root=directory(path),manifestPath=posix.join(path,'package.json'),file=manifestAt(manifestPath)
   remember({kind:'manifest',path:manifestPath,bytes:file.bytes,sha256:file.sha256,identity:file.identity})
   const text=file.content.toString()
   assert.ok(Buffer.from(text).equals(file.content),'Manifest is not valid UTF-8')
   const parsed=JSON.parse(text)
   assert.ok(parsed&&typeof parsed==='object'&&!Array.isArray(parsed),'Manifest must be a JSON object')
   const declarations={}
   for(const key of declarationKeys)if(Object.hasOwn(parsed,key))declarations[key]=parsed[key]
   const node={path,rootIdentity:clone(root.identity),manifest:{path:manifestPath,bytes:file.bytes,sha256:file.sha256,identity:clone(file.identity)},declarations}
   nodes.add(path)
   return node
  },
  readEdge(node,name,declarations) {
   openTraversal()
   assert.ok(nodes.has(node.path),'Parent node was not read')
   assert.ok(typeof name==='string'&&Buffer.byteLength(name)<=1024&&/^(?:@[A-Za-z0-9][A-Za-z0-9._-]*\/)?[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name),'Invalid dependency name')
   const base=packageBase(node.path),aliasPath=selectedPath(posix.join(base,name))
   directory(posix.dirname(aliasPath))
   let alias
   try{alias=aliasAt(aliasPath)}catch(error){
    if(error.code!=='ENOENT')throw error
    remember({kind:'absent-alias',path:aliasPath})
    return {parent:node.path,dependency:name,declarations:clone(declarations),status:'missing',alias:{path:aliasPath,absent:true}}
   }
   const target=selectedPath(posix.resolve(posix.dirname(aliasPath),alias.literalTarget))
   packageBase(target)
   remember(alias)
   const targetRoot=directory(target)
   return {parent:node.path,dependency:name,declarations:clone(declarations),status:'present',alias:{path:alias.path,identity:clone(alias.identity),literalTarget:alias.literalTarget},target:{path:target,identity:clone(targetRoot.identity)}}
  },
  finish() {
   // Repeatable postreads bind the same recorded set, without capturing new paths.
   for(const row of witnesses.values()) {
    if(row.kind==='directory') {
     const stat=lstatSync(row.path,{bigint:true})
     assert.ok(stat.isDirectory()&&!stat.isSymbolicLink());assert.deepEqual(full(stat),row.identity,'Recorded directory changed')
     assert.equal(realpathSync(row.path),row.path)
    } else if(row.kind==='manifest') {
     const file=manifestAt(row.path)
     assert.equal(file.bytes,row.bytes);assert.equal(file.sha256,row.sha256,'Recorded manifest changed');assert.deepEqual(file.identity,row.identity,'Recorded manifest identity changed')
    } else if(row.kind==='alias') {
     assert.deepEqual(aliasAt(row.path),row,'Recorded alias changed')
    } else {
     assert.equal(row.kind,'absent-alias');assert.throws(()=>lstatSync(row.path),{code:'ENOENT'},'Recorded alias absence changed')
    }
   }
   finished=true
   sealed??=Object.freeze({complete:true,scope:'recorded-directory-manifest-alias-read-set',witnesses:Object.freeze([...witnesses.values()]),retainedWitnessJsonBytes,maxWitnessBytes,noTotalHeapBoundClaim:true})
   return sealed
  },
 }
}
