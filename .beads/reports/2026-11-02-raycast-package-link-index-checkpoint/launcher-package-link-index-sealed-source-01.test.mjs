import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { createHash,randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { loadPinnedJsonParser } from './launcher-build-json-parser-loader-01.mjs'
import { comparePinnedGzipTree } from './launcher-build-sealed-gzip-tree-01.mjs'
import { createCompactLinkIndex } from './launcher-package-link-index-01.mjs'
import { resolveLiteralLink } from './launcher-package-link-resolver-01.mjs'
const Parser=loadPinnedJsonParser(),work='/Users/taowang/Documents/Codex/2026-10-31/read/work'
const full=stat=>Object.fromEntries(['dev','ino','uid','mode','size','mtimeNs','ctimeNs'].map(key=>[key,String(stat[key])]))
const fixed=id=>Object.fromEntries(['dev','ino','uid','mode'].map(key=>[key,id[key]]))
function archiveFixture(t,body) {
 assert.equal(fs.realpathSync(work),work)
 const workPin=fixed(full(fs.lstatSync(work,{bigint:true}))),root=join(work,'launcher-link-index-archive-test-fixture-'+randomUUID())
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
function sourceCase(t,{unfinished=false,closeFailure=false}={}) {
 const rows=[{path:'tree/a',target:'b'},{path:'tree/b',target:'leaf'}]
 const expectedRowsSha256=createHash('sha256').update(rows.map(row=>JSON.stringify(row)+'\n').join('')).digest('hex')
 const index=createCompactLinkIndex({root:'tree',expectedCount:rows.length,expectedRowsSha256})
 const json=JSON.stringify({links:rows}),a=archiveFixture(t,unfinished?json.slice(0,-1):json)
 let added=0,finishCalled=false,sealed
 if(closeFailure){const close=a.io.closeSync;a.io.closeSync=fd=>{close(fd);throw new Error('injected source close failure')}}
 const promise=comparePinnedGzipTree({source:a.source,Parser,arrayKey:'links',expectedCount:rows.length,maxExpandedBytes:a.source.decodedBytes,timeoutMs:5000,
 createTree(){return{
  consume(row){index.add(row);added++},
  finish(){finishCalled=true;sealed=index.seal();return sealed},
  verifyPostRead(){assert.ok(sealed?.complete);return sealed}
 }}},a.io)
 return{index,promise,get added(){return added},get finishCalled(){return finishCalled}}
}
test('source seals precede index seal and complete namespace lookup',async t=>{
 const c=sourceCase(t),result=await c.promise
 assert.equal(result.source.complete,true);assert.equal(c.added,2);assert.equal(c.finishCalled,true)
 assert.equal(result.tree.complete,true)
 const resolved=resolveLiteralLink({root:'tree',path:'tree/source',target:'a',lookup:c.index.lookup})
 assert.equal(resolved.status,'resolved');assert.equal(resolved.path,'tree/leaf')
})
test('unfinished source EOF cannot expose an index even after every expected row',async t=>{
 const c=sourceCase(t,{unfinished:true})
 await assert.rejects(c.promise,/JSON container is unfinished/)
 assert.equal(c.added,2);assert.equal(c.finishCalled,false)
 assert.throws(()=>c.index.lookup('tree/a'),/not sealed/)
})
test('source close failure cannot expose an index after every expected row',async t=>{
 const c=sourceCase(t,{closeFailure:true})
 await assert.rejects(c.promise,/injected source close failure/)
 assert.equal(c.added,2);assert.equal(c.finishCalled,false)
 assert.throws(()=>c.index.lookup('tree/a'),/not sealed/)
})
