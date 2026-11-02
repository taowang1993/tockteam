import assert from 'node:assert/strict'
import { types } from 'node:util'
import { createInventoryTreeVerifier } from './launcher-package-tree-verifier-01.mjs'

function sync(value) {
 if(value&&typeof value.then==='function'){Promise.resolve(value).catch(()=>{});throw new Error('Copy ports must return synchronously')}
 return value
}

// Copy callbacks are trusted synchronous tooling, not a filesystem sandbox.
// Source rows must already be authenticated before consumption. Archive EOF/
// hash/close must be sealed before finish/post-read are accepted by the caller.
// File copying supplies the source hash measurement, avoiding a second source
// payload pass. Directory/link callbacks run only after source-row verification.
// The caller must separately HASH and verify the complete destination tree;
// even the successful post-read result here leaves copies provisional.
export function createCopyingTreeVerifier(sourcePorts,copyPorts,options) {
 const copy=Object.fromEntries(['directory','file','symlink','finish'].map(key=>{
  const method=copyPorts?.[key]
  assert.equal(typeof method,'function','Missing copy port '+key)
  assert.ok(!types.isAsyncFunction(method),'Copy ports must be synchronous')
  return[key,method]
 }))
 const source=createInventoryTreeVerifier({
  stat:sourcePorts?.stat,names:sourcePorts?.names,readLink:sourcePorts?.readLink,
  hashFile(path,bytes,id,description) {
   assert.equal(description.path,path);assert.equal(description.bytes,bytes)
   const result=sync(copy.file(description,id))
   assert.ok(result&&result.provisional===true,'Copy result must remain provisional')
   return result.source
  }
 },options)
 let failed=false,failure,finished,verified
 function guarded(operation) {
  return(...args)=>{
   if(failed)throw failure
   try{return operation(...args)}catch(error){failed=true;failure=error;throw error}
  }
 }
 return Object.freeze({
  consume:guarded(value=>{
   const row=Object.freeze({...value})
   source.consume(row)
   if(Object.hasOwn(row,'directory'))sync(copy.directory(row))
   else if(Object.hasOwn(row,'symlink'))sync(copy.symlink(row))
  }),
  finish:guarded(()=>{
   if(finished)return finished
   const measured=source.finish()
   sync(copy.finish())
   finished=Object.freeze({...measured,copiesProvisional:true})
   return finished
  }),
  verifyPostRead:guarded(()=>{
   if(verified)return verified
   assert.ok(finished,'Cannot verify post-read state before finishing')
   verified=Object.freeze({...source.verifyPostRead(),copiesProvisional:true})
   return verified
  })
 })
}
