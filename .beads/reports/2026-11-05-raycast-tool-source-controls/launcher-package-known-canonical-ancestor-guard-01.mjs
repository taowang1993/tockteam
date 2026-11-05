import assert from 'node:assert/strict'

// Trusted synchronous ports must compare each directory with its already-known
// full identity. This helper neither captures a new baseline nor owns handles.
export function guardKnownCanonicalAncestors(path,parentChain,validateSourceStat,nativeCall,deadline){
 const chain=parentChain(path);assert.ok(Array.isArray(chain)&&chain.length>0&&chain.at(-1)===path)
 for(const current of chain){deadline();validateSourceStat(current,nativeCall('lstatSync',[current,{bigint:true}]));deadline()}
 assert.equal(nativeCall('realpathSync',[path]),path);deadline()
}
