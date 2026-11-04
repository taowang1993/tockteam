import assert from 'node:assert/strict'
import test from 'node:test'
import { collectAsarEntryRows } from './launcher-package-asar-entry-rows-01.mjs'

const packed=(size=0,offset='0')=>({size,offset})
const run=(files,archiveBytes=24)=>collectAsarEntryRows({header:{files},archiveBytes,headerSize:16})
const rejected=(files,archiveBytes=24,pattern=/Invalid ASAR/)=>assert.throws(()=>run(files,archiveBytes),pattern)

test('rejects contradictory schemas, invalid flags, and invalid scalar metadata',()=>{
  for(const entry of [{"size":0,"offset":"0","extra":true},{"size":0,"offset":"0","files":{}},{"files":{},"link":"target"},{"size":0,"offset":"0","link":"target"},{"size":0,"unpacked":true,"offset":"0"},{"size":0,"offset":"0","integrity":[]},{"size":0,"offset":"0","integrity":"opaque"}])rejected({file:entry})
  for(const key of ['unpacked','executable'])for(const value of ['false',0,null])rejected({file:{...packed(),[key]:value}})
  for(const size of [-0,-1,1.5,Number.MAX_SAFE_INTEGER+1,Infinity,NaN,'0']){rejected({file:{size,offset:'0'}});rejected({file:{size,unpacked:true}})}
  for(const value of ['false',0,null]){rejected({dir:{files:{},unpacked:value}});rejected({link:{link:'absent',unpacked:value}})}
  for(const offset of [0,'','00','+1','-1','1e0','12345678901234567'])rejected({file:packed(0,offset)})
  const input={header:{files:{}},archiveBytes:24,headerSize:16}
  for(const change of [{extra:true},{header:{files:{},extra:0}},{header:{files:[]}},{headerSize:13},{archiveBytes:Number.MAX_SAFE_INTEGER+1}])
    assert.throws(()=>collectAsarEntryRows({...input,...change}),/Invalid ASAR/)
  const rows=run({file:{...packed(),unpacked:false,executable:true,integrity:{}}}).entries
  assert.equal(rows[0].unpacked,false);assert.equal(rows[0].executable,true);assert.equal(rows[0].integrityDeclared,true)
})

test('preserves large span counters, empty EOF, safe limits, and legitimate duplicate spans',()=>{
  const large=run({large:packed(8388609)},8388633).entries[0]
  assert.equal(large.span.mode,'streamed-hash');assert.equal(large.span.bytes,8388609)
  const eof=run({eof:packed(0,'1')},25).entries[0]
  assert.equal(eof.span.start,25);assert.equal(eof.span.endExclusive,25)
  const max=Number.MAX_SAFE_INTEGER,offset=String(BigInt(max)-24n)
  assert.equal(run({eof:packed(0,offset)},max).entries[0].span.start,max)
  rejected({eof:packed(1,offset)},max)
  const duplicates=run({a:packed(3),b:packed(3)},27).entries
  assert.equal(duplicates.length,2);assert.deepEqual(duplicates[0].span,duplicates[1].span)
})

test('validates virtual path bytes and preserves exact prototype-sensitive and Unicode names',()=>{
  for(const name of ['', '.', '..', 'a/b', 'a'+String.fromCharCode(92)+'b',String.fromCharCode(0),String.fromCharCode(10),String.fromCharCode(31),String.fromCharCode(127),String.fromCharCode(0xd800)])
    rejected({[name]:packed()})
  const names=['constructor','__proto__','é','e'+String.fromCharCode(0x301),'quote"name']
  const result=run(Object.fromEntries(names.map(name=>[name,packed()])))
  assert.deepEqual(result.entries.map(row=>row.path),[...names].sort())
  assert.equal(result.serializedBytes,Buffer.byteLength(JSON.stringify(result.entries)))
  const emoji='🎯'.repeat(1024)
  assert.equal(Buffer.byteLength(emoji),4096);assert.equal(run({[emoji]:packed()}).entries[0].path,emoji)
  rejected({['🎯'.repeat(1025)]:packed()});rejected({['x'.repeat(4097)]:packed()})
  const parent='p'.repeat(2047),child='c'.repeat(2048)
  assert.ok(run({[parent]:{files:{[child]:packed()}}}).entries.some(row=>Buffer.byteLength(row.path)===4096))
  rejected({['p'.repeat(2048)]:{files:{[child]:packed()}}})
})

test('keeps links unresolved and records explicit unpacked metadata',()=>{
  assert.equal(run({link:{link:'absent/file'}}).entries[0].target,'absent/file')
  assert.equal(run({a:{link:'b'},b:{link:'a'}}).counts.links,2)
  for(const target of ['', '../outside','/abs','a//b','a/./b','a/../b','a/','a'+String.fromCharCode(92)+'b'])
    rejected({link:{link:target}})
  const rows=run({native:{unpacked:true,files:{addon:{size:4,unpacked:true,executable:true,integrity:{}}}}}).entries
  assert.equal(rows[0].unpacked,true)
  assert.equal(rows[1].offset,null);assert.equal(rows[1].span,null);assert.equal(rows[1].integrityDeclared,true)
})

test('enforces root-inclusive node and depth bounds and rejects reused entry or map objects',()=>{
  function chain(depth){const header={files:{}};let cursor=header;for(let i=0;i<depth;i++){const child={files:{}};cursor.files.a=child;cursor=child}return header}
  assert.equal(collectAsarEntryRows({header:chain(64),archiveBytes:24,headerSize:16}).counts.directories,64)
  assert.throws(()=>collectAsarEntryRows({header:chain(65),archiveBytes:24,headerSize:16}),/depth/)
  const file=packed();rejected({a:file,b:file},24,/alias/)
  const map={};rejected({a:{files:map},b:{files:map}},24,/alias/)
  const cycle={files:{}};cycle.files.loop=cycle
  assert.throws(()=>collectAsarEntryRows({header:cycle,archiveBytes:24,headerSize:16}),/alias/)
  const tooMany=Object.fromEntries(Array.from({length:4096},(_,i)=>['d'+i,{files:{}}]))
  rejected(tooMany,24,/node limit$/)
})

test('counts brackets, commas and row bytes at exactly65536 and rejects one byte beyond',()=>{
  const expected=Array.from({length:310},(_,i)=>({path:'f'+i,kind:'file',unpacked:false,size:0,offset:'0',executable:false,
    integrityDeclared:false,span:{start:24,endExclusive:24,bytes:0,mode:'retained',chunkBytes:65536}}))
  const base=Buffer.byteLength(JSON.stringify(expected)),overhead=Buffer.byteLength(JSON.stringify({path:'',kind:'directory',unpacked:false}))
  assert.equal(base,61581);assert.equal(overhead,47)
  const fill=65536-base-1-overhead
  assert.equal(fill,3907);assert.ok(fill+1<=4096)
  const files=Object.fromEntries(Array.from({length:310},(_,i)=>['f'+i,packed()]))
  const result=run({...files,['z'.repeat(fill)]:{files:{}}})
  assert.equal(result.serializedBytes,65536);assert.equal(Buffer.byteLength(JSON.stringify(result.entries)),65536)
  rejected({...files,['z'.repeat(fill+1)]:{files:{}}},24,/serialized row array limit/)
})

test('returns detached frozen metadata without changing the source tree',()=>{
  const header={files:{b:{...packed(),integrity:{hash:'unverified'}},a:{files:{}}}},before=JSON.stringify(header)
  const result=collectAsarEntryRows({header,archiveBytes:24,headerSize:16})
  assert.deepEqual(Object.keys(result),['entries','counts','serializedBytes'])
  assert.equal(JSON.stringify(header),before)
  assert.deepEqual(result.entries.map(row=>row.path),['a','b'])
  for(const value of [result,result.entries,result.counts,...result.entries,result.entries[1].span])assert.equal(Object.isFrozen(value),true)
  header.files.b.size=9;header.files.b.offset='1';header.files.b.integrity.hash='changed'
  assert.equal(result.entries[1].size,0);assert.equal(result.entries[1].offset,'0');assert.equal(result.entries[1].integrityDeclared,true)
})
