import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { posix } from 'node:path'
import { LITERAL_LINK_LIMITS } from './launcher-package-link-resolver-01.mjs'

const CAP_BYTES=4*1024*1024
const RESOLVER_RESERVE=(LITERAL_LINK_LIMITS.expansions+4)*LITERAL_LINK_LIMITS.pathBytes
const hash=value=>createHash('sha256').update(value).digest('hex')
function text(value,label) {
 assert.ok(typeof value==='string'&&value.length>0&&Buffer.byteLength(value)<=LITERAL_LINK_LIMITS.pathBytes
  &&!value.includes('\0')&&Buffer.from(value).toString()===value,'Invalid '+label)
 return value
}
function relative(value) {
 text(value,'link path')
 const parts=value.split('/')
 assert.ok(!posix.isAbsolute(value)&&parts.every(part=>part&&part!=='.'&&part!=='..'),'Link path must be normalized and relative')
 assert.ok(parts.length<=LITERAL_LINK_LIMITS.pathDepth,'Link path depth exceeds its bound')
 return value
}

// Only hashed paths and copied literal target strings are retained. The byte
// budget describes their compact JSON representation plus a fixed resolver
// reserve, not total JavaScript heap usage. Targets are data, not yet accepted
// as safe: the caller must resolve every link with the separate pure resolver.
// Call seal ONLY after authenticated source EOF/hash/parser/close have passed.
export function createCompactLinkIndex(options) {
 assert.ok(options&&typeof options==='object')
 const root=relative(options.root),expectedCount=options.expectedCount,expectedRowsSha256=options.expectedRowsSha256
 assert.ok(Number.isSafeInteger(expectedCount)&&expectedCount>=0&&expectedCount<=300000,'Invalid link count')
 assert.match(expectedRowsSha256,/^[a-f0-9]{64}$/)
 const targets=new Map(),rows=createHash('sha256')
 let retainedEncodedBytes=2,failed=false,failure,sealed
 function guarded(operation) {
  return(...args)=>{
   if(failed)throw failure
   try{return operation(...args)}catch(error){failed=true;failure=error;targets.clear();throw error}
  }
 }
 return Object.freeze({
  add:guarded(value=>{
   assert.equal(sealed,undefined,'Cannot add after sealing the link index')
   assert.ok(value&&typeof value==='object'&&!Array.isArray(value))
   assert.deepEqual(Object.keys(value),['path','target'])
   const path=relative(value.path),target=Buffer.from(text(value.target,'literal target')).toString()
   assert.ok(path.startsWith(root+'/'),'Link path escapes the fixed root')
   assert.ok(targets.size<expectedCount,'Too many link rows')
   const key=hash(path)
   assert.ok(!targets.has(key),'Duplicate link path or path hash')
   const cost=Buffer.byteLength(JSON.stringify([key,target]))+(targets.size?1:0)
   assert.ok(retainedEncodedBytes+cost+RESOLVER_RESERVE<=CAP_BYTES,'Compact link index exceeds its encoded metadata budget')
   targets.set(key,target);retainedEncodedBytes+=cost
   rows.update(JSON.stringify({path,target})+'\n')
  }),
  seal:guarded(()=>{
   if(sealed)return sealed
   assert.equal(targets.size,expectedCount,'Link count differs at seal')
   const rowsSha256=rows.digest('hex')
   assert.equal(rowsSha256,expectedRowsSha256,'Link descriptor digest differs at seal')
   sealed=Object.freeze({complete:true,count:targets.size,rowsSha256,retainedEncodedBytes,resolverReserveBytes:RESOLVER_RESERVE,capBytes:CAP_BYTES})
   return sealed
  }),
  lookup:guarded(value=>{
   assert.ok(sealed,'Link index is not sealed')
   const path=relative(value)
   assert.ok(path===root||path.startsWith(root+'/'),'Lookup path escapes the fixed root')
   const target=targets.get(hash(path))
   return target===undefined?null:Object.freeze({target})
  })
 })
}
