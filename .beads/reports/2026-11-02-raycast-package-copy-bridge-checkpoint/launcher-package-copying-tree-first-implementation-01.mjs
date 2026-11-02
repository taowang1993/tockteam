import assert from 'node:assert/strict'
import { createInventoryTreeVerifier } from './launcher-package-tree-verifier-01.mjs'

export function createCopyingTreeVerifier(sourcePorts,copyPorts,options) {
 const directory=copyPorts?.directory
 assert.equal(typeof directory,'function')
 const source=createInventoryTreeVerifier(sourcePorts,options)
 let failure
 function guarded(operation) {
  return(...args)=>{
   if(failure)throw failure
   try{return operation(...args)}catch(error){failure=error;throw error}
  }
 }
 return Object.freeze({
  consume:guarded(value=>{
   const row=Object.freeze({...value})
   source.consume(row)
   if(Object.hasOwn(row,'directory')) {
    const result=directory(row)
    if(result&&typeof result.then==='function'){Promise.resolve(result).catch(()=>{});throw new Error('Copy ports must return synchronously')}
   }
  }),
  finish:guarded(()=>source.finish()),
  verifyPostRead:guarded(()=>source.verifyPostRead())
 })
}
