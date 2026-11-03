import assert from 'node:assert/strict'
import { types } from 'node:util'
import { createInventoryTreeVerifier } from './launcher-package-tree-verifier-01.mjs'

const FIELDS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const ENTRIES=300000,ENCODED=4*1024*1024,NAMES=16*1024*1024,BYTES=1024**4
function integer(value,min,max,label){assert.ok(Number.isSafeInteger(value)&&value>=min&&value<=max,'Invalid '+label)}
function text(value,max,label){
 assert.ok(typeof value==='string'&&value.length>0&&Buffer.byteLength(value)<=max&&!value.includes('\0')&&Buffer.from(value).toString()===value,'Invalid '+label)
 return value
}
function captured(value){
 assert.ok(value&&typeof value==='object'&&!Array.isArray(value),'Missing source identity')
 const copy={}
 for(const key of FIELDS){const v=value[key];assert.ok(typeof v==='string'&&v.length<=64&&(key.endsWith('Ns')?/^-?(?:0|[1-9][0-9]*)$/:/^(?:0|[1-9][0-9]*)$/).test(v),'Invalid source identity');copy[key]=v}
 integer(Number(copy.uid),0,0xffffffff,'owner');integer(Number(copy.mode),0,0xffffffff,'mode');integer(Number(copy.size),0,Number.MAX_SAFE_INTEGER,'size')
 return Object.freeze(copy)
}
function sync(value){if(value&&typeof value.then==='function'){Promise.resolve(value).catch(()=>{});throw new Error('Capture ports must be synchronous')}return value}

// Read-only initial candidate capture. Ports are trusted synchronous tooling,
// not a filesystem sandbox. This collects raw literal symlink text, not target
// containment or dependency-graph authority. Callers must preflight the exact
// base/owner and separately admit every executable dependency and link edge.
// The second full-file pass and post-read checks bind original first-pass IDs.
// A complete snapshot alone NEVER admits execution.
export function captureTreeInventory(ports,options){
 assert.ok(options&&typeof options==='object')
 const root=text(options.root,1024,'root');assert.ok(!root.includes('/')&&root!=='.'&&root!=='..','Root must be one normalized component')
 const uid=options.uid,maxEntries=options.maxEntries??ENTRIES,maxEncodedBytes=options.maxEncodedBytes??ENCODED
 integer(uid,0,0xffffffff,'owner');integer(maxEntries,1,ENTRIES,'entry cap');integer(maxEncodedBytes,2,ENCODED,'encoded metadata cap')
 const io=Object.fromEntries(['stat','names','readLink','hashFile'].map(key=>{
  const fn=ports?.[key];assert.equal(typeof fn,'function','Missing source port '+key);assert.ok(!types.isAsyncFunction(fn),'Capture ports must be synchronous');return[key,fn]
 }))
 const records=[],byPath=new Map(),stack=[],counts={entries:0,files:0,directories:0,symlinks:0,fileBytes:0}
 let encoded=2,named=0,activeNames=0
 const stat=path=>captured(sync(io.stat(path)))
 function ancestors(){for(const c of stack)assert.deepEqual(stat(c.path),c.identity,'Source ancestor changed')}
 function record(row,id){
  const item=Object.freeze({row:Object.freeze(row),identity:id}),bytes=Buffer.byteLength(JSON.stringify(item))+(records.length?1:0)
  assert.ok(encoded+bytes<=maxEncodedBytes,'Encoded capture metadata exceeds its cap')
  assert.ok(!byPath.has(row.path),'Duplicate captured path')
  encoded+=bytes;records.push(item);byPath.set(row.path,item);counts.entries++
  return item
 }
 function readNames(path,countLimit,byteLimit){
  const listing=sync(io.names(path,countLimit,byteLimit))
  assert.ok(listing&&listing.complete===true&&Array.isArray(listing.names),'Directory listing lacks an EOF seal')
  assert.ok(listing.names.length<=countLimit,'Directory name count exceeds its cap')
  const names=[...listing.names].sort(),seen=new Set();let bytes=0
  for(const name of names){text(name,1024,'directory name');assert.ok(name!=='.'&&name!=='..'&&!name.includes('/')&&!seen.has(name),'Invalid or duplicate directory name');seen.add(name);bytes+=Buffer.byteLength(name)}
  assert.ok(bytes<=byteLimit,'Active directory names exceed their cap')
  return{names,bytes}
 }
 function visit(path){
  text(path,4096,'path');assert.ok(path.split('/').length<=64,'Capture depth exceeds its cap')
  assert.ok(counts.entries<maxEntries,'Capture entry count exceeds its cap');ancestors()
  const id=stat(path),mode=Number(id.mode),kind=mode&0o170000
  assert.equal(Number(id.uid),uid,'Source owner differs')
  assert.ok([0o040000,0o100000,0o120000].includes(kind)&&mode===(kind|(mode&0o777)),'Unsupported source mode or type')
  if(kind!==0o120000)assert.equal(mode&0o022,0,'Source is writable by another owner')
  if(kind===0o040000){
   const item=record({path,directory:true,mode},id)
   const {names,bytes}=readNames(path,maxEntries-1-named,NAMES-activeNames)
   named+=names.length;activeNames+=bytes;assert.deepEqual(stat(path),id,'Source directory changed');ancestors()
   stack.push({path,identity:item.identity})
   for(let i=0;i<names.length;i++){const name=names[i];names[i]=undefined;activeNames-=Buffer.byteLength(name);visit(path+'/'+name)}
   ancestors();stack.pop();assert.deepEqual(stat(path),id,'Source directory changed after traversal');counts.directories++
  }else if(kind===0o100000){
   const bytes=Number(id.size);assert.ok(counts.fileBytes+bytes<=BYTES,'Captured file bytes exceed their cap')
   // Reserve exact encoded row space before the first payload read.
   const provisional={row:{path,bytes,sha256:'0'.repeat(64),mode},identity:id}
   assert.ok(encoded+Buffer.byteLength(JSON.stringify(provisional))+(records.length?1:0)<=maxEncodedBytes,'Encoded capture metadata exceeds its cap')
   const measured=sync(io.hashFile(path,bytes,id));assert.ok(measured&&typeof measured==='object');assert.match(measured.sha256,/^[a-f0-9]{64}$/)
   assert.deepEqual(captured(measured.identity),id,'Source hash identity differs');assert.deepEqual(stat(path),id,'Source file changed');ancestors()
   record({path,bytes,sha256:measured.sha256,mode},id);counts.files++;counts.fileBytes+=bytes
  }else{
   const target=text(sync(io.readLink(path)),4096,'literal symlink');assert.deepEqual(stat(path),id,'Source link changed');ancestors()
   record({path,symlink:target,mode},id);counts.symlinks++
  }
 }
 visit(root);assert.equal(stack.length,0);assert.equal(activeNames,0);assert.equal(named,counts.entries-1)
 assert.equal(counts.entries,counts.files+counts.directories+counts.symlinks)
 const verifiedPorts={
  stat(path){const expected=byPath.get(path);assert.ok(expected,'Unknown captured path');const id=stat(path);assert.deepEqual(id,expected.identity,'First-pass source identity changed');return id},
  names:io.names,readLink:io.readLink,hashFile:io.hashFile
 }
 const verifier=createInventoryTreeVerifier(verifiedPorts,{root,uid,expectedEntries:counts.entries,expectedFiles:counts.files,expectedDirectories:counts.directories,expectedSymlinks:counts.symlinks,expectedFileBytes:counts.fileBytes})
 for(const item of records)verifier.consume(item.row)
 const measured=verifier.finish();assert.equal(verifier.verifyPostRead().postReadVerified,true)
 return Object.freeze({snapshotComplete:true,toolExecutionAdmitted:false,records:Object.freeze(records),counts:Object.freeze({...counts}),metadataSha256:measured.metadataSha256,
  retainedRecordsJsonBytes:encoded,maxEncodedBytes,noTotalHeapBoundClaim:true,rawLiteralLinksOnly:true})
}
