import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createHash,randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { loadPinnedJsonParser } from './launcher-build-json-parser-loader-01.mjs'
import { comparePinnedGzipTree } from './launcher-build-sealed-gzip-tree-01.mjs'
import { createCopyingTreeVerifier } from './launcher-package-copying-tree-01.mjs'
import { copyingTreeFixture } from './launcher-package-copying-tree-fixture-01.mjs'

const Parser=loadPinnedJsonParser(),work='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const full=stat=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(key=>[key,String(stat[key])]))
const fixed=id=>Object.fromEntries(['dev','ino','uid','mode'].map(key=>[key,id[key]]))
function archiveFixture(t,body) {
 assert.equal(fs.realpathSync(work),work)
 const workPin=fixed(full(fs.lstatSync(work,{bigint:true}))),root=join(work,'launcher-copy-archive-test-fixture-'+randomUUID())
 fs.mkdirSync(root,{mode:0o700})
 const rootPin=fixed(full(fs.lstatSync(root,{bigint:true}))),path=join(root,'inventory.json.gz'),bytes=gzipSync(Buffer.from(body)),live=new Set()
 const fd=fs.openSync(path,fs.constants.O_WRONLY|fs.constants.O_CREAT|fs.constants.O_EXCL|fs.constants.O_NOFOLLOW,0o600)
 let id
 try{fs.writeFileSync(fd,bytes);fs.fsyncSync(fd);id=full(fs.fstatSync(fd,{bigint:true}))}finally{fs.closeSync(fd)}
 const guard=()=>{
  assert.equal(fs.realpathSync(work),work);assert.deepEqual(fixed(full(fs.lstatSync(work,{bigint:true}))),workPin)
  assert.equal(fs.realpathSync(root),root);assert.deepEqual(fixed(full(fs.lstatSync(root,{bigint:true}))),rootPin)
 }
 t.after(()=>{
  assert.equal(live.size,0,'Archive reader must close its descriptors')
  guard();assert.deepEqual(fs.readdirSync(root),['inventory.json.gz'])
  assert.equal(fs.realpathSync(path),path)
  const stat=fs.lstatSync(path,{bigint:true});assert.equal(stat.nlink,1n);assert.deepEqual(full(stat),id)
  fs.unlinkSync(path);fs.rmdirSync(root)
 })
 const io={...fs,openSync(...args){guard();const fd=fs.openSync(...args);live.add(fd);return fd},
 closeSync(fd){assert.ok(live.delete(fd));return fs.closeSync(fd)}}
 const source={path,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex'),identity:id,
 headerHex:bytes.subarray(0,10).toString('hex'),decodedBytes:Buffer.byteLength(body),crc32:bytes.readUInt32LE(bytes.length-8)}
 return{source,io}
}
async function compare(t,{unfinished=false,closeFailure=false,preflightFailure=false}={}) {
 const f=copyingTreeFixture(),json=JSON.stringify({stage:f.rows}),a=archiveFixture(t,unfinished?json.slice(0,-1):json)
 let factories=0
 if(closeFailure){const close=a.io.closeSync;a.io.closeSync=fd=>{close(fd);throw new Error('injected source close failure')}}
 if(preflightFailure)a.source.sha256='0'.repeat(64)
 const promise=comparePinnedGzipTree({source:a.source,Parser,arrayKey:'stage',expectedCount:f.rows.length,
 maxExpandedBytes:a.source.decodedBytes,timeoutMs:5000,createTree(){factories++;return createCopyingTreeVerifier(f.source,f.copy,f.options)}},a.io)
 return{f,promise,get factories(){return factories}}
}

test('sealed archive completes source verification while copied output stays provisional',async t=>{
 const c=await compare(t),result=await c.promise
 assert.equal(result.source.complete,true);assert.equal(result.rows,4)
 assert.equal(result.tree.postReadVerified,true);assert.equal(result.tree.copiesProvisional,true)
 assert.equal(c.f.writes.length,4);assert.equal(c.f.finishes.length,1);assert.equal(c.factories,1)
})
test('unfinished inventory EOF prevents finalization after provisional rows were copied',async t=>{
 const c=await compare(t,{unfinished:true})
 await assert.rejects(c.promise,/JSON container is unfinished/)
 assert.equal(c.f.writes.length,4);assert.equal(c.f.finishes.length,0)
})
test('source close failure prevents copy finalization after all provisional rows',async t=>{
 const c=await compare(t,{closeFailure:true})
 await assert.rejects(c.promise,/injected source close failure/)
 assert.equal(c.f.writes.length,4);assert.equal(c.f.finishes.length,0)
})
test('source hash preflight fails before creating any copy consumer',async t=>{
 const c=await compare(t,{preflightFailure:true})
 await assert.rejects(c.promise,/Source preflight SHA-256 differs/)
 assert.equal(c.factories,0);assert.equal(c.f.writes.length,0);assert.equal(c.f.finishes.length,0)
})
