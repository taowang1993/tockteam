import assert from 'node:assert/strict'
import nodeFs from 'node:fs'
import { createHash } from 'node:crypto'
import { isAbsolute, resolve } from 'node:path'
import { types } from 'node:util'
import { createInventoryArrayProjector } from './launcher-build-inventory-projector-tuples-01.mjs'

const FIELDS=['dev','ino','uid','mode','size','mtimeNs','ctimeNs']
const full=stat=>Object.fromEntries(FIELDS.map(key=>[key,String(stat[key])]))
const hash=()=>createHash('sha256')
function integer(value,low,high,label){
 assert.ok(Number.isSafeInteger(value)&&value>=low&&value<=high,label+' is outside its bound')
}
function snapshot(value){
 assert.ok(value&&typeof value==='object'&&!Array.isArray(value))
 const {path,bytes,sha256,identity}=value
 assert.ok(typeof path==='string'&&isAbsolute(path)&&resolve(path)===path&&Buffer.byteLength(path)<=4096&&!path.includes('\0')&&Buffer.from(path).toString()===path)
 integer(bytes,1,16*1024*1024,'Source bytes');assert.match(sha256,/^[a-f0-9]{64}$/)
 assert.ok(identity&&typeof identity==='object'&&!Array.isArray(identity))
 const id={}
 for(const key of FIELDS){
  const item=identity[key],signed=key==='mtimeNs'||key==='ctimeNs'
  assert.ok(typeof item==='string'&&item.length<=64&&(signed?/^-?(?:0|[1-9][0-9]*)$/:/^(?:0|[1-9][0-9]*)$/).test(item),'Invalid source identity')
  id[key]=item
 }
 assert.equal(id.size,String(bytes))
 return Object.freeze({path,bytes,sha256,identity:Object.freeze(id)})
}
function callbackResult(value){
 if(value&&typeof value.then==='function'){
  Promise.resolve(value).catch(()=>{})
  throw new Error('Row callback must return synchronously')
 }
}

// Rows are provisional until the returned promise resolves. The caller supplies
// trusted synchronous parser/fs/callback ports; callback effects cannot be
// rolled back. Exact source preflight precedes callbacks, and same-FD streamed
// SHA, full7, strict parser EOF, row counts and successful close seal the result.
// This is a bounded read, not an atomic snapshot or hostile-rename sandbox.
export async function readPinnedJsonArray(options,io=nodeFs){
 assert.ok(options&&typeof options==='object'&&!Array.isArray(options))
 const source=snapshot(options.source),{Parser,arrayKey,expectedCount,onRow}=options
 assert.equal(typeof Parser,'function');assert.equal(typeof onRow,'function')
 assert.ok(!types.isAsyncFunction(onRow),'Async callbacks are unavailable; use a synchronous callback')
 integer(expectedCount,0,300000,'Expected rows')
 const path=source.path
 assert.equal(io.realpathSync(path),path,'Source is not canonical')
 const before=io.lstatSync(path,{bigint:true})
 assert.ok(before.isFile()&&!before.isSymbolicLink()&&before.uid===BigInt(process.getuid())&&(Number(before.mode)&0o022)===0,'Source must be an owned regular file without group/other write access')
 const fd=io.openSync(path,nodeFs.constants.O_RDONLY|nodeFs.constants.O_NOFOLLOW|nodeFs.constants.O_NONBLOCK),errors=[]
 let rows=0
 function guard(){
  assert.deepEqual(full(io.fstatSync(fd,{bigint:true})),source.identity,'Source FD identity changed')
  assert.deepEqual(full(io.lstatSync(path,{bigint:true})),source.identity,'Source path identity changed')
  assert.equal(io.realpathSync(path),path)
 }
 function readExact(start,length){
  integer(length,1,65536,'Source chunk bytes')
  assert.ok(start>=0&&start+length<=source.bytes)
  const out=Buffer.alloc(length);let used=0
  while(used<length){
   guard();const n=io.readSync(fd,out,used,length-used,start+used)
   integer(n,1,length-used,'Source read bytes');used+=n;guard()
  }
  return out
 }
 function eof(){
  guard();const out=Buffer.alloc(1)
  assert.equal(io.readSync(fd,out,0,1,source.bytes),0,'Source exceeds its exact byte bound');guard()
 }
 try{
  guard();const preflight=hash()
  for(let at=0;at<source.bytes;at+=65536)preflight.update(readExact(at,Math.min(65536,source.bytes-at)))
  eof();assert.equal(preflight.digest('hex'),source.sha256,'Source preflight SHA-256 differs')
  const projector=createInventoryArrayProjector(Parser,{arrayKey,expectedCount,maxExpandedBytes:source.bytes,maxRowBytes:65536,maxDepth:64}),streamed=hash()
  for(let at=0;at<source.bytes;at+=65536){
   const chunk=readExact(at,Math.min(65536,source.bytes-at));streamed.update(chunk)
   for(const row of projector.write(chunk)){callbackResult(onRow(row));rows++}
  }
  eof();const parsed=projector.finish()
  assert.equal(rows,expectedCount);assert.equal(parsed.rowCount,expectedCount)
  assert.equal(streamed.digest('hex'),source.sha256,'Second source SHA-256 differs');guard()
 }catch(error){errors.push(error)}
 try{io.closeSync(fd)}catch(error){errors.push(error)}
 if(errors.length===1)throw errors[0]
 if(errors.length>1)throw new AggregateError(errors,'Source parse and close failed',{cause:errors[0]})
 assert.deepEqual(full(io.lstatSync(path,{bigint:true})),source.identity,'Source changed after close')
 assert.equal(io.realpathSync(path),path)
 return Object.freeze({rows,bytes:source.bytes,sha256:source.sha256,complete:true})
}
