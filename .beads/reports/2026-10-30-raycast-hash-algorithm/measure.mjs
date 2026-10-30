// Disposable algorithm comparison only: no production integration, files, GUI or extension runtime.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { createRequire } from 'node:module'
import { readFileSync, writeFileSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import { join } from 'node:path'
const root=import.meta.dirname,require=createRequire(import.meta.url),native=require('./hash.node')
const reference=parts=>{const hash=createHash('sha256');for(const part of parts)hash.update(part);return hash.digest('hex')}
const vectors=[[],[Buffer.from('abc')],[Buffer.from('tockteam-executable-files-v1\0'),Buffer.from('x'),Buffer.from('6:文.js:5:'),Buffer.from([0,1,128,254,255])]]
for(const parts of vectors)assert.equal(native.digest(parts),reference(parts))
for(const parts of [null,['Not Bytes'],Array.from({length:513},()=>Buffer.alloc(0)),[Buffer.alloc(17*1024*1024+1)]])assert.throws(()=>native.digest(parts))
const files=new Map([['package.json',Buffer.from('{"name":"first-party-hash-comparison"}')],['big.js',Buffer.alloc(16*1024*1024-32768,93)]])
for(let index=0;index<126;index++)files.set(`command-${String(index).padStart(3,'0')}.js`,Buffer.from('exports.default=()=>null;'))
const parts=[...files].sort(([a],[b])=>a.localeCompare(b,'en')).flatMap(([path,bytes])=>[Buffer.from(`${Buffer.byteLength(path)}:${path}:${bytes.length}:`),bytes])
const bytesPerHash=parts.reduce((total,part)=>total+part.length,0),expected=reference(parts)
assert.equal(native.digest(parts),expected)
const samples=[]
for(let sample=0;sample<3;sample++)for(const algorithm of sample%2?['common-crypto','node-openssl']:['node-openssl','common-crypto']){
  const digest=algorithm==='common-crypto'?native.digest:reference,start=performance.now()
  for(let index=0;index<64;index++)assert.equal(digest(parts),expected)
  const elapsedMs=performance.now()-start
  samples.push({sample:sample+1,algorithm,elapsedMs,hashes:64,bytes:bytesPerHash*64})
}
const sha=path=>createHash('sha256').update(readFileSync(path)).digest('hex')
const result={scope:'Finite in-memory identical-buffer algorithm comparison, not a file/read/restore or concurrency benchmark; no product speedup established',node:process.version,nodeSha256:sha(process.execPath),prototypeSourceSha256:sha(join(root,'hash.cc')),prototypeModuleSha256:sha(join(root,'hash.node')),measurementSourceSha256:sha(import.meta.filename),bytesPerHash,parts:parts.length,expected,samples,checksPassed:true,endedAt:new Date().toISOString()}
writeFileSync(join(root,'result.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx',mode:0o600})
console.log(JSON.stringify(result,null,2))
